import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gamepad2, Play, Sparkles, Wand2 } from 'lucide-react';
import { useZynora } from '../context/ZynoraContext';
import { PlayableGameCanvas } from '../components/game/PlayableGameCanvas';
import { Button } from '../components/ui/Button';
import { MediaFrame } from '../components/ui/MediaFrame';
import { Modal } from '../components/ui/Modal';
import { ZYNORA_ASSETS } from '../data/assets';
import {
  GAME_GENRE_CATALOG,
  SHOWCASE_MULTI_GENRE_GAMES,
  inferGenreFromLegacyOrPrompt,
} from '../data/gameGenreCatalog';
import type { AdvancedGameSpec, GameGenreId } from '../types/gameStudio';
import type { SavedPlayableGame } from '../types/zynora';

type LibraryFilter = 'all' | 'my-games' | GameGenreId;

function getGenreArtwork(genreId: GameGenreId): string {
  switch (genreId) {
    case 'racing':
      return ZYNORA_ASSETS.gameRacing;
    case 'platformer':
      return ZYNORA_ASSETS.gamePlatformer;
    case 'exploration':
      return ZYNORA_ASSETS.gameExploration;
    case 'simulation':
    case 'strategy':
      return ZYNORA_ASSETS.gameStrategySim;
    case 'sports':
      return ZYNORA_ASSETS.gameRacing;
    case 'puzzle':
      return ZYNORA_ASSETS.universeHero;
    case 'story':
      return ZYNORA_ASSETS.gameExploration;
  }
}

function toSavedPlayable(spec: AdvancedGameSpec): SavedPlayableGame {
  return {
    ...spec,
    id: spec.id || `showcase-${spec.genreId}`,
    genre:
      GAME_GENRE_CATALOG.find((g) => g.id === spec.genreId)?.name ||
      spec.genre ||
      'Playable',
    playerName: spec.characterName,
    collectibleName: 'Lumina Shard',
    hazardName: 'Hazard',
    accentColor: spec.palette.primary,
    secondaryColor: spec.palette.accent,
    speed: spec.speed ?? 5,
    hazardRate: 3,
    targetScore: spec.targetScore ?? 200,
    coverImage: getGenreArtwork(spec.genreId),
  };
}

export function PlayPage() {
  const navigate = useNavigate();
  const { savedGames, aiPet, launchGameId, setLaunchGameId, showToast } = useZynora();
  const [selectedFilter, setSelectedFilter] = useState<LibraryFilter>('all');
  const [activeSpec, setActiveSpec] = useState<SavedPlayableGame | null>(null);

  const showcaseLibrary = useMemo(
    () => SHOWCASE_MULTI_GENRE_GAMES.map(toSavedPlayable),
    []
  );

  const featuredGame = showcaseLibrary[0];

  // Auto-launch a game if requested by Aether's start_game tool or Home shortcut
  useEffect(() => {
    if (!launchGameId) return;
    const lower = launchGameId.toLowerCase();
    const userMatch = savedGames.find(
      (g) =>
        g.id.toLowerCase() === lower ||
        g.title.toLowerCase().includes(lower) ||
        (g.genreId && g.genreId.toLowerCase() === lower)
    );
    const showcaseMatch = showcaseLibrary.find(
      (g) =>
        g.id.toLowerCase() === lower ||
        g.title.toLowerCase().includes(lower) ||
        (g.genreId && g.genreId.toLowerCase() === lower)
    );
    setActiveSpec(userMatch ?? showcaseMatch ?? featuredGame);
    setLaunchGameId(null);
  }, [launchGameId, savedGames, showcaseLibrary, featuredGame, setLaunchGameId]);

  const filteredShowcase =
    selectedFilter === 'my-games'
      ? []
      : showcaseLibrary.filter(
          (g) => selectedFilter === 'all' || g.genreId === selectedFilter
        );

  const filteredUserGames =
    selectedFilter === 'all' || selectedFilter === 'my-games'
      ? savedGames
      : savedGames.filter(
          (g) =>
            (g.genreId || inferGenreFromLegacyOrPrompt(g.genre, g.tagline)) ===
            selectedFilter
        );

  return (
    <div className="space-y-8">
      {/* Featured Multi-Genre Play Hero */}
      <section className="rounded-2xl zynora-surface overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 relative min-h-[260px]">
          <MediaFrame
            src={featuredGame.coverImage}
            alt={featuredGame.title}
            className="w-full h-full min-h-[260px]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#0E1120]/85 hidden lg:block pointer-events-none" />
        </div>
        <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-center space-y-4">
          <p className="text-xs font-medium text-[#22D3EE]">
            8 Independent Playable Engines · Featured Launch
          </p>
          <h2 className="font-display text-3xl font-semibold text-white">
            {featuredGame.title}
          </h2>
          <p className="text-sm leading-relaxed text-[#A5B0CC]">{featuredGame.tagline}</p>
          <p className="text-xs text-[#8D98B7]">
            {featuredGame.cameraView} · {featuredGame.difficulty}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Button onClick={() => setActiveSpec(featuredGame)}>
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>Play Now</span>
            </Button>
            <Button variant="secondary" onClick={() => navigate('/create?studio=game')}>
              <Wand2 className="w-4 h-4" aria-hidden="true" />
              <span>Create Your Own</span>
            </Button>
          </div>
        </div>
      </section>

      {/* Genre Architecture Filter Strip */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-xl font-semibold text-white">
              Multi-Genre Game Library
            </h3>
            <p className="text-xs text-[#8D98B7]">
              Every genre runs its own dedicated engine—or build custom worlds with {aiPet.petName}
            </p>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedFilter('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedFilter === 'all'
                  ? 'bg-[#7C5CFF] text-white'
                  : 'bg-white/[0.04] text-[#9BA6C5] hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              All Genres (8)
            </button>
            <button
              type="button"
              onClick={() => setSelectedFilter('my-games')}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedFilter === 'my-games'
                  ? 'bg-[#22D3EE] text-[#070B16]'
                  : 'bg-white/[0.04] text-[#9BA6C5] hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              My Games{savedGames.length > 0 ? ` (${savedGames.length})` : ''}
            </button>
            {GAME_GENRE_CATALOG.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedFilter(g.id)}
                className={`px-3 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedFilter === g.id
                    ? 'bg-[#7C5CFF] text-white'
                    : 'bg-white/[0.04] text-[#9BA6C5] hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                {g.name}
              </button>
            ))}
          </div>
        </div>

        {/* User-Created Custom Games */}
        {filteredUserGames.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-xs font-medium uppercase tracking-wider text-[#22D3EE]">
              Your Game Studio Creations
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
              {filteredUserGames.map((game) => {
                const resolvedGenre =
                  game.genreId || inferGenreFromLegacyOrPrompt(game.genre, game.tagline);
                return (
                  <article
                    key={game.id}
                    className="rounded-2xl zynora-surface overflow-hidden flex flex-col justify-between border-[#22D3EE]/30"
                  >
                    <div>
                      <MediaFrame
                        src={game.coverImage || getGenreArtwork(resolvedGenre)}
                        alt={game.title}
                        className="aspect-[16/9]"
                      />
                      <div className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-[#22D3EE] font-medium">
                            {game.genre} · {game.difficulty || 'Balanced'}
                          </span>
                          <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" />
                        </div>
                        <h4 className="font-display text-base font-semibold text-white truncate">
                          {game.title}
                        </h4>
                        <p className="text-xs leading-relaxed text-[#9AA5C4] line-clamp-2">
                          {game.tagline || game.objective}
                        </p>
                      </div>
                    </div>
                    <div className="px-4 pb-4 pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#7E89A9] truncate">
                        {game.cameraView || 'Custom Build'}
                      </span>
                      <Button size="sm" onClick={() => setActiveSpec(game)}>
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Play</span>
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* Built-in 8-Genre Showcase Grid */}
        {filteredShowcase.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-xs font-medium uppercase tracking-wider text-[#9AA5C4]">
              Zynora Showcase Engines
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
              {filteredShowcase.map((game) => {
                const genreMeta = GAME_GENRE_CATALOG.find((g) => g.id === game.genreId);
                return (
                  <article
                    key={game.id}
                    className="group rounded-2xl zynora-surface overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <MediaFrame
                        src={game.coverImage}
                        alt={game.title}
                        className="aspect-[16/10]"
                        imgClassName="group-hover:scale-[1.03]"
                      />
                      <div className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span
                            className="font-medium"
                            style={{ color: genreMeta?.accentHex || '#22D3EE' }}
                          >
                            {genreMeta?.shortName || game.genre}
                          </span>
                          <span className="text-[11px] text-[#7E89A9] truncate">
                            {genreMeta?.camera}
                          </span>
                        </div>
                        <h4 className="font-display text-base font-semibold text-white">
                          {game.title}
                        </h4>
                        <p className="text-xs leading-relaxed text-[#9AA5C4] line-clamp-3">
                          {game.tagline}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 pb-4 pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#7E89A9] truncate">
                        {game.difficulty || 'Balanced'}
                      </span>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setActiveSpec(game)}
                      >
                        <Gamepad2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Play Now</span>
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {selectedFilter === 'my-games' && savedGames.length === 0 && (
          <div className="rounded-2xl zynora-surface p-8 text-center space-y-3">
            <p className="font-display text-lg font-semibold text-white">
              No custom games saved yet
            </p>
            <p className="text-xs text-[#9AA5C4] max-w-md mx-auto">
              Design a racing circuit, fantasy exploration quest, mystery story, or tower defense
              in Game Studio with Gemini and it will appear right here.
            </p>
            <Button onClick={() => navigate('/create?studio=game')}>Open Game Studio</Button>
          </div>
        )}
      </section>

      {/* Live Multi-Genre Playable Modal */}
      <Modal
        open={Boolean(activeSpec)}
        onClose={() => setActiveSpec(null)}
        title={activeSpec?.title ?? ''}
        description={
          activeSpec
            ? `${activeSpec.genre} · ${activeSpec.cameraView || activeSpec.tagline}`
            : undefined
        }
        maxWidthClass="max-w-4xl"
      >
        {activeSpec && (
          <PlayableGameCanvas
            key={`${activeSpec.id}-${activeSpec.genreId || activeSpec.genre}`}
            spec={activeSpec}
            onScoreUpdate={(score, won) => {
              if (won) {
                showToast(`Cleared "${activeSpec.title}" with ${score} points!`);
              }
            }}
          />
        )}
      </Modal>
    </div>
  );
}
