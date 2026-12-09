import React, { useState } from 'react';
import {
  Armchair,
  Blocks,
  Hammer,
  Infinity as InfinityIcon,
  Layers,
  Plus,
  Redo2,
  RotateCw,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  SANDBOX_BLOCKS,
  SANDBOX_BLUEPRINTS,
  SANDBOX_FURNITURE,
  type SandboxItemSpec,
} from '../../world/sandboxSystem';

interface SandboxBuildBarProps {
  selectedItem: SandboxItemSpec;
  onSelectItem: (item: SandboxItemSpec) => void;
  rotationQuarter: number;
  onRotate: () => void;
  creativeUnlimited: boolean;
  onToggleCreative: () => void;
  resources: Record<string, number>;
  placedCount: number;
  settlementTier?: string;
  onPlace: () => void;
  onRemove: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onClearRegion: () => void;
  onOpenCrafting: () => void;
  onClose: () => void;
}

export function SandboxBuildBar({
  selectedItem,
  onSelectItem,
  rotationQuarter,
  onRotate,
  creativeUnlimited,
  onToggleCreative,
  resources,
  placedCount,
  settlementTier = 'Camp',
  onPlace,
  onRemove,
  onUndo,
  onRedo,
  onClearRegion,
  onOpenCrafting,
  onClose,
}: SandboxBuildBarProps) {
  const [tab, setTab] = useState<'block' | 'arch' | 'furniture' | 'blueprint'>('block');

  const archItems = SANDBOX_FURNITURE.filter((f) => f.id.startsWith('arch-'));
  const furnItems = SANDBOX_FURNITURE.filter((f) => !f.id.startsWith('arch-'));

  const items: SandboxItemSpec[] =
    tab === 'block'
      ? SANDBOX_BLOCKS
      : tab === 'arch'
        ? archItems
        : tab === 'furniture'
          ? furnItems
          : SANDBOX_BLUEPRINTS;

  const canAfford = (item: SandboxItemSpec) =>
    creativeUnlimited ||
    Object.entries(item.cost).every(([res, amt]) => (resources[res] ?? 0) >= (amt ?? 0));

  const formatCost = (item: SandboxItemSpec) => {
    const entries = Object.entries(item.cost).filter(([, amt]) => (amt ?? 0) > 0);
    if (entries.length === 0) return 'Free';
    return entries.map(([res, amt]) => `${amt} ${res}`).join(' · ');
  };

  return (
    <div className="pointer-events-none fixed bottom-20 inset-x-0 z-25 px-3 flex justify-center">
      <div className="pointer-events-auto w-full max-w-[920px] rounded-2xl bg-[#0A0F24]/95 border border-[#22D3EE]/45 shadow-[0_18px_55px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Top Row: Category Tabs + Undo/Redo + Mode Toggle */}
        <div className="px-3 py-2 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setTab('block');
                onSelectItem(SANDBOX_BLOCKS[0]);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                tab === 'block'
                  ? 'bg-[#22D3EE] text-[#050914]'
                  : 'bg-white/[0.05] text-[#A8B4D4] hover:text-white'
              }`}
            >
              <Blocks className="w-3.5 h-3.5" />
              <span>Blocks ({SANDBOX_BLOCKS.length})</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setTab('arch');
                if (archItems[0]) onSelectItem(archItems[0]);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                tab === 'arch'
                  ? 'bg-[#22D3EE] text-[#050914]'
                  : 'bg-white/[0.05] text-[#A8B4D4] hover:text-white'
              }`}
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>Architecture ({archItems.length})</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setTab('furniture');
                if (furnItems[0]) onSelectItem(furnItems[0]);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                tab === 'furniture'
                  ? 'bg-[#22D3EE] text-[#050914]'
                  : 'bg-white/[0.05] text-[#A8B4D4] hover:text-white'
              }`}
            >
              <Armchair className="w-3.5 h-3.5" />
              <span>Interior ({furnItems.length})</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setTab('blueprint');
                onSelectItem(SANDBOX_BLUEPRINTS[0]);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                tab === 'blueprint'
                  ? 'bg-[#7C5CFF] text-white'
                  : 'bg-white/[0.05] text-[#A8B4D4] hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Blueprints ({SANDBOX_BLUEPRINTS.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {onUndo && (
              <button
                type="button"
                onClick={onUndo}
                title="Undo last placement (Ctrl+Z)"
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[#D8E2F8] cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
            )}
            {onRedo && (
              <button
                type="button"
                onClick={onRedo}
                title="Redo placement (Ctrl+Y)"
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[#D8E2F8] cursor-pointer"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={onToggleCreative}
              title="Toggle Unlimited Creative Building vs Survival Resource Mode"
              className={`px-2 py-1 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1 border cursor-pointer ${
                creativeUnlimited
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-white/[0.05] border-white/[0.12] text-[#C8D1EA]'
              }`}
            >
              <InfinityIcon className="w-3 h-3" />
              <span>{creativeUnlimited ? 'Creative Free' : 'Survival Build'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenCrafting}
              className="px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 text-[10px] font-semibold inline-flex items-center gap-1 hover:bg-amber-500/25 cursor-pointer"
            >
              <Hammer className="w-3 h-3" />
              <span>Craft</span>
            </button>

            {placedCount > 0 && (
              <button
                type="button"
                onClick={onClearRegion}
                title={`Clear all ${placedCount} placed blocks`}
                className="px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-200 text-[10px] font-semibold inline-flex items-center gap-1 hover:bg-rose-500/25 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span className="tabular-nums">Clear ({placedCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Exit Build Mode"
              className="p-1 rounded-lg text-[#9AA6C8] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Middle Row: 18 Materials / Furniture / Blueprint Swatches */}
        <div className="px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
          {items.map((item) => {
            const active = selectedItem.id === item.id;
            const affordable = canAfford(item);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectItem(item)}
                className={`shrink-0 px-2.5 py-1.5 rounded-xl border text-left transition-colors cursor-pointer min-w-[96px] ${
                  active
                    ? 'bg-[#16234D] border-[#22D3EE] text-white'
                    : affordable
                      ? 'bg-white/[0.04] border-white/[0.09] text-[#CBD5E1] hover:border-white/25'
                      : 'bg-white/[0.02] border-rose-500/25 text-[#7A84A2]'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-3 h-3 rounded-sm border border-white/30 shrink-0"
                    style={{ backgroundColor: item.swatchHex }}
                  />
                  <span className="text-[11px] font-semibold truncate">{item.label}</span>
                </div>
                <p className="text-[10px] font-mono mt-0.5 text-[#8E9AC0] tabular-nums truncate">
                  {creativeUnlimited ? 'Free' : formatCost(item)}
                </p>
              </button>
            );
          })}
        </div>

        {/* Bottom Action Strip */}
        <div className="px-3 py-1.5 bg-[#070B1B] border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-[#98A4C8] truncate">
            <strong className="text-emerald-300">{settlementTier}</strong> ·{' '}
            <strong className="text-white">{selectedItem.label}</strong>
            <span className="hidden sm:inline text-[#7D88A8]">
              {' '}
              · Left-Click/P Place · Right-Click/X Remove · R Rotate ({rotationQuarter * 90}°)
            </span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPlace}
              className="px-2.5 py-1 rounded-lg bg-[#22D3EE] text-[#050914] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Place (P)</span>
            </button>
            <button
              type="button"
              onClick={onRotate}
              className="px-2 py-1 rounded-lg bg-white/[0.08] text-white font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCw className="w-3 h-3" />
              <span>R</span>
            </button>
            <button
              type="button"
              onClick={onRemove}
              className="px-2 py-1 rounded-lg bg-rose-500/20 border border-rose-400/35 text-rose-200 font-medium cursor-pointer"
            >
              Remove (X)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
