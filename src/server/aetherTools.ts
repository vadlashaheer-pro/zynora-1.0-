import { Type, type FunctionDeclaration } from '@google/genai';
import {
  PLATFORM_FEATURES,
  VALID_PET_ANIMATIONS,
  resolveDestinationRoute,
  type PetAnimationCommand,
} from '../data/platformRegistry.ts';
import {
  generateFullStory,
  generatePlayableGameSpec,
  runImageProvider,
  runVideoProvider,
} from './studios.ts';

export const AETHER_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'navigate_to_page',
    description: 'Open a Zynora page (home, explore, pet, create, image_studio, story_studio, video_studio, shorts, game_studio, play, market, profile, saved_creations, content_library, settings, notifications).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        destination: { type: Type.STRING, description: 'Target page id.' },
        tab: { type: Type.STRING, description: 'Optional tab.' },
        query: { type: Type.STRING, description: 'Optional search query.' },
      },
      required: ['destination'],
    },
  },
  {
    name: 'control_pet_animation',
    description: 'Trigger 3D Aether animation: idle, walk, run, jump, wave, think, listen, celebrate, sit, sleep, follow, stop.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        command: { type: Type.STRING, description: 'Animation command name.' },
      },
      required: ['command'],
    },
  },
  {
    name: 'get_platform_features',
    description: 'Check Zynora feature registry and integration statuses.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        filter: { type: Type.STRING, description: 'Optional filter.' },
      },
    },
  },
  {
    name: 'generate_image',
    description: 'Run Image Studio for a prompt via server provider (or report if unconfigured) and open Image Studio.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        prompt: { type: Type.STRING, description: 'Image prompt.' },
        style: { type: Type.STRING, description: 'Visual style.' },
        aspectRatio: { type: Type.STRING, description: '1:1, 16:9, 4:3, 3:4, or 9:16.' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'generate_story',
    description: 'Write a complete multi-chapter story via Gemini and open Story Studio.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        prompt: { type: Type.STRING, description: 'Story premise.' },
        genre: { type: Type.STRING, description: 'Genre.' },
        length: { type: Type.STRING, description: 'short, medium, or long.' },
        characters: { type: Type.STRING, description: 'Optional characters.' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'generate_video',
    description: 'Prepare video shot plan via Gemini and invoke external video provider if configured.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        prompt: { type: Type.STRING, description: 'Video scene prompt.' },
        aspectRatio: { type: Type.STRING, description: '16:9, 9:16, or 1:1.' },
        durationSeconds: { type: Type.NUMBER, description: 'Duration 5-30s.' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'open_game_studio',
    description: 'Open Game Studio and optionally build a playable game in any of 8 genres (auto, racing, platformer, exploration, puzzle, simulation, sports, strategy, story).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        concept: { type: Type.STRING, description: 'Optional game concept.' },
        genre: { type: Type.STRING, description: 'auto, racing, platformer, exploration, puzzle, simulation, sports, strategy, or story.' },
      },
    },
  },
  {
    name: 'start_game',
    description: 'Open Play hub and optionally launch a game.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        gameId: { type: Type.STRING, description: 'Optional game id or title.' },
      },
    },
  },
  {
    name: 'get_saved_creations',
    description: 'Read user saved creations/stories/games and open Saved Creations.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        openView: { type: Type.BOOLEAN, description: 'Open Saved Creations tab.' },
      },
    },
  },
  {
    name: 'get_notifications',
    description: 'Read user notifications and open the Notifications drawer.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        openDrawer: { type: Type.BOOLEAN, description: 'Open Notifications drawer.' },
      },
    },
  },
  {
    name: 'get_user_profile',
    description: 'Read current user profile and optionally open Profile page.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        openView: { type: Type.BOOLEAN, description: 'Open Profile page.' },
      },
    },
  },
  {
    name: 'search_explore',
    description: 'Search Explore for creations or creators.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Search keyword.' },
        category: { type: Type.STRING, description: 'Optional category.' },
      },
      required: ['query'],
    },
  },
  {
    name: 'open_settings',
    description: 'Open Settings (account, privacy, notifications, or pet-memory).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        section: { type: Type.STRING, description: 'Settings tab.' },
      },
    },
  },
];

export interface UserAuthorizedSnapshot {
  profile: {
    displayName: string;
    username: string;
    bio: string;
    location: string;
    followers: number;
    following: number;
    publicProfile: boolean;
  };
  notifications: {
    id: string;
    title: string;
    detail: string;
    timestamp: string;
    read: boolean;
  }[];
  savedSummary: {
    bookmarkedPosts: { id: string; title: string; category: string }[];
    stories: { id: string; title: string; genre: string }[];
    games: { id: string; title: string; genre: string }[];
    images: { id: string; title: string }[];
    draftsCount: number;
  };
}

export interface AgentClientAction {
  type:
    | 'navigate'
    | 'animate_pet'
    | 'open_notifications'
    | 'save_story'
    | 'save_game'
    | 'save_image'
    | 'prefill_image_studio'
    | 'prefill_video_studio'
    | 'launch_game';
  payload: Record<string, unknown>;
  label: string;
}

export interface ExecutedToolResult {
  toolName: string;
  ok: boolean;
  summary: string;
  responseForModel: Record<string, unknown>;
  clientActions: AgentClientAction[];
}

export async function executeAetherTool(
  toolName: string,
  rawArgs: Record<string, unknown> | undefined,
  snapshot: UserAuthorizedSnapshot,
  petName: string
): Promise<ExecutedToolResult> {
  const args = rawArgs ?? {};

  switch (toolName) {
    case 'navigate_to_page': {
      const dest = String(args.destination ?? '').trim();
      const tab = typeof args.tab === 'string' ? args.tab : undefined;
      const query = typeof args.query === 'string' ? args.query : undefined;
      const resolved = resolveDestinationRoute(dest, tab, query);
      if (!resolved) {
        return {
          toolName,
          ok: false,
          summary: `Unknown destination "${dest}"`,
          responseForModel: {
            ok: false,
            error: `Destination "${dest}" is not a recognized Zynora route.`,
          },
          clientActions: [],
        };
      }
      const actions: AgentClientAction[] = [
        {
          type: 'navigate',
          payload: { route: resolved.route },
          label: `Opened ${resolved.label}`,
        },
      ];
      if (resolved.route.includes('notifications=open')) {
        actions.push({
          type: 'open_notifications',
          payload: {},
          label: 'Opened Notifications',
        });
      }
      return {
        toolName,
        ok: true,
        summary: `Navigated to ${resolved.label}`,
        responseForModel: { ok: true, navigatedTo: resolved.label, route: resolved.route },
        clientActions: actions,
      };
    }

    case 'control_pet_animation': {
      const rawCmd = String(args.command ?? '').trim().toLowerCase();
      const cmd = VALID_PET_ANIMATIONS.find((item) => item === rawCmd) as
        | PetAnimationCommand
        | undefined;
      if (!cmd) {
        return {
          toolName,
          ok: false,
          summary: `Invalid animation command "${rawCmd}"`,
          responseForModel: {
            ok: false,
            error: `Command must be one of: ${VALID_PET_ANIMATIONS.join(', ')}`,
          },
          clientActions: [],
        };
      }
      return {
        toolName,
        ok: true,
        summary: `Animation command: ${cmd}`,
        responseForModel: { ok: true, animation: cmd, petName },
        clientActions: [
          {
            type: 'animate_pet',
            payload: { command: cmd },
            label: `${petName}: ${cmd}`,
          },
        ],
      };
    }

    case 'get_platform_features': {
      const filter = typeof args.filter === 'string' ? args.filter.trim().toLowerCase() : '';
      const features = filter
        ? PLATFORM_FEATURES.filter(
            (f) =>
              f.name.toLowerCase().includes(filter) ||
              f.status.toLowerCase().includes(filter) ||
              f.description.toLowerCase().includes(filter)
          )
        : PLATFORM_FEATURES;
      return {
        toolName,
        ok: true,
        summary: `Checked ${features.length} platform features`,
        responseForModel: {
          ok: true,
          features: features.map((f) => ({
            name: f.name,
            route: f.route,
            status: f.status,
            notes: f.notes,
            requiredIntegrations: f.requiredIntegrations,
          })),
        },
        clientActions: [],
      };
    }

    case 'generate_image': {
      const prompt = String(args.prompt ?? '').trim().slice(0, 800);
      if (!prompt) {
        return {
          toolName,
          ok: false,
          summary: 'Missing image prompt',
          responseForModel: { ok: false, error: 'Prompt is required to generate an image.' },
          clientActions: [],
        };
      }
      const style = String(args.style ?? 'Futuristic Cinema').slice(0, 60);
      const validRatios = ['1:1', '16:9', '4:3', '3:4', '9:16'] as const;
      const ratioArg = String(args.aspectRatio ?? '16:9');
      const aspectRatio = (validRatios.find((r) => r === ratioArg) ?? '16:9') as
        | '1:1'
        | '16:9'
        | '4:3'
        | '3:4'
        | '9:16';

      const result = await runImageProvider({
        prompt,
        style,
        aspectRatio,
        quality: 'standard',
      });

      const actions: AgentClientAction[] = [
        {
          type: 'prefill_image_studio',
          payload: { prompt, style, aspectRatio },
          label: 'Loaded prompt into Image Studio',
        },
        {
          type: 'navigate',
          payload: { route: '/create?studio=image' },
          label: 'Opened Image Studio',
        },
      ];

      if (result.available && result.imageDataUrl) {
        actions.unshift({
          type: 'save_image',
          payload: {
            id: `img-${Date.now()}`,
            title: prompt.slice(0, 48),
            prompt,
            style,
            aspectRatio,
            imageDataUrl: result.imageDataUrl,
            provider: result.provider,
          },
          label: 'Generated image saved to Image Studio',
        });
        return {
          toolName,
          ok: true,
          summary: `Generated image via ${result.provider}`,
          responseForModel: {
            ok: true,
            generated: true,
            provider: result.provider,
            prompt,
          },
          clientActions: actions,
        };
      }

      return {
        toolName,
        ok: false,
        summary: 'Image provider not configured (opened Image Studio with prompt)',
        responseForModel: {
          ok: false,
          generated: false,
          reason: result.missingConfiguration,
          note: 'Do NOT claim an image was generated. Explain clearly what provider setup is missing and that Image Studio has been opened with the prompt ready.',
        },
        clientActions: actions,
      };
    }

    case 'generate_story': {
      const prompt = String(args.prompt ?? '').trim().slice(0, 800);
      if (!prompt) {
        return {
          toolName,
          ok: false,
          summary: 'Missing story prompt',
          responseForModel: { ok: false, error: 'Story prompt is required.' },
          clientActions: [],
        };
      }
      const genre = String(args.genre ?? 'Adventure').slice(0, 40);
      const rawLen = String(args.length ?? 'short').toLowerCase();
      const length: 'short' | 'medium' | 'long' =
        rawLen === 'long' ? 'long' : rawLen === 'medium' ? 'medium' : 'short';
      const characters = typeof args.characters === 'string' ? args.characters.slice(0, 200) : undefined;

      const story = await generateFullStory({
        prompt,
        genre,
        length,
        characters,
        companionName: petName,
      });

      const storyId = `story-${Date.now()}`;
      return {
        toolName,
        ok: true,
        summary: `Generated story "${story.title}" (${story.chapters.length} chapters)`,
        responseForModel: {
          ok: true,
          storyId,
          title: story.title,
          genre: story.genre,
          synopsis: story.synopsis,
          chapterHeadings: story.chapters.map((c) => c.heading),
          note: 'The complete story has been saved into Story Studio and opened for the user.',
        },
        clientActions: [
          {
            type: 'save_story',
            payload: {
              id: storyId,
              title: story.title,
              genre: story.genre,
              synopsis: story.synopsis,
              characters: story.characters,
              chapters: story.chapters,
              prompt,
              createdAt: 'Just now',
            },
            label: `Created story "${story.title}"`,
          },
          {
            type: 'navigate',
            payload: { route: '/create?studio=story' },
            label: 'Opened Story Studio',
          },
        ],
      };
    }

    case 'generate_video': {
      const prompt = String(args.prompt ?? '').trim().slice(0, 800);
      if (!prompt) {
        return {
          toolName,
          ok: false,
          summary: 'Missing video prompt',
          responseForModel: { ok: false, error: 'Prompt is required.' },
          clientActions: [],
        };
      }
      const ratioArg = String(args.aspectRatio ?? '16:9');
      const aspectRatio: '16:9' | '9:16' | '1:1' =
        ratioArg === '9:16' ? '9:16' : ratioArg === '1:1' ? '1:1' : '16:9';
      const durationSeconds = Math.min(30, Math.max(5, Math.round(Number(args.durationSeconds) || 10)));

      const result = await runVideoProvider({
        prompt,
        aspectRatio,
        durationSeconds,
        hasReferenceImage: false,
      });

      return {
        toolName,
        ok: result.available,
        summary: result.available
          ? 'Generated video via provider'
          : 'Prepared shot plan (no external video provider configured)',
        responseForModel: {
          ok: result.available,
          rendered: result.available,
          shotPlan: result.shotPlan,
          reason: result.missingConfiguration,
          note: result.available
            ? 'Video rendered successfully.'
            : 'Do NOT claim a video file was generated. Share the prepared shot plan and explain that an external video provider is required for rendering.',
        },
        clientActions: [
          {
            type: 'prefill_video_studio',
            payload: { prompt, aspectRatio, durationSeconds, shotPlan: result.shotPlan },
            label: 'Loaded shot plan into Video Studio',
          },
          {
            type: 'navigate',
            payload: { route: '/create?studio=video' },
            label: 'Opened Video Studio',
          },
        ],
      };
    }

    case 'open_game_studio': {
      const concept = typeof args.concept === 'string' ? args.concept.trim().slice(0, 400) : '';
      const rawGenre = typeof args.genre === 'string' && args.genre.trim() ? args.genre.trim() : 'auto';

      const actions: AgentClientAction[] = [];
      let createdTitle = '';

      if (concept) {
        const { spec } = await generatePlayableGameSpec({ idea: concept, genre: rawGenre });
        createdTitle = spec.title;
        actions.push({
          type: 'save_game',
          payload: spec as unknown as Record<string, unknown>,
          label: `Built playable ${spec.genre} game "${spec.title}"`,
        });
      }

      actions.push({
        type: 'navigate',
        payload: { route: '/create?studio=game' },
        label: 'Opened Game Studio',
      });

      return {
        toolName,
        ok: true,
        summary: createdTitle
          ? `Opened Game Studio with playable game "${createdTitle}"`
          : 'Opened Game Studio',
        responseForModel: {
          ok: true,
          route: '/create?studio=game',
          createdGameTitle: createdTitle || null,
        },
        clientActions: actions,
      };
    }

    case 'start_game': {
      const gameId = typeof args.gameId === 'string' ? args.gameId.trim().slice(0, 80) : '';
      const actions: AgentClientAction[] = [
        {
          type: 'navigate',
          payload: { route: '/play' },
          label: 'Opened Play',
        },
      ];
      if (gameId) {
        actions.push({
          type: 'launch_game',
          payload: { gameId },
          label: `Launched game "${gameId}"`,
        });
      }
      return {
        toolName,
        ok: true,
        summary: gameId ? `Opened Play and selected "${gameId}"` : 'Opened Play hub',
        responseForModel: { ok: true, route: '/play', gameId: gameId || null },
        clientActions: actions,
      };
    }

    case 'get_saved_creations': {
      const openView = args.openView !== false;
      const actions: AgentClientAction[] = openView
        ? [
            {
              type: 'navigate',
              payload: { route: '/profile?tab=saved' },
              label: 'Opened Saved Creations',
            },
          ]
        : [];
      return {
        toolName,
        ok: true,
        summary: `Retrieved saved creations (${snapshot.savedSummary.bookmarkedPosts.length} saved, ${snapshot.savedSummary.stories.length} stories, ${snapshot.savedSummary.games.length} games)`,
        responseForModel: {
          ok: true,
          saved: snapshot.savedSummary,
        },
        clientActions: actions,
      };
    }

    case 'get_notifications': {
      const openDrawer = args.openDrawer !== false;
      const unreadCount = snapshot.notifications.filter((n) => !n.read).length;
      const actions: AgentClientAction[] = openDrawer
        ? [
            {
              type: 'open_notifications',
              payload: {},
              label: 'Opened Notifications panel',
            },
          ]
        : [];
      return {
        toolName,
        ok: true,
        summary: `Retrieved ${snapshot.notifications.length} notifications (${unreadCount} unread)`,
        responseForModel: {
          ok: true,
          unreadCount,
          notifications: snapshot.notifications.slice(0, 8),
        },
        clientActions: actions,
      };
    }

    case 'get_user_profile': {
      const openView = args.openView !== false;
      return {
        toolName,
        ok: true,
        summary: `Loaded profile @${snapshot.profile.username}`,
        responseForModel: {
          ok: true,
          profile: snapshot.profile,
        },
        clientActions: openView
          ? [
              {
                type: 'navigate',
                payload: { route: '/profile' },
                label: 'Opened Profile',
              },
            ]
          : [],
      };
    }

    case 'search_explore': {
      const query = String(args.query ?? '').trim().slice(0, 80);
      const category = typeof args.category === 'string' ? args.category.trim().slice(0, 40) : '';
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (category) params.set('category', category);
      const route = `/explore${params.toString() ? `?${params.toString()}` : ''}`;
      return {
        toolName,
        ok: true,
        summary: `Searched Explore for "${query}"`,
        responseForModel: { ok: true, route, query, category: category || 'All' },
        clientActions: [
          {
            type: 'navigate',
            payload: { route },
            label: `Searched Explore: "${query}"`,
          },
        ],
      };
    }

    case 'open_settings': {
      const rawSection = String(args.section ?? 'account').trim().toLowerCase();
      const valid = ['account', 'privacy', 'notifications', 'pet-memory'];
      const section = valid.includes(rawSection) ? rawSection : 'account';
      const route = `/settings?tab=${section}`;
      return {
        toolName,
        ok: true,
        summary: `Opened Settings (${section})`,
        responseForModel: { ok: true, route, section },
        clientActions: [
          {
            type: 'navigate',
            payload: { route },
            label: `Opened Settings (${section})`,
          },
        ],
      };
    }

    default:
      return {
        toolName,
        ok: false,
        summary: `Unrecognized tool "${toolName}"`,
        responseForModel: { ok: false, error: `Tool "${toolName}" is not registered.` },
        clientActions: [],
      };
  }
}
