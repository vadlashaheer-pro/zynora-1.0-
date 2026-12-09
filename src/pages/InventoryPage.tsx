import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Car,
  Check,
  Crown,
  Globe2,
  Heart,
  Lock,
  Package,
  Search,
  Shirt,
  Sparkles,
  Star,
  Trash2,
  Unlock,
  UserRound,
  Wand2,
  X,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { useZynora } from '../context/ZynoraContext';
import {
  PET_SPECIES_MAP,
  isPetAccessoryCompatible,
} from '../data/characterCatalogs';
import {
  PREMIUM_AVATAR_SKINS,
  PREMIUM_AVATAR_SKIN_MAP,
  PREMIUM_SKIN_COLLECTIONS,
  SKIN_RARITY_STYLES,
  STARTER_OWNED_SKIN_IDS,
  type PremiumAvatarSkinSpec,
} from '../data/skinCollections';
import { VEHICLE_CATEGORIES, createDefaultVehicleProfile } from '../data/vehicleCatalog';
import type {
  AiPetProfile,
  AvatarOutfitPreset,
  AvatarSkinCollectionId,
  SavedAvatarSlot,
  SkinRarity,
} from '../types/characters';

type VaultTab = 'skins' | 'wardrobe' | 'pets' | 'vehicles';

export function InventoryPage() {
  const navigate = useNavigate();
  const {
    userAvatar,
    aiPet,
    vehicleGarage,
    worldProgress,
    saveUserAvatarProfile,
    saveAiPetProfile,
    saveVehicleConfig,
    toggleFavoriteVehicle,
    showToast,
  } = useZynora();

  const [activeTab, setActiveTab] = useState<VaultTab>('skins');
  const [search, setSearch] = useState('');
  const [collectionFilter, setCollectionFilter] = useState<'all' | AvatarSkinCollectionId>('all');
  const [rarityFilter, setRarityFilter] = useState<'All' | SkinRarity>('All');
  const [ownedOnly, setOwnedOnly] = useState(false);

  const ownedSkinSet = useMemo(() => {
    const s = new Set<string>(STARTER_OWNED_SKIN_IDS);
    for (const id of userAvatar.ownedSkinIds ?? []) s.add(id);
    return s;
  }, [userAvatar.ownedSkinIds]);

  const favoriteSkinSet = useMemo(
    () => new Set<string>(userAvatar.favoriteSkinIds ?? []),
    [userAvatar.favoriteSkinIds]
  );

  const activeSkin = userAvatar.equippedSkinId
    ? PREMIUM_AVATAR_SKIN_MAP[userAvatar.equippedSkinId]
    : null;
  const activePetSpecies = PET_SPECIES_MAP[aiPet.species] ?? PET_SPECIES_MAP['aether-bot'];
  const activeVehicleCat = vehicleGarage.selectedCategory ?? 'sports-car';
  const activeVehicleSpec =
    VEHICLE_CATEGORIES.find((v) => v.id === activeVehicleCat) ?? VEHICLE_CATEGORIES[0];
  const activeVehicleCfg =
    vehicleGarage.configs[activeVehicleCat] ?? createDefaultVehicleProfile(activeVehicleCat);

  const q = search.trim().toLowerCase();

  const filteredSkins = useMemo(() => {
    return PREMIUM_AVATAR_SKINS.filter((skin) => {
      if (collectionFilter !== 'all' && skin.collectionId !== collectionFilter) return false;
      if (rarityFilter !== 'All' && skin.rarity !== rarityFilter) return false;
      if (ownedOnly && !ownedSkinSet.has(skin.id)) return false;
      if (
        q &&
        !skin.name.toLowerCase().includes(q) &&
        !skin.collectionId.toLowerCase().includes(q) &&
        !skin.rarity.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [collectionFilter, rarityFilter, ownedOnly, ownedSkinSet, q]);

  const savedOutfits = useMemo(() => {
    const list = [...(userAvatar.savedOutfits ?? [])].sort(
      (a, b) => Number(Boolean(b.favorite)) - Number(Boolean(a.favorite))
    );
    if (!q) return list;
    return list.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        (o.styleTag ?? '').toLowerCase().includes(q) ||
        o.appearance.topStyle.toLowerCase().includes(q)
    );
  }, [userAvatar.savedOutfits, q]);

  const savedCharacters = useMemo(() => {
    const list = userAvatar.savedCharacters ?? [];
    if (!q) return list;
    return list.filter(
      (c) => c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)
    );
  }, [userAvatar.savedCharacters, q]);

  const filteredPetItems = useMemo(() => {
    if (!q) return aiPet.inventory;
    return aiPet.inventory.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.slot.toLowerCase().includes(q) ||
        item.rarity.toLowerCase().includes(q)
    );
  }, [aiPet.inventory, q]);

  const handleEquipOrUnlockSkin = async (skin: PremiumAvatarSkinSpec) => {
    const owned = ownedSkinSet.has(skin.id);
    if (owned) {
      const nextSkinId = userAvatar.equippedSkinId === skin.id ? null : skin.id;
      await saveUserAvatarProfile({ ...userAvatar, equippedSkinId: nextSkinId });
      return;
    }
    if (worldProgress.xp < skin.unlockXpRequired) {
      showToast(
        `Locked: Earn ${skin.unlockXpRequired - worldProgress.xp} more Explorer XP in Zynora World (or preview live in Avatar Studio).`
      );
      return;
    }
    const nextOwned = Array.from(
      new Set([...(userAvatar.ownedSkinIds ?? STARTER_OWNED_SKIN_IDS), skin.id])
    );
    await saveUserAvatarProfile({
      ...userAvatar,
      ownedSkinIds: nextOwned,
      equippedSkinId: skin.id,
    });
    showToast(`Unlocked & equipped "${skin.name}"!`);
  };

  const handleToggleFavSkin = async (skinId: string) => {
    const curr = userAvatar.favoriteSkinIds ?? [];
    const next = curr.includes(skinId) ? curr.filter((id) => id !== skinId) : [...curr, skinId];
    await saveUserAvatarProfile({ ...userAvatar, favoriteSkinIds: next });
  };

  const handleEquipOutfit = async (preset: AvatarOutfitPreset) => {
    await saveUserAvatarProfile({
      ...userAvatar,
      equippedSkinId: preset.equippedSkinId ?? null,
      appearance: { ...userAvatar.appearance, ...preset.appearance },
      equippedItems: { ...userAvatar.equippedItems, ...preset.equippedItems },
    });
    showToast(`Equipped saved outfit "${preset.name}".`);
  };

  const handleToggleFavOutfit = async (id: string) => {
    await saveUserAvatarProfile({
      ...userAvatar,
      savedOutfits: (userAvatar.savedOutfits ?? []).map((o) =>
        o.id === id ? { ...o, favorite: !o.favorite } : o
      ),
    });
  };

  const handleDeleteOutfit = async (id: string) => {
    await saveUserAvatarProfile({
      ...userAvatar,
      savedOutfits: (userAvatar.savedOutfits ?? []).filter((o) => o.id !== id),
    });
  };

  const handleSwitchCharacter = async (slot: SavedAvatarSlot) => {
    await saveUserAvatarProfile({
      ...userAvatar,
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
    });
    showToast(`Active avatar switched to "${slot.name}".`);
  };

  const handleDeleteCharacter = async (slotId: string) => {
    await saveUserAvatarProfile({
      ...userAvatar,
      savedCharacters: (userAvatar.savedCharacters ?? []).filter((c) => c.id !== slotId),
    });
  };

  const handleEquipPetItem = async (item: AiPetProfile['inventory'][number]) => {
    if (!item.unlocked) {
      showToast(`Locked: ${item.unlockRequirement ?? 'Explore Zynora World to unlock.'}`);
      return;
    }
    if (item.slot === 'skin') {
      await saveAiPetProfile({
        ...aiPet,
        appearance: {
          ...aiPet.appearance,
          skinPreset: item.itemKey as AiPetProfile['appearance']['skinPreset'],
        },
      });
    } else if (item.slot === 'outfit') {
      await saveAiPetProfile({
        ...aiPet,
        equippedItems: {
          ...aiPet.equippedItems,
          outfit: item.itemKey as AiPetProfile['equippedItems']['outfit'],
        },
      });
    } else {
      const accId = item.itemKey as AiPetProfile['equippedItems']['accessory'];
      if (!isPetAccessoryCompatible(accId, aiPet.species)) {
        showToast(`${item.label} is incompatible with ${activePetSpecies.name}.`);
        return;
      }
      await saveAiPetProfile({
        ...aiPet,
        equippedItems: {
          ...aiPet.equippedItems,
          accessory: accId,
        },
      });
    }
  };

  const petOwnedCount = aiPet.inventory.filter((i) => i.unlocked).length;

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#22D3EE]">
            Unified Locker · Synced with Zynora World
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-white">
            Inventory &amp; Loadout Vault
          </h2>
          <p className="mt-1 text-sm text-[#9BA6C5]">
            Manage owned Legendary Skins, saved avatars, outfits, AI pet gear, and your 8-class vehicle fleet from one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="px-3.5 py-2 rounded-xl bg-[#0D1326] border border-white/[0.09] text-xs">
            <span className="text-[#8E9AB9]">Explorer XP</span>
            <span className="mx-2 text-white/20">·</span>
            <span className="font-mono font-semibold text-[#22D3EE] tabular-nums">
              {worldProgress.xp.toLocaleString()} XP
            </span>
          </div>
          <Button size="sm" onClick={() => navigate('/world')}>
            <Globe2 className="w-4 h-4" aria-hidden="true" />
            <span>Enter Zynora World</span>
          </Button>
        </div>
      </div>

      {/* Active World Loadout Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Active Avatar & Skin */}
        <div className="rounded-2xl zynora-surface p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#8E9AB9]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#22D3EE]">
                <UserRound className="w-3.5 h-3.5" aria-hidden="true" />
                Active Avatar
              </span>
              <span className="capitalize">{userAvatar.category ?? 'female'}</span>
            </div>
            <h3 className="font-display text-lg font-semibold text-white truncate">
              {userAvatar.displayName}
            </h3>
            <p className="text-xs text-[#9BA6C5]">
              {activeSkin
                ? `Equipped Skin: ${activeSkin.name} (${activeSkin.rarity})`
                : `Modular Wardrobe · ${userAvatar.appearance.topStyle} / ${userAvatar.appearance.bottomStyle}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" fullWidth onClick={() => navigate('/avatar')}>
              Customize Avatar
            </Button>
            {activeSkin && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void saveUserAvatarProfile({ ...userAvatar, equippedSkinId: null })}
              >
                Unequip Skin
              </Button>
            )}
          </div>
        </div>

        {/* Active AI Pet */}
        <div className="rounded-2xl zynora-surface p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#8E9AB9]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#A78BFA]">
                <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                Active AI Pet
              </span>
              <span>{aiPet.personality}</span>
            </div>
            <h3 className="font-display text-lg font-semibold text-white truncate">
              {aiPet.petName}
            </h3>
            <p className="text-xs text-[#9BA6C5]">
              {activePetSpecies.name} · Pattern: {aiPet.appearance.surfacePattern ?? 'solid'} · Aura:{' '}
              {aiPet.appearance.auraEffect ?? 'none'}
            </p>
          </div>
          <Button size="sm" variant="secondary" fullWidth onClick={() => navigate('/pet-studio')}>
            Open Pet Studio
          </Button>
        </div>

        {/* Active Garage Vehicle */}
        <div className="rounded-2xl zynora-surface p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#8E9AB9]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#38BDF8]">
                <Car className="w-3.5 h-3.5" aria-hidden="true" />
                Active Vehicle Build
              </span>
              <span className="tabular-nums">{activeVehicleSpec.topSpeedKmh} km/h</span>
            </div>
            <div className="flex items-center gap-2">
              <span
                className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0"
                style={{ backgroundColor: activeVehicleCfg.bodyColor }}
              />
              <h3 className="font-display text-lg font-semibold text-white truncate">
                {activeVehicleCfg.customName || activeVehicleSpec.name}
              </h3>
            </div>
            <p className="text-xs text-[#9BA6C5] capitalize">
              {activeVehicleCfg.paintFinish} · {activeVehicleCfg.rimStyle} rims ·{' '}
              {activeVehicleCfg.vfx === 'none' ? 'No VFX' : activeVehicleCfg.vfx}
            </p>
          </div>
          <Button size="sm" variant="secondary" fullWidth onClick={() => navigate('/garage')}>
            Open 3D Garage
          </Button>
        </div>
      </section>

      {/* Vault Tabs + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {(
            [
              {
                id: 'skins',
                label: `Legendary Skins (${ownedSkinSet.size}/${PREMIUM_AVATAR_SKINS.length})`,
                icon: Crown,
              },
              {
                id: 'wardrobe',
                label: `Wardrobe & Avatars (${(userAvatar.savedOutfits ?? []).length + (userAvatar.savedCharacters ?? []).length})`,
                icon: Shirt,
              },
              {
                id: 'pets',
                label: `Pet Cosmetics (${petOwnedCount}/${aiPet.inventory.length})`,
                icon: Sparkles,
              },
              {
                id: 'vehicles',
                label: `Vehicle Fleet (${VEHICLE_CATEGORIES.length})`,
                icon: Car,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#7C5CFF] text-white'
                    : 'bg-white/[0.04] text-[#9BA6C5] hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72 shrink-0">
          <Search className="w-3.5 h-3.5 text-[#7E89A9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vault items..."
            className="w-full h-9 pl-8 pr-8 rounded-xl bg-[#0D1326] border border-white/[0.1] text-xs text-white placeholder:text-[#6E7A9C] focus:outline-none focus:border-[#22D3EE]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear vault search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7E89A9] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: LEGENDARY SKINS */}
      {activeTab === 'skins' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCollectionFilter('all')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  collectionFilter === 'all'
                    ? 'bg-[#22D3EE] text-[#050A14] font-semibold'
                    : 'bg-white/[0.04] text-[#9BA6C5] hover:text-white'
                }`}
              >
                All Collections
              </button>
              {PREMIUM_SKIN_COLLECTIONS.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setCollectionFilter(col.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                    collectionFilter === col.id
                      ? 'bg-[#22D3EE] text-[#050A14] font-semibold'
                      : 'bg-white/[0.04] text-[#9BA6C5] hover:text-white'
                  }`}
                >
                  {col.name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <select
                value={rarityFilter}
                onChange={(e) => setRarityFilter(e.target.value as 'All' | SkinRarity)}
                aria-label="Filter by rarity"
                className="h-8 px-2.5 rounded-lg bg-[#0D1326] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-[#22D3EE]"
              >
                <option value="All">All Rarities</option>
                <option value="Common">Common</option>
                <option value="Rare">Rare</option>
                <option value="Epic">Epic</option>
                <option value="Legendary">Legendary</option>
                <option value="Mythic">Mythic</option>
              </select>
              <button
                type="button"
                onClick={() => setOwnedOnly((v) => !v)}
                className={`h-8 px-3 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap ${
                  ownedOnly
                    ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                    : 'bg-white/[0.04] border-white/[0.1] text-[#9BA6C5] hover:text-white'
                }`}
              >
                Owned Only
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredSkins.map((skin) => {
              const owned = ownedSkinSet.has(skin.id);
              const equipped = userAvatar.equippedSkinId === skin.id;
              const fav = favoriteSkinSet.has(skin.id);
              const canUnlock = !owned && worldProgress.xp >= skin.unlockXpRequired;
              const rStyle = SKIN_RARITY_STYLES[skin.rarity];

              return (
                <article
                  key={skin.id}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                    equipped
                      ? 'bg-[#121A36] border-[#22D3EE]'
                      : 'bg-[#0B0F20] border-white/[0.09]'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div
                      className="h-14 rounded-xl border border-white/10 flex items-center justify-between px-3"
                      style={{
                        background: `linear-gradient(135deg, ${skin.primaryHex}, ${skin.secondaryHex} 65%, ${skin.accentHex})`,
                      }}
                    >
                      <span className="text-[11px] font-semibold text-white drop-shadow">
                        {skin.rarity}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleToggleFavSkin(skin.id)}
                        aria-label={`Favorite ${skin.name}`}
                        className="p-1.5 rounded-lg bg-black/35 text-white hover:bg-black/55 cursor-pointer"
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${fav ? 'fill-[#EC4899] text-[#EC4899]' : ''}`}
                        />
                      </button>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-sm font-semibold text-white truncate">
                          {skin.name}
                        </h4>
                        {owned ? (
                          <span className={`text-[11px] font-medium ${rStyle.text}`}>Owned</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-amber-300 tabular-nums">
                            <Lock className="w-3 h-3" />
                            {skin.unlockXpRequired} XP
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#95A0BF] line-clamp-2 leading-relaxed">
                        {skin.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-white/[0.07]">
                    <Button
                      size="sm"
                      variant={equipped ? 'secondary' : 'primary'}
                      fullWidth
                      onClick={() => void handleEquipOrUnlockSkin(skin)}
                    >
                      {equipped ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Equipped</span>
                        </>
                      ) : owned ? (
                        <span>Equip Skin</span>
                      ) : canUnlock ? (
                        <>
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Unlock &amp; Equip</span>
                        </>
                      ) : (
                        <span>Locked ({worldProgress.xp}/{skin.unlockXpRequired})</span>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => navigate('/avatar')}
                      title="Preview 3D in Avatar Studio"
                    >
                      3D
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: WARDROBE & SAVED AVATARS */}
      {activeTab === 'wardrobe' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">
                Saved Outfits ({savedOutfits.length})
              </h3>
              <Button size="sm" variant="secondary" onClick={() => navigate('/avatar')}>
                Create Outfit
              </Button>
            </div>
            {savedOutfits.length === 0 ? (
              <div className="rounded-2xl zynora-surface p-8 text-center text-xs text-[#8E9AB9]">
                No saved outfits yet. Build custom combinations in Avatar Studio and save them here.
              </div>
            ) : (
              <div className="space-y-2.5">
                {savedOutfits.map((outfit) => (
                  <div
                    key={outfit.id}
                    className="rounded-xl zynora-surface p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{outfit.name}</p>
                      <p className="text-xs text-[#8E9AB9] capitalize">
                        {outfit.styleTag ?? 'Custom'} · {outfit.appearance.topStyle} ·{' '}
                        {outfit.appearance.bottomStyle}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleFavOutfit(outfit.id)}
                        aria-label={`Favorite ${outfit.name}`}
                        className={`p-2 rounded-lg bg-white/[0.04] cursor-pointer ${
                          outfit.favorite ? 'text-amber-300' : 'text-[#8E9AB9] hover:text-white'
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${outfit.favorite ? 'fill-current' : ''}`} />
                      </button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void handleEquipOutfit(outfit)}
                      >
                        Equip
                      </Button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteOutfit(outfit.id)}
                        aria-label={`Delete ${outfit.name}`}
                        className="p-2 rounded-lg text-[#7E89A9] hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">
                Saved Character Presets ({savedCharacters.length})
              </h3>
              <Button size="sm" variant="secondary" onClick={() => navigate('/avatar')}>
                New Character
              </Button>
            </div>
            {savedCharacters.length === 0 ? (
              <div className="rounded-2xl zynora-surface p-8 text-center text-xs text-[#8E9AB9]">
                Save Male, Female, or Fantasy characters in Avatar Studio to switch between them instantly.
              </div>
            ) : (
              <div className="space-y-2.5">
                {savedCharacters.map((slot) => {
                  const isActive =
                    slot.name === userAvatar.displayName &&
                    slot.category === userAvatar.category &&
                    slot.modelId === userAvatar.modelId;
                  return (
                    <div
                      key={slot.id}
                      className={`rounded-xl border p-4 flex items-center justify-between gap-3 ${
                        isActive
                          ? 'bg-[#121A36] border-[#22D3EE]'
                          : 'bg-[#0B0F20] border-white/[0.08]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{slot.name}</p>
                        <p className="text-xs text-[#8E9AB9] capitalize">
                          {slot.category}
                          {slot.fantasyType ? ` · ${slot.fantasyType}` : ''}
                          {slot.equippedSkinId
                            ? ` · ${PREMIUM_AVATAR_SKIN_MAP[slot.equippedSkinId]?.name ?? slot.equippedSkinId}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          size="sm"
                          variant={isActive ? 'secondary' : 'primary'}
                          onClick={() => void handleSwitchCharacter(slot)}
                        >
                          {isActive ? 'Active' : 'Activate'}
                        </Button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCharacter(slot.id)}
                          aria-label={`Delete ${slot.name}`}
                          className="p-2 rounded-lg text-[#7E89A9] hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: PET COSMETICS */}
      {activeTab === 'pets' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPetItems.map((item) => {
            const equipped =
              (item.slot === 'skin' && aiPet.appearance.skinPreset === item.itemKey) ||
              (item.slot === 'outfit' && aiPet.equippedItems.outfit === item.itemKey) ||
              (item.slot === 'accessory' && aiPet.equippedItems.accessory === item.itemKey);
            const compatible =
              item.slot !== 'accessory' ||
              isPetAccessoryCompatible(
                item.itemKey as AiPetProfile['equippedItems']['accessory'],
                aiPet.species
              );

            return (
              <div
                key={item.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                  equipped
                    ? 'bg-[#121A36] border-[#22D3EE]'
                    : 'bg-[#0B0F20] border-white/[0.09]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#8E9AB9]">
                    <span className="capitalize">
                      {item.slot} · {item.rarity}
                    </span>
                    {!item.unlocked && (
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Lock className="w-3 h-3" />
                        Locked
                      </span>
                    )}
                  </div>
                  <h4 className="font-display text-sm font-semibold text-white">{item.label}</h4>
                  {!item.unlocked && item.unlockRequirement && (
                    <p className="text-xs text-[#8E9AB9]">{item.unlockRequirement}</p>
                  )}
                  {!compatible && (
                    <p className="text-[11px] text-rose-300">
                      Incompatible with {activePetSpecies.name}
                    </p>
                  )}
                </div>

                <Button
                  size="sm"
                  variant={equipped ? 'secondary' : 'primary'}
                  fullWidth
                  disabled={!compatible}
                  onClick={() => void handleEquipPetItem(item)}
                >
                  {!item.unlocked ? 'Locked' : equipped ? 'Equipped' : 'Equip on ' + aiPet.petName}
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: VEHICLE FLEET */}
      {activeTab === 'vehicles' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {VEHICLE_CATEGORIES.map((spec) => {
            const cfg = vehicleGarage.configs[spec.id] ?? createDefaultVehicleProfile(spec.id);
            const fav = vehicleGarage.favoriteCategories.includes(spec.id);
            const isSelected = activeVehicleCat === spec.id;

            return (
              <article
                key={spec.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 ${
                  isSelected
                    ? 'bg-[#121A36] border-[#22D3EE]'
                    : 'bg-[#0B0F20] border-white/[0.09]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#22D3EE]">{spec.terrain}</span>
                    <button
                      type="button"
                      onClick={() => toggleFavoriteVehicle(spec.id)}
                      aria-label={`Favorite ${spec.name}`}
                      className="p-1 text-[#8E9AB9] hover:text-white cursor-pointer"
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${fav ? 'fill-[#EC4899] text-[#EC4899]' : ''}`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className="w-4 h-4 rounded-full border border-white/25 shrink-0"
                      style={{ backgroundColor: cfg.bodyColor }}
                    />
                    <span
                      className="w-3 h-3 rounded-full border border-white/25 shrink-0"
                      style={{ backgroundColor: cfg.accentColor }}
                    />
                    <h4 className="font-display text-sm font-semibold text-white truncate">
                      {cfg.customName || spec.name}
                    </h4>
                  </div>

                  <p className="text-xs text-[#8E9AB9] capitalize">
                    {spec.topSpeedKmh} km/h · {cfg.paintFinish} · {cfg.rimStyle}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    fullWidth
                    onClick={() => {
                      saveVehicleConfig(cfg);
                      navigate('/garage');
                    }}
                  >
                    Customize
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      saveVehicleConfig(cfg);
                      navigate('/world?region=modern-city');
                    }}
                  >
                    Drive
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Honest Persistence Footnote */}
      <div className="rounded-xl bg-[#0A0E1E] border border-white/[0.07] px-4 py-3 flex items-center gap-2.5 text-xs text-[#8E9AB9]">
        <Package className="w-4 h-4 text-[#22D3EE] shrink-0" aria-hidden="true" />
        <span>
          Inventory ownership, Explorer XP unlocks, saved avatars, pet gear, and vehicle builds persist locally in your browser workspace and sync live with Zynora World.
        </span>
      </div>
    </div>
  );
}
