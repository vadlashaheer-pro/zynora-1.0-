import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Lock, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { AdvancedGameSpec, StorySceneChoice, StorySceneNode } from '../../../types/gameStudio';
import { playGameSfx } from '../soundFx';

interface Props {
  spec: AdvancedGameSpec;
  muted: boolean;
  onScoreChange?: (score: number) => void;
}

const FALLBACK_SCENES: StorySceneNode[] = [
  {
    id: 'start',
    title: 'The Mysterious Signal',
    location: 'Skyline Observatory',
    speaker: 'Archivist Lyra',
    narrative:
      'An encrypted starlight beacon just flickered to life over the Zynora Horizon. Footprints lead toward both the Clockwork Vault and the Hanging Gardens.',
    backdropPalette: ['#120F2E', '#2A1B54', '#22D3EE'],
    choices: [
      {
        label: 'Inspect the Clockwork Vault console',
        nextSceneId: 'vault',
        grantsClue: 'Cipher Key',
      },
      {
        label: 'Follow the trail into the Hanging Gardens',
        nextSceneId: 'gardens',
      },
    ],
  },
  {
    id: 'vault',
    title: 'Cipher Inside the Gears',
    location: 'Clockwork Vault',
    speaker: 'Navigator',
    narrative:
      'You discover a shimmering Cipher Key tucked beside a brass telescope log. Its engraving matches the emblem on the Observatory Spire.',
    backdropPalette: ['#0B192C', '#1D3557', '#F59E0B'],
    choices: [
      { label: 'Proceed to the Hanging Gardens with the Cipher Key', nextSceneId: 'gardens' },
    ],
  },
  {
    id: 'gardens',
    title: 'The Spire Gate',
    location: 'Hanging Gardens Bridge',
    speaker: 'Guardian Automaton',
    narrative:
      'A glowing crystalline gate blocks the signal tower. Only someone carrying the Cipher Key can unlock the true Starlight Archive.',
    backdropPalette: ['#0E2428', '#154D52', '#34D399'],
    choices: [
      {
        label: 'Insert the Cipher Key and awaken the Starlight Archive',
        nextSceneId: 'win',
        requiresClue: 'Cipher Key',
      },
      { label: 'Return to the Observatory to search for a key', nextSceneId: 'start' },
    ],
  },
  {
    id: 'win',
    title: 'Mystery Solved!',
    location: 'Starlight Archive Summit',
    speaker: 'Archivist Lyra',
    narrative:
      'The Archive doors part in a cascade of holographic constellations. You decoded the beacon and unlocked an ancient Zynora chronicle!',
    backdropPalette: ['#0B2922', '#125948', '#6EE7B7'],
    isEnding: true,
    endingSuccess: true,
    choices: [],
  },
];

export function StoryGameEngine({ spec, muted, onScoreChange }: Props) {
  const scenes =
    spec.storyConfig?.scenes && spec.storyConfig.scenes.length > 0
      ? spec.storyConfig.scenes
      : FALLBACK_SCENES;

  const [sceneId, setSceneId] = useState<string>(scenes[0].id);
  const [clues, setClues] = useState<string[]>([]);
  const [stepCount, setStepCount] = useState(1);

  const currentScene = scenes.find((s) => s.id === sceneId) ?? scenes[0];

  const handleChoice = (choice: StorySceneChoice) => {
    if (choice.requiresClue && !clues.includes(choice.requiresClue)) {
      playGameSfx('hit', muted);
      return;
    }
    const nextClues =
      choice.grantsClue && !clues.includes(choice.grantsClue)
        ? [...clues, choice.grantsClue]
        : clues;
    if (choice.grantsClue && !clues.includes(choice.grantsClue)) {
      playGameSfx('unlock', muted);
    } else {
      playGameSfx('click', muted);
    }
    setClues(nextClues);
    setSceneId(choice.nextSceneId);
    setStepCount((s) => s + 1);

    const nextNode = scenes.find((s) => s.id === choice.nextSceneId);
    if (nextNode?.isEnding) {
      playGameSfx(nextNode.endingSuccess ? 'victory' : 'fail', muted);
      if (nextNode.endingSuccess) {
        onScoreChange?.(1000 + nextClues.length * 250);
      }
    }
  };

  const restart = () => {
    setSceneId(scenes[0].id);
    setClues([]);
    setStepCount(1);
  };

  const [c1, c2, c3] = currentScene.backdropPalette ?? [
    spec.palette.bgTop,
    spec.palette.bgBottom,
    spec.palette.primary,
  ];

  return (
    <div className="space-y-4">
      {/* Clue Inventory & Chapter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[#C084FC] font-semibold inline-flex items-center gap-1">
            <BookOpen className="w-3.5 h-3.5" />
            SCENE {stepCount}
          </span>
          <span className="text-white/25">·</span>
          <span className="text-[#9BA6C5]">Clues:</span>
          {clues.length === 0 ? (
            <span className="text-[#6E7A9C]">None gathered yet</span>
          ) : (
            clues.map((clue) => (
              <span
                key={clue}
                className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/35 text-amber-200 text-[11px] font-medium inline-flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" />
                {clue}
              </span>
            ))
          )}
        </div>
        <button
          type="button"
          onClick={restart}
          className="px-2.5 py-1 rounded-lg bg-white/[0.06] text-xs text-white inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Restart Story</span>
        </button>
      </div>

      {/* Illustrated Atmospheric Stage */}
      <div
        className="relative rounded-2xl overflow-hidden border border-white/[0.14] min-h-[380px] flex flex-col justify-between p-5 sm:p-6"
        style={{
          background: `radial-gradient(circle at 80% 18%, ${c3}35, transparent 48%), linear-gradient(155deg, ${c1}, ${c2})`,
        }}
      >
        {/* Top Scene Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#22D3EE]">
              {currentScene.location}
            </p>
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-white">
              {currentScene.title}
            </h3>
          </div>
          <span className="px-3 py-1 rounded-lg bg-[#080C1E]/80 border border-white/15 text-xs font-medium text-[#E2E8F0]">
            Speaker: {currentScene.speaker}
          </span>
        </div>

        {/* Narrative Dialogue Box + Branching Choices */}
        <div className="mt-8 space-y-4">
          <div className="rounded-2xl bg-[#070B1E]/88 border border-white/[0.14] p-4 sm:p-5">
            <p className="text-sm sm:text-[15px] leading-relaxed text-[#E9EEF9]">
              {currentScene.narrative}
            </p>
          </div>

          {currentScene.isEnding ? (
            <div className="rounded-2xl bg-[#0B122A]/95 border border-white/[0.14] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {currentScene.endingSuccess ? (
                  <Trophy className="w-6 h-6 text-emerald-300" />
                ) : (
                  <CheckCircle2 className="w-6 h-6 text-rose-400" />
                )}
                <div>
                  <p className="text-sm font-semibold text-white">
                    {currentScene.endingSuccess ? 'Story Ending — Mystery Solved!' : 'Alternate Ending Reached'}
                  </p>
                  <p className="text-xs text-[#9BA6C5]">
                    Clues discovered: {clues.length} · Replay to explore other branches.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={restart}
                className="px-4 py-2 rounded-xl bg-[#7C5CFF] text-white text-xs font-semibold cursor-pointer"
              >
                Play Another Branch
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              {currentScene.choices.map((choice, idx) => {
                const locked = Boolean(choice.requiresClue && !clues.includes(choice.requiresClue));
                return (
                  <button
                    key={`${currentScene.id}-c-${idx}`}
                    type="button"
                    disabled={locked}
                    onClick={() => handleChoice(choice)}
                    className={`w-full text-left px-4 py-3 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                      locked
                        ? 'bg-[#080C1E]/60 border-white/[0.08] text-[#7E89A9] cursor-not-allowed'
                        : 'bg-[#0C122A]/90 border-white/[0.15] hover:border-[#22D3EE] hover:bg-[#141D40] text-white cursor-pointer'
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-medium">{choice.label}</span>
                    {locked ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-amber-300 shrink-0">
                        <Lock className="w-3.5 h-3.5" />
                        Needs {choice.requiresClue}
                      </span>
                    ) : choice.grantsClue && !clues.includes(choice.grantsClue) ? (
                      <span className="text-[11px] text-[#22D3EE] shrink-0">Inspect</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
