import type { Database } from "bun:sqlite";
import { existsSync } from "node:fs";
import { getDb } from "../db";
import { DB_PATH, PRICES_DB_PATH, TABLE_NAME_ITEMS } from "./constants";

import type { BundleItem, ItemBundle, ItemPrice, PricesUpdated, ShopOffer } from "./types";

// The prices DB (f76_atx_prices.db) is built daily by a separate job and only joins f76_atx.db by formId.
// Until it is in place (the symlink is created by hand on the server) the shop has no prices, not errors.

interface OfferRow {
	regular: number;
	sale: number | null;
	saleUntil: string | null;
	fo1: number;
	lto: number;
	isNew: number;
	newUntil: string | null;
}

// Several catalog positions can share a formId (a Fallout 1st copy, repair kit packs): the public one first, then the cheapest.
const OFFER_COLUMNS = 'regular, sale, sale_until AS saleUntil, fo1, lto, is_new AS isNew, new_until AS newUntil';
const OFFER_ORDER = 'fo1, regular';

const toOffer = (row: OfferRow): ShopOffer => ({
	regular: row.regular,
	sale: row.sale,
	saleUntil: row.saleUntil,
	fo1: row.fo1 === 1,
	lto: row.lto === 1,
	isNew: row.isNew === 1,
	newUntil: row.newUntil,
});

const placeholders = (values: unknown[]) => values.map(() => '?').join(',');

function getPricesDb(): Database | null {
	return existsSync(PRICES_DB_PATH) ? getDb(PRICES_DB_PATH) : null;
}

// Keyed by connection: getDb hands out a new one once the file is replaced, so the set is rebuilt after each daily update.
const onSaleFormIds = new WeakMap<Database, string[]>();

/** FormIDs of the items in the current catalog. */
export function getOnSaleFormIds(): string[] {
	const db = getPricesDb();
	if (!db) return [];

	let formIds = onSaleFormIds.get(db);
	if (!formIds) {
		formIds = db.query<{ formId: string }, []>(
			'SELECT DISTINCT form_id AS formId FROM current WHERE form_id IS NOT NULL'
		).all().map(row => row.formId);
		onSaleFormIds.set(db, formIds);
	}
	return formIds;
}

/** Adds the current catalog offer (or null) to each list item. */
export function withOffers<T extends { formId: string }>(items: T[]): (T & { offer: ShopOffer | null })[] {
	const db = getPricesDb();
	const offers = new Map<string, ShopOffer>();

	if (db && items.length) {
		const formIds = items.map(item => item.formId);
		const rows = db.query<OfferRow & { formId: string }, string[]>(
			`SELECT form_id AS formId, ${OFFER_COLUMNS} FROM current WHERE form_id IN (${placeholders(formIds)}) ORDER BY form_id, ${OFFER_ORDER}`
		).all(...formIds);

		for (const row of rows) {
			if (!offers.has(row.formId)) offers.set(row.formId, toOffer(row));
		}
	}

	return items.map(item => ({ ...item, offer: offers.get(item.formId) ?? null }));
}

export interface ItemShopData {
	offer: ShopOffer | null;
	price: ItemPrice | null;
	bundles: ItemBundle[];
}

export function getItemShopData(formId: string): ItemShopData {
	const db = getPricesDb();
	if (!db) return { offer: null, price: null, bundles: [] };

	const offerRow = db.query<OfferRow, [string]>(
		`SELECT ${OFFER_COLUMNS} FROM current WHERE form_id = ? ORDER BY ${OFFER_ORDER} LIMIT 1`
	).get(formId);

	const priceRow = db.query<Omit<ItemPrice, 'reliable'> & { reliable: number }, [string]>(
		`SELECT regular, reliable, source_kind AS sourceKind,
			substr(first_seen, 1, 10) AS firstSeen, substr(last_seen, 1, 10) AS lastSeen
		FROM item_price WHERE form_id = ?`
	).get(formId);

	return {
		offer: offerRow ? toOffer(offerRow) : null,
		price: priceRow ? { ...priceRow, reliable: priceRow.reliable === 1 } : null,
		bundles: getItemBundles(db, formId),
	};
}

interface BundleRow {
	bundleKey: string;
	name: string;
	regular: number;
	reliable: number;
	lastSeen: string;
}

function getItemBundles(db: Database, formId: string): ItemBundle[] {
	// A bundle without a bundle_price row has neither a name nor a price to show.
	const bundles = db.query<BundleRow, [string]>(
		`SELECT bundle_key AS bundleKey, name, regular, reliable, substr(last_seen, 1, 10) AS lastSeen
		FROM bundle_price
		WHERE bundle_key IN (SELECT bundle_key FROM bundle_composition WHERE form_id = ?)`
	).all(formId);

	if (!bundles.length) return [];

	const keys = bundles.map(bundle => bundle.bundleKey);

	const offerRows = db.query<OfferRow & { bundleKey: string; nameEn: string | null; nameRu: string | null }, string[]>(
		`SELECT bundle_key AS bundleKey, name_en AS nameEn, name_ru AS nameRu, ${OFFER_COLUMNS}
		FROM current WHERE bundle_key IN (${placeholders(keys)}) ORDER BY bundle_key, ${OFFER_ORDER}`
	).all(...keys);

	const offers = new Map<string, (typeof offerRows)[number]>();
	for (const row of offerRows) {
		if (!offers.has(row.bundleKey)) offers.set(row.bundleKey, row);
	}

	const compositionRows = db.query<{ bundleKey: string; nameRaw: string | null; formId: string | null; editorId: string | null }, string[]>(
		`SELECT bundle_key AS bundleKey, name_raw AS nameRaw, form_id AS formId, editor_id AS editorId
		FROM bundle_composition WHERE bundle_key IN (${placeholders(keys)}) ORDER BY bundle_key, rowid`
	).all(...keys);

	const formIds = [...new Set(compositionRows.flatMap(row => row.formId ? [row.formId] : []))];
	const atxItems = new Map(
		getDb(DB_PATH).query<Omit<BundleItem, 'formId'> & { formId: string }, string[]>(
			`SELECT formId, nameEn, nameRu, mainImage, slug FROM ${TABLE_NAME_ITEMS} WHERE formId IN (${placeholders(formIds)})`
		).all(...formIds).map(item => [item.formId, item])
	);

	const compositions = new Map<string, BundleItem[]>();
	const seen = new Set<string>();
	for (const row of compositionRows) {
		const dedupeKey = row.formId ? `${row.bundleKey}\t${row.formId}` : '';
		if (dedupeKey) {
			if (seen.has(dedupeKey)) continue;
			seen.add(dedupeKey);
		}

		const atxItem = row.formId ? atxItems.get(row.formId) : undefined;
		const item: BundleItem = atxItem ?? {
			formId: null,
			nameEn: row.nameRaw || row.editorId,
			nameRu: null,
			mainImage: null,
			slug: null,
		};

		if (!compositions.has(row.bundleKey)) compositions.set(row.bundleKey, []);
		compositions.get(row.bundleKey)!.push(item);
	}

	const result = bundles.map(bundle => {
		const offerRow = offers.get(bundle.bundleKey);
		return {
			nameEn: offerRow?.nameEn || bundle.name,
			nameRu: offerRow?.nameRu || null,
			regular: bundle.regular,
			reliable: bundle.reliable === 1,
			lastSeen: bundle.lastSeen,
			offer: offerRow ? toOffer(offerRow) : null,
			items: compositions.get(bundle.bundleKey) ?? [],
		};
	});

	// On sale first, then official prices, then the most recently seen.
	return result.sort((a, b) =>
		Number(!!b.offer) - Number(!!a.offer)
		|| Number(b.reliable) - Number(a.reliable)
		|| b.lastSeen.localeCompare(a.lastSeen)
	);
}

/** The latest catalog snapshot, in the same format as the other sections' "last updated". */
export function getPricesUpdated(): PricesUpdated {
	const db = getPricesDb();
	const snapshot = db?.query<{ value: string }, []>("SELECT value FROM meta WHERE key = 'latest_snapshot'").get()?.value;
	if (!snapshot) return { lastModified: null };

	const [year, month, day] = snapshot.slice(0, 10).split('-');
	return { lastModified: `${day}.${month}.${year}` };
}
