import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Car,
  Check,
  Crown,
  Download,
  Edit3,
  Gamepad2,
  Globe2,
  Heart,
  Image as ImageIcon,
  Layers,
  MapPin,
  Package,
  Play,
  PlusSquare,
  Shirt,
  Sparkles,
  Trash2,
  UserRound,
  Wand2,
} from 'lucide-react';
import {
  AVATAR_ACCESSORIES,
  AVATAR_BAGS,
  AVATAR_BASE_MODELS,
  AVATAR_BOTTOM_STYLES,
  AVATAR_CATEGORIES,
  AVATAR_GLASSES,
  AVATAR_HATS,
  AVATAR_JACKET_STYLES,
  AVATAR_SHOE_STYLES,
  AVATAR_TOP_STYLES,
  FANTASY_ARCHETYPES,
  PET_SPECIES_MAP,
} from '../data/characterCatalogs';
import { PREMIUM_AVATAR_SKIN_MAP, SKIN_RARITY_STYLES } from '../data/skinCollections';
import { VEHICLE_CATEGORIES, createDefaultVehicleProfile } from '../data/vehicleCatalog';
import { useZynora } from '../context/ZynoraContext';
import { CharacterStudioViewport3D } from '../components/three/CharacterStudioViewport3D';
import { Button } from '../components/ui/Button';
import { Input, Textarea } from '../components/ui/Input';
import { MediaFrame } from '../components/ui/MediaFrame';
import { Modal } from '../components/ui/Modal';
import type { AvatarAnimationId, SavedAvatarSlot } from '../types/characters';
import type { FeedPost } from '../types/zynora';

type ProfileTab = 'creations' | 'saved' | 'library' | 'drafts';

export function ProfilePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    user,
    pet,
    userAvatar,
    aiPet,
    settings,
    vehicleGarage,
    worldProgress,
    posts,
    drafts,
    savedStories,
    savedGames,
    savedImages,
    setActiveStoryId,
    setLaunchGameId,
    updateUserProfile,
    togglePostLike,
    deletePost,
    deleteSavedStory,
    deleteSavedGame,
    deleteSavedImage,
    deleteStudioDraft,
    saveUserAvatarProfile,
  } = useZynora();

  const tabFromUrl = searchParams.get('tab') as ProfileTab | null;
  const validTab =
    tabFromUrl && ['creations', 'saved', 'library', 'drafts'].includes(tabFromUrl)
      ? tabFromUrl
      : 'creations';

  const [activeTab, setActiveTab] = useState<ProfileTab>(validTab);
  const [editOpen, setEditOpen] = useState(false);
  const [selectedPost, setSelectedPost] = useState<FeedPost | null>(null);
  const [avatarAnim, setAvatarAnim] = useState<AvatarAnimationId>(
    userAvatar.animationPreferences.defaultIdle || 'idle'
  );
  const [switchingSlotId, setSwitchingSlotId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    title: string;
    description: string;
    onConfirm: () => void;
  } | null>(null);

  useEffect(() => {
    if (tabFromUrl && ['creations', 'saved', 'library', 'drafts'].includes(tabFromUrl)) {
      setActiveTab(tabFromUrl);
    }
  }, [tabFromUrl]);

  const switchTab = (tab: ProfileTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  const [nameDraft, setNameDraft] = useState(user.displayName);
  const [bioDraft, setBioDraft] = useState(user.bio);
  const [locationDraft, setLocationDraft] = useState(user.location);
  const [nameError, setNameError] = useState<string | undefined>();

  const userCreations = posts.filter(
    (p) => p.authorHandle === user.username || p.authorHandle === 'elenavance'
  );
  const savedCreations = posts.filter((p) => p.bookmarked);
  const libraryCount = savedStories.length + savedGames.length + savedImages.length;

  const openEdit = () => {
    setNameDraft(user.displayName);
    setBioDraft(user.bio);
    setLocationDraft(user.location);
    setNameError(undefined);
    setEditOpen(true);
  };

  const handleSaveProfile = (event: React.FormEvent) => {
    event.preventDefault();
    if (nameDraft.trim().length < 2) {
      setNameError('Display name must be at least 2 characters.');
      return;
    }
    updateUserProfile({
      displayName: nameDraft.trim(),
      bio: bioDraft.trim(),
      location: locationDraft.trim(),
    });
    setEditOpen(false);
  };

  const handleEquipSavedCharacter = async (slot: SavedAvatarSlot) => {
    setSwitchingSlotId(slot.id);
    try {
      await saveUserAvatarProfile({
        ...userAvatar,
        displayName: slot.name,
        category: slot.category,
        modelId: slot.modelId,
        fantasyType: slot.fantasyType,
        facePreset: slot.facePreset,
        equippedSkinId: slot.equippedSkinId ?? null,
        appearance: { ...slot.appearance },
        equippedItems: { ...slot.equippedItems },
        customGlbId: slot.customGlbId,
        customGlbName: slot.customGlbName,
      });
    } finally {
      setSwitchingSlotId(null);
    }
  };

  const activeCategoryMeta =
    AVATAR_CATEGORIES.find((c) => c.id === (userAvatar.category ?? 'female')) ??
    AVATAR_CATEGORIES[1];
  const activeFantasyMeta =
    userAvatar.category === 'fantasy'
      ? FANTASY_ARCHETYPES.find((f) => f.id === userAvatar.fantasyType)
      : null;
  const activeModelMeta =
    AVATAR_BASE_MODELS.find((m) => m.id === userAvatar.modelId) ?? AVATAR_BASE_MODELS[0];
  const activeTopLabel =
    AVATAR_TOP_STYLES.find((t) => t.id === userAvatar.appearance.topStyle)?.name ?? 'Top';
  const activeJacketLabel =
    AVATAR_JACKET_STYLES.find((j) => j.id === userAvatar.appearance.jacketStyle)?.name ?? 'None';
  const activeBottomLabel =
    AVATAR_BOTTOM_STYLES.find((b) => b.id === userAvatar.appearance.bottomStyle)?.name ?? 'Bottoms';
  const activeShoeLabel =
    AVATAR_SHOE_STYLES.find((s) => s.id === userAvatar.appearance.shoeStyle)?.name ?? 'Footwear';
  const equippedExtras = [
    userAvatar.equippedItems.hat !== 'none'
      ? AVATAR_HATS.find((h) => h.id === userAvatar.equippedItems.hat)?.name
      : null,
    userAvatar.equippedItems.glasses !== 'none'
      ? AVATAR_GLASSES.find((g) => g.id === userAvatar.equippedItems.glasses)?.name
      : null,
    userAvatar.equippedItems.accessory !== 'none'
      ? AVATAR_ACCESSORIES.find((a) => a.id === userAvatar.equippedItems.accessory)?.name
      : null,
    userAvatar.equippedItems.bag && userAvatar.equippedItems.bag !== 'none'
      ? AVATAR_BAGS.find((b) => b.id === userAvatar.equippedItems.bag)?.name
      : null,
  ].filter(Boolean) as string[];
  const savedCharacters = userAvatar.savedCharacters ?? [];
  const savedOutfits = userAvatar.savedOutfits ?? [];
  const activeEquippedSkin = userAvatar.equippedSkinId
    ? PREMIUM_AVATAR_SKIN_MAP[userAvatar.equippedSkinId]
    : null;
  const activeVehicleCat = vehicleGarage.selectedCategory ?? 'sports-car';
  const activeVehicleSpec =
    VEHICLE_CATEGORIES.find((v) => v.id === activeVehicleCat) ?? VEHICLE_CATEGORIES[0];
  const activeVehicleCfg =
    vehicleGarage.configs[activeVehicleCat] ?? createDefaultVehicleProfile(activeVehicleCat);

  const displayedPosts = activeTab === 'creations' ? userCreations : savedCreations;

  return (
    <div className="space-y-7">
      {/* Profile Header */}
      <section className="rounded-2xl zynora-surface p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div
              className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br ${user.avatarGradient} flex items-center justify-center font-display text-2xl sm:text-3xl font-semibold text-white shrink-0 shadow-[0_14px_40px_rgba(124,92,255,0.3)]`}
            >
              {user.avatarInitials}
            </div>

            <div className="space-y-2 max-w-xl">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                  {user.displayName}
                </h2>
                <p className="text-sm text-[#8D98B7]">
                  @{user.username} · {user.joinedDate}
                </p>
              </div>
              <p className="text-sm leading-relaxed text-[#C2CCE6]">{user.bio}</p>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#8D98B7]">
                {user.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
                    <span>{user.location}</span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => navigate('/pet')}
                  className="inline-flex items-center gap-1 text-[#A78BFA] hover:text-white transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Companion: {pet.name}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Button variant="secondary" onClick={openEdit}>
              <Edit3 className="w-4 h-4" aria-hidden="true" />
              <span>Edit Profile</span>
            </Button>
            <Button onClick={() => navigate('/create')}>
              <PlusSquare className="w-4 h-4" aria-hidden="true" />
              <span>New Creation</span>
            </Button>
          </div>
        </div>

        {/* Followers & Following Strip */}
        <div className="mt-7 pt-6 border-t border-white/[0.07] grid grid-cols-3 sm:max-w-md gap-6">
          <div>
            <p className="font-display text-xl font-semibold text-white tabular-nums">
              {user.followers.toLocaleString()}
            </p>
            <p className="text-xs text-[#8D98B7]">Followers</p>
          </div>
          <div>
            <p className="font-display text-xl font-semibold text-white tabular-nums">
              {user.following.toLocaleString()}
            </p>
            <p className="text-xs text-[#8D98B7]">Following</p>
          </div>
          <div>
            <p className="font-display text-xl font-semibold text-white tabular-nums">
              {userCreations.length + libraryCount}
            </p>
            <p className="text-xs text-[#8D98B7]">Works</p>
          </div>
        </div>
      </section>

      {/* Character Profile Showcase (Personal 3D Avatar + Independent AI Pet) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Live 3D Personal Avatar Card */}
        <div className="xl:col-span-8 rounded-2xl zynora-surface overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Interactive 3D Avatar Stage */}
            <div className="md:col-span-5 relative min-h-[290px] bg-[#070B19] border-b md:border-b-0 md:border-r border-white/[0.07]">
              <CharacterStudioViewport3D
                mode="avatar"
                avatar={userAvatar}
                avatarAnimation={avatarAnim}
                lightingPreset={userAvatar.category === 'fantasy' ? 'arcane' : 'studio'}
                graphicsQuality={settings.graphics?.quality ?? 'high'}
                shadowsEnabled={settings.graphics?.shadows ?? true}
                reflectionsEnabled={settings.graphics?.reflections ?? true}
                particlesEnabled={settings.graphics?.particleEffects ?? true}
                autoTurntable
                className="w-full h-[290px] md:h-full"
              />
              <div className="absolute bottom-2.5 inset-x-2.5 flex items-center justify-center gap-1 pointer-events-auto">
                {(
                  [
                    { id: 'idle', label: 'Idle' },
                    { id: 'wave', label: 'Wave' },
                    { id: 'greet', label: 'Greet' },
                    { id: 'celebrate', label: 'Cheer' },
                  ] as { id: AvatarAnimationId; label: string }[]
                ).map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => setAvatarAnim(act.id)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer transition-colors ${
                      avatarAnim === act.id
                        ? 'bg-[#22D3EE] text-[#050914] border-[#22D3EE]'
                        : 'bg-[#0A1024]/92 text-[#C8D3EE] border-white/[0.12] hover:text-white'
                    }`}
                  >
                    {act.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Avatar Identity, Outfit Summary & Saved Collection Switcher */}
            <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#22D3EE] flex items-center gap-1.5">
                      <UserRound className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {activeCategoryMeta.title}
                        {activeFantasyMeta ? ` · ${activeFantasyMeta.name}` : ''}
                      </span>
                    </p>
                    <h3 className="font-display text-xl font-semibold text-white truncate mt-0.5">
                      {userAvatar.displayName}
                    </h3>
                    <p className="text-xs text-[#95A0BF] mt-0.5">
                      {activeModelMeta.name} ·{' '}
                      {userAvatar.customGlbName
                        ? `Session GLB: ${userAvatar.customGlbName}`
                        : 'Temporary Procedural 3D Rig'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button size="sm" variant="secondary" onClick={() => navigate('/avatar')}>
                      Avatar Studio
                    </Button>
                    <Button size="sm" onClick={() => navigate('/world')}>
                      <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Enter World</span>
                    </Button>
                  </div>
                </div>

                {/* Current Outfit, Legendary Skin & Equipped Gear Summary */}
                <div className="rounded-xl bg-[#090E20] border border-white/[0.07] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold text-[#C7D2EE] flex items-center gap-1.5">
                      <Shirt className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
                      <span>Equipped Loadout &amp; Gear</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('/inventory')}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#22D3EE] hover:text-[#67E8F9] cursor-pointer"
                    >
                      <Package className="w-3 h-3" aria-hidden="true" />
                      <span>Open Vault</span>
                    </button>
                  </div>
                  {activeEquippedSkin && (
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.04] border border-white/[0.08] px-2.5 py-1.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-white font-medium truncate">
                        <Crown className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" aria-hidden="true" />
                        <span className="truncate">{activeEquippedSkin.name}</span>
                      </span>
                      <span className={`text-[11px] font-medium shrink-0 ${SKIN_RARITY_STYLES[activeEquippedSkin.rarity].text}`}>
                        {activeEquippedSkin.rarity} Skin
                      </span>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#7E89A9]">Top</span>
                      <span className="text-white font-medium truncate">{activeTopLabel}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#7E89A9]">Outerwear</span>
                      <span className="text-white font-medium truncate">{activeJacketLabel}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#7E89A9]">Bottoms</span>
                      <span className="text-white font-medium truncate">{activeBottomLabel}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#7E89A9]">Footwear</span>
                      <span className="text-white font-medium truncate">{activeShoeLabel}</span>
                    </div>
                  </div>
                  {equippedExtras.length > 0 && (
                    <p className="text-[11px] text-[#9AA6C8] pt-1.5 border-t border-white/[0.06] truncate">
                      Accessories: {equippedExtras.join(' · ')}
                    </p>
                  )}
                </div>

                {/* Saved Avatar Collection Switcher */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold text-[#C7D2EE] flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#A78BFA]" aria-hidden="true" />
                      <span>Saved Avatar Presets ({savedCharacters.length})</span>
                    </p>
                    <span className="text-[11px] text-[#7E89A9]">
                      {savedOutfits.length} saved outfits
                    </span>
                  </div>

                  {savedCharacters.length === 0 ? (
                    <p className="text-xs text-[#8D98B7]">
                      Save additional Male, Female, or Fantasy characters in Avatar Studio to switch
                      between them here.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {savedCharacters.slice(0, 6).map((slot) => {
                        const isActive =
                          slot.name === userAvatar.displayName &&
                          slot.category === userAvatar.category &&
                          slot.modelId === userAvatar.modelId;
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            disabled={switchingSlotId === slot.id}
                            onClick={() => handleEquipSavedCharacter(slot)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-[#22D3EE]/15 border-[#22D3EE]/60 text-white'
                                : 'bg-white/[0.04] border-white/[0.09] text-[#C2CCE6] hover:bg-white/[0.09]'
                            }`}
                          >
                            {isActive && <Check className="w-3 h-3 text-[#22D3EE]" />}
                            <span className="font-medium">{slot.name}</span>
                            <span className="text-[10px] font-mono uppercase text-[#8D98B7]">
                              {slot.category}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Independent AI Pet Companion Card with Live 3D Preview */}
        <div className="xl:col-span-4 rounded-2xl zynora-surface overflow-hidden flex flex-col justify-between">
          <div className="h-[190px] w-full bg-[#070B19] border-b border-white/[0.07]">
            <CharacterStudioViewport3D
              mode="pet"
              pet={aiPet}
              petMotion="idle"
              lightingPreset="studio"
              graphicsQuality={settings.graphics?.quality ?? 'high'}
              shadowsEnabled={settings.graphics?.shadows ?? true}
              reflectionsEnabled={settings.graphics?.reflections ?? true}
              particlesEnabled={settings.graphics?.particleEffects ?? true}
              autoTurntable
              className="w-full h-full"
            />
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#A78BFA] inline-flex items-center gap-1.5">
                  <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>AI Pet · Independent Companion</span>
                </p>
                <h3 className="font-display text-lg font-semibold text-white truncate mt-0.5">
                  {aiPet.petName}
                </h3>
                <p className="text-xs text-[#95A0BF]">
                  {PET_SPECIES_MAP[aiPet.species].name} · {aiPet.personality} ·{' '}
                  <span className="capitalize">{aiPet.appearance.surfacePattern ?? 'solid'}</span>
                </p>
              </div>

              <div className="rounded-xl bg-[#090E20] border border-white/[0.07] p-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#7E89A9]">Mood</span>
                  <span className="text-white capitalize">{pet.mood}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#7E89A9]">Aura VFX</span>
                  <span className="text-[#C8D3EE] capitalize">
                    {aiPet.appearance.auraEffect ?? 'none'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                fullWidth
                onClick={() => navigate('/pet-studio')}
              >
                Pet Studio
              </Button>
              <Button size="sm" fullWidth onClick={() => navigate('/pet')}>
                Chat with {aiPet.petName}
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Active Garage Fleet & Explorer Vault Summary Strip */}
      <section className="rounded-2xl zynora-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-[#22D3EE]/12 border border-[#22D3EE]/30 flex items-center justify-center shrink-0">
            <Car className="w-5 h-5 text-[#22D3EE]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-[#8D98B7]">
              3D Vehicle Garage · {VEHICLE_CATEGORIES.length} Classes Synced ·{' '}
              <span className="text-[#22D3EE] font-mono tabular-nums">
                {worldProgress.xp.toLocaleString()} Explorer XP
              </span>
            </p>
            <div className="mt-0.5 flex items-center gap-2">
              <span
                className="w-3 h-3 rounded-full border border-white/25 shrink-0"
                style={{ backgroundColor: activeVehicleCfg.bodyColor }}
              />
              <p className="font-display text-sm font-semibold text-white truncate">
                {activeVehicleCfg.customName || activeVehicleSpec.name}
              </p>
              <span className="text-xs text-[#95A0BF] capitalize hidden sm:inline">
                · {activeVehicleCfg.paintFinish} · {activeVehicleCfg.rimStyle}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button size="sm" variant="secondary" onClick={() => navigate('/inventory')}>
            <Package className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Inventory Vault</span>
          </Button>
          <Button size="sm" onClick={() => navigate('/garage')}>
            <Car className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open 3D Garage</span>
          </Button>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/[0.07] pb-3">
        {(
          [
            { id: 'creations', label: `Creations (${userCreations.length})` },
            { id: 'saved', label: `Saved (${savedCreations.length})` },
            { id: 'library', label: `Content Library (${libraryCount})` },
            { id: 'drafts', label: `Studio Drafts (${drafts.length})` },
          ] as { id: ProfileTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => switchTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#7C5CFF] text-white'
                : 'text-[#9AA5C4] hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Library Tab (Stories, Playable Games, Generated Images) */}
      {activeTab === 'library' && (
        <div className="space-y-7">
          {libraryCount === 0 ? (
            <div className="rounded-2xl zynora-surface p-10 text-center space-y-3">
              <p className="font-display text-base font-semibold text-white">
                Your Content Library is empty
              </p>
              <p className="text-xs text-[#95A0BF]">
                Generate stories, design playable games, or render images in Creative Studios and
                they will appear here.
              </p>
              <Button size="sm" onClick={() => navigate('/create?studio=story')}>
                Open Story Studio
              </Button>
            </div>
          ) : (
            <>
              {savedStories.length > 0 && (
                <section className="space-y-3">
                  <h3 className="font-display text-lg font-semibold text-white flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#22D3EE]" />
                    <span>Stories ({savedStories.length})</span>
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {savedStories.map((story) => (
                      <article
                        key={story.id}
                        className="rounded-2xl zynora-surface p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-1.5">
                          <p className="text-xs text-[#22D3EE]">
                            {story.genre} · {story.chapters.length} chapters
                          </p>
                          <h4 className="font-display text-base font-semibold text-white">
                            {story.title}
                          </h4>
                          <p className="text-xs text-[#9AA5C4] line-clamp-3">
                            {story.synopsis || story.chapters[0]?.content}
                          </p>
                        </div>
                        <div className="flex items-center justify-between pt-3 border-t border-white/[0.07]">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setActiveStoryId(story.id);
                              navigate('/create?studio=story');
                            }}
                          >
                            Open Story
                          </Button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                title: 'Delete Story',
                                description: `Delete "${story.title}" permanently?`,
                                onConfirm: () => {
                                  deleteSavedStory(story.id);
                                  setConfirmDelete(null);
                                },
                              })
                            }
                            aria-label={`Delete ${story.title}`}
                            className="p-2 rounded-lg text-[#7E89A9] hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {savedGames.length > 0 && (
                <section className="space-y-3">
                  <h3 className="font-display text-lg font-semibold text-white flex items-center gap-2">
                    <Gamepad2 className="w-4 h-4 text-[#A78BFA]" />
                    <span>Playable Games ({savedGames.length})</span>
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {savedGames.map((game) => (
                      <article
                        key={game.id}
                        className="rounded-2xl zynora-surface p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-1.5">
                          <p className="text-xs text-[#22D3EE]">
                            {game.genre} · Target {game.targetScore} pts
                          </p>
                          <h4 className="font-display text-base font-semibold text-white">
                            {game.title}
                          </h4>
                          <p className="text-xs text-[#9AA5C4] line-clamp-2">{game.tagline}</p>
                        </div>
                        <div className="flex items-center justify-between pt-3 border-t border-white/[0.07]">
                          <Button
                            size="sm"
                            onClick={() => {
                              setLaunchGameId(game.id);
                              navigate('/play');
                            }}
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Play</span>
                          </Button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                title: 'Delete Game',
                                description: `Delete "${game.title}" from your library?`,
                                onConfirm: () => {
                                  deleteSavedGame(game.id);
                                  setConfirmDelete(null);
                                },
                              })
                            }
                            aria-label={`Delete ${game.title}`}
                            className="p-2 rounded-lg text-[#7E89A9] hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {savedImages.length > 0 && (
                <section className="space-y-3">
                  <h3 className="font-display text-lg font-semibold text-white flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-[#22D3EE]" />
                    <span>Generated Images ({savedImages.length})</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {savedImages.map((img) => (
                      <article
                        key={img.id}
                        className="rounded-2xl zynora-surface overflow-hidden flex flex-col justify-between"
                      >
                        <img
                          src={img.imageDataUrl}
                          alt={img.title}
                          className="w-full aspect-[16/10] object-cover"
                        />
                        <div className="p-4 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate">{img.title}</p>
                            <p className="text-[11px] text-[#8D98B7]">
                              {img.style} · {img.aspectRatio}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <a
                              href={img.imageDataUrl}
                              download={`${img.id}.png`}
                              aria-label="Download image"
                              className="p-2 rounded-lg text-[#9AA5C4] hover:text-white"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  title: 'Delete Image',
                                  description: `Remove "${img.title}" from your library?`,
                                  onConfirm: () => {
                                    deleteSavedImage(img.id);
                                    setConfirmDelete(null);
                                  },
                                })
                              }
                              aria-label="Delete image"
                              className="p-2 rounded-lg text-[#7E89A9] hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {/* Drafts Tab */}
      {activeTab === 'drafts' &&
        (drafts.length === 0 ? (
          <div className="rounded-2xl zynora-surface p-10 text-center space-y-3">
            <p className="font-display text-base font-semibold text-white">No saved drafts</p>
            <p className="text-xs text-[#95A0BF]">
              Save work in progress from any Creative Studio.
            </p>
            <Button size="sm" onClick={() => navigate('/create')}>
              Open Creative Studios
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {drafts.map((draft) => (
              <article key={draft.id} className="rounded-2xl zynora-surface p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs text-[#22D3EE] capitalize">
                    {draft.studio} Studio · {draft.createdAt}
                  </p>
                  <button
                    type="button"
                    onClick={() => deleteStudioDraft(draft.id)}
                    aria-label="Delete draft"
                    className="p-1 text-[#7E89A9] hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <h3 className="font-display text-lg font-semibold text-white">{draft.title}</h3>
                <p className="text-xs leading-relaxed text-[#9AA5C4]">{draft.prompt}</p>
                <p className="text-xs text-[#7E89A9]">{draft.style}</p>
              </article>
            ))}
          </div>
        ))}

      {/* Creations or Saved Posts Tab */}
      {(activeTab === 'creations' || activeTab === 'saved') &&
        (displayedPosts.length === 0 ? (
          <div className="rounded-2xl zynora-surface p-10 text-center space-y-3">
            <p className="font-display text-base font-semibold text-white">Nothing here yet</p>
            <p className="text-xs text-[#95A0BF]">
              {activeTab === 'saved'
                ? 'Bookmark creations across Home or Explore to collect them here.'
                : 'Publish your first creation from Creative Studios.'}
            </p>
            <Button
              size="sm"
              onClick={() => navigate(activeTab === 'saved' ? '/explore' : '/create')}
            >
              {activeTab === 'saved' ? 'Explore Creations' : 'Create Now'}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {displayedPosts.map((post) => (
              <article
                key={post.id}
                className="group rounded-2xl zynora-surface overflow-hidden flex flex-col justify-between"
              >
                <button
                  type="button"
                  onClick={() => setSelectedPost(post)}
                  className="block w-full text-left cursor-pointer"
                >
                  <MediaFrame
                    src={post.mediaUrl}
                    alt={post.title}
                    title={post.title}
                    variant={post.visualVariant}
                    className="aspect-[4/3]"
                    imgClassName="group-hover:scale-[1.03]"
                  />
                  <div className="p-4 space-y-1">
                    <p className="text-xs text-[#22D3EE]">
                      {post.category} · {post.createdAt}
                    </p>
                    <h3 className="font-display text-base font-semibold text-white">
                      {post.title}
                    </h3>
                  </div>
                </button>
                <div className="px-4 pb-4 flex items-center justify-between text-xs text-[#8D98B7]">
                  <span>with {post.petName}</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => togglePostLike(post.id)}
                      className={`inline-flex items-center gap-1 cursor-pointer ${
                        post.likedByMe ? 'text-[#C4B5FD]' : 'hover:text-white'
                      }`}
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${post.likedByMe ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                      <span className="tabular-nums">{post.likes}</span>
                    </button>
                    {activeTab === 'creations' && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            title: 'Delete Post',
                            description: `Remove "${post.title}" from your feed?`,
                            onConfirm: () => {
                              deletePost(post.id);
                              setConfirmDelete(null);
                            },
                          })
                        }
                        aria-label={`Delete ${post.title}`}
                        className="text-[#7E89A9] hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        ))}

      {/* Edit Profile Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Profile"
        description="Updates persist in your browser workspace."
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <Input
            label="Display name"
            value={nameDraft}
            onChange={(e) => {
              setNameDraft(e.target.value);
              if (nameError) setNameError(undefined);
            }}
            error={nameError}
          />
          <Textarea
            label="Bio"
            rows={3}
            value={bioDraft}
            onChange={(e) => setBioDraft(e.target.value)}
          />
          <Input
            label="Location"
            placeholder="Zurich · UTC+1"
            value={locationDraft}
            onChange={(e) => setLocationDraft(e.target.value)}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Profile</Button>
          </div>
        </form>
      </Modal>

      {/* Post Detail Lightbox */}
      <Modal
        open={Boolean(selectedPost)}
        onClose={() => setSelectedPost(null)}
        title={selectedPost?.title ?? ''}
        description={
          selectedPost ? `${selectedPost.category} · with ${selectedPost.petName}` : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {selectedPost && (
          <div className="space-y-4">
            <MediaFrame
              src={selectedPost.mediaUrl}
              alt={selectedPost.title}
              title={selectedPost.title}
              variant={selectedPost.visualVariant}
              className="aspect-[16/10] rounded-xl border border-white/[0.08]"
            />
            <p className="text-sm leading-relaxed text-[#C5CEE8]">{selectedPost.caption}</p>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title={confirmDelete?.title ?? ''}
        description={confirmDelete?.description}
      >
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={() => setConfirmDelete(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => confirmDelete?.onConfirm()}>
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  );
}
