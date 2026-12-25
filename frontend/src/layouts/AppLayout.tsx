import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Home,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Shield,
  Sparkles,
  Trophy,
  User,
  Zap,
  WifiOff,
  Download,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { notificationService } from '../services/feature.services';
import { BrandMark } from '../components/common/BrandMark';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const navItems = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/matches', label: 'Matches', icon: LayoutDashboard },
  { to: '/arena', label: 'Arena', icon: Zap },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/fan-zone', label: 'Fan Zone', icon: MessageCircle },
  { to: '/ask-match', label: 'Ask AI', icon: Sparkles },
];

const mobileItems = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/matches', label: 'Matches', icon: LayoutDashboard },
  { to: '/arena', label: 'Arena', icon: Zap },
  { to: '/fan-zone', label: 'Fan Zone', icon: MessageCircle },
  { to: '/profile', label: 'Profile', icon: User },
];

export const AppLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: notificationService.list,
    enabled: Boolean(user),
    refetchInterval: 30_000,
  });
  const unreadCount = notifData?.unreadCount ?? 0;

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    const bip = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    window.addEventListener('beforeinstallprompt', bip);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      window.removeEventListener('beforeinstallprompt', bip);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] text-[#10243A]">
      {!isOnline && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 bg-[#10243A] px-4 py-2 text-xs font-semibold text-white"
        >
          <WifiOff className="h-3.5 w-3.5 text-[#F5A623]" />
          You are offline. Viewing cached scorecards; live updates, predictions and chat are paused.
        </div>
      )}

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#087F5B] rounded-lg">
            <BrandMark />
          </Link>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-[#E6F4EF] text-[#087F5B]'
                      : 'text-[#64748B] hover:bg-slate-100 hover:text-[#10243A]'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
            {user?.role === 'admin' && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-[#10243A] text-white'
                      : 'text-[#64748B] hover:bg-slate-100 hover:text-[#10243A]'
                  }`
                }
              >
                <Shield className="h-4 w-4" />
                Admin
              </NavLink>
            )}
          </nav>

          <div className="flex items-center gap-2">
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstall}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#087F5B]/30 bg-[#E6F4EF] px-3 py-1.5 text-xs font-bold text-[#087F5B] hover:bg-emerald-100"
              >
                <Download className="h-3.5 w-3.5" /> Install
              </button>
            )}

            {user ? (
              <>
                <Link
                  to="/notifications"
                  aria-label={`Notifications (${unreadCount} unread)`}
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] text-[#10243A] hover:bg-slate-50"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E53935] px-1 text-[10px] font-bold text-white">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>
                <Link
                  to="/profile"
                  className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-sm font-semibold hover:bg-slate-50"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#087F5B] text-[11px] font-bold text-white">
                    {user.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="max-w-[110px] truncate">{user.name}</span>
                  <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-bold text-amber-700 tabular-score">
                    {user.totalPoints}p
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    navigate('/');
                  }}
                  aria-label="Log out"
                  title="Log out"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] text-[#64748B] hover:bg-red-50 hover:text-[#E53935]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="rounded-xl px-3 py-2 text-sm font-semibold text-[#10243A] hover:bg-slate-100"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  className="rounded-xl bg-[#087F5B] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#066347]"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-24 sm:px-6 lg:pb-8">
        <Outlet />
      </main>

      {/* Footer (desktop) */}
      <footer className="hidden lg:block border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 text-xs text-[#64748B]">
          <span>
            <strong className="text-[#10243A]">Krikbuzz Live</strong> — Every Ball. Every Fan. Every
            Moment. Points-only predictions; no real-money wagering.
          </span>
          <div className="flex items-center gap-4">
            <Link to="/matches/demo" className="hover:text-[#087F5B]">
              Demo Match
            </Link>
            <Link to="/leaderboard" className="hover:text-[#087F5B]">
              Leaderboard
            </Link>
            <Link to="/favourites" className="hover:text-[#087F5B]">
              Favourites
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Bottom Navigation */}
      <nav
        aria-label="Mobile"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[#E2E8F0] bg-white lg:hidden"
      >
        {mobileItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition ${
                isActive ? 'text-[#087F5B]' : 'text-[#64748B]'
              }`
            }
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
};
