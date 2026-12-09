import React, { useEffect, useState } from 'react';
import { Building2, Leaf, RotateCcw, Sparkles, Sun, Trophy, Zap } from 'lucide-react';
import type { AdvancedGameSpec } from '../../../types/gameStudio';
import { playGameSfx } from '../soundFx';

interface Props {
  spec: AdvancedGameSpec;
  muted: boolean;
  onScoreChange?: (score: number) => void;
}

type BuildingId = 'solar' | 'garden' | 'sanctuary' | 'lab';

interface TileState {
  building: BuildingId | null;
  level: number;
}

const BLUEPRINTS: Record<
  BuildingId,
  {
    name: string;
    cost: number;
    energyDelta: number;
    harmonyDelta: number;
    crystalTick: number;
    prosperity: number;
    color: string;
    short: string;
  }
> = {
  solar: {
    name: 'Solar Spire',
    cost: 30,
    energyDelta: 15,
    harmonyDelta: 0,
    crystalTick: 4,
    prosperity: 8,
    color: '#F59E0B',
    short: '+15 Energy · +4 Cr/s',
  },
  garden: {
    name: 'Bio Garden',
    cost: 35,
    energyDelta: -4,
    harmonyDelta: 14,
    crystalTick: 5,
    prosperity: 12,
    color: '#10B981',
    short: '+14 Harmony · +5 Cr/s',
  },
  sanctuary: {
    name: 'Pet Park',
    cost: 50,
    energyDelta: -6,
    harmonyDelta: 18,
    crystalTick: 9,
    prosperity: 18,
    color: '#22D3EE',
    short: '+18 Harmony · +9 Cr/s',
  },
  lab: {
    name: 'Crystal Lab',
    cost: 65,
    energyDelta: -10,
    harmonyDelta: -4,
    crystalTick: 16,
    prosperity: 22,
    color: '#7C5CFF',
    short: '+16 Cr/s · +22 Prosp',
  },
};

export function SimulationGameEngine({ spec, muted, onScoreChange }: Props) {
  const cfg = spec.simulationConfig ?? {
    sanctuaryName: spec.environment || 'Eco Sanctuary',
    targetProsperity: 100,
    startingCrystals: 120,
    biome: 'eco-city',
  };

  const makeEmpty = (): TileState[] =>
    Array.from({ length: 24 }, () => ({ building: null, level: 0 }));

  const [tiles, setTiles] = useState<TileState[]>(makeEmpty);
  const [selected, setSelected] = useState<BuildingId>('solar');
  const [crystals, setCrystals] = useState(cfg.startingCrystals || 120);
  const [won, setWon] = useState(false);

  // Derived city stats
  let energy = 20;
  let harmony = 65;
  let income = 6;
  let prosperity = 0;

  for (const t of tiles) {
    if (!t.building) continue;
    const bp = BLUEPRINTS[t.building];
    energy += bp.energyDelta * t.level;
    harmony += bp.harmonyDelta * t.level;
    income += bp.crystalTick * t.level;
    prosperity += bp.prosperity * t.level;
  }
  harmony = Math.max(10, Math.min(100, harmony));

  // Real-time production tick
  useEffect(() => {
    if (won) return;
    const timer = window.setInterval(() => {
      const efficiency = energy >= 0 ? 1 : 0.45;
      setCrystals((c) => Math.min(9999, Math.round(c + income * efficiency)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [energy, income, won]);

  // Check victory
  useEffect(() => {
    if (!won && prosperity >= (cfg.targetProsperity || 100) && harmony >= 70 && energy >= 0) {
      setWon(true);
      playGameSfx('victory', muted);
      onScoreChange?.(prosperity * 15 + harmony * 5);
    }
  }, [cfg.targetProsperity, energy, harmony, muted, onScoreChange, prosperity, won]);

  const handleTileClick = (idx: number) => {
    if (won) return;
    const tile = tiles[idx];
    if (!tile.building) {
      const bp = BLUEPRINTS[selected];
      if (crystals < bp.cost) {
        playGameSfx('hit', muted);
        return;
      }
      setCrystals((c) => c - bp.cost);
      setTiles((prev) =>
        prev.map((t, i) => (i === idx ? { building: selected, level: 1 } : t))
      );
      playGameSfx('unlock', muted);
    } else if (tile.level < 3) {
      const bp = BLUEPRINTS[tile.building];
      const upgCost = Math.round(bp.cost * (tile.level + 0.5));
      if (crystals < upgCost) {
        playGameSfx('hit', muted);
        return;
      }
      setCrystals((c) => c - upgCost);
      setTiles((prev) =>
        prev.map((t, i) => (i === idx ? { ...t, level: t.level + 1 } : t))
      );
      playGameSfx('coin', muted);
    }
  };

  const resetSim = () => {
    setTiles(makeEmpty());
    setCrystals(cfg.startingCrystals || 120);
    setWon(false);
  };

  const renderIcon = (b: BuildingId) => {
    if (b === 'solar') return <Sun className="w-4 h-4" />;
    if (b === 'garden') return <Leaf className="w-4 h-4" />;
    if (b === 'sanctuary') return <Sparkles className="w-4 h-4" />;
    return <Building2 className="w-4 h-4" />;
  };

  return (
    <div className="space-y-4">
      {/* Live Resource HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-[#22D3EE] font-semibold">
            CRYSTALS: {crystals} (+{income}/s)
          </span>
          <span className={`font-mono ${energy >= 0 ? 'text-amber-300' : 'text-rose-400'}`}>
            <Zap className="w-3.5 h-3.5 inline mr-0.5" />
            ENERGY: {energy}
          </span>
          <span className={`font-mono ${harmony >= 70 ? 'text-emerald-300' : 'text-amber-200'}`}>
            HARMONY: {harmony}%
          </span>
          <span className="font-mono text-white font-semibold">
            PROSPERITY: {prosperity}/{cfg.targetProsperity || 100}
          </span>
        </div>
        <button
          type="button"
          onClick={resetSim}
          className="px-2.5 py-1 rounded-lg bg-white/[0.06] text-xs text-white inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Sim</span>
        </button>
      </div>

      {/* Blueprint Palette */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(Object.keys(BLUEPRINTS) as BuildingId[]).map((id) => {
          const bp = BLUEPRINTS[id];
          const active = selected === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSelected(id)}
              className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[#171E3E] border-[#22D3EE]'
                  : 'bg-white/[0.03] border-white/[0.08] hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-white">
                <span className="inline-flex items-center gap-1.5" style={{ color: bp.color }}>
                  {renderIcon(id)}
                  <span className="text-white">{bp.name}</span>
                </span>
                <span className="font-mono text-[11px] text-[#22D3EE]">{bp.cost}</span>
              </div>
              <p className="mt-1 text-[10px] text-[#8E99B8]">{bp.short}</p>
            </button>
          );
        })}
      </div>

      {/* Interactive 6x4 Sanctuary Grid */}
      <div
        className="relative rounded-2xl p-4 border border-white/[0.12]"
        style={{
          background: `linear-gradient(160deg, ${spec.palette.bgTop}, ${spec.palette.bgBottom})`,
        }}
      >
        <div className="grid grid-cols-6 gap-2">
          {tiles.map((tile, idx) => {
            const bp = tile.building ? BLUEPRINTS[tile.building] : null;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleTileClick(idx)}
                className={`aspect-square rounded-xl border flex flex-col items-center justify-center p-1 transition-all cursor-pointer ${
                  bp
                    ? 'bg-[#121D38] border-white/25 hover:border-[#22D3EE]'
                    : 'bg-white/[0.03] border-white/[0.08] hover:bg-white/[0.08]'
                }`}
              >
                {bp ? (
                  <>
                    <span style={{ color: bp.color }}>{renderIcon(tile.building!)}</span>
                    <span className="mt-1 text-[10px] font-semibold text-white truncate max-w-full">
                      Lv.{tile.level}
                    </span>
                  </>
                ) : (
                  <span className="text-[10px] text-[#64748B]">+</span>
                )}
              </button>
            );
          })}
        </div>

        {won && (
          <div className="absolute inset-0 rounded-2xl bg-[#070B1E]/88 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <Trophy className="w-10 h-10 text-emerald-300" />
            <h3 className="font-display text-xl font-semibold text-white">
              {cfg.sanctuaryName} Thrives!
            </h3>
            <p className="text-xs text-[#9BA6C5]">
              Reached {prosperity} Prosperity with {harmony}% Harmony and positive solar energy.
            </p>
            <button
              type="button"
              onClick={resetSim}
              className="px-4 py-2 rounded-xl bg-emerald-500 text-[#050814] text-xs font-semibold cursor-pointer"
            >
              Build New Sanctuary
            </button>
          </div>
        )}
      </div>

      <p className="text-[11px] text-[#8E99B8]">
        Click empty tiles to build the selected blueprint, or click an existing structure to upgrade it (up to Lv.3). Reach {cfg.targetProsperity || 100} Prosperity with 70%+ Harmony and non-negative Energy!
      </p>
    </div>
  );
}
