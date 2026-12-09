import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookmarkPlus,
  Check,
  Crown,
  Dices,
  FolderOpen,
  Globe2,
  Heart,
  Layers,
  Lock,
  Pencil,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  Search,
  Shirt,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Undo2,
  Unlock,
  UserCheck,
  UserRound,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CharacterStudioViewport3D,
  type CharacterStudioViewportHandle,
  type StudioCameraFocus,
  type StudioGraphicsQuality,
  type StudioLightingPreset,
} from '../components/three/CharacterStudioViewport3D';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useZynora } from '../context/ZynoraContext';
import {
  AVATAR_ACCESSORIES,
  AVATAR_ANIMATIONS,
  AVATAR_AURA_EFFECTS,
  AVATAR_BAGS,
  AVATAR_BASE_MODELS,
  AVATAR_BOTTOM_STYLES,
  AVATAR_CATEGORIES,
  AVATAR_CLOTHING_COLORS,
  AVATAR_EXPRESSIONS,
  AVATAR_EYEBROW_STYLES,
  AVATAR_EYE_COLORS,
  AVATAR_EYE_STYLES,
  AVATAR_FABRIC_MATERIALS,
  AVATAR_FACE_PRESETS,
  AVATAR_FACIAL_HAIR_STYLES,
  AVATAR_GLASSES,
  AVATAR_GLOVES,
  AVATAR_HAIR_ACCESSORIES,
  AVATAR_HAIR_COLORS,
  AVATAR_HAIR_STYLES,
  AVATAR_HATS,
  AVATAR_JACKET_STYLES,
  AVATAR_LIP_COLORS,
  AVATAR_LIP_STYLES,
  AVATAR_MASKS,
  AVATAR_NOSE_STYLES,
  AVATAR_OUTFIT_PRESETS,
  AVATAR_SHOE_STYLES,
  AVATAR_SKIN_FINISHES,
  AVATAR_SKIN_TONES,
  AVATAR_TOP_STYLES,
  FANTASY_ARCHETYPES,
  STARTER_AVATAR_COSMETICS,
  createDefaultAvatarProfile,
  type CuratedOutfitSpec,
} from '../data/characterCatalogs';
import {
  PREMIUM_AVATAR_SKINS,
  PREMIUM_AVATAR_SKIN_MAP,
  PREMIUM_SKIN_COLLECTIONS,
  SKIN_RARITY_STYLES,
  STARTER_OWNED_SKIN_IDS,
  type PremiumAvatarSkinSpec,
} from '../data/skinCollections';
import {
  DEFAULT_FACE_SLIDERS,
  type AvatarAnimationId,
  type AvatarCategoryId,
  type AvatarFaceSliders,
  type AvatarOutfitPreset,
  type AvatarOutfitStyleTag,
  type AvatarSkinCollectionId,
  type FantasyArchetypeId,
  type SavedAvatarSlot,
  type SkinRarity,
  type UserAvatarProfile,
} from '../types/characters';
import { CHARACTER_MODEL_MANIFEST } from '../world/characterAdapter';

type StudioTab = 'skins' | 'appearance' | 'wardrobe' | 'accessories' | 'outfits' | 'collection';
type StyleFilter = 'All' | AvatarOutfitStyleTag;

const FACE_SLIDER_SPECS: {
  key: keyof AvatarFaceSliders;
  label: string;
  min: number;
  max: number;
}[] = [
  { key: 'jawWidth', label: 'Jaw Width', min: 0.8, max: 1.2 },
  { key: 'cheekboneHeight', label: 'Cheekbones', min: 0.8, max: 1.22 },
  { key: 'chinLength', label: 'Chin Length', min: 0.8, max: 1.22 },
  { key: 'browHeight', label: 'Brow Height', min: 0.8, max: 1.22 },
  { key: 'eyeSize', label: 'Eye Size', min: 0.82, max: 1.24 },
  { key: 'eyeSpacing', label: 'Eye Spacing', min: 0.85, max: 1.16 },
  { key: 'noseLength', label: 'Nose Length', min: 0.82, max: 1.24 },
  { key: 'noseWidth', label: 'Nose Width', min: 0.8, max: 1.24 },
  { key: 'mouthWidth', label: 'Mouth Width', min: 0.8, max: 1.22 },
  { key: 'lipFullness', label: 'Lip Fullness', min: 0.78, max: 1.32 },
  { key: 'shoulderWidth', label: 'Shoulder Width', min: 0.86, max: 1.22 },
  { key: 'heightScale', label: 'Height Scale', min: 0.9, max: 1.12 },
];

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function AvatarStudioPage() {
  const navigate = useNavigate();
  const {
    user,
    userAvatar,
    settings,
    worldProgress,
    saveUserAvatarProfile,
    resetUserAvatarProfile,
    showToast,
  } = useZynora();

  const viewportRef = useRef<CharacterStudioViewportHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [draft, setDraft] = useState<UserAvatarProfile>(userAvatar);
  const [activeTab, setActiveTab] = useState<StudioTab>('skins');
  const [styleFilter, setStyleFilter] = useState<StyleFilter>('All');
  const [wardrobeSearch, setWardrobeSearch] = useState('');
  const [skinCollectionFilter, setSkinCollectionFilter] = useState<'all' | AvatarSkinCollectionId>(
    'all'
  );
  const [skinRarityFilter, setSkinRarityFilter] = useState<'All' | SkinRarity>('All');
  const [skinFavoritesOnly, setSkinFavoritesOnly] = useState(false);
  const [previewSkinId, setPreviewSkinId] = useState<string | null | undefined>(undefined);
  const [cameraFocus, setCameraFocus] = useState<StudioCameraFocus>('full');
  const [lightingPreset, setLightingPreset] = useState<StudioLightingPreset>('portrait');
  const [studioQuality, setStudioQuality] = useState<StudioGraphicsQuality>(
    settings.graphics?.quality ?? 'high'
  );
  const [autoTurntable, setAutoTurntable] = useState(false);
  const [previewAnim, setPreviewAnim] = useState<AvatarAnimationId>(
    userAvatar.animationPreferences.defaultIdle || 'idle'
  );
  const [saving, setSaving] = useState(false);
  const [glbStatus, setGlbStatus] = useState<string | null>(
    userAvatar.customGlbName ? `Bound GLB: ${userAvatar.customGlbName}` : null
  );
  const [rigInfo, setRigInfo] = useState<{
    sourceType: 'procedural' | 'glb';
    summary: string;
    boneCount: number;
    clipNames: string[];
  } | null>(null);

  // Saved Outfits & Saved Character Collection inputs + inline rename state
  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetTag, setNewPresetTag] = useState<AvatarOutfitStyleTag>('Casual');
  const [renamingOutfitId, setRenamingOutfitId] = useState<string | null>(null);
  const [renameOutfitDraft, setRenameOutfitDraft] = useState('');

  const [newCharSlotName, setNewCharSlotName] = useState('');
  const [renamingCharId, setRenamingCharId] = useState<string | null>(null);
  const [renameCharDraft, setRenameCharDraft] = useState('');

  useEffect(() => {
    setDraft(userAvatar);
    setPreviewSkinId(undefined);
  }, [userAvatar]);

  const activeCategory: AvatarCategoryId = draft.category ?? 'female';

  const ownedSet = useMemo(() => {
    const items = new Set<string>(STARTER_AVATAR_COSMETICS);
    for (const key of draft.ownedCosmetics ?? []) items.add(key);
    return items;
  }, [draft.ownedCosmetics]);

  const ownedSkinSet = useMemo(() => {
    const set = new Set<string>(STARTER_OWNED_SKIN_IDS);
    for (const id of draft.ownedSkinIds ?? []) set.add(id);
    return set;
  }, [draft.ownedSkinIds]);

  const favoriteSkinSet = useMemo(
    () => new Set<string>(draft.favoriteSkinIds ?? []),
    [draft.favoriteSkinIds]
  );

  const isUnlocked = (unlockKey?: string) => !unlockKey || ownedSet.has(unlockKey);

  const visibleSkins = useMemo(() => {
    return PREMIUM_AVATAR_SKINS.filter((skin) => {
      if (skinCollectionFilter !== 'all' && skin.collectionId !== skinCollectionFilter) {
        return false;
      }
      if (skinRarityFilter !== 'All' && skin.rarity !== skinRarityFilter) {
        return false;
      }
      if (skinFavoritesOnly && !favoriteSkinSet.has(skin.id)) {
        return false;
      }
      return true;
    });
  }, [skinCollectionFilter, skinRarityFilter, skinFavoritesOnly, favoriteSkinSet]);

  const viewportAvatar = useMemo<UserAvatarProfile>(() => {
    if (previewSkinId === undefined) return draft;
    return { ...draft, equippedSkinId: previewSkinId };
  }, [draft, previewSkinId]);

  const activeDisplayedSkin = viewportAvatar.equippedSkinId
    ? PREMIUM_AVATAR_SKIN_MAP[viewportAvatar.equippedSkinId]
    : null;
  const isPreviewingLockedSkin = Boolean(
    previewSkinId && !ownedSkinSet.has(previewSkinId)
  );

  const searchLower = wardrobeSearch.trim().toLowerCase();

  // Category-aware filtered catalogs
  const visibleFacePresets = useMemo(
    () => AVATAR_FACE_PRESETS.filter((f) => f.categories.includes(activeCategory)),
    [activeCategory]
  );

  const visibleHairStyles = useMemo(
    () => AVATAR_HAIR_STYLES.filter((h) => h.categories.includes(activeCategory)),
    [activeCategory]
  );

  const visibleEyeStyles = useMemo(
    () => AVATAR_EYE_STYLES.filter((e) => e.categories.includes(activeCategory)),
    [activeCategory]
  );

  const filterByCatAndStyle = <
    T extends { name: string; categories: AvatarCategoryId[]; styleTag: AvatarOutfitStyleTag },
  >(
    list: T[]
  ) =>
    list.filter(
      (item) =>
        item.categories.includes(activeCategory) &&
        (styleFilter === 'All' || item.styleTag === styleFilter) &&
        (!searchLower ||
          item.name.toLowerCase().includes(searchLower) ||
          item.styleTag.toLowerCase().includes(searchLower))
    );

  const visibleCuratedOutfits = useMemo(
    () => filterByCatAndStyle(AVATAR_OUTFIT_PRESETS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeCategory, styleFilter, searchLower]
  );
  const visibleTops = useMemo(
    () => filterByCatAndStyle(AVATAR_TOP_STYLES),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeCategory, styleFilter, searchLower]
  );
  const visibleJackets = useMemo(
    () =>
      AVATAR_JACKET_STYLES.filter(
        (j) =>
          j.id === 'none' ||
          (j.categories.includes(activeCategory) &&
            (styleFilter === 'All' || j.styleTag === styleFilter) &&
            (!searchLower ||
              j.name.toLowerCase().includes(searchLower) ||
              j.styleTag.toLowerCase().includes(searchLower)))
      ),
    [activeCategory, styleFilter, searchLower]
  );
  const visibleBottoms = useMemo(
    () => filterByCatAndStyle(AVATAR_BOTTOM_STYLES),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeCategory, styleFilter, searchLower]
  );
  const visibleShoes = useMemo(
    () => filterByCatAndStyle(AVATAR_SHOE_STYLES),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeCategory, styleFilter, searchLower]
  );
  const visibleHats = useMemo(
    () =>
      AVATAR_HATS.filter(
        (h) =>
          h.id === 'none' ||
          (h.categories.includes(activeCategory) &&
            (styleFilter === 'All' || h.styleTag === styleFilter))
      ),
    [activeCategory, styleFilter]
  );
  const visibleGlasses = useMemo(
    () =>
      AVATAR_GLASSES.filter(
        (g) =>
          g.id === 'none' ||
          (g.categories.includes(activeCategory) &&
            (styleFilter === 'All' || g.styleTag === styleFilter))
      ),
    [activeCategory, styleFilter]
  );
  const visibleAccessories = useMemo(
    () =>
      AVATAR_ACCESSORIES.filter(
        (a) =>
          a.id === 'none' ||
          (a.categories.includes(activeCategory) &&
            (styleFilter === 'All' || a.styleTag === styleFilter))
      ),
    [activeCategory, styleFilter]
  );
  const visibleBags = useMemo(
    () =>
      AVATAR_BAGS.filter(
        (b) =>
          b.id === 'none' ||
          (b.categories.includes(activeCategory) &&
            (styleFilter === 'All' || b.styleTag === styleFilter))
      ),
    [activeCategory, styleFilter]
  );

  const expectedModelSlot = useMemo(() => {
    if (activeCategory === 'fantasy') {
      return CHARACTER_MODEL_MANIFEST.find(
        (m) => m.category === 'fantasy' && m.fantasyType === (draft.fantasyType ?? 'elf')
      );
    }
    return CHARACTER_MODEL_MANIFEST.find(
      (m) => m.category === activeCategory && m.id === `${activeCategory}-${draft.modelId}`
    );
  }, [activeCategory, draft.fantasyType, draft.modelId]);

  const updateAppearance = (patch: Partial<UserAvatarProfile['appearance']>) => {
    setDraft((prev) => ({
      ...prev,
      appearance: { ...prev.appearance, ...patch },
    }));
  };

  const updateFaceSlider = (key: keyof AvatarFaceSliders, value: number) => {
    setDraft((prev) => ({
      ...prev,
      appearance: {
        ...prev.appearance,
        faceSliders: {
          ...DEFAULT_FACE_SLIDERS,
          ...(prev.appearance.faceSliders ?? {}),
          [key]: value,
        },
      },
    }));
  };

  const resetFaceSliders = () => {
    updateAppearance({ faceSliders: { ...DEFAULT_FACE_SLIDERS } });
    showToast('Reset facial and body sculpting sliders to neutral.');
  };

  const updateEquipped = (patch: Partial<UserAvatarProfile['equippedItems']>) => {
    setDraft((prev) => ({
      ...prev,
      equippedItems: { ...prev.equippedItems, ...patch },
    }));
  };

  const handleEquipSkin = (skinId: string | null) => {
    setPreviewSkinId(undefined);
    setDraft((prev) => ({
      ...prev,
      equippedSkinId: skinId,
    }));
    if (skinId) {
      const spec = PREMIUM_AVATAR_SKIN_MAP[skinId];
      showToast(`Equipped "${spec?.name ?? skinId}" skin. Click Save Avatar to bring it into Zynora World.`);
    } else {
      showToast('Unequipped Legendary Skin — showing custom modular wardrobe.');
    }
  };

  const handleUnlockSkin = (skin: PremiumAvatarSkinSpec) => {
    if (ownedSkinSet.has(skin.id)) {
      handleEquipSkin(skin.id);
      return;
    }
    if (worldProgress.xp < skin.unlockXpRequired) {
      setPreviewSkinId(skin.id);
      showToast(
        `Previewing "${skin.name}" in 3D. Earn ${skin.unlockXpRequired - worldProgress.xp} more Explorer XP in Zynora World to unlock.`
      );
      return;
    }
    setPreviewSkinId(undefined);
    setDraft((prev) => {
      const nextOwned = Array.from(new Set([...(prev.ownedSkinIds ?? STARTER_OWNED_SKIN_IDS), skin.id]));
      return {
        ...prev,
        ownedSkinIds: nextOwned,
        equippedSkinId: skin.id,
      };
    });
    showToast(`Unlocked & equipped "${skin.name}"! Save Avatar to keep it permanently.`);
  };

  const handleToggleFavoriteSkin = (skinId: string) => {
    setDraft((prev) => {
      const curr = prev.favoriteSkinIds ?? [];
      const next = curr.includes(skinId)
        ? curr.filter((id) => id !== skinId)
        : [...curr, skinId];
      return { ...prev, favoriteSkinIds: next };
    });
  };

  const handleToggleFavoriteOutfit = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      savedOutfits: (prev.savedOutfits ?? []).map((o) =>
        o.id === id ? { ...o, favorite: !o.favorite } : o
      ),
    }));
  };

  const handleSelectCategory = (cat: AvatarCategoryId) => {
    setStyleFilter('All');
    if (cat === 'fantasy') {
      setLightingPreset('arcane');
    } else if (lightingPreset === 'arcane') {
      setLightingPreset('studio');
    }

    setDraft((prev) => {
      if (cat === 'fantasy') {
        const fType = prev.fantasyType ?? 'elf';
        const spec = FANTASY_ARCHETYPES.find((f) => f.id === fType) ?? FANTASY_ARCHETYPES[0];
        return {
          ...prev,
          category: 'fantasy',
          fantasyType: spec.id,
          facePreset: 'mystic',
          appearance: {
            ...prev.appearance,
            skinTone: spec.defaultSkin,
            hairColor: spec.defaultHair,
            hairStyle: spec.defaultHairStyle,
            eyeColor: spec.defaultEye,
            eyeStyle: spec.defaultEyeStyle,
            topStyle: spec.defaultTopStyle,
            topColor: spec.defaultTopColor,
            jacketStyle: spec.defaultJacketStyle,
            jacketColor: spec.defaultJacketColor,
            bottomStyle: spec.defaultBottomStyle,
            bottomColor: spec.defaultBottomColor,
            shoeStyle: spec.defaultShoeStyle,
            shoeColor: spec.defaultShoeColor,
          },
        };
      }
      if (cat === 'male') {
        return {
          ...prev,
          category: 'male',
          fantasyType: undefined,
          facePreset: 'sculpted',
          appearance: {
            ...prev.appearance,
            skinTone:
              prev.category === 'fantasy' || prev.appearance.skinTone === '#6D6AE8'
                ? '#D49A74'
                : prev.appearance.skinTone,
            hairStyle: ['twin-buns', 'braided', 'elf-braids', 'bob-cut', 'curly-volume'].includes(
              prev.appearance.hairStyle
            )
              ? 'short-fade'
              : prev.appearance.hairStyle,
            topStyle: ['dress', 'top', 'arcane-robe', 'runic-armor'].includes(
              prev.appearance.topStyle
            )
              ? 'hoodie'
              : prev.appearance.topStyle,
            bottomStyle: ['pleated', 'skirt', 'robe-hem', 'greaves'].includes(
              prev.appearance.bottomStyle
            )
              ? 'trousers'
              : prev.appearance.bottomStyle,
            shoeStyle: ['heels', 'armored-boots'].includes(prev.appearance.shoeStyle)
              ? 'sneakers'
              : prev.appearance.shoeStyle,
            jacketStyle:
              prev.appearance.jacketStyle === 'royal-mantle'
                ? 'bomber'
                : prev.appearance.jacketStyle,
          },
        };
      }
      return {
        ...prev,
        category: 'female',
        fantasyType: undefined,
        facePreset: 'soft',
        appearance: {
          ...prev.appearance,
          skinTone:
            prev.category === 'fantasy' || prev.appearance.skinTone === '#6D6AE8'
              ? '#E8BC9B'
              : prev.appearance.skinTone,
          facialHair: 'none',
          hairStyle: ['side-part', 'spiky-crest', 'long-swept'].includes(prev.appearance.hairStyle)
            ? 'layered-wave'
            : prev.appearance.hairStyle,
          topStyle: ['arcane-robe', 'runic-armor'].includes(prev.appearance.topStyle)
            ? 'top'
            : prev.appearance.topStyle,
          bottomStyle: ['robe-hem', 'greaves'].includes(prev.appearance.bottomStyle)
            ? 'pleated'
            : prev.appearance.bottomStyle,
          shoeStyle:
            prev.appearance.shoeStyle === 'armored-boots' ? 'sneakers' : prev.appearance.shoeStyle,
          jacketStyle:
            prev.appearance.jacketStyle === 'royal-mantle'
              ? 'bomber'
              : prev.appearance.jacketStyle,
        },
      };
    });
  };

  const handleSelectFantasyType = (fId: FantasyArchetypeId) => {
    const spec = FANTASY_ARCHETYPES.find((f) => f.id === fId) ?? FANTASY_ARCHETYPES[0];
    setDraft((prev) => ({
      ...prev,
      category: 'fantasy',
      fantasyType: spec.id,
      facePreset: 'mystic',
      appearance: {
        ...prev.appearance,
        skinTone: spec.defaultSkin,
        hairColor: spec.defaultHair,
        hairStyle: spec.defaultHairStyle,
        eyeColor: spec.defaultEye,
        eyeStyle: spec.defaultEyeStyle,
        topStyle: spec.defaultTopStyle,
        topColor: spec.defaultTopColor,
        jacketStyle: spec.defaultJacketStyle,
        jacketColor: spec.defaultJacketColor,
        bottomStyle: spec.defaultBottomStyle,
        bottomColor: spec.defaultBottomColor,
        shoeStyle: spec.defaultShoeStyle,
        shoeColor: spec.defaultShoeColor,
      },
    }));
  };

  const handleEquipCuratedOutfit = (preset: CuratedOutfitSpec) => {
    updateAppearance({
      topStyle: preset.topStyle,
      topColor: preset.topColor,
      jacketStyle: preset.jacketStyle,
      jacketColor: preset.jacketColor,
      bottomStyle: preset.bottomStyle,
      bottomColor: preset.bottomColor,
      shoeStyle: preset.shoeStyle,
      shoeColor: preset.shoeColor,
    });
    updateEquipped({
      hat: preset.hat ?? 'none',
      glasses: preset.glasses ?? 'none',
      accessory: preset.accessory ?? 'none',
      bag: preset.bag ?? 'none',
    });
    showToast(`Equipped "${preset.name}" outfit.`);
  };

  const handleRandomize = () => {
    const cat = activeCategory;
    const base = pickRandom(AVATAR_BASE_MODELS);
    const hairPool = AVATAR_HAIR_STYLES.filter((h) => h.categories.includes(cat));
    const eyePool = AVATAR_EYE_STYLES.filter((e) => e.categories.includes(cat));
    const facePool = AVATAR_FACE_PRESETS.filter((f) => f.categories.includes(cat));
    const topPool = AVATAR_TOP_STYLES.filter((t) => t.categories.includes(cat));
    const jacketPool = AVATAR_JACKET_STYLES.filter((j) => j.categories.includes(cat));
    const bottomPool = AVATAR_BOTTOM_STYLES.filter((b) => b.categories.includes(cat));
    const shoePool = AVATAR_SHOE_STYLES.filter((s) => s.categories.includes(cat));
    const hatPool = AVATAR_HATS.filter((h) => h.categories.includes(cat) && isUnlocked(h.unlockKey));
    const glassesPool = AVATAR_GLASSES.filter((g) => g.categories.includes(cat));
    const accPool = AVATAR_ACCESSORIES.filter(
      (a) => a.categories.includes(cat) && isUnlocked(a.unlockKey)
    );
    const bagPool = AVATAR_BAGS.filter((b) => b.categories.includes(cat) && isUnlocked(b.unlockKey));
    const skinPool = cat === 'fantasy' ? AVATAR_SKIN_TONES : AVATAR_SKIN_TONES.slice(0, 6);

    const fantasyChoice = cat === 'fantasy' ? pickRandom(FANTASY_ARCHETYPES).id : undefined;

    setDraft((prev) => ({
      ...prev,
      fantasyType: fantasyChoice,
      facePreset: pickRandom(facePool).id,
      modelId: base.id,
      appearance: {
        skinTone: pickRandom(skinPool).hex,
        hairStyle: pickRandom(hairPool).id,
        hairColor: pickRandom(AVATAR_HAIR_COLORS).hex,
        eyeColor: pickRandom(AVATAR_EYE_COLORS).hex,
        eyeStyle: pickRandom(eyePool).id,
        eyebrowStyle: pickRandom(AVATAR_EYEBROW_STYLES).id,
        noseStyle: pickRandom(AVATAR_NOSE_STYLES).id,
        facialHair: cat === 'male' ? pickRandom(AVATAR_FACIAL_HAIR_STYLES).id : 'none',
        hairAccessory: cat === 'female' ? pickRandom(AVATAR_HAIR_ACCESSORIES).id : 'none',
        proportionScale: Number((0.94 + Math.random() * 0.12).toFixed(2)),
        expression: pickRandom(AVATAR_EXPRESSIONS).id,
        topStyle: pickRandom(topPool).id,
        topColor: pickRandom(AVATAR_CLOTHING_COLORS).hex,
        jacketStyle: pickRandom(jacketPool).id,
        jacketColor: pickRandom(AVATAR_CLOTHING_COLORS).hex,
        bottomStyle: pickRandom(bottomPool).id,
        bottomColor: pickRandom(AVATAR_CLOTHING_COLORS).hex,
        shoeStyle: pickRandom(shoePool).id,
        shoeColor: pickRandom(AVATAR_CLOTHING_COLORS).hex,
      },
      equippedItems: {
        hat: pickRandom(hatPool).id,
        glasses: pickRandom(glassesPool).id,
        accessory: pickRandom(accPool).id,
        bag: pickRandom(bagPool).id,
      },
    }));
    showToast(`Randomized ${cat} character look. Click Save Avatar to keep it.`);
  };

  // Saved Outfits CRUD (Create, Equip, Rename, Delete)
  const handleSavePreset = () => {
    const label = newPresetName.trim() || `${activeCategory} Look #${(draft.savedOutfits?.length ?? 0) + 1}`;
    const preset: AvatarOutfitPreset = {
      id: `outfit_${Date.now()}`,
      name: label,
      category: activeCategory,
      styleTag: newPresetTag,
      equippedSkinId: draft.equippedSkinId ?? null,
      appearance: { ...draft.appearance },
      equippedItems: { ...draft.equippedItems },
      createdAt: new Date().toISOString(),
    };
    const nextOutfits = [preset, ...(draft.savedOutfits ?? [])].slice(0, 16);
    setDraft((prev) => ({ ...prev, savedOutfits: nextOutfits }));
    setNewPresetName('');
    showToast(`Saved outfit "${label}". Click Save Avatar to persist.`);
  };

  const handleEquipPreset = (preset: AvatarOutfitPreset) => {
    setPreviewSkinId(undefined);
    setDraft((prev) => ({
      ...prev,
      equippedSkinId: preset.equippedSkinId ?? null,
      appearance: { ...prev.appearance, ...preset.appearance },
      equippedItems: { ...prev.equippedItems, ...preset.equippedItems },
    }));
    showToast(`Equipped outfit "${preset.name}".`);
  };

  const handleConfirmRenameOutfit = (id: string) => {
    const clean = renameOutfitDraft.trim();
    if (!clean) {
      setRenamingOutfitId(null);
      return;
    }
    setDraft((prev) => ({
      ...prev,
      savedOutfits: (prev.savedOutfits ?? []).map((o) =>
        o.id === id ? { ...o, name: clean.slice(0, 40) } : o
      ),
    }));
    setRenamingOutfitId(null);
    showToast(`Renamed outfit to "${clean}".`);
  };

  const handleDeletePreset = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      savedOutfits: (prev.savedOutfits ?? []).filter((o) => o.id !== id),
    }));
  };

  // Saved Character Collection CRUD (Create, Switch, Rename, Delete)
  const handleSaveCharacterSlot = () => {
    const label =
      newCharSlotName.trim() ||
      `${draft.displayName || 'Character'} (${activeCategory})`;
    const slot: SavedAvatarSlot = {
      id: `char_${Date.now()}`,
      name: label,
      category: activeCategory,
      fantasyType: draft.fantasyType,
      facePreset: draft.facePreset,
      modelId: draft.modelId,
      equippedSkinId: draft.equippedSkinId ?? null,
      customGlbId: draft.customGlbId,
      customGlbName: draft.customGlbName,
      appearance: { ...draft.appearance },
      equippedItems: { ...draft.equippedItems },
      createdAt: new Date().toISOString(),
    };
    setDraft((prev) => ({
      ...prev,
      savedCharacters: [slot, ...(prev.savedCharacters ?? [])].slice(0, 10),
    }));
    setNewCharSlotName('');
    showToast(`Added "${label}" to your Saved Avatar Collection.`);
  };

  const handleLoadCharacterSlot = (slot: SavedAvatarSlot) => {
    setPreviewSkinId(undefined);
    setDraft((prev) => ({
      ...prev,
      displayName: slot.name,
      category: slot.category,
      fantasyType: slot.fantasyType,
      facePreset: slot.facePreset,
      modelId: slot.modelId,
      equippedSkinId: slot.equippedSkinId ?? null,
      customGlbId: slot.customGlbId,
      customGlbName: slot.customGlbName,
      appearance: { ...slot.appearance },
      equippedItems: { ...slot.equippedItems },
    }));
    setGlbStatus(slot.customGlbName ? `Bound GLB: ${slot.customGlbName}` : null);
    showToast(`Switched active avatar to "${slot.name}".`);
  };

  const handleConfirmRenameChar = (id: string) => {
    const clean = renameCharDraft.trim();
    if (!clean) {
      setRenamingCharId(null);
      return;
    }
    setDraft((prev) => ({
      ...prev,
      savedCharacters: (prev.savedCharacters ?? []).map((c) =>
        c.id === id ? { ...c, name: clean.slice(0, 40) } : c
      ),
    }));
    setRenamingCharId(null);
  };

  const handleDeleteCharacterSlot = (slotId: string) => {
    setDraft((prev) => ({
      ...prev,
      savedCharacters: (prev.savedCharacters ?? []).filter((c) => c.id !== slotId),
    }));
  };

  const handleReset = async () => {
    const fresh = createDefaultAvatarProfile(userAvatar.userId, user.displayName);
    setDraft(fresh);
    setGlbStatus(null);
    await resetUserAvatarProfile();
  };

  const handleSave = async (launchWorldAfter = false) => {
    setSaving(true);
    try {
      await saveUserAvatarProfile({
        ...draft,
        displayName: draft.displayName.trim() || user.displayName,
      });
      if (launchWorldAfter) {
        navigate('/world');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleGlbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const cached = await viewportRef.current?.loadCustomGlb(file);
      if (cached) {
        setDraft((prev) => ({
          ...prev,
          customGlbId: cached.id,
          customGlbName: cached.fileName,
        }));
        showToast(
          `Loaded "${cached.fileName}" (${cached.boneCount} bones, ${cached.clipNames.length} clips). Save Avatar to play as it in Zynora World.`
        );
      }
    } catch {
      showToast('Could not parse that GLB/GLTF file. Ensure it is a valid binary .glb or .gltf asset.');
    } finally {
      e.target.value = '';
    }
  };

  const handleClearGlb = () => {
    viewportRef.current?.clearCustomGlb();
    setDraft((prev) => ({ ...prev, customGlbId: undefined, customGlbName: undefined }));
    setGlbStatus(null);
    showToast('Restored customizable procedural character rig.');
  };

  const handleFocusChange = (focus: StudioCameraFocus) => {
    setCameraFocus(focus);
    viewportRef.current?.setCameraFocus(focus);
  };

  const locomotionAnims = AVATAR_ANIMATIONS.filter((a) => a.group === 'Locomotion');
  const socialAnims = AVATAR_ANIMATIONS.filter((a) => a.group === 'Social');

  const equippedSummary = [
    {
      label: 'Outerwear',
      value: AVATAR_JACKET_STYLES.find((j) => j.id === draft.appearance.jacketStyle)?.name ?? 'None',
      isNone: draft.appearance.jacketStyle === 'none',
      onUnequip: () => updateAppearance({ jacketStyle: 'none' }),
    },
    {
      label: 'Headwear',
      value: AVATAR_HATS.find((h) => h.id === draft.equippedItems.hat)?.name ?? 'None',
      isNone: draft.equippedItems.hat === 'none',
      onUnequip: () => updateEquipped({ hat: 'none' }),
    },
    {
      label: 'Eyewear',
      value: AVATAR_GLASSES.find((g) => g.id === draft.equippedItems.glasses)?.name ?? 'None',
      isNone: draft.equippedItems.glasses === 'none',
      onUnequip: () => updateEquipped({ glasses: 'none' }),
    },
    {
      label: 'Accessory',
      value: AVATAR_ACCESSORIES.find((a) => a.id === draft.equippedItems.accessory)?.name ?? 'None',
      isNone: draft.equippedItems.accessory === 'none',
      onUnequip: () => updateEquipped({ accessory: 'none' }),
    },
    {
      label: 'Bag / Gear',
      value: AVATAR_BAGS.find((b) => b.id === (draft.equippedItems.bag ?? 'none'))?.name ?? 'None',
      isNone: (draft.equippedItems.bag ?? 'none') === 'none',
      onUnequip: () => updateEquipped({ bag: 'none' }),
    },
    {
      label: 'Gloves',
      value: AVATAR_GLOVES.find((g) => g.id === (draft.equippedItems.gloves ?? 'none'))?.name ?? 'None',
      isNone: (draft.equippedItems.gloves ?? 'none') === 'none',
      onUnequip: () => updateEquipped({ gloves: 'none' }),
    },
    {
      label: 'Face Mask',
      value: AVATAR_MASKS.find((m) => m.id === (draft.equippedItems.mask ?? 'none'))?.name ?? 'None',
      isNone: (draft.equippedItems.mask ?? 'none') === 'none',
      onUnequip: () => updateEquipped({ mask: 'none' }),
    },
    {
      label: 'Aura VFX',
      value:
        AVATAR_AURA_EFFECTS.find((a) => a.id === (draft.equippedItems.auraEffect ?? 'none'))?.name ??
        'None',
      isNone: (draft.equippedItems.auraEffect ?? 'none') === 'none',
      onUnequip: () => updateEquipped({ auraEffect: 'none' }),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Studio Command Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#22D3EE]">
            Zynora Character Forge · Playable 3D Avatar System
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
            Avatar Creation Studio
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleRandomize}>
            <Dices className="w-4 h-4" aria-hidden="true" />
            <span>Randomize</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void handleReset()}>
            <Undo2 className="w-4 h-4" aria-hidden="true" />
            <span>Reset</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void handleSave(false)} disabled={saving}>
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? 'Saving...' : 'Save Avatar'}</span>
          </Button>
          <Button size="sm" onClick={() => void handleSave(true)} disabled={saving}>
            <Globe2 className="w-4 h-4" aria-hidden="true" />
            <span>Save &amp; Enter World</span>
          </Button>
        </div>
      </div>

      {/* Three Primary Playable Categories (Male / Female / Fantasy) */}
      <section aria-label="Avatar Character Categories" className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {AVATAR_CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleSelectCategory(cat.id)}
              className={`group relative rounded-2xl p-4 text-left transition-all border cursor-pointer bg-gradient-to-br ${cat.gradientClass} ${
                isActive
                  ? 'border-[#22D3EE] shadow-[0_0_28px_rgba(34,211,238,0.2)]'
                  : 'border-white/[0.1] hover:border-white/[0.25]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center border border-white/15 shrink-0"
                    style={{ backgroundColor: `${cat.accentHex}22`, color: cat.accentHex }}
                  >
                    {cat.id === 'fantasy' ? (
                      <Wand2 className="w-4 h-4" />
                    ) : cat.id === 'female' ? (
                      <Sparkles className="w-4 h-4" />
                    ) : (
                      <UserRound className="w-4 h-4" />
                    )}
                  </span>
                  <div>
                    <p className="font-display text-sm font-semibold text-white">{cat.title}</p>
                    <p className="text-[11px] text-[#A2B0D1] line-clamp-1">{cat.tagline}</p>
                  </div>
                </div>
                {isActive && (
                  <span className="px-2 py-0.5 rounded-md bg-[#22D3EE]/20 border border-[#22D3EE]/50 text-[10px] font-semibold text-[#67E8F9] shrink-0">
                    Active
                  </span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {cat.highlights.map((h) => (
                  <span
                    key={h}
                    className="px-2 py-0.5 rounded-md bg-black/30 border border-white/[0.08] text-[10px] text-[#C8D3EC]"
                  >
                    {h}
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </section>

      {/* Main Split: Hero 3D Viewport + Modular Customization Panels */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT: Hero 3D Turntable Stage */}
        <section className="xl:col-span-7 rounded-2xl zynora-surface overflow-hidden">
          {/* Viewport Top Control Bar */}
          <div className="px-4 py-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display text-sm font-semibold text-white truncate">
                {draft.displayName}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.1] text-[10px] font-medium text-[#C5D0EC] capitalize">
                {activeCategory}
                {activeCategory === 'fantasy' && draft.fantasyType
                  ? ` · ${FANTASY_ARCHETYPES.find((f) => f.id === draft.fantasyType)?.name ?? draft.fantasyType}`
                  : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Camera Focus & Angle Presets */}
              <div className="flex items-center rounded-lg bg-white/[0.04] border border-white/[0.08] p-0.5">
                {(
                  [
                    { id: 'full', label: 'Full' },
                    { id: 'front', label: 'Front' },
                    { id: 'side-left', label: 'Left' },
                    { id: 'side-right', label: 'Right' },
                    { id: 'back', label: 'Back' },
                    { id: 'portrait', label: 'Face' },
                    { id: 'outfit', label: 'Outfit' },
                    { id: 'footwear', label: 'Shoes' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleFocusChange(f.id)}
                    className={`px-2 py-1 rounded-md text-[10px] font-medium cursor-pointer transition-colors ${
                      cameraFocus === f.id
                        ? 'bg-[#7C5CFF] text-white'
                        : 'text-[#A6B2D1] hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Photographic & Environmental Studio Lighting (8 Presets) */}
              <div className="flex flex-wrap items-center rounded-lg bg-white/[0.04] border border-white/[0.08] p-0.5">
                {(
                  [
                    { id: 'portrait', label: 'Portrait' },
                    { id: 'studio', label: 'Studio' },
                    { id: 'golden', label: 'Golden' },
                    { id: 'noir', label: 'Noir' },
                    { id: 'gallery', label: 'Gallery' },
                    { id: 'valley', label: 'Valley' },
                    { id: 'arcane', label: 'Arcane' },
                    { id: 'cyber', label: 'Cyber' },
                  ] as const
                ).map((lp) => (
                  <button
                    key={lp.id}
                    type="button"
                    onClick={() => setLightingPreset(lp.id)}
                    title={`Lighting: ${lp.label}`}
                    className={`px-2 py-1 rounded-md text-[10px] font-medium cursor-pointer transition-colors inline-flex items-center gap-1 ${
                      lightingPreset === lp.id
                        ? 'bg-[#22D3EE]/25 text-[#67E8F9]'
                        : 'text-[#A6B2D1] hover:text-white'
                    }`}
                  >
                    <Sun className="w-2.5 h-2.5" />
                    <span>{lp.label}</span>
                  </button>
                ))}
              </div>

              {/* Rotation & Zoom */}
              <button
                type="button"
                onClick={() => viewportRef.current?.rotateBy(-Math.PI / 4)}
                aria-label="Rotate left"
                title="Rotate Left"
                className="h-7 w-7 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[#D8DFF2] hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => viewportRef.current?.rotateBy(Math.PI / 4)}
                aria-label="Rotate right"
                title="Rotate Right"
                className="h-7 w-7 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[#D8DFF2] hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setAutoTurntable((v) => !v)}
                aria-label="Toggle turntable spin"
                title="Turntable Spin"
                className={`h-7 px-2 rounded-lg border text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                  autoTurntable
                    ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-[#67E8F9]'
                    : 'bg-white/[0.05] border-white/[0.1] text-[#C5CEE8]'
                }`}
              >
                <RefreshCw className="w-3 h-3" />
                <span>Spin</span>
              </button>
              <button
                type="button"
                onClick={() => viewportRef.current?.zoomBy(-0.4)}
                aria-label="Zoom in"
                title="Zoom In"
                className="h-7 w-7 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[#D8DFF2] hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => viewportRef.current?.zoomBy(0.4)}
                aria-label="Zoom out"
                title="Zoom Out"
                className="h-7 w-7 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[#D8DFF2] hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCameraFocus('full');
                  viewportRef.current?.resetCamera();
                }}
                className="h-7 px-2 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[10px] font-medium text-[#C5CEE8] hover:text-white cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>

          {activeDisplayedSkin && (
            <div className="px-4 py-2 bg-[#101630] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Crown className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" />
                <span className="font-semibold text-white truncate">
                  {activeDisplayedSkin.name}
                </span>
                <span className={`text-[10px] font-semibold ${SKIN_RARITY_STYLES[activeDisplayedSkin.rarity].text}`}>
                  {activeDisplayedSkin.rarity}
                </span>
                {isPreviewingLockedSkin && (
                  <span className="text-[10px] text-amber-300">
                    · Live 3D Preview ({worldProgress.xp}/{activeDisplayedSkin.unlockXpRequired} XP)
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {isPreviewingLockedSkin ? (
                  <>
                    {worldProgress.xp >= activeDisplayedSkin.unlockXpRequired && (
                      <button
                        type="button"
                        onClick={() => handleUnlockSkin(activeDisplayedSkin)}
                        className="px-2.5 py-1 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-semibold text-emerald-200 cursor-pointer"
                      >
                        Unlock Now
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPreviewSkinId(undefined)}
                      className="px-2.5 py-1 rounded-md bg-white/[0.07] text-[10px] font-medium text-[#CBD5E1] hover:text-white cursor-pointer"
                    >
                      Exit Preview
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleEquipSkin(null)}
                    className="px-2.5 py-1 rounded-md bg-white/[0.07] text-[10px] font-medium text-[#CBD5E1] hover:text-rose-200 cursor-pointer"
                  >
                    Unequip Skin
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Interactive 3D Viewport */}
          <CharacterStudioViewport3D
            ref={viewportRef}
            mode="avatar"
            avatar={viewportAvatar}
            avatarAnimation={previewAnim}
            avatarExpression={viewportAvatar.appearance.expression}
            lightingPreset={lightingPreset}
            autoTurntable={autoTurntable}
            graphicsQuality={studioQuality}
            shadowsEnabled={settings.graphics?.shadows ?? true}
            reflectionsEnabled={settings.graphics?.reflections ?? true}
            particlesEnabled={settings.graphics?.particleEffects ?? true}
            onGlbStatusChange={setGlbStatus}
            onRigInfoChange={setRigInfo}
            className="h-[480px] sm:h-[560px] w-full"
          />

          {/* Animation Preview Console (12 Animations: Locomotion + Social) */}
          <div className="px-4 py-3.5 border-t border-white/[0.08] space-y-3 bg-[#090D1C]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-white">Animation Preview</span>
                <span className="text-[11px] text-[#7E8BB0]">
                  ({AVATAR_ANIMATIONS.length} smoothly blended states)
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".glb,.gltf"
                  onChange={handleGlbUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg bg-[#22D3EE]/15 border border-[#22D3EE]/40 text-[11px] font-medium text-[#67E8F9] hover:bg-[#22D3EE]/25 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Load Custom .GLB</span>
                </button>
                {(glbStatus || draft.customGlbId) && (
                  <button
                    type="button"
                    onClick={handleClearGlb}
                    className="px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-400/35 text-[11px] font-medium text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                  >
                    Restore Procedural Rig
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#7E8BB0] w-20 shrink-0">
                  Locomotion
                </span>
                {locomotionAnims.map((anim) => (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => setPreviewAnim(anim.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      previewAnim === anim.id
                        ? 'bg-[#7C5CFF] text-white'
                        : 'bg-white/[0.04] border border-white/[0.08] text-[#B6C0DC] hover:text-white'
                    }`}
                  >
                    {anim.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#7E8BB0] w-20 shrink-0">
                  Emotes
                </span>
                {socialAnims.map((anim) => (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => setPreviewAnim(anim.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      previewAnim === anim.id
                        ? 'bg-[#22D3EE] text-[#06101F] font-semibold'
                        : 'bg-white/[0.04] border border-white/[0.08] text-[#B6C0DC] hover:text-white'
                    }`}
                  >
                    {anim.label}
                  </button>
                ))}
              </div>

              {/* Live Facial Expression Bar (11 smoothly blended expressions without mesh rebuild) */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/[0.06]">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#7E8BB0] w-20 shrink-0">
                  Expressions
                </span>
                {AVATAR_EXPRESSIONS.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      updateAppearance({ expression: ex.id });
                      if (cameraFocus !== 'portrait') {
                        handleFocusChange('portrait');
                      }
                    }}
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      draft.appearance.expression === ex.id
                        ? 'bg-emerald-400 text-[#041410] font-semibold'
                        : 'bg-white/[0.04] border border-white/[0.08] text-[#B6C0DC] hover:text-white'
                    }`}
                  >
                    {ex.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Honest 3D Model / Rig Status Strip + Inline Studio Graphics Quality */}
            <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8390B5]">
              <span>
                {rigInfo
                  ? `${rigInfo.summary} · ${rigInfo.boneCount} joints`
                  : `Upgraded procedural character rig active`}
              </span>
              <div className="flex items-center gap-2">
                <div className="flex items-center rounded-md bg-white/[0.04] border border-white/[0.08] p-0.5">
                  {(['low', 'medium', 'high', 'ultra'] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setStudioQuality(q)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium uppercase cursor-pointer ${
                        studioQuality === q
                          ? 'bg-[#7C5CFF] text-white'
                          : 'text-[#8E99B8] hover:text-white'
                      }`}
                    >
                      {q === 'medium' ? 'Med' : q}
                    </button>
                  ))}
                </div>
                {expectedModelSlot && rigInfo?.sourceType !== 'glb' && (
                  <span className="font-mono text-[10px] text-[#6B789E] hidden md:inline">
                    GLB Slot: {expectedModelSlot.expectedGlbPath}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT: Modular Customization & Wardrobe Console */}
        <section className="xl:col-span-5 rounded-2xl zynora-surface overflow-hidden">
          <div className="p-2 border-b border-white/[0.08] grid grid-cols-6 gap-1 bg-white/[0.02]">
            {(
              [
                { id: 'skins', label: 'Skins' },
                { id: 'appearance', label: 'Face' },
                { id: 'wardrobe', label: 'Outfits' },
                { id: 'accessories', label: 'Gear' },
                { id: 'outfits', label: 'Saved' },
                { id: 'collection', label: 'Roster' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-2 px-1 rounded-xl text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-[#7C5CFF] text-white'
                    : 'text-[#9BA6C5] hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-5 space-y-5 max-h-[660px] overflow-y-auto">
            {/* ==============================================================
                TAB 0: 10 LEGENDARY SKIN COLLECTIONS (20 BESPOKE 3D SKINS)
               ============================================================== */}
            {activeTab === 'skins' && (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#111734] border border-white/[0.09] p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-white">
                      10 Legendary Skin Collections ({ownedSkinSet.size}/{PREMIUM_AVATAR_SKINS.length} Owned)
                    </p>
                    <p className="text-[11px] text-[#9BA6C5]">
                      Explorer XP: <span className="font-mono text-[#22D3EE]">{worldProgress.xp} XP</span> · Click any skin for Live 3D Preview.
                    </p>
                  </div>
                  {draft.equippedSkinId && (
                    <button
                      type="button"
                      onClick={() => handleEquipSkin(null)}
                      className="px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/[0.12] text-[11px] text-[#D8DFF2] hover:text-white cursor-pointer"
                    >
                      Use Custom Wardrobe
                    </button>
                  )}
                </div>

                {/* Collection Filter */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSkinCollectionFilter('all')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-medium cursor-pointer ${
                      skinCollectionFilter === 'all'
                        ? 'bg-[#22D3EE] text-[#06101F] font-semibold'
                        : 'bg-white/[0.04] border border-white/[0.08] text-[#A8B4D4] hover:text-white'
                    }`}
                  >
                    All 10
                  </button>
                  {PREMIUM_SKIN_COLLECTIONS.map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => setSkinCollectionFilter(col.id)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-medium cursor-pointer ${
                        skinCollectionFilter === col.id
                          ? 'bg-[#7C5CFF] text-white'
                          : 'bg-white/[0.04] border border-white/[0.08] text-[#A8B4D4] hover:text-white'
                      }`}
                    >
                      {col.name.replace(' Collection', '')}
                    </button>
                  ))}
                </div>

                {/* Rarity & Favorites Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1">
                    {(['All', 'Common', 'Rare', 'Epic', 'Legendary', 'Mythic'] as const).map(
                      (r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setSkinRarityFilter(r)}
                          className={`px-2 py-1 rounded-md text-[10px] font-medium cursor-pointer ${
                            skinRarityFilter === r
                              ? 'bg-white/15 text-white border border-white/25'
                              : 'bg-white/[0.03] text-[#9BA6C5] hover:text-white'
                          }`}
                        >
                          {r}
                        </button>
                      )
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSkinFavoritesOnly((v) => !v)}
                    className={`px-2.5 py-1 rounded-md text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer border ${
                      skinFavoritesOnly
                        ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                        : 'bg-white/[0.03] border-white/[0.08] text-[#A8B4D4]'
                    }`}
                  >
                    <Heart className="w-3 h-3" />
                    <span>Favorites ({favoriteSkinSet.size})</span>
                  </button>
                </div>

                {/* Skin Cards */}
                <div className="space-y-2.5">
                  {visibleSkins.length === 0 ? (
                    <p className="text-xs text-[#8E99B8] py-4 text-center">
                      No skins match the current filters.
                    </p>
                  ) : (
                    visibleSkins.map((skin) => {
                      const owned = ownedSkinSet.has(skin.id);
                      const equipped = draft.equippedSkinId === skin.id;
                      const previewing = previewSkinId === skin.id;
                      const canUnlock = !owned && worldProgress.xp >= skin.unlockXpRequired;
                      const fav = favoriteSkinSet.has(skin.id);
                      const rarityStyle = SKIN_RARITY_STYLES[skin.rarity];

                      return (
                        <div
                          key={skin.id}
                          onClick={() =>
                            owned ? handleEquipSkin(skin.id) : setPreviewSkinId(skin.id)
                          }
                          className={`p-3 rounded-xl border transition-all cursor-pointer ${
                            equipped
                              ? 'bg-[#171E3E] border-[#22D3EE] ring-1 ring-[#22D3EE]/40'
                              : previewing
                                ? 'bg-[#1A1638] border-[#F59E0B]'
                                : `bg-white/[0.03] ${rarityStyle.border} hover:bg-white/[0.06]`
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-9 h-9 rounded-lg border border-white/20 shrink-0"
                                style={{
                                  background: `linear-gradient(135deg, ${skin.primaryHex} 0%, ${skin.accentHex} 60%, ${skin.emissiveHex} 100%)`,
                                }}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="text-xs font-semibold text-white truncate">
                                    {skin.name}
                                  </p>
                                  <span className={`text-[10px] font-semibold ${rarityStyle.text}`}>
                                    {skin.rarity}
                                  </span>
                                </div>
                                <p className="text-[10px] text-[#9BA6C5] line-clamp-1">
                                  {skin.details.join(' · ')}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              aria-label={`Favorite ${skin.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleFavoriteSkin(skin.id);
                              }}
                              className={`p-1.5 rounded-lg cursor-pointer ${
                                fav
                                  ? 'text-rose-400 bg-rose-500/15'
                                  : 'text-[#7E89A9] hover:text-white'
                              }`}
                            >
                              <Heart className={`w-3.5 h-3.5 ${fav ? 'fill-current' : ''}`} />
                            </button>
                          </div>

                          <p className="mt-2 text-[11px] text-[#B6C0DC] leading-snug">
                            {skin.description}
                          </p>

                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <span className="text-[10px] text-[#8390B5]">
                              {owned ? 'Owned · Ready in World' : skin.unlockRequirementLabel}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {owned ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleEquipSkin(equipped ? null : skin.id);
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                                    equipped
                                      ? 'bg-[#22D3EE]/20 text-[#67E8F9] border border-[#22D3EE]/40'
                                      : 'bg-[#7C5CFF] text-white'
                                  }`}
                                >
                                  {equipped ? 'Equipped (Remove)' : 'Equip Skin'}
                                </button>
                              ) : canUnlock ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleUnlockSkin(skin);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-semibold text-emerald-200 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Unlock className="w-3 h-3" />
                                  <span>Unlock ({skin.unlockXpRequired} XP)</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPreviewSkinId(previewing ? undefined : skin.id);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/35 text-[10px] font-semibold text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Lock className="w-3 h-3" />
                                  <span>{previewing ? 'Previewing 3D' : 'Preview 3D'}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* ==============================================================
                TAB 1: FACE, SPECIES, PROPORTIONS, FACIAL HAIR & HAIRSTYLES
               ============================================================== */}
            {activeTab === 'appearance' && (
              <>
                {activeCategory === 'fantasy' && (
                  <div className="space-y-2.5 p-3.5 rounded-xl bg-[#131838] border border-[#7C5CFF]/40">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-[#22D3EE] flex items-center gap-1.5">
                        <Crown className="w-3.5 h-3.5" />
                        <span>Fantasy Species &amp; Custom Rigs ({FANTASY_ARCHETYPES.length})</span>
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {FANTASY_ARCHETYPES.map((arch) => {
                        const selected = (draft.fantasyType ?? 'elf') === arch.id;
                        return (
                          <button
                            key={arch.id}
                            type="button"
                            onClick={() => handleSelectFantasyType(arch.id)}
                            className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#7C5CFF]/30 border-[#22D3EE]'
                                : 'bg-white/[0.03] border-white/[0.08] hover:border-white/[0.22]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <p className="text-xs font-semibold text-white">{arch.name}</p>
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: arch.accentGlow }}
                              />
                            </div>
                            <p className="text-[10px] text-[#22D3EE]/90">{arch.speciesClass}</p>
                            <p className="mt-0.5 text-[10px] text-[#9BA6C5] leading-snug">
                              {arch.traits}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Body Build & Proportion Scale */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">Body Proportions</p>
                  <div className="grid grid-cols-2 gap-2">
                    {AVATAR_BASE_MODELS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, modelId: m.id }))}
                        className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          draft.modelId === m.id
                            ? 'bg-[#171E3E] border-[#22D3EE]'
                            : 'bg-white/[0.03] border-white/[0.08] hover:border-white/[0.2]'
                        }`}
                      >
                        <p className="text-xs font-semibold text-white">{m.name}</p>
                        <p className="mt-0.5 text-[10px] text-[#8E99B8]">{m.description}</p>
                      </button>
                    ))}
                  </div>
                  <div className="pt-1 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#B6C0DC]">Height / Frame Scale</span>
                      <span className="font-mono text-[#22D3EE]">
                        {Math.round((draft.appearance.proportionScale ?? 1) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.9}
                      max={1.1}
                      step={0.02}
                      value={draft.appearance.proportionScale ?? 1.0}
                      onChange={(e) =>
                        updateAppearance({ proportionScale: parseFloat(e.target.value) })
                      }
                      className="w-full accent-[#22D3EE] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Face Sculpt & Nose Presets */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white">Face Sculpt Preset</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {visibleFacePresets.map((fp) => (
                        <button
                          key={fp.id}
                          type="button"
                          onClick={() => setDraft((prev) => ({ ...prev, facePreset: fp.id }))}
                          className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium cursor-pointer ${
                            (draft.facePreset ?? 'classic') === fp.id
                              ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                          }`}
                        >
                          {fp.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white">Nose Profile</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {AVATAR_NOSE_STYLES.map((ns) => (
                        <button
                          key={ns.id}
                          type="button"
                          onClick={() => updateAppearance({ noseStyle: ns.id })}
                          className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium cursor-pointer ${
                            (draft.appearance.noseStyle ?? 'balanced') === ns.id
                              ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                          }`}
                        >
                          {ns.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Facial Hair (Male & Fantasy) */}
                {(activeCategory === 'male' || activeCategory === 'fantasy') && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white">Facial Hair</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {AVATAR_FACIAL_HAIR_STYLES.map((fh) => (
                        <button
                          key={fh.id}
                          type="button"
                          onClick={() => updateAppearance({ facialHair: fh.id })}
                          className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium cursor-pointer ${
                            (draft.appearance.facialHair ?? 'none') === fh.id
                              ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                          }`}
                        >
                          {fh.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Live 3D Face & Body Sculpting Sliders */}
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-white">
                      Live 3D Face &amp; Body Sculpting
                    </p>
                    <button
                      type="button"
                      onClick={resetFaceSliders}
                      className="text-[10px] text-[#22D3EE] hover:underline cursor-pointer"
                    >
                      Reset Sliders
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                    {FACE_SLIDER_SPECS.map((sl) => {
                      const val =
                        draft.appearance.faceSliders?.[sl.key] ?? DEFAULT_FACE_SLIDERS[sl.key] ?? 1.0;
                      return (
                        <div key={sl.key} className="space-y-0.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[#B6C0DC]">{sl.label}</span>
                            <span className="font-mono text-[#22D3EE]">
                              {Math.round(val * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={sl.min}
                            max={sl.max}
                            step={0.02}
                            value={val}
                            onChange={(e) => updateFaceSlider(sl.key, parseFloat(e.target.value))}
                            className="w-full accent-[#22D3EE] cursor-pointer"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Skin Tone, Skin Detail Age Tone & PBR Skin Finish */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-white">Skin Tone &amp; PBR Subsurface Finish</p>
                    <div className="flex items-center rounded-lg bg-white/[0.04] border border-white/[0.08] p-0.5">
                      {(
                        [
                          { id: 'youthful', label: 'Youthful' },
                          { id: 'prime', label: 'Prime' },
                          { id: 'mature', label: 'Mature' },
                        ] as const
                      ).map((at) => (
                        <button
                          key={at.id}
                          type="button"
                          onClick={() => updateAppearance({ ageTone: at.id })}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-medium cursor-pointer ${
                            (draft.appearance.ageTone ?? 'prime') === at.id
                              ? 'bg-[#7C5CFF] text-white'
                              : 'text-[#9BA6C5] hover:text-white'
                          }`}
                        >
                          {at.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {AVATAR_SKIN_TONES.slice(0, activeCategory === 'fantasy' ? 11 : 8).map((s) => (
                      <button
                        key={s.hex}
                        type="button"
                        title={s.label}
                        onClick={() => updateAppearance({ skinTone: s.hex })}
                        className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                          draft.appearance.skinTone.toLowerCase() === s.hex.toLowerCase()
                            ? 'border-[#22D3EE] scale-110'
                            : 'border-white/20'
                        }`}
                        style={{ backgroundColor: s.hex }}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 pt-1">
                    {AVATAR_SKIN_FINISHES.map((sf) => (
                      <button
                        key={sf.id}
                        type="button"
                        onClick={() => updateAppearance({ skinFinish: sf.id })}
                        className={`py-1.5 px-2 rounded-lg border text-[10px] font-medium cursor-pointer ${
                          (draft.appearance.skinFinish ?? 'natural') === sf.id
                            ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                        }`}
                      >
                        {sf.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Lip Style & Lip Color */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white">Lip Style</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {AVATAR_LIP_STYLES.map((ls) => (
                        <button
                          key={ls.id}
                          type="button"
                          onClick={() => updateAppearance({ lipStyle: ls.id })}
                          className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium cursor-pointer ${
                            (draft.appearance.lipStyle ?? 'natural') === ls.id
                              ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                          }`}
                        >
                          {ls.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white">Lip Tint</p>
                    <div className="flex flex-wrap gap-1.5">
                      {AVATAR_LIP_COLORS.map((lc) => (
                        <button
                          key={lc.hex}
                          type="button"
                          title={lc.label}
                          onClick={() => updateAppearance({ lipColor: lc.hex })}
                          className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                            (draft.appearance.lipColor ?? '').toLowerCase() === lc.hex.toLowerCase()
                              ? 'border-white scale-110'
                              : 'border-white/20'
                          }`}
                          style={{ backgroundColor: lc.hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Hairstyles & Hair Color */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">
                    Hairstyles ({visibleHairStyles.length})
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {visibleHairStyles.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => updateAppearance({ hairStyle: h.id })}
                        className={`py-2 px-2.5 rounded-xl border text-left cursor-pointer flex items-center justify-between gap-1 ${
                          draft.appearance.hairStyle === h.id
                            ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC] hover:text-white'
                        }`}
                      >
                        <span className="text-[11px] font-medium truncate">{h.name}</span>
                        <span className="text-[9px] text-[#8E99B8] shrink-0">{h.textureTag}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white">Hair Color</p>
                    <div className="flex flex-wrap gap-1.5">
                      {AVATAR_HAIR_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          title={c.label}
                          onClick={() => updateAppearance({ hairColor: c.hex })}
                          className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                            draft.appearance.hairColor.toLowerCase() === c.hex.toLowerCase()
                              ? 'border-white scale-110'
                              : 'border-white/20'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white">Eye Color</p>
                    <div className="flex flex-wrap gap-1.5">
                      {AVATAR_EYE_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          title={c.label}
                          onClick={() => updateAppearance({ eyeColor: c.hex })}
                          className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                            draft.appearance.eyeColor.toLowerCase() === c.hex.toLowerCase()
                              ? 'border-white scale-110'
                              : 'border-white/20'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Eye Style, Eyebrows & Hair Accessories */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white">Eye Style</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {visibleEyeStyles.map((es) => (
                        <button
                          key={es.id}
                          type="button"
                          onClick={() => updateAppearance({ eyeStyle: es.id })}
                          className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium cursor-pointer ${
                            (draft.appearance.eyeStyle ?? 'classic') === es.id
                              ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                          }`}
                        >
                          {es.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white">Eyebrows</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {AVATAR_EYEBROW_STYLES.map((eb) => (
                        <button
                          key={eb.id}
                          type="button"
                          onClick={() => updateAppearance({ eyebrowStyle: eb.id })}
                          className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium cursor-pointer ${
                            (draft.appearance.eyebrowStyle ?? 'natural') === eb.id
                              ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                          }`}
                        >
                          {eb.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white">Facial Expression</p>
                    <div className="flex flex-wrap gap-1.5">
                      {AVATAR_EXPRESSIONS.map((ex) => (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() => updateAppearance({ expression: ex.id })}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer ${
                            draft.appearance.expression === ex.id
                              ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                          }`}
                        >
                          {ex.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white">Hair Accents</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {AVATAR_HAIR_ACCESSORIES.map((ha) => (
                        <button
                          key={ha.id}
                          type="button"
                          onClick={() => updateAppearance({ hairAccessory: ha.id })}
                          className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium cursor-pointer ${
                            (draft.appearance.hairAccessory ?? 'none') === ha.id
                              ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                          }`}
                        >
                          {ha.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* ==============================================================
                TAB 2: WARDROBE (STYLE FILTERS, CURATED OUTFITS & LAYERS)
               ============================================================== */}
            {activeTab === 'wardrobe' && (
              <>
                {/* Live Outfit Compatibility & Layering Checks */}
                {(() => {
                  const notices: { msg: string; actionLabel: string; onFix: () => void }[] = [];
                  if (draft.equippedSkinId) {
                    const sk = PREMIUM_AVATAR_SKIN_MAP[draft.equippedSkinId];
                    notices.push({
                      msg: `Legendary Skin "${sk?.name ?? draft.equippedSkinId}" currently overrides modular clothing silhouettes & materials.`,
                      actionLabel: 'Unequip Skin',
                      onFix: () => handleEquipSkin(null),
                    });
                  }
                  if (
                    draft.appearance.topStyle === 'dress' &&
                    draft.appearance.bottomStyle === 'greaves'
                  ) {
                    notices.push({
                      msg: 'Full Dress automatically hides armored knee plates to prevent lower-leg clipping.',
                      actionLabel: 'Switch to Skirt',
                      onFix: () => updateAppearance({ bottomStyle: 'skirt' }),
                    });
                  }
                  if (
                    (draft.equippedItems.mask ?? 'none') !== 'none' &&
                    (draft.appearance.facialHair ?? 'none') !== 'none'
                  ) {
                    notices.push({
                      msg: 'Face Mask overlaps equipped facial hair geometry.',
                      actionLabel: 'Remove Mask',
                      onFix: () => updateEquipped({ mask: 'none' }),
                    });
                  }
                  if (
                    draft.equippedItems.hat !== 'none' &&
                    (draft.appearance.hairAccessory ?? 'none') !== 'none'
                  ) {
                    notices.push({
                      msg: 'Headwear and Hair Accent occupy the same crown anchor.',
                      actionLabel: 'Clear Hair Accent',
                      onFix: () => updateAppearance({ hairAccessory: 'none' }),
                    });
                  }
                  if (notices.length === 0) return null;
                  return (
                    <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3 space-y-2">
                      <p className="text-[11px] font-semibold text-amber-200">
                        Outfit Compatibility Check ({notices.length})
                      </p>
                      {notices.map((n) => (
                        <div
                          key={n.msg}
                          className="flex items-center justify-between gap-2 text-[11px] text-amber-100/90"
                        >
                          <span className="leading-snug">{n.msg}</span>
                          <button
                            type="button"
                            onClick={n.onFix}
                            className="px-2 py-1 rounded-md bg-amber-400/20 border border-amber-300/40 text-[10px] font-semibold text-amber-100 hover:bg-amber-400/30 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {n.actionLabel}
                          </button>
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {/* Wardrobe Search + Style Tag Filter Bar */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#7E89A9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={wardrobeSearch}
                    onChange={(e) => setWardrobeSearch(e.target.value)}
                    placeholder="Search outfits, tops, jackets, footwear..."
                    className="w-full h-9 pl-8 pr-8 rounded-xl bg-[#0E1328] border border-white/[0.11] text-xs text-white placeholder:text-[#6E7A9C] focus:outline-none focus:border-[#22D3EE]"
                  />
                  {wardrobeSearch && (
                    <button
                      type="button"
                      onClick={() => setWardrobeSearch('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7E89A9] hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(['All', 'Casual', 'Formal', 'Sportswear', 'Seasonal', 'Fantasy'] as const).map(
                    (tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setStyleFilter(tag)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                          styleFilter === tag
                            ? 'bg-[#22D3EE] text-[#06101F] font-semibold'
                            : 'bg-white/[0.04] border border-white/[0.08] text-[#A8B4D4] hover:text-white'
                        }`}
                      >
                        {tag}
                      </button>
                    )
                  )}
                </div>

                {/* Physical Fabric Material Selector (Cotton, Denim, Leather, Wool, Silk, Tech Mesh, Plate) */}
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-white">Physical Fabric Material</p>
                    <span className="text-[10px] text-[#7E8BB0]">PBR Normal + Sheen</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {AVATAR_FABRIC_MATERIALS.map((fm) => (
                      <button
                        key={fm.id}
                        type="button"
                        title={fm.subtitle}
                        onClick={() => updateAppearance({ fabricMaterial: fm.id })}
                        className={`py-1.5 px-2 rounded-lg border text-[10px] font-medium cursor-pointer truncate ${
                          (draft.appearance.fabricMaterial ?? 'auto') === fm.id
                            ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC] hover:text-white'
                        }`}
                      >
                        {fm.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Curated Outfits */}
                {visibleCuratedOutfits.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <Shirt className="w-3.5 h-3.5 text-[#22D3EE]" />
                      <span>Complete Outfits ({visibleCuratedOutfits.length})</span>
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {visibleCuratedOutfits.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleEquipCuratedOutfit(preset)}
                          className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.09] hover:border-[#22D3EE]/60 text-left cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-xs font-semibold text-white truncate">{preset.name}</p>
                            <span className="text-[10px] text-[#22D3EE] shrink-0">
                              {preset.styleTag}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/25"
                              style={{ backgroundColor: preset.topColor }}
                            />
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/25"
                              style={{ backgroundColor: preset.jacketColor }}
                            />
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/25"
                              style={{ backgroundColor: preset.bottomColor }}
                            />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Tops / Dresses / Robes / Armor */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">
                    {activeCategory === 'fantasy'
                      ? 'Tunic, Robe or Armor'
                      : activeCategory === 'female'
                        ? 'Tops, Shirts & Dresses'
                        : 'Shirts, Tees & Tops'}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {visibleTops.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => updateAppearance({ topStyle: t.id })}
                        className={`py-2 px-2.5 rounded-xl border text-left text-[11px] font-medium cursor-pointer flex items-center justify-between gap-1 ${
                          draft.appearance.topStyle === t.id
                            ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                        }`}
                      >
                        <span className="truncate">{t.name}</span>
                        <span className="text-[9px] text-[#8E99B8] shrink-0">{t.styleTag}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {AVATAR_CLOTHING_COLORS.map((c) => (
                      <button
                        key={`top-${c.hex}`}
                        type="button"
                        title={c.label}
                        onClick={() => updateAppearance({ topColor: c.hex })}
                        className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                          draft.appearance.topColor.toLowerCase() === c.hex.toLowerCase()
                            ? 'border-white scale-110'
                            : 'border-white/20'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>

                {/* Jackets / Outerwear / Mantles */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-white">Jacket &amp; Outerwear</p>
                    {draft.appearance.jacketStyle !== 'none' && (
                      <button
                        type="button"
                        onClick={() => updateAppearance({ jacketStyle: 'none' })}
                        className="text-[10px] text-rose-300 hover:text-rose-200 cursor-pointer"
                      >
                        Unequip
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {visibleJackets.map((j) => (
                      <button
                        key={j.id}
                        type="button"
                        onClick={() => updateAppearance({ jacketStyle: j.id })}
                        className={`py-2 px-2.5 rounded-xl border text-left text-[11px] font-medium cursor-pointer ${
                          draft.appearance.jacketStyle === j.id
                            ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                        }`}
                      >
                        {j.name}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {AVATAR_CLOTHING_COLORS.map((c) => (
                      <button
                        key={`jac-${c.hex}`}
                        type="button"
                        title={c.label}
                        onClick={() => updateAppearance({ jacketColor: c.hex })}
                        className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                          draft.appearance.jacketColor.toLowerCase() === c.hex.toLowerCase()
                            ? 'border-white scale-110'
                            : 'border-white/20'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>

                {/* Bottoms / Skirts / Greaves */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">
                    {activeCategory === 'female' ? 'Trousers, Skirts & Shorts' : 'Trousers, Shorts & Bottoms'}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {visibleBottoms.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => updateAppearance({ bottomStyle: b.id })}
                        className={`py-2 px-2.5 rounded-xl border text-left text-[11px] font-medium cursor-pointer ${
                          draft.appearance.bottomStyle === b.id
                            ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                        }`}
                      >
                        {b.name}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {AVATAR_CLOTHING_COLORS.map((c) => (
                      <button
                        key={`bot-${c.hex}`}
                        type="button"
                        title={c.label}
                        onClick={() => updateAppearance({ bottomColor: c.hex })}
                        className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                          draft.appearance.bottomColor.toLowerCase() === c.hex.toLowerCase()
                            ? 'border-white scale-110'
                            : 'border-white/20'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>

                {/* Footwear */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">Footwear</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {visibleShoes.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => updateAppearance({ shoeStyle: s.id })}
                        className={`py-2 px-2.5 rounded-xl border text-left text-[11px] font-medium cursor-pointer ${
                          draft.appearance.shoeStyle === s.id
                            ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                        }`}
                      >
                        {s.name}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {AVATAR_CLOTHING_COLORS.map((c) => (
                      <button
                        key={`shoe-${c.hex}`}
                        type="button"
                        title={c.label}
                        onClick={() => updateAppearance({ shoeColor: c.hex })}
                        className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                          draft.appearance.shoeColor.toLowerCase() === c.hex.toLowerCase()
                            ? 'border-white scale-110'
                            : 'border-white/20'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* ==============================================================
                TAB 3: ACCESSORIES, HATS, GLASSES, WATCHES, CHAINS & BAGS
               ============================================================== */}
            {activeTab === 'accessories' && (
              <>
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3 space-y-2">
                  <p className="text-[11px] font-semibold text-white flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#22D3EE]" />
                    <span>Currently Equipped Loadout</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {equippedSummary.map((slot) => (
                      <div
                        key={slot.label}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0D1328] border border-white/[0.09] text-[11px]"
                      >
                        <span className="text-[#8896B8]">{slot.label}:</span>
                        <span className="text-white font-medium">{slot.value}</span>
                        {!slot.isNone && (
                          <button
                            type="button"
                            onClick={slot.onUnequip}
                            title={`Unequip ${slot.label}`}
                            className="text-[#8E99B8] hover:text-rose-300 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Hats */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">Hats &amp; Headwear</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {visibleHats.map((h) => {
                      const unlocked = isUnlocked(h.unlockKey);
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => {
                            if (!unlocked) {
                              showToast(`Exploration Reward: ${h.unlockHint}`);
                              return;
                            }
                            updateEquipped({ hat: h.id });
                          }}
                          className={`py-2 px-2.5 rounded-xl border text-[11px] font-medium text-left cursor-pointer ${
                            draft.equippedItems.hat === h.id
                              ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                              : unlocked
                                ? 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                                : 'bg-white/[0.02] border-white/[0.06] text-[#6F7B9B]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate">{h.name}</span>
                            {!unlocked && <Lock className="w-3 h-3 text-amber-300 shrink-0" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Eyewear */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">Glasses &amp; Eyewear</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {visibleGlasses.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => updateEquipped({ glasses: g.id })}
                        className={`py-2 px-2.5 rounded-xl border text-[11px] font-medium text-left cursor-pointer ${
                          draft.equippedItems.glasses === g.id
                            ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                        }`}
                      >
                        {g.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Watches, Chains, Jewelry, Magical Gear */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">
                    Watches, Chains, Jewelry &amp; Special Gear
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {visibleAccessories.map((a) => {
                      const unlocked = isUnlocked(a.unlockKey);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            if (!unlocked) {
                              showToast(`Exploration Reward: ${a.unlockHint}`);
                              return;
                            }
                            updateEquipped({ accessory: a.id });
                          }}
                          className={`py-2 px-2.5 rounded-xl border text-[11px] font-medium text-left cursor-pointer ${
                            draft.equippedItems.accessory === a.id
                              ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                              : unlocked
                                ? 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                                : 'bg-white/[0.02] border-white/[0.06] text-[#6F7B9B]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate">{a.name}</span>
                            {!unlocked && <Lock className="w-3 h-3 text-amber-300 shrink-0" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Bags */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">Bags &amp; Packs</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {visibleBags.map((b) => {
                      const unlocked = isUnlocked(b.unlockKey);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            if (!unlocked) {
                              showToast(`Exploration Reward: ${b.unlockHint}`);
                              return;
                            }
                            updateEquipped({ bag: b.id });
                          }}
                          className={`py-2 px-2.5 rounded-xl border text-[11px] font-medium text-left cursor-pointer ${
                            (draft.equippedItems.bag ?? 'none') === b.id
                              ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-white'
                              : unlocked
                                ? 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                                : 'bg-white/[0.02] border-white/[0.06] text-[#6F7B9B]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate">{b.name}</span>
                            {!unlocked && <Lock className="w-3 h-3 text-amber-300 shrink-0" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Gloves */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">Gloves &amp; Gauntlets</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {AVATAR_GLOVES.map((gl) => (
                      <button
                        key={gl.id}
                        type="button"
                        onClick={() => updateEquipped({ gloves: gl.id })}
                        className={`py-2 px-2.5 rounded-xl border text-[11px] font-medium text-left cursor-pointer ${
                          (draft.equippedItems.gloves ?? 'none') === gl.id
                            ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                        }`}
                      >
                        {gl.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Face Masks */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">Face Masks &amp; Visors</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {AVATAR_MASKS.map((mk) => (
                      <button
                        key={mk.id}
                        type="button"
                        onClick={() => updateEquipped({ mask: mk.id })}
                        className={`py-2 px-2.5 rounded-xl border text-[11px] font-medium text-left cursor-pointer ${
                          (draft.equippedItems.mask ?? 'none') === mk.id
                            ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                        }`}
                      >
                        {mk.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Animated Aura VFX */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">Animated Aura VFX</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {AVATAR_AURA_EFFECTS.map((au) => (
                      <button
                        key={au.id}
                        type="button"
                        onClick={() => updateEquipped({ auraEffect: au.id })}
                        className={`py-2 px-2.5 rounded-xl border text-[11px] font-medium text-left cursor-pointer flex items-center justify-between gap-1.5 ${
                          (draft.equippedItems.auraEffect ?? 'none') === au.id
                            ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                        }`}
                      >
                        <span className="truncate">{au.name}</span>
                        {au.id !== 'none' && (
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: au.colorHex }}
                          />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* ==============================================================
                TAB 4: SAVED OUTFIT PRESETS (SAVE, RENAME, SWITCH, INVENTORY)
               ============================================================== */}
            {activeTab === 'outfits' && (
              <div className="space-y-4">
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-white">Save Current Outfit Preset</p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newPresetName}
                      onChange={(e) => setNewPresetName(e.target.value)}
                      maxLength={36}
                      placeholder="e.g. Valley Explorer Look"
                      className="flex-1 h-9 px-3 rounded-lg bg-[#0E1328] border border-white/[0.12] text-xs text-white placeholder:text-[#6E7A9C] focus:outline-none focus:border-[#22D3EE]"
                    />
                    <select
                      value={newPresetTag}
                      onChange={(e) => setNewPresetTag(e.target.value as AvatarOutfitStyleTag)}
                      aria-label="Outfit style tag"
                      className="h-9 px-2 rounded-lg bg-[#0E1328] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-[#22D3EE]"
                    >
                      <option value="Casual">Casual</option>
                      <option value="Formal">Formal</option>
                      <option value="Sportswear">Sportswear</option>
                      <option value="Seasonal">Seasonal</option>
                      <option value="Fantasy">Fantasy</option>
                    </select>
                  </div>
                  <Button size="sm" onClick={handleSavePreset} className="w-full">
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>Save Outfit Preset</span>
                  </Button>
                </div>

                {/* Saved Outfits List with Inline Rename */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">
                    Saved Outfits ({(draft.savedOutfits ?? []).length}/16)
                  </p>
                  {(draft.savedOutfits ?? []).length === 0 ? (
                    <p className="text-xs text-[#8E99B8] py-3">
                      No custom outfit presets saved yet. Style your character and save a look above.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {[...(draft.savedOutfits ?? [])]
                        .sort((a, b) => Number(Boolean(b.favorite)) - Number(Boolean(a.favorite)))
                        .map((preset) => (
                        <div
                          key={preset.id}
                          className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            {renamingOutfitId === preset.id ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={renameOutfitDraft}
                                  onChange={(e) => setRenameOutfitDraft(e.target.value)}
                                  maxLength={36}
                                  className="flex-1 h-7 px-2 rounded-md bg-[#0E1328] border border-[#22D3EE] text-xs text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleConfirmRenameOutfit(preset.id)}
                                  aria-label="Save outfit name"
                                  className="p-1 rounded-md bg-[#22D3EE]/20 text-[#67E8F9] cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <>
                                <p className="text-xs font-semibold text-white truncate">
                                  {preset.name}
                                </p>
                                <p className="text-[10px] text-[#8E99B8] capitalize">
                                  {preset.styleTag ?? 'Custom'} · {preset.appearance.topStyle} ·{' '}
                                  {preset.appearance.bottomStyle}
                                </p>
                              </>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleFavoriteOutfit(preset.id)}
                              aria-label={`Favorite ${preset.name}`}
                              className={`p-1.5 rounded-lg bg-white/[0.04] cursor-pointer ${
                                preset.favorite
                                  ? 'text-amber-300'
                                  : 'text-[#9BA6C5] hover:text-white'
                              }`}
                            >
                              <Star className={`w-3.5 h-3.5 ${preset.favorite ? 'fill-current' : ''}`} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEquipPreset(preset)}
                              className="px-2.5 py-1 rounded-lg bg-[#7C5CFF]/25 border border-[#7C5CFF]/50 text-[11px] font-medium text-white cursor-pointer"
                            >
                              Equip
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingOutfitId(preset.id);
                                setRenameOutfitDraft(preset.name);
                              }}
                              aria-label={`Rename ${preset.name}`}
                              className="p-1.5 rounded-lg bg-white/[0.04] text-[#9BA6C5] hover:text-white cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePreset(preset.id)}
                              aria-label={`Delete ${preset.name}`}
                              className="p-1.5 rounded-lg bg-white/[0.04] text-[#9BA6C5] hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Owned Accessories & Exploration Unlocks Inventory */}
                <div className="space-y-2 pt-3 border-t border-white/[0.08]">
                  <p className="text-xs font-semibold text-white">
                    Wardrobe Inventory ({ownedSet.size} Owned Items)
                  </p>
                  <p className="text-[11px] text-[#8E99B8]">
                    Starter cosmetics are free and ready to equip. Special items below unlock through Zynora World exploration — no fake store or paid packs.
                  </p>
                  <div className="space-y-1.5">
                    {[...AVATAR_HATS, ...AVATAR_ACCESSORIES, ...AVATAR_BAGS]
                      .filter((i) => i.unlockKey)
                      .map((item) => {
                        const unlocked = isUnlocked(item.unlockKey);
                        return (
                          <div
                            key={item.unlockKey}
                            className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-2"
                          >
                            <div>
                              <p className="text-xs font-medium text-white">{item.name}</p>
                              <p className="text-[10px] text-[#8E99B8]">{item.unlockHint}</p>
                            </div>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                                unlocked
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-amber-500/15 text-amber-200'
                              }`}
                            >
                              {unlocked ? 'Owned' : 'Explore Unlock'}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {/* ==============================================================
                TAB 5: SAVED AVATAR COLLECTION & WORLD IDENTITY SETTINGS
               ============================================================== */}
            {activeTab === 'collection' && (
              <div className="space-y-4">
                <Input
                  label="Active Avatar Name"
                  value={draft.displayName}
                  maxLength={48}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, displayName: e.target.value }))
                  }
                  placeholder="Enter your playable character name"
                />

                {/* Animation Preferences for World */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#B6C0DC]">
                      Default Idle Pose
                    </label>
                    <select
                      value={draft.animationPreferences.defaultIdle}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          animationPreferences: {
                            ...prev.animationPreferences,
                            defaultIdle: e.target.value as AvatarAnimationId,
                          },
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-[#0E1328] border border-white/[0.12] text-xs text-white"
                    >
                      <option value="idle">Calm Idle</option>
                      <option value="sit">Relaxed Sit</option>
                      <option value="happy">Upbeat Poise</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#B6C0DC]">
                      World Greeting Emote
                    </label>
                    <select
                      value={draft.animationPreferences.greetingEmote}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          animationPreferences: {
                            ...prev.animationPreferences,
                            greetingEmote: e.target.value as AvatarAnimationId,
                          },
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-[#0E1328] border border-white/[0.12] text-xs text-white"
                    >
                      <option value="wave">Wave</option>
                      <option value="greet">Formal Greet</option>
                      <option value="celebrate">Celebrate</option>
                      <option value="dance">Dance</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center justify-between gap-4 py-3 border-y border-white/[0.08] cursor-pointer">
                  <div>
                    <p className="text-xs font-semibold text-white">Bring AI Pet into World</p>
                    <p className="text-[11px] text-[#8E99B8]">
                      Have your independent AI Pet companion follow beside your avatar in Zynora World.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.animationPreferences.showPetBesideAvatar}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        animationPreferences: {
                          ...prev.animationPreferences,
                          showPetBesideAvatar: e.target.checked,
                        },
                      }))
                    }
                    className="h-4 w-4 accent-[#22D3EE]"
                  />
                </label>

                {/* Saved Avatar Collection (Male / Female / Fantasy multi-slot roster) */}
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-3">
                  <p className="text-xs font-semibold text-white">
                    Saved Avatar Collection ({(draft.savedCharacters ?? []).length}/10)
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCharSlotName}
                      onChange={(e) => setNewCharSlotName(e.target.value)}
                      maxLength={32}
                      placeholder="Character name (e.g. Aether Knight)"
                      className="flex-1 h-9 px-3 rounded-lg bg-[#0E1328] border border-white/[0.12] text-xs text-white placeholder:text-[#6E7A9C] focus:outline-none focus:border-[#22D3EE]"
                    />
                    <Button size="sm" onClick={handleSaveCharacterSlot}>
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>Save Slot</span>
                    </Button>
                  </div>

                  {(draft.savedCharacters ?? []).length > 0 && (
                    <div className="space-y-1.5">
                      {(draft.savedCharacters ?? []).map((slot) => (
                        <div
                          key={slot.id}
                          className="p-2.5 rounded-lg bg-[#0D1226] border border-white/[0.08] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            {renamingCharId === slot.id ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={renameCharDraft}
                                  onChange={(e) => setRenameCharDraft(e.target.value)}
                                  maxLength={32}
                                  className="flex-1 h-7 px-2 rounded-md bg-[#111834] border border-[#22D3EE] text-xs text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleConfirmRenameChar(slot.id)}
                                  aria-label="Confirm rename"
                                  className="p-1 rounded-md bg-[#22D3EE]/20 text-[#67E8F9] cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <>
                                <p className="text-xs font-semibold text-white truncate">
                                  {slot.name}
                                </p>
                                <p className="text-[10px] text-[#8E99B8] capitalize">
                                  {slot.category}
                                  {slot.fantasyType ? ` · ${slot.fantasyType}` : ''} · {slot.modelId}
                                  {slot.customGlbName ? ` · GLB` : ''}
                                </p>
                              </>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleLoadCharacterSlot(slot)}
                              className="px-2.5 py-1 rounded-md bg-[#22D3EE]/20 border border-[#22D3EE]/40 text-[11px] font-medium text-white cursor-pointer"
                            >
                              Use
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingCharId(slot.id);
                                setRenameCharDraft(slot.name);
                              }}
                              aria-label={`Rename ${slot.name}`}
                              className="p-1.5 rounded-md bg-white/[0.04] text-[#9BA6C5] hover:text-white cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCharacterSlot(slot.id)}
                              aria-label={`Delete ${slot.name}`}
                              className="p-1.5 rounded-md bg-white/[0.04] text-[#9BA6C5] hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Persistent Identity Record */}
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-1.5 text-xs text-[#9BA6C5]">
                  <div className="flex items-center gap-2 text-white font-semibold">
                    <UserCheck className="w-4 h-4 text-[#22D3EE]" />
                    <span>Active World Avatar Record</span>
                  </div>
                  <p>
                    Category:{' '}
                    <span className="text-white capitalize">
                      {activeCategory}
                      {activeCategory === 'fantasy' && draft.fantasyType
                        ? ` (${FANTASY_ARCHETYPES.find((f) => f.id === draft.fantasyType)?.name ?? draft.fantasyType})`
                        : ''}
                    </span>
                  </p>
                  <p>
                    Avatar ID: <span className="font-mono text-white">{draft.avatarId}</span>
                  </p>
                  <p>
                    Model Source:{' '}
                    <span className="text-[#D8DFF2]">
                      {draft.customGlbName
                        ? `Session GLB (${draft.customGlbName})`
                        : `Procedural Articulated Rig (${draft.modelId})`}
                    </span>
                  </p>
                  <p>
                    Last Saved:{' '}
                    <span className="text-[#D8DFF2]">
                      {new Date(draft.updatedAt).toLocaleString()}
                    </span>
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
