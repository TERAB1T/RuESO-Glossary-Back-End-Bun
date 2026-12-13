export interface MapRegion {
	formId: string;
	nameEn: string;
	nameRu: string;
}

export interface MapMarker {
	formId: string;
	// "location" is a map marker, "region" is a region name label.
	kind: "location" | "region";
	// Symbol class in the game's mapmarkerslibrary.swf; icons are served as <icon>.svg.
	icon: string;
	nameEn: string;
	nameRu: string;
	regionFormId: string | null;
	// Position in pixels of the 4096×4096 map texture, origin top left.
	mapX: number;
	mapY: number;
	// Game world coordinates.
	x: number;
	y: number;
	isPts: boolean;
	initiallyDisabled: boolean;
	// Region label colors from the game's settings (#rrggbb): text and the band behind it; null for location markers.
	textColor: string | null;
	backgroundColor: string | null;
}

// A layer of points (collectible spawns, vendors) or of areas (C.A.M.P. zones); its contents are loaded separately.
export interface MapLayer {
	id: string;
	kind: "points" | "zones";
	nameEn: string;
	nameRu: string;
	count: number;
	// Every point of the layer is new on PTS
	isPts: boolean;
}

export interface MapObject {
	formId: string;
	// Own name of the point (a vendor); null means the layer's name.
	nameEn: string | null;
	nameRu: string | null;
	regionFormId: string | null;
	// Named location of the point, or the interior it is in; null in the wilderness.
	placeNameEn: string | null;
	placeNameRu: string | null;
	// Inside an interior: the point is the interior's entrance and count is the number of copies inside.
	inside: boolean;
	count: number;
	mapX: number;
	mapY: number;
	isPts: boolean;
}

// An area: the outer ring and its holes, each in map pixels: x0, y0, x1, y1, …
// Areas of one zone layer never overlap; those of a fish or of a location area (not layers) may.
export interface MapZone {
	// C.A.M.P. zones: "allowed" — a C.A.M.P. can stand here, "blocked" — a no-build zone, "near" — around one, where
	// the C.A.M.P.'s own radius would reach into it. Regions and fishing: the region's form ID; a fish: its water
	// piece ("w<n>"); a location area: the marker's form ID
	kind: string;
	rings: number[][];
}

export type MapLayerContents =
	| { kind: "points"; objects: MapObject[] }
	| { kind: "zones"; zones: MapZone[] };

export interface MapData {
	regions: MapRegion[];
	markers: MapMarker[];
	layers: MapLayer[];
	// Resources to look for without the item catalog: junk components and ore veins
	components: MapComponent[];
	ores: MapItemSummary[];
	// Fish that bite in a single month (axolotls), for the "axolotl of the month" toggle
	monthFish: MapMonthFish[];
}

export interface MapMonthFish {
	month: number;
	formId: string;
}

export interface MapItemSummary {
	id: string;
	nameEn: string;
	nameRu: string;
	count: number;
}

export interface MapComponent {
	formId: string;
	nameEn: string;
	nameRu: string;
}

export interface MapItem {
	id: string;
	// junk, misc, weapon, apparel, aid, book, ammo, note, key, flora, ore
	category: string;
	nameEn: string;
	nameRu: string;
	// Placed copies, counting every copy inside interiors
	count: number;
	isPts: boolean;
	// Indexes into MapItemCatalog.components
	components: number[];
}

export interface MapFish {
	formId: string;
	nameEn: string;
	nameRu: string;
	isPts: boolean;
	// Months (1–12) it bites in; empty: every month. The game's month starts on the first Tuesday at 12:00 New York time.
	months: number[];
}

// Water pieces (zone kinds) where the fish bites in this month
export interface MapFishMonth {
	month: number;
	areas: string[];
}

// Item group from in-game challenges ("Pre-war food"); points: /f76/map/groups/:id/points
export interface MapItemGroup {
	id: string;
	nameEn: string;
	nameRu: string;
	// Names of the challenges that use the group, searched together with the group name
	challengesEn: string[];
	challengesRu: string[];
	// Point layers whose items also belong to the group (bobbleheads, magazines)
	layers: string[];
	count: number;
	// Group of creature species (from kill challenges): count is spawn points, not items
	creatures: boolean;
}

export interface MapItemCatalog {
	components: MapComponent[];
	items: MapItem[];
	fish: MapFish[];
	groups: MapItemGroup[];
}

// Interior where the fish bites; the point is its entrance
export interface MapFishPlace {
	placeFormId: string | null;
	placeNameRu: string | null;
	mapX: number;
	mapY: number;
}

// Water where the fish can bite: weather, bait and season are not counted.
// places: only for fish that bite nowhere outdoors
export interface MapFishZones {
	fish: MapFish;
	zones: MapZone[];
	places: MapFishPlace[];
	// Only for fish that bite not every month; the Gold Axolotl's water moves with the month
	months: MapFishMonth[];
}

// The location's outer cells: where the game counts you as being in it. Empty for markers without a location.
export interface MapMarkerArea {
	zones: MapZone[];
}

export interface MapPlace {
	formId: string;
	nameEn: string;
	nameRu: string;
}

// Compact on purpose: a common item has tens of thousands of points.
// Point: [mapX, mapY, itemIndex, placeIndex (-1 — wilderness), count, inside (0/1), isPts (0/1), chance (0–1: creatures, items that appear only by chance)].
// An item whose points were asked for: also what its card on the map shows
export interface MapFoundItem extends MapItemSummary {
	category: string;
	// Several when same-named records are merged into one item; a point doesn't tell which of them it is
	formIds: string[];
}

export interface MapItemPoints {
	items: MapFoundItem[];
	places: MapPlace[];
	points: number[][];
}
