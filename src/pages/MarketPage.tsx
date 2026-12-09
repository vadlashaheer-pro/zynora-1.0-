import { useState } from 'react';
import { Bookmark, Info, Lock } from 'lucide-react';
import { useZynora } from '../context/ZynoraContext';
import { Button } from '../components/ui/Button';
import { MediaFrame } from '../components/ui/MediaFrame';
import { Modal } from '../components/ui/Modal';
import type { MarketItem } from '../types/zynora';

const MARKET_CATEGORIES = [
  'All',
  'Companion Halo',
  'World Environment',
  'Studio Preset',
  'Audio Pack',
] as const;

export function MarketPage() {
  const { marketItems, toggleMarketWishlist, showToast } = useZynora();
  const [category, setCategory] = useState<(typeof MARKET_CATEGORIES)[number]>('All');
  const [inspectItem, setInspectItem] = useState<MarketItem | null>(null);

  const visibleItems = marketItems.filter(
    (item) => category === 'All' || item.category === category
  );

  return (
    <div className="space-y-7">
      {/* Clear Coming Soon Purchasing Banner */}
      <section className="rounded-2xl zynora-glass p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#22D3EE]">
            Digital Creation Marketplace · Purchasing Coming Soon
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
            Curated companion wearables, worlds, and studio presets
          </h2>
          <p className="text-sm leading-relaxed text-[#AAB4D0]">
            Preview upcoming creator releases across Zynora. Checkout, wallets, and creator payouts
            are not yet enabled—save items to your watchlist to follow availability.
          </p>
        </div>

        <div className="rounded-xl bg-[#090C18] border border-white/[0.1] px-4 py-3.5 flex items-center gap-3 shrink-0">
          <Lock className="w-4 h-4 text-[#A78BFA] shrink-0" aria-hidden="true" />
          <div className="text-xs">
            <p className="font-semibold text-white">Transactions Disabled</p>
            <p className="text-[#8D98B7]">Preview catalog only</p>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {MARKET_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-[#7C5CFF] text-white'
                  : 'bg-white/[0.04] text-[#9BA6C5] hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <span className="text-xs text-[#8D98B7] tabular-nums">
          {visibleItems.length} preview items
        </span>
      </div>

      {/* Marketplace Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {visibleItems.map((item) => (
          <article
            key={item.id}
            className="group rounded-2xl zynora-surface overflow-hidden flex flex-col justify-between"
          >
            <div>
              <button
                type="button"
                onClick={() => setInspectItem(item)}
                className="block w-full text-left cursor-pointer"
              >
                <MediaFrame
                  src={item.mediaUrl}
                  alt={item.title}
                  className="aspect-square"
                  imgClassName="group-hover:scale-[1.03]"
                />
                <div className="p-4 space-y-1.5">
                  <p className="text-xs text-[#22D3EE]">
                    {item.category} · {item.editionLabel}
                  </p>
                  <h3 className="font-display text-base font-semibold text-white">{item.title}</h3>
                  <p className="text-xs text-[#95A0BF] line-clamp-2">{item.description}</p>
                </div>
              </button>
            </div>

            <div className="px-4 pb-4 pt-3 border-t border-white/[0.06] space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#8D98B7]">@{item.creatorHandle}</span>
                <span className="font-medium text-[#A78BFA]">{item.previewPrice}</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  fullWidth
                  onClick={() => setInspectItem(item)}
                >
                  Inspect
                </Button>
                <button
                  type="button"
                  onClick={() => toggleMarketWishlist(item.id)}
                  aria-label={item.wishlisted ? 'Remove from watchlist' : 'Add to watchlist'}
                  aria-pressed={item.wishlisted}
                  className={`min-w-[38px] min-h-[38px] rounded-lg border inline-flex items-center justify-center transition-colors cursor-pointer ${
                    item.wishlisted
                      ? 'bg-[#22D3EE]/15 border-[#22D3EE] text-[#22D3EE]'
                      : 'bg-white/[0.04] border-white/[0.1] text-[#9BA6C5] hover:text-white'
                  }`}
                >
                  <Bookmark
                    className={`w-4 h-4 ${item.wishlisted ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Item Detail Modal */}
      <Modal
        open={Boolean(inspectItem)}
        onClose={() => setInspectItem(null)}
        title={inspectItem?.title ?? ''}
        description={
          inspectItem
            ? `${inspectItem.category} · by @${inspectItem.creatorHandle}`
            : undefined
        }
      >
        {inspectItem && (
          <div className="space-y-4">
            <MediaFrame
              src={inspectItem.mediaUrl}
              alt={inspectItem.title}
              className="aspect-square max-h-72 mx-auto rounded-xl border border-white/[0.08]"
            />
            <p className="text-sm leading-relaxed text-[#C5CEE8]">{inspectItem.description}</p>
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 flex items-start gap-2.5 text-xs text-[#A9B4D0]">
              <Info className="w-4 h-4 text-[#22D3EE] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Purchasing is coming soon. No payment methods or live marketplace orders are active
                in this foundation release.
              </span>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button
                variant="secondary"
                onClick={() => {
                  toggleMarketWishlist(inspectItem.id);
                  setInspectItem(null);
                }}
              >
                {inspectItem.wishlisted ? 'Remove from Watchlist' : 'Add to Watchlist'}
              </Button>
              <Button
                onClick={() => {
                  showToast('Marketplace purchasing is coming soon.');
                  setInspectItem(null);
                }}
              >
                Purchasing Coming Soon
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
