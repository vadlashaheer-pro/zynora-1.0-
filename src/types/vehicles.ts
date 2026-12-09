export type VehicleCategoryId =
  | 'sports-car'
  | 'supercar'
  | 'suv'
  | 'motorcycle'
  | 'trail-rover'
  | 'bicycle'
  | 'speedboat'
  | 'aircraft';

export type VehiclePaintFinishId =
  | 'gloss'
  | 'metallic'
  | 'matte'
  | 'pearl-iridescent'
  | 'chrome';

export type VehicleRimStyleId =
  | 'sport-5spoke'
  | 'turbine'
  | 'offroad-deep'
  | 'gold-mesh'
  | 'cyber-disc';

export type VehicleLightTintId =
  | 'xenon-white'
  | 'ice-cyan'
  | 'amber-gold'
  | 'plasma-violet'
  | 'crimson-led';

export type VehicleExteriorAccId =
  | 'none'
  | 'gt-wing'
  | 'roof-rack'
  | 'aero-splitter'
  | 'bull-bar'
  | 'twin-turbines';

export type VehicleInteriorThemeId =
  | 'obsidian-leather'
  | 'crimson-sport'
  | 'ivory-luxury'
  | 'cyber-alcantara';

export type VehicleDecalId =
  | 'none'
  | 'racing-stripes'
  | 'side-chevrons'
  | 'zynora-crest'
  | 'cyber-grid';

export type VehicleVfxId = 'none' | 'underglow' | 'nitro-trails' | 'holo-aura';

export interface VehicleCustomizationProfile {
  category: VehicleCategoryId;
  customName: string;
  bodyColor: string;
  accentColor: string;
  paintFinish: VehiclePaintFinishId;
  rimStyle: VehicleRimStyleId;
  rimColor: string;
  headlightTint: VehicleLightTintId;
  taillightTint: VehicleLightTintId;
  exteriorAccessory: VehicleExteriorAccId;
  interiorTheme: VehicleInteriorThemeId;
  decal: VehicleDecalId;
  vfx: VehicleVfxId;
  updatedAt: string;
}

export interface UserVehicleGarageState {
  selectedCategory: VehicleCategoryId;
  configs: Record<VehicleCategoryId, VehicleCustomizationProfile>;
  favoriteCategories: VehicleCategoryId[];
}
