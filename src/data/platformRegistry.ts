export type FeatureStatus =
  | 'implemented'
  | 'partially_implemented'
  | 'requires_external_provider'
  | 'preview_only';

export interface PlatformFeature {
  id: string;
  name: string;
  description: string;
  route: string;
  status: FeatureStatus;
  permissions: string[];
  availableTools: string[];
  requiredIntegrations: string[];
  notes: string;
}

export const PLATFORM_FEATURES: PlatformFeature[] = [
  {
    id: 'home',
    name: 'Home',
    description: 'Main social feed with recent creations, category filters, and Aether companion panel.',
    route: '/home',
    status: 'implemented',
    permissions: ['read_feed', 'interact_feed'],
    availableTools: ['navigate_to_page'],
    requiredIntegrations: [],
    notes: 'Displays user-published creations alongside clearly labeled sample showcase posts.',
  },
  {
    id: 'explore',
    name: 'Explore',
    description: 'Search creations and creators across categories and inspect creator profiles.',
    route: '/explore',
    status: 'implemented',
    permissions: ['search_public_content'],
    availableTools: ['navigate_to_page', 'search_explore'],
    requiredIntegrations: [],
    notes: 'Live client-side search across all user and showcase items.',
  },
  {
    id: 'my-pet',
    name: 'My Pet (Aether)',
    description: 'Interactive animated 3D Aether companion with live Gemini AI chat, tools, movement controls, and customization.',
    route: '/pet',
    status: 'implemented',
    permissions: ['chat_with_aether', 'control_pet_animation', 'customize_pet'],
    availableTools: ['navigate_to_page', 'control_pet_animation'],
    requiredIntegrations: ['GEMINI_API_KEY'],
    notes: 'Uses an articulated procedural Three.js 3D rig (not an external .glb humanoid file). Voice recording uses browser Web Speech API when explicitly started by the user.',
  },
  {
    id: 'avatar-studio',
    name: 'Personal Avatar Studio',
    description: 'Dedicated 3D studio to create, customize, animate, and save the user’s independent personal avatar.',
    route: '/avatar',
    status: 'implemented',
    permissions: ['customize_avatar'],
    availableTools: ['navigate_to_page'],
    requiredIntegrations: [],
    notes: 'Independent from the AI Pet with separate model, identity, animations, and authenticated per-user persistence.',
  },
  {
    id: 'pet-studio',
    name: 'AI Pet Selection & Customization Studio',
    description: 'Dedicated 3D studio to choose from 15 AI pet species across Animals, Fantasy Creatures, and Robots, plus skins, outfits, accessories, and 8 personalities.',
    route: '/pet-studio',
    status: 'implemented',
    permissions: ['customize_pet'],
    availableTools: ['navigate_to_page'],
    requiredIntegrations: [],
    notes: 'Completely separate from the user’s Personal Avatar with a future-ready cosmetic inventory (all free in Phase 2).',
  },
  {
    id: 'personal-world',
    name: 'Personal 3D Home (My World)',
    description: 'Interactive 3D personal virtual villa, garden, fountain pond, and playground where Aether walks, runs, jumps, interacts with objects, and remembers per-user decorations and saved layouts.',
    route: '/world',
    status: 'implemented',
    permissions: ['explore_world', 'customize_world', 'control_pet_animation'],
    availableTools: ['navigate_to_page', 'control_pet_animation'],
    requiredIntegrations: [],
    notes: 'Phase 1 single-player personal 3D home reusing the exact articulated Aether rig and animation controller, with per-user persistence. Multiplayer visits are planned for a future phase.',
  },
  {
    id: 'create-studio',
    name: 'Create Studio',
    description: 'Unified hub for Image, Story, Video, Shorts, and Game creation studios.',
    route: '/create',
    status: 'implemented',
    permissions: ['create_content'],
    availableTools: ['navigate_to_page'],
    requiredIntegrations: ['GEMINI_API_KEY'],
    notes: 'Hosts all five creative studio workspaces.',
  },
  {
    id: 'image-studio',
    name: 'Image Studio',
    description: 'Text-to-image workspace with style, aspect ratio, live Gemini prompt enhancement, preview, save, and download.',
    route: '/create?studio=image',
    status: 'requires_external_provider',
    permissions: ['create_content', 'generate_image'],
    availableTools: ['navigate_to_page', 'generate_image'],
    requiredIntegrations: ['IMAGE_PROVIDER_URL + IMAGE_PROVIDER_API_KEY (or paid Gemini image key with GEMINI_IMAGE_ENABLED=true)'],
    notes: 'Prompt enhancement works live via Gemini. Actual pixel image rendering requires configuring a paid Gemini image key or external image provider; no fake images are generated.',
  },
  {
    id: 'story-studio',
    name: 'Story Studio',
    description: 'Full multi-chapter AI story generation, continuation, rewriting, inline editing, saving, and Markdown/text export.',
    route: '/create?studio=story',
    status: 'implemented',
    permissions: ['create_content', 'generate_story'],
    availableTools: ['navigate_to_page', 'generate_story'],
    requiredIntegrations: ['GEMINI_API_KEY'],
    notes: 'Generates complete stories and chapters live using Gemini.',
  },
  {
    id: 'video-studio',
    name: 'Video Studio',
    description: 'Text-to-video and image-to-video request studio with live Gemini shot-list direction and provider adapter.',
    route: '/create?studio=video',
    status: 'requires_external_provider',
    permissions: ['create_content', 'generate_video'],
    availableTools: ['navigate_to_page', 'generate_video'],
    requiredIntegrations: ['VIDEO_PROVIDER_URL + VIDEO_PROVIDER_API_KEY'],
    notes: 'Live video prompt direction works via Gemini. Actual video file rendering requires an external video generation provider.',
  },
  {
    id: 'shorts',
    name: 'Shorts',
    description: 'Vertical short-form showcase and Shorts Studio caption/script drafting with confirmation-gated publishing.',
    route: '/shorts',
    status: 'partially_implemented',
    permissions: ['read_feed', 'create_content'],
    availableTools: ['navigate_to_page'],
    requiredIntegrations: ['External video hosting for live video files'],
    notes: 'Includes clearly labeled demonstration reels plus user-created short drafts and caption tools.',
  },
  {
    id: 'game-studio',
    name: 'Game Studio',
    description: 'AI-assisted game builder with 3 safe playable HTML5 Canvas arcade templates, live playable preview, editing, saving, and JSON export.',
    route: '/create?studio=game',
    status: 'implemented',
    permissions: ['create_content', 'open_game_studio'],
    availableTools: ['navigate_to_page', 'open_game_studio'],
    requiredIntegrations: ['GEMINI_API_KEY'],
    notes: 'Generates validated declarative game specs that run immediately in the built-in browser game engine with zero arbitrary code execution.',
  },
  {
    id: 'play',
    name: 'Play',
    description: 'Playable game discovery hub featuring built-in and user-created interactive browser games.',
    route: '/play',
    status: 'implemented',
    permissions: ['play_games'],
    availableTools: ['navigate_to_page', 'start_game'],
    requiredIntegrations: [],
    notes: 'All featured and user-created arcade games are genuinely playable on desktop and mobile.',
  },
  {
    id: 'market',
    name: 'Market',
    description: 'Digital creation marketplace preview with watchlist controls.',
    route: '/market',
    status: 'preview_only',
    permissions: ['view_market'],
    availableTools: ['navigate_to_page'],
    requiredIntegrations: ['Approved payment & checkout provider'],
    notes: 'Non-purchasable preview only. Payments, wallets, and checkout are intentionally disabled.',
  },
  {
    id: 'profile',
    name: 'Profile',
    description: 'Creator profile displaying bio, avatar, published creations, saved items, and content library.',
    route: '/profile',
    status: 'implemented',
    permissions: ['read_profile', 'edit_profile'],
    availableTools: ['navigate_to_page', 'get_user_profile'],
    requiredIntegrations: [],
    notes: 'Persisted locally in browser storage; supports inline editing.',
  },
  {
    id: 'saved-creations',
    name: 'Saved Creations',
    description: 'Bookmarked creations and saved assets inside the user profile.',
    route: '/profile?tab=saved',
    status: 'implemented',
    permissions: ['read_saved_creations'],
    availableTools: ['navigate_to_page', 'get_saved_creations'],
    requiredIntegrations: [],
    notes: 'Accessible directly via Profile > Saved.',
  },
  {
    id: 'content-library',
    name: 'User Content Library',
    description: 'Complete library of generated stories, playable games, generated images, and studio drafts.',
    route: '/profile?tab=library',
    status: 'implemented',
    permissions: ['read_saved_creations', 'manage_library'],
    availableTools: ['navigate_to_page', 'get_saved_creations'],
    requiredIntegrations: [],
    notes: 'Allows opening, downloading, publishing (with confirmation), or deleting saved creations.',
  },
  {
    id: 'notifications',
    name: 'Notifications',
    description: 'Real activity notifications for saved creations, published content, profile updates, and Aether actions.',
    route: '/home?notifications=open',
    status: 'implemented',
    permissions: ['read_notifications'],
    availableTools: ['get_notifications', 'navigate_to_page'],
    requiredIntegrations: [],
    notes: 'Tracks real in-app user events with unread counter and mark-as-read controls.',
  },
  {
    id: 'settings',
    name: 'Settings',
    description: 'Account details, privacy controls, notification preferences, and Aether memory review/editing/deletion.',
    route: '/settings',
    status: 'implemented',
    permissions: ['manage_settings'],
    availableTools: ['open_settings', 'navigate_to_page'],
    requiredIntegrations: [],
    notes: 'Includes full pet memory inspection, editing, and clearing controls.',
  },
];

export const VALID_PET_ANIMATIONS = [
  'idle',
  'walk',
  'run',
  'jump',
  'wave',
  'think',
  'listen',
  'celebrate',
  'sit',
  'sleep',
  'follow',
  'stop',
] as const;

export type PetAnimationCommand = (typeof VALID_PET_ANIMATIONS)[number];

export function resolveDestinationRoute(destination: string, tab?: string, query?: string): {
  route: string;
  label: string;
} | null {
  const norm = destination.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const map: Record<string, { route: string; label: string }> = {
    home: { route: '/home', label: 'Home' },
    feed: { route: '/home', label: 'Home' },
    explore: { route: '/explore', label: 'Explore' },
    discover: { route: '/explore', label: 'Explore' },
    pet: { route: '/pet', label: 'My Pet & Duo Sanctuary' },
    mypet: { route: '/pet', label: 'My Pet & Duo Sanctuary' },
    aether: { route: '/pet', label: 'My Pet & Duo Sanctuary' },
    avatar: { route: '/avatar', label: 'Avatar Studio' },
    myavatar: { route: '/avatar', label: 'Avatar Studio' },
    avatarstudio: { route: '/avatar', label: 'Avatar Studio' },
    character: { route: '/avatar', label: 'Avatar Studio' },
    petstudio: { route: '/pet-studio', label: 'Pet Studio' },
    petselection: { route: '/pet-studio', label: 'Pet Studio' },
    choosepet: { route: '/pet-studio', label: 'Pet Studio' },
    world: { route: '/world', label: 'My 3D World' },
    myworld: { route: '/world', label: 'My 3D World' },
    personalworld: { route: '/world', label: 'My 3D World' },
    '3dhome': { route: '/world', label: 'My 3D Home' },
    myhome: { route: '/world', label: 'My 3D Home' },
    house: { route: '/world', label: 'My 3D Home' },
    villa: { route: '/world', label: 'My 3D Home' },
    garden: { route: '/world', label: 'My 3D Home' },
    sanctuary: { route: '/world', label: 'My 3D Home' },
    create: { route: '/create', label: 'Create Studio' },
    createstudio: { route: '/create', label: 'Create Studio' },
    imagestudio: { route: '/create?studio=image', label: 'Image Studio' },
    image: { route: '/create?studio=image', label: 'Image Studio' },
    storystudio: { route: '/create?studio=story', label: 'Story Studio' },
    story: { route: '/create?studio=story', label: 'Story Studio' },
    videostudio: { route: '/create?studio=video', label: 'Video Studio' },
    video: { route: '/create?studio=video', label: 'Video Studio' },
    shortsstudio: { route: '/create?studio=shorts', label: 'Shorts Studio' },
    gamestudio: { route: '/create?studio=game', label: 'Game Studio' },
    shorts: { route: '/shorts', label: 'Shorts' },
    play: { route: '/play', label: 'Play' },
    games: { route: '/play', label: 'Play' },
    market: { route: '/market', label: 'Marketplace Preview' },
    marketplace: { route: '/market', label: 'Marketplace Preview' },
    profile: { route: '/profile', label: 'Profile' },
    saved: { route: '/profile?tab=saved', label: 'Saved Creations' },
    savedcreations: { route: '/profile?tab=saved', label: 'Saved Creations' },
    library: { route: '/profile?tab=library', label: 'Content Library' },
    contentlibrary: { route: '/profile?tab=library', label: 'Content Library' },
    settings: { route: '/settings', label: 'Settings' },
    notifications: { route: '/home?notifications=open', label: 'Notifications' },
  };

  const base = map[norm];
  if (!base) return null;

  const url = new URL(base.route, 'https://zynora.local');
  let label = base.label;
  if (tab && !url.searchParams.has('tab') && !url.searchParams.has('studio')) {
    const cleanTab = tab.trim().slice(0, 32);
    if (url.pathname === '/create') {
      const studioNorm = cleanTab.toLowerCase().replace(/[^a-z0-9]/g, '');
      const studioMap: Record<string, { id: string; label: string }> = {
        image: { id: 'image', label: 'Image Studio' },
        imagestudio: { id: 'image', label: 'Image Studio' },
        story: { id: 'story', label: 'Story Studio' },
        storystudio: { id: 'story', label: 'Story Studio' },
        video: { id: 'video', label: 'Video Studio' },
        videostudio: { id: 'video', label: 'Video Studio' },
        shorts: { id: 'shorts', label: 'Shorts Studio' },
        shortsstudio: { id: 'shorts', label: 'Shorts Studio' },
        game: { id: 'game', label: 'Game Studio' },
        gamestudio: { id: 'game', label: 'Game Studio' },
      };
      const mapped = studioMap[studioNorm];
      if (mapped) {
        url.searchParams.set('studio', mapped.id);
        label = mapped.label;
      } else {
        url.searchParams.set('studio', cleanTab);
      }
    } else {
      url.searchParams.set('tab', cleanTab);
    }
  }
  if (query) {
    url.searchParams.set('q', query.trim().slice(0, 80));
  }
  return {
    route: `${url.pathname}${url.search}`,
    label,
  };
}
