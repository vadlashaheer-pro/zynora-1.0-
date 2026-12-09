import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Clapperboard,
  Download,
  Film,
  Gamepad2,
  Image as ImageIcon,
  Info,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { useZynora } from '../context/ZynoraContext';
import { PlayableGameCanvas } from '../components/game/PlayableGameCanvas';
import { Button } from '../components/ui/Button';
import { Input, Textarea } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import {
  GAME_GENRE_CATALOG,
  GAME_VISUAL_STYLES,
  SHOWCASE_MULTI_GENRE_GAMES,
} from '../data/gameGenreCatalog';
import type { GameDifficultyId, GameGenreId } from '../types/gameStudio';
import type {
  FeedPost,
  SavedGeneratedImage,
  SavedPlayableGame,
  SavedStory,
  StudioType,
} from '../types/zynora';

const STUDIO_TABS: {
  id: StudioType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'image', label: 'Image Studio', icon: ImageIcon },
  { id: 'story', label: 'Story Studio', icon: BookOpen },
  { id: 'video', label: 'Video Studio', icon: Film },
  { id: 'shorts', label: 'Shorts Studio', icon: Clapperboard },
  { id: 'game', label: 'Game Studio', icon: Gamepad2 },
];

const IMAGE_STYLES = [
  'Futuristic Cinema',
  'Midnight Architecture',
  'Orbital Glass',
  'Editorial 3D Render',
  'Concept Art',
];
const IMAGE_RATIOS = ['16:9', '1:1', '4:3', '3:4', '9:16'] as const;

const STORY_GENRES = ['Adventure', 'Sci-Fi', 'Fantasy', 'Cyberpunk', 'Mystery', 'Quiet Fable'];

const QUICK_GAME_PROMPTS: { label: string; genre: GameGenreId | 'auto'; prompt: string }[] = [
  {
    label: 'Neon Hovercar Racing',
    genre: 'racing',
    prompt: 'Create a futuristic neon racing game on a midnight skyscraper highway with turbo drift boosts',
  },
  {
    label: 'Fantasy Ruins Exploration',
    genre: 'exploration',
    prompt: 'Create a fantasy exploration game with ancient mossy ruins, hidden sanctuary relics, and a locked shrine gate',
  },
  {
    label: 'Detective Mystery Story',
    genre: 'story',
    prompt: 'Create a detective mystery story game set in an orbital glass library where clues unlock secret endings',
  },
  {
    label: 'Eco-Sanctuary Builder',
    genre: 'simulation',
    prompt: 'Create a cozy eco-city sanctuary builder where solar spires and botanical domes grow prosperity',
  },
  {
    label: 'Sky Island Platformer',
    genre: 'platformer',
    prompt: 'Create a side-scrolling sky island platformer with double-jumps, bounce springs, and star shards',
  },
];

function toSavedGame(raw: (typeof SHOWCASE_MULTI_GENRE_GAMES)[number]): SavedPlayableGame {
  return {
    ...raw,
    id: raw.id || 'studio-default-game',
    genre: raw.genre || 'Racing',
    playerName: raw.characterName,
    collectibleName: 'Lumina Shard',
    hazardName: 'Hazard',
    accentColor: raw.palette.primary,
    secondaryColor: raw.palette.accent,
    speed: raw.speed ?? 5,
    hazardRate: 3,
    targetScore: raw.targetScore ?? 200,
  };
}

const DEFAULT_GAME_SPEC: SavedPlayableGame = toSavedGame(SHOWCASE_MULTI_GENRE_GAMES[0]);

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function CreatePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    pet,
    petChatStatus,
    drafts,
    savedStories,
    activeStoryId,
    setActiveStoryId,
    savedGames,
    savedImages,
    studioPrefill,
    saveStudioDraft,
    deleteStudioDraft,
    addSavedStory,
    updateSavedStory,
    deleteSavedStory,
    addSavedGame,
    updateSavedGame,
    deleteSavedGame,
    addSavedImage,
    publishCreationToFeed,
    publishShortItem,
    showToast,
  } = useZynora();

  const studioFromQuery = searchParams.get('studio') as StudioType | null;
  const validStudio = STUDIO_TABS.some((t) => t.id === studioFromQuery)
    ? (studioFromQuery as StudioType)
    : 'image';

  const [activeStudio, setActiveStudio] = useState<StudioType>(validStudio);

  useEffect(() => {
    if (studioFromQuery && STUDIO_TABS.some((t) => t.id === studioFromQuery)) {
      setActiveStudio(studioFromQuery);
    }
  }, [studioFromQuery]);

  const switchStudio = (id: StudioType) => {
    setActiveStudio(id);
    setSearchParams({ studio: id }, { replace: true });
  };

  // --- Confirmation Modal state (explicit user confirmation before publishing or deleting) ---
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  // ================= IMAGE STUDIO STATE =================
  const [imgPrompt, setImgPrompt] = useState('');
  const [imgStyle, setImgStyle] = useState(IMAGE_STYLES[0]);
  const [imgRatio, setImgRatio] = useState<(typeof IMAGE_RATIOS)[number]>('16:9');
  const [imgQuality, setImgQuality] = useState<'standard' | 'high'>('standard');
  const [imgLoading, setImgLoading] = useState(false);
  const [imgEnhancing, setImgEnhancing] = useState(false);
  const [imgResult, setImgResult] = useState<{
    available: boolean;
    imageDataUrl?: string;
    provider?: string;
    missingConfiguration?: string;
  } | null>(null);

  useEffect(() => {
    if (studioPrefill.image?.prompt) {
      setImgPrompt(studioPrefill.image.prompt);
      if (studioPrefill.image.style) setImgStyle(studioPrefill.image.style);
    }
  }, [studioPrefill.image]);

  const handleEnhanceImagePrompt = async () => {
    if (!imgPrompt.trim() || imgEnhancing) return;
    setImgEnhancing(true);
    try {
      const res = await fetch('/api/studio/enhance-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studio: 'image', prompt: imgPrompt, style: imgStyle }),
      });
      const data = (await res.json()) as { enhancedPrompt?: string; error?: string };
      if (res.ok && data.enhancedPrompt) {
        setImgPrompt(data.enhancedPrompt);
        showToast('Prompt enhanced with Gemini.');
      } else {
        showToast(data.error || 'Could not enhance prompt.');
      }
    } catch {
      showToast('Network error contacting prompt enhancer.');
    } finally {
      setImgEnhancing(false);
    }
  };

  const handleGenerateImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imgPrompt.trim() || imgLoading) return;
    setImgLoading(true);
    setImgResult(null);
    try {
      const res = await fetch('/api/studio/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: imgPrompt.trim(),
          style: imgStyle,
          aspectRatio: imgRatio,
          quality: imgQuality,
        }),
      });
      const data = (await res.json()) as {
        available?: boolean;
        imageDataUrl?: string;
        provider?: string;
        missingConfiguration?: string;
      };
      setImgResult({
        available: Boolean(data.available),
        imageDataUrl: data.imageDataUrl,
        provider: data.provider,
        missingConfiguration: data.missingConfiguration,
      });
      if (data.available && data.imageDataUrl) {
        const entry: SavedGeneratedImage = {
          id: `img-${Date.now()}`,
          title: imgPrompt.trim().slice(0, 48),
          prompt: imgPrompt.trim(),
          style: imgStyle,
          aspectRatio: imgRatio,
          imageDataUrl: data.imageDataUrl,
          provider: data.provider || 'configured-provider',
          createdAt: 'Just now',
        };
        addSavedImage(entry);
        showToast('Image generated and saved to your library.');
      }
    } catch {
      setImgResult({
        available: false,
        missingConfiguration: 'Network error reaching Image Studio endpoint.',
      });
    } finally {
      setImgLoading(false);
    }
  };

  // ================= STORY STUDIO STATE =================
  const [storyPrompt, setStoryPrompt] = useState('');
  const [storyGenre, setStoryGenre] = useState(STORY_GENRES[0]);
  const [storyLength, setStoryLength] = useState<'short' | 'medium' | 'long'>('medium');
  const [storyCharacters, setStoryCharacters] = useState('');
  const [storyLoading, setStoryLoading] = useState(false);
  const [storyContinuing, setStoryContinuing] = useState(false);
  const [rewritingIdx, setRewritingIdx] = useState<number | null>(null);
  const [storyError, setStoryError] = useState<string | null>(null);
  const [continueDirection, setContinueDirection] = useState('');

  const activeStory: SavedStory | null =
    savedStories.find((s) => s.id === activeStoryId) ?? savedStories[0] ?? null;

  const handleGenerateStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storyPrompt.trim() || storyLoading) return;
    setStoryLoading(true);
    setStoryError(null);
    try {
      const res = await fetch('/api/studio/story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: storyPrompt.trim(),
          genre: storyGenre,
          length: storyLength,
          characters: storyCharacters.trim() || undefined,
          companionName: pet.name,
        }),
      });
      const data = (await res.json()) as {
        title?: string;
        genre?: string;
        synopsis?: string;
        characters?: string[];
        chapters?: { heading: string; content: string }[];
        error?: string;
      };
      if (!res.ok || !data.title || !data.chapters) {
        setStoryError(data.error || 'Failed to generate story.');
        return;
      }
      const created: SavedStory = {
        id: `story-${Date.now()}`,
        title: data.title,
        genre: data.genre || storyGenre,
        synopsis: data.synopsis || '',
        characters: data.characters || [],
        chapters: data.chapters,
        prompt: storyPrompt.trim(),
        createdAt: 'Just now',
      };
      addSavedStory(created);
      showToast(`Generated "${created.title}" (${created.chapters.length} chapters).`);
    } catch {
      setStoryError('Network error reaching Story Studio backend.');
    } finally {
      setStoryLoading(false);
    }
  };

  const handleContinueStory = async () => {
    if (!activeStory || storyContinuing) return;
    setStoryContinuing(true);
    try {
      const existingText = activeStory.chapters
        .map((c) => `${c.heading}\n${c.content}`)
        .join('\n\n');
      const res = await fetch('/api/studio/story/continue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: activeStory.title,
          genre: activeStory.genre,
          existingText,
          direction: continueDirection.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { heading?: string; content?: string; error?: string };
      if (!res.ok || !data.content) {
        showToast(data.error || 'Failed to continue story.');
        return;
      }
      updateSavedStory(activeStory.id, {
        chapters: [
          ...activeStory.chapters,
          { heading: data.heading || `Chapter ${activeStory.chapters.length + 1}`, content: data.content },
        ],
      });
      setContinueDirection('');
      showToast('Added next chapter with Gemini.');
    } catch {
      showToast('Network error continuing story.');
    } finally {
      setStoryContinuing(false);
    }
  };

  const handleRewriteChapter = async (idx: number) => {
    if (!activeStory || rewritingIdx !== null) return;
    const chapter = activeStory.chapters[idx];
    if (!chapter) return;
    setRewritingIdx(idx);
    try {
      const res = await fetch('/api/studio/story/rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: chapter.content,
          instruction: 'Enhance atmospheric imagery, rhythm, and emotional resonance while preserving plot continuity.',
        }),
      });
      const data = (await res.json()) as { rewritten?: string; error?: string };
      if (!res.ok || !data.rewritten) {
        showToast(data.error || 'Could not rewrite chapter.');
        return;
      }
      const nextChapters = activeStory.chapters.map((c, i) =>
        i === idx ? { ...c, content: data.rewritten! } : c
      );
      updateSavedStory(activeStory.id, { chapters: nextChapters });
      showToast(`Polished "${chapter.heading}".`);
    } catch {
      showToast('Network error rewriting chapter.');
    } finally {
      setRewritingIdx(null);
    }
  };

  // ================= VIDEO STUDIO STATE =================
  const [vidPrompt, setVidPrompt] = useState('');
  const [vidRatio, setVidRatio] = useState<'16:9' | '9:16' | '1:1'>('16:9');
  const [vidDuration, setVidDuration] = useState(10);
  const [vidRefPreview, setVidRefPreview] = useState<string | null>(null);
  const [vidLoading, setVidLoading] = useState(false);
  const [vidResult, setVidResult] = useState<{
    available: boolean;
    videoUrl?: string;
    shotPlan?: string;
    missingConfiguration?: string;
  } | null>(null);

  useEffect(() => {
    if (studioPrefill.video?.prompt) {
      setVidPrompt(studioPrefill.video.prompt);
      if (studioPrefill.video.shotPlan) {
        setVidResult({
          available: false,
          shotPlan: studioPrefill.video.shotPlan,
          missingConfiguration:
            'No external video rendering provider is configured on this server. Gemini prepared your real shot plan below.',
        });
      }
    }
  }, [studioPrefill.video]);

  const handleVideoRefUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Select a valid image file (PNG, JPG, WebP).');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      showToast('Reference image must be 4MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setVidRefPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vidPrompt.trim() || vidLoading) return;
    setVidLoading(true);
    setVidResult(null);
    try {
      const res = await fetch('/api/studio/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: vidPrompt.trim(),
          aspectRatio: vidRatio,
          durationSeconds: vidDuration,
          hasReferenceImage: Boolean(vidRefPreview),
        }),
      });
      const data = (await res.json()) as {
        available?: boolean;
        videoUrl?: string;
        shotPlan?: string;
        missingConfiguration?: string;
      };
      setVidResult({
        available: Boolean(data.available),
        videoUrl: data.videoUrl,
        shotPlan: data.shotPlan,
        missingConfiguration: data.missingConfiguration,
      });
    } catch {
      setVidResult({
        available: false,
        missingConfiguration: 'Network error contacting Video Studio.',
      });
    } finally {
      setVidLoading(false);
    }
  };

  // ================= SHORTS STUDIO STATE =================
  const [shortTitle, setShortTitle] = useState('');
  const [shortDesc, setShortDesc] = useState('');
  const [shortDuration, setShortDuration] = useState('0:20');
  const [shortCategory, setShortCategory] = useState('Companion Showcase');
  const [shortEnhancing, setShortEnhancing] = useState(false);

  const handleEnhanceShort = async () => {
    if (!shortDesc.trim() || shortEnhancing) return;
    setShortEnhancing(true);
    try {
      const res = await fetch('/api/studio/enhance-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studio: 'shorts', prompt: shortDesc, style: shortCategory }),
      });
      const data = (await res.json()) as { enhancedPrompt?: string; caption?: string };
      if (res.ok && data.enhancedPrompt) {
        setShortDesc(data.enhancedPrompt);
        showToast('Refined Shorts concept with Gemini.');
      }
    } finally {
      setShortEnhancing(false);
    }
  };

  // ================= GAME STUDIO STATE (8 INDEPENDENT GENRE ARCHITECTURES) =================
  const [gameIdea, setGameIdea] = useState('');
  const [gameGenreMode, setGameGenreMode] = useState<GameGenreId | 'auto'>('auto');
  const [gameVisualStyle, setGameVisualStyle] = useState<string>(GAME_VISUAL_STYLES[0]);
  const [gameCharacterName, setGameCharacterName] = useState('');
  const [gameEnvironment, setGameEnvironment] = useState('');
  const [gameDifficulty, setGameDifficulty] = useState<GameDifficultyId>('Balanced');
  const [gameLoading, setGameLoading] = useState(false);
  const [gameError, setGameError] = useState<string | null>(null);
  const [gameSpec, setGameSpec] = useState<SavedPlayableGame>(
    savedGames[0] ?? DEFAULT_GAME_SPEC
  );

  const runGenerateGame = async (overrideIdea?: string, overrideGenre?: GameGenreId | 'auto') => {
    const promptText = (overrideIdea ?? gameIdea).trim();
    if (!promptText || gameLoading) return;
    setGameLoading(true);
    setGameError(null);
    try {
      const res = await fetch('/api/studio/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: promptText,
          genre: overrideGenre ?? gameGenreMode,
          visualStyle: gameVisualStyle,
          characterName: gameCharacterName.trim() || undefined,
          environment: gameEnvironment.trim() || undefined,
          difficulty: gameDifficulty,
        }),
      });
      const data = (await res.json()) as { spec?: SavedPlayableGame; error?: string };
      if (!res.ok || !data.spec) {
        setGameError(data.error || 'Could not generate playable game.');
        showToast(data.error || 'Could not generate playable game.');
        return;
      }
      setGameSpec(data.spec);
      addSavedGame(data.spec);
      showToast(
        `Built playable ${data.spec.genre} game "${data.spec.title}"! Test it live on the right.`
      );
    } catch {
      setGameError('Network error contacting Game Studio backend.');
      showToast('Network error contacting Game Studio.');
    } finally {
      setGameLoading(false);
    }
  };

  const handleDesignGameWithAI = async (e: React.FormEvent) => {
    e.preventDefault();
    await runGenerateGame();
  };

  const handleSwitchStudioTemplate = (genreId: GameGenreId) => {
    setGameGenreMode(genreId);
    const matchingShowcase = SHOWCASE_MULTI_GENRE_GAMES.find((g) => g.genreId === genreId);
    if (matchingShowcase) {
      setGameSpec(toSavedGame(matchingShowcase));
    }
  };

  const requestPublish = (payload: {
    title: string;
    caption: string;
    studio: StudioType;
    category: FeedPost['category'];
    mediaUrl?: string;
  }) => {
    setConfirmModal({
      title: 'Confirm Publish to Feed',
      description: `Publish "${payload.title}" to your Zynora Home feed? You can delete it anytime from your profile.`,
      confirmLabel: 'Publish Now',
      onConfirm: () => {
        publishCreationToFeed(payload);
        setConfirmModal(null);
        navigate('/home');
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Studio Switcher Bar */}
      <div
        role="tablist"
        aria-label="Creative Studios"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5"
      >
        {STUDIO_TABS.map((studio) => {
          const Icon = studio.icon;
          const active = studio.id === activeStudio;
          return (
            <button
              key={studio.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchStudio(studio.id)}
              className={`rounded-xl px-4 py-3 text-left border transition-colors flex items-center gap-3 cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#7C5CFF]/24 to-[#3B82F6]/16 border-[#7C5CFF]/60 text-white'
                  : 'bg-[#0E1120] border-white/[0.08] text-[#9AA5C4] hover:text-white hover:border-white/[0.15]'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${active ? 'text-[#22D3EE]' : 'text-[#8490B0]'}`}
                aria-hidden="true"
              />
              <span className="text-sm font-medium whitespace-nowrap truncate">{studio.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================= IMAGE STUDIO ================= */}
      {activeStudio === 'image' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 items-start">
          <form
            onSubmit={handleGenerateImage}
            className="xl:col-span-7 rounded-2xl zynora-surface p-6 space-y-5"
          >
            <div>
              <p className="text-xs font-medium text-[#22D3EE]">Image Studio</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-white">
                Compose visual worlds with real provider routing
              </h2>
              <p className="mt-1.5 text-sm text-[#9AA5C4]">
                Use Gemini to refine your creative direction, then dispatch to your configured image
                generation provider.
              </p>
            </div>

            {petChatStatus.providers && !petChatStatus.providers.image.configured && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-100">
                <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  <strong>Provider status:</strong> Live image rendering is currently unconfigured
                  (Gemini image models require a billing-enabled key, and paid billing is not
                  enabled automatically). Live Gemini prompt enhancement works right now; pixel
                  rendering activates once you configure <code className="font-mono">IMAGE_PROVIDER_URL</code> +{' '}
                  <code className="font-mono">IMAGE_PROVIDER_API_KEY</code> or{' '}
                  <code className="font-mono">GEMINI_IMAGE_ENABLED=true</code> in server secrets.
                </span>
              </div>
            )}

            <Textarea
              label="Image prompt"
              rows={4}
              placeholder="A futuristic flying city suspended above nocturnal indigo clouds, glowing violet skybridges and reflective obsidian towers..."
              value={imgPrompt}
              onChange={(e) => setImgPrompt(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <span className="block text-sm font-medium text-[#D8DFF2]">Style</span>
                <div className="flex flex-wrap gap-1.5">
                  {IMAGE_STYLES.map((style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setImgStyle(style)}
                      className={`px-3 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${
                        imgStyle === style
                          ? 'bg-[#7C5CFF]/20 border-[#7C5CFF] text-white'
                          : 'bg-[#090C18] border-white/[0.09] text-[#9BA6C5] hover:text-white'
                      }`}
                    >
                      {style}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-[#D8DFF2]">
                  Aspect Ratio & Quality
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {IMAGE_RATIOS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setImgRatio(r)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                        imgRatio === r
                          ? 'bg-white/[0.1] border-[#22D3EE] text-[#22D3EE]'
                          : 'bg-[#090C18] border-white/[0.09] text-[#9BA6C5] hover:text-white'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setImgQuality((q) => (q === 'standard' ? 'high' : 'standard'))}
                    className="px-2.5 py-1.5 rounded-lg text-xs border bg-[#090C18] border-white/[0.12] text-[#D8DFF2] capitalize cursor-pointer"
                  >
                    Quality: {imgQuality}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
              <Button
                variant="secondary"
                disabled={!imgPrompt.trim() || imgEnhancing}
                onClick={() => void handleEnhanceImagePrompt()}
              >
                {imgEnhancing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Wand2 className="w-4 h-4" />
                )}
                <span>Enhance with Gemini</span>
              </Button>

              <div className="flex items-center gap-2.5">
                <Button
                  variant="secondary"
                  disabled={!imgPrompt.trim()}
                  onClick={() =>
                    saveStudioDraft({
                      studio: 'image',
                      title: imgPrompt.trim().slice(0, 44),
                      prompt: imgPrompt.trim(),
                      style: `${imgStyle} · ${imgRatio}`,
                      coCreatedWithPet: true,
                    })
                  }
                >
                  <Save className="w-4 h-4" />
                  <span>Save Draft</span>
                </Button>
                <Button type="submit" disabled={!imgPrompt.trim() || imgLoading}>
                  {imgLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>Generate Image</span>
                </Button>
              </div>
            </div>
          </form>

          {/* Image Output Preview */}
          <aside className="xl:col-span-5 rounded-2xl zynora-surface p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">Render Output</h3>
              <span className="text-xs text-[#7E89A9] tabular-nums">
                {savedImages.length} saved
              </span>
            </div>

            {imgLoading && (
              <div className="aspect-[16/10] rounded-xl bg-[#090C18] border border-white/[0.08] flex flex-col items-center justify-center gap-2 text-xs text-[#A5B0CC]">
                <Loader2 className="w-6 h-6 animate-spin text-[#22D3EE]" />
                <span>Dispatching to image provider...</span>
              </div>
            )}

            {!imgLoading && imgResult?.available && imgResult.imageDataUrl && (
              <div className="space-y-3">
                <img
                  src={imgResult.imageDataUrl}
                  alt={imgPrompt}
                  className="w-full rounded-xl border border-white/[0.1] object-cover"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const a = document.createElement('a');
                      a.href = imgResult.imageDataUrl!;
                      a.download = `zynora-${Date.now()}.png`;
                      a.click();
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </Button>
                  <Button
                    size="sm"
                    onClick={() =>
                      requestPublish({
                        title: imgPrompt.trim().slice(0, 56),
                        caption: imgPrompt.trim(),
                        studio: 'image',
                        category: 'Visual Art',
                        mediaUrl: imgResult.imageDataUrl,
                      })
                    }
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Publish to Feed</span>
                  </Button>
                </div>
              </div>
            )}

            {!imgLoading && imgResult && !imgResult.available && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-400/25 p-4 space-y-2 text-xs text-rose-100">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{imgResult.missingConfiguration}</p>
                </div>
              </div>
            )}

            {!imgLoading && !imgResult && (
              <div className="aspect-[16/10] rounded-xl bg-[#090C18] border border-dashed border-white/[0.1] flex flex-col items-center justify-center text-center p-6 space-y-2">
                <ImageIcon className="w-6 h-6 text-[#6D7899]" />
                <p className="text-xs text-[#9AA5C4]">
                  No image rendered yet. Real outputs appear here when an image provider is active.
                </p>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* ================= STORY STUDIO (FULL LIVE GEMINI ENGINE) ================= */}
      {activeStudio === 'story' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 items-start">
          <div className="xl:col-span-5 space-y-5">
            <form
              onSubmit={handleGenerateStory}
              className="rounded-2xl zynora-surface p-6 space-y-4"
            >
              <div>
                <p className="text-xs font-medium text-[#22D3EE]">
                  Story Studio · Live Gemini Engine
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-white">
                  Generate complete multi-chapter stories
                </h2>
              </div>

              <Textarea
                label="Story premise"
                rows={3}
                placeholder="An explorer and her 3D companion discover an acoustic map hidden beneath a floating sapphire sea..."
                value={storyPrompt}
                onChange={(e) => setStoryPrompt(e.target.value)}
              />

              <Input
                label="Characters (optional)"
                placeholder="Elena, Aether, Captain Kael"
                value={storyCharacters}
                onChange={(e) => setStoryCharacters(e.target.value)}
              />

              <div className="space-y-2">
                <span className="block text-sm font-medium text-[#D8DFF2]">Genre</span>
                <div className="flex flex-wrap gap-1.5">
                  {STORY_GENRES.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setStoryGenre(g)}
                      className={`px-3 py-1.5 rounded-lg text-xs border cursor-pointer ${
                        storyGenre === g
                          ? 'bg-[#7C5CFF]/20 border-[#7C5CFF] text-white'
                          : 'bg-[#090C18] border-white/[0.09] text-[#9BA6C5] hover:text-white'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-[#D8DFF2]">Length</span>
                <div className="grid grid-cols-3 gap-2">
                  {(['short', 'medium', 'long'] as const).map((len) => (
                    <button
                      key={len}
                      type="button"
                      onClick={() => setStoryLength(len)}
                      className={`px-3 py-2 rounded-xl text-xs capitalize border cursor-pointer ${
                        storyLength === len
                          ? 'bg-white/[0.1] border-[#22D3EE] text-[#22D3EE]'
                          : 'bg-[#090C18] border-white/[0.09] text-[#9BA6C5] hover:text-white'
                      }`}
                    >
                      {len}
                    </button>
                  ))}
                </div>
              </div>

              {storyError && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-400/25 p-3 text-xs text-rose-200">
                  {storyError}
                </div>
              )}

              <Button type="submit" fullWidth disabled={!storyPrompt.trim() || storyLoading}>
                {storyLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>{storyLoading ? 'Writing Full Story...' : 'Generate Complete Story'}</span>
              </Button>
            </form>

            {/* Saved Stories Shelf */}
            <div className="rounded-2xl zynora-surface p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-white">Saved Stories</h3>
                <span className="text-xs text-[#7E89A9] tabular-nums">{savedStories.length}</span>
              </div>
              {savedStories.length === 0 ? (
                <p className="text-xs text-[#8D98B7]">
                  Stories generated here or via Aether appear automatically in your library.
                </p>
              ) : (
                <div className="space-y-2">
                  {savedStories.map((st) => (
                    <div
                      key={st.id}
                      className={`rounded-xl p-3 border flex items-center justify-between gap-2 transition-colors ${
                        activeStory?.id === st.id
                          ? 'bg-[#7C5CFF]/15 border-[#7C5CFF]/50'
                          : 'bg-white/[0.02] border-white/[0.07]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveStoryId(st.id)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <p className="text-sm font-medium text-white truncate">{st.title}</p>
                        <p className="text-[11px] text-[#8D98B7]">
                          {st.genre} · {st.chapters.length} chapters
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${st.title}`}
                        onClick={() =>
                          setConfirmModal({
                            title: 'Delete Story',
                            description: `Permanently delete "${st.title}" from your local library?`,
                            confirmLabel: 'Delete',
                            onConfirm: () => {
                              deleteSavedStory(st.id);
                              setConfirmModal(null);
                            },
                          })
                        }
                        className="p-1.5 rounded-lg text-[#7E89A9] hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Story Reader & Editor */}
          <section className="xl:col-span-7 rounded-2xl zynora-surface p-6 sm:p-7 space-y-6">
            {!activeStory ? (
              <div className="py-20 text-center space-y-2">
                <BookOpen className="w-8 h-8 text-[#7C5CFF] mx-auto" />
                <h3 className="font-display text-lg font-semibold text-white">
                  Your manuscript appears here
                </h3>
                <p className="text-xs text-[#9AA5C4] max-w-md mx-auto">
                  Enter a premise on the left—or ask Aether “Write a complete adventure story”—to
                  generate full multi-chapter prose you can edit, continue, export, or publish.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.07] pb-4">
                  <div className="space-y-1">
                    <p className="text-xs text-[#22D3EE]">
                      {activeStory.genre} · {activeStory.chapters.length} chapters
                    </p>
                    <h3 className="font-display text-2xl font-semibold text-white">
                      {activeStory.title}
                    </h3>
                    {activeStory.synopsis && (
                      <p className="text-xs text-[#A5B0CC] leading-relaxed">
                        {activeStory.synopsis}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const md = [
                          `# ${activeStory.title}`,
                          `_${activeStory.genre}_`,
                          '',
                          activeStory.synopsis,
                          '',
                          ...activeStory.chapters.flatMap((c) => [`## ${c.heading}`, '', c.content, '']),
                        ].join('\n');
                        downloadTextFile(
                          `${activeStory.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`,
                          md,
                          'text/markdown;charset=utf-8'
                        );
                        showToast('Exported story as Markdown (.md).');
                      }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export .md</span>
                    </Button>
                    <Button
                      size="sm"
                      onClick={() =>
                        requestPublish({
                          title: activeStory.title,
                          caption:
                            activeStory.synopsis ||
                            activeStory.chapters[0]?.content.slice(0, 220) ||
                            activeStory.prompt,
                          studio: 'story',
                          category: 'Story Craft',
                        })
                      }
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Publish</span>
                    </Button>
                  </div>
                </div>

                {/* Chapters with inline editing + AI Rewrite */}
                <div className="space-y-5">
                  {activeStory.chapters.map((chapter, idx) => (
                    <div
                      key={`${activeStory.id}-ch-${idx}`}
                      className="rounded-xl bg-[#090C18] border border-white/[0.08] p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-base font-semibold text-white">
                          {chapter.heading}
                        </h4>
                        <button
                          type="button"
                          disabled={rewritingIdx !== null}
                          onClick={() => void handleRewriteChapter(idx)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.05] text-xs text-[#22D3EE] hover:bg-white/[0.1] disabled:opacity-45 cursor-pointer"
                        >
                          {rewritingIdx === idx ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <RefreshCw className="w-3 h-3" />
                          )}
                          <span>Polish with Gemini</span>
                        </button>
                      </div>
                      <textarea
                        rows={6}
                        value={chapter.content}
                        onChange={(e) => {
                          const next = activeStory.chapters.map((c, i) =>
                            i === idx ? { ...c, content: e.target.value } : c
                          );
                          updateSavedStory(activeStory.id, { chapters: next });
                        }}
                        className="w-full rounded-lg bg-transparent text-sm leading-relaxed text-[#D5DCF0] focus:outline-none resize-y"
                      />
                    </div>
                  ))}
                </div>

                {/* Continue Story Bar */}
                <div className="pt-2 border-t border-white/[0.07] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <input
                    type="text"
                    value={continueDirection}
                    onChange={(e) => setContinueDirection(e.target.value)}
                    placeholder="Optional direction for next chapter (e.g., introduce a twist)..."
                    className="flex-1 min-h-[42px] rounded-xl bg-[#090C18] border border-white/[0.1] px-3.5 text-sm text-white placeholder:text-[#667191] focus:border-[#22D3EE] focus:outline-none"
                  />
                  <Button
                    variant="secondary"
                    disabled={storyContinuing}
                    onClick={() => void handleContinueStory()}
                  >
                    {storyContinuing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    <span>Continue Chapter</span>
                  </Button>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* ================= VIDEO STUDIO ================= */}
      {activeStudio === 'video' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 items-start">
          <form
            onSubmit={handleGenerateVideo}
            className="xl:col-span-7 rounded-2xl zynora-surface p-6 space-y-5"
          >
            <div>
              <p className="text-xs font-medium text-[#22D3EE]">Video Studio</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-white">
                Direct motion sequences & provider-backed video renders
              </h2>
            </div>

            <Textarea
              label="Scene & camera prompt"
              rows={4}
              placeholder="Camera glides inches above reflective obsidian water toward a luminous floating observatory..."
              value={vidPrompt}
              onChange={(e) => setVidPrompt(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <span className="block text-sm font-medium text-[#D8DFF2]">Aspect Ratio</span>
                <div className="flex gap-2">
                  {(['16:9', '9:16', '1:1'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setVidRatio(r)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                        vidRatio === r
                          ? 'bg-white/[0.1] border-[#22D3EE] text-[#22D3EE]'
                          : 'bg-[#090C18] border-white/[0.09] text-[#9BA6C5]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-[#D8DFF2]">
                  Duration: {vidDuration}s
                </span>
                <input
                  type="range"
                  min={5}
                  max={30}
                  step={5}
                  value={vidDuration}
                  onChange={(e) => setVidDuration(Number(e.target.value))}
                  className="w-full accent-[#7C5CFF]"
                />
              </div>
            </div>

            {/* Optional reference image upload */}
            <div className="space-y-2">
              <span className="block text-sm font-medium text-[#D8DFF2]">
                Reference keyframe (optional, image-to-video)
              </span>
              <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-white/[0.15] bg-[#090C18] px-4 py-4 text-xs text-[#9AA5C4] hover:border-[#22D3EE]/50 cursor-pointer">
                <Upload className="w-4 h-4 text-[#22D3EE]" />
                <span>{vidRefPreview ? 'Change reference image' : 'Upload PNG/JPG reference (max 4MB)'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleVideoRefUpload}
                  className="hidden"
                />
              </label>
              {vidRefPreview && (
                <img
                  src={vidRefPreview}
                  alt="Reference keyframe"
                  className="h-32 rounded-lg border border-white/[0.1] object-cover"
                />
              )}
            </div>

            <div className="flex justify-end gap-2.5">
              <Button type="submit" disabled={!vidPrompt.trim() || vidLoading}>
                {vidLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Film className="w-4 h-4" />
                )}
                <span>Plan Shots & Dispatch Video</span>
              </Button>
            </div>
          </form>

          <aside className="xl:col-span-5 rounded-2xl zynora-surface p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-white">
              Shot Plan & Video Render Status
            </h3>

            {vidResult?.shotPlan && (
              <div className="rounded-xl bg-[#090C18] border border-white/[0.08] p-4 space-y-2">
                <p className="text-xs font-medium text-[#22D3EE]">
                  Live Gemini 3-Shot Camera Plan
                </p>
                <p className="text-xs leading-relaxed text-[#D8DFF2] whitespace-pre-wrap">
                  {vidResult.shotPlan}
                </p>
              </div>
            )}

            {vidResult?.available && vidResult.videoUrl ? (
              <video
                src={vidResult.videoUrl}
                controls
                className="w-full rounded-xl border border-white/[0.1]"
              />
            ) : vidResult?.missingConfiguration ? (
              <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 p-4 text-xs text-amber-100 leading-relaxed">
                {vidResult.missingConfiguration}
              </div>
            ) : (
              <p className="text-xs text-[#8D98B7] leading-relaxed">
                Submit a scene prompt to generate a real Gemini shot plan and check whether an
                external video rendering provider is configured on the server.
              </p>
            )}
          </aside>
        </div>
      )}

      {/* ================= SHORTS STUDIO ================= */}
      {activeStudio === 'shorts' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 items-start">
          <div className="xl:col-span-7 rounded-2xl zynora-surface p-6 space-y-5">
            <div>
              <p className="text-xs font-medium text-[#22D3EE]">Shorts Studio</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-white">
                Shape vertical 9:16 showcase reels
              </h2>
            </div>

            <Input
              label="Short title"
              placeholder="Sapphire Prism Awakening"
              value={shortTitle}
              onChange={(e) => setShortTitle(e.target.value)}
            />

            <Textarea
              label="Visual hook & description"
              rows={4}
              placeholder="A faceted sapphire crystal rises above midnight basalt columns as twin violet and cyan beams refract upward..."
              value={shortDesc}
              onChange={(e) => setShortDesc(e.target.value)}
            />

            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Category"
                value={shortCategory}
                onChange={(e) => setShortCategory(e.target.value)}
              />
              <Input
                label="Duration"
                value={shortDuration}
                onChange={(e) => setShortDuration(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <Button
                variant="secondary"
                disabled={!shortDesc.trim() || shortEnhancing}
                onClick={() => void handleEnhanceShort()}
              >
                {shortEnhancing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Wand2 className="w-4 h-4" />
                )}
                <span>Refine with Gemini</span>
              </Button>
              <div className="flex items-center gap-2.5">
                <Button
                  variant="secondary"
                  disabled={!shortTitle.trim() || !shortDesc.trim()}
                  onClick={() =>
                    saveStudioDraft({
                      studio: 'shorts',
                      title: shortTitle.trim(),
                      prompt: shortDesc.trim(),
                      style: `${shortCategory} · ${shortDuration}`,
                      coCreatedWithPet: true,
                    })
                  }
                >
                  <Save className="w-4 h-4" />
                  <span>Save Draft</span>
                </Button>
                <Button
                  disabled={!shortTitle.trim() || !shortDesc.trim()}
                  onClick={() =>
                    setConfirmModal({
                      title: 'Publish Short Reel',
                      description: `Publish "${shortTitle.trim()}" to the Zynora Shorts vertical stream?`,
                      confirmLabel: 'Publish Short',
                      onConfirm: () => {
                        publishShortItem({
                          title: shortTitle.trim(),
                          description: shortDesc.trim(),
                          duration: shortDuration || '0:20',
                          category: shortCategory || 'Showcase',
                        });
                        setShortTitle('');
                        setShortDesc('');
                        setConfirmModal(null);
                        navigate('/shorts');
                      },
                    })
                  }
                >
                  <Send className="w-4 h-4" />
                  <span>Publish to Shorts</span>
                </Button>
              </div>
            </div>
          </div>

          <aside className="xl:col-span-5 rounded-2xl zynora-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">Saved Drafts</h3>
              <span className="text-xs text-[#7E89A9] tabular-nums">{drafts.length}</span>
            </div>
            {drafts.length === 0 ? (
              <p className="text-xs text-[#8D98B7]">No drafts saved yet.</p>
            ) : (
              <div className="space-y-3">
                {drafts.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-[#22D3EE] capitalize">{d.studio} Studio</p>
                        <h4 className="text-sm font-medium text-white">{d.title}</h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteStudioDraft(d.id)}
                        className="p-1 text-[#7E89A9] hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-[#9AA5C4] line-clamp-2">{d.prompt}</p>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* ================= GAME STUDIO (8-GENRE MULTI-ARCHITECTURE AI ENGINE) ================= */}
      {activeStudio === 'game' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 items-start">
          {/* Left Builder & Saved Projects Column */}
          <div className="xl:col-span-5 space-y-5">
            <form
              onSubmit={handleDesignGameWithAI}
              className="rounded-2xl zynora-surface p-6 space-y-5"
            >
              <div>
                <p className="text-xs font-medium text-[#22D3EE]">
                  Game Studio · 8 Independent Playable Engines
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-white">
                  Build genuinely distinct games with AI
                </h2>
                <p className="mt-1 text-xs text-[#9AA5C4] leading-relaxed">
                  Choose <span className="text-white font-medium">Auto-Detect</span> or any of 8 dedicated
                  genre engines—each runs its own camera, physics, UI, and win conditions.
                </p>
              </div>

              {/* Genre Architecture Picker */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#D8DFF2]">Game Genre Architecture</span>
                  <button
                    type="button"
                    onClick={() => setGameGenreMode('auto')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                      gameGenreMode === 'auto'
                        ? 'bg-[#22D3EE]/18 border-[#22D3EE] text-[#67E8F9]'
                        : 'bg-[#090C18] border-white/[0.1] text-[#9BA6C5] hover:text-white'
                    }`}
                  >
                    Auto-Detect from Prompt
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {GAME_GENRE_CATALOG.map((g) => {
                    const active = gameGenreMode === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => handleSwitchStudioTemplate(g.id)}
                        className={`rounded-xl px-2.5 py-2 text-left border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#7C5CFF]/22 border-[#7C5CFF] text-white'
                            : 'bg-[#090C18] border-white/[0.08] text-[#9BA6C5] hover:text-white hover:border-white/[0.18]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold truncate">{g.shortName}</span>
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: g.accentHex }}
                          />
                        </div>
                        <p className="mt-0.5 text-[10px] text-[#7E89A9] truncate">{g.camera}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Prompt Input + Diverse Quick Ideas */}
              <div className="space-y-2">
                <Textarea
                  label="Game concept prompt"
                  rows={3}
                  placeholder="Describe any game—e.g. a neon hovercar racer, ancient ruins relic quest, detective mystery story, eco-city builder, or sky island platformer..."
                  value={gameIdea}
                  onChange={(e) => setGameIdea(e.target.value)}
                />
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_GAME_PROMPTS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setGameIdea(item.prompt);
                        setGameGenreMode(item.genre);
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] bg-white/[0.04] border border-white/[0.08] text-[#B8C2DF] hover:text-white hover:border-[#22D3EE]/50 transition-colors cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Style, Character, Environment & Difficulty */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Protagonist / Vehicle (optional)"
                  placeholder="e.g. Captain Nova, Detective Lyra"
                  value={gameCharacterName}
                  onChange={(e) => setGameCharacterName(e.target.value)}
                />
                <Input
                  label="Environment / World (optional)"
                  placeholder="e.g. Neo-Kyoto Skyline, Sunken Temple"
                  value={gameEnvironment}
                  onChange={(e) => setGameEnvironment(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#D8DFF2]">Visual Style</span>
                  <select
                    value={gameVisualStyle}
                    onChange={(e) => setGameVisualStyle(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl bg-[#090C18] border border-white/[0.1] px-3 text-xs text-white focus:border-[#22D3EE] focus:outline-none"
                  >
                    {GAME_VISUAL_STYLES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#D8DFF2]">Difficulty</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['Relaxed', 'Balanced', 'Challenging'] as GameDifficultyId[]).map((diff) => (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => setGameDifficulty(diff)}
                        className={`min-h-[40px] rounded-xl text-[11px] font-medium border cursor-pointer ${
                          gameDifficulty === diff
                            ? 'bg-white/[0.1] border-[#22D3EE] text-[#22D3EE]'
                            : 'bg-[#090C18] border-white/[0.09] text-[#9BA6C5] hover:text-white'
                        }`}
                      >
                        {diff}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {gameError && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-400/25 p-3 text-xs text-rose-200">
                  {gameError}
                </div>
              )}

              <div className="flex items-center gap-2.5">
                <Button type="submit" fullWidth disabled={!gameIdea.trim() || gameLoading}>
                  {gameLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>
                    {gameLoading ? 'Generating Playable Game...' : 'Generate Playable Game'}
                  </span>
                </Button>
                {gameIdea.trim() && (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={gameLoading}
                    onClick={() => void runGenerateGame()}
                    aria-label="Regenerate game"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </form>

            {/* Editable Project Settings */}
            <div className="rounded-2xl zynora-surface p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-white">
                  Edit Active Project
                </h3>
                <span className="text-[11px] font-mono text-[#22D3EE] uppercase">
                  {gameSpec.genreId || gameSpec.genre}
                </span>
              </div>

              <Input
                label="Game Title"
                value={gameSpec.title}
                onChange={(e) => setGameSpec((p) => ({ ...p, title: e.target.value }))}
              />

              <Input
                label="Tagline"
                value={gameSpec.tagline}
                onChange={(e) => setGameSpec((p) => ({ ...p, tagline: e.target.value }))}
              />

              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-[#9AA5C4]">Primary Accent</span>
                  <div className="flex items-center gap-2 rounded-xl bg-[#090C18] border border-white/[0.1] px-2.5 py-1.5">
                    <input
                      type="color"
                      value={gameSpec.palette?.primary || gameSpec.accentColor || '#22D3EE'}
                      onChange={(e) => {
                        const val = e.target.value;
                        setGameSpec((p) => ({
                          ...p,
                          accentColor: val,
                          palette: {
                            bgTop: p.palette?.bgTop || '#090f24',
                            bgBottom: p.palette?.bgBottom || '#121833',
                            primary: val,
                            accent: p.palette?.accent || p.secondaryColor || '#8B5CF6',
                            hazard: p.palette?.hazard || '#FB7185',
                          },
                        }));
                      }}
                      className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                    />
                    <span className="font-mono text-[11px] text-[#D8DFF2]">
                      {gameSpec.palette?.primary || gameSpec.accentColor}
                    </span>
                  </div>
                </label>

                <label className="space-y-1">
                  <span className="text-[#9AA5C4]">Secondary Glow</span>
                  <div className="flex items-center gap-2 rounded-xl bg-[#090C18] border border-white/[0.1] px-2.5 py-1.5">
                    <input
                      type="color"
                      value={gameSpec.palette?.accent || gameSpec.secondaryColor || '#8B5CF6'}
                      onChange={(e) => {
                        const val = e.target.value;
                        setGameSpec((p) => ({
                          ...p,
                          secondaryColor: val,
                          palette: {
                            bgTop: p.palette?.bgTop || '#090f24',
                            bgBottom: p.palette?.bgBottom || '#121833',
                            primary: p.palette?.primary || p.accentColor || '#22D3EE',
                            accent: val,
                            hazard: p.palette?.hazard || '#FB7185',
                          },
                        }));
                      }}
                      className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                    />
                    <span className="font-mono text-[11px] text-[#D8DFF2]">
                      {gameSpec.palette?.accent || gameSpec.secondaryColor}
                    </span>
                  </div>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  size="sm"
                  onClick={() => {
                    const exists = savedGames.some((g) => g.id === gameSpec.id);
                    if (exists) {
                      updateSavedGame(gameSpec.id, gameSpec);
                      showToast(`Updated "${gameSpec.title}" in My Games.`);
                    } else {
                      const saved: SavedPlayableGame = {
                        ...gameSpec,
                        id: `game-${Date.now()}`,
                      };
                      setGameSpec(saved);
                      addSavedGame(saved);
                      showToast(`Saved "${saved.title}" to Play & Library.`);
                    }
                  }}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savedGames.some((g) => g.id === gameSpec.id) ? 'Save Changes' : 'Save Project'}</span>
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    downloadTextFile(
                      `${gameSpec.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`,
                      JSON.stringify(gameSpec, null, 2),
                      'application/json'
                    );
                    showToast('Exported game config (.json).');
                  }}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export JSON</span>
                </Button>
                <Button size="sm" variant="secondary" onClick={() => navigate('/play')}>
                  <Play className="w-3.5 h-3.5" />
                  <span>Play Library</span>
                </Button>
              </div>
            </div>

            {/* Saved Game Projects Shelf */}
            <div className="rounded-2xl zynora-surface p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-white">
                  Saved Game Projects
                </h3>
                <span className="text-xs text-[#7E89A9] tabular-nums">{savedGames.length}</span>
              </div>
              {savedGames.length === 0 ? (
                <p className="text-xs text-[#8D98B7]">
                  Generated and saved games appear here for instant editing and replay.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {savedGames.map((sg) => (
                    <div
                      key={sg.id}
                      className={`rounded-xl p-3 border flex items-center justify-between gap-2 transition-colors ${
                        gameSpec.id === sg.id
                          ? 'bg-[#7C5CFF]/15 border-[#7C5CFF]/55'
                          : 'bg-white/[0.02] border-white/[0.07]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setGameSpec(sg)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <p className="text-sm font-medium text-white truncate">{sg.title}</p>
                        <p className="text-[11px] text-[#8D98B7] truncate">
                          {sg.genre} · {sg.difficulty || 'Balanced'}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${sg.title}`}
                        onClick={() =>
                          setConfirmModal({
                            title: 'Delete Game Project',
                            description: `Permanently delete "${sg.title}" from your saved games?`,
                            confirmLabel: 'Delete',
                            onConfirm: () => {
                              deleteSavedGame(sg.id);
                              setConfirmModal(null);
                            },
                          })
                        }
                        className="p-1.5 rounded-lg text-[#7E89A9] hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* LIVE MULTI-ARCHITECTURE PLAYABLE TESTBENCH */}
          <section className="xl:col-span-7 rounded-2xl zynora-surface p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[#22D3EE] font-medium">
                    Live Playable Engine · {gameSpec.genre}
                  </span>
                  {gameSpec.cameraView && (
                    <span className="text-[#7E89A9]">· {gameSpec.cameraView}</span>
                  )}
                </div>
                <h3 className="font-display text-2xl font-semibold text-white">
                  {gameSpec.title}
                </h3>
                <p className="text-xs text-[#A5B0CC]">{gameSpec.objective}</p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  requestPublish({
                    title: gameSpec.title,
                    caption: `${gameSpec.tagline} — Built on Zynora’s ${gameSpec.genre} engine.`,
                    studio: 'game',
                    category: 'Interactive Games',
                  })
                }
              >
                <Send className="w-3.5 h-3.5" />
                <span>Publish to Feed</span>
              </Button>
            </div>

            <PlayableGameCanvas
              key={`${gameSpec.id}-${gameSpec.genreId || gameSpec.genre}`}
              spec={gameSpec}
              onScoreUpdate={(score, won) => {
                if (won) showToast(`Cleared "${gameSpec.title}" with ${score} points!`);
              }}
            />
          </section>
        </div>
      )}

      {/* Explicit Confirmation Modal for Publishing / Destructive Actions */}
      <Modal
        open={Boolean(confirmModal)}
        onClose={() => setConfirmModal(null)}
        title={confirmModal?.title ?? ''}
        description={confirmModal?.description}
      >
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={() => setConfirmModal(null)}>
            Cancel
          </Button>
          <Button onClick={() => confirmModal?.onConfirm()}>
            {confirmModal?.confirmLabel || 'Confirm'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
