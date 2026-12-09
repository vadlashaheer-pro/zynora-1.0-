import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AdvancedGameSpec,
  GameDifficultyId,
  GameGenreId,
  StorySceneNode,
} from '../types/gameStudio.ts';

export const FAST_TEXT_MODEL = 'gemini-3.1-flash-lite';
export const FAST_THINKING_LEVEL = ThinkingLevel.MINIMAL;

export function getConfiguredApiKey(): string | null {
  const raw = process.env.GEMINI_API_KEY?.trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY') return null;
  return raw;
}

export function isGeminiConfigured(): boolean {
  return getConfiguredApiKey() !== null;
}

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | null = null;

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getConfiguredApiKey();
  if (!apiKey) return null;
  if (cachedClient && cachedKey === apiKey) {
    return cachedClient;
  }
  cachedKey = apiKey;
  cachedClient = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return cachedClient;
}

export interface GeneratedStoryResult {
  title: string;
  genre: string;
  synopsis: string;
  characters: string[];
  chapters: { heading: string; content: string }[];
  model: string;
}

export interface GeneratedGameSpec extends AdvancedGameSpec {
  id: string;
  genre: string;
  playerName: string;
  collectibleName: string;
  hazardName: string;
  accentColor: string;
  secondaryColor: string;
  speed: number;
  hazardRate: number;
  targetScore: number;
}

export interface ImageProviderResult {
  available: boolean;
  imageDataUrl?: string;
  provider?: string;
  revisedPrompt?: string;
  missingConfiguration?: string;
}

export interface VideoProviderResult {
  available: boolean;
  videoUrl?: string;
  provider?: string;
  shotPlan?: string;
  missingConfiguration?: string;
}

export function getStudioProviderStatus() {
  const geminiReady = isGeminiConfigured();
  const externalImageConfigured = Boolean(
    process.env.IMAGE_PROVIDER_URL?.trim() && process.env.IMAGE_PROVIDER_API_KEY?.trim()
  );
  const explicitPaidGeminiImage =
    geminiReady && process.env.GEMINI_IMAGE_ENABLED?.toLowerCase() === 'true';
  const externalVideoConfigured = Boolean(
    process.env.VIDEO_PROVIDER_URL?.trim() && process.env.VIDEO_PROVIDER_API_KEY?.trim()
  );

  return {
    textAndStory: {
      configured: geminiReady,
      model: FAST_TEXT_MODEL,
    },
    image: {
      configured: externalImageConfigured || explicitPaidGeminiImage,
      provider: externalImageConfigured
        ? 'external-http-provider'
        : explicitPaidGeminiImage
          ? 'gemini-3.1-flash-lite-image'
          : null,
      requirement:
        'Configure IMAGE_PROVIDER_URL and IMAGE_PROVIDER_API_KEY, or set GEMINI_IMAGE_ENABLED=true with a billing-enabled Gemini API key in Settings > Secrets.',
    },
    video: {
      configured: externalVideoConfigured,
      provider: externalVideoConfigured ? 'external-video-provider' : null,
      requirement:
        'Configure VIDEO_PROVIDER_URL and VIDEO_PROVIDER_API_KEY in server environment secrets.',
    },
    game: {
      configured: true,
      aiDesignerConfigured: geminiReady,
      engine: 'Zynora 8-Genre Multi-Architecture Game Engine',
    },
  };
}

export async function generateFullStory(params: {
  prompt: string;
  genre: string;
  length: 'short' | 'medium' | 'long';
  characters?: string;
  companionName?: string;
}): Promise<GeneratedStoryResult> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const chapterCount = params.length === 'short' ? 2 : params.length === 'long' ? 4 : 3;
  const wordsGuidance =
    params.length === 'short'
      ? 'around 140-180 words per chapter'
      : params.length === 'long'
        ? 'around 260-320 words per chapter'
        : 'around 190-240 words per chapter';

  const response = await ai.models.generateContent({
    model: FAST_TEXT_MODEL,
    contents: [
      `Write a complete, vivid ${params.genre} story based on this prompt: "${params.prompt}".`,
      params.characters ? `Include these characters: ${params.characters}.` : '',
      `Structure it into ${chapterCount} distinct chapters (${wordsGuidance}), with rich imagery, dialogue, and a satisfying resolution.`,
    ]
      .filter(Boolean)
      .join(' '),
    config: {
      systemInstruction: `You are an acclaimed fiction author collaborating with ${
        params.companionName || 'Aether'
      } inside Zynora Story Studio. Return strictly valid JSON matching the schema. Write real, complete narrative prose — never outlines or placeholders.`,
      thinkingConfig: { thinkingLevel: FAST_THINKING_LEVEL },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          synopsis: { type: Type.STRING },
          characters: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          chapters: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                heading: { type: Type.STRING },
                content: { type: Type.STRING },
              },
              required: ['heading', 'content'],
            },
          },
        },
        required: ['title', 'synopsis', 'characters', 'chapters'],
      },
    },
  });

  const raw = (response.text ?? '').trim();
  const parsed = JSON.parse(raw) as {
    title?: string;
    synopsis?: string;
    characters?: string[];
    chapters?: { heading: string; content: string }[];
  };

  if (!parsed.title || !Array.isArray(parsed.chapters) || parsed.chapters.length === 0) {
    throw new Error('Gemini returned an incomplete story structure.');
  }

  return {
    title: parsed.title,
    genre: params.genre,
    synopsis: parsed.synopsis || '',
    characters: Array.isArray(parsed.characters) ? parsed.characters : [],
    chapters: parsed.chapters,
    model: FAST_TEXT_MODEL,
  };
}

export async function continueStoryChapter(params: {
  title: string;
  genre: string;
  existingText: string;
  direction?: string;
}): Promise<{ heading: string; content: string; model: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const response = await ai.models.generateContent({
    model: FAST_TEXT_MODEL,
    contents: `Continue the ${params.genre} story "${params.title}" with the next chapter.\n\nStory so far (excerpt):\n${params.existingText.slice(-3000)}\n\n${
      params.direction ? `Direction for next chapter: ${params.direction}` : 'Develop the plot naturally and vividly.'
    }`,
    config: {
      systemInstruction:
        'Write one complete, engaging continuation chapter (180-250 words) in JSON with heading and content.',
      thinkingConfig: { thinkingLevel: FAST_THINKING_LEVEL },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          heading: { type: Type.STRING },
          content: { type: Type.STRING },
        },
        required: ['heading', 'content'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    heading?: string;
    content?: string;
  };
  if (!parsed.content) {
    throw new Error('Failed to generate continuation chapter.');
  }

  return {
    heading: parsed.heading || 'Next Chapter',
    content: parsed.content,
    model: FAST_TEXT_MODEL,
  };
}

export async function rewriteStorySection(params: {
  text: string;
  instruction: string;
}): Promise<{ rewritten: string; model: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const response = await ai.models.generateContent({
    model: FAST_TEXT_MODEL,
    contents: `Rewrite the following passage according to this direction: "${params.instruction}".\n\nPassage:\n${params.text.slice(0, 4000)}`,
    config: {
      systemInstruction:
        'Return only the revised prose without preamble or commentary.',
      thinkingConfig: { thinkingLevel: FAST_THINKING_LEVEL },
    },
  });

  const rewritten = response.text?.trim();
  if (!rewritten) {
    throw new Error('Gemini returned an empty rewrite.');
  }
  return { rewritten, model: FAST_TEXT_MODEL };
}

export async function enhanceCreativePrompt(params: {
  studio: 'image' | 'video' | 'shorts';
  prompt: string;
  style?: string;
}): Promise<{ enhancedPrompt: string; caption?: string; model: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const response = await ai.models.generateContent({
    model: FAST_TEXT_MODEL,
    contents: `Enhance this ${params.studio} creative prompt${
      params.style ? ` in the style "${params.style}"` : ''
    }: "${params.prompt}"`,
    config: {
      systemInstruction:
        'Return JSON with enhancedPrompt (concrete visual/cinematic prompt, 2-3 sentences) and caption (a short social caption under 140 chars).',
      thinkingConfig: { thinkingLevel: FAST_THINKING_LEVEL },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          enhancedPrompt: { type: Type.STRING },
          caption: { type: Type.STRING },
        },
        required: ['enhancedPrompt', 'caption'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    enhancedPrompt?: string;
    caption?: string;
  };
  return {
    enhancedPrompt: parsed.enhancedPrompt?.trim() || params.prompt,
    caption: parsed.caption?.trim() || '',
    model: FAST_TEXT_MODEL,
  };
}

const VALID_GENRE_IDS: readonly GameGenreId[] = [
  'racing',
  'platformer',
  'exploration',
  'puzzle',
  'simulation',
  'sports',
  'strategy',
  'story',
];

const GENRE_DISPLAY_LABEL: Record<GameGenreId, string> = {
  racing: 'Racing',
  platformer: 'Platformer',
  exploration: 'Exploration',
  puzzle: 'Puzzle',
  simulation: 'Simulation',
  sports: 'Sports',
  strategy: 'Strategy',
  story: 'Interactive Story',
};

const GENRE_CAMERA_DEFAULTS: Record<GameGenreId, { cameraView: string; controlsSummary: string }> = {
  racing: {
    cameraView: 'Top-Down Circuit Telemetry',
    controlsSummary: 'W/S or Up/Down accelerate, A/D steer, Space nitro boost',
  },
  platformer: {
    cameraView: '2D Side-Scrolling Camera',
    controlsSummary: 'A/D or Arrows move, W/Space jump & double-jump',
  },
  exploration: {
    cameraView: 'Overhead Fog-of-War Explorer',
    controlsSummary: 'WASD / Arrows explore, Space / E interact with relics & gates',
  },
  puzzle: {
    cameraView: 'Tactile Grid Board',
    controlsSummary: 'Click or tap tiles to rotate conduits and power every beacon',
  },
  simulation: {
    cameraView: 'Eco-City Blueprint Grid',
    controlsSummary: 'Select structures, click plots to build or upgrade your sanctuary',
  },
  sports: {
    cameraView: 'Dynamic Stadium Shot View',
    controlsSummary: 'Move pointer to aim arc, click to charge power & strike past keeper',
  },
  strategy: {
    cameraView: 'Tactical Lane Commander',
    controlsSummary: 'Select turret class, click pads to deploy defenses across waves',
  },
  story: {
    cameraView: 'Interactive Visual Narrative',
    controlsSummary: 'Read scenes, gather clues, and choose branching paths to unlock endings',
  },
};

function inferGenreFromInput(idea: string, requested?: string): GameGenreId {
  const req = (requested || '').trim().toLowerCase();
  if ((VALID_GENRE_IDS as readonly string[]).includes(req)) {
    return req as GameGenreId;
  }
  const text = `${req} ${idea}`.toLowerCase();
  if (/race|racing|car|drift|track|speed|circuit|nitro|canyon runner|rally|hovercar/.test(text)) {
    return 'racing';
  }
  if (/story|detective|mystery|novel|choice|dialogue|murder|clue|visual novel|noir|adventure tale/.test(text)) {
    return 'story';
  }
  if (/platform|jump|mario|rooftop|parkour|climb|side.?scroll|sky island/.test(text)) {
    return 'platformer';
  }
  if (/explor|open.?world|ruin|forest|island|treasure|relic|quest|dungeon|biome|shrine/.test(text)) {
    return 'exploration';
  }
  if (/puzzle|circuit|logic|maze|grid|pipe|conduit|riddle|match|beam|brain/.test(text)) {
    return 'puzzle';
  }
  if (/simulat|city|build|town|farm|eco|manage|tycoon|sanctuary|colony|pet care/.test(text)) {
    return 'simulation';
  }
  if (/sport|soccer|football|basket|goal|stadium|shootout|tennis|golf|hockey/.test(text)) {
    return 'sports';
  }
  if (/strateg|tower|defense|defend|wave|turret|tactic|orbital defense|base|commander/.test(text)) {
    return 'strategy';
  }
  return 'exploration';
}

function safeHex(val: unknown, fallback: string): string {
  return typeof val === 'string' && /^#[0-9A-Fa-f]{6}$/.test(val.trim()) ? val.trim() : fallback;
}

function buildFallbackStoryScenes(
  title: string,
  protagonist: string,
  setting: string,
  primary: string,
  accent: string
): StorySceneNode[] {
  return [
    {
      id: 'start',
      title: 'Arrival at the Threshold',
      location: setting,
      speaker: 'Narrator',
      narrative: `${protagonist} steps into ${setting} as a shimmering signal echoes across the skyline. Something vital to ${title} has gone missing, and two leads pull in opposite directions.`,
      backdropPalette: ['#0d1124', '#1a1f42', primary],
      choices: [
        {
          label: 'Inspect the glowing archives for a hidden cipher',
          nextSceneId: 'archives',
          grantsClue: 'Signal Cipher',
          moodDelta: 1,
        },
        {
          label: 'Question the watchkeeper near the central atrium',
          nextSceneId: 'atrium',
          grantsClue: 'Atrium Passkey',
          moodDelta: 1,
        },
      ],
    },
    {
      id: 'archives',
      title: 'The Quiet Archives',
      location: 'Glass Archive Wing',
      speaker: protagonist,
      narrative: `Dust motes drift over holographic tablets. Decoding the Signal Cipher reveals a secret frequency leading directly to the upper vault.`,
      backdropPalette: ['#10182b', '#1b2e4b', accent],
      choices: [
        {
          label: 'Use the Signal Cipher to unlock the Vault Console',
          nextSceneId: 'ending_master',
          requiresClue: 'Signal Cipher',
          moodDelta: 2,
        },
        {
          label: 'Head back to cross-check the atrium witness',
          nextSceneId: 'atrium',
          moodDelta: 0,
        },
      ],
    },
    {
      id: 'atrium',
      title: 'Voices in the Atrium',
      location: 'Central Atrium',
      speaker: 'Watchkeeper Lyra',
      narrative: `"Everyone rushed past the vault relay an hour ago," Lyra whispers, handing ${protagonist} an Atrium Passkey. "Only someone who knows the true code can restore balance."`,
      backdropPalette: ['#17112b', '#2b1b4a', primary],
      choices: [
        {
          label: 'Decrypt the relay using both clues',
          nextSceneId: 'ending_master',
          requiresClue: 'Signal Cipher',
          moodDelta: 2,
        },
        {
          label: 'Override the vault door directly with the Passkey',
          nextSceneId: 'ending_bold',
          moodDelta: 1,
        },
      ],
    },
    {
      id: 'ending_master',
      title: 'Truth Restored',
      location: 'Inner Vault Observatory',
      speaker: 'Narrator',
      narrative: `With precision and insight, ${protagonist} harmonizes the hidden frequency. The mystery of ${title} resolves in a cascade of light—earning the highest honor across ${setting}.`,
      backdropPalette: ['#0b1f29', '#133d4d', accent],
      isEnding: true,
      endingSuccess: true,
      choices: [],
    },
    {
      id: 'ending_bold',
      title: 'A Daring Detour',
      location: 'Vault Corridor',
      speaker: 'Narrator',
      narrative: `${protagonist} triggers the emergency lock and secures the chamber just in time. Part of the deeper cipher still lingers in the shadows—inviting another playthrough to uncover every secret.`,
      backdropPalette: ['#1f1324', '#381e3f', primary],
      isEnding: true,
      endingSuccess: true,
      choices: [],
    },
  ];
}

export async function generatePlayableGameSpec(params: {
  idea: string;
  genre?: GameGenreId | 'auto' | string;
  visualStyle?: string;
  characterName?: string;
  environment?: string;
  difficulty?: GameDifficultyId;
}): Promise<{ spec: GeneratedGameSpec; model: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const requestedGenre = (params.genre || 'auto').trim().toLowerCase();
  const isAuto = !requestedGenre || requestedGenre === 'auto';
  const lockedGenre = isAuto ? null : inferGenreFromInput(params.idea, requestedGenre);
  const difficulty: GameDifficultyId =
    params.difficulty === 'Relaxed' || params.difficulty === 'Challenging'
      ? params.difficulty
      : 'Balanced';

  const systemPrompt = [
    'You are the Chief Game Architect for Zynora Game Studio.',
    'Zynora has 8 genuinely independent playable game engines: racing, platformer, exploration, puzzle, simulation, sports, strategy, story.',
    lockedGenre
      ? `The user explicitly selected genreId="${lockedGenre}". You MUST set genreId to "${lockedGenre}".`
      : 'Select the single best genreId among [racing, platformer, exploration, puzzle, simulation, sports, strategy, story] that genuinely matches the user prompt.',
    'Return ONLY a valid JSON object (no markdown fences).',
    'Always populate top-level fields: genreId, title, tagline, objective, visualStyle, environment, characterName, collectibleName, hazardName, palette ({bgTop, bgBottom, primary, accent, hazard} with 6-digit hex colors).',
    'AND populate the matching genre-specific config object:',
    '- If racing: racingConfig { trackName, laps (2..4), maxSpeed (260..360), boostStrength (140..220), rivalCount (2..3), trackTheme ("neon-city"|"canyon-highway"|"orbital-ring") }',
    '- If platformer: platformerConfig { worldName, gravity (900..1200), jumpPower (470..560), targetStars (5..8), hazardSpeed (70..130), theme ("sky-islands"|"cyber-rooftops"|"crystal-caverns") }',
    '- If exploration: explorationConfig { realmName, relicTarget (4), shrineTitle, biome ("ancient-ruins"|"bioluminescent-forest"|"desert-citadel"), loreClues (array of 4 short atmospheric lore strings) }',
    '- If puzzle: puzzleConfig { puzzleTitle, gridSize (5), levels (2), theme ("energy-circuit"|"crystal-beams"|"cyber-matrix") }',
    '- If simulation: simulationConfig { sanctuaryName, targetProsperity (180..260), startingCrystals (110..150), biome ("eco-city"|"pet-haven"|"orbital-garden") }',
    '- If sports: sportsConfig { stadiumName, sportType ("hover-soccer"|"star-basketball"), shotsPerMatch (7), targetScore (4..5), windStrength (1..3) }',
    '- If strategy: strategyConfig { battlefieldName, totalWaves (5), startingEnergy (110..140), baseHealth (10), theme ("prism-citadel"|"neon-grid") }',
    '- If story: storyConfig { storySubtitle, protagonist, setting, scenes: array of 5-6 interactive StorySceneNode objects where scene[0].id="start", every choice.nextSceneId points to an existing scene id in scenes, at least 1 choice grants a clue (grantsClue), at least 1 choice uses requiresClue, and at least 2 scenes have isEnding=true with distinct outcomes! Each scene has { id, title, location, speaker, narrative (2-3 vivid sentences), backdropPalette: [hex1, hex2, hex3], isEnding?, endingSuccess?, choices: [{ label, nextSceneId, grantsClue?, requiresClue?, moodDelta? }] } }',
  ].join('\n');

  const userPrompt = [
    `Game Concept: "${params.idea}"`,
    params.visualStyle ? `Visual Style: ${params.visualStyle}` : '',
    params.characterName ? `Protagonist / Player Name: ${params.characterName}` : '',
    params.environment ? `Environment / World: ${params.environment}` : '',
    `Difficulty: ${difficulty}`,
  ]
    .filter(Boolean)
    .join('\n');

  const response = await ai.models.generateContent({
    model: FAST_TEXT_MODEL,
    contents: userPrompt,
    config: {
      systemInstruction: systemPrompt,
      thinkingConfig: { thinkingLevel: FAST_THINKING_LEVEL },
      responseMimeType: 'application/json',
    },
  });

  const rawText = (response.text ?? '{}')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    parsed = {};
  }

  const candidateGenre = String(parsed.genreId || '').toLowerCase() as GameGenreId;
  const genreId: GameGenreId =
    lockedGenre ??
    ((VALID_GENRE_IDS as readonly string[]).includes(candidateGenre)
      ? candidateGenre
      : inferGenreFromInput(params.idea));

  const rawPal =
    parsed.palette && typeof parsed.palette === 'object'
      ? (parsed.palette as Record<string, unknown>)
      : {};
  const palette = {
    bgTop: safeHex(rawPal.bgTop, '#090f24'),
    bgBottom: safeHex(rawPal.bgBottom, '#121833'),
    primary: safeHex(rawPal.primary ?? parsed.accentColor, '#22D3EE'),
    accent: safeHex(rawPal.accent ?? parsed.secondaryColor, '#8B5CF6'),
    hazard: safeHex(rawPal.hazard, '#FB7185'),
  };

  const title = String(parsed.title || `${GENRE_DISPLAY_LABEL[genreId]} Quest`).slice(0, 52);
  const tagline = String(parsed.tagline || params.idea).slice(0, 140);
  const objective = String(parsed.objective || 'Complete the core objective to claim victory.').slice(
    0,
    160
  );
  const characterName = String(
    params.characterName || parsed.characterName || parsed.playerName || 'Nova'
  ).slice(0, 36);
  const environment = String(
    params.environment || parsed.environment || 'Zynora Horizon'
  ).slice(0, 48);
  const visualStyle = String(
    params.visualStyle || parsed.visualStyle || 'Neon Cyberpunk'
  ).slice(0, 40);

  const diffMult = difficulty === 'Relaxed' ? 0.85 : difficulty === 'Challenging' ? 1.18 : 1.0;
  const camMeta = GENRE_CAMERA_DEFAULTS[genreId];
  const nowIso = new Date().toISOString();

  const spec: GeneratedGameSpec = {
    id: `game-${Date.now()}`,
    title,
    tagline,
    genreId,
    genre: GENRE_DISPLAY_LABEL[genreId],
    visualStyle,
    environment,
    characterName,
    difficulty,
    cameraView: camMeta.cameraView,
    controlsSummary: camMeta.controlsSummary,
    objective,
    palette,
    // Legacy compatibility fields
    playerName: characterName,
    collectibleName: String(parsed.collectibleName || 'Lumina Shard').slice(0, 32),
    hazardName: String(parsed.hazardName || 'Void Pulse').slice(0, 32),
    accentColor: palette.primary,
    secondaryColor: palette.accent,
    speed: Math.min(8, Math.max(3, Math.round(5 * diffMult))),
    hazardRate: difficulty === 'Relaxed' ? 2 : difficulty === 'Challenging' ? 4 : 3,
    targetScore: difficulty === 'Relaxed' ? 160 : difficulty === 'Challenging' ? 280 : 220,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Validate and attach the active genre-specific engine configuration
  if (genreId === 'racing') {
    const rc = (parsed.racingConfig || {}) as Record<string, unknown>;
    const validThemes = ['neon-city', 'canyon-highway', 'orbital-ring'] as const;
    const theme = validThemes.includes(rc.trackTheme as (typeof validThemes)[number])
      ? (rc.trackTheme as (typeof validThemes)[number])
      : 'neon-city';
    spec.racingConfig = {
      trackName: String(rc.trackName || `${environment} Circuit`).slice(0, 48),
      laps: Math.min(4, Math.max(2, Math.round(Number(rc.laps) || 3))),
      maxSpeed: Math.min(370, Math.max(250, Math.round((Number(rc.maxSpeed) || 310) * diffMult))),
      boostStrength: Math.min(220, Math.max(130, Math.round(Number(rc.boostStrength) || 175))),
      rivalCount: Math.min(3, Math.max(2, Math.round(Number(rc.rivalCount) || 3))),
      trackTheme: theme,
    };
  } else if (genreId === 'platformer') {
    const pc = (parsed.platformerConfig || {}) as Record<string, unknown>;
    const validThemes = ['sky-islands', 'cyber-rooftops', 'crystal-caverns'] as const;
    const theme = validThemes.includes(pc.theme as (typeof validThemes)[number])
      ? (pc.theme as (typeof validThemes)[number])
      : 'sky-islands';
    spec.platformerConfig = {
      worldName: String(pc.worldName || environment).slice(0, 48),
      gravity: Math.min(1250, Math.max(850, Math.round(Number(pc.gravity) || 1020))),
      jumpPower: Math.min(580, Math.max(460, Math.round(Number(pc.jumpPower) || 520))),
      targetStars: Math.min(8, Math.max(5, Math.round(Number(pc.targetStars) || 6))),
      hazardSpeed: Math.min(140, Math.max(60, Math.round((Number(pc.hazardSpeed) || 95) * diffMult))),
      theme,
    };
  } else if (genreId === 'exploration') {
    const ec = (parsed.explorationConfig || {}) as Record<string, unknown>;
    const validBiomes = ['ancient-ruins', 'bioluminescent-forest', 'desert-citadel'] as const;
    const biome = validBiomes.includes(ec.biome as (typeof validBiomes)[number])
      ? (ec.biome as (typeof validBiomes)[number])
      : 'ancient-ruins';
    const rawClues = Array.isArray(ec.loreClues)
      ? ec.loreClues
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .slice(0, 4)
          .map((s) => s.trim().slice(0, 120))
      : [];
    spec.explorationConfig = {
      realmName: String(ec.realmName || environment).slice(0, 48),
      relicTarget: 4,
      shrineTitle: String(ec.shrineTitle || 'Sanctum of Light').slice(0, 48),
      biome,
      loreClues:
        rawClues.length >= 2
          ? rawClues
          : [
              'An ancient inscription hums beneath the mossy stone.',
              'The compass needle vibrates toward the northern sanctuary gate.',
              'A crystalline seal remembers the footsteps of earlier travelers.',
              'The final resonance unlocks the heart of the shrine.',
            ],
    };
  } else if (genreId === 'puzzle') {
    const pz = (parsed.puzzleConfig || {}) as Record<string, unknown>;
    const validThemes = ['energy-circuit', 'crystal-beams', 'cyber-matrix'] as const;
    const theme = validThemes.includes(pz.theme as (typeof validThemes)[number])
      ? (pz.theme as (typeof validThemes)[number])
      : 'energy-circuit';
    spec.puzzleConfig = {
      puzzleTitle: String(pz.puzzleTitle || `${title} Grid`).slice(0, 48),
      gridSize: 5,
      levels: 2,
      theme,
    };
  } else if (genreId === 'simulation') {
    const sm = (parsed.simulationConfig || {}) as Record<string, unknown>;
    const validBiomes = ['eco-city', 'pet-haven', 'orbital-garden'] as const;
    const biome = validBiomes.includes(sm.biome as (typeof validBiomes)[number])
      ? (sm.biome as (typeof validBiomes)[number])
      : 'eco-city';
    spec.simulationConfig = {
      sanctuaryName: String(sm.sanctuaryName || environment).slice(0, 48),
      targetProsperity: Math.min(
        300,
        Math.max(150, Math.round((Number(sm.targetProsperity) || 200) * diffMult))
      ),
      startingCrystals: Math.min(180, Math.max(90, Math.round(Number(sm.startingCrystals) || 125))),
      biome,
    };
  } else if (genreId === 'sports') {
    const sp = (parsed.sportsConfig || {}) as Record<string, unknown>;
    spec.sportsConfig = {
      stadiumName: String(sp.stadiumName || `${environment} Arena`).slice(0, 48),
      sportType: sp.sportType === 'star-basketball' ? 'star-basketball' : 'hover-soccer',
      shotsPerMatch: 7,
      targetScore: Math.min(6, Math.max(3, Math.round(Number(sp.targetScore) || 4))),
      windStrength: Math.min(3, Math.max(1, Math.round((Number(sp.windStrength) || 2) * diffMult))),
    };
  } else if (genreId === 'strategy') {
    const st = (parsed.strategyConfig || {}) as Record<string, unknown>;
    spec.strategyConfig = {
      battlefieldName: String(st.battlefieldName || environment).slice(0, 48),
      totalWaves: Math.min(6, Math.max(4, Math.round(Number(st.totalWaves) || 5))),
      startingEnergy: Math.min(160, Math.max(95, Math.round(Number(st.startingEnergy) || 125))),
      baseHealth: difficulty === 'Relaxed' ? 14 : difficulty === 'Challenging' ? 8 : 10,
      theme: st.theme === 'neon-grid' ? 'neon-grid' : 'prism-citadel',
    };
  } else if (genreId === 'story') {
    const sc = (parsed.storyConfig || {}) as Record<string, unknown>;
    const rawScenes = Array.isArray(sc.scenes) ? sc.scenes : [];
    const validNodes: StorySceneNode[] = [];
    for (const item of rawScenes.slice(0, 8)) {
      if (!item || typeof item !== 'object') continue;
      const n = item as Record<string, unknown>;
      const id = String(n.id || '').trim().slice(0, 32);
      const narrative = String(n.narrative || '').trim().slice(0, 520);
      if (!id || !narrative) continue;
      const bp = Array.isArray(n.backdropPalette) ? n.backdropPalette : [];
      const choices = Array.isArray(n.choices)
        ? n.choices
            .slice(0, 4)
            .map((c) => {
              const cr = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
              return {
                label: String(cr.label || 'Continue').slice(0, 120),
                nextSceneId: String(cr.nextSceneId || '').slice(0, 32),
                grantsClue: typeof cr.grantsClue === 'string' && cr.grantsClue.trim()
                  ? cr.grantsClue.trim().slice(0, 40)
                  : undefined,
                requiresClue: typeof cr.requiresClue === 'string' && cr.requiresClue.trim()
                  ? cr.requiresClue.trim().slice(0, 40)
                  : undefined,
                moodDelta: Number.isFinite(Number(cr.moodDelta)) ? Number(cr.moodDelta) : undefined,
              };
            })
            .filter((c) => c.nextSceneId)
        : [];
      validNodes.push({
        id,
        title: String(n.title || 'Scene').slice(0, 60),
        location: String(n.location || environment).slice(0, 60),
        speaker: String(n.speaker || 'Narrator').slice(0, 40),
        narrative,
        backdropPalette: [
          safeHex(bp[0], palette.bgTop),
          safeHex(bp[1], palette.bgBottom),
          safeHex(bp[2], palette.primary),
        ],
        isEnding: Boolean(n.isEnding) || choices.length === 0,
        endingSuccess: n.endingSuccess !== false,
        choices,
      });
    }
    const idSet = new Set(validNodes.map((v) => v.id));
    for (const node of validNodes) {
      node.choices = node.choices.filter((c) => idSet.has(c.nextSceneId));
      if (node.choices.length === 0) node.isEnding = true;
    }
    const hasValidGraph =
      validNodes.length >= 3 &&
      validNodes.some((v) => v.id === 'start' && v.choices.length > 0) &&
      validNodes.some((v) => v.isEnding);

    spec.storyConfig = {
      storySubtitle: String(sc.storySubtitle || tagline).slice(0, 120),
      protagonist: String(sc.protagonist || characterName).slice(0, 40),
      setting: String(sc.setting || environment).slice(0, 60),
      scenes: hasValidGraph
        ? validNodes
        : buildFallbackStoryScenes(title, characterName, environment, palette.primary, palette.accent),
    };
  }

  return { spec, model: FAST_TEXT_MODEL };
}

export async function runImageProvider(params: {
  prompt: string;
  style: string;
  aspectRatio: '1:1' | '16:9' | '4:3' | '3:4' | '9:16';
  quality: 'standard' | 'high';
}): Promise<ImageProviderResult> {
  const fullPrompt = `${params.prompt.trim()}. Visual style: ${params.style}.`;

  // Option A: External HTTP image provider adapter (provider-independent)
  const extUrl = process.env.IMAGE_PROVIDER_URL?.trim();
  const extKey = process.env.IMAGE_PROVIDER_API_KEY?.trim();
  if (extUrl && extKey) {
    const parsedUrl = new URL(extUrl);
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      return {
        available: false,
        missingConfiguration: 'IMAGE_PROVIDER_URL must use https:// or http://.',
      };
    }

    const res = await fetch(extUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${extKey}`,
      },
      body: JSON.stringify({
        prompt: fullPrompt,
        aspectRatio: params.aspectRatio,
        quality: params.quality,
      }),
    });

    if (!res.ok) {
      return {
        available: false,
        missingConfiguration: `External image provider responded with HTTP ${res.status}.`,
      };
    }

    const data = (await res.json()) as { imageDataUrl?: string; imageUrl?: string };
    if (data.imageDataUrl) {
      return {
        available: true,
        imageDataUrl: data.imageDataUrl,
        provider: 'external-http-provider',
        revisedPrompt: fullPrompt,
      };
    }
    return {
      available: false,
      missingConfiguration: 'External image provider did not return an imageDataUrl.',
    };
  }

  // Option B: Paid Gemini image model ONLY when explicitly opted-in via GEMINI_IMAGE_ENABLED=true
  if (process.env.GEMINI_IMAGE_ENABLED?.toLowerCase() === 'true') {
    const ai = getGeminiClient();
    if (ai) {
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: { parts: [{ text: fullPrompt }] },
        config: {
          imageConfig: {
            aspectRatio: params.aspectRatio,
          },
        },
      });
      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? 'image/png';
          return {
            available: true,
            imageDataUrl: `data:${mime};base64,${part.inlineData.data}`,
            provider: 'gemini-3.1-flash-lite-image',
            revisedPrompt: fullPrompt,
          };
        }
      }
      return {
        available: false,
        missingConfiguration: 'The Gemini image model returned no image bytes.',
      };
    }
  }

  // Never simulate or return a fake image; clearly report required provider setup
  return {
    available: false,
    revisedPrompt: fullPrompt,
    missingConfiguration:
      'Live image pixel generation is not enabled on this server because Gemini image models require a billing-enabled API key (and paid billing is never enabled automatically). To activate live image rendering, configure IMAGE_PROVIDER_URL + IMAGE_PROVIDER_API_KEY or set GEMINI_IMAGE_ENABLED=true with a billing-enabled GEMINI_API_KEY in Settings > Secrets.',
  };
}

export async function runVideoProvider(params: {
  prompt: string;
  aspectRatio: '16:9' | '9:16' | '1:1';
  durationSeconds: number;
  hasReferenceImage: boolean;
}): Promise<VideoProviderResult> {
  // Generate a real Gemini cinematic shot plan regardless, while honestly reporting video render status
  let shotPlan = '';
  const ai = getGeminiClient();
  if (ai) {
    try {
      const planRes = await ai.models.generateContent({
        model: FAST_TEXT_MODEL,
        contents: `Create a crisp 3-shot camera direction plan for a ${params.durationSeconds}s ${params.aspectRatio} video based on: "${params.prompt}"${
          params.hasReferenceImage ? ' (animated from a reference image)' : ''
        }. Keep it concise (under 110 words).`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        },
      });
      shotPlan = planRes.text?.trim() || '';
    } catch {
      shotPlan = '';
    }
  }

  const extUrl = process.env.VIDEO_PROVIDER_URL?.trim();
  const extKey = process.env.VIDEO_PROVIDER_API_KEY?.trim();
  if (extUrl && extKey) {
    const parsedUrl = new URL(extUrl);
    if (parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:') {
      const res = await fetch(extUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${extKey}`,
        },
        body: JSON.stringify(params),
      });
      if (res.ok) {
        const data = (await res.json()) as { videoUrl?: string };
        if (data.videoUrl) {
          return {
            available: true,
            videoUrl: data.videoUrl,
            provider: 'external-video-provider',
            shotPlan,
          };
        }
      }
    }
  }

  return {
    available: false,
    shotPlan,
    missingConfiguration:
      'No external video rendering provider is configured on the server (VIDEO_PROVIDER_URL and VIDEO_PROVIDER_API_KEY are unset, and paid video billing is not enabled automatically). Gemini prepared a real shot plan above, but no video file was rendered.',
  };
}

// ============================================================================
// ZYNORA WORLD: GEMINI AI MYSTERY GENERATOR & CONTEXTUAL NPC DIALOGUE
// ============================================================================

const REGION_BOUNDS_MAP: Record<
  string,
  { name: string; cx: number; cz: number; setting: string }
> = {
  'modern-city': {
    name: 'Modern City',
    cx: 0,
    cz: -10,
    setting: 'Skyline Plaza, Aurora Café & Creator District',
  },
  'forest-region': {
    name: 'Forest Region',
    cx: -72,
    cz: -30,
    setting: 'Whispering Pinewood, Waterfall Basin & Ancient Ruins',
  },
  'village-region': {
    name: 'Village Region',
    cx: 72,
    cz: -26,
    setting: 'Hilltop Windmill, Harvest Market & Sunlit Cottages',
  },
  'fantasy-kingdom': {
    name: 'Fantasy Kingdom',
    cx: 0,
    cz: -86,
    setting: 'Starlight Citadel, Floating Isles & Luminous Mushroom Grove',
  },
  'island-paradise': {
    name: 'Island Paradise',
    cx: 0,
    cz: 68,
    setting: 'Lagoon Resort Pier, Palm Cove & Coastal Lighthouse',
  },
};

export async function generateWorldMystery(params: {
  regionId: string;
  theme?: string;
  difficulty?: 'Explorer' | 'Detective' | 'Master';
}) {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const regionKey =
    params.regionId in REGION_BOUNDS_MAP ? params.regionId : 'modern-city';
  const region = REGION_BOUNDS_MAP[regionKey];
  const difficulty =
    params.difficulty === 'Master' || params.difficulty === 'Explorer'
      ? params.difficulty
      : 'Detective';

  const response = await ai.models.generateContent({
    model: FAST_TEXT_MODEL,
    contents: [
      `Design a completely original, family-friendly, solvable interactive mystery quest set inside "${region.name}" (${region.setting}) in Zynora World.`,
      params.theme ? `Theme inspiration: "${params.theme}".` : '',
      `Difficulty: ${difficulty}.`,
      'Provide exactly 3 logical clues that players examine in the world and that directly lead to a single clear riddle answer among 4 multiple-choice options.',
      'Ensure the clues make the puzzle genuinely solvable by deduction—never arbitrary guessing.',
    ]
      .filter(Boolean)
      .join(' '),
    config: {
      systemInstruction:
        'You are the Lead Mystery Designer for Zynora World. Return strictly valid JSON matching the schema. Make sure correctAnswer matches one of the 4 puzzleOptions verbatim.',
      thinkingConfig: { thinkingLevel: FAST_THINKING_LEVEL },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          clues: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                locationHint: { type: Type.STRING },
                evidenceText: { type: Type.STRING },
              },
              required: ['title', 'locationHint', 'evidenceText'],
            },
          },
          puzzlePrompt: { type: Type.STRING },
          puzzleHint: { type: Type.STRING },
          puzzleOptions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          correctAnswer: { type: Type.STRING },
          resolutionStory: { type: Type.STRING },
          rewardTitle: { type: Type.STRING },
        },
        required: [
          'title',
          'summary',
          'clues',
          'puzzlePrompt',
          'puzzleHint',
          'puzzleOptions',
          'correctAnswer',
          'resolutionStory',
          'rewardTitle',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    title?: string;
    summary?: string;
    clues?: { title: string; locationHint: string; evidenceText: string }[];
    puzzlePrompt?: string;
    puzzleHint?: string;
    puzzleOptions?: string[];
    correctAnswer?: string;
    resolutionStory?: string;
    rewardTitle?: string;
  };

  const id = `mystery_ai_${Date.now()}`;
  const rawOptions = Array.isArray(parsed.puzzleOptions)
    ? parsed.puzzleOptions.map((o) => String(o).trim()).filter(Boolean).slice(0, 4)
    : [];
  const options =
    rawOptions.length >= 2
      ? rawOptions
      : ['North Observatory', 'Old Lantern Arch', 'Sunken Fountain', 'Hidden Bell Tower'];
  const rawAnswer = String(parsed.correctAnswer || '').trim();
  const correctAnswer = options.includes(rawAnswer) ? rawAnswer : options[0];

  const offsets: [number, number][] = [
    [-11, 7],
    [12, -5],
    [0, -13],
  ];
  const rawClues = Array.isArray(parsed.clues) ? parsed.clues.slice(0, 3) : [];
  const clues = [0, 1, 2].map((idx) => {
    const c = rawClues[idx];
    return {
      id: `${id}_clue_${idx + 1}`,
      title: String(c?.title || `Evidence Note #${idx + 1}`).slice(0, 64),
      locationHint: String(c?.locationHint || `Search around ${region.name}.`).slice(0, 140),
      regionId: regionKey,
      x: region.cx + offsets[idx][0],
      z: region.cz + offsets[idx][1],
      evidenceText: String(
        c?.evidenceText || `An inscription points clearly toward "${correctAnswer}".`
      ).slice(0, 260),
    };
  });

  return {
    mystery: {
      id,
      title: String(parsed.title || `Mystery of ${region.name}`).slice(0, 72),
      regionId: regionKey,
      difficulty,
      summary: String(
        parsed.summary || `Uncover three hidden clues across ${region.name} to solve this new case.`
      ).slice(0, 300),
      setting: region.setting,
      clues,
      puzzle: {
        type: 'riddle' as const,
        prompt: String(parsed.puzzlePrompt || 'Which answer fits all three clues?').slice(0, 260),
        hint: String(parsed.puzzleHint || 'Review the 3 clues collected in your journal.').slice(0, 180),
        options,
        correctAnswer,
      },
      resolutionStory: String(
        parsed.resolutionStory || `Case closed! You unlocked the secret of ${region.name}.`
      ).slice(0, 340),
      rewardXp: difficulty === 'Master' ? 240 : difficulty === 'Detective' ? 190 : 150,
      rewardTitle: String(parsed.rewardTitle || `${region.name} Sleuth`).slice(0, 40),
      isAiGenerated: true,
      createdAt: new Date().toISOString(),
    },
    model: FAST_TEXT_MODEL,
  };
}

export async function generateNpcReply(params: {
  npcName: string;
  npcRole: string;
  regionName: string;
  npcGreeting: string;
  mysteryTip?: string;
  playerMessage: string;
}): Promise<{ reply: string; model: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const response = await ai.models.generateContent({
    model: FAST_TEXT_MODEL,
    contents: params.playerMessage.slice(0, 400),
    config: {
      systemInstruction: [
        `You are ${params.npcName}, ${params.npcRole} in ${params.regionName} inside Zynora World.`,
        `Baseline personality & context: "${params.npcGreeting}"`,
        params.mysteryTip ? `Mystery tip you know (never spoil the exact puzzle answer directly, only give helpful clues): "${params.mysteryTip}"` : '',
        'Reply warmly in-character in 2-3 concise sentences. Stay grounded in Zynora World.',
      ]
        .filter(Boolean)
        .join(' '),
      thinkingConfig: { thinkingLevel: FAST_THINKING_LEVEL },
    },
  });

  return {
    reply: response.text?.trim() || params.npcGreeting,
    model: FAST_TEXT_MODEL,
  };
}

