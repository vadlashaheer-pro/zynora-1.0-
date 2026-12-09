import React, { useState } from 'react';
import { Coins, ShoppingBag, Store, Tag, X } from 'lucide-react';
import type { SurvivalResourceId } from '../../world/continuous/survivalCombatSystem';
import { WORLD_SHOPS, type ShopItemListing } from '../../world/continuous/dynamicEventsSystem';
import {
  getDynamicResourcePrice,
  type WorldEconomyState,
} from '../../world/continuous/livingUniverseState';

interface WorldShopModalProps {
  shopId: string;
  credits: number;
  resources: Record<SurvivalResourceId, number>;
  economy?: WorldEconomyState;
  onBuy: (listing: ShopItemListing) => void;
  onSell: (resourceId: SurvivalResourceId, unitPrice: number) => void;
  onClose: () => void;
}

export function WorldShopModal({
  shopId,
  credits,
  resources,
  economy,
  onBuy,
  onSell,
  onClose,
}: WorldShopModalProps) {
  const [mode, setMode] = useState<'buy' | 'sell'>('buy');
  const shop = WORLD_SHOPS[shopId] ?? WORLD_SHOPS['shop-galleria'];

  const sellableResources: { id: SurvivalResourceId; label: string; unitPrice: number }[] = [
    { id: 'wood', label: 'Oak Timber', unitPrice: 3 },
    { id: 'stone', label: 'Cut Stone', unitPrice: 4 },
    { id: 'coal', label: 'Coal Ore', unitPrice: 6 },
    { id: 'iron', label: 'Iron Ore', unitPrice: 12 },
    { id: 'copper', label: 'Copper Ore', unitPrice: 10 },
    { id: 'gold', label: 'Gold Nugget', unitPrice: 48 },
    { id: 'crystal', label: 'Arcane Crystal', unitPrice: 34 },
    { id: 'zynoraCore', label: 'Zynora Core', unitPrice: 115 },
    { id: 'fish', label: 'Fresh Fish', unitPrice: 14 },
    { id: 'wheat', label: 'Golden Wheat', unitPrice: 5 },
    { id: 'berries', label: 'Wild Berries', unitPrice: 4 },
    { id: 'meat', label: 'Game Meat', unitPrice: 9 },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030612]/80">
      <div className="w-full max-w-xl rounded-2xl bg-[#0B1126] border border-white/15 shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-white/15"
              style={{ backgroundColor: `${shop.accentHex}22`, color: shop.accentHex }}
            >
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#98A4C8] font-semibold">
                {shop.district} · Keeper: {shop.keeperName}
                {economy ? ` · Trust ${economy.reputation}/100` : ''}
              </p>
              <h2 className="text-lg font-bold text-white truncate">{shop.name}</h2>
              <p className="text-xs text-[#9AA6C8]">{shop.tagline}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-200 inline-flex items-center gap-1.5 text-sm font-bold tabular-nums">
              <Coins className="w-4 h-4 text-amber-300" />
              <span>{credits} ZC</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Shop"
              className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#C8D1EA] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Buy / Sell Tabs */}
        <div className="px-5 pt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('buy')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              mode === 'buy'
                ? 'bg-[#22D3EE] text-[#050914]'
                : 'bg-white/[0.05] text-[#A8B4D4] hover:text-white'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Buy Supplies</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('sell')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              mode === 'sell'
                ? 'bg-emerald-400 text-[#050914]'
                : 'bg-white/[0.05] text-[#A8B4D4] hover:text-white'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Sell Harvest & Ores</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 max-h-[55vh] overflow-y-auto space-y-2.5">
          {mode === 'buy' ? (
            shop.listings.map((item) => {
              const quote = economy ? getDynamicResourcePrice(economy, item.resourceId, 'buy') : null;
              const effectivePrice = quote
                ? Math.max(2, Math.round(item.buyPrice * quote.multiplier * (1 - quote.discountPct / 100)))
                : item.buyPrice;
              const affordable = credits >= effectivePrice && (quote ? quote.stock > 0 : true);
              const owned = resources[item.resourceId] ?? 0;
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-white">{item.label}</span>
                      <span className="text-[11px] font-mono text-cyan-300">+{item.amount}</span>
                      <span className="text-[11px] text-[#8E9AC0] tabular-nums">
                        Owned: {owned}
                        {quote ? ` · Stock: ${quote.stock}` : ''}
                      </span>
                    </div>
                    <p className="text-xs text-[#9AA6C8] mt-0.5">{item.description}</p>
                  </div>
                  <button
                    type="button"
                    disabled={!affordable}
                    onClick={() => onBuy({ ...item, buyPrice: effectivePrice })}
                    className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold tabular-nums transition-colors ${
                      affordable
                        ? 'bg-[#22D3EE] hover:bg-[#38BDF8] text-[#050914] cursor-pointer'
                        : 'bg-white/[0.05] text-[#64748B] cursor-not-allowed'
                    }`}
                  >
                    {quote && quote.stock <= 0 ? 'Out' : `${effectivePrice} ZC`}
                  </button>
                </div>
              );
            })
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {sellableResources.map((res) => {
                const count = resources[res.id] ?? 0;
                const quote = economy ? getDynamicResourcePrice(economy, res.id, 'sell') : null;
                const sellPrice = quote ? quote.price : res.unitPrice;
                return (
                  <div
                    key={res.id}
                    className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-semibold text-white">{res.label}</p>
                      <p className="text-[11px] text-[#9AA6C8] tabular-nums">
                        In Bag: {count} · +{sellPrice} ZC each
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={count <= 0}
                      onClick={() => onSell(res.id, sellPrice)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold tabular-nums ${
                        count > 0
                          ? 'bg-emerald-400 hover:bg-emerald-300 text-[#050914] cursor-pointer'
                          : 'bg-white/[0.05] text-[#64748B] cursor-not-allowed'
                      }`}
                    >
                      Sell 1
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
