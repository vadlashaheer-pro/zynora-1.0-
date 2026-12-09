import React, { useEffect, useState } from 'react';
import {
  Award,
  Camera,
  CheckCircle2,
  Download,
  Fish,
  Hammer,
  Package,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  Utensils,
  X,
} from 'lucide-react';
import {
  WORLD_QUESTS,
  rollRegionFish,
  type ActivityProgressState,
  type FishCatchSpec,
} from '../../world/activitySystem';
import {
  EQUIPMENT_CATALOG,
  SURVIVAL_CRAFTING_RECIPES,
  SURVIVAL_RESOURCE_META,
  type CraftingStationKind,
  type EquipmentId,
  type ExpandedInventory,
  type PlayerEquipmentState,
  type SurvivalCraftRecipe,
  type SurvivalResourceId,
} from '../../world/continuous/survivalCombatSystem';
import {
  EXPLORATION_MISSIONS,
} from '../../world/continuous/dynamicEventsSystem';
import type { FoundationRegionId } from '../../world/types';
import { Button } from '../ui/Button';

export interface CapturedWorldPhoto {
  id: string;
  dataUrl: string;
  regionName: string;
  locationName: string;
  capturedAt: string;
}

// ============================================================================
// INTERACTIVE FISHING MINI-GAME MODAL
// ============================================================================

interface FishingMiniGameModalProps {
  open: boolean;
  spotTitle: string;
  regionId: FoundationRegionId;
  onCatch: (fish: FishCatchSpec) => void;
  onClose: () => void;
}

export function FishingMiniGameModal({
  open,
  spotTitle,
  regionId,
  onCatch,
  onClose,
}: FishingMiniGameModalProps) {
  const [phase, setPhase] = useState<'ready' | 'casting' | 'bite' | 'caught'>('ready');
  const [cursorPct, setCursorPct] = useState(50);
  const [lastCatch, setLastCatch] = useState<FishCatchSpec | null>(null);
  const [missNote, setMissNote] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setPhase('ready');
      setLastCatch(null);
      setMissNote(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open || phase !== 'casting') return;
    const waitMs = 1000 + Math.floor(Math.random() * 1100);
    const t = window.setTimeout(() => {
      setPhase('bite');
      setCursorPct(12);
    }, waitMs);
    return () => window.clearTimeout(t);
  }, [open, phase]);

  useEffect(() => {
    if (!open || phase !== 'bite') return;
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const elapsed = (now - start) * 0.001;
      setCursorPct(50 + Math.sin(elapsed * 4.4) * 44);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [open, phase]);

  if (!open) return null;

  const handleReel = () => {
    if (cursorPct >= 34 && cursorPct <= 66) {
      const caught = rollRegionFish(regionId);
      setLastCatch(caught);
      setMissNote(null);
      setPhase('caught');
      onCatch(caught);
    } else {
      setMissNote('Line slipped! Wait for the marker inside the glowing green zone.');
      setPhase('ready');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={spotTitle}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#040712]/78 p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#0A0F24] border border-[#22D3EE]/40 shadow-[0_24px_75px_rgba(0,0,0,0.88)] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0E2440] border border-[#22D3EE]/40 flex items-center justify-center">
              <Fish className="w-5 h-5 text-[#22D3EE]" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#67E8F9]">Interactive Angling</p>
              <h3 className="font-display text-base font-semibold text-white">{spotTitle}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Fishing"
            className="p-1.5 rounded-lg text-[#9AA6C8] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-center">
          {phase === 'ready' && (
            <>
              <p className="text-sm text-[#D8E2F8]">
                Cast your line and tap <strong>Reel In</strong> while the marker passes through the
                green strike zone.
              </p>
              {missNote && (
                <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-xl px-3 py-2">
                  {missNote}
                </p>
              )}
              <Button fullWidth onClick={() => setPhase('casting')}>
                <Fish className="w-4 h-4" />
                <span>Cast Fishing Line</span>
              </Button>
            </>
          )}
          {phase === 'casting' && (
            <div className="py-6 space-y-2">
              <p className="font-display text-base font-semibold text-[#67E8F9]">
                Bobber floating on the water...
              </p>
              <p className="text-xs text-[#9AA6C8]">Wait for a fish to bite!</p>
            </div>
          )}
          {phase === 'bite' && (
            <div className="space-y-4">
              <p className="font-display text-base font-semibold text-amber-300">
                Fish on the line! Hit Reel In inside the green zone!
              </p>
              <div className="relative h-7 w-full rounded-xl bg-[#111936] border border-white/[0.14] overflow-hidden">
                <div
                  className="absolute inset-y-0 bg-emerald-500/35 border-x border-emerald-400"
                  style={{ left: '34%', width: '32%' }}
                />
                <div
                  className="absolute top-0.5 bottom-0.5 w-2.5 -ml-1.25 rounded bg-[#22D3EE]"
                  style={{ left: `${cursorPct}%` }}
                />
              </div>
              <Button fullWidth onClick={handleReel}>
                Reel In Now!
              </Button>
            </div>
          )}
          {phase === 'caught' && lastCatch && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-400/35 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-emerald-300">
                  {lastCatch.rarity} Catch!
                </p>
                <p className="font-display text-xl font-semibold text-white">{lastCatch.name}</p>
                <p className="text-xs text-[#C8D1EA] font-mono tabular-nums">
                  {lastCatch.weightKg.toFixed(1)} kg · +{lastCatch.xpReward} XP · +1 Fresh Fish
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={onClose}>
                  Done
                </Button>
                <Button onClick={() => setPhase('casting')}>Cast Again</Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SURVIVAL CRAFTING, EQUIPMENT, INVENTORY, QUESTS & 3D PHOTO GALLERY DRAWER
// ============================================================================

const STATION_TABS: Array<{ id: CraftingStationKind; label: string }> = [
  { id: 'hand', label: 'Camp' },
  { id: 'workbench', label: 'Bench' },
  { id: 'furnace', label: 'Furnace' },
  { id: 'forge', label: 'Forge' },
  { id: 'arcane', label: 'Arcane' },
];

interface WorldActivitiesDrawerProps {
  open: boolean;
  initialTab: 'quests' | 'crafting' | 'gear' | 'photos';
  onClose: () => void;
  inventory: ExpandedInventory;
  equipment: PlayerEquipmentState;
  activityProgress: ActivityProgressState;
  photos: CapturedWorldPhoto[];
  onCraftSurvivalRecipe: (recipe: SurvivalCraftRecipe) => void;
  onEquipItem: (id: EquipmentId) => void;
  onConsumeItem: (id: SurvivalResourceId) => void;
  onCapturePhoto: () => void;
  onDeletePhoto: (photoId: string) => void;
  completedMissionIds?: string[];
  playerPos?: { x: number; z: number };
}

export function WorldActivitiesDrawer({
  open,
  initialTab,
  onClose,
  inventory,
  equipment,
  activityProgress,
  photos,
  onCraftSurvivalRecipe,
  onEquipItem,
  onConsumeItem,
  onCapturePhoto,
  onDeletePhoto,
  completedMissionIds = [],
  playerPos,
}: WorldActivitiesDrawerProps) {
  const [tab, setTab] = useState<'quests' | 'crafting' | 'gear' | 'photos'>(initialTab);
  const [station, setStation] = useState<CraftingStationKind>('hand');

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  const canCraft = (recipe: SurvivalCraftRecipe) => {
    if (recipe.unlockEquipment && equipment.owned.includes(recipe.unlockEquipment)) return false;
    return Object.entries(recipe.inputs).every(
      ([res, amt]) => (inventory[res as SurvivalResourceId] ?? 0) >= (amt ?? 0)
    );
  };

  const stationRecipes = SURVIVAL_CRAFTING_RECIPES.filter((r) => r.station === station);
  const resourceEntries = Object.values(SURVIVAL_RESOURCE_META);

  return (
    <aside className="fixed top-[66px] right-3 bottom-3 w-[400px] max-w-[calc(100vw-24px)] z-30 rounded-2xl bg-[#0A0F24] border border-white/[0.16] shadow-[0_24px_75px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden">
      <div className="px-3 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-0.5 rounded-xl bg-white/[0.05] border border-white/[0.08]">
          <button
            type="button"
            onClick={() => setTab('crafting')}
            className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
              tab === 'crafting' ? 'bg-amber-400 text-[#050914]' : 'text-[#9AA6C8] hover:text-white'
            }`}
          >
            <Hammer className="w-3.5 h-3.5" />
            <span>Craft</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('gear')}
            className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
              tab === 'gear' ? 'bg-[#22D3EE] text-[#050914]' : 'text-[#9AA6C8] hover:text-white'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Bag &amp; Gear</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('quests')}
            className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
              tab === 'quests' ? 'bg-emerald-400 text-[#050914]' : 'text-[#9AA6C8] hover:text-white'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Quests</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('photos')}
            className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
              tab === 'photos' ? 'bg-[#7C5CFF] text-white' : 'text-[#9AA6C8] hover:text-white'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="tabular-nums">{photos.length}</span>
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Survival Drawer"
          className="p-1.5 rounded-lg text-[#9AA6C8] hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {tab === 'crafting' && (
          <>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
              {STATION_TABS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStation(s.id)}
                  className={`flex-1 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer ${
                    station === s.id
                      ? 'bg-amber-400 text-[#050914]'
                      : 'text-[#9AA6C8] hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              {stationRecipes.map((recipe) => {
                const ownedGear = Boolean(
                  recipe.unlockEquipment && equipment.owned.includes(recipe.unlockEquipment)
                );
                const ready = canCraft(recipe);
                return (
                  <div
                    key={recipe.id}
                    className="p-3 rounded-xl bg-white/[0.035] border border-white/[0.08] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-white">{recipe.label}</p>
                        <p className="text-[11px] text-[#98A4C8] mt-0.5">{recipe.description}</p>
                      </div>
                      <button
                        type="button"
                        disabled={!ready}
                        onClick={() => onCraftSurvivalRecipe(recipe)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 ${
                          ownedGear
                            ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                            : ready
                              ? 'bg-amber-400 text-[#050914] hover:bg-amber-300 cursor-pointer'
                              : 'bg-white/[0.06] text-[#6B7696] cursor-not-allowed'
                        }`}
                      >
                        {ownedGear ? 'Owned' : 'Craft'}
                      </button>
                    </div>
                    <p className="text-[10px] font-mono text-[#8E9AC0]">
                      Requires:{' '}
                      {Object.entries(recipe.inputs)
                        .map(([k, v]) => `${v} ${SURVIVAL_RESOURCE_META[k as SurvivalResourceId]?.label ?? k}`)
                        .join(' + ')}
                    </p>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tab === 'gear' && (
          <>
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-[#67E8F9] flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                <span>Equipped Tools, Weapons &amp; Climate Armor</span>
              </p>
              <div className="space-y-1.5">
                {equipment.owned.map((eqId) => {
                  const spec = EQUIPMENT_CATALOG[eqId];
                  const isEquipped =
                    equipment.equipped.tool === eqId ||
                    equipment.equipped.weapon === eqId ||
                    equipment.equipped.offhand === eqId ||
                    equipment.equipped.armor === eqId;
                  return (
                    <div
                      key={eqId}
                      className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${
                        isEquipped
                          ? 'bg-[#15244A] border-[#22D3EE]'
                          : 'bg-white/[0.03] border-white/[0.08]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{spec.name}</p>
                        <p className="text-[10px] text-[#98A4C8] truncate">{spec.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEquipItem(eqId)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold shrink-0 cursor-pointer ${
                          isEquipped
                            ? 'bg-emerald-500/25 text-emerald-200'
                            : 'bg-[#22D3EE] text-[#050914]'
                        }`}
                      >
                        {isEquipped ? 'Active' : 'Equip'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-white/[0.08]">
              <p className="text-[11px] font-semibold text-[#9AA6C8] flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-[#22D3EE]" />
                <span>Survival Inventory (Tap Food/Water to Consume)</span>
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {resourceEntries.map((r) => {
                  const qty = inventory[r.id] ?? 0;
                  const canEat = Boolean(r.edible && qty > 0);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      disabled={!canEat}
                      onClick={() => canEat && onConsumeItem(r.id)}
                      className={`px-2.5 py-2 rounded-xl border flex items-center justify-between text-left ${
                        canEat
                          ? 'bg-emerald-500/[0.08] border-emerald-400/35 hover:border-emerald-300 cursor-pointer'
                          : 'bg-white/[0.03] border-white/[0.07] cursor-default'
                      }`}
                    >
                      <span className="text-[11px] text-[#D8E2F8] inline-flex items-center gap-1.5 truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: r.colorHex }}
                        />
                        <span className="truncate">{r.label}</span>
                        {canEat && <Utensils className="w-2.5 h-2.5 text-emerald-300 shrink-0" />}
                      </span>
                      <span className="font-mono text-xs font-semibold text-white tabular-nums ml-1">
                        {qty}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {tab === 'quests' && (
          <>
            <div className="p-3 rounded-xl bg-[#111B3C] border border-[#22D3EE]/30 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-white">Living World Progression</p>
                <p className="text-[11px] text-[#9AA6C8]">
                  Mine ores, craft gear, farm crops, tame mounts, and discover landmarks.
                </p>
              </div>
              <Award className="w-5 h-5 text-amber-300 shrink-0" />
            </div>
            {WORLD_QUESTS.map((q) => {
              const current = activityProgress.counts[q.metric] ?? 0;
              const pct = Math.min(100, Math.round((current / q.target) * 100));
              const done = activityProgress.completedQuestIds.includes(q.id) || current >= q.target;
              return (
                <div
                  key={q.id}
                  className={`p-3 rounded-xl border space-y-2 ${
                    done
                      ? 'bg-emerald-500/[0.08] border-emerald-400/35'
                      : 'bg-white/[0.03] border-white/[0.08]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                        {done ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" />
                        )}
                        <span>{q.title}</span>
                      </p>
                      <p className="text-[11px] text-[#98A4C8] mt-0.5">{q.description}</p>
                    </div>
                    <span className="text-[10px] font-mono text-amber-300 shrink-0 tabular-nums">
                      +{q.xpReward} XP
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className={`h-full ${done ? 'bg-emerald-400' : 'bg-[#22D3EE]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}

            <div className="pt-2 border-t border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                  Exploration Missions ({completedMissionIds.length}/{EXPLORATION_MISSIONS.length})
                </p>
                <span className="text-[10px] text-[#98A4C8]">Earn ZC &amp; XP</span>
              </div>
              {EXPLORATION_MISSIONS.map((m) => {
                const done = completedMissionIds.includes(m.id);
                const dist = playerPos
                  ? Math.round(Math.hypot(m.targetX - playerPos.x, m.targetZ - playerPos.z))
                  : null;
                return (
                  <div
                    key={m.id}
                    className={`p-3 rounded-xl border space-y-1 ${
                      done
                        ? 'bg-emerald-500/[0.08] border-emerald-400/35'
                        : 'bg-white/[0.03] border-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                        {done ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        )}
                        <span>{m.title}</span>
                      </p>
                      <span className="text-[10px] font-mono text-amber-300 shrink-0 tabular-nums">
                        +{m.creditReward} ZC
                      </span>
                    </div>
                    <p className="text-[11px] text-[#98A4C8]">{m.description}</p>
                    <p className="text-[10px] font-mono text-[#67E8F9] tabular-nums">
                      {m.objectiveHint}
                      {dist !== null && !done ? ` · ${dist}m away` : done ? ' · Completed!' : ''}
                    </p>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tab === 'photos' && (
          <>
            <Button fullWidth size="sm" onClick={onCapturePhoto}>
              <Camera className="w-3.5 h-3.5" />
              <span>Snap Live 3D Travel Photo (P / Camera)</span>
            </Button>
            {photos.length === 0 ? (
              <div className="p-5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-center space-y-1.5">
                <Camera className="w-6 h-6 text-[#67E8F9] mx-auto" />
                <p className="text-xs font-semibold text-white">No Travel Photos Yet</p>
                <p className="text-[11px] text-[#98A4C8]">
                  Capture real WebGL snapshots of cities, glaciers, deserts, or your custom builds.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {photos.map((photo) => (
                  <div
                    key={photo.id}
                    className="rounded-xl overflow-hidden bg-[#0E1630] border border-white/[0.12]"
                  >
                    <img
                      src={photo.dataUrl}
                      alt={`${photo.locationName} in ${photo.regionName}`}
                      className="w-full h-40 object-cover"
                    />
                    <div className="px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{photo.locationName}</p>
                        <p className="text-[10px] text-[#98A4C8] truncate">
                          {photo.regionName} · {photo.capturedAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <a
                          href={photo.dataUrl}
                          download={`zynora-${photo.locationName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`}
                          className="p-1.5 rounded-lg bg-[#22D3EE]/15 text-[#67E8F9] hover:bg-[#22D3EE]/25"
                          title="Download JPEG"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onDeletePhoto(photo.id)}
                          aria-label="Delete photo"
                          className="p-1.5 rounded-lg bg-white/[0.06] text-[#9AA6C8] hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
