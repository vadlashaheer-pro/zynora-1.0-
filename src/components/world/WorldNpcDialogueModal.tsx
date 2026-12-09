import React, { useMemo, useState } from 'react';
import {
  Coins,
  Gift,
  Heart,
  MessageSquare,
  Send,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  X,
} from 'lucide-react';
import type { FoundationWeatherId } from '../../world/types';
import {
  SURVIVAL_RESOURCE_META,
  type SurvivalResourceId,
} from '../../world/continuous/survivalCombatSystem';
import {
  buildLocalNpcReply,
  formatWorldClock,
  getDynamicResourcePrice,
  resolveCitizenSchedule,
  WORLD_SEASONS,
  type LivingCitizenSpec,
  type WorldEconomyState,
  type WorldSeasonId,
} from '../../world/continuous/livingUniverseState';

interface ChatMessage {
  id: string;
  sender: 'npc' | 'player';
  text: string;
  source?: 'ai' | 'local';
}

interface WorldNpcDialogueModalProps {
  citizen: LivingCitizenSpec;
  worldHour: number;
  season: WorldSeasonId;
  weather: FoundationWeatherId;
  credits: number;
  resources: Record<SurvivalResourceId, number>;
  economy: WorldEconomyState;
  onTalkRecord: (citizenId: string, topic: string) => void;
  onGiftFavorite: (citizen: LivingCitizenSpec) => void;
  onBuyFromCitizen: (citizen: LivingCitizenSpec, resourceId: SurvivalResourceId, unitPrice: number) => void;
  onSellToCitizen: (citizen: LivingCitizenSpec, resourceId: SurvivalResourceId, unitPrice: number) => void;
  onClose: () => void;
}

const TOPIC_BUTTONS: Array<{
  id: 'directions' | 'profession' | 'settlement' | 'economy' | 'creatures' | 'quests';
  label: string;
}> = [
  { id: 'directions', label: 'Ask Directions' },
  { id: 'profession', label: 'Profession & Schedule' },
  { id: 'settlement', label: 'Settlement News' },
  { id: 'economy', label: 'Market & Prices' },
  { id: 'creatures', label: 'Creatures & Dragons' },
  { id: 'quests', label: 'Tips & Quests' },
];

export function WorldNpcDialogueModal({
  citizen,
  worldHour,
  season,
  weather,
  credits,
  resources,
  economy,
  onTalkRecord,
  onGiftFavorite,
  onBuyFromCitizen,
  onSellToCitizen,
  onClose,
}: WorldNpcDialogueModalProps) {
  const schedule = useMemo(
    () => resolveCitizenSchedule(citizen, worldHour, weather),
    [citizen, weather, worldHour]
  );
  const relation = economy.npcRelations[citizen.id];
  const friendship = relation?.friendship ?? 10;
  const favMeta = SURVIVAL_RESOURCE_META[citizen.favoriteGift];
  const ownedFav = resources[citizen.favoriteGift] ?? 0;

  const [tab, setTab] = useState<'talk' | 'trade'>('talk');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [lastSource, setLastSource] = useState<'ai' | 'local'>('local');
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'greeting',
      sender: 'npc',
      text: buildLocalNpcReply({
        citizen,
        topic: 'greeting',
        worldHour,
        season,
        weather,
        economy,
      }),
      source: 'local',
    },
  ]);

  const handleTopicClick = (
    topic: 'directions' | 'profession' | 'settlement' | 'economy' | 'creatures' | 'quests',
    label: string
  ) => {
    const reply = buildLocalNpcReply({
      citizen,
      topic,
      worldHour,
      season,
      weather,
      economy,
    });
    setLastSource('local');
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'player', text: label },
      { id: `n-${Date.now() + 1}`, sender: 'npc', text: reply, source: 'local' },
    ]);
    onTalkRecord(citizen.id, topic);
  };

  const handleSendFreeText = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setInput('');
    setSending(true);
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, sender: 'player', text }]);

    const worldContext = `Season: ${WORLD_SEASONS[season].label}, Time: ${formatWorldClock(worldHour)}, Weather: ${weather}, Current activity: ${schedule.statusText}, Directions: ${citizen.directionsHint}, Creatures: ${citizen.creatureLore}, Continental Reputation: ${economy.reputation}/100.`;

    try {
      const res = await fetch('/api/world/npc-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          npcName: citizen.name,
          npcRole: citizen.roleTitle,
          regionName: citizen.settlement,
          npcGreeting: citizen.greeting,
          mysteryTip: worldContext.slice(0, 255),
          playerMessage: text,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { reply?: string };
        if (data.reply && data.reply.trim()) {
          setLastSource('ai');
          setMessages((prev) => [
            ...prev,
            { id: `n-${Date.now()}`, sender: 'npc', text: data.reply!.trim(), source: 'ai' },
          ]);
          onTalkRecord(citizen.id, 'custom');
          setSending(false);
          return;
        }
      }
    } catch {
      // Fall through cleanly to local contextual dialogue
    }

    const fallback = buildLocalNpcReply({
      citizen,
      topic: 'custom',
      playerMessage: text,
      worldHour,
      season,
      weather,
      economy,
    });
    setLastSource('local');
    setMessages((prev) => [
      ...prev,
      { id: `n-${Date.now()}`, sender: 'npc', text: fallback, source: 'local' },
    ]);
    onTalkRecord(citizen.id, 'custom');
    setSending(false);
  };

  const handleGift = () => {
    if (ownedFav <= 0) return;
    onGiftFavorite(citizen);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'player', text: `Gifted 1 ${favMeta?.label ?? citizen.favoriteGift}` },
      {
        id: `n-${Date.now() + 1}`,
        sender: 'npc',
        text: `Thank you so much for the ${favMeta?.label ?? citizen.favoriteGift}! You've earned real trust here in ${citizen.settlement} (+12 Friendship, better trade rates).`,
        source: 'local',
      },
    ]);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Conversation with ${citizen.name}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030612]/82"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#0A0F24] border border-white/15 shadow-[0_28px_85px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col max-h-[86vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#67E8F9] truncate">
              {citizen.settlement} · {citizen.roleTitle} · {formatWorldClock(worldHour)}
            </p>
            <h2 className="font-display text-lg font-bold text-white truncate">{citizen.name}</h2>
            <p className="text-xs text-[#9AA6C8] mt-0.5 truncate">
              {schedule.statusText} · Friendship {friendship}/100 · Trust {economy.reputation}/100
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              title={
                lastSource === 'ai'
                  ? 'Live AI reply from server Gemini route'
                  : 'Responsive local simulation dialogue (AI key optional)'
              }
              className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border ${
                lastSource === 'ai'
                  ? 'bg-[#7C5CFF]/20 border-[#A78BFA]/45 text-[#DDD6FE]'
                  : 'bg-white/[0.05] border-white/[0.12] text-[#A8B4D4]'
              }`}
            >
              {lastSource === 'ai' ? 'AI Assisted' : 'Local Dialogue'}
            </span>
            <div className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-200 inline-flex items-center gap-1 text-xs font-bold tabular-nums">
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              <span>{credits} ZC</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Dialogue"
              className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#C8D1EA] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs + Gift Favorite */}
        <div className="px-5 py-2.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('talk')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'talk'
                  ? 'bg-[#22D3EE] text-[#050914]'
                  : 'bg-white/[0.05] text-[#A8B4D4] hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Conversation</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('trade')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'trade'
                  ? 'bg-emerald-400 text-[#050914]'
                  : 'bg-white/[0.05] text-[#A8B4D4] hover:text-white'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>Direct Trade ({citizen.sells.length + citizen.buys.length})</span>
            </button>
          </div>

          <button
            type="button"
            disabled={ownedFav <= 0}
            onClick={handleGift}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border ${
              ownedFav > 0
                ? 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-400/40 text-rose-200 cursor-pointer'
                : 'bg-white/[0.03] border-white/[0.08] text-[#64748B] cursor-not-allowed'
            }`}
          >
            <Gift className="w-3.5 h-3.5" />
            <span>
              Gift {favMeta?.label ?? citizen.favoriteGift} ({ownedFav})
            </span>
          </button>
        </div>

        {/* Body */}
        {tab === 'talk' ? (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Quick Topic Prompts */}
            <div className="px-5 pt-3 pb-2 flex flex-wrap gap-1.5">
              {TOPIC_BUTTONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleTopicClick(t.id, t.label)}
                  className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-[#22D3EE]/20 border border-white/[0.1] hover:border-[#22D3EE]/50 text-[11px] font-medium text-[#D8E2F8] hover:text-white cursor-pointer"
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Chat Transcript */}
            <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2.5 min-h-[200px]">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.sender === 'player' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                      m.sender === 'player'
                        ? 'bg-[#22D3EE]/18 border border-[#22D3EE]/40 text-[#E0F2FE]'
                        : 'bg-white/[0.05] border border-white/[0.1] text-[#E2E8F8]'
                    }`}
                  >
                    <p>{m.text}</p>
                    {m.sender === 'npc' && m.source && (
                      <p className="text-[9px] text-[#7E8BB0] mt-1 font-mono">
                        {citizen.name} · {m.source === 'ai' ? 'AI Assisted' : 'Local World Context'}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Free-text Input */}
            <form
              onSubmit={handleSendFreeText}
              className="px-5 py-3 border-t border-white/[0.08] flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Ask ${citizen.name} about roads, dragons, weather, or prices...`}
                maxLength={220}
                className="flex-1 h-10 px-3.5 rounded-xl bg-white/[0.05] border border-white/[0.14] focus:border-[#22D3EE] focus:outline-none text-xs text-white placeholder:text-[#7C89AD]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="h-10 px-4 rounded-xl bg-[#22D3EE] hover:bg-[#38BDF8] disabled:bg-white/[0.06] disabled:text-[#64748B] text-[#050914] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sending ? '...' : 'Ask'}</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* Citizen Sells */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white inline-flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5 text-[#22D3EE]" />
                  Buy from {citizen.name}
                </span>
                <span className="text-[11px] text-[#8E9AC0] inline-flex items-center gap-1">
                  <Heart className="w-3 h-3 text-rose-400" />
                  Dynamic supply &amp; friendship rates
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {citizen.sells.map((resId) => {
                  const meta = SURVIVAL_RESOURCE_META[resId];
                  const quote = getDynamicResourcePrice(economy, resId, 'buy', citizen.id);
                  const canBuy = credits >= quote.price && quote.stock > 0;
                  const trend =
                    quote.multiplier > 1.12
                      ? 'Scarce'
                      : quote.multiplier < 0.9
                        ? 'Surplus'
                        : 'Steady';
                  return (
                    <div
                      key={`buy-${resId}`}
                      className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.09] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {meta?.label ?? resId}
                        </p>
                        <p className="text-[10.5px] text-[#98A4C8] tabular-nums">
                          Stock: {quote.stock} · {trend}
                          {quote.discountPct > 0 ? ` · -${quote.discountPct}%` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onBuyFromCitizen(citizen, resId, quote.price)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold tabular-nums shrink-0 ${
                          canBuy
                            ? 'bg-[#22D3EE] hover:bg-[#38BDF8] text-[#050914] cursor-pointer'
                            : 'bg-white/[0.05] text-[#64748B] cursor-not-allowed'
                        }`}
                      >
                        {quote.stock > 0 ? `${quote.price} ZC` : 'Out'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Citizen Buys */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-emerald-400" />
                Sell to {citizen.name}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {citizen.buys.map((resId) => {
                  const meta = SURVIVAL_RESOURCE_META[resId];
                  const owned = resources[resId] ?? 0;
                  const quote = getDynamicResourcePrice(economy, resId, 'sell', citizen.id);
                  return (
                    <div
                      key={`sell-${resId}`}
                      className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.09] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {meta?.label ?? resId}
                        </p>
                        <p className="text-[10.5px] text-[#98A4C8] tabular-nums">
                          In Bag: {owned} · +{quote.price} ZC each
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={owned <= 0}
                        onClick={() => onSellToCitizen(citizen, resId, quote.price)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold tabular-nums shrink-0 ${
                          owned > 0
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
            </div>

            {/* Live Supply Chain Activity Feed */}
            {economy.recentEvents.length > 0 && (
              <div className="pt-3 border-t border-white/[0.08] space-y-1.5">
                <p className="text-[11px] font-semibold text-[#98A4C8] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-amber-300" />
                  Live Settlement Supply Chain
                </p>
                {economy.recentEvents.slice(0, 4).map((ev) => (
                  <p key={ev.id} className="text-[11px] text-[#B8C4E2]">
                    <span className="font-mono text-[#67E8F9] mr-1.5">{ev.timeLabel}</span>
                    {ev.text}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
