import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Compass,
  Gamepad2,
  Heart,
  MapPin,
  MessageCircle,
  PawPrint,
  Play,
  PlusSquare,
  Send,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  UserCircle2,
} from 'lucide-react';
import { useZynora } from '../context/ZynoraContext';
import { PetViewport3D } from '../components/three/PetViewport3D';
import { Button } from '../components/ui/Button';
import { MediaFrame } from '../components/ui/MediaFrame';
import { ZYNORA_ASSETS } from '../data/assets';
import { PET_SKIN_PRESETS, PET_SPECIES_MAP } from '../data/characterCatalogs';
import { SHOWCASE_MULTI_GENRE_GAMES } from '../data/gameGenreCatalog';
import { computeExplorerRank } from '../data/livingUniverseZones';
import { FOUNDATION_REGIONS } from '../world/regionManager';
import type { PetMoodId } from '../types/zynora';

const FEED_FILTERS = ['For You', 'Following', '3D Worlds', 'Visual Art', 'Interactive Games'] as const;
type FeedFilter = (typeof FEED_FILTERS)[number];

const FEATURED_DASHBOARD_GAMES = [
  { spec: SHOWCASE_MULTI_GENRE_GAMES[0], cover: ZYNORA_ASSETS.gameRacing },
  { spec: SHOWCASE_MULTI_GENRE_GAMES[1], cover: ZYNORA_ASSETS.gamePlatformer },
  { spec: SHOWCASE_MULTI_GENRE_GAMES[2], cover: ZYNORA_ASSETS.gameExploration },
  { spec: SHOWCASE_MULTI_GENRE_GAMES[7], cover: ZYNORA_ASSETS.gameStrategySim },
];

export function HomePage() {
  const navigate = useNavigate();
  const {
    posts,
    creators,
    pet,
    aiPet,
    userAvatar,
    petMemories,
    worldProgress,
    discoveredOpenRegions,
    mysteryProgress,
    petAnimation,
    updatePet,
    togglePostLike,
    togglePostBookmark,
    addPostComment,
    sendPetMessage,
    setLaunchGameId,
    petChatLoading,
    showToast,
  } = useZynora();

  const [activeFilter, setActiveFilter] = useState<FeedFilter>('For You');
  const [expandedCommentsPostId, setExpandedCommentsPostId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [quickPetPrompt, setQuickPetPrompt] = useState('');

  const followedHandles = new Set(
    creators.filter((c) => c.following).map((c) => c.handle)
  );

  const visiblePosts = posts.filter((post) => {
    if (activeFilter === 'For You') return true;
    if (activeFilter === 'Following') {
      return followedHandles.has(post.authorHandle) || post.authorHandle === 'elenavance';
    }
    return post.category === activeFilter;
  });

  const handleQuickPetSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = quickPetPrompt.trim();
    if (!trimmed || petChatLoading) return;
    setQuickPetPrompt('');
    navigate('/pet');
    void sendPetMessage(trimmed);
  };

  const rankLabel = computeExplorerRank(worldProgress.xp);
  const rankProgress = Math.min(1, worldProgress.xp / 700);
  const speciesMeta = PET_SPECIES_MAP[aiPet.species];
  const skinMeta = PET_SKIN_PRESETS.find((s) => s.id === aiPet.appearance.skinPreset);
  const todayKey = new Date().toISOString().slice(0, 10);
  const dailyClaimed = worldProgress.dailyChallengeDate === todayKey;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 items-start">
      {/* Main Universe Hub Column */}
      <section className="xl:col-span-8 space-y-6 min-w-0">
        {/* Hero Living Universe Banner */}
        <div className="relative rounded-2xl overflow-hidden border border-white/[0.1] bg-[#0B0F1E]">
          <img
            src={ZYNORA_ASSETS.universeHero}
            alt="Zynora Living Universe skyline"
            className="w-full h-[240px] sm:h-[268px] object-cover object-center opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#090C18] via-[#090C18]/75 to-[#090C18]/20" />
          <div className="absolute inset-0 p-5 sm:p-7 flex flex-col justify-between">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 rounded-lg bg-[#090C18]/80 border border-white/[0.12] px-3 py-1.5 text-xs text-[#67E8F9]">
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Zynora World · Phase 1: Zynora Central Valley</span>
              </div>
              <div className="inline-flex items-center gap-2 rounded-lg bg-[#090C18]/80 border border-white/[0.12] px-3 py-1.5 text-xs text-white">
                <Trophy className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>{rankLabel}</span>
                <span className="text-[#8D98B7] tabular-nums">· {worldProgress.xp} XP</span>
              </div>
            </div>

            <div className="space-y-4">
              <div className="max-w-2xl">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
                  Welcome back, {userAvatar.displayName} &amp; {aiPet.petName}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#C5CEE8] leading-relaxed">
                  Explore <span className="text-white font-medium">Zynora Central Valley</span> —
                  walk across Sunstone Plaza, step inside Wayfarer Hall, cross the Silverwind River
                  bridges, and discover hidden hillside overlooks with your{' '}
                  <span className="text-[#67E8F9]">{speciesMeta?.name || aiPet.species}</span>{' '}
                  companion.
                </p>
              </div>

              {/* Explorer Progress & Primary Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Button onClick={() => navigate('/world')}>
                    <Compass className="w-4 h-4" aria-hidden="true" />
                    <span>Enter Central Valley</span>
                  </Button>
                  <Button variant="secondary" onClick={() => navigate('/avatar')}>
                    <UserCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Avatar Studio</span>
                  </Button>
                  <Button variant="secondary" onClick={() => navigate('/pet-studio')}>
                    <PawPrint className="w-4 h-4" aria-hidden="true" />
                    <span>Pet Studio</span>
                  </Button>
                </div>

                <div className="min-w-[190px] space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-[#B8C2DF] tabular-nums">
                    <span>Active Region: Central Valley</span>
                    <span>{worldProgress.xp} XP</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/[0.1] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#22D3EE] to-[#7C5CFF] transition-all"
                      style={{ width: `${Math.max(8, Math.round(rankProgress * 100))}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Zynora World Region Roadmap Strip (Central Valley Playable + 5 Coming Soon) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Zynora World Regions
              </h3>
              <p className="text-xs text-[#8D98B7]">
                Begin exploring Central Valley today · Five frontier regions registered for upcoming phases
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/world')}
              className="text-xs font-medium text-[#22D3EE] hover:text-[#67E8F9] cursor-pointer"
            >
              Launch 3D World
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {FOUNDATION_REGIONS.map((region) => {
              const playable = region.status === 'playable';
              return (
                <button
                  key={region.id}
                  type="button"
                  onClick={() => navigate('/world')}
                  className={`group rounded-xl zynora-surface p-3.5 text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                    playable
                      ? 'border-[#22D3EE]/50 hover:border-[#22D3EE]'
                      : 'opacity-85 hover:opacity-100 hover:border-white/[0.2]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: region.accentHex }}
                    />
                    <span
                      className={`text-[10px] font-medium ${
                        playable ? 'text-emerald-300' : 'text-[#8D98B7]'
                      }`}
                    >
                      {playable ? 'Playable' : 'Coming Soon'}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white group-hover:text-[#67E8F9] transition-colors truncate">
                      {region.name.replace('Zynora ', '')}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#8D98B7] line-clamp-2 leading-snug">
                      {region.tagline}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Recommended Multi-Genre Playable Games Strip */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Play Multi-Genre Worlds
              </h3>
              <p className="text-xs text-[#8D98B7]">
                8 independent game engines—racing, platformer, exploration, puzzle, sim, sports, strategy &amp; story
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/create?studio=game')}
                className="text-xs font-medium text-[#A78BFA] hover:text-white cursor-pointer"
              >
                Game Studio
              </button>
              <button
                type="button"
                onClick={() => navigate('/play')}
                className="text-xs font-medium text-[#22D3EE] hover:text-[#67E8F9] cursor-pointer"
              >
                All 8 Genres
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {FEATURED_DASHBOARD_GAMES.map(({ spec, cover }) => (
              <div
                key={spec.id}
                className="group rounded-xl zynora-surface overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <MediaFrame
                    src={cover}
                    alt={spec.title}
                    className="aspect-[16/10]"
                    imgClassName="group-hover:scale-[1.04]"
                  />
                  <div className="p-3 space-y-1">
                    <p className="text-[11px] font-medium text-[#22D3EE] capitalize">
                      {spec.genreId}
                    </p>
                    <h4 className="font-display text-sm font-semibold text-white truncate">
                      {spec.title}
                    </h4>
                  </div>
                </div>
                <div className="px-3 pb-3">
                  <Button
                    size="sm"
                    variant="secondary"
                    fullWidth
                    onClick={() => {
                      setLaunchGameId(spec.id || spec.title);
                      navigate('/play');
                    }}
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Play</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Daily Challenge & Quick Creative Studio Bar */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl zynora-surface p-5 flex items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-medium text-amber-300">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Daily Exploration Challenge</span>
              </div>
              <p className="text-sm font-semibold text-white">
                {dailyClaimed
                  ? 'Daily reward claimed (+120 XP)'
                  : 'Visit 2 zones & activate a landmark'}
              </p>
              <p className="text-xs text-[#8D98B7]">
                Unlocks explorer avatar gear and Golden/Star Aura pet cosmetics.
              </p>
            </div>
            <Button
              size="sm"
              variant={dailyClaimed ? 'secondary' : 'primary'}
              onClick={() => navigate('/world')}
            >
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{dailyClaimed ? 'Explore' : 'Go'}</span>
            </Button>
          </div>

          <div className="rounded-2xl zynora-surface p-5 flex items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#22D3EE]">
                <Gamepad2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Creative Studios</span>
              </div>
              <p className="text-sm font-semibold text-white">
                Co-create games, stories &amp; scenes
              </p>
              <p className="text-xs text-[#8D98B7]">
                Launch AI Game Studio, Story Studio, Shorts, or Image Studio.
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => navigate('/create?studio=game')}>
              <PlusSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Create</span>
            </Button>
          </div>
        </div>

        {/* Interactive Community Feed Segmented Filter */}
        <div className="pt-2 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="font-display text-lg font-semibold text-white">Universe Feed</h3>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {FEED_FILTERS.map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setActiveFilter(filter)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeFilter === filter
                      ? 'bg-[#7C5CFF] text-white'
                      : 'bg-white/[0.04] text-[#9BA6C5] hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>

          {/* Feed Stream */}
          {visiblePosts.length === 0 ? (
            <div className="rounded-2xl zynora-surface p-10 text-center space-y-3">
              <p className="font-display text-lg font-semibold text-white">
                No creations match this view yet
              </p>
              <p className="text-sm text-[#95A0BF]">
                Follow more creators in Explore or publish your first draft from Creative Studios.
              </p>
              <div className="pt-2 flex justify-center gap-3">
                <Button variant="secondary" onClick={() => setActiveFilter('For You')}>
                  Show All Creations
                </Button>
                <Button onClick={() => navigate('/explore')}>Browse Explore</Button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {visiblePosts.map((post) => {
                const commentsOpen = expandedCommentsPostId === post.id;
                return (
                  <article
                    key={post.id}
                    className="rounded-2xl zynora-surface overflow-hidden"
                  >
                    {/* Card Header */}
                    <div className="px-5 py-4 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl bg-gradient-to-br ${post.authorAccent} flex items-center justify-center text-xs font-semibold text-white shrink-0`}
                        >
                          {post.authorInitials}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {post.authorName}
                          </p>
                          <div className="flex items-center gap-1.5 text-xs text-[#8D98B7] truncate">
                            <span>@{post.authorHandle}</span>
                            <span aria-hidden="true">·</span>
                            <span>with {post.petName}</span>
                            <span aria-hidden="true">·</span>
                            <span>{post.createdAt}</span>
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-medium text-[#22D3EE] whitespace-nowrap shrink-0">
                        {post.category}
                      </span>
                    </div>

                    {/* Visual Media */}
                    <div className="px-5">
                      <MediaFrame
                        src={post.mediaUrl}
                        alt={post.title}
                        title={post.title}
                        variant={post.visualVariant}
                        className="aspect-[16/10] rounded-xl border border-white/[0.07]"
                        imgClassName="hover:scale-[1.02]"
                      />
                    </div>

                    {/* Copy & Interactions */}
                    <div className="p-5 space-y-4">
                      <div>
                        <h3 className="font-display text-lg font-semibold text-white">
                          {post.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#AAB4D0]">
                          {post.caption}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => togglePostLike(post.id)}
                            aria-pressed={post.likedByMe}
                            className={`min-h-[38px] px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                              post.likedByMe
                                ? 'bg-[#7C5CFF]/20 text-[#C4B5FD]'
                                : 'text-[#9BA6C5] hover:text-white hover:bg-white/[0.05]'
                            }`}
                          >
                            <Heart
                              className={`w-4 h-4 ${post.likedByMe ? 'fill-current' : ''}`}
                              aria-hidden="true"
                            />
                            <span className="tabular-nums">{post.likes}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCommentsPostId((id) => (id === post.id ? null : post.id))
                            }
                            aria-expanded={commentsOpen}
                            className={`min-h-[38px] px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                              commentsOpen
                                ? 'bg-white/[0.08] text-white'
                                : 'text-[#9BA6C5] hover:text-white hover:bg-white/[0.05]'
                            }`}
                          >
                            <MessageCircle className="w-4 h-4" aria-hidden="true" />
                            <span className="tabular-nums">{post.comments.length}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              showToast(`Copied preview link for "${post.title}".`)
                            }
                            className="min-h-[38px] px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium text-[#9BA6C5] hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
                          >
                            <Share2 className="w-4 h-4" aria-hidden="true" />
                            <span>Share</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => togglePostBookmark(post.id)}
                          aria-label={post.bookmarked ? 'Remove bookmark' : 'Bookmark creation'}
                          aria-pressed={post.bookmarked}
                          className={`min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                            post.bookmarked
                              ? 'text-[#22D3EE] bg-[#22D3EE]/12'
                              : 'text-[#9BA6C5] hover:text-white hover:bg-white/[0.05]'
                          }`}
                        >
                          <Bookmark
                            className={`w-4 h-4 ${post.bookmarked ? 'fill-current' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                      </div>

                      {/* Inline Comments Panel */}
                      {commentsOpen && (
                        <div className="pt-3 border-t border-white/[0.07] space-y-3">
                          {post.comments.length === 0 ? (
                            <p className="text-xs text-[#7E89A9]">
                              No comments yet. Share the first note on this creation.
                            </p>
                          ) : (
                            <div className="space-y-2.5">
                              {post.comments.map((comment) => (
                                <div
                                  key={comment.id}
                                  className="rounded-xl bg-white/[0.03] px-3.5 py-2.5 text-xs"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-white">
                                      {comment.authorName}{' '}
                                      <span className="font-normal text-[#7E89A9]">
                                        @{comment.authorHandle}
                                      </span>
                                    </span>
                                    <span className="text-[#7E89A9]">{comment.timestamp}</span>
                                  </div>
                                  <p className="mt-1 text-[#C5CEE8]">{comment.text}</p>
                                </div>
                              ))}
                            </div>
                          )}

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!commentDraft.trim()) return;
                              addPostComment(post.id, commentDraft);
                              setCommentDraft('');
                            }}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="text"
                              value={commentDraft}
                              onChange={(e) => setCommentDraft(e.target.value)}
                              placeholder="Write a thoughtful note..."
                              aria-label="Write a comment"
                              className="flex-1 min-h-[40px] rounded-xl bg-[#090C18] border border-white/[0.1] px-3.5 text-xs text-white placeholder:text-[#687394] focus:border-[#22D3EE] focus:outline-none"
                            />
                            <Button type="submit" size="sm">
                              Post
                            </Button>
                          </form>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Right Panel: Independent Avatar & AI Pet Companion Duo */}
      <aside className="xl:col-span-4 space-y-5 xl:sticky xl:top-24">
        {/* User Personal Avatar Identity Card */}
        <div className="rounded-2xl zynora-surface p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white border border-white/[0.12] shrink-0"
              style={{
                background: `linear-gradient(135deg, ${userAvatar.appearance.topColor}, ${userAvatar.appearance.jacketColor})`,
              }}
            >
              <UserCircle2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-[#22D3EE] font-medium">Your Personal Avatar</p>
              <p className="text-sm font-semibold text-white truncate">
                {userAvatar.displayName}
              </p>
              <p className="text-[11px] text-[#8D98B7] truncate capitalize">
                {userAvatar.modelId} · {userAvatar.savedOutfits?.length ?? 0} saved outfits
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate('/avatar')}>
            Customize
          </Button>
        </div>

        {/* Independent AI Pet Companion Panel */}
        <div className="rounded-2xl zynora-surface overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-semibold text-white truncate">
                  {aiPet.petName}
                </h2>
                <span className="text-[10px] font-mono text-[#22D3EE] uppercase">
                  {skinMeta?.name || aiPet.appearance.skinPreset}
                </span>
              </div>
              <p className="text-xs text-[#8D98B7] truncate">
                {speciesMeta?.name || aiPet.species} · {aiPet.personality}
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => navigate('/pet-studio')}>
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pet Studio</span>
            </Button>
          </div>

          <PetViewport3D
            finish={pet.finish}
            mood={pet.mood}
            haloEnabled={pet.haloEnabled}
            animationSignal={petAnimation}
            interactive
            className="h-[240px] w-full"
          />

          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#8D98B7]">Companion Mood</span>
              <div className="flex items-center gap-1">
                {(['calm', 'curious', 'playful', 'focused'] as PetMoodId[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updatePet({ mood: m })}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                      pet.mood === m
                        ? 'bg-[#7C5CFF]/25 text-[#22D3EE]'
                        : 'text-[#8D98B7] hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleQuickPetSubmit} className="space-y-2.5">
              <label htmlFor="quick-pet-message" className="block text-xs font-medium text-[#C5CEE8]">
                Message {aiPet.petName}
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="quick-pet-message"
                  type="text"
                  maxLength={2000}
                  disabled={petChatLoading}
                  value={quickPetPrompt}
                  onChange={(e) => setQuickPetPrompt(e.target.value)}
                  placeholder={`Ask ${aiPet.petName} to build a game or guide you...`}
                  className="flex-1 min-h-[40px] rounded-xl bg-[#090C18] border border-white/[0.1] px-3 text-xs text-white placeholder:text-[#687394] focus:border-[#22D3EE] focus:outline-none disabled:opacity-55"
                />
                <button
                  type="submit"
                  disabled={petChatLoading || !quickPetPrompt.trim()}
                  aria-label={`Send message to ${aiPet.petName}`}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-[#7C5CFF] text-white inline-flex items-center justify-center hover:brightness-110 disabled:opacity-45 transition-all cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>

            <div className="pt-3 border-t border-white/[0.07] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#C5CEE8]">Approved Pet Memories</span>
                <button
                  type="button"
                  onClick={() => navigate('/pet-studio')}
                  className="text-[11px] text-[#22D3EE] hover:text-[#67E8F9] cursor-pointer"
                >
                  Manage
                </button>
              </div>
              {petMemories.length === 0 ? (
                <p className="text-xs text-[#7E89A9]">
                  No approved memories yet. Save private preferences inside Pet Studio.
                </p>
              ) : (
                <ul className="space-y-2">
                  {petMemories.slice(0, 2).map((mem) => (
                    <li
                      key={mem.memoryId}
                      className="text-xs leading-relaxed text-[#95A0BF] rounded-lg bg-white/[0.025] px-3 py-2"
                    >
                      {mem.content}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
