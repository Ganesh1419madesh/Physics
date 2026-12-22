import { useEffect, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Crown,
  Gauge,
  HelpCircle,
  LayoutDashboard,
  Moon,
  Settings,
  Sun,
  Trophy,
  UserRound,
  Zap,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import type { AuthUser } from '../shared/types';

export type AppSection =
  | 'dashboard'
  | 'configure'
  | 'simulations'
  | 'leaderboards'
  | 'reports'
  | 'faculty'
  | 'admin';

interface TopNavProps {
  user: AuthUser;
  activeSection: AppSection;
  onNavigate: (section: AppSection) => void;
  onSelectCategory?: (category: 'physics_quiz' | 'equation_challenge' | 'numerical_challenge') => void;
  onSignOut: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  announcements?: Array<{
    id: number;
    title: string;
    body: string;
    priority: 'normal' | 'important';
    targetYearName: string;
    createdAt: string;
  }>;
}

export function TopNav({
  user,
  activeSection,
  onNavigate,
  onSelectCategory,
  onSignOut,
  theme,
  onToggleTheme,
  announcements = [],
}: TopNavProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [readAnnouncementIds, setReadAnnouncementIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(`physics_arena_read_announcements_${user.userCode}`);
      const parsed: unknown = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) && parsed.every((id) => typeof id === 'number') ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (user.role !== 'student') return;
    document.documentElement.style.setProperty('--student-sidebar-width', collapsed ? '76px' : '232px');
    return () => {
      document.documentElement.style.removeProperty('--student-sidebar-width');
    };
  }, [collapsed, user.role]);

  useEffect(() => {
    try {
      localStorage.setItem(
        `physics_arena_read_announcements_${user.userCode}`,
        JSON.stringify(readAnnouncementIds)
      );
    } catch {
      // Keep notifications usable when browser storage is unavailable.
    }
  }, [readAnnouncementIds, user.userCode]);

  const unreadCount = announcements.filter((announcement) => !readAnnouncementIds.includes(announcement.id)).length;
  const pageLabels: Record<AppSection, string> = {
    dashboard: 'Dashboard',
    configure: 'Quiz setup',
    simulations: 'Physics lab',
    leaderboards: 'Leaderboard',
    reports: 'My progress',
    faculty: 'Faculty portal',
    admin: 'Admin portal',
  };

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = searchQuery.trim().toLowerCase();
    if (!query) return;

    if (query.includes('quiz') || query.includes('battle') || query.includes('challenge')) {
      onSelectCategory?.('physics_quiz');
    } else if (query.includes('solver') || query.includes('numerical') || query.includes('time attack')) {
      onSelectCategory?.('numerical_challenge');
    } else if (query.includes('formula') || query.includes('simulation') || query.includes('lab')) {
      onNavigate('simulations');
    } else if (query.includes('leaderboard') || query.includes('ranking')) {
      onNavigate('leaderboards');
    } else if (query.includes('progress') || query.includes('report')) {
      onNavigate('reports');
    } else if (query.includes('dashboard') || query.includes('home')) {
      onNavigate('dashboard');
    } else {
      return;
    }
    setSearchQuery('');
  };

  const markAnnouncementsRead = () => {
    setReadAnnouncementIds((previous) => [
      ...new Set([...previous, ...announcements.map((announcement) => announcement.id)]),
    ]);
  };

  if (user.role !== 'student') {
    return (
      <header className="sticky top-0 z-30 h-16 border-b border-white/5 bg-[#08080D]/95 backdrop-blur-xl">
        <div className="mx-auto h-full max-w-7xl px-4 sm:px-6 flex items-center justify-between">
          <button type="button" onClick={() => onNavigate(user.role === 'admin' ? 'admin' : 'faculty')} className="font-display text-lg font-bold text-white">
            PHYSICS <span className="text-blue-400">ARENA</span>
          </button>
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="hidden text-right sm:block">
              <div className="text-xs font-semibold text-white">{user.name}</div>
              <div className="text-[10px] capitalize text-slate-400">{user.role} · {user.userCode}</div>
            </div>
            <button type="button" onClick={onToggleTheme} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 text-slate-300 hover:text-cyan-300" aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <PWAInstallButton />
            <button type="button" onClick={onSignOut} className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-bold text-white">
              Sign out
            </button>
          </div>
        </div>
      </header>
    );
  }

  const sidebarItems = [
    { id: 'dashboard' as AppSection, label: 'Dashboard', icon: LayoutDashboard, action: 'navigate' as const },
    { id: 'configure' as AppSection, label: 'Quiz Battle', icon: Zap, action: 'quiz' as const },
    { id: 'simulations' as AppSection, label: 'Formula Book', icon: BookOpen, action: 'navigate' as const },
    { id: 'configure' as AppSection, label: 'Problem Solver', icon: HelpCircle, action: 'numerical' as const },
    { id: 'configure' as AppSection, label: 'Time Attack', icon: Gauge, action: 'numerical' as const },
    { id: 'dashboard' as AppSection, label: 'Daily Challenges', icon: Crown, action: 'daily' as const },
    { id: 'leaderboards' as AppSection, label: 'Leaderboard', icon: Trophy, action: 'navigate' as const },
    { id: 'dashboard' as AppSection, label: 'Achievements', icon: BarChart3, action: 'achievements' as const },
    { id: 'reports' as AppSection, label: 'My Progress', icon: BarChart3, action: 'navigate' as const },
    { id: 'dashboard' as AppSection, label: 'Settings', icon: Settings, action: 'settings' as const },
  ];

  const mobileItems = sidebarItems.slice(0, 5);

  return (
    <>
      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden lg:flex flex-col border-r border-white/[0.07] bg-[#0D0B13] transition-[width] duration-300 ${
          collapsed ? 'w-[76px]' : 'w-[232px]'
        }`}
      >
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="h-20 flex items-center gap-3 px-5 border-b border-white/[0.07]"
        >
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-cyan-400 text-lg font-black text-white shadow-[0_0_24px_rgba(151,71,255,.35)]">
            PA
          </div>
          {!collapsed && (
            <div className="text-left leading-tight">
              <div className="font-display text-sm font-black text-white">PHYSICS</div>
              <div className="font-display text-sm font-black text-violet-400">ARENA</div>
            </div>
          )}
        </button>

        <nav aria-label="Student navigation" className="flex-1 space-y-1 px-3 py-5">
          {sidebarItems.map((item, index) => {
            const Icon = item.icon;
            const active =
              (item.label === 'Dashboard' && activeSection === 'dashboard') ||
              (item.label === 'Quiz Battle' && activeSection === 'configure') ||
              (item.label === 'Problem Solver' && activeSection === 'configure') ||
              (item.label === 'Time Attack' && activeSection === 'configure') ||
              (item.label === 'Formula Book' && activeSection === 'simulations') ||
              (item.label === 'Leaderboard' && activeSection === 'leaderboards') ||
              (item.label === 'My Progress' && activeSection === 'reports');
            return (
              <button
                key={`${item.label}-${index}`}
                type="button"
                onClick={() => {
                  if (item.action === 'settings') {
                    onNavigate('dashboard');
                    window.setTimeout(() => {
                      document.querySelector('#sound-settings')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 120);
                    return;
                  }
                  if (item.action === 'achievements') {
                    onNavigate('dashboard');
                    window.setTimeout(() => {
                      document.querySelector('#achievements')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 120);
                    return;
                  }
                  if (item.action === 'daily') {
                    onNavigate('dashboard');
                    window.setTimeout(() => {
                      document.querySelector('#daily-missions')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 120);
                    return;
                  }
                  if (item.action === 'quiz') {
                    onSelectCategory?.('physics_quiz');
                    return;
                  }
                  if (item.action === 'numerical') {
                    onSelectCategory?.('numerical_challenge');
                    return;
                  }
                  onNavigate(item.id);
                }}
                title={collapsed ? item.label : undefined}
                className={`group flex h-11 w-full items-center gap-3 rounded-xl px-3 text-xs font-semibold transition ${
                  active
                    ? 'bg-violet-500/15 text-white shadow-[inset_3px_0_0_#9747FF]'
                    : 'text-[#A99ABF] hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-violet-400' : 'group-hover:text-cyan-400'}`} />
                {!collapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          className="m-3 h-10 rounded-xl border border-white/[0.07] text-xs text-[#A99ABF] hover:text-white"
        >
          {collapsed ? 'Expand' : 'Collapse sidebar'}
        </button>
      </aside>

      <header
        className="fixed left-0 right-0 top-0 z-30 h-16 border-b border-white/[0.07] bg-[#08080D]/95 backdrop-blur-xl lg:left-[var(--student-sidebar-width,232px)]"
      >
        <div className="flex h-full items-center justify-between px-4 sm:px-6">
          <button type="button" onClick={() => onNavigate('dashboard')} className="flex items-center gap-2 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-500 font-black text-white">PA</span>
            <span className="font-display text-sm font-black text-white">PHYSICS ARENA</span>
          </button>
          <div className="hidden lg:block">
            <div className="text-[10px] text-[#A99ABF]">PHYSICS ARENA <span className="px-1 text-cyan-400">/</span> {pageLabels[activeSection]}</div>
            <div className="text-sm font-bold text-white">{pageLabels[activeSection]}</div>
          </div>
          <form onSubmit={handleSearch} role="search" className="ml-auto mr-3 hidden min-w-48 max-w-xs flex-1 xl:flex">
            <label htmlFor="arena-navigation-search" className="sr-only">Search Physics Arena sections</label>
            <input
              id="arena-navigation-search"
              type="search"
              list="arena-navigation-options"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search quizzes, formulas..."
              className="h-9 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
            />
            <datalist id="arena-navigation-options">
              <option value="Quiz Battle" />
              <option value="Problem Solver" />
              <option value="Formula Book" />
              <option value="Leaderboard" />
              <option value="My Progress" />
              <option value="Dashboard" />
            </datalist>
          </form>
          <div className="ml-auto flex items-center gap-2">
            <PWAInstallButton />
            <button type="button" onClick={onToggleTheme} className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.07] bg-[#171421] text-[#A99ABF] hover:text-cyan-300" aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((open) => !open)}
                className="relative grid h-9 w-9 place-items-center rounded-xl border border-white/[0.07] bg-[#171421] text-[#A99ABF] hover:text-white"
                aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
                aria-expanded={notificationsOpen}
                aria-controls="arena-notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && <span className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-cyan-400 px-1 text-[9px] font-black text-[#10172A]">{unreadCount}</span>}
              </button>
              {notificationsOpen && (
                <section id="arena-notifications" aria-label="Notifications" className="absolute right-0 top-12 z-50 w-[min(90vw,360px)] rounded-2xl border border-white/10 bg-[#10172A] p-4 text-white shadow-2xl">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-bold">Announcements</h2>
                      <p className="mt-0.5 text-[10px] text-slate-400">{unreadCount} unread</p>
                    </div>
                    {unreadCount > 0 && <button type="button" onClick={markAnnouncementsRead} className="text-[10px] font-semibold text-cyan-300 hover:text-white">Mark all read</button>}
                  </div>
                  {announcements.length > 0 ? (
                    <ul className="max-h-80 space-y-2 overflow-y-auto">
                      {announcements.map((announcement) => {
                        const isRead = readAnnouncementIds.includes(announcement.id);
                        return (
                          <li key={announcement.id} className={`rounded-xl border p-3 ${isRead ? 'border-white/[0.06] bg-white/[0.02]' : 'border-cyan-400/20 bg-cyan-400/[0.05]'}`}>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-xs font-bold">{announcement.title}</h3>
                              {!isRead && <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" aria-label="Unread" />}
                            </div>
                            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">{announcement.body}</p>
                            <p className="mt-2 text-[9px] text-slate-500">{announcement.targetYearName} · {announcement.createdAt.slice(0, 10)}{announcement.priority === 'important' ? ' · Important' : ''}</p>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-xs text-slate-400">No announcements right now.</p>
                  )}
                </section>
              )}
            </div>
            <button type="button" onClick={() => onNavigate('reports')} className="grid h-9 w-9 place-items-center rounded-full border border-violet-400/40 bg-violet-500/15 text-violet-300" aria-label="Student profile">
              <UserRound className="h-4 w-4" />
            </button>
            <span className="hidden max-w-28 truncate text-xs font-semibold text-white 2xl:block">{user.name}</span>
            <button type="button" onClick={onSignOut} className="hidden sm:block rounded-lg px-3 py-2 text-xs font-semibold text-[#A99ABF] hover:text-white">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <nav aria-label="Mobile navigation" className="fixed bottom-0 left-0 right-0 z-50 grid grid-cols-5 border-t border-white/[0.08] bg-[#0D0B13]/95 px-2 py-2 backdrop-blur-xl lg:hidden">
        {mobileItems.map((item, index) => {
          const Icon = item.icon;
          const active =
            (item.label === 'Dashboard' && activeSection === 'dashboard') ||
            (item.label === 'Quiz Battle' && activeSection === 'configure') ||
            (item.label === 'Formula Book' && activeSection === 'simulations') ||
            (item.label === 'Problem Solver' && activeSection === 'configure') ||
            (item.label === 'Time Attack' && activeSection === 'configure');
          return (
            <button
              key={`${item.label}-mobile-${index}`}
              type="button"
              onClick={() => {
                if (item.action === 'quiz') {
                  onSelectCategory?.('physics_quiz');
                } else if (item.action === 'numerical') {
                  onSelectCategory?.('numerical_challenge');
                } else {
                  onNavigate(item.id);
                }
              }}
              className={`flex min-h-12 flex-col items-center justify-center gap-1 text-[9px] ${active ? 'text-violet-400' : 'text-[#A99ABF]'}`}
            >
              <Icon className="h-4 w-4" />
              {item.label === 'Problem Solver' ? 'Solver' : item.label}
            </button>
          );
        })}
      </nav>
    </>
  );
}
