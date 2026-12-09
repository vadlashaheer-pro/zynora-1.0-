import React from 'react';
import {
  Armchair,
  BookOpen,
  Compass,
  DoorOpen,
  Eye,
  Flame,
  Landmark,
  Lock,
  MapPin,
  MessageCircle,
  ShoppingBag,
  Sparkles,
  Sprout,
  Utensils,
  X,
} from 'lucide-react';
import type { FoundationRegionId, WorldInteractable } from '../../world/types';
import { Button } from '../ui/Button';

interface WorldInteractionModalProps {
  item: WorldInteractable | null;
  regionName?: string;
  onClose: () => void;
  onOpenWorldAtlas?: (futureRegionId?: FoundationRegionId) => void;
  onTravelRegion?: (targetRegionId: FoundationRegionId) => void;
}

export function WorldInteractionModal({
  item,
  regionName = 'Zynora World',
  onClose,
  onOpenWorldAtlas,
  onTravelRegion,
}: WorldInteractionModalProps) {
  if (!item) return null;

  const icon =
    item.kind === 'read-sign' ? (
      <BookOpen className="w-5 h-5 text-amber-300" />
    ) : item.kind === 'region-portal' ? (
      <Compass className="w-5 h-5 text-[#22D3EE]" />
    ) : item.kind === 'frontier-gate' ? (
      <Lock className="w-5 h-5 text-[#A78BFA]" />
    ) : item.kind === 'discover-location' || item.kind === 'mystery' ? (
      <Sparkles className="w-5 h-5 text-[#22D3EE]" />
    ) : item.kind === 'enter-interior' || item.kind === 'exit-interior' ? (
      <DoorOpen className="w-5 h-5 text-emerald-300" />
    ) : item.kind === 'npc' ? (
      <MessageCircle className="w-5 h-5 text-[#67E8F9]" />
    ) : item.kind === 'shop' ? (
      <ShoppingBag className="w-5 h-5 text-amber-300" />
    ) : item.kind === 'camp' ? (
      <Flame className="w-5 h-5 text-amber-400" />
    ) : item.kind === 'farm' ? (
      <Sprout className="w-5 h-5 text-emerald-400" />
    ) : item.kind === 'dine' ? (
      <Utensils className="w-5 h-5 text-amber-300" />
    ) : item.kind === 'museum' ? (
      <Landmark className="w-5 h-5 text-[#A78BFA]" />
    ) : item.kind === 'ride' ? (
      <Sparkles className="w-5 h-5 text-[#22D3EE]" />
    ) : item.kind === 'bench' ? (
      <Armchair className="w-5 h-5 text-emerald-300" />
    ) : item.kind === 'landmark' ? (
      <MapPin className="w-5 h-5 text-[#22D3EE]" />
    ) : (
      <Eye className="w-5 h-5 text-[#67E8F9]" />
    );

  const portalTarget = item.targetRegionId || item.futureRegionId;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-[#040712]/72 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#0A0F24] border border-white/[0.16] shadow-[0_24px_75px_rgba(0,0,0,0.85)] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#131D3D] border border-white/[0.12] flex items-center justify-center shrink-0">
              {icon}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#67E8F9] truncate">
                {item.subtitle || regionName}
              </p>
              <h3 className="font-display text-base sm:text-lg font-semibold text-white truncate">
                {item.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-9 w-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] text-[#B8C2E0] hover:text-white inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-[#D8E2F8] leading-relaxed">{item.bodyText}</p>

          {item.details && item.details.length > 0 && (
            <ul className="space-y-2">
              {item.details.map((line) => (
                <li
                  key={line}
                  className="px-3.5 py-2.5 rounded-xl bg-white/[0.035] border border-white/[0.08] text-xs text-[#C2CCE8] leading-relaxed"
                >
                  {line}
                </li>
              ))}
            </ul>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
            {item.kind === 'region-portal' && portalTarget && onTravelRegion && (
              <Button
                size="sm"
                onClick={() => {
                  onClose();
                  onTravelRegion(portalTarget);
                }}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>{item.actionLabel || 'Travel Now'}</span>
              </Button>
            )}
            {item.kind === 'frontier-gate' && onOpenWorldAtlas && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  onClose();
                  onOpenWorldAtlas(item.futureRegionId);
                }}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Open World Atlas</span>
              </Button>
            )}
            <Button variant={item.kind === 'region-portal' ? 'secondary' : 'primary'} size="sm" onClick={onClose}>
              Continue Exploring
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
