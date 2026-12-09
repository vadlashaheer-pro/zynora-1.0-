import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, Brain, Check, Edit3, Monitor, RotateCcw, Shield, Trash2, User } from 'lucide-react';
import { useZynora } from '../context/ZynoraContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import type { GraphicsQualityPreset } from '../types/zynora';

type SettingsTab = 'account' | 'graphics' | 'privacy' | 'notifications' | 'pet-memory';

const GRAPHICS_TIERS: {
  id: GraphicsQualityPreset;
  label: string;
  badge: string;
  description: string;
  specs: string;
}[] = [
  {
    id: 'low',
    label: 'Low',
    badge: 'Max FPS',
    description: 'Lightweight rendering for mobile browsers and older integrated GPUs.',
    specs: '1.0x pixel ratio · Basic shadows · Reduced particle density',
  },
  {
    id: 'medium',
    label: 'Medium',
    badge: 'Balanced',
    description: 'Smooth framerate with crisp character shaders and soft directional shadows.',
    specs: '1.35x pixel ratio · 1024px shadow maps · Standard environment lighting',
  },
  {
    id: 'high',
    label: 'High',
    badge: 'Recommended',
    description: 'Rich PBR reflections, full studio lighting, and vivid aura VFX across all studios.',
    specs: '1.75x pixel ratio · 2048px soft shadows · Full PMREM reflections',
  },
  {
    id: 'ultra',
    label: 'Ultra',
    badge: 'Showcase',
    description: 'Maximum resolution, ultra-crisp 2048px shadows, and full particle & reflection fidelity.',
    specs: '2.0x pixel ratio · Ultra shadows · Peak metallic reflections & particles',
  },
];

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex items-start justify-between gap-6 py-4 first:pt-0 last:pb-0 cursor-pointer">
      <div>
        <p className="text-sm font-medium text-white">{label}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-[#8D98B7]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border transition-colors duration-150 cursor-pointer ${
          checked
            ? 'bg-[#7C5CFF] border-[#7C5CFF]'
            : 'bg-white/[0.08] border-white/[0.15]'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform duration-150 mt-[3px] ${
            checked ? 'translate-x-[22px]' : 'translate-x-[3px]'
          }`}
        />
      </button>
    </label>
  );
}

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    user,
    pet,
    aiPet,
    petMemories,
    settings,
    updateUserProfile,
    updateSettings,
    saveAiPetProfile,
    addApprovedPetMemory,
    editApprovedPetMemory,
    removeApprovedPetMemory,
    clearApprovedPetMemories,
    resetLocalPreview,
    showToast,
  } = useZynora();
  const [newMemoryInput, setNewMemoryInput] = useState('');

  const tabFromUrl = searchParams.get('tab') as SettingsTab | null;
  const validTab =
    tabFromUrl &&
    ['account', 'graphics', 'privacy', 'notifications', 'pet-memory'].includes(tabFromUrl)
      ? tabFromUrl
      : 'account';

  const [activeTab, setActiveTab] = useState<SettingsTab>(validTab);
  const [displayName, setDisplayName] = useState(user.displayName);
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [accountErrors, setAccountErrors] = useState<Record<string, string | undefined>>({});
  const [editingMemId, setEditingMemId] = useState<string | null>(null);
  const [editingMemText, setEditingMemText] = useState('');

  useEffect(() => {
    if (
      tabFromUrl &&
      ['account', 'graphics', 'privacy', 'notifications', 'pet-memory'].includes(tabFromUrl)
    ) {
      setActiveTab(tabFromUrl);
    }
  }, [tabFromUrl]);

  const switchTab = (tab: SettingsTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  const handleSaveAccount = (event: React.FormEvent) => {
    event.preventDefault();
    const next: Record<string, string | undefined> = {};
    if (displayName.trim().length < 2) next.displayName = 'Enter at least 2 characters.';
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username.trim())) {
      next.username = 'Use 3–20 letters, numbers, or underscores.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    setAccountErrors(next);
    if (Object.keys(next).length > 0) return;

    updateUserProfile({
      displayName: displayName.trim(),
      username: username.trim().toLowerCase(),
      email: email.trim(),
    });
  };

  const TABS: {
    id: SettingsTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'account', label: 'Account', icon: User },
    { id: 'graphics', label: 'Graphics & 3D', icon: Monitor },
    { id: 'privacy', label: 'Privacy', icon: Shield },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'pet-memory', label: 'Pet Memory', icon: Brain },
  ];

  const graphics = settings.graphics ?? {
    quality: 'high' as GraphicsQualityPreset,
    shadows: true,
    reflections: true,
    particleEffects: true,
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
      {/* Left Settings Navigation */}
      <nav aria-label="Settings sections" className="lg:col-span-3 space-y-1.5">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#7C5CFF]/20 border-[#7C5CFF]/55 text-white'
                  : 'bg-[#0E1120] border-white/[0.07] text-[#9BA6C5] hover:text-white hover:border-white/[0.14]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right Settings Panel */}
      <section className="lg:col-span-9 rounded-2xl zynora-surface p-6 sm:p-8 space-y-6">
        {activeTab === 'account' && (
          <>
            <div>
              <h2 className="font-display text-xl font-semibold text-white">Account Settings</h2>
              <p className="mt-1 text-xs text-[#8D98B7]">
                Manage your Zynora identity. Changes persist in your local browser storage.
              </p>
            </div>

            <form onSubmit={handleSaveAccount} className="space-y-4 max-w-xl">
              <Input
                label="Display name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                error={accountErrors.displayName}
              />
              <Input
                label="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                error={accountErrors.username}
              />
              <Input
                label="Email address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={accountErrors.email}
              />
              <div className="pt-2">
                <Button type="submit">Save Account Changes</Button>
              </div>
            </form>

            <div className="pt-6 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-white">Reset Local Workspace</h3>
                <p className="text-xs text-[#8D98B7]">
                  Restore default feed, companion appearance, and settings.
                </p>
              </div>
              <Button variant="danger" size="sm" onClick={resetLocalPreview}>
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Local Data</span>
              </Button>
            </div>
          </>
        )}

        {activeTab === 'graphics' && (
          <>
            <div>
              <h2 className="font-display text-xl font-semibold text-white">
                3D Graphics &amp; Performance Engine
              </h2>
              <p className="mt-1 text-xs text-[#8D98B7]">
                Choose a rendering tier applied live across Avatar Studio, AI Pet Studio, 3D Vehicle Garage, and Zynora World.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {GRAPHICS_TIERS.map((tier) => {
                const active = graphics.quality === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      updateSettings('graphics', { quality: tier.id });
                      showToast(`Graphics quality set to ${tier.label}.`);
                    }}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-[#171E3E] border-[#22D3EE] shadow-[0_0_24px_rgba(34,211,238,0.16)]'
                        : 'bg-white/[0.03] border-white/[0.08] hover:border-white/[0.22]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-semibold text-white">
                        {tier.label}
                      </span>
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                          active
                            ? 'bg-[#22D3EE]/20 text-[#67E8F9]'
                            : 'bg-white/[0.06] text-[#9BA6C5]'
                        }`}
                      >
                        {active ? 'Active' : tier.badge}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#B6C0DC] leading-relaxed">
                      {tier.description}
                    </p>
                    <p className="mt-2 text-[11px] font-mono text-[#7E8BB0]">{tier.specs}</p>
                  </button>
                );
              })}
            </div>

            <div className="divide-y divide-white/[0.07] pt-2 border-t border-white/[0.08]">
              <ToggleRow
                label="Dynamic Soft Shadows"
                description="Cast real-time directional shadows under characters, pets, buildings, and vehicles."
                checked={graphics.shadows}
                onChange={(val) => {
                  updateSettings('graphics', { shadows: val });
                  showToast(val ? 'Dynamic shadows enabled.' : 'Dynamic shadows disabled.');
                }}
              />
              <ToggleRow
                label="PBR Environment Reflections"
                description="Enable procedural studio & sky environment reflections on metallic armor, glass, and vehicle paint."
                checked={graphics.reflections}
                onChange={(val) => {
                  updateSettings('graphics', { reflections: val });
                  showToast(val ? 'Environment reflections enabled.' : 'Environment reflections reduced.');
                }}
              />
              <ToggleRow
                label="Aura & World Particles"
                description="Render animated starlight orbits, arcane runes, pet fireflies, and vehicle exhaust/sparkle VFX."
                checked={graphics.particleEffects}
                onChange={(val) => {
                  updateSettings('graphics', { particleEffects: val });
                  showToast(val ? 'Particle VFX enabled.' : 'Particle VFX minimized.');
                }}
              />
            </div>
          </>
        )}

        {activeTab === 'privacy' && (
          <>
            <div>
              <h2 className="font-display text-xl font-semibold text-white">Privacy Controls</h2>
              <p className="mt-1 text-xs text-[#8D98B7]">
                Choose how your profile, companion, and published creations appear across Zynora.
              </p>
            </div>
            <div className="divide-y divide-white/[0.07]">
              <ToggleRow
                label="Public creator profile"
                description="Allow anyone in Zynora to view your bio, creations, and companion profile."
                checked={settings.privacy.publicProfile}
                onChange={(val) => {
                  updateSettings('privacy', { publicProfile: val });
                  showToast('Privacy preferences updated.');
                }}
              />
              <ToggleRow
                label="Allow companion style remixes"
                description="Let other creators draw inspiration from your published creations."
                checked={settings.privacy.allowPetRemixes}
                onChange={(val) => {
                  updateSettings('privacy', { allowPetRemixes: val });
                  showToast('Privacy preferences updated.');
                }}
              />
              <ToggleRow
                label="Show workspace presence"
                description="Display when you are active inside Play worlds."
                checked={settings.privacy.showOnlinePresence}
                onChange={(val) => {
                  updateSettings('privacy', { showOnlinePresence: val });
                  showToast('Privacy preferences updated.');
                }}
              />
              <ToggleRow
                label="Include creations in Explore"
                description="Allow your published scenes to surface in Explore search and categories."
                checked={settings.privacy.indexInExplore}
                onChange={(val) => {
                  updateSettings('privacy', { indexInExplore: val });
                  showToast('Privacy preferences updated.');
                }}
              />
            </div>
          </>
        )}

        {activeTab === 'notifications' && (
          <>
            <div>
              <h2 className="font-display text-xl font-semibold text-white">Notifications</h2>
              <p className="mt-1 text-xs text-[#8D98B7]">
                Select which studio and companion alerts appear in your notification drawer.
              </p>
            </div>
            <div className="divide-y divide-white/[0.07]">
              <ToggleRow
                label="Likes and comments"
                description="Receive alerts when creators interact with your posts and shorts."
                checked={settings.notifications.likesAndComments}
                onChange={(val) => {
                  updateSettings('notifications', { likesAndComments: val });
                  showToast('Notification settings saved.');
                }}
              />
              <ToggleRow
                label="New followers"
                description="Know when someone starts following your universe."
                checked={settings.notifications.newFollowers}
                onChange={(val) => {
                  updateSettings('notifications', { newFollowers: val });
                  showToast('Notification settings saved.');
                }}
              />
              <ToggleRow
                label="Companion creative prompts"
                description={`Allow ${pet.name} to surface periodic scene and story ideas.`}
                checked={settings.notifications.companionPrompts}
                onChange={(val) => {
                  updateSettings('notifications', { companionPrompts: val });
                  showToast('Notification settings saved.');
                }}
              />
              <ToggleRow
                label="Platform release notes"
                description="Updates when new studios, live AI models, or marketplace checkout open."
                checked={settings.notifications.productUpdates}
                onChange={(val) => {
                  updateSettings('notifications', { productUpdates: val });
                  showToast('Notification settings saved.');
                }}
              />
            </div>
          </>
        )}

        {activeTab === 'pet-memory' && (
          <>
            <div>
              <h2 className="font-display text-xl font-semibold text-white">
                Private Pet Memory Controls
              </h2>
              <p className="mt-1 text-xs text-[#8D98B7]">
                Control what {aiPet.petName} remembers privately for your account. Memories are
                only used when explicitly approved by you.
              </p>
            </div>

            <div className="divide-y divide-white/[0.07]">
              <ToggleRow
                label={`Enable private memory for ${aiPet.petName}`}
                description="Allow approved private memories to personalize Gemini responses."
                checked={aiPet.memorySettings.enabled}
                onChange={(val) => {
                  void saveAiPetProfile({
                    ...aiPet,
                    memorySettings: { ...aiPet.memorySettings, enabled: val },
                  });
                  showToast(val ? 'Private pet memory enabled.' : 'Private pet memory paused.');
                }}
              />
              <ToggleRow
                label="Remember creative preferences"
                description="Save preferred lighting, palettes, and worldbuilding motifs."
                checked={settings.petMemory.rememberCreativePreferences}
                onChange={(val) => {
                  updateSettings('petMemory', { rememberCreativePreferences: val });
                  showToast('Companion memory settings updated.');
                }}
              />
              <ToggleRow
                label="Share context across creative studios"
                description={`Allow ${aiPet.petName} to carry approved preferences across Zynora studios.`}
                checked={settings.petMemory.shareContextAcrossStudios}
                onChange={(val) => {
                  updateSettings('petMemory', { shareContextAcrossStudios: val });
                  showToast('Companion memory settings updated.');
                }}
              />
            </div>

            <div className="pt-6 border-t border-white/[0.08] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Private Approved Memories ({petMemories.length})
                  </h3>
                  <p className="text-xs text-[#8D98B7]">
                    Add, approve/pause, edit, delete, or clear your companion’s private memories.
                  </p>
                </div>
                {petMemories.length > 0 && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => void clearApprovedPetMemories()}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Clear All Memories</span>
                  </Button>
                )}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (newMemoryInput.trim().length < 3) return;
                  const ok = await addApprovedPetMemory(newMemoryInput.trim(), 'Preference');
                  if (ok) setNewMemoryInput('');
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  maxLength={280}
                  value={newMemoryInput}
                  onChange={(e) => setNewMemoryInput(e.target.value)}
                  placeholder={`Add a private memory for ${aiPet.petName}...`}
                  className="flex-1 min-h-[40px] rounded-xl bg-[#090C18] border border-white/[0.11] px-3.5 text-sm text-white placeholder:text-[#667191] focus:border-[#22D3EE] focus:outline-none"
                />
                <Button type="submit" size="sm" disabled={newMemoryInput.trim().length < 3}>
                  Approve &amp; Add
                </Button>
              </form>

              {petMemories.length === 0 ? (
                <p className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-4 text-xs text-[#8D98B7]">
                  {aiPet.petName} currently has no stored private memories.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {petMemories.map((memory) => {
                    const isEditing = editingMemId === memory.memoryId;
                    return (
                      <div
                        key={memory.memoryId}
                        className="rounded-xl bg-white/[0.03] border border-white/[0.07] px-4 py-3 flex items-start justify-between gap-4"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-[#22D3EE] capitalize">
                            {memory.category} · {memory.userApproved ? 'Approved' : 'Paused'}
                          </p>
                          {isEditing ? (
                            <div className="mt-2 flex items-center gap-2">
                              <input
                                type="text"
                                maxLength={280}
                                value={editingMemText}
                                onChange={(e) => setEditingMemText(e.target.value)}
                                className="flex-1 rounded-lg bg-[#090C18] border border-[#22D3EE]/50 px-3 py-1.5 text-sm text-white focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  if (editingMemText.trim().length >= 3) {
                                    await editApprovedPetMemory(memory.memoryId, {
                                      content: editingMemText.trim(),
                                    });
                                  }
                                  setEditingMemId(null);
                                }}
                                aria-label="Save memory edit"
                                className="p-2 rounded-lg bg-[#7C5CFF] text-white cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <p className="mt-1 text-sm text-[#D8DFF2]">{memory.content}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void editApprovedPetMemory(memory.memoryId, {
                                userApproved: !memory.userApproved,
                              })
                            }
                            className="px-2.5 py-1 rounded-lg text-xs bg-white/[0.05] text-[#C5CEE8] hover:text-white cursor-pointer"
                          >
                            {memory.userApproved ? 'Pause' : 'Approve'}
                          </button>
                          {!isEditing && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMemId(memory.memoryId);
                                setEditingMemText(memory.content);
                              }}
                              aria-label="Edit memory"
                              className="p-2 rounded-lg text-[#7E89A9] hover:text-white hover:bg-white/[0.05] cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void removeApprovedPetMemory(memory.memoryId)}
                            aria-label="Delete memory"
                            className="p-2 rounded-lg text-[#7E89A9] hover:text-rose-300 hover:bg-white/[0.05] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
