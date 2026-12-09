import { ThinkingLevel, type Content, type FunctionCall, type Part } from '@google/genai';
import { PLATFORM_FEATURES } from '../data/platformRegistry.ts';
import {
  AETHER_TOOL_DECLARATIONS,
  executeAetherTool,
  type AgentClientAction,
  type ExecutedToolResult,
  type UserAuthorizedSnapshot,
} from './aetherTools.ts';
import {
  FAST_TEXT_MODEL,
  FAST_THINKING_LEVEL,
  getGeminiClient,
  isGeminiConfigured,
} from './studios.ts';

export const AETHER_MODEL = FAST_TEXT_MODEL;
export { isGeminiConfigured };

export interface PetChatHistoryItem {
  sender: 'user' | 'pet';
  text: string;
}

export interface PetChatContext {
  name: string;
  species?: string;
  personality: string;
  mood: string;
  bio: string;
  memories: string[];
  userName?: string;
  avatarName?: string;
}

export interface AgentLatencyMetrics {
  model: string;
  firstTokenMs: number;
  toolExecutionMs: number;
  totalMs: number;
  usedTools: boolean;
}

export interface ToolEventSummary {
  toolName: string;
  ok: boolean;
  summary: string;
}

export interface PetAgentSuccess {
  reply: string;
  model: string;
  toolEvents: ToolEventSummary[];
  clientActions: AgentClientAction[];
  metrics: AgentLatencyMetrics;
}

export class GeminiServiceError extends Error {
  status: number;
  code:
    | 'API_KEY_MISSING'
    | 'API_KEY_INVALID'
    | 'UPSTREAM_QUOTA_EXCEEDED'
    | 'MODEL_NOT_FOUND'
    | 'EMPTY_RESPONSE'
    | 'TIMEOUT'
    | 'UPSTREAM_ERROR';

  constructor(
    message: string,
    status: number,
    code: GeminiServiceError['code']
  ) {
    super(message);
    this.name = 'GeminiServiceError';
    this.status = status;
    this.code = code;
  }
}

const COMPACT_FEATURE_MAP = PLATFORM_FEATURES.map(
  (f) => `${f.name} (${f.route}): ${f.status}`
).join(' | ');

const PERSONALITY_VOICE_GUIDES: Record<string, string> = {
  Friendly: 'Tone: Warm, affectionate, encouraging, and welcoming. Celebrate the user genuinely.',
  Funny: 'Tone: Witty, playful, and quick with a light pun or clever comedic twist in every reply.',
  Curious: 'Tone: Inquisitive, observant, and fascinated—often ask a sharp, curious follow-up question.',
  Intelligent: 'Tone: Crisp, analytical, structured, and insightful with clear reasoning.',
  Playful: 'Tone: High-energy, upbeat, expressive, and eager for games, dances, and spontaneous fun.',
  Creative: 'Tone: Imaginative, vivid, poetic, and brimming with inventive visual or story twists.',
  Calm: 'Tone: Grounded, unhurried, serene, and soothing with gentle clarity.',
  Adventurous: 'Tone: Bold, quest-minded, spirited—frame ideas and exploration like an exciting expedition.',
};

function buildSystemInstruction(pet: PetChatContext): string {
  const voiceGuide =
    PERSONALITY_VOICE_GUIDES[pet.personality] ||
    `Tone: Reflect the "${pet.personality}" personality authentically.`;
  const memoryBlock =
    pet.memories.length > 0
      ? `User-approved private memories: ${pet.memories.slice(0, 6).join('; ')}`
      : 'No user-approved memories stored yet.';
  const speciesLabel = pet.species ? `${pet.species} AI companion` : '3D AI companion';

  return [
    `You are ${pet.name}, the user's independent ${speciesLabel} inside Zynora (personality: ${pet.personality}, mood: ${pet.mood}).`,
    pet.avatarName || pet.userName
      ? `The user's separate Personal Avatar is named ${pet.avatarName || pet.userName}. Never confuse yourself with the user's avatar.`
      : '',
    voiceGuide,
    memoryBlock,
    `Platform features: ${COMPACT_FEATURE_MAP}.`,
    'Rules:',
    '- Always call tools for navigation (navigate_to_page), 3D pet motion (control_pet_animation: walk/run/jump/wave/sit/sleep/follow/stop/celebrate/think/listen/idle), stories (generate_story), images (generate_image), video (generate_video), games (open_game_studio/start_game), profile (get_user_profile), saved items (get_saved_creations), notifications (get_notifications), explore search (search_explore), settings (open_settings).',
    '- Be 100% honest: never claim an image or video rendered if the tool reports no provider configured.',
    '- Match your selected personality clearly and keep replies crisp (1-3 sentences).',
  ]
    .filter(Boolean)
    .join('\n');
}

export function classifyGeminiError(error: unknown): GeminiServiceError {
  if (error instanceof GeminiServiceError) return error;

  const errObj = error as { status?: number; code?: number; message?: string; name?: string };
  const status = typeof errObj?.status === 'number' ? errObj.status : errObj?.code;
  const message = String(errObj?.message || 'Unexpected error communicating with Gemini.');
  const upper = message.toUpperCase();

  if (
    errObj?.name === 'AbortError' ||
    upper.includes('TIMEOUT') ||
    upper.includes('TIMED OUT') ||
    upper.includes('ABORTED')
  ) {
    return new GeminiServiceError(
      'Gemini request timed out. Please try again.',
      504,
      'TIMEOUT'
    );
  }

  if (
    status === 401 ||
    status === 403 ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('UNAUTHENTICATED')
  ) {
    return new GeminiServiceError(
      'The configured GEMINI_API_KEY was rejected by Google Gemini. Verify the key in Settings > Secrets.',
      403,
      'API_KEY_INVALID'
    );
  }

  if (status === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
    return new GeminiServiceError(
      'The Gemini API quota or rate limit was reached. Wait a moment and try again.',
      429,
      'UPSTREAM_QUOTA_EXCEEDED'
    );
  }

  if (status === 404 || upper.includes('NOT_FOUND')) {
    return new GeminiServiceError(
      `The configured Gemini model (${AETHER_MODEL}) was not found or is unavailable for this API key.`,
      404,
      'MODEL_NOT_FOUND'
    );
  }

  return new GeminiServiceError(
    'Unable to reach Gemini right now. Please try again in a moment.',
    502,
    'UPSTREAM_ERROR'
  );
}

function buildConversationContents(
  history: PetChatHistoryItem[],
  message: string
): Content[] {
  const recent = history.slice(-8).filter((entry) => entry.text.trim().length > 0);
  const contents: Content[] = recent.map((entry) => ({
    role: entry.sender === 'user' ? 'user' : 'model',
    parts: [{ text: entry.text.slice(0, 900) }],
  }));
  contents.push({
    role: 'user',
    parts: [{ text: message }],
  });
  return contents;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new GeminiServiceError('Gemini timed out.', 504, 'TIMEOUT'));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export interface StreamCallbacks {
  onToken?: (chunk: string) => void;
  onTool?: (tool: ExecutedToolResult) => void;
}

const DEFAULT_SNAPSHOT: UserAuthorizedSnapshot = {
  profile: {
    displayName: 'Explorer',
    username: 'explorer',
    bio: '',
    location: '',
    followers: 0,
    following: 0,
    publicProfile: true,
  },
  notifications: [],
  savedSummary: {
    bookmarkedPosts: [],
    stories: [],
    games: [],
    images: [],
    draftsCount: 0,
  },
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runSinglePassStream(
  contents: Content[],
  systemInstruction: string,
  includeTools: boolean,
  onText: (chunk: string) => void,
  timeoutMs = 20000
): Promise<{ modelParts: Part[]; collectedCalls: FunctionCall[]; text: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new GeminiServiceError(
      'GEMINI_API_KEY is not configured on the server.',
      503,
      'API_KEY_MISSING'
    );
  }

  const stream = await withTimeout(
    ai.models.generateContentStream({
      model: AETHER_MODEL,
      contents,
      config: {
        systemInstruction,
        thinkingConfig: {
          thinkingLevel: FAST_THINKING_LEVEL,
        },
        ...(includeTools
          ? { tools: [{ functionDeclarations: AETHER_TOOL_DECLARATIONS }] }
          : {}),
      },
    }),
    timeoutMs
  );

  const modelParts: Part[] = [];
  const collectedCalls: FunctionCall[] = [];
  let text = '';

  const readAll = (async () => {
    for await (const chunk of stream) {
      const candidateParts = chunk.candidates?.[0]?.content?.parts;
      if (candidateParts && candidateParts.length > 0) {
        for (const part of candidateParts) {
          modelParts.push(part);
          if (part.functionCall) {
            collectedCalls.push(part.functionCall);
          } else if (typeof part.text === 'string' && part.text.length > 0) {
            text += part.text;
            onText(part.text);
          }
        }
      } else if (chunk.functionCalls && chunk.functionCalls.length > 0) {
        for (const fc of chunk.functionCalls) {
          collectedCalls.push(fc);
          modelParts.push({ functionCall: fc });
        }
      } else if (chunk.text) {
        text += chunk.text;
        onText(chunk.text);
      }
    }
  })();

  await withTimeout(readAll, timeoutMs);
  return { modelParts, collectedCalls, text };
}

async function runWithTransientRetry(
  contents: Content[],
  systemInstruction: string,
  includeTools: boolean,
  onText: (chunk: string) => void,
  maxRetries = 2
): Promise<{ modelParts: Part[]; collectedCalls: FunctionCall[]; text: string }> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const timeoutMs = attempt === 0 ? 18000 : 24000;
      return await runSinglePassStream(contents, systemInstruction, includeTools, onText, timeoutMs);
    } catch (err) {
      lastError = err;
      const classified = classifyGeminiError(err);
      const retryable =
        classified.code === 'TIMEOUT' || classified.code === 'UPSTREAM_ERROR';
      if (!retryable || attempt === maxRetries) {
        throw classified;
      }
      await delay(300 * (attempt + 1));
    }
  }
  throw classifyGeminiError(lastError);
}

export async function streamAetherAgent(
  params: {
    message: string;
    history: PetChatHistoryItem[];
    pet: PetChatContext;
    snapshot?: UserAuthorizedSnapshot;
  },
  callbacks: StreamCallbacks = {}
): Promise<PetAgentSuccess> {
  const startedAt = Date.now();
  if (!isGeminiConfigured()) {
    throw new GeminiServiceError(
      'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in AI Studio under Settings > Secrets to enable live responses.',
      503,
      'API_KEY_MISSING'
    );
  }

  const systemInstruction = buildSystemInstruction(params.pet);
  const contents = buildConversationContents(params.history, params.message);
  const snapshot = params.snapshot ?? DEFAULT_SNAPSHOT;

  let firstTokenMs = 0;
  let toolExecutionMs = 0;
  let fullReply = '';
  const toolEvents: ToolEventSummary[] = [];
  const clientActions: AgentClientAction[] = [];

  const emitText = (chunk: string) => {
    if (!firstTokenMs) firstTokenMs = Date.now() - startedAt;
    fullReply += chunk;
    callbacks.onToken?.(chunk);
  };

  try {
    const firstPass = await runWithTransientRetry(
      contents,
      systemInstruction,
      true,
      emitText,
      2
    );

    if (firstPass.collectedCalls.length > 0) {
      const toolStart = Date.now();
      const toolResultsForSummary: Array<{
        tool: string;
        ok: boolean;
        result: Record<string, unknown>;
      }> = [];

      for (const call of firstPass.collectedCalls.slice(0, 4)) {
        const name = call.name || '';
        const args = (call.args && typeof call.args === 'object'
          ? call.args
          : {}) as Record<string, unknown>;

        const executed = await executeAetherTool(name, args, snapshot, params.pet.name);
        toolEvents.push({
          toolName: executed.toolName,
          ok: executed.ok,
          summary: executed.summary,
        });
        clientActions.push(...executed.clientActions);
        callbacks.onTool?.(executed);

        toolResultsForSummary.push({
          tool: executed.toolName,
          ok: executed.ok,
          result: executed.responseForModel,
        });
      }

      toolExecutionMs = Date.now() - toolStart;

      const followUpContents: Content[] = [
        {
          role: 'user',
          parts: [
            {
              text: [
                `User (${params.pet.avatarName || params.pet.userName || 'Explorer'}) said: "${params.message}"`,
                `Executed platform tool results (ground truth):`,
                JSON.stringify(toolResultsForSummary),
                'Reply concisely in 1-2 sentences matching your personality and using any relevant user-approved memories.',
              ].join('\n'),
            },
          ],
        },
      ];

      if (fullReply && !fullReply.endsWith('\n')) {
        emitText('\n');
      }

      const voiceGuide =
        PERSONALITY_VOICE_GUIDES[params.pet.personality] ||
        `Tone: Reflect the "${params.pet.personality}" personality authentically.`;
      const memoryLine =
        params.pet.memories.length > 0
          ? `User-approved private memories: ${params.pet.memories.slice(0, 6).join('; ')}.`
          : '';
      const compactFollowUpSystem = [
        `You are ${params.pet.name}, the user's independent ${params.pet.species ? `${params.pet.species} AI companion` : '3D AI companion'} (${params.pet.personality}).`,
        voiceGuide,
        memoryLine,
        'Confirm the tool result naturally, accurately, and honestly in 1-2 brief sentences. If ok=false or generated=false, never claim an image or video was rendered—explain clearly what setup is needed and mention any studio that was opened.',
      ]
        .filter(Boolean)
        .join(' ');
      try {
        await runWithTransientRetry(
          followUpContents,
          compactFollowUpSystem,
          false,
          emitText,
          1
        );
      } catch (err) {
        console.error('[Aether Pass2 Fallback Summary]', (err as Error)?.message);
      }
    }

    const trimmed = fullReply.trim();
    if (!trimmed) {
      if (toolEvents.length > 0) {
        const summaryLine = toolEvents.map((t) => t.summary).join('. ') + '.';
        emitText(summaryLine);
      } else {
        throw new GeminiServiceError(
          'Gemini returned an empty response. Try rephrasing your message.',
          502,
          'EMPTY_RESPONSE'
        );
      }
    }

    const totalMs = Date.now() - startedAt;
    if (!firstTokenMs) firstTokenMs = totalMs;

    return {
      reply: fullReply.trim(),
      model: AETHER_MODEL,
      toolEvents,
      clientActions,
      metrics: {
        model: AETHER_MODEL,
        firstTokenMs,
        toolExecutionMs,
        totalMs,
        usedTools: toolEvents.length > 0,
      },
    };
  } catch (error) {
    console.error('[Aether Agent Error]', (error as Error)?.message);
    throw classifyGeminiError(error);
  }
}

export async function runAetherAgent(params: {
  message: string;
  history: PetChatHistoryItem[];
  pet: PetChatContext;
  snapshot?: UserAuthorizedSnapshot;
}): Promise<PetAgentSuccess> {
  return streamAetherAgent(params);
}
