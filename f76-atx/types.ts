import type { Category as CampCategory, Subcategory as CampSubcategory } from "../f76-camp/types";

export interface Category {
	formId: string;
	editorId: string;
	nameEn: string | null;
	nameRu: string | null;
	slug: string | null;
	orderId: number;
}

export interface Subcategory {
	formId: string;
	editorId: string;
	nameEn: string | null;
	nameRu: string | null;
	slug: string | null;
	parentCategoryFormId: string | null;
	parentCategoryEditorId: string | null;
	orderId: number;
}

export interface CategoryWithSubcategories extends Category {
	subcategories: Subcategory[];
}

export interface AcquisitionSource {
	id: number;
	slug: string;
	type: string;
	number: number;
	nameEn: string | null;
	nameRu: string | null;
	startDate: number | null;
	endDate: number | null;
}

export interface AcquisitionSourcesByType {
	type: string;
	sources: AcquisitionSource[];
}

export interface CampUnlockedItem {
	formId: string;
	nameEn: string | null;
	nameRu: string | null;
	mainImage: string | null;
	slug: string | null;
	category: Pick<CampCategory, 'formId' | 'nameEn' | 'nameRu' | 'slug'> | null;
	subcategory: Pick<CampSubcategory, 'formId' | 'nameEn' | 'nameRu' | 'slug'> | null;
}

/** A position of the current Atomic Shop catalog ("on sale now"). */
export interface ShopOffer {
	regular: number;
	sale: number | null;
	saleUntil: string | null;
	fo1: boolean;
	lto: boolean;
	isNew: boolean;
	newUntil: string | null;
}

/** The item's regular price over its whole history. */
export interface ItemPrice {
	regular: number;
	reliable: boolean;
	sourceKind: 'official' | 'news' | 'competitor';
	firstSeen: string;
	lastSeen: string;
}

/** A bundle item; formId is null when the item was not recognized, nameEn then holds the raw name. */
export interface BundleItem {
	formId: string | null;
	nameEn: string | null;
	nameRu: string | null;
	mainImage: string | null;
	slug: string | null;
}

export interface ItemBundle {
	nameEn: string;
	nameRu: string | null;
	regular: number;
	reliable: boolean;
	lastSeen: string;
	offer: ShopOffer | null;
	items: BundleItem[];
}

export interface PricesUpdated {
	lastModified: string | null;
}

export interface Item {
	formId: string;
	editorId: string;
	nameEn: string | null;
	nameRu: string | null;
	descriptionEn: string | null;
	descriptionRu: string | null;
	mainImage: string | null;
	screenshots: string | string[] | null;
	video: string | null;
	videoThumbnail: string | null;
	videoUploadDate: string | null;
	categoryFormId: string | null;
	subcategoryFormId: string | null;
	isPTS: boolean | null;
	supportItem: string | null;
	supportBundles: string | null;
	campUnlockedItems: string | null;
	acquisitionSourceType: string;
	acquisitionSourceNumber: number | null;
	rarity: number | null;
	slug: string | null;
	orderByName: number;
	orderByFormId: number;
}

export interface PaginationInfo {
	page: number;
	page_size: number;
	total_items: number;
	total_pages: number;
}

export interface CategoryItemsResponse {
	category: Category;
	items: ListItem[];
	pagination: PaginationInfo;
}

export interface SubcategoryItemsResponse {
	subcategory: Subcategory;
	items: ListItem[];
	pagination: PaginationInfo;
}

export interface AcquisitionTypeItemsResponse {
	type: string;
	items: ListItem[];
	pagination: PaginationInfo;
}

export interface AcquisitionSourceItemsResponse {
	acquisitionSource: AcquisitionSource;
	items: ListItem[];
	categories: Pick<Category, 'formId' | 'nameRu'>[];
	pagination: PaginationInfo;
}

export interface ItemsResponse {
	items: ListItem[];
	pagination: PaginationInfo;
}

export interface ItemWithRelations extends Omit<Item, 'campUnlockedItems'> {
	category: Pick<Category, 'formId' | 'nameEn' | 'nameRu' | 'slug'> | null;
	subcategory: Pick<Subcategory, 'formId' | 'nameEn' | 'nameRu' | 'slug'> | null;
	acquisitionSource: Pick<AcquisitionSource, 'type' | 'number' | 'nameRu' | 'slug'> | null;
	campUnlockedItems: CampUnlockedItem[] | null;
	offer: ShopOffer | null;
	price: ItemPrice | null;
	bundles: ItemBundle[];
}

export type ListItem = Item & { offer: ShopOffer | null };