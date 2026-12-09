import React, { useMemo, useState } from 'react';
import {
  Car,
  CheckCircle2,
  Compass,
  Footprints,
  HelpCircle,
  Home,
  MapPin,
  Mountain,
  Navigation,
  Route,
  Search,
  Star,
  X,
} from 'lucide-react';
import {
  CONTINUOUS_BIOMES,
  CONTINUOUS_LANDMARKS,
  CONTINUOUS_WORLD_HALF_SIZE,
  UNDERGROUND_CAVES,
  type ContinuousBiomeId,
} from '../../world/continuous/worldBiomeMath';
import {
  computeGpsRoute,
  type GpsDestination,
  type GpsRouteSummary,
} from '../../world/continuous/gpsNavigationSystem';

interface CentralValleyMapModalProps {
  open: boolean;
  onClose: () => void;
  playerPos: { x: number; z: number; yaw: number; cameraYaw: number };
  currentBiomeId: ContinuousBiomeId;
  discoveredLocationIds: string[];
  placedBlockCount?: number;
  farmPlotCount?: number;
  settlementTier?: string;
  customSpawnPoint?: { x: number; y: number; z: number; yaw: number; label: string } | null;
  activeWorldEvent?: { title: string; locationLabel: string; x: number; z: number; remainingSec: number } | null;
  activeGpsDestination?: GpsDestination | null;
  onSetGpsDestination?: (dest: GpsDestination | null) => void;
}

const BIOME_ZONES: Array<{ id: ContinuousBiomeId; label: string; x: number; y: number; color: string }> = [
  { id: 'polar', label: 'Glacierheim Polar', x: 50, y: 12, color: '#BAE6FD' },
  { id: 'mountains', label: 'Frostpeak Alps', x: 50, y: 26, color: '#CBD5E1' },
  { id: 'fantasy-kingdom', label: 'Aethelgard Kingdom', x: 18, y: 26, color: '#C084FC' },
  { id: 'dense-forest', label: 'Emerald Wilds', x: 24, y: 48, color: '#34D399' },
  { id: 'downtown-city', label: 'Zynora Metropolis', x: 50, y: 49, color: '#38BDF8' },
  { id: 'suburbs', label: 'Willowbrook', x: 50, y: 56, color: '#22D3EE' },
  { id: 'village', label: 'Hearthstone Villages', x: 67, y: 54, color: '#FBBF24' },
  { id: 'volcanic', label: 'Obsidian Rift', x: 84, y: 26, color: '#FB7185' },
  { id: 'desert', label: 'Sunspire Desert', x: 78, y: 74, color: '#F59E0B' },
  { id: 'ocean-coast', label: 'Azure Ocean', x: 42, y: 80, color: '#0EA5E9' },
  { id: 'tropical-island', label: 'Coralhaven Islands', x: 22, y: 86, color: '#2DD4BF' },
];

const QUICK_LIFE_DESTINATIONS: GpsDestination[] = [
  {
    id: 'willow-home',
    name: 'Willowbrook Residence #14 (Home)',
    subtitle: 'Furnished Multi-Room Home · Living, Bedroom, Wardrobe & Kitchen',
    category: 'home',
    x: -14.0,
    z: 155.5,
    accentHex: '#10B981',
  },
  {
    id: 'galleria-grand-mall',
    name: 'Zynora Galleria Grand Shopping Mall',
    subtitle: '2-Storey Mall · Food Court, Fashion, Tech, Furniture & Parking',
    category: 'shop',
    x: 156.0,
    z: 40.0,
    accentHex: '#EC4899',
  },
  {
    id: 'zynora-crest-mansion',
    name: 'Zynora Crest Luxury Mansion & Pool',
    subtitle: 'Enterable 2-Storey Estate · Grand Staircase, Master Suite & Pool',
    category: 'home',
    x: 82.0,
    z: 171.0,
    accentHex: '#F59E0B',
  },
  {
    id: 'willow-cafe',
    name: 'Café Lumière & Bistro',
    subtitle: 'Enterable Café · Espresso, Pastries & Dining',
    category: 'shop',
    x: -19.5,
    z: 134.5,
    accentHex: '#F59E0B',
  },
  {
    id: 'willow-market',
    name: 'Willowbrook Fresh Market',
    subtitle: 'Enterable Supermarket · Groceries, Produce & Seeds',
    category: 'shop',
    x: -19.5,
    z: 114.0,
    accentHex: '#10B981',
  },
  {
    id: 'willow-garage',
    name: 'Willowbrook Auto Garage & Workshop',
    subtitle: 'Enterable Garage · Mechanic Viktor, Tune-Up & Workbench',
    category: 'shop',
    x: -19.5,
    z: 176.0,
    accentHex: '#D97706',
  },
  {
    id: 'willow-transit',
    name: 'Willowbrook Express Bus Stop',
    subtitle: 'Public Transit Hub · Downtown, Marina & Hearthstone',
    category: 'landmark',
    x: -9.6,
    z: 144.5,
    accentHex: '#38BDF8',
  },
  {
    id: 'willow-library',
    name: 'Willowbrook Reading Lounge & Library',
    subtitle: 'Enterable Library · World Chronicles & Quiet Study',
    category: 'landmark',
    x: 20.5,
    z: 162.0,
    accentHex: '#8B5CF6',
  },
  {
    id: 'downtown-office',
    name: 'Downtown Zynora Civic Office & Co-Work',
    subtitle: 'Enterable Office · Work Shifts (+45 ZC) & Bus Stop',
    category: 'shop',
    x: -18.5,
    z: 24.0,
    accentHex: '#0EA5E9',
  },
  {
    id: 'royal-citadel-vista',
    name: 'Aethelgard Crown Citadel & Waterfall',
    subtitle: 'Hilltop Royal Castle & Cascading Plunge Pool',
    category: 'landmark',
    x: 138,
    z: 100,
    accentHex: '#A855F7',
  },
];

function formatEta(sec: number): string {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s.toString().padStart(2, '0')}s`;
}

export function CentralValleyMapModal({
  open,
  onClose,
  playerPos,
  currentBiomeId,
  discoveredLocationIds,
  placedBlockCount = 0,
  farmPlotCount = 0,
  settlementTier = 'Camp',
  customSpawnPoint = null,
  activeWorldEvent = null,
  activeGpsDestination = null,
  onSetGpsDestination,
}: CentralValleyMapModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [favoriteIds, setFavoriteIds] = useState<string[]>(['willow-home', 'willow-cafe']);
  const [selectedDest, setSelectedDest] = useState<GpsDestination>(() =>
    activeGpsDestination ?? {
      id: CONTINUOUS_LANDMARKS[0].id,
      name: CONTINUOUS_LANDMARKS[0].name,
      subtitle: CONTINUOUS_LANDMARKS[0].subtitle,
      category: 'landmark',
      x: CONTINUOUS_LANDMARKS[0].x,
      z: CONTINUOUS_LANDMARKS[0].z,
      accentHex: '#22D3EE',
    }
  );

  const allDestinations = useMemo<GpsDestination[]>(() => {
    const list: GpsDestination[] = [...QUICK_LIFE_DESTINATIONS];
    if (customSpawnPoint) {
      list.push({
        id: 'personal-spawn',
        name: `Personal Spawn: ${customSpawnPoint.label}`,
        subtitle: 'Custom Saved Checkpoint',
        category: 'home',
        x: customSpawnPoint.x,
        z: customSpawnPoint.z,
        accentHex: '#10B981',
      });
    }
    if (activeWorldEvent) {
      list.push({
        id: 'active-world-event',
        name: activeWorldEvent.title,
        subtitle: `Live Event · ${activeWorldEvent.locationLabel}`,
        category: 'event',
        x: activeWorldEvent.x,
        z: activeWorldEvent.z,
        accentHex: '#C084FC',
      });
    }
    for (const loc of CONTINUOUS_LANDMARKS) {
      list.push({
        id: loc.id,
        name: loc.name,
        subtitle: loc.subtitle,
        category: 'landmark',
        x: loc.x,
        z: loc.z,
        accentHex: '#22D3EE',
      });
    }
    for (const cave of UNDERGROUND_CAVES) {
      list.push({
        id: cave.id,
        name: cave.name,
        subtitle: 'Underground Crystal & Ore Cavern',
        category: 'cave',
        x: cave.x,
        z: cave.z,
        accentHex: '#F59E0B',
      });
    }
    return list;
  }, [customSpawnPoint, activeWorldEvent]);

  const filteredDestinations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = q
      ? allDestinations.filter(
          (d) =>
            d.name.toLowerCase().includes(q) ||
            (d.subtitle ?? '').toLowerCase().includes(q)
        )
      : allDestinations;
    // Favorites rise to top cleanly
    return [...base].sort((a, b) => {
      const fa = favoriteIds.includes(a.id) ? 0 : 1;
      const fb = favoriteIds.includes(b.id) ? 0 : 1;
      return fa - fb;
    });
  }, [allDestinations, searchQuery, favoriteIds]);

  const previewRoute = useMemo<GpsRouteSummary>(
    () => computeGpsRoute(playerPos.x, playerPos.z, selectedDest),
    [playerPos.x, playerPos.z, selectedDest]
  );

  const activeRoute = useMemo<GpsRouteSummary | null>(
    () => (activeGpsDestination ? computeGpsRoute(playerPos.x, playerPos.z, activeGpsDestination) : null),
    [playerPos.x, playerPos.z, activeGpsDestination]
  );

  if (!open) return null;

  const extent = CONTINUOUS_WORLD_HALF_SIZE;
  const toMapX = (wx: number) => Math.max(4, Math.min(96, 50 + (wx / extent) * 46));
  const toMapY = (wz: number) => Math.max(4, Math.min(96, 50 + (wz / extent) * 46));

  const px = toMapX(playerPos.x);
  const py = toMapY(playerPos.z);
  const headingDeg = (-playerPos.yaw * 180) / Math.PI + 180;

  const discoveredCount = CONTINUOUS_LANDMARKS.filter((l) => discoveredLocationIds.includes(l.id)).length;
  const activeBiome = CONTINUOUS_BIOMES[currentBiomeId];

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * 100;
    const relY = ((e.clientY - rect.top) / rect.height) * 100;
    const worldX = Math.round(((relX - 50) / 46) * extent);
    const worldZ = Math.round(((relY - 50) / 46) * extent);
    setSelectedDest({
      id: `custom-${worldX}-${worldZ}`,
      name: `Custom Pin (${worldX}m, ${worldZ}m)`,
      subtitle: 'Custom Map Waypoint',
      category: 'custom',
      x: worldX,
      z: worldZ,
      accentHex: '#F43F5E',
    });
  };

  const toggleFavorite = (id: string) => {
    setFavoriteIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const routeToDraw = activeRoute ?? previewRoute;
  const polylinePoints = routeToDraw.points.map((pt) => `${toMapX(pt.x)},${toMapY(pt.z)}`).join(' ');
  const isSelectedActive = activeGpsDestination?.id === selectedDest.id;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Zynora Seamless Continent Map & GPS Navigation"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#040712]/90 p-3 sm:p-6"
    >
      <div className="w-full max-w-5xl rounded-2xl bg-[#0A0F24] border border-white/[0.14] shadow-[0_28px_90px_rgba(0,0,0,0.88)] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#132044] border border-[#22D3EE]/40 flex items-center justify-center">
              <Compass className="w-5 h-5 text-[#22D3EE]" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-semibold text-white">
                Zynora Continent Map &amp; Live GPS
              </h2>
              <p className="text-xs text-[#98A4C8] tabular-nums">
                2.4 km × 2.4 km Seamless World · In{' '}
                <span className="text-white font-medium">{activeBiome.name}</span> · {discoveredCount}/
                {CONTINUOUS_LANDMARKS.length} Discovered · Click anywhere to drop a GPS pin
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Continent Map"
            className="h-9 w-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] text-[#B8C2E0] hover:text-white inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Continuous World Map Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-4 sm:p-5 bg-[#070B19] border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col gap-3">
            <div
              onClick={handleMapClick}
              className="relative w-full aspect-square max-h-[520px] rounded-2xl border border-white/[0.12] bg-[#0B2A48] overflow-hidden cursor-crosshair"
            >
              <svg viewBox="0 0 100 100" className="w-full h-full">
                {/* Ocean base */}
                <rect x="0" y="0" width="100" height="100" fill="#0B3B5E" />
                {/* Polar Glacierheim Continent (North) */}
                <path
                  d="M 0,0 L 100,0 L 100,24 Q 72,28 50,23 Q 25,27 0,21 Z"
                  fill="#DCEBFA"
                  fillOpacity="0.86"
                />
                {/* Main Central Continent Landmass */}
                <path
                  d="M 4,22 Q 50,18 96,23 L 96,86 Q 74,90 62,74 Q 44,64 26,68 Q 10,66 4,56 Z"
                  fill="#29523A"
                />
                {/* Alpine Mountains Belt */}
                <path d="M 22,22 Q 50,18 76,24 Q 68,36 32,35 Z" fill="#5A697B" fillOpacity="0.82" />
                {/* Aethelgard Fantasy Kingdom (NW) */}
                <ellipse cx="19" cy="27" rx="14" ry="11" fill="#4C2B7A" fillOpacity="0.82" />
                {/* Obsidian Volcanic Highlands (NE) */}
                <ellipse cx="83" cy="27" rx="13" ry="11" fill="#3F242C" fillOpacity="0.88" />
                {/* Emerald Wilds Dense Forest (West) */}
                <ellipse cx="24" cy="49" rx="17" ry="15" fill="#174430" fillOpacity="0.88" />
                {/* Sunspire Desert & Canyons (SE) */}
                <path d="M 60,56 Q 82,52 96,62 L 96,92 Q 74,94 60,76 Z" fill="#C49A5A" fillOpacity="0.86" />
                {/* Zynora Metropolis Concrete Core */}
                <rect x="41" y="42" width="18" height="14" rx="2.5" fill="#334155" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="0.4" />
                {/* Willowbrook Suburbs */}
                <rect x="44" y="56" width="12" height="7" rx="1.5" fill="#3C6B4E" stroke="#22D3EE" strokeOpacity="0.4" strokeWidth="0.3" />
                {/* Tropical Islands */}
                <ellipse cx="22" cy="84" rx="8" ry="6" fill="#2A7B55" stroke="#DFBE7E" strokeWidth="1.1" />
                <ellipse cx="48" cy="88" rx="6" ry="4.5" fill="#2A7B55" stroke="#DFBE7E" strokeWidth="1.0" />

                {/* Silverwind River */}
                <path
                  d="M 55,22 Q 61,40 60,55 Q 57,66 52,74"
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="1.8"
                  strokeOpacity="0.85"
                />

                {/* Continuous World Highways */}
                <line x1="50" y1="14" x2="50" y2="66" stroke="#E2E8F0" strokeOpacity="0.65" strokeWidth="1.1" />
                <line x1="16" y1="50" x2="86" y2="54" stroke="#E2E8F0" strokeOpacity="0.6" strokeWidth="1.0" />
                <line x1="50" y1="52" x2="76" y2="74" stroke="#FDE68A" strokeOpacity="0.55" strokeWidth="0.9" strokeDasharray="1.8 1.2" />
                <line x1="50" y1="48" x2="18" y2="27" stroke="#C084FC" strokeOpacity="0.55" strokeWidth="0.9" strokeDasharray="1.8 1.2" />

                {/* LIVE CALCULATED GPS ROUTE POLYLINE (Road Network + Terrain) */}
                {routeToDraw.points.length >= 2 && (
                  <>
                    <polyline
                      points={polylinePoints}
                      fill="none"
                      stroke={activeRoute ? '#22D3EE' : '#FBBF24'}
                      strokeOpacity="0.32"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <polyline
                      points={polylinePoints}
                      fill="none"
                      stroke={activeRoute ? '#67E8F9' : '#FDE68A'}
                      strokeWidth="1.25"
                      strokeDasharray="2.2 1.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                )}

                {/* Underground Cave Entrances */}
                {UNDERGROUND_CAVES.map((cave) => (
                  <circle
                    key={cave.id}
                    cx={toMapX(cave.x)}
                    cy={toMapY(cave.z)}
                    r="1.4"
                    fill="#F59E0B"
                    stroke="#0F172A"
                    strokeWidth="0.4"
                  />
                ))}

                {/* Selected / Active GPS Destination Target Ring */}
                <g transform={`translate(${toMapX(selectedDest.x)}, ${toMapY(selectedDest.z)})`}>
                  <circle
                    r="3.2"
                    fill="none"
                    stroke={selectedDest.accentHex || '#22D3EE'}
                    strokeWidth="0.85"
                  />
                  <circle r="1.2" fill={selectedDest.accentHex || '#22D3EE'} stroke="#FFFFFF" strokeWidth="0.45" />
                </g>

                {/* Active Live World Event Marker */}
                {activeWorldEvent && (
                  <g transform={`translate(${toMapX(activeWorldEvent.x)}, ${toMapY(activeWorldEvent.z)})`}>
                    <circle r="3.4" fill="none" stroke="#A855F7" strokeWidth="0.7" />
                    <circle r="1.5" fill="#C084FC" stroke="#FFFFFF" strokeWidth="0.45" />
                  </g>
                )}

                {/* Live Player Position & Heading */}
                <g transform={`translate(${px}, ${py}) rotate(${headingDeg})`}>
                  <polygon points="0,-6.5 3.6,0 -3.6,0" fill="#22D3EE" fillOpacity="0.28" />
                  <polygon points="0,-3 2.2,2.4 0,1.2 -2.2,2.4" fill="#FFFFFF" stroke="#22D3EE" strokeWidth="0.55" />
                </g>
              </svg>

              {/* Subtle Biome Labels */}
              {BIOME_ZONES.map((z) => (
                <span
                  key={z.id}
                  style={{ left: `${z.x}%`, top: `${z.y}%`, color: z.color }}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-[9px] font-bold uppercase tracking-wider drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] whitespace-nowrap opacity-85"
                >
                  {z.label}
                </span>
              ))}

              {/* Landmark Discovery Pins */}
              {CONTINUOUS_LANDMARKS.map((loc) => {
                const found = discoveredLocationIds.includes(loc.id);
                const selected = loc.id === selectedDest.id;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setSelectedDest({
                        id: loc.id,
                        name: loc.name,
                        subtitle: loc.subtitle,
                        category: 'landmark',
                        x: loc.x,
                        z: loc.z,
                        accentHex: '#22D3EE',
                      });
                    }}
                    style={{ left: `${toMapX(loc.x)}%`, top: `${toMapY(loc.z)}%` }}
                    title={loc.name}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border flex items-center justify-center transition-transform cursor-pointer ${
                      selected
                        ? 'bg-[#22D3EE] border-white text-[#050914] scale-125 z-20'
                        : found
                          ? 'bg-emerald-500/90 border-white/80 text-[#050914] z-10'
                          : 'bg-[#0A1128]/90 border-amber-300/75 text-amber-200 hover:scale-110'
                    }`}
                  >
                    {found ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : loc.category === 'dungeon' ? (
                      <HelpCircle className="w-3 h-3" />
                    ) : (
                      <MapPin className="w-3 h-3" />
                    )}
                  </button>
                );
              })}

              {/* Compass & Legend */}
              <div className="pointer-events-none absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#080D1F]/92 border border-white/[0.16] flex items-center justify-center text-[10px] font-mono font-bold text-[#67E8F9]">
                N
              </div>
              <div className="pointer-events-none absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[#080D1F]/92 border border-white/[0.12] text-[10px] text-[#B6C1DF] flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1 text-white">
                  <Navigation className="w-3 h-3 text-[#22D3EE]" /> You
                </span>
                <span className="inline-flex items-center gap-1 text-[#67E8F9]">
                  <Route className="w-3 h-3" /> GPS Route
                </span>
                <span className="inline-flex items-center gap-1">
                  <Mountain className="w-3 h-3 text-amber-300" /> Cave
                </span>
              </div>
            </div>
          </div>

          {/* Right Panel: Real GPS Route Planner, Search & Destination Directory */}
          <div className="lg:col-span-5 p-4 sm:p-5 flex flex-col gap-3.5">
            {/* Search Destinations */}
            <div className="relative">
              <Search className="w-4 h-4 text-[#8E9AC0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search cities, cafés, home, castles, caves..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] focus:border-[#22D3EE] focus:outline-none text-xs text-white placeholder:text-[#7D8AB0]"
              />
            </div>

            {/* Selected Destination GPS Card */}
            <div className="p-4 rounded-xl bg-[#0F1836] border border-[#22D3EE]/35 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#67E8F9]">
                    {previewRoute.viaRoads ? 'Highway & Bridge GPS Route' : 'Direct Terrain GPS Route'}
                  </p>
                  <h3 className="font-display text-base font-semibold text-white truncate">
                    {selectedDest.name}
                  </h3>
                  {selectedDest.subtitle && (
                    <p className="text-[11px] text-[#98A4C8] truncate">{selectedDest.subtitle}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => toggleFavorite(selectedDest.id)}
                  aria-label="Toggle Favorite Destination"
                  className={`p-1.5 rounded-lg border cursor-pointer shrink-0 ${
                    favoriteIds.includes(selectedDest.id)
                      ? 'bg-amber-400/20 border-amber-300/60 text-amber-300'
                      : 'bg-white/[0.04] border-white/[0.1] text-[#8E9AC0] hover:text-white'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                <div className="rounded-lg bg-white/[0.04] px-2.5 py-1.5">
                  <p className="text-[10px] text-[#8E9AC0]">Distance</p>
                  <p className="font-mono font-semibold text-white tabular-nums">{previewRoute.totalDistanceM}m</p>
                </div>
                <div className="rounded-lg bg-white/[0.04] px-2.5 py-1.5">
                  <p className="text-[10px] text-[#8E9AC0] inline-flex items-center gap-1">
                    <Footprints className="w-2.5 h-2.5" /> Walk
                  </p>
                  <p className="font-mono font-semibold text-emerald-300 tabular-nums">
                    {formatEta(previewRoute.walkEtaSec)}
                  </p>
                </div>
                <div className="rounded-lg bg-white/[0.04] px-2.5 py-1.5">
                  <p className="text-[10px] text-[#8E9AC0] inline-flex items-center gap-1">
                    <Car className="w-2.5 h-2.5" /> Drive
                  </p>
                  <p className="font-mono font-semibold text-[#67E8F9] tabular-nums">
                    {formatEta(previewRoute.driveEtaSec)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onSetGpsDestination?.(selectedDest);
                    onClose();
                  }}
                  className="flex-1 py-2 px-3 rounded-xl bg-[#22D3EE] hover:bg-[#38BDF8] text-[#050914] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Route className="w-3.5 h-3.5" />
                  <span>{isSelectedActive ? 'Resume 3D GPS Route' : 'Set 3D GPS Waypoint'}</span>
                </button>
                {activeGpsDestination && (
                  <button
                    type="button"
                    onClick={() => onSetGpsDestination?.(null)}
                    className="py-2 px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/45 text-rose-100 font-semibold text-xs cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Player Settlement Summary */}
            <div className="px-3 py-2.5 rounded-xl bg-emerald-500/[0.08] border border-emerald-400/25 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Home className="w-4 h-4 text-emerald-300 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">Settlement: {settlementTier}</p>
                  <p className="text-[10.5px] text-[#9EEAF9] tabular-nums">
                    {placedBlockCount} Blocks · {farmPlotCount} Farms
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDest(QUICK_LIFE_DESTINATIONS[0])}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-100 text-[10.5px] font-semibold cursor-pointer shrink-0"
              >
                Home
              </button>
            </div>

            {/* Searchable Destination Directory */}
            <div className="space-y-1.5 flex-1 max-h-52 overflow-y-auto pr-1">
              {filteredDestinations.map((dest) => {
                const found = discoveredLocationIds.includes(dest.id);
                const isFav = favoriteIds.includes(dest.id);
                const d = Math.round(Math.hypot(dest.x - playerPos.x, dest.z - playerPos.z));
                return (
                  <button
                    key={dest.id}
                    type="button"
                    onClick={() => setSelectedDest(dest)}
                    className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 text-xs cursor-pointer ${
                      selectedDest.id === dest.id
                        ? 'bg-[#17234A] border-[#22D3EE] text-white'
                        : 'bg-white/[0.025] border-white/[0.07] text-[#A8B3D4] hover:text-white'
                    }`}
                  >
                    <span className="truncate font-medium">
                      {isFav ? '★ ' : found ? '✓ ' : ''}
                      {dest.name}
                    </span>
                    <span className="font-mono text-[10px] text-[#8E9AC0] shrink-0 tabular-nums">
                      {d}m
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
