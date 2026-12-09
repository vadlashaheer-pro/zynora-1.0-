import React, { useState } from 'react';
import {
  Box,
  Copy,
  FolderOpen,
  Grid3X3,
  Hammer,
  Home,
  MousePointerClick,
  Paintbrush,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { BUILD_CATALOG, BUILD_CATALOG_MAP } from '../../data/zynoraWorldData';
import type {
  BuildCatalogId,
  BuildCategoryId,
  InteriorStyleConfig,
  PlacedBuildObject,
  UserBuildingProject,
} from '../../types/zynoraWorld';
import { Button } from '../ui/Button';

interface BuildModePanelProps {
  activeTool: 'place' | 'select';
  onToolChange: (tool: 'place' | 'select') => void;
  activeCatalogId: BuildCatalogId;
  onSelectCatalog: (id: BuildCatalogId, defaultColor: string) => void;
  activeColor: string;
  onColorChange: (hex: string) => void;
  gridSnap: boolean;
  onToggleGridSnap: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  selectedObject: PlacedBuildObject | null;
  onUpdateSelected: (patch: Partial<PlacedBuildObject>) => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onClearSelection: () => void;
  interiorStyle: InteriorStyleConfig;
  onChangeInteriorStyle: (next: InteriorStyleConfig) => void;
  onEnterCreatorLoft: () => void;
  projectName: string;
  onProjectNameChange: (name: string) => void;
  projectVisibility: UserBuildingProject['visibility'];
  onVisibilityChange: (v: UserBuildingProject['visibility']) => void;
  objectCount: number;
  savedProjects: UserBuildingProject[];
  activeProjectId: string;
  onSaveProject: () => void;
  onLoadProject: (project: UserBuildingProject) => void;
  onNewProject: () => void;
  onDeleteProject: (id: string) => void;
  onCloseBuildMode: () => void;
}

const BUILD_CATEGORIES: { id: BuildCategoryId; label: string }[] = [
  { id: 'structures', label: 'Structures' },
  { id: 'furniture', label: 'Furniture' },
  { id: 'outdoor', label: 'Outdoor' },
  { id: 'special', label: 'Special' },
];

const COLOR_SWATCHES = [
  '#E5ECF6',
  '#CBD5E1',
  '#94A3B8',
  '#334155',
  '#C49A6C',
  '#8B5A2B',
  '#A855F7',
  '#7C5CFF',
  '#22D3EE',
  '#38BDF8',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#EC4899',
];

const INTERIOR_WALL_COLORS = ['#E5ECF6', '#FEF3C7', '#E0F2FE', '#EDE9FE', '#D1FAE5', '#1E293B'];
const INTERIOR_FLOOR_COLORS = ['#A07046', '#7C5332', '#CBD5E1', '#64748B', '#334155', '#D6B892'];

export function BuildModePanel({
  activeTool,
  onToolChange,
  activeCatalogId,
  onSelectCatalog,
  activeColor,
  onColorChange,
  gridSnap,
  onToggleGridSnap,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  selectedObject,
  onUpdateSelected,
  onDuplicateSelected,
  onDeleteSelected,
  onClearSelection,
  interiorStyle,
  onChangeInteriorStyle,
  onEnterCreatorLoft,
  projectName,
  onProjectNameChange,
  projectVisibility,
  onVisibilityChange,
  objectCount,
  savedProjects,
  activeProjectId,
  onSaveProject,
  onLoadProject,
  onNewProject,
  onDeleteProject,
  onCloseBuildMode,
}: BuildModePanelProps) {
  const [panelTab, setPanelTab] = useState<'catalog' | 'interior' | 'projects'>('catalog');
  const [category, setCategory] = useState<BuildCategoryId>('structures');

  const itemsInCategory = BUILD_CATALOG.filter((item) => item.category === category);
  const selectedSpec = selectedObject ? BUILD_CATALOG_MAP[selectedObject.catalogId] : null;

  return (
    <aside className="fixed top-[66px] right-3 bottom-3 w-[348px] max-w-[calc(100vw-24px)] z-30 rounded-2xl bg-[#0A0E1F] border border-[#22D3EE]/35 shadow-[0_20px_60px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Hammer className="w-4 h-4 text-[#22D3EE] shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-sm font-semibold text-white truncate">
              Zynora Build Mode
            </h2>
            <p className="text-[10px] text-[#93A0C4] truncate">
              {objectCount} placed · Click ground to place, drag to orbit
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseBuildMode}
          aria-label="Exit Build Mode"
          className="p-1.5 rounded-lg text-[#9AA5C4] hover:text-white hover:bg-white/[0.08] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Toolbar */}
      <div className="px-3 py-2.5 border-b border-white/[0.08] bg-[#070B18] flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onToolChange('place')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
              activeTool === 'place'
                ? 'bg-[#22D3EE] text-[#050914]'
                : 'bg-white/[0.05] text-[#C8D1EA] hover:bg-white/[0.1]'
            }`}
          >
            <Plus className="w-3.5 h-3.5" /> Place
          </button>
          <button
            type="button"
            onClick={() => onToolChange('select')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
              activeTool === 'select'
                ? 'bg-[#7C5CFF] text-white'
                : 'bg-white/[0.05] text-[#C8D1EA] hover:bg-white/[0.1]'
            }`}
          >
            <MousePointerClick className="w-3.5 h-3.5" /> Edit
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleGridSnap}
            title="Toggle 1m Grid Snap"
            className={`h-7 px-2 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1 border cursor-pointer ${
              gridSnap
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                : 'bg-white/[0.04] border-white/[0.1] text-[#9AA5C4]'
            }`}
          >
            <Grid3X3 className="w-3 h-3" /> Snap
          </button>
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo"
            className="h-7 w-7 rounded-lg bg-white/[0.05] text-[#D8DFF2] disabled:opacity-35 inline-flex items-center justify-center hover:bg-white/[0.12] cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo"
            className="h-7 w-7 rounded-lg bg-white/[0.05] text-[#D8DFF2] disabled:opacity-35 inline-flex items-center justify-center hover:bg-white/[0.12] cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="px-3 pt-2.5 grid grid-cols-3 gap-1">
        {(
          [
            { id: 'catalog', label: 'Objects', icon: Box },
            { id: 'interior', label: 'Interior', icon: Paintbrush },
            { id: 'projects', label: 'Saved', icon: FolderOpen },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPanelTab(tab.id)}
              className={`py-1.5 rounded-xl text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${
                panelTab === tab.id
                  ? 'bg-[#172044] text-[#67E8F9] border border-[#22D3EE]/40'
                  : 'bg-white/[0.03] text-[#9AA5C4] hover:text-white border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Scrollable Area */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* Selected Object Inspector (Always shown when an object is selected in Edit mode) */}
        {selectedObject && selectedSpec && (
          <div className="rounded-xl bg-[#131C3E] border border-[#7C5CFF]/55 p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#C4B5FD]">
                  Selected Object
                </p>
                <p className="text-xs font-semibold text-white">{selectedSpec.name}</p>
              </div>
              <button
                type="button"
                onClick={onClearSelection}
                className="text-[10px] text-[#9AA5C4] hover:text-white cursor-pointer"
              >
                Done
              </button>
            </div>

            {/* Position Nudge */}
            <div className="grid grid-cols-4 gap-1">
              <button
                type="button"
                onClick={() => onUpdateSelected({ x: selectedObject.x - (gridSnap ? 1 : 0.5) })}
                className="py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-[10px] text-white cursor-pointer"
              >
                X −
              </button>
              <button
                type="button"
                onClick={() => onUpdateSelected({ x: selectedObject.x + (gridSnap ? 1 : 0.5) })}
                className="py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-[10px] text-white cursor-pointer"
              >
                X +
              </button>
              <button
                type="button"
                onClick={() => onUpdateSelected({ z: selectedObject.z - (gridSnap ? 1 : 0.5) })}
                className="py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-[10px] text-white cursor-pointer"
              >
                Z −
              </button>
              <button
                type="button"
                onClick={() => onUpdateSelected({ z: selectedObject.z + (gridSnap ? 1 : 0.5) })}
                className="py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-[10px] text-white cursor-pointer"
              >
                Z +
              </button>
            </div>

            {/* Rotation & Scale */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSelected({ rotationY: selectedObject.rotationY - Math.PI / 4 })
                  }
                  className="px-2 py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-[11px] text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> −45°
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSelected({ rotationY: selectedObject.rotationY + Math.PI / 4 })
                  }
                  className="px-2 py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-[11px] text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCw className="w-3 h-3" /> +45°
                </button>
              </div>
              <div className="flex items-center gap-1.5 flex-1 justify-end">
                <span className="text-[10px] text-[#9AA5C4]">
                  {selectedObject.scale.toFixed(1)}×
                </span>
                <input
                  type="range"
                  min={0.5}
                  max={2}
                  step={0.1}
                  value={selectedObject.scale}
                  onChange={(e) => onUpdateSelected({ scale: Number(e.target.value) })}
                  aria-label="Object Scale"
                  className="w-20 accent-[#22D3EE]"
                />
              </div>
            </div>

            {/* Selected Color */}
            <div className="flex flex-wrap gap-1.5">
              {COLOR_SWATCHES.slice(0, 10).map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onUpdateSelected({ colorHex: hex })}
                  aria-label={`Color ${hex}`}
                  className={`w-5 h-5 rounded-md border cursor-pointer ${
                    selectedObject.colorHex === hex ? 'border-white scale-110' : 'border-white/20'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onDuplicateSelected}
                className="flex-1 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-[11px] font-medium text-white inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Duplicate
              </button>
              <button
                type="button"
                onClick={onDeleteSelected}
                className="flex-1 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-[11px] font-medium text-rose-200 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" /> Delete
              </button>
            </div>
          </div>
        )}

        {/* TAB 1: OBJECT CATALOG */}
        {panelTab === 'catalog' && (
          <>
            {/* Category Pills */}
            <div className="grid grid-cols-4 gap-1">
              {BUILD_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer ${
                    category === cat.id
                      ? 'bg-[#7C5CFF] text-white'
                      : 'bg-white/[0.04] text-[#9AA5C4] hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Placement Color Swatches */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8E9AC0]">
                Material Tint
              </p>
              <div className="flex flex-wrap gap-1.5">
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onColorChange(hex)}
                    aria-label={`Select color ${hex}`}
                    className={`w-5 h-5 rounded-md border cursor-pointer ${
                      activeColor === hex ? 'border-white scale-110' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            {/* Items Grid */}
            <div className="grid grid-cols-2 gap-2">
              {itemsInCategory.map((item) => {
                const active = activeTool === 'place' && activeCatalogId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onToolChange('place');
                      onSelectCatalog(item.id, item.defaultColor);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#142342] border-[#22D3EE] text-white'
                        : 'bg-white/[0.03] border-white/[0.08] hover:border-white/25 text-[#D8DFF2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className="w-3 h-3 rounded-sm border border-white/25 shrink-0"
                        style={{ backgroundColor: item.defaultColor }}
                      />
                      <span className="text-[9px] text-[#8E9AC0] font-mono">
                        {item.footprintRadius.toFixed(1)}m
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-semibold text-white truncate">{item.name}</p>
                    <p className="text-[10px] text-[#8E9AC0] line-clamp-2 leading-snug mt-0.5">
                      {item.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* TAB 2: ENTERABLE CREATOR LOFT INTERIOR CUSTOMIZER */}
        {panelTab === 'interior' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#111936] border border-white/[0.1] p-3.5 space-y-2.5">
              <div className="flex items-center gap-2">
                <Home className="w-4 h-4 text-[#22D3EE]" />
                <p className="text-xs font-semibold text-white">Enterable Creator Loft</p>
              </div>
              <p className="text-[11px] text-[#9AA6C8] leading-relaxed">
                Step inside your glass-front Modern City Loft to customize interior walls, flooring,
                lighting ambiance, and arrange furniture directly inside.
              </p>
              <Button size="sm" fullWidth onClick={onEnterCreatorLoft}>
                Step Inside Creator Loft
              </Button>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-white">Interior Wall Paint</p>
              <div className="grid grid-cols-6 gap-2">
                {INTERIOR_WALL_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onChangeInteriorStyle({ ...interiorStyle, wallColor: hex })}
                    aria-label={`Wall color ${hex}`}
                    className={`h-8 rounded-lg border cursor-pointer ${
                      interiorStyle.wallColor === hex ? 'border-[#22D3EE] ring-2 ring-[#22D3EE]/50' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-white">Flooring Finish</p>
              <div className="grid grid-cols-6 gap-2">
                {INTERIOR_FLOOR_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onChangeInteriorStyle({ ...interiorStyle, floorColor: hex })}
                    aria-label={`Floor color ${hex}`}
                    className={`h-8 rounded-lg border cursor-pointer ${
                      interiorStyle.floorColor === hex ? 'border-[#22D3EE] ring-2 ring-[#22D3EE]/50' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-white">Interior Lighting Tone</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'warm', label: 'Warm Cozy' },
                    { id: 'daylight', label: 'Studio Day' },
                    { id: 'aurora', label: 'Aurora Cyan' },
                  ] as const
                ).map((tone) => (
                  <button
                    key={tone.id}
                    type="button"
                    onClick={() => onChangeInteriorStyle({ ...interiorStyle, lightingTone: tone.id })}
                    className={`py-2 rounded-xl text-[11px] font-semibold border cursor-pointer ${
                      interiorStyle.lightingTone === tone.id
                        ? 'bg-[#172347] border-[#22D3EE] text-white'
                        : 'bg-white/[0.03] border-white/[0.08] text-[#9AA6C8]'
                    }`}
                  >
                    {tone.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SAVED BUILDING PROJECTS */}
        {panelTab === 'projects' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#111936] border border-white/[0.1] p-3.5 space-y-3">
              <div className="space-y-1">
                <label htmlFor="build-project-name" className="text-[11px] font-semibold text-white">
                  Current Project Name
                </label>
                <input
                  id="build-project-name"
                  type="text"
                  maxLength={80}
                  value={projectName}
                  onChange={(e) => onProjectNameChange(e.target.value)}
                  className="w-full h-9 rounded-xl bg-[#070B18] border border-white/[0.14] px-3 text-xs text-white focus:border-[#22D3EE] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-white">Future Sharing Visibility</p>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'private', label: 'Private' },
                      { id: 'friends', label: 'Friends' },
                      { id: 'neighborhood', label: 'District' },
                    ] as const
                  ).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onVisibilityChange(v.id)}
                      className={`py-1.5 rounded-lg text-[10px] font-semibold border cursor-pointer ${
                        projectVisibility === v.id
                          ? 'bg-[#7C5CFF] border-[#A78BFA] text-white'
                          : 'bg-white/[0.04] border-white/[0.08] text-[#9AA6C8]'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button size="sm" fullWidth onClick={onSaveProject}>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Creation</span>
                </Button>
                <Button size="sm" variant="secondary" onClick={onNewProject}>
                  New
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9AC0]">
                Saved Builds ({savedProjects.length})
              </p>
              {savedProjects.length === 0 ? (
                <p className="text-xs text-[#8E9AC0] py-4 text-center rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  No saved builds yet. Place objects and save your first Zynora creation!
                </p>
              ) : (
                <div className="space-y-2">
                  {savedProjects.map((proj) => {
                    const isCurrent = proj.id === activeProjectId;
                    return (
                      <div
                        key={proj.id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                          isCurrent
                            ? 'bg-[#142044] border-[#22D3EE]/60'
                            : 'bg-white/[0.03] border-white/[0.08]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onLoadProject(proj)}
                          className="text-left min-w-0 flex-1 cursor-pointer"
                        >
                          <p className="text-xs font-semibold text-white truncate">{proj.name}</p>
                          <p className="text-[10px] text-[#9AA6C8]">
                            {proj.objects.length} objects · {proj.visibility}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProject(proj.id)}
                          aria-label={`Delete ${proj.name}`}
                          className="p-1.5 rounded-lg text-[#9AA6C8] hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer Quick Save Bar */}
      <div className="px-3.5 py-2.5 border-t border-white/[0.08] bg-[#070B18] flex items-center justify-between gap-2">
        <span className="text-[11px] text-[#9AA6C8] truncate">{projectName}</span>
        <Button size="sm" onClick={onSaveProject}>
          <Save className="w-3.5 h-3.5" />
          <span>Save</span>
        </Button>
      </div>
    </aside>
  );
}
