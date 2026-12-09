import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Lightbulb,
  Loader2,
  Lock,
  Search,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { ZYNORA_REGIONS, ZYNORA_REGION_MAP } from '../../data/zynoraWorldData';
import type { MysteryCase, UserMysteryProgress, WorldRegionId } from '../../types/zynoraWorld';
import { Button } from '../ui/Button';

interface MysteryJournalDrawerProps {
  open: boolean;
  onClose: () => void;
  allMysteries: MysteryCase[];
  progress: UserMysteryProgress;
  onSelectMystery: (id: string) => void;
  onSolveMystery: (mystery: MysteryCase) => Promise<boolean>;
  onAddCustomMystery: (mystery: MysteryCase) => Promise<void>;
  onFastTravelRegion: (regionId: WorldRegionId) => void;
  getAuthToken: () => Promise<string | null>;
}

const SEQUENCE_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const COMPASS_DIRS = ['N', 'E', 'S', 'W'] as const;

export function MysteryJournalDrawer({
  open,
  onClose,
  allMysteries,
  progress,
  onSelectMystery,
  onSolveMystery,
  onAddCustomMystery,
  onFastTravelRegion,
  getAuthToken,
}: MysteryJournalDrawerProps) {
  const [tab, setTab] = useState<'cases' | 'generate'>('cases');
  const [showHint, setShowHint] = useState(false);
  const [attemptFeedback, setAttemptFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Interactive solver states (zero leaked answers!)
  const [seqInput, setSeqInput] = useState<string[]>([]);
  const [symbolInput, setSymbolInput] = useState<string[]>([]);
  const [riddleChoice, setRiddleChoice] = useState<string>('');
  const [patternCells, setPatternCells] = useState<number[]>([]);
  const [compassInput, setCompassInput] = useState<string[]>([]);

  // Gemini AI Mystery Generator state
  const [genRegion, setGenRegion] = useState<WorldRegionId>('fantasy-kingdom');
  const [genDifficulty, setGenDifficulty] = useState<'Explorer' | 'Detective' | 'Master'>('Detective');
  const [genTheme, setGenTheme] = useState('');
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const selectedMystery = useMemo(() => {
    return (
      allMysteries.find((m) => m.id === progress.activeMysteryId) ??
      allMysteries.find((m) => !progress.solvedMysteries.includes(m.id)) ??
      allMysteries[0]
    );
  }, [allMysteries, progress.activeMysteryId, progress.solvedMysteries]);

  if (!open) return null;

  const isSolved = selectedMystery ? progress.solvedMysteries.includes(selectedMystery.id) : false;
  const foundClueIds = selectedMystery ? (progress.discoveredClues[selectedMystery.id] ?? []) : [];
  const allCluesFound = selectedMystery ? foundClueIds.length >= selectedMystery.clues.length : false;

  const resetSolverInputs = () => {
    setSeqInput([]);
    setSymbolInput([]);
    setRiddleChoice('');
    setPatternCells([]);
    setCompassInput([]);
    setAttemptFeedback(null);
    setShowHint(false);
  };

  const handleSelectCase = (id: string) => {
    onSelectMystery(id);
    resetSolverInputs();
  };

  const handleSubmitPuzzle = async () => {
    if (!selectedMystery || isSolved) return;
    const puzzle = selectedMystery.puzzle;
    let submission = '';

    if (puzzle.type === 'sequence') {
      submission = seqInput.join('-');
    } else if (puzzle.type === 'symbol-match') {
      submission = symbolInput.join('-');
    } else if (puzzle.type === 'riddle') {
      submission = riddleChoice.trim();
    } else if (puzzle.type === 'pattern') {
      submission = [...patternCells].sort((a, b) => a - b).join('-');
    } else if (puzzle.type === 'compass') {
      submission = compassInput.join('-');
    }

    if (!submission) {
      setAttemptFeedback({ ok: false, msg: 'Enter your deduction before submitting.' });
      return;
    }

    const expected = puzzle.correctAnswer.trim().toLowerCase();
    if (submission.trim().toLowerCase() === expected) {
      await onSolveMystery(selectedMystery);
      setAttemptFeedback({
        ok: true,
        msg: `Case solved! You unlocked "${selectedMystery.rewardTitle}" (+${selectedMystery.rewardXp} XP).`,
      });
    } else {
      setAttemptFeedback({
        ok: false,
        msg: 'That deduction does not match the evidence yet. Review your collected clues or try a hint.',
      });
    }
  };

  const handleGenerateMystery = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenLoading(true);
    setGenError(null);
    try {
      const token = await getAuthToken();
      const res = await fetch('/api/world/mysteries/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          regionId: genRegion,
          theme: genTheme.trim() || undefined,
          difficulty: genDifficulty,
        }),
      });
      const data = (await res.json()) as { mystery?: MysteryCase; error?: string };
      if (!res.ok || !data.mystery) {
        setGenError(data.error || 'Could not generate a new mystery right now.');
        return;
      }
      await onAddCustomMystery(data.mystery);
      resetSolverInputs();
      setGenTheme('');
      setTab('cases');
    } catch {
      setGenError('Network error while contacting Gemini Mystery Generator.');
    } finally {
      setGenLoading(false);
    }
  };

  return (
    <aside className="fixed top-[66px] right-3 bottom-3 w-[410px] max-w-[calc(100vw-24px)] z-40 rounded-2xl bg-[#0A0E1F] border border-amber-400/35 shadow-[0_22px_68px_rgba(0,0,0,0.82)] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center">
            <BookOpen className="w-4 h-4 text-amber-300" />
          </div>
          <div>
            <h2 className="font-display text-sm font-semibold text-white">Zynora Mysteries</h2>
            <p className="text-[11px] text-[#98A4C6]">
              {progress.solvedMysteries.length}/{allMysteries.length} Solved ·{' '}
              {progress.earnedTitles.length} Titles Earned
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Mystery Journal"
          className="p-1.5 rounded-lg text-[#9AA5C4] hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Mode Switch */}
      <div className="px-3.5 pt-3 grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => setTab('cases')}
          className={`py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            tab === 'cases'
              ? 'bg-[#172044] text-amber-200 border border-amber-400/40'
              : 'bg-white/[0.03] text-[#9AA6C8] hover:text-white border border-transparent'
          }`}
        >
          <Search className="w-3.5 h-3.5" /> Investigation Journal
        </button>
        <button
          type="button"
          onClick={() => setTab('generate')}
          className={`py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            tab === 'generate'
              ? 'bg-[#1A153C] text-[#C4B5FD] border border-[#7C5CFF]/50'
              : 'bg-white/[0.03] text-[#9AA6C8] hover:text-white border border-transparent'
          }`}
        >
          <Wand2 className="w-3.5 h-3.5" /> AI Mystery Generator
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {tab === 'cases' && selectedMystery && (
          <>
            {/* Case Selector List */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {allMysteries.map((m) => {
                const solved = progress.solvedMysteries.includes(m.id);
                const active = m.id === selectedMystery.id;
                const reg = ZYNORA_REGION_MAP[m.regionId];
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectCase(m.id)}
                    className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#162045] border-amber-300/70 text-white'
                        : 'bg-white/[0.03] border-white/[0.08] text-[#9AA6C8] hover:text-white'
                    }`}
                  >
                    {solved ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                    ) : (
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: reg?.accentHex || '#22D3EE' }}
                      />
                    )}
                    <span>{reg?.name.replace(' Region', '') || m.regionId}</span>
                    {m.isAiGenerated && <Sparkles className="w-2.5 h-2.5 text-[#C4B5FD]" />}
                  </button>
                );
              })}
            </div>

            {/* Active Case Overview */}
            <div className="rounded-xl bg-[#111936] border border-white/[0.1] p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                    {selectedMystery.difficulty} Case · {ZYNORA_REGION_MAP[selectedMystery.regionId]?.name}
                  </p>
                  <h3 className="font-display text-base font-semibold text-white mt-0.5">
                    {selectedMystery.title}
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-[#22D3EE] shrink-0">
                  +{selectedMystery.rewardXp} XP
                </span>
              </div>
              <p className="text-xs text-[#BCC6E4] leading-relaxed">{selectedMystery.summary}</p>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-[#9AA6C8] inline-flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-amber-300" />
                  Title: <strong className="text-white">{selectedMystery.rewardTitle}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onFastTravelRegion(selectedMystery.regionId);
                    onClose();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#22D3EE]/15 border border-[#22D3EE]/40 text-[11px] font-semibold text-[#67E8F9] inline-flex items-center gap-1 hover:bg-[#22D3EE]/25 cursor-pointer"
                >
                  <Compass className="w-3 h-3" /> Go to Region
                </button>
              </div>
            </div>

            {/* Physical Clues Tracker */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-white">
                  Collected Evidence ({foundClueIds.length}/{selectedMystery.clues.length})
                </p>
                {!allCluesFound && (
                  <span className="text-[10px] text-amber-200">
                    Find golden beacons in 3D world
                  </span>
                )}
              </div>

              <div className="space-y-2">
                {selectedMystery.clues.map((clue, idx) => {
                  const found = foundClueIds.includes(clue.id) || isSolved;
                  return (
                    <div
                      key={clue.id}
                      className={`rounded-xl p-3 border ${
                        found
                          ? 'bg-emerald-500/[0.07] border-emerald-400/35'
                          : 'bg-white/[0.025] border-white/[0.08]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                          {found ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-[#7E89A9] shrink-0" />
                          )}
                          <span>
                            Clue {idx + 1}: {found ? clue.title : 'Undiscovered Evidence'}
                          </span>
                        </p>
                      </div>
                      {found ? (
                        <p className="mt-1.5 text-xs text-[#D8E2F8] leading-relaxed">
                          {clue.evidenceText}
                        </p>
                      ) : (
                        <p className="mt-1 text-[11px] text-[#98A4C6]">
                          Search hint: {clue.locationHint}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Resolution Story (STRICTLY ONLY REVEALED AFTER SOLVING) */}
            {isSolved ? (
              <div className="rounded-xl bg-emerald-500/12 border border-emerald-400/45 p-4 space-y-2">
                <div className="flex items-center gap-2 text-emerald-300 text-xs font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Case Solved — Resolution Unlocked</span>
                </div>
                <p className="text-xs text-[#E4EEFF] leading-relaxed">
                  {selectedMystery.resolutionStory}
                </p>
                <p className="text-[11px] text-amber-200 font-medium pt-1">
                  Title Earned: {selectedMystery.rewardTitle}
                </p>
              </div>
            ) : (
              /* Interactive Puzzle Deduction Board */
              <div className="rounded-xl bg-[#0F1630] border border-amber-400/30 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-amber-200">Final Deduction Puzzle</p>
                  <button
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className="text-[11px] text-[#67E8F9] inline-flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <Lightbulb className="w-3 h-3" /> {showHint ? 'Hide Hint' : 'Need a Hint?'}
                  </button>
                </div>

                <p className="text-xs text-[#D8E2F8] leading-relaxed">
                  {selectedMystery.puzzle.prompt}
                </p>

                {showHint && (
                  <p className="rounded-lg bg-[#22D3EE]/10 border border-[#22D3EE]/30 p-2.5 text-[11px] text-[#9EEAF9]">
                    Hint: {selectedMystery.puzzle.hint}
                  </p>
                )}

                {!allCluesFound && (
                  <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-400/25 rounded-lg p-2">
                    Tip: Explore the region to collect all {selectedMystery.clues.length} clues before
                    submitting, or solve now if you already cracked it!
                  </p>
                )}

                {/* PUZZLE TYPE 1: SEQUENCE */}
                {selectedMystery.puzzle.type === 'sequence' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between rounded-lg bg-[#070B18] border border-white/[0.12] px-3 py-2">
                      <span className="font-mono text-sm tracking-widest text-[#22D3EE]">
                        {seqInput.length > 0 ? seqInput.join(' - ') : 'Select sequence...'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSeqInput([])}
                        className="text-[10px] text-[#9AA6C8] hover:text-white cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {SEQUENCE_DIGITS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setSeqInput((prev) => (prev.length < 6 ? [...prev, d] : prev))}
                          className="h-9 rounded-lg bg-white/[0.06] hover:bg-[#7C5CFF] text-xs font-mono font-semibold text-white cursor-pointer"
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* PUZZLE TYPE 2: SYMBOL-MATCH */}
                {selectedMystery.puzzle.type === 'symbol-match' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between rounded-lg bg-[#070B18] border border-white/[0.12] px-3 py-2">
                      <span className="text-xs font-medium text-[#22D3EE]">
                        {symbolInput.length > 0
                          ? symbolInput
                              .map(
                                (id) =>
                                  selectedMystery.puzzle.symbols?.find((s) => s.id === id)?.label || id
                              )
                              .join(' → ')
                          : 'Tap symbols in ritual order...'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSymbolInput([])}
                        className="text-[10px] text-[#9AA6C8] hover:text-white cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(selectedMystery.puzzle.symbols ?? []).map((sym) => (
                        <button
                          key={sym.id}
                          type="button"
                          onClick={() =>
                            setSymbolInput((prev) =>
                              prev.length < 5 ? [...prev, sym.id] : prev
                            )
                          }
                          className="py-2 px-2 rounded-lg bg-white/[0.06] hover:bg-[#7C5CFF] text-xs font-medium text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>{sym.glyph}</span>
                          <span>{sym.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* PUZZLE TYPE 3: RIDDLE */}
                {selectedMystery.puzzle.type === 'riddle' && (
                  <div className="space-y-1.5">
                    {(selectedMystery.puzzle.options ?? []).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setRiddleChoice(opt)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs font-medium cursor-pointer ${
                          riddleChoice === opt
                            ? 'bg-[#1A254E] border-[#22D3EE] text-white'
                            : 'bg-white/[0.04] border-white/[0.08] text-[#C8D1EA] hover:border-white/25'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}

                {/* PUZZLE TYPE 4: 3x3 STARLIGHT PATTERN */}
                {selectedMystery.puzzle.type === 'pattern' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-2 max-w-[210px] mx-auto">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((cell) => {
                        const lit = patternCells.includes(cell);
                        return (
                          <button
                            key={cell}
                            type="button"
                            onClick={() =>
                              setPatternCells((prev) =>
                                prev.includes(cell)
                                  ? prev.filter((c) => c !== cell)
                                  : [...prev, cell]
                              )
                            }
                            className={`h-14 rounded-xl border font-mono text-sm font-semibold cursor-pointer ${
                              lit
                                ? 'bg-[#7C5CFF] border-[#22D3EE] text-white shadow-[0_0_18px_rgba(34,211,238,0.45)]'
                                : 'bg-[#070B18] border-white/[0.14] text-[#8E9AC0] hover:border-white/35'
                            }`}
                          >
                            {lit ? '✦' : cell}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-center text-[10px] text-[#8E9AC0]">
                      Active Nodes: {[...patternCells].sort((a, b) => a - b).join('-') || 'None'}
                    </p>
                  </div>
                )}

                {/* PUZZLE TYPE 5: COMPASS BEARINGS */}
                {selectedMystery.puzzle.type === 'compass' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between rounded-lg bg-[#070B18] border border-white/[0.12] px-3 py-2">
                      <span className="font-mono text-sm tracking-widest text-[#22D3EE]">
                        {compassInput.length > 0 ? compassInput.join(' → ') : 'Plot 3 headings...'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCompassInput([])}
                        className="text-[10px] text-[#9AA6C8] hover:text-white cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {COMPASS_DIRS.map((dir) => (
                        <button
                          key={dir}
                          type="button"
                          onClick={() =>
                            setCompassInput((prev) => (prev.length < 4 ? [...prev, dir] : prev))
                          }
                          className="h-10 rounded-xl bg-white/[0.06] hover:bg-[#22D3EE] hover:text-[#050914] text-sm font-mono font-bold text-white cursor-pointer"
                        >
                          {dir}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {attemptFeedback && (
                  <p
                    className={`rounded-lg p-2.5 text-xs ${
                      attemptFeedback.ok
                        ? 'bg-emerald-500/15 border border-emerald-400/40 text-emerald-200'
                        : 'bg-rose-500/15 border border-rose-400/35 text-rose-200'
                    }`}
                  >
                    {attemptFeedback.msg}
                  </p>
                )}

                <Button size="sm" fullWidth onClick={handleSubmitPuzzle}>
                  Submit Deduction
                </Button>
              </div>
            )}

            {/* Earned Titles Shelf */}
            {progress.earnedTitles.length > 0 && (
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3 space-y-2">
                <p className="text-[11px] font-semibold text-white">Earned Explorer Titles</p>
                <div className="flex flex-wrap gap-1.5">
                  {progress.earnedTitles.map((t) => (
                    <span
                      key={t}
                      className="px-2.5 py-1 rounded-lg bg-amber-400/15 border border-amber-400/35 text-[11px] font-medium text-amber-200"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* TAB 2: LIVE GEMINI AI MYSTERY GENERATOR */}
        {tab === 'generate' && (
          <form onSubmit={handleGenerateMystery} className="space-y-4">
            <div className="rounded-xl bg-[#141232] border border-[#7C5CFF]/40 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Sparkles className="w-4 h-4 text-[#C4B5FD]" />
                <span>Gemini AI Mystery Generator</span>
              </div>
              <p className="text-[11px] text-[#B8C2E4] leading-relaxed">
                Generate a brand-new, solvable mystery tailored to any Zynora World region. Three
                physical clue beacons will immediately spawn inside the 3D region for you to
                discover!
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-white">Target Region</label>
              <div className="grid grid-cols-1 gap-1.5">
                {ZYNORA_REGIONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setGenRegion(r.id)}
                    className={`px-3 py-2 rounded-xl border text-left text-xs font-medium flex items-center justify-between cursor-pointer ${
                      genRegion === r.id
                        ? 'bg-[#172148] border-[#22D3EE] text-white'
                        : 'bg-white/[0.03] border-white/[0.08] text-[#9AA6C8]'
                    }`}
                  >
                    <span>{r.name}</span>
                    <span className="text-[10px]" style={{ color: r.accentHex }}>
                      {r.subtitle}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-white">Difficulty</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Explorer', 'Detective', 'Master'] as const).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setGenDifficulty(diff)}
                    className={`py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                      genDifficulty === diff
                        ? 'bg-[#7C5CFF] border-[#A78BFA] text-white'
                        : 'bg-white/[0.03] border-white/[0.08] text-[#9AA6C8]'
                    }`}
                  >
                    {diff}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="mystery-theme-input" className="text-xs font-semibold text-white">
                Optional Mystery Theme
              </label>
              <input
                id="mystery-theme-input"
                type="text"
                maxLength={120}
                value={genTheme}
                onChange={(e) => setGenTheme(e.target.value)}
                placeholder="e.g., Missing sky-ship compass, haunted clocktower..."
                className="w-full h-10 rounded-xl bg-[#070B18] border border-white/[0.14] px-3 text-xs text-white placeholder:text-[#667191] focus:border-[#22D3EE] focus:outline-none"
              />
            </div>

            {genError && (
              <p className="rounded-xl bg-rose-500/15 border border-rose-400/35 p-2.5 text-xs text-rose-200">
                {genError}
              </p>
            )}

            <Button type="submit" fullWidth disabled={genLoading}>
              {genLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating Mystery via Gemini...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>Generate &amp; Spawn New Mystery</span>
                </>
              )}
            </Button>
          </form>
        )}
      </div>
    </aside>
  );
}
