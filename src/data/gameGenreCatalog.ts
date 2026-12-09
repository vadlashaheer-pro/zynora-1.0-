import { ZYNORA_ASSETS } from './assets';
import type {
  AdvancedGameSpec,
  GameDifficultyId,
  GameGenreId,
  GameVisualStyleId,
} from '../types/gameStudio';

export interface GameGenreCatalogItem {
  id: GameGenreId;
  name: string;
  shortName: string;
  architecture: string;
  controls: string;
  camera: string;
  samplePrompt: string;
  coverImage: string;
  accentHex: string;
}

export const GAME_GENRE_CATALOG: GameGenreCatalogItem[] = [
  {
    id: 'racing',
    name: 'Racing & Velocity',
    shortName: 'Racing',
    architecture: 'Circuit Physics Racer (Steering, Drift, Nitro Boost, Laps & AI Rivals)',
    controls: 'A/D or Left/Right steer · W/Up accelerate · Space Nitro Boost',
    camera: 'Top-Down Chase & Circuit Minimap',
    samplePrompt: 'Create a futuristic neon racing game through skyline highways',
    coverImage: ZYNORA_ASSETS.gameRacing,
    accentHex: '#22D3EE',
  },
  {
    id: 'platformer',
    name: 'Platformer Adventure',
    shortName: 'Platformer',
    architecture: 'Side-Scrolling Platform Engine (Double Jump, Moving Platforms, Springs & Portal)',
    controls: 'A/D or Arrows move · W/Space jump & double-jump',
    camera: 'Side-Scrolling Follow Camera',
    samplePrompt: 'Create a floating sky-island platformer with starlight crystals and bounce pads',
    coverImage: ZYNORA_ASSETS.gamePlatformer,
    accentHex: '#7C5CFF',
  },
  {
    id: 'exploration',
    name: 'Exploration & Adventure',
    shortName: 'Exploration',
    architecture: 'Fog-of-War Biome World (Mini-Map, Rune Switches, Keys, Relics & Shrine)',
    controls: 'WASD / Arrows explore · E or Space interact with shrines & chests',
    camera: 'Top-Down Exploration Camera + Fog-of-War Mini-Map',
    samplePrompt: 'Create a fantasy exploration game with ancient ruins and hidden relics',
    coverImage: ZYNORA_ASSETS.gameExploration,
    accentHex: '#10B981',
  },
  {
    id: 'puzzle',
    name: 'Spatial Logic Puzzle',
    shortName: 'Puzzle',
    architecture: 'Interactive Conduit-Rotation Logic Solver (Live Energy Flow, Hints & Multi-Level)',
    controls: 'Click or tap tiles to rotate conduits and power all crystal receivers',
    camera: 'Tactile Isometric / Overhead Board',
    samplePrompt: 'Create a luminous crystal energy circuit puzzle with escalating logic grids',
    coverImage: ZYNORA_ASSETS.worldOrbital,
    accentHex: '#38BDF8',
  },
  {
    id: 'simulation',
    name: 'Eco-City & World Sim',
    shortName: 'Simulation',
    architecture: 'Real-Time Tile Builder (Energy/Harmony/Crystal Economy, Upgrades & Prosperity)',
    controls: 'Select a blueprint and click grid tiles to construct & upgrade habitats',
    camera: 'Overhead Sanctuary Grid View',
    samplePrompt: 'Create a solar eco-city builder simulation with parks, domes, and harmony meters',
    coverImage: ZYNORA_ASSETS.gameStrategySim,
    accentHex: '#34D399',
  },
  {
    id: 'sports',
    name: 'Arcade Sports Striker',
    shortName: 'Sports',
    architecture: 'Physics Aim & Power Striker (Curve, Wind, Moving Goalkeeper & Streak Multipliers)',
    controls: 'Click / Space to lock Aim Angle, then click / Space to fire Power Shot',
    camera: 'Behind-Striker Stadium Pitch View',
    samplePrompt: 'Create a futuristic hover-soccer shootout sports game with curving shots',
    coverImage: ZYNORA_ASSETS.gameHorizon,
    accentHex: '#F59E0B',
  },
  {
    id: 'strategy',
    name: 'Tactical Defense Strategy',
    shortName: 'Strategy',
    architecture: 'Lane-Based Tower & Economy Commander (3 Tower Classes, Waves & Core Defense)',
    controls: 'Select Pulse, Frost, or Prism Relay and click grid pads to defend the Core',
    camera: 'Tactical Commander Grid',
    samplePrompt: 'Create a sci-fi prism tower defense strategy game across neon lanes',
    coverImage: ZYNORA_ASSETS.gameStrategySim,
    accentHex: '#EC4899',
  },
  {
    id: 'story',
    name: 'Interactive Story & Mystery',
    shortName: 'Story',
    architecture: 'Branching Narrative Engine (Animated Scene Backdrop, Clue Inventory & Multiple Endings)',
    controls: 'Read scene dialogues, gather clues, and choose branching actions',
    camera: 'Cinematic Illustrated Stage + Dialogue Deck',
    samplePrompt: 'Create a detective mystery story game set on a luminous sky-train',
    coverImage: ZYNORA_ASSETS.shortNebula,
    accentHex: '#A855F7',
  },
];

export const GAME_VISUAL_STYLES: GameVisualStyleId[] = [
  'Neon Cyberpunk',
  'Fantasy Watercolor',
  'Solar Horizon',
  'Retro Arcade',
  'Noir Mystery',
  'Eco Futurism',
];

export const GAME_DIFFICULTIES: GameDifficultyId[] = ['Relaxed', 'Balanced', 'Challenging'];

export function inferGenreFromLegacyOrPrompt(
  genreHint?: string,
  prompt?: string
): GameGenreId {
  const text = `${genreHint || ''} ${prompt || ''}`.toLowerCase();
  if (/(race|racing|car|drift|track|highway|kart|speed|circuit|nitro)/.test(text)) return 'racing';
  if (/(platform|jump|side.?scroll|parkour|mario|island hop|rooftop)/.test(text)) return 'platformer';
  if (/(explor|ruin|dungeon|quest|adventure|forest|treasure|relic|open world|canyon)/.test(text)) return 'exploration';
  if (/(puzzle|logic|circuit|maze|match|tile|riddle|chess|sudoku|pipe)/.test(text)) return 'puzzle';
  if (/(sim|builder|city|farm|tycoon|sanctuary|manage|colony|eco|garden)/.test(text)) return 'simulation';
  if (/(sport|soccer|football|basket|golf|tennis|shootout|goal|striker|hockey)/.test(text)) return 'sports';
  if (/(strateg|tower|defense|defence|tactic|wave|command|turret|army|orbital defense)/.test(text)) return 'strategy';
  if (/(story|detective|mystery|novel|narrative|branch|dialogue|choice|rpg story|visual novel)/.test(text)) return 'story';
  if (genreHint === 'Canyon Runner') return 'racing';
  if (genreHint === 'Orbital Defense') return 'strategy';
  if (genreHint === 'Star Collector') return 'platformer';
  return 'exploration';
}

export const SHOWCASE_MULTI_GENRE_GAMES: AdvancedGameSpec[] = [
  {
    id: 'showcase-racing-neon',
    title: 'Neon Horizon GP',
    tagline: 'Drift through glowing skyline hairpins and outpace 3 cyber rivals across 3 laps.',
    genreId: 'racing',
    genre: 'Racing',
    visualStyle: 'Neon Cyberpunk',
    environment: 'Skyline Cyber Circuit',
    characterName: 'Nova Pulse GT',
    difficulty: 'Balanced',
    cameraView: 'Top-Down Chase & Lap Telemetry',
    controlsSummary: 'A/D steer · W accelerate · Space Nitro Boost',
    objective: 'Complete 3 laps around the Neon Skyline Circuit before time expires.',
    coverImage: ZYNORA_ASSETS.gameRacing,
    palette: {
      bgTop: '#070B1E',
      bgBottom: '#131A3D',
      primary: '#22D3EE',
      accent: '#EC4899',
      hazard: '#F59E0B',
    },
    racingConfig: {
      trackName: 'Neon Skyline Circuit',
      laps: 3,
      maxSpeed: 290,
      boostStrength: 1.55,
      rivalCount: 3,
      trackTheme: 'neon-city',
    },
  },
  {
    id: 'showcase-platformer-sky',
    title: 'Aether Skybound',
    tagline: 'Double-jump across floating islands, ride spring pads, and reach the Starlight Portal.',
    genreId: 'platformer',
    genre: 'Platformer',
    visualStyle: 'Fantasy Watercolor',
    environment: 'Floating Sky Islands',
    characterName: 'Sky Runner',
    difficulty: 'Balanced',
    cameraView: 'Side-Scrolling Adventure View',
    controlsSummary: 'A/D or Arrows move · Space / W jump & double-jump',
    objective: 'Collect 8 Starlight Crystals across floating ledges and enter the Summit Portal.',
    coverImage: ZYNORA_ASSETS.gamePlatformer,
    palette: {
      bgTop: '#161B44',
      bgBottom: '#312E81',
      primary: '#67E8F9',
      accent: '#FDE047',
      hazard: '#F43F5E',
    },
    platformerConfig: {
      worldName: 'Aether Archipelago',
      gravity: 980,
      jumpPower: 430,
      targetStars: 8,
      hazardSpeed: 105,
      theme: 'sky-islands',
    },
  },
  {
    id: 'showcase-exploration-ruins',
    title: 'Sanctuary of the Five Runes',
    tagline: 'Chart fog-shrouded ancient ruins, unlock the Gate Key, and awaken the Hidden Shrine.',
    genreId: 'exploration',
    genre: 'Exploration',
    visualStyle: 'Fantasy Watercolor',
    environment: 'Overgrown Ancient Ruins',
    characterName: 'Relic Pathfinder',
    difficulty: 'Balanced',
    cameraView: 'Top-Down Exploration + Fog Mini-Map',
    controlsSummary: 'WASD / Arrows explore · Space / E interact with Runes & Chests',
    objective: 'Discover 4 Ancient Relics, find the Sanctum Key, and activate the Inner Shrine.',
    coverImage: ZYNORA_ASSETS.gameExploration,
    palette: {
      bgTop: '#0A1F1C',
      bgBottom: '#133A31',
      primary: '#34D399',
      accent: '#F59E0B',
      hazard: '#A855F7',
    },
    explorationConfig: {
      realmName: 'Whispering Ruins',
      relicTarget: 4,
      shrineTitle: 'Astral Heart Shrine',
      biome: 'ancient-ruins',
      loreClues: [
        'The Gate Key sleeps beside the northern lantern alcove.',
        'Each glowing Relic reveals more of the forgotten ruins.',
        'Bring all 4 Relics to the golden shrine in the southeast.',
      ],
    },
  },
  {
    id: 'showcase-puzzle-circuit',
    title: 'Prism Circuit Architect',
    tagline: 'Rotate luminous crystal conduits to route power from the Source Core to every receiver.',
    genreId: 'puzzle',
    genre: 'Puzzle',
    visualStyle: 'Neon Cyberpunk',
    environment: 'Orbital Crystal Matrix',
    characterName: 'Circuit Solver',
    difficulty: 'Balanced',
    cameraView: 'Tactile Overhead Logic Grid',
    controlsSummary: 'Click / tap conduit tiles to rotate 90° and energize every node',
    objective: 'Connect the glowing Power Core to all Crystal Receivers across 3 escalating grids.',
    coverImage: ZYNORA_ASSETS.worldOrbital,
    palette: {
      bgTop: '#090D22',
      bgBottom: '#171E3E',
      primary: '#22D3EE',
      accent: '#A78BFA',
      hazard: '#F43F5E',
    },
    puzzleConfig: {
      puzzleTitle: 'Orbital Conduit Grid',
      gridSize: 4,
      levels: 3,
      theme: 'energy-circuit',
    },
  },
  {
    id: 'showcase-sim-ecocity',
    title: 'Solara Eco-Sanctuary',
    tagline: 'Design a thriving solar utopia — balance Energy, Harmony, and Crystal growth.',
    genreId: 'simulation',
    genre: 'Simulation',
    visualStyle: 'Eco Futurism',
    environment: 'Floating Solar Valley',
    characterName: 'Chief Architect',
    difficulty: 'Relaxed',
    cameraView: 'Interactive Sanctuary Grid',
    controlsSummary: 'Pick a structure blueprint and click tiles to build or upgrade',
    objective: 'Grow your sanctuary to 100 Prosperity while keeping Harmony above 70%.',
    coverImage: ZYNORA_ASSETS.gameStrategySim,
    palette: {
      bgTop: '#0B1D26',
      bgBottom: '#13323F',
      primary: '#34D399',
      accent: '#38BDF8',
      hazard: '#F59E0B',
    },
    simulationConfig: {
      sanctuaryName: 'Solara Terrace',
      targetProsperity: 100,
      startingCrystals: 120,
      biome: 'eco-city',
    },
  },
  {
    id: 'showcase-sports-striker',
    title: 'HyperGoal Arena 2099',
    tagline: 'Time your aim arc and power surge to bend hover-shots past an agile cyber keeper.',
    genreId: 'sports',
    genre: 'Sports',
    visualStyle: 'Solar Horizon',
    environment: 'Skyline Holo-Stadium',
    characterName: 'Aero Striker',
    difficulty: 'Balanced',
    cameraView: 'Behind-Striker Stadium Camera',
    controlsSummary: 'Click or press Space to lock Aim, then click or press Space for Power',
    objective: 'Score at least 5 goals in 7 penalty attempts — hit corner rings for bonus points!',
    coverImage: ZYNORA_ASSETS.gameHorizon,
    palette: {
      bgTop: '#0A192F',
      bgBottom: '#0F3D2E',
      primary: '#22D3EE',
      accent: '#FDE047',
      hazard: '#FB7185',
    },
    sportsConfig: {
      stadiumName: 'Zynora Sky Arena',
      sportType: 'hover-soccer',
      shotsPerMatch: 7,
      targetScore: 5,
      windStrength: 1.0,
    },
  },
  {
    id: 'showcase-strategy-citadel',
    title: 'Prism Bastion Command',
    tagline: 'Deploy Pulse, Frost, and Prism turrets along tactical lanes to defend the Nexus Core.',
    genreId: 'strategy',
    genre: 'Strategy',
    visualStyle: 'Neon Cyberpunk',
    environment: 'Luminous Grid Citadel',
    characterName: 'Bastion Commander',
    difficulty: 'Challenging',
    cameraView: 'Tactical Overhead Grid',
    controlsSummary: 'Choose turret class & click build pads · Defend across 5 escalating waves',
    objective: 'Survive all 5 tactical drone waves without letting the Nexus Core fall to 0 HP.',
    coverImage: ZYNORA_ASSETS.worldAurora,
    palette: {
      bgTop: '#0A0D1E',
      bgBottom: '#1A1335',
      primary: '#7C5CFF',
      accent: '#22D3EE',
      hazard: '#F43F5E',
    },
    strategyConfig: {
      battlefieldName: 'Prism Bastion',
      totalWaves: 5,
      startingEnergy: 140,
      baseHealth: 100,
      theme: 'prism-citadel',
    },
  },
  {
    id: 'showcase-story-detective',
    title: 'Midnight on the Starlight Express',
    tagline: 'Investigate a vanished prism relic aboard a floating sky-train — gather clues and unmask the truth.',
    genreId: 'story',
    genre: 'Story',
    visualStyle: 'Noir Mystery',
    environment: 'Celestial Sky-Train',
    characterName: 'Detective Vance',
    difficulty: 'Balanced',
    cameraView: 'Illustrated Cinematic Stage + Clue Ledger',
    controlsSummary: 'Click choices to interrogate passengers, inspect cabins, and unlock clue deductions',
    objective: 'Collect crucial clues aboard the Starlight Express and solve the mystery!',
    coverImage: ZYNORA_ASSETS.shortNebula,
    palette: {
      bgTop: '#0F0B26',
      bgBottom: '#27154B',
      primary: '#C084FC',
      accent: '#F59E0B',
      hazard: '#FB7185',
    },
    storyConfig: {
      storySubtitle: 'An Interactive Zynora Detective Mystery',
      protagonist: 'Detective Vance',
      setting: 'The Celestial Starlight Express',
      scenes: [
        {
          id: 'start',
          title: 'The Empty Glass Vault',
          location: 'Observation Car · 11:42 PM',
          speaker: 'Conductor Maris',
          narrative:
            'The Aurora Prism vanished between Cloud Station and Summit Arch! The glass vault is intact, yet a faint scent of ozone lingers beside a silver cufflink near the skylight.',
          backdropPalette: ['#120F2E', '#2A1B54', '#22D3EE'],
          choices: [
            {
              label: 'Inspect the skylight latch and pocket the silver cufflink',
              nextSceneId: 'skylight',
              grantsClue: 'Silver Cufflink',
            },
            {
              label: 'Question Lady Vera in the Velvet Dining Car',
              nextSceneId: 'dining',
            },
            {
              label: 'Check the Engine Room power logs',
              nextSceneId: 'engine',
              grantsClue: 'Power Dip Log',
            },
          ],
        },
        {
          id: 'skylight',
          title: 'Marks on the Roof Glass',
          location: 'Observation Skylight',
          speaker: 'Detective Vance',
          narrative:
            'The latch was opened from INSIDE, not forced from the roof! Engraved inside the silver cufflink are the initials "C.M." — and magnetic dust coats the rim.',
          backdropPalette: ['#0B192C', '#1D3557', '#67E8F9'],
          choices: [
            {
              label: 'Examine the Engine Room power logs next',
              nextSceneId: 'engine',
              grantsClue: 'Power Dip Log',
            },
            {
              label: 'Confront the passengers in the Velvet Dining Car',
              nextSceneId: 'dining',
            },
          ],
        },
        {
          id: 'engine',
          title: 'The 11:38 PM Blackout',
          location: 'Prism Turbine Engine Room',
          speaker: 'Chief Engineer Kael',
          narrative:
            'Someone triggered a 14-second magnetic bypass at 11:38 PM using the Conductor’s brass passkey! That disabled the vault sensors just long enough to lift the prism.',
          backdropPalette: ['#1E1428', '#4A1D4E', '#F59E0B'],
          choices: [
            {
              label: 'Head to the Dining Car to assemble all suspects',
              nextSceneId: 'dining',
            },
            {
              label: 'Inspect the Observation skylight first',
              nextSceneId: 'skylight',
              grantsClue: 'Silver Cufflink',
            },
          ],
        },
        {
          id: 'dining',
          title: 'Showdown in the Velvet Car',
          location: 'Velvet Dining Car · 11:55 PM',
          speaker: 'Lady Vera & Conductor Maris',
          narrative:
            'Rain streaks across the arched windows as the train approaches Summit Arch. Lady Vera calmly sips violet tea while Conductor Maris nervously adjusts his missing left cuff.',
          backdropPalette: ['#1B102E', '#3B195C', '#EC4899'],
          choices: [
            {
              label: 'Present the Silver Cufflink & Power Dip Log — expose Conductor Maris!',
              nextSceneId: 'ending-solved',
              requiresClue: 'Silver Cufflink',
            },
            {
              label: 'Accuse Lady Vera without physical evidence',
              nextSceneId: 'ending-wrong',
            },
            {
              label: 'Go back to gather more clues before making an accusation',
              nextSceneId: 'start',
            },
          ],
        },
        {
          id: 'ending-solved',
          title: 'Case Closed: The Prism Recovered!',
          location: 'Summit Arch Platform',
          speaker: 'Detective Vance',
          narrative:
            'Confronted with his engraved silver cufflink and the 11:38 PM passkey log, Conductor Maris reveals the Aurora Prism hidden inside his lantern case. The train glides into Summit Arch to thunderous applause!',
          backdropPalette: ['#082F2E', '#0F5950', '#34D399'],
          isEnding: true,
          endingSuccess: true,
          choices: [],
        },
        {
          id: 'ending-wrong',
          title: 'The True Culprit Slips Away',
          location: 'Summit Arch Platform',
          speaker: 'Lady Vera',
          narrative:
            'Lady Vera opens her velvet purse — only a theater ticket inside! Amid the commotion, someone leaps onto the misty platform with the Aurora Prism. Try again and inspect the physical clues!',
          backdropPalette: ['#2D0F1E', '#4C142B', '#FB7185'],
          isEnding: true,
          endingSuccess: false,
          choices: [],
        },
      ],
    },
  },
];
