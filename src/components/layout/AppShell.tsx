import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Car,
  CheckCircle2,
  Clapperboard,
  Compass,
  Gamepad2,
  Globe,
  Home,
  Loader2,
  LogOut,
  Menu,
  Package,
  PlusSquare,
  Send,
  Settings,
  ShoppingBag,
  Sparkles,
  User,
  UserRound,
  Wand2,
  Wrench,
  X,
} from 'lucide-react';
import { useZynora } from '../../context/ZynoraContext';
import { Button } from '../ui/Button';
import { ZynoraLogo } from '../ui/ZynoraLogo';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRIMARY_NAV: NavItem[] = [
  { label: 'Home', to: '/home', icon: Home },
  { label: 'Explore', to: '/explore', icon: Compass },
  { label: 'My Avatar', to: '/avatar', icon: UserRound },
  { label: 'Pet Studio', to: '/pet-studio', icon: Wand2 },
  { label: 'My Pet', to: '/pet', icon: Sparkles },
  { label: '3D Garage', to: '/garage', icon: Car },
  { label: 'Inventory', to: '/inventory', icon: Package },
  { label: 'My 3D World', to: '/world', icon: Globe },
  { label: 'Create', to: '/create', icon: PlusSquare },
  { label: 'Shorts', to: '/shorts', icon: Clapperboard },
  { label: 'Play', to: '/play', icon: Gamepad2 },
  { label: 'Market', to: '/market', icon: ShoppingBag },
];

const SECONDARY_NAV: NavItem[] = [
  { label: 'Profile', to: '/profile', icon: User },
  { label: 'Settings', to: '/settings', icon: Settings },
];

const ROUTE_TITLES: Record<string, string> = {
  '/home': 'Home Feed',
  '/explore': 'Explore Universe',
  '/avatar': 'Personal Avatar Studio',
  '/pet-studio': 'AI Pet Studio',
  '/pet': 'Personal Duo Sanctuary',
  '/garage': '3D Vehicle Garage',
  '/inventory': 'Inventory & Vault',
  '/world': 'My 3D World',
  '/create': 'Creative Studios',
  '/shorts': 'Shorts',
  '/play': 'Play',
  '/market': 'Marketplace Preview',
  '/profile': 'Profile',
  '/settings': 'Settings',
};

const DRAWER_SUGGESTIONS = [
  'Open Avatar Studio',
  'Open Pet Studio',
  'Take me to my 3D home',
  'Open Image Studio',
  'Show my saved creations',
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    user,
    pet,
    aiPet,
    notifications,
    notificationsOpen,
    setNotificationsOpen,
    aetherDrawerOpen,
    setAetherDrawerOpen,
    conversation,
    petChatLoading,
    petChatError,
    sendPetMessage,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    signOutPreview,
  } = useZynora();
  const activePetName = aiPet.petName || pet.name;

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [quickInput, setQuickInput] = useState('');
  const notifRef = useRef<HTMLDivElement | null>(null);
  const drawerEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (aetherDrawerOpen) {
      drawerEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [aetherDrawerOpen, conversation, petChatLoading]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [setNotificationsOpen]);

  const handleQuickSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickInput.trim();
    if (!trimmed || petChatLoading) return;
    setQuickInput('');
    await sendPetMessage(trimmed);
  };

  const currentTitle = ROUTE_TITLES[location.pathname] ?? 'Zynora';

  return (
    <div className="min-h-screen bg-[#06070D] text-[#F4F6FB] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[248px] xl:w-[260px] shrink-0 border-r border-white/[0.075] bg-[#080A14] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-white/[0.06]">
          <Link to="/" aria-label="Zynora Landing Page">
            <ZynoraLogo />
          </Link>
        </div>

        <nav
          aria-label="Workspace navigation"
          className="flex-1 px-3.5 py-5 overflow-y-auto space-y-6"
        >
          <div className="space-y-1">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-gradient-to-r from-[#7C5CFF]/22 via-[#3B82F6]/14 to-transparent text-white border border-white/[0.1]'
                        : 'text-[#9BA6C5] hover:text-white hover:bg-white/[0.04] border border-transparent'
                    }`
                  }
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>

          <div className="pt-4 border-t border-white/[0.07] space-y-1">
            {SECONDARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-white/[0.08] text-white border border-white/[0.1]'
                        : 'text-[#9BA6C5] hover:text-white hover:bg-white/[0.04] border border-transparent'
                    }`
                  }
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>

        {/* Sidebar Account Summary */}
        <div className="p-4 border-t border-white/[0.07]">
          <div className="flex items-center justify-between gap-2.5 rounded-xl bg-white/[0.03] border border-white/[0.07] p-2.5">
            <Link to="/profile" className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-9 h-9 rounded-lg bg-gradient-to-br ${user.avatarGradient} flex items-center justify-center text-xs font-semibold text-white shrink-0`}
              >
                {user.avatarInitials}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{user.displayName}</p>
                <p className="text-[11px] text-[#8B96B5] truncate">
                  @{user.username} · {activePetName}
                </p>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => {
                signOutPreview();
                navigate('/login');
              }}
              aria-label="Sign out"
              title="Sign out"
              className="p-2 rounded-lg text-[#8B96B5] hover:text-white hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Contextual Top Utility Bar */}
        <header className="sticky top-0 z-30 h-16 border-b border-white/[0.07] bg-[#06070D]/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="lg:hidden shrink-0" aria-label="Zynora">
              <ZynoraLogo compact />
            </Link>
            <h1 className="font-display text-lg font-semibold text-white truncate">
              {currentTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* Global Ask Aether AI Agent trigger */}
            <button
              type="button"
              onClick={() => setAetherDrawerOpen(!aetherDrawerOpen)}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                aetherDrawerOpen
                  ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                  : 'bg-white/[0.04] border-white/[0.1] text-[#D8DFF2] hover:text-white hover:border-[#22D3EE]/50'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
              <span className="hidden sm:inline">Ask {activePetName}</span>
            </button>

            {/* Notifications Indicator */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                aria-label={`Notifications${
                  unreadNotificationsCount > 0 ? `, ${unreadNotificationsCount} unread` : ''
                }`}
                aria-expanded={notificationsOpen}
                className="relative min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-white/[0.04] border border-white/[0.09] text-[#C5CEE8] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#7C5CFF] text-[10px] font-semibold text-white flex items-center justify-center tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-[min(92vw,360px)] rounded-2xl bg-[#0F1326] border border-white/[0.12] shadow-[0_24px_70px_rgba(0,0,0,0.65)] overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">Notifications</span>
                    {unreadNotificationsCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-xs font-medium text-[#22D3EE] hover:text-[#67E8F9] cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-white/[0.06]">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-[#8D98B7]">
                        No notifications yet. Activity from your studios and Aether appears here.
                      </p>
                    ) : (
                      notifications.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(item.id);
                            setNotificationsOpen(false);
                            navigate(item.route);
                          }}
                          className={`w-full text-left px-4 py-3.5 transition-colors hover:bg-white/[0.04] cursor-pointer ${
                            item.read ? 'opacity-75' : 'bg-[#7C5CFF]/[0.06]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-medium text-white leading-snug">
                              {item.title}
                            </p>
                            <span className="text-[11px] text-[#7E89A9] whitespace-nowrap shrink-0">
                              {item.timestamp}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#9BA6C4] line-clamp-2">{item.detail}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <Button size="sm" onClick={() => navigate('/create')}>
              <PlusSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Create</span>
            </Button>

            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open full navigation menu"
              className="lg:hidden min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-white/[0.04] border border-white/[0.09] text-[#C5CEE8] hover:text-white cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Global Aether AI Assistant Slide-Over Drawer */}
      {aetherDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#03040A]/65 flex justify-end"
          onClick={() => setAetherDrawerOpen(false)}
        >
          <aside
            className="w-[420px] max-w-[94vw] h-full bg-[#0B0E1D] border-l border-white/[0.12] flex flex-col shadow-[0_24px_80px_rgba(0,0,0,0.7)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-[#22D3EE]" />
                <div>
                  <h2 className="font-display text-sm font-semibold text-white">
                    {activePetName} AI Agent
                  </h2>
                  <p className="text-[11px] text-[#8D98B7]">
                    Navigate Zynora, animate {activePetName}, or create live
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAetherDrawerOpen(false)}
                aria-label="Close Aether drawer"
                className="p-2 rounded-lg text-[#9AA5C4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
              {conversation.length === 0 && (
                <div className="py-10 text-center space-y-2 px-4">
                  <p className="text-sm font-medium text-white">
                    Ask {activePetName} anything across Zynora
                  </p>
                  <p className="text-xs text-[#8D98B7]">
                    Try “Open Image Studio”, “Write a complete adventure story”, or “Show my
                    notifications”.
                  </p>
                </div>
              )}

              {conversation.slice(-12).map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  {msg.toolActivities && msg.toolActivities.length > 0 && (
                    <div className="mb-1 flex flex-wrap gap-1.5 max-w-[92%]">
                      {msg.toolActivities.map((act, idx) => (
                        <span
                          key={`${msg.id}-dt-${idx}`}
                          className="inline-flex items-center gap-1 text-[11px] font-mono text-[#22D3EE]"
                        >
                          {act.ok ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <Wrench className="w-3 h-3 text-amber-300" />
                          )}
                          <span>{act.summary}</span>
                        </span>
                      ))}
                    </div>
                  )}
                  <div
                    className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      msg.sender === 'user'
                        ? 'bg-[#7C5CFF] text-white'
                        : 'bg-white/[0.05] border border-white/[0.08] text-[#D8DFF2]'
                    }`}
                  >
                    {msg.text || (
                      <span className="inline-flex items-center gap-1.5 text-[#9AA5C4]">
                        <Loader2 className="w-3 h-3 animate-spin text-[#22D3EE]" />
                        <span>Responding...</span>
                      </span>
                    )}
                  </div>
                </div>
              ))}

              {petChatError && (
                <p className="rounded-xl bg-rose-500/10 border border-rose-400/30 p-3 text-xs text-rose-200">
                  {petChatError.message}
                </p>
              )}
              <div ref={drawerEndRef} />
            </div>

            <div className="p-4 border-t border-white/[0.08] space-y-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {DRAWER_SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={petChatLoading}
                    onClick={() => void sendPetMessage(s)}
                    className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[11px] text-[#B6C0DC] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {s}
                  </button>
                ))}
              </div>
              <form onSubmit={handleQuickSend} className="flex items-center gap-2">
                <input
                  type="text"
                  disabled={petChatLoading}
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  placeholder={`Command ${activePetName}...`}
                  className="flex-1 min-h-[42px] rounded-xl bg-[#090C18] border border-white/[0.11] px-3.5 text-xs text-white placeholder:text-[#667191] focus:border-[#22D3EE] focus:outline-none"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={petChatLoading || !quickInput.trim()}
                >
                  {petChatLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                </Button>
              </form>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-[#080B16]/95 border-t border-white/[0.09] grid grid-cols-5 px-1"
      >
        {[
          { label: 'Home', to: '/home', icon: Home },
          { label: 'Explore', to: '/explore', icon: Compass },
          { label: 'Create', to: '/create', icon: PlusSquare },
          { label: 'My Pet', to: '/pet', icon: Sparkles },
          { label: 'Shorts', to: '/shorts', icon: Clapperboard },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-[#22D3EE]' : 'text-[#8B96B5] hover:text-white'
                }`
              }
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Mobile Full Drawer */}
      {mobileDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-[#03040A]/80 flex justify-end"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div
            className="w-[280px] max-w-[85vw] h-full bg-[#0B0E1D] border-l border-white/[0.1] p-5 flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
                <ZynoraLogo />
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg text-[#9BA6C4] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-4 space-y-1">
                {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                          isActive
                            ? 'bg-[#7C5CFF]/20 text-white'
                            : 'text-[#9BA6C4] hover:text-white hover:bg-white/[0.04]'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-white/[0.08]">
              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  signOutPreview();
                  navigate('/login');
                }}
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Sign Out</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
