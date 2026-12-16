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
  onSignOut: () => void;
}

export function TopNav({ user, activeSection, onNavigate, onSignOut }: TopNavProps) {
  const navItems: Array<{ id: AppSection; label: string }> =
    user.role === 'admin'
      ? [
          { id: 'admin', label: 'Admin Portal' },
          { id: 'simulations', label: 'Simulations' },
          { id: 'leaderboards', label: 'Leaderboards' },
          { id: 'reports', label: 'Reports' },
        ]
      : user.role === 'faculty'
      ? [
          { id: 'faculty', label: 'Faculty Portal' },
          { id: 'simulations', label: 'Simulations' },
          { id: 'leaderboards', label: 'Leaderboards' },
          { id: 'reports', label: 'Reports' },
        ]
      : [
          { id: 'dashboard', label: 'Dashboard' },
          { id: 'configure', label: 'Challenges' },
          { id: 'simulations', label: 'Simulations' },
          { id: 'leaderboards', label: 'Leaderboards' },
          { id: 'reports', label: 'Reports' },
        ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#060B18]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavigate(navItems[0].id);
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          Physics Arena
        </a>

        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {navItems.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  active
                    ? 'border-cyan-500 text-slate-900 dark:text-white'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onSignOut}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav
        aria-label="Mobile Navigation"
        className="flex md:hidden items-center gap-4 px-4 pb-2.5 overflow-x-auto text-xs font-medium border-t border-slate-100 dark:border-slate-800/60"
      >
        {navItems.map((item) => {
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`pt-2 whitespace-nowrap shrink-0 ${
                active
                  ? 'text-cyan-600 dark:text-cyan-400 font-semibold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
