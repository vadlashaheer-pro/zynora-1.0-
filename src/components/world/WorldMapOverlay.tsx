import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  HelpCircle,
  MapPin,
  Navigation,
  Sparkles,
  X,
} from 'lucide-react';
import { ZYNORA_REGIONS } from '../../data/zynoraWorldData';
import type { MysteryCase, WorldRegionId } from '../../types/zynoraWorld';
import { Button } from '../ui/Button';

interface WorldMapOverlayProps {
  open: boolean;
  onClose: () => void;
  currentRegion: WorldRegionId;
  discoveredRegions: WorldRegionId[];
  playerPos: { x: number; z: number; yaw: number };
  mysteries: MysteryCase[];
  solvedMysteryIds: string[];
  discoveredClues: Record<string, string[]>;
  onFastTravel: (regionId: WorldRegionId) => void;
  onOpenMystery: (mysteryId: string) => void;
}

const REGION_CONNECTIONS: [WorldRegionId, WorldRegionId][] = [
  ['modern-city', 'forest-region'],
  ['modern-city', 'village-region'],
  ['modern-city', 'fantasy-kingdom'],
  ['modern-city', 'island-paradise'],
  ['forest-region', 'fantasy-kingdom'],
  ['village-region', 'island-paradise'],
];

export function WorldMapOverlay({
  open,
  onClose,
  currentRegion,
  discoveredRegions,
  playerPos,
  mysteries,
  solvedMysteryIds,
  discoveredClues,
  onFastTravel,
  onOpenMystery,
}: WorldMapOverlayProps) {
  const [selectedRegionId, setSelectedRegionId] = useState<WorldRegionId>(currentRegion);

  const selectedRegion = useMemo(
    () => ZYNORA_REGIONS.find((r) => r.id === selectedRegionId) ?? ZYNORA_REGIONS[0],
    [selectedRegionId]
  );

  const regionMysteries = useMemo(
    () => mysteries.filter((m) => m.regionId === selectedRegion.id),
    [mysteries, selectedRegion.id]
  );

  if (!open) return null;

  // Convert world coordinates (-128..128) to SVG map percentage (8..92)
  const playerMapX = Math.max(6, Math.min(94, 50 + (playerPos.x / 132) * 44));
  const playerMapY = Math.max(6, Math.min(94, 50 + (playerPos.z / 132) * 44));
  const headingDeg = (-playerPos.yaw * 180) / Math.PI + 180;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Zynora World Map"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#040712]/88 p-3 sm:p-6"
    >
      <div className="w-full max-w-5xl rounded-2xl bg-[#0A0F24] border border-white/[0.14] shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#162044] border border-[#22D3EE]/40 flex items-center justify-center">
              <Compass className="w-5 h-5 text-[#22D3EE]" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-semibold text-white">
                Zynora World Atlas
              </h2>
              <p className="text-xs text-[#94A0C2]">
                {discoveredRegions.length}/5 Regions Discovered · {solvedMysteryIds.length}/{mysteries.length} Mysteries Solved
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close World Map"
            className="h-9 w-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] text-[#B8C2E0] hover:text-white inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Interactive Map Canvas */}
          <div className="lg:col-span-7 p-4 sm:p-5 bg-[#070B19] border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col justify-between gap-3">
            <div className="relative w-full aspect-[16/11] rounded-2xl border border-white/[0.1] bg-[#0B162E] overflow-hidden">
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <defs>
                  <radialGradient id="oceanGrad" cx="50%" cy="50%" r="70%">
                    <stop offset="0%" stopColor="#12274A" />
                    <stop offset="100%" stopColor="#071124" />
                  </radialGradient>
                </defs>
                {/* Ocean base */}
                <rect x="0" y="0" width="100" height="100" fill="url(#oceanGrad)" />

                {/* Subtle grid lines */}
                {[20, 40, 60, 80].map((v) => (
                  <g key={v} opacity="0.12">
                    <line x1={v} y1="0" x2={v} y2="100" stroke="#67E8F9" strokeWidth="0.25" />
                    <line x1="0" y1={v} x2="100" y2={v} stroke="#67E8F9" strokeWidth="0.25" />
                  </g>
                ))}

                {/* Stylized Mainland Continent Silhouette */}
                <path
                  d="M12,35 C12,18 28,12 46,16 C56,10 82,12 88,28 C92,42 84,56 76,66 C66,76 58,64 46,68 C32,74 16,66 14,50 Z"
                  fill="#182C3E"
                  stroke="#38BDF8"
                  strokeOpacity="0.25"
                  strokeWidth="0.6"
                />
                {/* Tropical Island Silhouette (SE) */}
                <ellipse
                  cx="78"
                  cy="79"
                  rx="13"
                  ry="9.5"
                  fill="#2C3E34"
                  stroke="#FDE68A"
                  strokeOpacity="0.4"
                  strokeWidth="0.7"
                />

                {/* Inter-Region Roads & Sea Bridge */}
                {REGION_CONNECTIONS.map(([aId, bId]) => {
                  const a = ZYNORA_REGIONS.find((r) => r.id === aId);
                  const b = ZYNORA_REGIONS.find((r) => r.id === bId);
                  if (!a || !b) return null;
                  return (
                    <line
                      key={`${aId}-${bId}`}
                      x1={a.mapCoords.x}
                      y1={a.mapCoords.y}
                      x2={b.mapCoords.x}
                      y2={b.mapCoords.y}
                      stroke="#67E8F9"
                      strokeOpacity="0.32"
                      strokeWidth="0.7"
                      strokeDasharray={bId === 'island-paradise' ? '1.6 1.2' : undefined}
                    />
                  );
                })}

                {/* Region Biome Halos */}
                {ZYNORA_REGIONS.map((region) => {
                  const selected = region.id === selectedRegion.id;
                  return (
                    <circle
                      key={`halo-${region.id}`}
                      cx={region.mapCoords.x}
                      cy={region.mapCoords.y}
                      r={selected ? 11.5 : 8.5}
                      fill={region.accentHex}
                      fillOpacity={selected ? 0.2 : 0.1}
                      stroke={region.accentHex}
                      strokeOpacity={selected ? 0.85 : 0.35}
                      strokeWidth={selected ? 0.8 : 0.4}
                    />
                  );
                })}

                {/* Live Player Marker */}
                <g transform={`translate(${playerMapX}, ${playerMapY}) rotate(${headingDeg})`}>
                  <polygon
                    points="0,-3.2 2.4,2.6 0,1.4 -2.4,2.6"
                    fill="#FFFFFF"
                    stroke="#22D3EE"
                    strokeWidth="0.6"
                  />
                </g>
              </svg>

              {/* Clickable Region Pins */}
              {ZYNORA_REGIONS.map((region) => {
                const isSelected = region.id === selectedRegion.id;
                const isCurrent = region.id === currentRegion;
                const isDiscovered = discoveredRegions.includes(region.id);
                const regionCases = mysteries.filter((m) => m.regionId === region.id);
                const hasUnsolved = regionCases.some((m) => !solvedMysteryIds.includes(m.id));
                const allSolved =
                  regionCases.length > 0 &&
                  regionCases.every((m) => solvedMysteryIds.includes(m.id));

                return (
                  <button
                    key={region.id}
                    type="button"
                    onClick={() => setSelectedRegionId(region.id)}
                    style={{
                      left: `${region.mapCoords.x}%`,
                      top: `${region.mapCoords.y}%`,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl border text-left transition-transform cursor-pointer ${
                      isSelected
                        ? 'bg-[#121D42] border-[#22D3EE] scale-105 z-10 shadow-[0_8px_24px_rgba(0,0,0,0.65)]'
                        : 'bg-[#0A1128]/92 border-white/[0.18] hover:border-white/40'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: region.accentHex }}
                      />
                      <span className="text-[11px] font-semibold text-white whitespace-nowrap">
                        {region.name}
                      </span>
                      {hasUnsolved && (
                        <HelpCircle className="w-3 h-3 text-amber-300 shrink-0" aria-label="Active mystery" />
                      )}
                      {allSolved && (
                        <CheckCircle2 className="w-3 h-3 text-emerald-300 shrink-0" aria-label="Mystery solved" />
                      )}
                    </div>
                    <div className="text-[9px] text-[#9AA6C8] mt-0.5 flex items-center gap-1.5">
                      <span>{isCurrent ? 'You are here' : isDiscovered ? 'Discovered' : 'Unexplored'}</span>
                    </div>
                  </button>
                );
              })}

              {/* Compass Legend */}
              <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[#080D1F]/92 border border-white/[0.12] text-[10px] text-[#9AA6C8] flex items-center gap-3">
                <span className="inline-flex items-center gap-1 text-white">
                  <Navigation className="w-3 h-3 text-[#22D3EE]" /> Your Avatar
                </span>
                <span className="inline-flex items-center gap-1">
                  <HelpCircle className="w-3 h-3 text-amber-300" /> Mystery
                </span>
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-300" /> Solved
                </span>
              </div>
            </div>

            {/* Quick Region Switch Strip */}
            <div className="grid grid-cols-5 gap-1.5">
              {ZYNORA_REGIONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRegionId(r.id)}
                  className={`px-2 py-2 rounded-xl border text-[11px] font-medium truncate cursor-pointer ${
                    selectedRegion.id === r.id
                      ? 'bg-[#172148] border-[#22D3EE] text-white'
                      : 'bg-white/[0.03] border-white/[0.08] text-[#9AA6C8] hover:text-white'
                  }`}
                >
                  {r.name.replace(' Region', '')}
                </button>
              ))}
            </div>
          </div>

          {/* Right Detail Card */}
          <div className="lg:col-span-5 p-5 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: selectedRegion.accentHex }}
                  >
                    {discoveredRegions.includes(selectedRegion.id)
                      ? 'Discovered Region'
                      : 'Unexplored Region'}
                  </span>
                  <span className="text-[11px] font-mono text-[#8E9AC0]">
                    +{selectedRegion.xpReward} XP Discovery
                  </span>
                </div>
                <h3 className="font-display text-xl font-semibold text-white">
                  {selectedRegion.name}
                </h3>
                <p className="text-xs font-medium text-[#67E8F9]">{selectedRegion.subtitle}</p>
                <p className="text-xs text-[#A8B3D4] leading-relaxed">
                  {selectedRegion.description}
                </p>
              </div>

              {/* Key Landmarks */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9AC0]">
                  Landmarks &amp; Activities
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {selectedRegion.landmarks.map((lm) => (
                    <div
                      key={lm}
                      className="px-2.5 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08] text-xs text-[#D8DFF2] flex items-center gap-1.5"
                    >
                      <MapPin className="w-3 h-3 text-[#22D3EE] shrink-0" />
                      <span className="truncate">{lm}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Region Mysteries */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9AC0]">
                  Active Mysteries Here
                </p>
                <div className="space-y-2">
                  {regionMysteries.map((m) => {
                    const solved = solvedMysteryIds.includes(m.id);
                    const foundCount = (discoveredClues[m.id] ?? []).length;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          onOpenMystery(m.id);
                          onClose();
                        }}
                        className="w-full p-3 rounded-xl bg-[#101734] border border-white/[0.1] hover:border-[#22D3EE]/60 text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                            <span className="truncate">{m.title}</span>
                          </span>
                          <span
                            className={`text-[10px] font-semibold shrink-0 ${
                              solved ? 'text-emerald-300' : 'text-amber-200'
                            }`}
                          >
                            {solved ? 'Solved' : `${foundCount}/${m.clues.length} Clues`}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#9AA6C8] line-clamp-2">{m.summary}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.08] flex items-center gap-2.5">
              <Button
                fullWidth
                onClick={() => {
                  onFastTravel(selectedRegion.id);
                  onClose();
                }}
              >
                <Compass className="w-4 h-4" />
                <span>
                  {selectedRegion.id === currentRegion
                    ? `Teleport to ${selectedRegion.name} Center`
                    : `Fast Travel to ${selectedRegion.name}`}
                </span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
