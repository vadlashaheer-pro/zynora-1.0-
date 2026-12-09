import React, { useState } from 'react';
import { BookOpen, Loader2, MessageSquare, Send, Sparkles, X } from 'lucide-react';
import { ZYNORA_REGION_MAP } from '../../data/zynoraWorldData';
import type { WorldNpcSpec } from '../../types/zynoraWorld';
import { Button } from '../ui/Button';

interface NpcDialogueModalProps {
  npc: WorldNpcSpec | null;
  onClose: () => void;
  onOpenMystery: (mysteryId: string) => void;
  getAuthToken: () => Promise<string | null>;
}

export function NpcDialogueModal({
  npc,
  onClose,
  onOpenMystery,
  getAuthToken,
}: NpcDialogueModalProps) {
  const [lineIndex, setLineIndex] = useState(0);
  const [question, setQuestion] = useState('');
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!npc) return null;

  const region = ZYNORA_REGION_MAP[npc.regionId];
  const currentDialogue =
    aiReply ||
    (lineIndex === 0
      ? npc.greeting
      : npc.dialogueLines[(lineIndex - 1) % npc.dialogueLines.length]);

  const handleAskNpc = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    try {
      const token = await getAuthToken();
      const res = await fetch('/api/world/npc-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          npcId: npc.id,
          npcName: npc.name,
          npcRole: npc.role,
          regionName: region?.name || npc.regionId,
          npcGreeting: npc.greeting,
          mysteryTip: npc.mysteryClueTip,
          playerMessage: trimmed,
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      setAiReply(
        data.reply ||
          data.error ||
          `${npc.name} pauses thoughtfully: "${npc.dialogueLines[0]}"`
      );
      setQuestion('');
    } catch {
      setAiReply(`${npc.name} smiles: "${npc.dialogueLines[0]}"`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-[520px] max-w-[calc(100vw-24px)] rounded-2xl bg-[#0A0F24] border border-[#22D3EE]/45 shadow-[0_22px_68px_rgba(0,0,0,0.85)] overflow-hidden">
      <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-9 rounded-xl border border-white/20 flex items-center justify-center text-xs font-bold text-white shrink-0"
            style={{ backgroundColor: npc.primaryColor }}
          >
            {npc.name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-sm font-semibold text-white truncate">{npc.name}</h3>
            <p className="text-[11px] text-[#67E8F9] truncate">
              {npc.role} · {region?.name}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setAiReply(null);
            setLineIndex(0);
            onClose();
          }}
          aria-label="Close NPC Dialogue"
          className="p-1.5 rounded-lg text-[#9AA6C8] hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-3.5">
        <div className="rounded-xl bg-[#111936] border border-white/[0.08] p-3.5 text-xs sm:text-sm text-[#E5ECFF] leading-relaxed">
          {loading ? (
            <span className="inline-flex items-center gap-2 text-[#9AA6C8]">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#22D3EE]" />
              <span>{npc.name} is thinking...</span>
            </span>
          ) : (
            currentDialogue
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setAiReply(null);
              setLineIndex((i) => i + 1);
            }}
            className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#22D3EE]" />
            <span>Hear Local Lore</span>
          </button>

          {npc.mysteryClueTip && npc.mysteryId && (
            <button
              type="button"
              onClick={() => setAiReply(`Mystery Tip: ${npc.mysteryClueTip}`)}
              className="px-3 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-xs font-medium text-amber-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ask About Mystery</span>
            </button>
          )}

          {npc.mysteryId && (
            <button
              type="button"
              onClick={() => {
                onOpenMystery(npc.mysteryId!);
                onClose();
              }}
              className="px-3 py-1.5 rounded-lg bg-[#7C5CFF]/25 hover:bg-[#7C5CFF]/40 border border-[#7C5CFF]/45 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Open Case</span>
            </button>
          )}
        </div>

        <form onSubmit={handleAskNpc} className="flex items-center gap-2">
          <input
            type="text"
            maxLength={240}
            disabled={loading}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={`Ask ${npc.name} anything about ${region?.name || 'Zynora World'}...`}
            className="flex-1 h-9 rounded-xl bg-[#070B18] border border-white/[0.14] px-3 text-xs text-white placeholder:text-[#687394] focus:border-[#22D3EE] focus:outline-none"
          />
          <Button type="submit" size="sm" disabled={loading || !question.trim()}>
            <Send className="w-3.5 h-3.5" />
          </Button>
        </form>
      </div>
    </div>
  );
}
