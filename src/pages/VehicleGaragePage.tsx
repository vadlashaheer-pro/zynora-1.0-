import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Car,
  Check,
  Compass,
  Heart,
  RotateCcw,
  RotateCw,
  Save,
  Shuffle,
  Sparkles,
  Sun,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useZynora } from '../context/ZynoraContext';
import {
  VEHICLE_CATEGORIES,
  VEHICLE_DECALS,
  VEHICLE_EXTERIOR_ACCESSORIES,
  VEHICLE_INTERIOR_THEMES,
  VEHICLE_LIGHT_TINTS,
  VEHICLE_PAINT_COLORS,
  VEHICLE_PAINT_FINISHES,
  VEHICLE_RIM_STYLES,
  VEHICLE_VFX_OPTIONS,
  createDefaultVehicleProfile,
} from '../data/vehicleCatalog';
import type { VehicleCategoryId, VehicleCustomizationProfile } from '../types/vehicles';
import {
  VehicleGarageViewport3D,
  type GarageCameraAngle,
  type GarageLightingPreset,
  type VehicleGarageViewportHandle,
} from '../components/three/VehicleGarageViewport3D';
import { Button } from '../components/ui/Button';

type GarageTab = 'paint' | 'wheels' | 'exterior' | 'interior';

const SHOWROOM_LIGHTS: { id: GarageLightingPreset; label: string }[] = [
  { id: 'showroom', label: 'Showroom' },
  { id: 'neon-bay', label: 'Neon Bay' },
  { id: 'sunset-coast', label: 'Sunset' },
  { id: 'alpine-day', label: 'Alpine' },
];

export function VehicleGaragePage() {
  const navigate = useNavigate();
  const {
    vehicleGarage,
    saveVehicleConfig,
    resetVehicleConfig,
    toggleFavoriteVehicle,
    settings,
  } = useZynora();

  const viewportRef = useRef<VehicleGarageViewportHandle | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<VehicleCategoryId>(
    vehicleGarage.selectedCategory ?? 'sports-car'
  );
  const [draft, setDraft] = useState<VehicleCustomizationProfile>(
    () =>
      vehicleGarage.configs[vehicleGarage.selectedCategory ?? 'sports-car'] ??
      createDefaultVehicleProfile('sports-car')
  );
  const [activeTab, setActiveTab] = useState<GarageTab>('paint');
  const [lighting, setLighting] = useState<GarageLightingPreset>('showroom');
  const [autoRotate, setAutoRotate] = useState(false);
  const [spinWheels, setSpinWheels] = useState(false);
  const [activeAngle, setActiveAngle] = useState<GarageCameraAngle>('hero');
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    const saved = vehicleGarage.configs[selectedCategory];
    setDraft(saved ? { ...saved } : createDefaultVehicleProfile(selectedCategory));
    setSavedFlag(false);
  }, [selectedCategory, vehicleGarage.configs]);

  const activeSpec =
    VEHICLE_CATEGORIES.find((v) => v.id === selectedCategory) ?? VEHICLE_CATEGORIES[0];
  const isFavorite = vehicleGarage.favoriteCategories.includes(selectedCategory);

  const patchDraft = (patch: Partial<VehicleCustomizationProfile>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setSavedFlag(false);
  };

  const handleSave = () => {
    saveVehicleConfig(draft);
    setSavedFlag(true);
  };

  const handleRandomize = () => {
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    patchDraft({
      bodyColor: pick(VEHICLE_PAINT_COLORS).hex,
      rimColor: pick(VEHICLE_PAINT_COLORS).hex,
      accentColor: pick(VEHICLE_PAINT_COLORS).hex,
      paintFinish: pick(VEHICLE_PAINT_FINISHES).id,
      rimStyle: pick(VEHICLE_RIM_STYLES).id,
      headlightTint: pick(VEHICLE_LIGHT_TINTS).id,
      taillightTint: pick(VEHICLE_LIGHT_TINTS).id,
      exteriorAccessory: pick(VEHICLE_EXTERIOR_ACCESSORIES).id,
      interiorTheme: pick(VEHICLE_INTERIOR_THEMES).id,
      decal: pick(VEHICLE_DECALS).id,
      vfx: pick(VEHICLE_VFX_OPTIONS).id,
    });
  };

  const handleAngle = (angle: GarageCameraAngle) => {
    setActiveAngle(angle);
    viewportRef.current?.setCameraAngle(angle);
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#22D3EE]">
            Zynora 3D Garage · 8 Vehicle Classes
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Vehicle Customization Studio
          </h1>
          <p className="mt-1 text-sm text-[#9BA6C5]">
            Tune paint finishes, forged rims, lighting tints, aero kits, interiors & VFX. Saved builds sync directly to drivable vehicles in Zynora World.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/world?region=modern-city')}
            className="gap-1.5"
          >
            <Compass className="w-4 h-4 text-[#22D3EE]" />
            Test Drive in Zynora City
          </Button>
          <Button variant="secondary" size="sm" onClick={handleRandomize} className="gap-1.5">
            <Shuffle className="w-3.5 h-3.5" />
            Randomize
          </Button>
          <Button variant="primary" size="sm" onClick={handleSave} className="gap-1.5">
            {savedFlag ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            {savedFlag ? 'Saved to World' : 'Save Build'}
          </Button>
        </div>
      </div>

      {/* 8-Class Vehicle Selector Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2">
        {VEHICLE_CATEGORIES.map((v) => {
          const active = v.id === selectedCategory;
          const fav = vehicleGarage.favoriteCategories.includes(v.id);
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => setSelectedCategory(v.id)}
              className={`group relative text-left rounded-xl px-3 py-2.5 border transition-colors ${
                active
                  ? 'bg-[#121933] border-[#22D3EE]/70 text-white'
                  : 'bg-[#0B0F1F] border-white/[0.08] text-[#9BA6C5] hover:border-white/[0.18] hover:text-white'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#22D3EE]">
                  {v.terrain}
                </span>
                {fav && <Heart className="w-3 h-3 fill-[#EC4899] text-[#EC4899]" />}
              </div>
              <p className="mt-0.5 text-xs font-semibold truncate">{v.name}</p>
              <p className="text-[10px] text-[#7E89A9] tabular-nums">{v.topSpeedKmh} km/h</p>
            </button>
          );
        })}
      </div>

      {/* Main Showroom Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: 3D Showroom Viewport */}
        <div className="xl:col-span-7 rounded-2xl border border-white/[0.1] bg-[#090D1C] overflow-hidden">
          {/* Top Viewer Controls (solid dark bar, zero backdrop-blur over WebGL) */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-white/[0.08] bg-[#0B1022]">
            <div className="flex items-center gap-2.5 min-w-0">
              <Car className="w-4 h-4 text-[#22D3EE] shrink-0" />
              <div className="truncate">
                <p className="text-sm font-semibold text-white truncate">
                  {draft.customName || activeSpec.name}
                </p>
                <p className="text-[11px] text-[#8E9AB9] truncate">
                  {activeSpec.topSpeedKmh} km/h · {activeSpec.handlingLabel} · {draft.paintFinish}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => toggleFavoriteVehicle(selectedCategory)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-colors ${
                  isFavorite
                    ? 'bg-[#EC4899]/18 border-[#EC4899]/50 text-[#F9A8D4]'
                    : 'bg-[#12182D] border-white/[0.1] text-[#9BA6C5] hover:text-white'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
                {isFavorite ? 'Favorited' : 'Favorite'}
              </button>
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-colors ${
                  autoRotate
                    ? 'bg-[#22D3EE]/18 border-[#22D3EE]/50 text-[#67E8F9]'
                    : 'bg-[#12182D] border-white/[0.1] text-[#9BA6C5] hover:text-white'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
                Spin
              </button>
              <button
                type="button"
                onClick={() => setSpinWheels((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-colors ${
                  spinWheels
                    ? 'bg-[#7C5CFF]/22 border-[#7C5CFF]/55 text-[#C4B5FD]'
                    : 'bg-[#12182D] border-white/[0.1] text-[#9BA6C5] hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Roll Wheels
              </button>
            </div>
          </div>

          <VehicleGarageViewport3D
            ref={viewportRef}
            config={draft}
            lightingPreset={lighting}
            graphicsQuality={settings.graphics?.quality ?? 'high'}
            shadowsEnabled={settings.graphics?.shadows ?? true}
            reflectionsEnabled={settings.graphics?.reflections ?? true}
            particlesEnabled={settings.graphics?.particleEffects ?? true}
            autoRotate={autoRotate}
            spinWheels={spinWheels}
            className="h-[420px] sm:h-[490px] w-full"
          />

          {/* Bottom Camera Angles + Showroom Lighting Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-white/[0.08] bg-[#0B1022]">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  ['hero', '3/4 Hero'],
                  ['front', 'Front'],
                  ['side', 'Side'],
                  ['rear', 'Rear'],
                  ['top', 'Top'],
                ] as [GarageCameraAngle, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleAngle(id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                    activeAngle === id
                      ? 'bg-[#22D3EE]/20 text-[#67E8F9] border border-[#22D3EE]/45'
                      : 'text-[#9BA6C5] hover:text-white bg-white/[0.03] border border-white/[0.07]'
                  }`}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => viewportRef.current?.zoomBy(-0.9)}
                aria-label="Zoom In"
                className="p-1.5 rounded-lg text-[#9BA6C5] hover:text-white bg-white/[0.03] border border-white/[0.07]"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => viewportRef.current?.zoomBy(0.9)}
                aria-label="Zoom Out"
                className="p-1.5 rounded-lg text-[#9BA6C5] hover:text-white bg-white/[0.03] border border-white/[0.07]"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5 text-[#8E9AB9]" />
              {SHOWROOM_LIGHTS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLighting(l.id)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                    lighting === l.id
                      ? 'bg-white/[0.12] text-white'
                      : 'text-[#8E9AB9] hover:text-white'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Customization Panel */}
        <div className="xl:col-span-5 rounded-2xl border border-white/[0.1] bg-[#0B0F20] overflow-hidden">
          {/* Tabs */}
          <div className="grid grid-cols-4 border-b border-white/[0.08] bg-[#0E1429]">
            {(
              [
                ['paint', 'Paint'],
                ['wheels', 'Wheels & Lights'],
                ['exterior', 'Aero & Decals'],
                ['interior', 'Interior & VFX'],
              ] as [GarageTab, string][]
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`py-3 px-2 text-xs font-semibold transition-colors border-b-2 ${
                  activeTab === tabId
                    ? 'border-[#22D3EE] text-white bg-white/[0.04]'
                    : 'border-transparent text-[#8E9AB9] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-5 space-y-5 max-h-[540px] overflow-y-auto">
            {activeTab === 'paint' && (
              <>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9AB9]">
                    Primary Body Paint
                  </label>
                  <div className="mt-2.5 grid grid-cols-5 gap-2">
                    {VEHICLE_PAINT_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => patchDraft({ bodyColor: c.hex })}
                        title={c.name}
                        className={`h-9 rounded-lg border-2 transition-transform cursor-pointer ${
                          draft.bodyColor === c.hex
                            ? 'border-[#22D3EE] scale-105'
                            : 'border-white/[0.12] hover:scale-105'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9AB9]">
                    Paint Finish Material
                  </label>
                  <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {VEHICLE_PAINT_FINISHES.map((fin) => (
                      <button
                        key={fin.id}
                        type="button"
                        onClick={() => patchDraft({ paintFinish: fin.id })}
                        className={`text-left rounded-xl p-3 border transition-colors cursor-pointer ${
                          draft.paintFinish === fin.id
                            ? 'bg-[#131C3A] border-[#22D3EE]/60 text-white'
                            : 'bg-[#0E1326] border-white/[0.08] text-[#9BA6C5] hover:text-white'
                        }`}
                      >
                        <p className="text-xs font-semibold">{fin.label}</p>
                        <p className="mt-0.5 text-[11px] text-[#7E89A9]">
                          Metal {Math.round(fin.metalness * 100)}% · Coat {Math.round(fin.clearcoat * 100)}%
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9AB9]">
                      Rim &amp; Secondary Trim
                    </label>
                    <div className="mt-2 grid grid-cols-4 gap-1.5">
                      {VEHICLE_PAINT_COLORS.slice(0, 8).map((c) => (
                        <button
                          key={`sec-${c.hex}`}
                          type="button"
                          onClick={() => patchDraft({ rimColor: c.hex })}
                          title={c.name}
                          className={`h-7 rounded-md border-2 cursor-pointer ${
                            draft.rimColor === c.hex
                              ? 'border-white'
                              : 'border-white/[0.12]'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9AB9]">
                      Neon &amp; Decal Accent
                    </label>
                    <div className="mt-2 grid grid-cols-4 gap-1.5">
                      {VEHICLE_PAINT_COLORS.slice(2, 10).map((c) => (
                        <button
                          key={`acc-${c.hex}`}
                          type="button"
                          onClick={() => patchDraft({ accentColor: c.hex })}
                          title={c.name}
                          className={`h-7 rounded-md border-2 cursor-pointer ${
                            draft.accentColor === c.hex
                              ? 'border-white'
                              : 'border-white/[0.12]'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'wheels' && (
              <>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9AB9]">
                    Rim &amp; Wheel Design
                  </label>
                  <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {VEHICLE_RIM_STYLES.map((rim) => (
                      <button
                        key={rim.id}
                        type="button"
                        onClick={() => patchDraft({ rimStyle: rim.id })}
                        className={`w-full text-left rounded-xl px-3.5 py-2.5 border transition-colors cursor-pointer ${
                          draft.rimStyle === rim.id
                            ? 'bg-[#131C3A] border-[#22D3EE]/60 text-white'
                            : 'bg-[#0E1326] border-white/[0.08] text-[#9BA6C5] hover:text-white'
                        }`}
                      >
                        <p className="text-xs font-semibold">{rim.label}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9AB9]">
                    Headlight Tint
                  </label>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {VEHICLE_LIGHT_TINTS.map((tint) => (
                      <button
                        key={`head-${tint.id}`}
                        type="button"
                        onClick={() => patchDraft({ headlightTint: tint.id })}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 border transition-colors cursor-pointer ${
                          draft.headlightTint === tint.id
                            ? 'bg-[#131C3A] border-[#22D3EE]/60 text-white'
                            : 'bg-[#0E1326] border-white/[0.08] text-[#9BA6C5] hover:text-white'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-white/25 shrink-0"
                          style={{ backgroundColor: tint.hex }}
                        />
                        <span className="text-xs font-medium truncate">{tint.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9AB9]">
                    Taillight Tint
                  </label>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {VEHICLE_LIGHT_TINTS.map((tint) => (
                      <button
                        key={`tail-${tint.id}`}
                        type="button"
                        onClick={() => patchDraft({ taillightTint: tint.id })}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 border transition-colors cursor-pointer ${
                          draft.taillightTint === tint.id
                            ? 'bg-[#131C3A] border-[#22D3EE]/60 text-white'
                            : 'bg-[#0E1326] border-white/[0.08] text-[#9BA6C5] hover:text-white'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-white/25 shrink-0"
                          style={{ backgroundColor: tint.hex }}
                        />
                        <span className="text-xs font-medium truncate">{tint.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'exterior' && (
              <>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9AB9]">
                    Exterior Aero &amp; Body Kits
                  </label>
                  <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {VEHICLE_EXTERIOR_ACCESSORIES.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => patchDraft({ exteriorAccessory: acc.id })}
                        className={`text-left rounded-xl p-3 border transition-colors cursor-pointer ${
                          draft.exteriorAccessory === acc.id
                            ? 'bg-[#131C3A] border-[#22D3EE]/60 text-white'
                            : 'bg-[#0E1326] border-white/[0.08] text-[#9BA6C5] hover:text-white'
                        }`}
                      >
                        <p className="text-xs font-semibold">{acc.label}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9AB9]">
                    Body Decals &amp; Livery
                  </label>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {VEHICLE_DECALS.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => patchDraft({ decal: d.id })}
                        className={`text-left rounded-xl px-3 py-2.5 border text-xs font-medium transition-colors cursor-pointer ${
                          draft.decal === d.id
                            ? 'bg-[#131C3A] border-[#22D3EE]/60 text-white'
                            : 'bg-[#0E1326] border-white/[0.08] text-[#9BA6C5] hover:text-white'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'interior' && (
              <>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9AB9]">
                    Custom Vehicle Name
                  </label>
                  <input
                    type="text"
                    maxLength={28}
                    value={draft.customName}
                    onChange={(e) => patchDraft({ customName: e.target.value })}
                    placeholder={activeSpec.name}
                    className="mt-2 w-full rounded-xl bg-[#0E1326] border border-white/[0.12] px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#22D3EE]"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9AB9]">
                    Cabin &amp; Seat Upholstery
                  </label>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {VEHICLE_INTERIOR_THEMES.map((theme) => (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => patchDraft({ interiorTheme: theme.id })}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 border transition-colors cursor-pointer ${
                          draft.interiorTheme === theme.id
                            ? 'bg-[#131C3A] border-[#22D3EE]/60 text-white'
                            : 'bg-[#0E1326] border-white/[0.08] text-[#9BA6C5] hover:text-white'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-white/25 shrink-0"
                          style={{ backgroundColor: theme.hex }}
                        />
                        <span className="text-xs font-medium truncate">{theme.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9AB9]">
                    Special Visual Effects
                  </label>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {VEHICLE_VFX_OPTIONS.map((fx) => (
                      <button
                        key={fx.id}
                        type="button"
                        onClick={() => patchDraft({ vfx: fx.id })}
                        className={`w-full text-left rounded-xl px-3.5 py-2.5 border transition-colors cursor-pointer ${
                          draft.vfx === fx.id
                            ? 'bg-[#131C3A] border-[#22D3EE]/60 text-white'
                            : 'bg-[#0E1326] border-white/[0.08] text-[#9BA6C5] hover:text-white'
                        }`}
                      >
                        <p className="text-xs font-semibold">{fx.label}</p>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Footer actions inside inspector */}
            <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => resetVehicleConfig(selectedCategory)}
                className="inline-flex items-center gap-1.5 text-xs text-[#9BA6C5] hover:text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Factory Spec
              </button>
              <Button variant="primary" size="sm" onClick={handleSave} className="gap-1.5">
                <Save className="w-3.5 h-3.5" />
                Save to Garage
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
