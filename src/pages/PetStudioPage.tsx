import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Dices,
  FolderOpen,
  Globe2,
  Lock,
  Package,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  Sparkles,
  Sun,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CharacterStudioViewport3D,
  type CharacterStudioViewportHandle,
  type StudioCameraFocus,
  type StudioLightingPreset,
} from '../components/three/CharacterStudioViewport3D';
import { getExpectedPetGlbPath } from '../components/three/modelAssetLoader';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useZynora } from '../context/ZynoraContext';
import {
  PET_ACCESSORIES,
  PET_AURA_EFFECTS,
  PET_COLOR_SWATCHES,
  PET_EYE_STYLES,
  PET_OUTFITS,
  PET_PERSONALITIES,
  PET_SKIN_PRESETS,
  PET_SPECIES_CATALOG,
  PET_SPECIES_MAP,
  PET_STUDIO_MOTIONS,
  PET_SURFACE_PATTERNS,
  createDefaultAiPetProfile,
  isPetAccessoryCompatible,
} from '../data/characterCatalogs';
import { PREMIUM_PET_COLLECTIONS, type PetCollectionSpec } from '../data/skinCollections';
import type {
  AiPetProfile,
  PetAuraEffectId,
  PetCategoryId,
  PetMotionId,
  PetSpeciesId,
  PetSurfacePatternId,
} from '../types/characters';

type PetStudioTab = 'species' | 'skins' | 'gear' | 'personality' | 'inventory';

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function PetStudioPage() {
  const navigate = useNavigate();
  const { aiPet, settings, saveAiPetProfile, resetAiPetProfile, showToast } = useZynora();

  const viewportRef = useRef<CharacterStudioViewportHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [draft, setDraft] = useState<AiPetProfile>(aiPet);
  const [activeTab, setActiveTab] = useState<PetStudioTab>('skins');
  const [categoryFilter, setCategoryFilter] = useState<PetCategoryId>('animals');
  const [previewMotion, setPreviewMotion] = useState<PetMotionId>('idle');
  const [lightingPreset, setLightingPreset] = useState<StudioLightingPreset>('studio');
  const [autoTurntable, setAutoTurntable] = useState(false);
  const [saving, setSaving] = useState(false);
  const [glbStatus, setGlbStatus] = useState<string | null>(null);
  const [previewLockedSkinId, setPreviewLockedSkinId] = useState<
    AiPetProfile['appearance']['skinPreset'] | null
  >(null);

  useEffect(() => {
    setDraft(aiPet);
    setPreviewLockedSkinId(null);
    const currentSpec = PET_SPECIES_MAP[aiPet.species];
    if (currentSpec) setCategoryFilter(currentSpec.category);
  }, [aiPet]);

  const activeSpeciesSpec = PET_SPECIES_MAP[draft.species] ?? PET_SPECIES_MAP['aether-bot'];

  const unlockedMap = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const item of draft.inventory) {
      map.set(`${item.slot}:${item.itemKey}`, item.unlocked);
    }
    return map;
  }, [draft.inventory]);

  const isSkinUnlocked = (skinId: string, starterOwned: boolean) =>
    starterOwned || unlockedMap.get(`skin:${skinId}`) === true;

  const isAccUnlocked = (accId: string, starterOwned: boolean) =>
    starterOwned || unlockedMap.get(`accessory:${accId}`) === true;

  const visibleSpecies = useMemo(
    () => PET_SPECIES_CATALOG.filter((s) => s.category === categoryFilter),
    [categoryFilter]
  );

  const selectSpecies = (speciesId: PetSpeciesId) => {
    const spec = PET_SPECIES_MAP[speciesId];
    if (!spec) return;
    setDraft((prev) => {
      const keepAcc = isPetAccessoryCompatible(prev.equippedItems.accessory, speciesId)
        ? prev.equippedItems.accessory
        : 'none';
      return {
        ...prev,
        species: speciesId,
        modelId: `procedural-${speciesId}-v2`,
        appearance: {
          ...prev.appearance,
          primaryColor: spec.defaultPrimary,
          secondaryColor: spec.defaultSecondary,
          accentColor: spec.defaultAccent,
          eyeColor: spec.defaultEye,
        },
        equippedItems: {
          ...prev.equippedItems,
          accessory: keepAcc,
        },
      };
    });
  };

  const viewportPet = useMemo<AiPetProfile>(() => {
    if (!previewLockedSkinId) return draft;
    const lockedMeta = PET_SKIN_PRESETS.find((s) => s.id === previewLockedSkinId);
    if (!lockedMeta) return draft;
    return {
      ...draft,
      appearance: {
        ...draft.appearance,
        skinPreset: previewLockedSkinId,
        primaryColor: lockedMeta.primaryColor ?? draft.appearance.primaryColor,
        secondaryColor: lockedMeta.secondaryColor ?? draft.appearance.secondaryColor,
        accentColor: lockedMeta.accentColor ?? draft.appearance.accentColor,
      },
    };
  }, [draft, previewLockedSkinId]);

  const applySkinPreset = (skinId: AiPetProfile['appearance']['skinPreset']) => {
    const skin = PET_SKIN_PRESETS.find((s) => s.id === skinId);
    const spec = activeSpeciesSpec;
    if (!skin) return;
    if (!isSkinUnlocked(skin.id, skin.starterOwned)) {
      setPreviewLockedSkinId(skin.id);
      showToast(`Live 3D previewing "${skin.name}". Unlock required: ${skin.unlockHint}`);
      return;
    }
    setPreviewLockedSkinId(null);
    setDraft((prev) => ({
      ...prev,
      appearance: {
        ...prev.appearance,
        skinPreset: skinId,
        primaryColor: skin.primaryColor ?? spec.defaultPrimary,
        secondaryColor: skin.secondaryColor ?? spec.defaultSecondary,
        accentColor: skin.accentColor ?? spec.defaultAccent,
      },
    }));
  };

  const applyPetCollection = (collection: PetCollectionSpec) => {
    const firstUnlockedSkin =
      collection.skinIds.find((sid) => {
        const preset = PET_SKIN_PRESETS.find((p) => p.id === sid);
        return preset ? isSkinUnlocked(preset.id, preset.starterOwned) : false;
      }) ?? draft.appearance.skinPreset;

    const skinMeta = PET_SKIN_PRESETS.find((s) => s.id === firstUnlockedSkin);
    const patternByCol: Record<PetCollectionSpec['id'], PetSurfacePatternId> = {
      'royal-pets': 'celestial-runes',
      'fantasy-pets': 'crystalline',
      'cyber-pets': 'cyber-circuit',
      'legendary-pets': 'striped',
      'magical-pets': 'celestial-runes',
      'adventure-pets': 'spotted',
    };
    const auraByCol: Record<PetCollectionSpec['id'], PetAuraEffectId> = {
      'royal-pets': 'royal-glow',
      'fantasy-pets': 'fireflies',
      'cyber-pets': 'cyber-rings',
      'legendary-pets': 'frost-mist',
      'magical-pets': 'sparkles',
      'adventure-pets': 'fireflies',
    };

    const recAcc = collection.recommendedAccessory as AiPetProfile['equippedItems']['accessory'];
    const accSpec = PET_ACCESSORIES.find((a) => a.id === recAcc);
    const canEquipAcc =
      accSpec &&
      isPetAccessoryCompatible(recAcc, draft.species) &&
      isAccUnlocked(recAcc, accSpec.starterOwned);

    setDraft((prev) => ({
      ...prev,
      appearance: {
        ...prev.appearance,
        skinPreset: firstUnlockedSkin,
        surfacePattern: patternByCol[collection.id],
        auraEffect: auraByCol[collection.id],
        primaryColor: skinMeta?.primaryColor ?? prev.appearance.primaryColor,
        secondaryColor: skinMeta?.secondaryColor ?? prev.appearance.secondaryColor,
        accentColor: skinMeta?.accentColor ?? collection.accentHex,
      },
      equippedItems: {
        outfit: collection.recommendedOutfit as AiPetProfile['equippedItems']['outfit'],
        accessory: canEquipAcc ? recAcc : prev.equippedItems.accessory,
      },
    }));
    showToast(`Applied ${collection.name} theme, surface pattern & aura VFX.`);
  };

  const handleRandomize = () => {
    const spec = pickRandom(PET_SPECIES_CATALOG);
    const unlockedSkins = PET_SKIN_PRESETS.filter((s) => isSkinUnlocked(s.id, s.starterOwned));
    const chosenSkin = pickRandom(unlockedSkins);
    const compatAcc = PET_ACCESSORIES.filter(
      (a) =>
        isPetAccessoryCompatible(a.id, spec.id) && isAccUnlocked(a.id, a.starterOwned)
    );
    setCategoryFilter(spec.category);
    setDraft((prev) => ({
      ...prev,
      species: spec.id,
      modelId: `procedural-${spec.id}-v2`,
      personality: pickRandom(PET_PERSONALITIES).id,
      appearance: {
        skinPreset: chosenSkin.id,
        surfacePattern: pickRandom(PET_SURFACE_PATTERNS).id,
        auraEffect: pickRandom(PET_AURA_EFFECTS).id,
        primaryColor: chosenSkin.primaryColor ?? spec.defaultPrimary,
        secondaryColor: chosenSkin.secondaryColor ?? spec.defaultSecondary,
        accentColor: chosenSkin.accentColor ?? spec.defaultAccent,
        eyeColor: pickRandom(PET_COLOR_SWATCHES).hex,
        eyeStyle: pickRandom(PET_EYE_STYLES).id,
      },
      equippedItems: {
        outfit: pickRandom(PET_OUTFITS).id,
        accessory: pickRandom(compatAcc).id,
      },
    }));
    showToast('Randomized AI pet species, procedural skin, surface pattern & aura.');
  };

  const handleReset = async () => {
    const fresh = createDefaultAiPetProfile(aiPet.userId);
    setDraft(fresh);
    await resetAiPetProfile();
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveAiPetProfile({
        ...draft,
        petName: draft.petName.trim() || 'Aether',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleGlbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await viewportRef.current?.loadCustomGlb(file);
      showToast(`Loaded local 3D pet model "${file.name}" for preview.`);
    } catch {
      showToast('Could not parse that GLB/GLTF file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
            AI Pet Selection & Customization Studio
          </h2>
          <p className="mt-1 text-sm text-[#95A0BF]">
            {PET_SPECIES_CATALOG.length} distinct species (Animals, Fantasy, Robots &amp; Zynora Originals), 6 Pet Collections, procedural surface patterns, and animated aura VFX.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={() => navigate('/world')}>
            <Globe2 className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
            <span>Explore Together</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate('/pet')}>
            <Sparkles className="w-4 h-4 text-[#7C5CFF]" aria-hidden="true" />
            <span>Duo & Chat</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handleRandomize}>
            <Dices className="w-4 h-4" aria-hidden="true" />
            <span>Randomize</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void handleReset()}>
            <Undo2 className="w-4 h-4" aria-hidden="true" />
            <span>Reset</span>
          </Button>
          <Button size="sm" onClick={() => void handleSave()} disabled={saving}>
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? 'Saving...' : 'Save Pet'}</span>
          </Button>
        </div>
      </div>

      {/* Main Split: 3D Pet Viewport + Customization Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: 3D Pet Preview */}
        <section className="xl:col-span-7 rounded-2xl zynora-surface overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#9BA6C5]">
              <span className="font-semibold text-white">{draft.petName}</span>
              <span className="mx-2 text-white/25">·</span>
              <span>{activeSpeciesSpec.name}</span>
              <span className="mx-2 text-white/25">·</span>
              <span className="text-[#22D3EE]">
                {PET_SKIN_PRESETS.find((s) => s.id === draft.appearance.skinPreset)?.name ??
                  draft.appearance.skinPreset}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Camera Angle Presets */}
              <div className="flex items-center rounded-lg bg-white/[0.04] border border-white/[0.08] p-0.5">
                {(
                  [
                    { id: 'front', label: 'Front' },
                    { id: 'side-left', label: 'Left' },
                    { id: 'side-right', label: 'Right' },
                    { id: 'back', label: 'Back' },
                  ] as { id: StudioCameraFocus; label: string }[]
                ).map((ang) => (
                  <button
                    key={ang.id}
                    type="button"
                    onClick={() => viewportRef.current?.setCameraFocus(ang.id)}
                    className="px-2 py-1 rounded-md text-[10px] font-medium text-[#A6B2D1] hover:text-white hover:bg-white/[0.08] cursor-pointer transition-colors"
                  >
                    {ang.label}
                  </button>
                ))}
              </div>

              {/* 5 Studio Environments */}
              <div className="flex items-center rounded-lg bg-white/[0.04] border border-white/[0.08] p-0.5">
                {(
                  [
                    { id: 'studio', label: 'Studio' },
                    { id: 'gallery', label: 'Gallery' },
                    { id: 'valley', label: 'Valley' },
                    { id: 'arcane', label: 'Arcane' },
                    { id: 'cyber', label: 'Cyber' },
                  ] as { id: StudioLightingPreset; label: string }[]
                ).map((lp) => (
                  <button
                    key={lp.id}
                    type="button"
                    onClick={() => setLightingPreset(lp.id)}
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

              <button
                type="button"
                onClick={() => viewportRef.current?.rotateBy(-Math.PI / 4)}
                aria-label="Rotate pet left"
                className="h-7 w-7 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[#D8DFF2] hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => viewportRef.current?.rotateBy(Math.PI / 4)}
                aria-label="Rotate pet right"
                className="h-7 w-7 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[#D8DFF2] hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setAutoTurntable((v) => !v)}
                aria-label="Toggle turntable spin"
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
                onClick={() => viewportRef.current?.zoomBy(-0.35)}
                aria-label="Zoom in"
                className="h-7 w-7 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[#D8DFF2] hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => viewportRef.current?.zoomBy(0.35)}
                aria-label="Zoom out"
                className="h-7 w-7 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[#D8DFF2] hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => viewportRef.current?.resetCamera()}
                className="h-7 px-2 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[10px] font-medium text-[#C5CEE8] hover:text-white cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>

          {previewLockedSkinId && (
            <div className="px-5 py-2 bg-amber-500/12 border-b border-amber-400/25 flex items-center justify-between gap-2 text-xs">
              <span className="text-amber-200 truncate">
                Live 3D Preview (Locked):{' '}
                <strong>
                  {PET_SKIN_PRESETS.find((s) => s.id === previewLockedSkinId)?.name}
                </strong>{' '}
                — not yet owned; saving keeps your equipped unlocked skin.
              </span>
              <button
                type="button"
                onClick={() => setPreviewLockedSkinId(null)}
                className="px-2.5 py-1 rounded-md bg-white/[0.08] text-[11px] font-medium text-white hover:bg-white/[0.15] shrink-0 cursor-pointer"
              >
                Exit Preview
              </button>
            </div>
          )}

          <CharacterStudioViewport3D
            ref={viewportRef}
            mode="pet"
            pet={viewportPet}
            petMotion={previewMotion}
            lightingPreset={lightingPreset}
            autoTurntable={autoTurntable}
            graphicsQuality={settings.graphics?.quality ?? 'high'}
            shadowsEnabled={settings.graphics?.shadows ?? true}
            reflectionsEnabled={settings.graphics?.reflections ?? true}
            particlesEnabled={settings.graphics?.particleEffects ?? true}
            onGlbStatusChange={setGlbStatus}
            className="h-[460px] sm:h-[540px] w-full"
          />

          {/* Pet Animation Bar */}
          <div className="px-5 py-3.5 border-t border-white/[0.08] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#B8C2DE]">
                Expressive Pet Animations ({PET_STUDIO_MOTIONS.length})
              </span>
              <div className="flex items-center gap-2">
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
                  className="text-[11px] font-medium text-[#22D3EE] hover:text-[#67E8F9] inline-flex items-center gap-1 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Preview Local .GLB</span>
                </button>
                {glbStatus && (
                  <button
                    type="button"
                    onClick={() => viewportRef.current?.clearCustomGlb()}
                    className="text-[11px] text-rose-300 hover:text-rose-200 cursor-pointer"
                  >
                    Restore Procedural Rig
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PET_STUDIO_MOTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPreviewMotion(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    previewMotion === m.id
                      ? 'bg-[#7C5CFF] text-white'
                      : 'bg-white/[0.04] border border-white/[0.08] text-[#B6C0DC] hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <p className="text-[11px] text-[#7E89A9]">
              {glbStatus
                ? glbStatus
                : `Active rig: Articulated procedural 3D ${activeSpeciesSpec.name} (${activeSpeciesSpec.archetype} archetype · GLB slot: ${getExpectedPetGlbPath(
                    draft.species
                  )}).`}
            </p>
          </div>
        </section>

        {/* Right: Species, Procedural Skins, Gear, Personality, Inventory Panel */}
        <section className="xl:col-span-5 rounded-2xl zynora-surface overflow-hidden">
          <div className="p-2 border-b border-white/[0.08] grid grid-cols-5 gap-1 bg-white/[0.02]">
            {(
              [
                { id: 'species', label: 'Species' },
                { id: 'skins', label: 'Skins' },
                { id: 'gear', label: 'Gear' },
                { id: 'personality', label: 'Mind' },
                { id: 'inventory', label: 'Items' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-2 px-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-[#7C5CFF] text-white'
                    : 'text-[#9BA6C5] hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-5 space-y-5 max-h-[600px] overflow-y-auto">
            {activeTab === 'species' && (
              <>
                <Input
                  label="Unique Pet Name"
                  value={draft.petName}
                  maxLength={40}
                  onChange={(e) => setDraft((prev) => ({ ...prev, petName: e.target.value }))}
                  placeholder="Name your AI companion"
                />

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      {
                        id: 'animals',
                        label: `Animals (${PET_SPECIES_CATALOG.filter((s) => s.category === 'animals').length})`,
                      },
                      {
                        id: 'fantasy',
                        label: `Fantasy (${PET_SPECIES_CATALOG.filter((s) => s.category === 'fantasy').length})`,
                      },
                      {
                        id: 'robots',
                        label: `Robots (${PET_SPECIES_CATALOG.filter((s) => s.category === 'robots').length})`,
                      },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`py-2 px-2 rounded-xl text-xs font-medium cursor-pointer ${
                        categoryFilter === cat.id
                          ? 'bg-[#22D3EE]/20 border border-[#22D3EE] text-white'
                          : 'bg-white/[0.04] border border-white/[0.08] text-[#9BA6C5] hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {visibleSpecies.map((sp) => {
                    const active = draft.species === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => selectSpecies(sp.id)}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#171E3E] border-[#22D3EE]'
                            : 'bg-white/[0.03] border-white/[0.08] hover:border-white/[0.22]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white">{sp.name}</span>
                          <span className="flex items-center gap-1 shrink-0">
                            <span
                              className="w-3 h-3 rounded-full border border-white/25"
                              style={{ backgroundColor: sp.defaultPrimary }}
                            />
                            <span
                              className="w-3 h-3 rounded-full border border-white/25"
                              style={{ backgroundColor: sp.defaultAccent }}
                            />
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#8E99B8] leading-snug">
                          {sp.tagline}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {activeTab === 'skins' && (
              <>
                {/* 6 Premium AI Pet Collections */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-white">
                      Premium Pet Collections ({PREMIUM_PET_COLLECTIONS.length})
                    </p>
                    <span className="text-[10px] text-[#22D3EE]">1-Click Theme</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {PREMIUM_PET_COLLECTIONS.map((col) => (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => applyPetCollection(col)}
                        className="p-2.5 rounded-xl border border-white/[0.09] bg-white/[0.03] hover:border-[#22D3EE]/60 text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-semibold text-white truncate">
                            {col.name}
                          </span>
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: col.accentHex }}
                          />
                        </div>
                        <p className="mt-0.5 text-[10px] text-[#8E99B8] line-clamp-2 leading-snug">
                          {col.tagline}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Procedural Surface Patterns & Animated Aura VFX */}
                <div className="space-y-3 pt-2 border-t border-white/[0.08]">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white">Coat &amp; Surface Pattern</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {PET_SURFACE_PATTERNS.map((pat) => (
                        <button
                          key={pat.id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              appearance: { ...prev.appearance, surfacePattern: pat.id },
                            }))
                          }
                          className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-medium text-left cursor-pointer ${
                            (draft.appearance.surfacePattern ?? 'solid') === pat.id
                              ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                          }`}
                        >
                          {pat.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white">Animated Aura VFX</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {PET_AURA_EFFECTS.map((aura) => (
                        <button
                          key={aura.id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              appearance: { ...prev.appearance, auraEffect: aura.id },
                            }))
                          }
                          className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-medium text-left cursor-pointer ${
                            (draft.appearance.auraEffect ?? 'none') === aura.id
                              ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                          }`}
                        >
                          {aura.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-white">
                      Material, Texture &amp; Particle Skins ({PET_SKIN_PRESETS.length})
                    </p>
                    <span className="text-[10px] text-[#22D3EE]">Procedural PBR Maps</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {PET_SKIN_PRESETS.map((skin) => {
                      const unlocked = isSkinUnlocked(skin.id, skin.starterOwned);
                      const active = draft.appearance.skinPreset === skin.id;
                      return (
                        <button
                          key={skin.id}
                          type="button"
                          onClick={() => applySkinPreset(skin.id)}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'bg-[#171E3E] border-[#22D3EE] ring-1 ring-[#22D3EE]/50'
                              : unlocked
                                ? 'bg-white/[0.03] border-white/[0.08] hover:border-white/[0.22]'
                                : 'bg-white/[0.02] border-white/[0.06] opacity-75'
                          }`}
                        >
                          <div
                            className={`h-7 w-full rounded-lg bg-gradient-to-r ${skin.swatchGradient} mb-2 border border-white/15`}
                          />
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-xs font-semibold text-white truncate">{skin.name}</p>
                            {!unlocked && <Lock className="w-3 h-3 text-amber-300 shrink-0" />}
                          </div>
                          <p className="mt-0.5 text-[10px] text-[#8E99B8] leading-snug">
                            {unlocked ? skin.subtitle : skin.unlockHint}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Tint & Glow Colors */}
                <div className="space-y-3 pt-2 border-t border-white/[0.08]">
                  <div>
                    <p className="text-xs font-semibold text-white mb-2">
                      Base Pigment (Active on Species Signature)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {PET_COLOR_SWATCHES.map((c) => (
                        <button
                          key={`p-${c.hex}`}
                          type="button"
                          title={c.label}
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              appearance: { ...prev.appearance, primaryColor: c.hex },
                            }))
                          }
                          className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                            draft.appearance.primaryColor.toLowerCase() === c.hex.toLowerCase()
                              ? 'border-white scale-110'
                              : 'border-white/20'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-white mb-2">Accent & Eye Glow</p>
                    <div className="flex flex-wrap gap-2">
                      {PET_COLOR_SWATCHES.map((c) => (
                        <button
                          key={`a-${c.hex}`}
                          type="button"
                          title={c.label}
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              appearance: {
                                ...prev.appearance,
                                accentColor: c.hex,
                                eyeColor: c.hex,
                              },
                            }))
                          }
                          className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                            draft.appearance.accentColor.toLowerCase() === c.hex.toLowerCase()
                              ? 'border-white scale-110'
                              : 'border-white/20'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-white">Eye Style</p>
                    <div className="grid grid-cols-2 gap-2">
                      {PET_EYE_STYLES.map((e) => (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              appearance: { ...prev.appearance, eyeStyle: e.id },
                            }))
                          }
                          className={`py-2 px-3 rounded-xl border text-xs font-medium cursor-pointer ${
                            draft.appearance.eyeStyle === e.id
                              ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                          }`}
                        >
                          {e.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'gear' && (
              <>
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">Collars, Scarves & Outfits</p>
                  <div className="grid grid-cols-2 gap-2">
                    {PET_OUTFITS.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            equippedItems: { ...prev.equippedItems, outfit: o.id },
                          }))
                        }
                        className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                          draft.equippedItems.outfit === o.id
                            ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC]'
                        }`}
                      >
                        <p className="text-xs font-semibold">{o.name}</p>
                        <p className="text-[10px] text-[#8E99B8]">{o.category}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-white">
                      Compatible Accessories ({activeSpeciesSpec.archetype})
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {PET_ACCESSORIES.map((a) => {
                      const compatible = isPetAccessoryCompatible(a.id, draft.species);
                      const unlocked = isAccUnlocked(a.id, a.starterOwned);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          disabled={!compatible}
                          onClick={() => {
                            if (!unlocked) {
                              showToast(`Locked: ${a.unlockHint}`);
                              return;
                            }
                            setDraft((prev) => ({
                              ...prev,
                              equippedItems: { ...prev.equippedItems, accessory: a.id },
                            }));
                          }}
                          className={`p-2.5 rounded-xl border text-left transition-colors ${
                            !compatible
                              ? 'bg-white/[0.015] border-white/[0.05] text-[#5B6580] cursor-not-allowed'
                              : draft.equippedItems.accessory === a.id
                                ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-white cursor-pointer'
                                : 'bg-white/[0.03] border-white/[0.08] text-[#B6C0DC] cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold truncate">{a.name}</span>
                            {!unlocked && compatible && (
                              <Lock className="w-3 h-3 text-amber-300 shrink-0" />
                            )}
                          </div>
                          <p className="text-[10px] text-[#8E99B8]">
                            {!compatible
                              ? `Not for ${activeSpeciesSpec.archetype} species`
                              : !unlocked && a.unlockHint
                                ? a.unlockHint
                                : a.category}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'personality' && (
              <div className="space-y-3">
                <p className="text-xs text-[#9BA6C5]">
                  Your pet’s personality directly guides its live Gemini conversation tone, language style, and reactions.
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {PET_PERSONALITIES.map((p) => {
                    const active = draft.personality === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, personality: p.id }))}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#171E3E] border-[#22D3EE]'
                            : 'bg-white/[0.03] border-white/[0.08] hover:border-white/[0.22]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-white">{p.id}</span>
                          <span className="text-[11px] text-[#8E99B8]">{p.tagline}</span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#9BA6C5]">{p.conversationStyle}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === 'inventory' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white inline-flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-[#22D3EE]" />
                    <span>Pet Cosmetics Inventory</span>
                  </span>
                  <span className="text-[#8E99B8]">
                    {draft.inventory.filter((i) => i.unlocked).length}/{draft.inventory.length} Owned
                  </span>
                </div>
                <div className="space-y-2">
                  {draft.inventory.map((item) => {
                    const equipped =
                      (item.slot === 'skin' && draft.appearance.skinPreset === item.itemKey) ||
                      (item.slot === 'outfit' && draft.equippedItems.outfit === item.itemKey) ||
                      (item.slot === 'accessory' &&
                        draft.equippedItems.accessory === item.itemKey);

                    const handleEquip = () => {
                      if (!item.unlocked) {
                        showToast(`Unlock in Living Universe: ${item.unlockRequirement ?? 'Explore zones'}`);
                        return;
                      }
                      if (item.slot === 'skin') {
                        applySkinPreset(item.itemKey as AiPetProfile['appearance']['skinPreset']);
                      } else if (item.slot === 'outfit') {
                        setDraft((prev) => ({
                          ...prev,
                          equippedItems: {
                            ...prev.equippedItems,
                            outfit: item.itemKey as AiPetProfile['equippedItems']['outfit'],
                          },
                        }));
                      } else {
                        const accId = item.itemKey as AiPetProfile['equippedItems']['accessory'];
                        if (!isPetAccessoryCompatible(accId, draft.species)) {
                          showToast(`${item.label} is not compatible with ${activeSpeciesSpec.name}.`);
                          return;
                        }
                        setDraft((prev) => ({
                          ...prev,
                          equippedItems: { ...prev.equippedItems, accessory: accId },
                        }));
                      }
                    };

                    return (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-xs font-medium text-white">{item.label}</p>
                          <p className="text-[11px] text-[#8E99B8]">
                            {item.slot} · {item.rarity}
                            {!item.unlocked && item.unlockRequirement
                              ? ` · ${item.unlockRequirement}`
                              : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleEquip}
                          className={`px-3 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                            !item.unlocked
                              ? 'bg-amber-500/15 text-amber-200'
                              : equipped
                                ? 'bg-[#22D3EE]/20 text-[#22D3EE]'
                                : 'bg-white/[0.06] text-[#D8DFF2] hover:bg-white/[0.12]'
                          }`}
                        >
                          {!item.unlocked ? 'Locked' : equipped ? 'Equipped' : 'Equip'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
