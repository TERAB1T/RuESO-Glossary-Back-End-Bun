import type { Database } from "bun:sqlite";
import { getDb } from "../db";
import {
	DB_PATH, FISH_ZONES_LAYER, LOCATION_AREAS_LAYER, TABLE_NAME_COMPONENTS, TABLE_NAME_FISH, TABLE_NAME_FISH_MONTHS, TABLE_NAME_FISH_PLACES, TABLE_NAME_ITEM_COMPONENTS, TABLE_NAME_ITEM_GROUP_ITEMS, TABLE_NAME_ITEM_GROUPS, TABLE_NAME_ITEM_POINTS, TABLE_NAME_ITEMS, TABLE_NAME_LAYERS,
	TABLE_NAME_MARKERS, TABLE_NAME_OBJECTS, TABLE_NAME_PLACES, TABLE_NAME_REGIONS, TABLE_NAME_ZONES
} from "./constants";

import type {
	MapComponent, MapData, MapFish, MapFishMonth, MapFishPlace, MapFishZones, MapItem, MapFoundItem, MapItemCatalog, MapItemGroup, MapItemPoints, MapItemSummary, MapLayer, MapLayerContents, MapMarker, MapMarkerArea, MapMonthFish, MapObject, MapPlace,
	MapRegion
} from "./types";

type MarkerRow = Omit<MapMarker, "isPts" | "initiallyDisabled"> & { isPts: number; initiallyDisabled: number };
type ObjectRow = Omit<MapObject, "isPts" | "inside"> & { isPts: number; inside: number };
type LayerRow = Omit<MapLayer, "isPts"> & { isPts: number };
type ZoneRow = { kind: string; rings: string };
type FishRow = Omit<MapFish, "isPts" | "months"> & { isPts: number };
type FishZonesRow = FishRow & { areas: string };
type ItemRow = Omit<MapItem, "isPts" | "components"> & { isPts: number };
type ItemGroupRow = Omit<MapItemGroup, "challengesEn" | "challengesRu" | "layers" | "creatures"> & { challengesEn: string; challengesRu: string; layerIds: string; creatures: number };
type ItemPointRow = { itemId: string; placeFormId: string | null; mapX: number; mapY: number; count: number; inside: number; isPts: number; chance?: number | null };

export class Markers {
	#db: Database;

	constructor() {
		this.#db = getDb(DB_PATH);
	}

	async getMapData(): Promise<MapData> {
		const regions = this.#db.query<MapRegion, []>(
			`SELECT formId, nameEn, nameRu FROM ${TABLE_NAME_REGIONS} ORDER BY nameRu`
		).all();

		const markers = this.#db.query<MarkerRow, []>(
			`SELECT formId, kind, icon, nameEn, nameRu, regionFormId, mapX, mapY, x, y, isPts, initiallyDisabled, textColor, backgroundColor
			FROM ${TABLE_NAME_MARKERS} ORDER BY nameRu`
		).all().map(m => ({ ...m, isPts: m.isPts === 1, initiallyDisabled: m.initiallyDisabled === 1 }));

		const layers = this.#db.query<LayerRow, []>(
			`SELECT id, kind, nameEn, nameRu, count, isPts FROM ${TABLE_NAME_LAYERS} ORDER BY nameRu`
		).all().map(l => ({ ...l, isPts: l.isPts === 1 }));

		const components = this.#db.query<MapComponent, []>(
			`SELECT formId, nameEn, nameRu FROM ${TABLE_NAME_COMPONENTS} ORDER BY nameRu`
		).all();

		const ores = this.#db.query<MapItemSummary, []>(
			`SELECT id, nameEn, nameRu, count FROM ${TABLE_NAME_ITEMS} WHERE category = 'ore' ORDER BY nameRu`
		).all();

		const monthFish = this.#db.query<MapMonthFish, []>(
			`SELECT MIN(month) AS month, fishFormId AS formId FROM ${TABLE_NAME_FISH_MONTHS} GROUP BY fishFormId HAVING COUNT(*) = 1 ORDER BY month`
		).all();

		return { regions, markers, layers, components, ores, monthFish };
	}

	async getLayer(layerId: string): Promise<MapLayerContents | null> {
		const layer = this.#db.query<{ kind: MapLayer["kind"] }, [string]>(`SELECT kind FROM ${TABLE_NAME_LAYERS} WHERE id = ?`).get(layerId);
		if (!layer) return null;

		if (layer.kind === "zones") {
			const zones = this.#db.query<ZoneRow, [string]>(
				`SELECT kind, rings FROM ${TABLE_NAME_ZONES} WHERE layerId = ? ORDER BY id`
			).all(layerId).map(z => ({ kind: z.kind, rings: JSON.parse(z.rings) as number[][] }));
			return { kind: "zones", zones };
		}

		const objects = this.#db.query<ObjectRow, [string]>(
			`SELECT o.formId, o.nameEn, o.nameRu, o.regionFormId, p.nameEn AS placeNameEn, p.nameRu AS placeNameRu,
				o.inside, o.count, o.mapX, o.mapY, o.isPts
			FROM ${TABLE_NAME_OBJECTS} o LEFT JOIN ${TABLE_NAME_PLACES} p ON p.formId = o.placeFormId
			WHERE o.layerId = ? ORDER BY p.nameRu, o.formId`
		).all(layerId).map(o => ({ ...o, inside: o.inside === 1, isPts: o.isPts === 1 }));
		return { kind: "points", objects };
	}

	async getItemCatalog(): Promise<MapItemCatalog> {
		const components = this.#db.query<MapComponent, []>(
			`SELECT formId, nameEn, nameRu FROM ${TABLE_NAME_COMPONENTS} ORDER BY nameRu`
		).all();
		const componentIndex = new Map(components.map((c, i) => [c.formId, i]));

		const itemComponents = new Map<string, number[]>();
		for (const row of this.#db.query<{ itemId: string; componentFormId: string }, []>(
			`SELECT itemId, componentFormId FROM ${TABLE_NAME_ITEM_COMPONENTS}`
		).all()) {
			const list = itemComponents.get(row.itemId) ?? [];
			list.push(componentIndex.get(row.componentFormId)!);
			itemComponents.set(row.itemId, list);
		}

		const items = this.#db.query<ItemRow, []>(
			`SELECT id, category, nameEn, nameRu, count, isPts FROM ${TABLE_NAME_ITEMS} ORDER BY nameRu`
		).all().map(i => ({ ...i, isPts: i.isPts === 1, components: itemComponents.get(i.id) ?? [] }));

		const fishMonths = new Map<string, number[]>();
		for (const row of this.#db.query<{ fishFormId: string; month: number }, []>(
			`SELECT fishFormId, month FROM ${TABLE_NAME_FISH_MONTHS} ORDER BY fishFormId, month`
		).all()) {
			const list = fishMonths.get(row.fishFormId) ?? [];
			list.push(row.month);
			fishMonths.set(row.fishFormId, list);
		}

		const fish = this.#db.query<FishRow, []>(
			`SELECT formId, nameEn, nameRu, isPts FROM ${TABLE_NAME_FISH} ORDER BY nameRu`
		).all().map(f => ({ formId: f.formId, nameEn: f.nameEn, nameRu: f.nameRu, isPts: f.isPts === 1, months: fishMonths.get(f.formId) ?? [] }));

		const groups = this.#db.query<ItemGroupRow, []>(
			`SELECT g.id, g.nameEn, g.nameRu, g.challengesEn, g.challengesRu, g.layerIds, g.count,
				EXISTS (SELECT 1 FROM ${TABLE_NAME_ITEM_GROUP_ITEMS} gi JOIN ${TABLE_NAME_ITEMS} i ON i.id = gi.itemId
					WHERE gi.groupId = g.id AND i.category = 'creature') AS creatures
			FROM ${TABLE_NAME_ITEM_GROUPS} g ORDER BY g.nameRu`
		).all().map(g => ({
			id: g.id, nameEn: g.nameEn, nameRu: g.nameRu, count: g.count, creatures: g.creatures === 1,
			challengesEn: g.challengesEn ? g.challengesEn.split("\n") : [],
			challengesRu: g.challengesRu ? g.challengesRu.split("\n") : [],
			layers: g.layerIds ? g.layerIds.split(",") : [],
		}));

		return { components, items, fish, groups };
	}

	async getFishZones(fishId: string): Promise<MapFishZones | null> {
		const row = this.#db.query<FishZonesRow, [string]>(
			`SELECT formId, nameEn, nameRu, isPts, areas FROM ${TABLE_NAME_FISH} WHERE formId = ?`
		).get(fishId);
		if (!row) return null;

		const areas = row.areas ? row.areas.split(",") : [];
		const zones = areas.length === 0 ? [] : this.#db.query<ZoneRow, string[]>(
			`SELECT kind, rings FROM ${TABLE_NAME_ZONES} WHERE layerId = ? AND kind IN (${areas.map(() => "?").join(",")}) ORDER BY id`
		).all(FISH_ZONES_LAYER, ...areas).map(z => ({ kind: z.kind, rings: JSON.parse(z.rings) as number[][] }));
		const places = this.#db.query<MapFishPlace, [string]>(
			`SELECT fp.placeFormId, p.nameRu AS placeNameRu, fp.mapX, fp.mapY
			FROM ${TABLE_NAME_FISH_PLACES} fp LEFT JOIN ${TABLE_NAME_PLACES} p ON p.formId = fp.placeFormId
			WHERE fp.fishFormId = ? ORDER BY fp.rowid`
		).all(fishId);
		const months = this.#db.query<{ month: number; areas: string }, [string]>(
			`SELECT month, areas FROM ${TABLE_NAME_FISH_MONTHS} WHERE fishFormId = ? ORDER BY month`
		).all(fishId).map((m): MapFishMonth => ({ month: m.month, areas: m.areas ? m.areas.split(",") : [] }));

		const fish = { formId: row.formId, nameEn: row.nameEn, nameRu: row.nameRu, isPts: row.isPts === 1, months: months.map(m => m.month) };
		return { fish, zones, places, months };
	}

	async getMarkerArea(markerId: string): Promise<MapMarkerArea | null> {
		const marker = this.#db.query<{ formId: string }, [string]>(`SELECT formId FROM ${TABLE_NAME_MARKERS} WHERE formId = ?`).get(markerId);
		if (!marker) return null;

		const zones = this.#db.query<ZoneRow, [string, string]>(
			`SELECT kind, rings FROM ${TABLE_NAME_ZONES} WHERE layerId = ? AND kind = ? ORDER BY id`
		).all(LOCATION_AREAS_LAYER, markerId).map(z => ({ kind: z.kind, rings: JSON.parse(z.rings) as number[][] }));
		return { zones };
	}

	async getItemPoints(itemId: string): Promise<MapItemPoints | null> {
		const item = this.#db.query<{ id: string }, [string]>(`SELECT id FROM ${TABLE_NAME_ITEMS} WHERE id = ?`).get(itemId);
		if (!item) return null;

		return this.#packPoints(this.#db.query<ItemPointRow, [string]>(
			`SELECT itemId, placeFormId, mapX, mapY, count, inside, isPts, chance FROM ${TABLE_NAME_ITEM_POINTS} WHERE itemId = ?`
		).all(itemId));
	}

	// Points of every item that scraps into the component
	async getComponentPoints(componentId: string): Promise<MapItemPoints | null> {
		const component = this.#db.query<{ formId: string }, [string]>(`SELECT formId FROM ${TABLE_NAME_COMPONENTS} WHERE formId = ?`).get(componentId);
		if (!component) return null;

		return this.#packPoints(this.#db.query<ItemPointRow, [string]>(
			`SELECT p.itemId, p.placeFormId, p.mapX, p.mapY, p.count, p.inside, p.isPts, p.chance
			FROM ${TABLE_NAME_ITEM_COMPONENTS} ic JOIN ${TABLE_NAME_ITEM_POINTS} p ON p.itemId = ic.itemId
			WHERE ic.componentFormId = ?`
		).all(componentId));
	}

	async getGroupPoints(groupId: string): Promise<MapItemPoints | null> {
		const group = this.#db.query<{ id: string }, [string]>(`SELECT id FROM ${TABLE_NAME_ITEM_GROUPS} WHERE id = ?`).get(groupId);
		if (!group) return null;

		return this.#packPoints(this.#db.query<ItemPointRow, [string]>(
			`SELECT p.itemId, p.placeFormId, p.mapX, p.mapY, p.count, p.inside, p.isPts, p.chance
			FROM ${TABLE_NAME_ITEM_GROUP_ITEMS} gi JOIN ${TABLE_NAME_ITEM_POINTS} p ON p.itemId = gi.itemId
			WHERE gi.groupId = ?`
		).all(groupId));
	}

	#packPoints(rows: ItemPointRow[]): MapItemPoints {
		const items: string[] = [];
		const itemIndex = new Map<string, number>();
		const placeIndex = new Map<string, number>();
		const placeIds: string[] = [];

		const points = rows.map(r => {
			let i = itemIndex.get(r.itemId);
			if (i === undefined) {
				i = items.push(r.itemId) - 1;
				itemIndex.set(r.itemId, i);
			}
			let p = -1;
			if (r.placeFormId) {
				p = placeIndex.get(r.placeFormId) ?? -1;
				if (p === -1) {
					p = placeIds.push(r.placeFormId) - 1;
					placeIndex.set(r.placeFormId, p);
				}
			}
			return r.chance == null ? [r.mapX, r.mapY, i, p, r.count, r.inside, r.isPts] : [r.mapX, r.mapY, i, p, r.count, r.inside, r.isPts, r.chance];
		});

		const itemSummaries = new Map(this.#db.query<Omit<MapFoundItem, "formIds"> & { baseFormIds: string }, string[]>(
			`SELECT id, category, nameEn, nameRu, count, baseFormIds FROM ${TABLE_NAME_ITEMS} WHERE id IN (${items.map(() => "?").join(",")})`
		).all(...items).map(({ baseFormIds, ...i }): [string, MapFoundItem] => [i.id, { ...i, formIds: baseFormIds.split(",") }]));

		let places: MapPlace[] = [];
		if (placeIds.length > 0) {
			const byId = new Map(this.#db.query<MapPlace, string[]>(
				`SELECT formId, nameEn, nameRu FROM ${TABLE_NAME_PLACES} WHERE formId IN (${placeIds.map(() => "?").join(",")})`
			).all(...placeIds).map(p => [p.formId, p]));
			places = placeIds.map(id => byId.get(id)!);
		}

		return { items: items.map(id => itemSummaries.get(id)!), places, points };
	}
}
