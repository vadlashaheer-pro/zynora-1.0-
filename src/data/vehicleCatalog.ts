import type {
  UserVehicleGarageState,
  VehicleCategoryId,
  VehicleCustomizationProfile,
  VehicleDecalId,
  VehicleExteriorAccId,
  VehicleInteriorThemeId,
  VehicleLightTintId,
  VehiclePaintFinishId,
  VehicleRimStyleId,
  VehicleVfxId,
} from '../types/vehicles';

export interface VehicleCategoryMeta {
  id: VehicleCategoryId;
  name: string;
  classLabel: string;
  tagline: string;
  topSpeedKmh: number;
  handlingLabel: string;
  terrain: 'Road' | 'Off-Road' | 'Water' | 'Air' | 'Urban';
  defaultColor: string;
  defaultAccent: string;
  defaultAccessory: VehicleExteriorAccId;
}

export const VEHICLE_CATEGORIES: VehicleCategoryMeta[] = [
  {
    id: 'sports-car',
    name: 'Zynora GT Coupe',
    classLabel: 'Sports Car',
    tagline: 'Balanced grand-touring coupe with sculpted aerodynamics and crisp cornering.',
    topSpeedKmh: 245,
    handlingLabel: 'Precision Grip',
    terrain: 'Road',
    defaultColor: '#E11D48',
    defaultAccent: '#22D3EE',
    defaultAccessory: 'gt-wing',
  },
  {
    id: 'supercar',
    name: 'Aether Hyper-V12',
    classLabel: 'Supercar',
    tagline: 'Low-slung mid-engine hypercar with dramatic scissor-line ducts and rear diffuser.',
    topSpeedKmh: 340,
    handlingLabel: 'Track Razor',
    terrain: 'Road',
    defaultColor: '#7C5CFF',
    defaultAccent: '#38BDF8',
    defaultAccessory: 'aero-splitter',
  },
  {
    id: 'suv',
    name: 'Aurora Sovereign SUV',
    classLabel: 'Luxury SUV',
    tagline: 'Commanding city flagship with panoramic cabin glass and metallic grille.',
    topSpeedKmh: 198,
    handlingLabel: 'All-Weather',
    terrain: 'Road',
    defaultColor: '#1E293B',
    defaultAccent: '#F59E0B',
    defaultAccessory: 'roof-rack',
  },
  {
    id: 'motorcycle',
    name: 'Vortex R1 Sportbike',
    classLabel: 'Motorcycle',
    tagline: 'Agile twin-fairing street superbike with sculpted tank and glowing wheel accents.',
    topSpeedKmh: 285,
    handlingLabel: 'Nimble Lean',
    terrain: 'Road',
    defaultColor: '#0EA5E9',
    defaultAccent: '#F472B6',
    defaultAccessory: 'none',
  },
  {
    id: 'trail-rover',
    name: 'RidgeRunner 4x4',
    classLabel: 'Off-Road Vehicle',
    tagline: 'Lifted expedition crawler with heavy treads, bull-bar, and rear spare tire.',
    topSpeedKmh: 165,
    handlingLabel: 'All-Terrain 4x4',
    terrain: 'Off-Road',
    defaultColor: '#15803D',
    defaultAccent: '#FBBF24',
    defaultAccessory: 'bull-bar',
  },
  {
    id: 'bicycle',
    name: 'Carbon Stride Evo',
    classLabel: 'Bicycle',
    tagline: 'Featherweight aero carbon frame for coastal boardwalks and village trails.',
    topSpeedKmh: 48,
    handlingLabel: 'Agile Urban',
    terrain: 'Urban',
    defaultColor: '#F8FAFC',
    defaultAccent: '#22D3EE',
    defaultAccessory: 'none',
  },
  {
    id: 'speedboat',
    name: 'Coralhaven Wave X',
    classLabel: 'Boat',
    tagline: 'Deep-V coastal hydro-speedboat built for lagoon regattas and island hopping.',
    topSpeedKmh: 128,
    handlingLabel: 'Hydroplane',
    terrain: 'Water',
    defaultColor: '#0284C7',
    defaultAccent: '#FDE047',
    defaultAccessory: 'twin-turbines',
  },
  {
    id: 'aircraft',
    name: 'Skyport VTOL Dart',
    classLabel: 'Aircraft',
    tagline: 'Sleek swept-wing personal Zynora jet with vectored twin thrusters and glass canopy.',
    topSpeedKmh: 580,
    handlingLabel: 'Aero Vector',
    terrain: 'Air',
    defaultColor: '#E2E8F0',
    defaultAccent: '#7C5CFF',
    defaultAccessory: 'twin-turbines',
  },
];

export const VEHICLE_PAINT_COLORS: { name: string; hex: string }[] = [
  { name: 'Crimson Velocity', hex: '#E11D48' },
  { name: 'Aether Violet', hex: '#7C5CFF' },
  { name: 'Glacier Cyan', hex: '#0EA5E9' },
  { name: 'Obsidian Carbon', hex: '#141824' },
  { name: 'Titanium Silver', hex: '#CBD5E1' },
  { name: 'Solar Gold', hex: '#F59E0B' },
  { name: 'Emerald Ridge', hex: '#15803D' },
  { name: 'Pearl Ivory', hex: '#F8FAFC' },
  { name: 'Sunset Orange', hex: '#F97316' },
  { name: 'Midnight Navy', hex: '#1E3A8A' },
];

export const VEHICLE_PAINT_FINISHES: {
  id: VehiclePaintFinishId;
  label: string;
  roughness: number;
  metalness: number;
  clearcoat: number;
  iridescence: number;
}[] = [
  { id: 'gloss', label: 'Gloss', roughness: 0.18, metalness: 0.35, clearcoat: 1.0, iridescence: 0 },
  { id: 'metallic', label: 'Metallic', roughness: 0.22, metalness: 0.82, clearcoat: 0.9, iridescence: 0 },
  { id: 'matte', label: 'Stealth Matte', roughness: 0.72, metalness: 0.15, clearcoat: 0.05, iridescence: 0 },
  { id: 'pearl-iridescent', label: 'Pearl Chroma', roughness: 0.16, metalness: 0.55, clearcoat: 1.0, iridescence: 0.95 },
  { id: 'chrome', label: 'Mirror Chrome', roughness: 0.08, metalness: 0.98, clearcoat: 1.0, iridescence: 0.2 },
];

export const VEHICLE_RIM_STYLES: { id: VehicleRimStyleId; label: string }[] = [
  { id: 'sport-5spoke', label: '5-Spoke Sport' },
  { id: 'turbine', label: 'Aero Turbine' },
  { id: 'offroad-deep', label: 'Off-Road Deep' },
  { id: 'gold-mesh', label: 'Royal Mesh' },
  { id: 'cyber-disc', label: 'Cyber Disc' },
];

export const VEHICLE_LIGHT_TINTS: { id: VehicleLightTintId; label: string; hex: string }[] = [
  { id: 'xenon-white', label: 'Xenon White', hex: '#FFFBEB' },
  { id: 'ice-cyan', label: 'Ice Cyan', hex: '#22D3EE' },
  { id: 'amber-gold', label: 'Amber Gold', hex: '#FBBF24' },
  { id: 'plasma-violet', label: 'Plasma Violet', hex: '#A855F7' },
  { id: 'crimson-led', label: 'Crimson LED', hex: '#EF4444' },
];

export const VEHICLE_EXTERIOR_ACCESSORIES: { id: VehicleExteriorAccId; label: string }[] = [
  { id: 'none', label: 'Clean Stock' },
  { id: 'gt-wing', label: 'Carbon GT Wing' },
  { id: 'aero-splitter', label: 'Track Aero Kit' },
  { id: 'roof-rack', label: 'Expedition Rack' },
  { id: 'bull-bar', label: 'Reinforced Bull-Bar' },
  { id: 'twin-turbines', label: 'Twin Booster Pods' },
];

export const VEHICLE_INTERIOR_THEMES: { id: VehicleInteriorThemeId; label: string; hex: string }[] = [
  { id: 'obsidian-leather', label: 'Obsidian Leather', hex: '#141826' },
  { id: 'crimson-sport', label: 'Crimson Sport', hex: '#7F1D1D' },
  { id: 'ivory-luxury', label: 'Ivory Luxury', hex: '#E5DFD5' },
  { id: 'cyber-alcantara', label: 'Cyber Alcantara', hex: '#164E63' },
];

export const VEHICLE_DECALS: { id: VehicleDecalId; label: string }[] = [
  { id: 'none', label: 'Clean Paint' },
  { id: 'racing-stripes', label: 'Twin Racing Stripes' },
  { id: 'side-chevrons', label: 'Side Aero Chevrons' },
  { id: 'zynora-crest', label: 'Zynora Crest Trim' },
  { id: 'cyber-grid', label: 'Cyber Grid Lines' },
];

export const VEHICLE_VFX_OPTIONS: { id: VehicleVfxId; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'underglow', label: 'Chassis Underglow' },
  { id: 'nitro-trails', label: 'Exhaust Thruster Glow' },
  { id: 'holo-aura', label: 'Holo Energy Ring' },
];

export function createDefaultVehicleProfile(category: VehicleCategoryId): VehicleCustomizationProfile {
  const meta = VEHICLE_CATEGORIES.find((c) => c.id === category) ?? VEHICLE_CATEGORIES[0];
  return {
    category,
    customName: meta.name,
    bodyColor: meta.defaultColor,
    accentColor: meta.defaultAccent,
    paintFinish: category === 'supercar' ? 'pearl-iridescent' : 'metallic',
    rimStyle: category === 'trail-rover' ? 'offroad-deep' : 'sport-5spoke',
    rimColor: '#E2E8F0',
    headlightTint: category === 'supercar' || category === 'aircraft' ? 'ice-cyan' : 'xenon-white',
    taillightTint: 'crimson-led',
    exteriorAccessory: meta.defaultAccessory,
    interiorTheme: 'obsidian-leather',
    decal: category === 'sports-car' || category === 'supercar' ? 'racing-stripes' : 'none',
    vfx: category === 'supercar' ? 'underglow' : 'none',
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultGarageState(): UserVehicleGarageState {
  const configs = VEHICLE_CATEGORIES.reduce(
    (acc, meta) => {
      acc[meta.id] = createDefaultVehicleProfile(meta.id);
      return acc;
    },
    {} as Record<VehicleCategoryId, VehicleCustomizationProfile>
  );
  return {
    selectedCategory: 'sports-car',
    configs,
    favoriteCategories: ['sports-car', 'supercar'],
  };
}
