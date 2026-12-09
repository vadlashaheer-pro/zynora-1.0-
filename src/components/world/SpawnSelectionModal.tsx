import React, { useState } from 'react';
import { Building2, Compass, MapPin, Trees, Waves, X } from 'lucide-react';

export interface WorldSpawnPreset {
  id: 'city' | 'village' | 'beach' | 'forest';
  name: string;
  regionLabel: string;
  districtType: string;
  description: string;
  highlights: string;
  x: number;
  z: number;
  yaw: number;
  accentHex: string;
  mapPctX: number;
  mapPctY: number;
  atmosphereGradient: string;
}

export const WORLD_SPAWN_PRESETS: WorldSpawnPreset[] = [
  {
    id: 'city',
    name: 'Zynora City & Willowbrook',
    regionLabel: 'Metropolis & Residential Quarter',
    districtType: 'Urban Hub',
    description:
      'Start outside Willowbrook Residence #14 along tree-lined avenues with direct road access to Downtown Aurora Plaza, Galleria Grand Mall, Market Street, and Express Transit.',
    highlights: 'Enterable Home · Grand Mall · Toy & Fashion Shops · City Transit',
    x: -6.5,
    z: 155.5,
    yaw: Math.PI / 2,
    accentHex: '#38BDF8',
    mapPctX: 49,
    mapPctY: 57,
    atmosphereGradient: 'linear-gradient(135deg, #0F2744 0%, #164E63 55%, #0B1120 100%)',
  },
  {
    id: 'village',
    name: 'Hearthstone Village Square',
    regionLabel: 'Countryside & Farmlands',
    districtType: 'Rural Settlement',
    description:
      'Begin in the peaceful village plaza beside Hearthstone Tavern, Windcrest Windmill, golden wheat fields, farm stalls, and friendly countryside residents — connected to the city by East Highway.',
    highlights: 'Village Tavern · Windmill · Wheat Farms · East Highway to City',
    x: 356,
    z: 98,
    yaw: 0.42,
    accentHex: '#F59E0B',
    mapPctX: 67,
    mapPctY: 54,
    atmosphereGradient: 'linear-gradient(135deg, #3B2312 0%, #78350F 55%, #0B1120 100%)',
  },
  {
    id: 'beach',
    name: 'Azure Coast Marina & Beach',
    regionLabel: 'Southern Shoreline & Reefs',
    districtType: 'Coastal Resort',
    description:
      'Arrive on the sunlit sandy promenade overlooking turquoise ocean waters, wooden marina piers, drivable speedboats, and tropical reefs south of the city.',
    highlights: 'Swimming Beach · Marina Boats · Coral Reefs · South Boulevard',
    x: 0,
    z: 326,
    yaw: Math.PI,
    accentHex: '#06B6D4',
    mapPctX: 50,
    mapPctY: 66,
    atmosphereGradient: 'linear-gradient(135deg, #083344 0%, #155E75 55%, #0B1120 100%)',
  },
  {
    id: 'forest',
    name: 'Emerald Wilds Trailhead',
    regionLabel: 'Ancient Woodland & Wilderness',
    districtType: 'Wilderness Frontier',
    description:
      'Step into a quiet pine clearing on the edge of the dense forest, home to wild deer, glowing ruins, Quarry Mine caverns, and mystical Zynora forest guardians.',
    highlights: 'Old-Growth Pines · Wild Creatures · Cave Mines · West Trail',
    x: -206,
    z: 42,
    yaw: -Math.PI / 2,
    accentHex: '#10B981',
    mapPctX: 39,
    mapPctY: 52,
    atmosphereGradient: 'linear-gradient(135deg, #063022 0%, #065F46 55%, #0B1120 100%)',
  },
];

export const PREFERRED_SPAWN_STORAGE_KEY = 'zynora_preferred_spawn_v1';

interface SpawnSelectionModalProps {
  open: boolean;
  initialPresetId?: WorldSpawnPreset['id'];
  allowClose?: boolean;
  onSelectSpawn: (preset: WorldSpawnPreset, rememberDefault: boolean) => void;
  onClose?: () => void;
}

export const SpawnSelectionModal: React.FC<SpawnSelectionModalProps> = ({
  open,
  initialPresetId = 'city',
  allowClose = true,
  onSelectSpawn,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<WorldSpawnPreset['id']>(initialPresetId);
  const [rememberDefault, setRememberDefault] = useState<boolean>(true);

  if (!open) return null;

  const activePreset =
    WORLD_SPAWN_PRESETS.find((p) => p.id === selectedId) ?? WORLD_SPAWN_PRESETS[0];

  const renderIcon = (id: WorldSpawnPreset['id']) => {
    switch (id) {
      case 'city':
        return <Building2 className="w-4 h-4 shrink-0" />;
      case 'village':
        return <Compass className="w-4 h-4 shrink-0" />;
      case 'beach':
        return <Waves className="w-4 h-4 shrink-0" />;
      case 'forest':
        return <Trees className="w-4 h-4 shrink-0" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="spawn-selection-title"
    >
      <div className="w-full max-w-4xl rounded-2xl bg-[#0B1120] border border-slate-700/80 shadow-[0_32px_96px_rgba(0,0,0,0.92)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-slate-800">
          <div>
            <p className="text-xs font-medium text-slate-400">
              Zynora World Entry · Choose Your Starting Region
            </p>
            <h2
              id="spawn-selection-title"
              className="mt-1 font-display text-xl sm:text-2xl font-semibold text-white tracking-tight"
            >
              Select Starting Spawn Location
            </h2>
          </div>
          {allowClose && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Spawn Selection"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Main 2-column selection + preview layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6">
          {/* Left: Location Selector List */}
          <div className="lg:col-span-6 space-y-2.5">
            {WORLD_SPAWN_PRESETS.map((preset) => {
              const isSelected = preset.id === activePreset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedId(preset.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-800/90 border-sky-400/80 text-white'
                      : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600 hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span style={{ color: preset.accentHex }}>{renderIcon(preset.id)}</span>
                      <span className="font-semibold text-sm text-white truncate">
                        {preset.name}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">
                      {preset.districtType}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400 leading-relaxed line-clamp-2">
                    {preset.description}
                  </p>
                  <p className="mt-2 text-[11px] text-slate-500 font-mono tabular-nums">
                    {preset.regionLabel} · X {Math.round(preset.x)}m, Z {Math.round(preset.z)}m
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right: Visual Preview + Continent Position Map + Confirm CTA */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-4 rounded-xl bg-slate-900/80 border border-slate-800 p-5">
            <div>
              {/* Scenic Architectural Preview Header with Mini Continent Map */}
              <div
                className="relative h-44 rounded-lg border border-slate-700/70 overflow-hidden p-4 flex flex-col justify-between"
                style={{ background: activePreset.atmosphereGradient }}
              >
                {/* Clean continent schematic + road links + active spawn marker */}
                <svg
                  viewBox="0 0 220 110"
                  className="absolute inset-0 w-full h-full opacity-80 pointer-events-none"
                  aria-hidden="true"
                >
                  {/* Subtle continent grid */}
                  <path
                    d="M 25 22 Q 110 8 195 26 Q 208 65 182 94 Q 110 102 36 90 Q 15 60 25 22 Z"
                    fill="rgba(15, 23, 42, 0.45)"
                    stroke="rgba(148, 163, 184, 0.25)"
                    strokeWidth="1"
                  />
                  {/* Continental highway lines linking City, Village, Coast & Forest */}
                  <line x1="110" y1="18" x2="110" y2="86" stroke="rgba(226,232,240,0.35)" strokeWidth="1.5" />
                  <line x1="56" y1="58" x2="165" y2="56" stroke="rgba(226,232,240,0.35)" strokeWidth="1.5" />
                  {WORLD_SPAWN_PRESETS.map((p) => {
                    const cx = p.mapPctX * 2.2;
                    const cy = p.mapPctY * 1.1;
                    const active = p.id === activePreset.id;
                    return (
                      <g key={p.id}>
                        {active && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r="11"
                            fill="none"
                            stroke={p.accentHex}
                            strokeWidth="1.5"
                            opacity="0.7"
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={active ? 4.8 : 3}
                          fill={active ? p.accentHex : '#94A3B8'}
                          stroke="#0B1120"
                          strokeWidth="1.2"
                        />
                      </g>
                    );
                  })}
                </svg>

                <div className="relative z-10 flex items-center justify-between text-xs text-slate-200">
                  <span>{activePreset.regionLabel}</span>
                  <span className="font-mono tabular-nums text-slate-300">
                    {Math.round(activePreset.x)}m, {Math.round(activePreset.z)}m
                  </span>
                </div>

                <div className="relative z-10">
                  <h3 className="font-display text-lg font-semibold text-white">
                    {activePreset.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-200/90">
                    {activePreset.highlights}
                  </p>
                </div>
              </div>

              <p className="mt-4 text-sm text-slate-300 leading-relaxed">
                {activePreset.description}
              </p>

              <p className="mt-3 text-xs text-slate-400">
                All regions live on one seamless 2.4km continent. You can walk, ride, or drive between the City and Hearthstone Village at any time without loading screens.
              </p>
            </div>

            <div className="pt-4 border-t border-slate-800 space-y-3">
              <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberDefault}
                  onChange={(e) => setRememberDefault(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-900 text-sky-500 focus:ring-sky-500 cursor-pointer"
                />
                <span>Remember as my preferred starting location</span>
              </label>

              <button
                type="button"
                onClick={() => onSelectSpawn(activePreset, rememberDefault)}
                className="w-full py-3 px-5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <MapPin className="w-4 h-4" />
                <span>Spawn at {activePreset.name}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
