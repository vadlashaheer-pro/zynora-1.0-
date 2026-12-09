import React, { useMemo, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  GAME_GENRE_CATALOG,
  inferGenreFromLegacyOrPrompt,
} from '../../data/gameGenreCatalog';
import type { AdvancedGameSpec } from '../../types/gameStudio';
import type { SavedPlayableGame } from '../../types/zynora';
import { ExplorationGameEngine } from './engines/ExplorationGameEngine';
import { PlatformerGameEngine } from './engines/PlatformerGameEngine';
import { PuzzleGameEngine } from './engines/PuzzleGameEngine';
import { RacingGameEngine } from './engines/RacingGameEngine';
import { SimulationGameEngine } from './engines/SimulationGameEngine';
import { SportsGameEngine } from './engines/SportsGameEngine';
import { StrategyGameEngine } from './engines/StrategyGameEngine';
import { StoryGameEngine } from './engines/StoryGameEngine';

interface PlayableGameCanvasProps {
  spec: AdvancedGameSpec | SavedPlayableGame;
  onScoreChange?: (score: number) => void;
  onScoreUpdate?: (score: number, won: boolean) => void;
}

/**
 * Multi-Architecture Game Studio Dispatcher.
 * Routes every game to its own genuinely independent genre engine (Racing, Platformer,
 * Exploration, Puzzle, Simulation, Sports, Strategy, Story) instead of recycling one arcade loop.
 */
export function PlayableGameCanvas({
  spec,
  onScoreChange,
  onScoreUpdate,
}: PlayableGameCanvasProps) {
  const [muted, setMuted] = useState(false);

  const handleScore = (score: number) => {
    onScoreChange?.(score);
    if (onScoreUpdate && score > 0 && score >= (spec.targetScore ?? 200)) {
      onScoreUpdate(score, true);
    }
  };

  const normalizedSpec = useMemo<AdvancedGameSpec>(() => {
    const maybeAdv = spec as AdvancedGameSpec;
    const genreId =
      maybeAdv.genreId ?? inferGenreFromLegacyOrPrompt(maybeAdv.genre, `${spec.title} ${spec.tagline}`);
    const meta = GAME_GENRE_CATALOG.find((g) => g.id === genreId) ?? GAME_GENRE_CATALOG[0];

    return {
      ...maybeAdv,
      genreId,
      visualStyle: maybeAdv.visualStyle || 'Neon Cyberpunk',
      environment: maybeAdv.environment || spec.title,
      characterName: maybeAdv.characterName || 'Zynora Hero',
      difficulty: maybeAdv.difficulty || 'Balanced',
      cameraView: maybeAdv.cameraView || meta.camera,
      controlsSummary: maybeAdv.controlsSummary || meta.controls,
      objective: maybeAdv.objective || spec.tagline,
      palette: spec.palette ?? {
        bgTop: '#0A0D1E',
        bgBottom: '#171E3E',
        primary: '#22D3EE',
        accent: '#7C5CFF',
        hazard: '#F43F5E',
      },
    };
  }, [spec]);

  const genreMeta =
    GAME_GENRE_CATALOG.find((g) => g.id === normalizedSpec.genreId) ?? GAME_GENRE_CATALOG[0];

  return (
    <div className="space-y-3">
      {/* Architecture Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider text-[#050814]"
              style={{ backgroundColor: genreMeta.accentHex }}
            >
              {genreMeta.shortName} Engine
            </span>
            <span className="text-xs font-semibold text-white truncate">
              {normalizedSpec.title}
            </span>
            <span className="text-[11px] text-[#8E99B8] hidden sm:inline">
              · {normalizedSpec.visualStyle} · {normalizedSpec.difficulty}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#9BA6C5] truncate">
            {normalizedSpec.objective}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          aria-label={muted ? 'Unmute game audio' : 'Mute game audio'}
          className="h-8 px-2.5 rounded-lg bg-white/[0.05] border border-white/[0.1] text-xs text-[#D8DFF2] hover:text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-[#22D3EE]" />}
          <span>{muted ? 'Muted' : 'SFX On'}</span>
        </button>
      </div>

      {/* Independent Genre Architecture Mount */}
      {normalizedSpec.genreId === 'racing' && (
        <RacingGameEngine spec={normalizedSpec} muted={muted} onScoreChange={handleScore} />
      )}
      {normalizedSpec.genreId === 'platformer' && (
        <PlatformerGameEngine spec={normalizedSpec} muted={muted} onScoreChange={handleScore} />
      )}
      {normalizedSpec.genreId === 'exploration' && (
        <ExplorationGameEngine spec={normalizedSpec} muted={muted} onScoreChange={handleScore} />
      )}
      {normalizedSpec.genreId === 'puzzle' && (
        <PuzzleGameEngine spec={normalizedSpec} muted={muted} onScoreChange={handleScore} />
      )}
      {normalizedSpec.genreId === 'simulation' && (
        <SimulationGameEngine spec={normalizedSpec} muted={muted} onScoreChange={handleScore} />
      )}
      {normalizedSpec.genreId === 'sports' && (
        <SportsGameEngine spec={normalizedSpec} muted={muted} onScoreChange={handleScore} />
      )}
      {normalizedSpec.genreId === 'strategy' && (
        <StrategyGameEngine spec={normalizedSpec} muted={muted} onScoreChange={handleScore} />
      )}
      {normalizedSpec.genreId === 'story' && (
        <StoryGameEngine spec={normalizedSpec} muted={muted} onScoreChange={handleScore} />
      )}
    </div>
  );
}
