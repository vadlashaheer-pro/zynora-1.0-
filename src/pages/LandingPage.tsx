import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, Film, Gamepad2, Image, Layers, Sparkles } from 'lucide-react';
import { PET_FINISHES, ZYNORA_ASSETS } from '../data/assets';
import { PetViewport3D } from '../components/three/PetViewport3D';
import { Button } from '../components/ui/Button';
import { MediaFrame } from '../components/ui/MediaFrame';
import { ZynoraLogo } from '../components/ui/ZynoraLogo';
import type { PetFinishId, PetMoodId } from '../types/zynora';

const STUDIO_PILLARS = [
  { name: 'Image Studio', detail: 'High-craft scenes, architectural renders, and concept frames', icon: Image },
  { name: 'Story Studio', detail: 'Interactive fables, lore arcs, and episodic worldbuilding', icon: Layers },
  { name: 'Video & Shorts', detail: 'Vertical cinematic reels and motion studies', icon: Film },
  { name: 'Game Studio', detail: 'Playable social arenas and companion challenges', icon: Gamepad2 },
];

export function LandingPage() {
  const navigate = useNavigate();
  const [previewFinish, setPreviewFinish] = useState<PetFinishId>('obsidian-violet');
  const [previewMood, setPreviewMood] = useState<PetMoodId>('curious');
  const [stageMode, setStageMode] = useState<'interactive' | 'render'>('interactive');

  return (
    <div className="min-h-screen zynora-ambient-bg text-[#F4F6FB]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#06070D]/85 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link to="/" aria-label="Zynora Home" className="whitespace-nowrap shrink-0">
            <ZynoraLogo />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A4AEC9]"
          >
            <a href="#features" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#companion" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Companion
            </a>
            <a href="#studios" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Studios
            </a>
            <a href="#universe" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Universe
            </a>
          </nav>

          <div className="shrink-0">
            <Button size="sm" onClick={() => navigate('/register')}>
              Get Started
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="max-w-[1280px] mx-auto px-6 pt-12 pb-20 lg:pt-20 lg:pb-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-[#22D3EE] tracking-wide">
                Zynora Social Universe · Frontend Foundation Preview
              </p>

              <h1 className="mt-4 font-display font-semibold tracking-tight text-white leading-[1.06] text-[clamp(2.45rem,4.3vw,3.95rem)]">
                Create with your pet.{' '}
                <span className="bg-gradient-to-r from-[#A78BFA] via-[#60A5FA] to-[#22D3EE] bg-clip-text text-transparent">
                  Share your universe.
                </span>
              </h1>

              <p className="mt-6 text-base lg:text-[1.0625rem] leading-relaxed text-[#A6B1CC] max-w-xl">
                Zynora pairs a living 3D AI companion with five dedicated creative studios, vertical
                reels, and playable social worlds—built for creators who design together.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Button size="lg" onClick={() => navigate('/register')}>
                  <span>Create Account</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>
                <Button variant="secondary" size="lg" onClick={() => navigate('/login')}>
                  Sign In
                </Button>
                <Button variant="ghost" size="lg" onClick={() => navigate('/home')}>
                  <Compass className="w-4 h-4" aria-hidden="true" />
                  <span>Explore Workspace</span>
                </Button>
              </div>

              <div className="mt-10 pt-7 border-t border-white/[0.08] grid grid-cols-3 gap-6 max-w-lg">
                <div>
                  <p className="font-display text-2xl font-semibold text-white tabular-nums">5</p>
                  <p className="mt-1 text-xs text-[#8D98B7]">Integrated Studios</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-semibold text-white tabular-nums">3D</p>
                  <p className="mt-1 text-xs text-[#8D98B7]">Interactive Companion</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-semibold text-white tabular-nums">11</p>
                  <p className="mt-1 text-xs text-[#8D98B7]">Connected Views</p>
                </div>
              </div>
            </div>

            {/* Dominant 3D Visual Focal Anchor */}
            <div className="lg:col-span-6 flex flex-col">
              <div className="relative flex-1 min-h-[420px] lg:min-h-[520px] rounded-2xl border border-white/[0.1] bg-[#0B0E1D] overflow-hidden shadow-[0_28px_90px_rgba(0,0,0,0.6)] flex flex-col">
                <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/[0.07] bg-[#0D1022]">
                  <div className="text-xs text-[#A5B0CC] flex items-center gap-2 min-w-0">
                    <span className="font-medium text-white truncate">Aether</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{PET_FINISHES[previewFinish].label}</span>
                  </div>

                  <div className="flex items-center gap-1 p-0.5 rounded-lg bg-white/[0.05] shrink-0">
                    <button
                      type="button"
                      onClick={() => setStageMode('interactive')}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        stageMode === 'interactive'
                          ? 'bg-[#7C5CFF] text-white'
                          : 'text-[#9DA8C6] hover:text-white'
                      }`}
                    >
                      Live 3D
                    </button>
                    <button
                      type="button"
                      onClick={() => setStageMode('render')}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        stageMode === 'render'
                          ? 'bg-[#7C5CFF] text-white'
                          : 'text-[#9DA8C6] hover:text-white'
                      }`}
                    >
                      Concept Art
                    </button>
                  </div>
                </div>

                <div className="relative flex-1 min-h-[340px]">
                  {stageMode === 'interactive' ? (
                    <PetViewport3D
                      finish={previewFinish}
                      mood={previewMood}
                      haloEnabled
                      interactive
                      className="w-full h-full min-h-[340px]"
                    />
                  ) : (
                    <MediaFrame
                      src={ZYNORA_ASSETS.heroCompanion}
                      alt="Aether 3D AI companion concept render in midnight studio"
                      className="w-full h-full min-h-[340px]"
                    />
                  )}
                </div>

                <div className="px-5 py-3.5 border-t border-white/[0.07] bg-[#0B0E1D] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#8D98B7]">Finish</span>
                    <div className="flex items-center gap-1.5">
                      {(Object.keys(PET_FINISHES) as PetFinishId[]).map((key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setPreviewFinish(key);
                            setStageMode('interactive');
                          }}
                          aria-label={`Preview ${PET_FINISHES[key].label}`}
                          title={PET_FINISHES[key].label}
                          className={`w-5 h-5 rounded-full bg-gradient-to-tr ${PET_FINISHES[key].swatch} transition-transform cursor-pointer ${
                            previewFinish === key
                              ? 'ring-2 ring-[#22D3EE] ring-offset-2 ring-offset-[#0B0E1D] scale-110'
                              : 'opacity-70 hover:opacity-100'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {(['calm', 'curious', 'playful'] as PetMoodId[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setPreviewMood(m);
                          setStageMode('interactive');
                        }}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                          previewMood === m
                            ? 'bg-white/[0.1] text-[#22D3EE]'
                            : 'text-[#8D98B7] hover:text-white'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Overview — Asymmetric Bento Architecture */}
        <section id="features" className="max-w-[1280px] mx-auto px-6 py-20 border-t border-white/[0.06]">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#A78BFA]">Architecture of a Creative Universe</p>
            <h2 className="mt-2 font-display text-3xl lg:text-4xl font-semibold tracking-tight text-white">
              One workspace connecting companion intelligence, creation, and play
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Bento 1 */}
            <article
              id="companion"
              className="lg:col-span-7 rounded-2xl zynora-surface overflow-hidden flex flex-col justify-between"
            >
              <div className="p-7 lg:p-8">
                <p className="text-xs font-medium text-[#22D3EE]">01. Living 3D Companion</p>
                <h3 className="mt-2 font-display text-2xl font-semibold text-white">
                  A partner with memory, personality, and visual presence
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#A3AECB] max-w-xl">
                  Customize your companion’s chassis finish, orbital halo, and creative temperament.
                  Converse in your private studio, manage saved memories transparently, and bring your
                  pet into every creation workflow.
                </p>
              </div>
              <div className="px-7 pb-7 lg:px-8 lg:pb-8">
                <MediaFrame
                  src={ZYNORA_ASSETS.heroCompanion}
                  alt="Zynora AI Companion sculpted render"
                  className="aspect-[16/9] rounded-xl border border-white/[0.08]"
                />
              </div>
            </article>

            {/* Bento 2 */}
            <article
              id="studios"
              className="lg:col-span-5 rounded-2xl zynora-surface p-7 lg:p-8 flex flex-col justify-between"
            >
              <div>
                <p className="text-xs font-medium text-[#A78BFA]">02. Five Dedicated Studios</p>
                <h3 className="mt-2 font-display text-2xl font-semibold text-white">
                  From stillness to playable worlds
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#A3AECB]">
                  Draft visuals, narratives, short reels, full videos, and interactive game concepts
                  without switching platforms.
                </p>

                <div className="mt-7 divide-y divide-white/[0.07]">
                  {STUDIO_PILLARS.map((pillar) => {
                    const Icon = pillar.icon;
                    return (
                      <div key={pillar.name} className="py-4 first:pt-0 last:pb-0 flex items-start gap-3.5">
                        <div className="w-9 h-9 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0 text-[#22D3EE]">
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div>
                          <h4 className="text-sm font-semibold text-white">{pillar.name}</h4>
                          <p className="mt-0.5 text-xs leading-relaxed text-[#94A0BF]">
                            {pillar.detail}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-8 pt-5 border-t border-white/[0.07]">
                <Button variant="secondary" fullWidth onClick={() => navigate('/create')}>
                  Open Creative Studios
                </Button>
              </div>
            </article>

            {/* Bento 3 */}
            <article className="lg:col-span-5 rounded-2xl zynora-surface overflow-hidden flex flex-col justify-between">
              <div className="p-7 lg:p-8">
                <p className="text-xs font-medium text-[#60A5FA]">03. Playable Arenas</p>
                <h3 className="mt-2 font-display text-2xl font-semibold text-white">
                  Step inside creations built by the community
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#A3AECB]">
                  Browse racing circuits, atmospheric puzzles, and cooperative sanctuaries inside Play.
                </p>
              </div>
              <div className="px-7 pb-7 lg:px-8 lg:pb-8">
                <MediaFrame
                  src={ZYNORA_ASSETS.gameHorizon}
                  alt="Horizon Drift futuristic racing world preview"
                  className="aspect-[16/10] rounded-xl border border-white/[0.08]"
                />
              </div>
            </article>

            {/* Bento 4 */}
            <article
              id="universe"
              className="lg:col-span-7 rounded-2xl zynora-surface overflow-hidden flex flex-col justify-between"
            >
              <div className="p-7 lg:p-8">
                <p className="text-xs font-medium text-[#22D3EE]">04. Social Universe & Marketplace</p>
                <h3 className="mt-2 font-display text-2xl font-semibold text-white">
                  Publish worlds, follow visionary creators, and curate artifacts
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#A3AECB] max-w-xl">
                  Share scenes directly to the Home feed, discover creators in Explore, watch vertical
                  Shorts reels, and preview collector companion wearables in the Market.
                </p>
              </div>
              <div className="px-7 pb-7 lg:px-8 lg:pb-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <MediaFrame
                  src={ZYNORA_ASSETS.worldAurora}
                  alt="Pavilion of Quiet Tides 3D sanctuary"
                  className="aspect-[4/3] rounded-xl border border-white/[0.08]"
                />
                <MediaFrame
                  src={ZYNORA_ASSETS.worldOrbital}
                  alt="Orbital Conservatory 3D botanical dome"
                  className="aspect-[4/3] rounded-xl border border-white/[0.08]"
                />
              </div>
            </article>
          </div>
        </section>

        {/* Conversion Section */}
        <section className="max-w-[1280px] mx-auto px-6 py-20">
          <div className="rounded-3xl zynora-glass p-8 sm:p-12 lg:p-16 relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#7C5CFF]/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-[#22D3EE]/15 blur-3xl"
            />
            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[#22D3EE]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Early Frontend Foundation</span>
                </div>
                <h2 className="mt-3 font-display text-3xl lg:text-4xl font-semibold tracking-tight text-white">
                  Ready to meet your companion and shape your corner of Zynora?
                </h2>
                <p className="mt-3 text-sm sm:text-base text-[#A6B1CC]">
                  Create a local preview profile to customize your 3D pet, draft across all five
                  studios, and explore the full social shell.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3.5 shrink-0">
                <Button size="lg" onClick={() => navigate('/register')}>
                  Create Free Account
                </Button>
                <Button variant="secondary" size="lg" onClick={() => navigate('/login')}>
                  Sign In
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/[0.07] bg-[#05060B]">
        <div className="max-w-[1280px] mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <ZynoraLogo />
            <p className="text-xs text-[#7D88A8]">
              Create with your pet. Share your universe.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-[#8E99B8]">
            <Link to="/home" className="hover:text-white transition-colors">
              Dashboard
            </Link>
            <Link to="/pet" className="hover:text-white transition-colors">
              My Pet
            </Link>
            <Link to="/create" className="hover:text-white transition-colors">
              Studios
            </Link>
            <Link to="/market" className="hover:text-white transition-colors">
              Market Preview
            </Link>
            <Link to="/login" className="hover:text-white transition-colors">
              Sign In
            </Link>
          </div>
          <p className="text-xs text-[#646F8F]">© 2026 Zynora</p>
        </div>
      </footer>
    </div>
  );
}
