export const DB_PATH = './db/f76_map.db';

export const TABLE_NAME_MARKERS = 'markers';
export const TABLE_NAME_REGIONS = 'regions';
export const TABLE_NAME_LAYERS = 'layers';
export const TABLE_NAME_OBJECTS = 'objects';
export const TABLE_NAME_ZONES = 'zones';
export const TABLE_NAME_PLACES = 'places';
export const TABLE_NAME_ITEMS = 'items';
export const TABLE_NAME_ITEM_COMPONENTS = 'item_components';
export const TABLE_NAME_ITEM_POINTS = 'item_points';
export const TABLE_NAME_COMPONENTS = 'components';
export const TABLE_NAME_ITEM_GROUPS = 'item_groups';
export const TABLE_NAME_ITEM_GROUP_ITEMS = 'item_group_items';
export const TABLE_NAME_FISH = 'fish';
export const TABLE_NAME_FISH_PLACES = 'fish_places';
export const TABLE_NAME_FISH_MONTHS = 'fish_months';
// Water pieces of the fish (zones.layerId), not a layer of its own: a fish is found by search
export const FISH_ZONES_LAYER = 'fish';
// Outer cells of a marker's location (zones.kind = marker formId); shown for the picked marker, no layer
export const LOCATION_AREAS_LAYER = 'locations';
