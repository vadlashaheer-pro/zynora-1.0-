# ZYNORA WORLD — Master Development Checklist

> **Tagline:** *Your World. Your Story. Your Adventure.*  
> **Architecture:** Modular Open-World Three.js Engine + Express Backend + Per-User Scoped Persistence + Live Gemini AI Integration

---

## 1. Open-World Environment & 5 Connected Regions
- [x] **Continuous 260×260 Sculpted Terrain** with vertex-colored biome blending, endless ocean perimeter, and distant mountain horizon (`src/components/three/zynoraOpenWorldBuilder.ts`)
- [x] **Region 1 — Modern City**: Skyscrapers, fountain plaza, Aurora Café, streetlamps, roads, and an enterable customizable Creator Loft
- [x] **Region 2 — Forest Region**: Pine & oak canopy, animated waterfall cliff, lake, rocky cave entrance, ancient stone ruins, and campsite
- [x] **Region 3 — Village Region**: Cottages, spinning-sail windmill, stone well, wheat farm plots, and marketplace stalls
- [x] **Region 4 — Fantasy Kingdom**: Multi-spired castle, 3 levitating crystal islands, glowing mushroom grove, and arcane spire
- [x] **Region 5 — Island Paradise**: Sandy beaches, palm groves, wooden pier, bobbing sailboats, overwater bungalow, and rotating-beam lighthouse
- [x] **Zynora World Atlas Map Overlay (`M`)**: Stylized SVG map, live player position/heading arrow, region discovery status, mystery indicators, and smooth fast travel (`src/components/world/WorldMapOverlay.tsx`)

## 2. Personal Avatar System (3 Distinct Categories)
- [x] **Male, Female & Fantasy Categories** with genuinely distinct silhouettes and proportions (`src/components/three/avatarRig.ts`)
- [x] **6 Distinct Fantasy Archetypes** (non-human/magical anatomy & VFX):
  - `elf` (pointed ears, crown circlet, emerald aura)
  - `fairy` (articulated flapping translucent iridescent wings, floating pollen motes)
  - `wizard` (tall arcane spire hat, orbiting rune ring, glowing focus orb)
  - `warrior` (sculpted armor pauldrons, horned helm crest, back-mounted greatsword)
  - `starborn` (iridescent nebula skin, floating crystal halo shards, levitating idle/move hover)
  - `sylvan` (branching antler crown, living bark shoulders, orbiting forest fireflies)
- [x] **Face Sculpt Presets & Flowing Skirt Bottom Style** (`src/data/characterCatalogs.ts`)
- [x] **Saved Character Slots** (up to 8 switchable character profiles in `AvatarStudioPage.tsx` persisted via `PUT /api/avatar`)

## 3. Independent AI Pet Companion
- [x] **100% Separate from User Avatar** (distinct models, species rigs, customization studio, and data stores)
- [x] **Accompanies Avatar Across All 5 Regions** with behavioral modes: `Follow`, `Stay`, `Come`, `Interact`, `Explore`, `Sit`, `Sleep`, and `Summon/Hide`
- [x] **Live Gemini Aether Chat Drawer** inside Zynora World with full platform context

## 4. Full Interactive 3D Build Mode (`B`)
- [x] **28 Procedural Composite 3D Build Items** across 4 categories (`Structures`, `Furniture`, `Outdoor`, `Special`) (`src/components/three/buildObjectMeshes.ts`)
- [x] **Raycast Ground Placement** with live green/red validity ghost preview & `1m` Grid Snap toggle
- [x] **Click-to-Select Object Inspector**: Move X/Z, Rotate ±45°, Scale `0.5×–2.0×`, Color Tint, Duplicate, Delete
- [x] **Undo / Redo History Stack** (up to 25 steps)
- [x] **Enterable Creator Loft Interior Customizer**: Wall paint, flooring finish, and lighting tone (`Warm`, `Studio Day`, `Aurora Cyan`)
- [x] **Multi-Project Per-User Server Persistence**: `GET/POST/DELETE /api/world/buildings` (`.zynora-data/world_buildings.json`) with future multiplayer visibility metadata (`private` / `friends` / `neighborhood`)

## 5. Zynora Mysteries & AI Mystery Generator (`J`)
- [x] **5 Handcrafted Solvable Region Mysteries** (1 per region, 3 physical golden clue beacons in 3D world each)
- [x] **5 Genuine Interactive Puzzle Solvers**: `sequence`, `symbol-match`, `riddle`, `pattern` (3×3 constellation grid), and `compass` bearings
- [x] **Strict Solution Secrecy**: Puzzle answers and resolution stories are never revealed until correctly solved
- [x] **Rewards & Cosmetic Unlocks**: Solving awards XP, Explorer Titles, and auto-unlocks Avatar/Pet cosmetics (`GET/PUT /api/world/mysteries`)
- [x] **Live Gemini AI Mystery Generator** (`POST /api/world/mysteries/generate`): Generates structured, validated solvable mysteries and spawns 3 new clue beacons directly in the 3D world

## 6. Living World Atmosphere, NPCs & Performance
- [x] **8 Articulated Patrolling NPCs** across all 5 regions with dialogue, lore, mystery tips, and live Gemini in-character Q&A (`POST /api/world/npc-chat`)
- [x] **Weather System**: `Sunny`, `Cloudy`, `Rain` (live 3D rain particles), and `Fog`
- [x] **Day/Night Presets**: `Sunrise`, `Day`, `Sunset`, `Night` (dynamic directional sun/moon lighting, sky tint, and glowing streetlamps/windows at dusk/night)
- [x] **Procedural Web Audio Engine** (`src/components/three/worldAudio.ts`): Biome ambient soundscapes, footsteps, build placement chimes, clue discovery chords, mute & volume controls
- [x] **Collision-Aware Third-Person Camera**, Mobile Virtual Joystick, Quality Presets (`Low` / `Balanced` / `High`), and Software WebGL safety pacing

## 7. Honest Boundaries & Future Expansion Roadmap
- [ ] **External High-Poly `.glb` / PBR Texture Packs**: Currently powered by composite procedural Three.js rigs/meshes for zero broken external asset dependencies. Ready to swap with curated `.glb` assets under `public/assets/models/`.
- [ ] **Live Real-Time Multiplayer Presence Server**: No fake simulated online players are rendered. Data schemas (`visibility`, `neighborhoodId`, `RemoteAvatarPresence`) are prepared for a future WebSocket / Firebase / Colyseus sync layer.
- [ ] **Cloud Database Migration**: Currently persisted cleanly to `.zynora-data/*.json` per authenticated Bearer user; ready to migrate to Firestore or PostgreSQL/Cloud SQL whenever requested.
