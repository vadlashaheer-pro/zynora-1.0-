import type {
  FoundationRegionId,
  RegionLocationMarker,
  WorldRegionFactory,
} from '../types';
import {
  CENTRAL_VALLEY_LOCATIONS,
  centralValleyRegionFactory,
} from './centralValleyRegion';
import {
  MODERN_CITY_LOCATIONS,
  modernCityRegionFactory,
} from './modernCityRegion';
import {
  FOREST_REGION_LOCATIONS,
  forestRegionFactory,
} from './forestRegion';
import {
  VILLAGE_REGION_LOCATIONS,
  villageNetworkRegionFactory,
} from './villageNetworkRegion';
import {
  FANTASY_KINGDOM_LOCATIONS,
  fantasyKingdomRegionFactory,
} from './fantasyKingdomRegion';
import {
  ISLAND_PARADISE_LOCATIONS,
  islandParadiseRegionFactory,
} from './islandParadiseRegion';

/**
 * Single registry of all 6 playable Phase 3 open-world regions.
 * Regions are loaded strictly on-demand by WorldRegionManager so only one
 * 3D region resides in GPU memory at a time.
 */
export const ALL_REGION_FACTORIES: WorldRegionFactory[] = [
  centralValleyRegionFactory,
  modernCityRegionFactory,
  forestRegionFactory,
  villageNetworkRegionFactory,
  fantasyKingdomRegionFactory,
  islandParadiseRegionFactory,
];

export const REGION_LOCATIONS_MAP: Record<FoundationRegionId, RegionLocationMarker[]> = {
  'central-valley': CENTRAL_VALLEY_LOCATIONS,
  'modern-city': MODERN_CITY_LOCATIONS,
  'forest-region': FOREST_REGION_LOCATIONS,
  'village-region': VILLAGE_REGION_LOCATIONS,
  'fantasy-kingdom': FANTASY_KINGDOM_LOCATIONS,
  'island-paradise': ISLAND_PARADISE_LOCATIONS,
};

export const ALL_WORLD_LOCATIONS: RegionLocationMarker[] = [
  ...CENTRAL_VALLEY_LOCATIONS,
  ...MODERN_CITY_LOCATIONS,
  ...FOREST_REGION_LOCATIONS,
  ...VILLAGE_REGION_LOCATIONS,
  ...FANTASY_KINGDOM_LOCATIONS,
  ...ISLAND_PARADISE_LOCATIONS,
];

export function isValidFoundationRegionId(value: string | null): value is FoundationRegionId {
  if (!value) return false;
  return value in REGION_LOCATIONS_MAP;
}
