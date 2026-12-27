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
  { to: '/fan-zone', label: 'Fan Chat', icon: MessageCircle },
  { to: '/ask-match', label: 'Ask AI', icon: Sparkles },
];

const mobileItems = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/matches', label: 'Matches', icon: LayoutDashboard },
  { to: '/arena', label: 'Arena', icon: Zap },
  { to: '/fan-zone', label: 'Chat', icon: MessageCircle },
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
    <div className="min-h-screen flex flex-col text-[#F1F5FF]">
      {!isOnline && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 border-b border-[#FF4D6D]/40 bg-[#FF4D6D]/15 px-4 py-2 text-xs font-bold text-[#F1F5FF]"
        >
          <WifiOff className="h-3.5 w-3.5 text-[#FF4D6D]" />
          You are offline — showing cached scorecards; live sync, predictions and chat are paused.
        </div>
      )}

      {/* Top Broadcast Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#A8B5D1]/15 bg-[#0B1026]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="rounded-lg">
            <BrandMark />
          </Link>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/35 shadow-[0_0_18px_-8px_rgba(0,229,255,0.65)]'
                      : 'text-[#A8B5D1] border border-transparent hover:bg-white/5 hover:text-[#F1F5FF]'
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
                  `inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-[#8B5CF6]/25 text-[#DDD6FE] border border-[#8B5CF6]/50'
                      : 'text-[#A8B5D1] border border-transparent hover:bg-white/5 hover:text-[#F1F5FF]'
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
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#00E5FF]/40 bg-[#00E5FF]/12 px-3 py-1.5 text-xs font-bold text-[#00E5FF] hover:bg-[#00E5FF]/20 transition"
              >
                <Download className="h-3.5 w-3.5" /> Install App
              </button>
            )}

            {user ? (
              <>
                <Link
                  to="/notifications"
                  aria-label={`Notifications (${unreadCount} unread)`}
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#A8B5D1]/20 bg-[#182440] text-[#F1F5FF] hover:border-[#00E5FF]/40 transition"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF4D6D] px-1 text-[10px] font-extrabold text-white shadow-[0_0_8px_rgba(255,77,109,0.65)]">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>
                <Link
                  to="/profile"
                  className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-[#A8B5D1]/20 bg-[#182440] px-2.5 py-1.5 text-sm font-semibold text-[#F1F5FF] hover:border-[#00E5FF]/40 transition"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#00E5FF] to-[#8B5CF6] text-[11px] font-extrabold text-[#0B1026]">
                    {user.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="max-w-[110px] truncate">{user.name}</span>
                  <span className="rounded-md bg-[#B6FF3B]/15 px-1.5 py-0.5 text-[11px] font-extrabold text-[#B6FF3B] tabular-score">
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
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#A8B5D1]/20 bg-[#182440] text-[#A8B5D1] hover:border-[#FF4D6D]/45 hover:text-[#FF4D6D] transition"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="rounded-xl border border-[#A8B5D1]/20 bg-[#182440] px-3.5 py-2 text-sm font-semibold text-[#F1F5FF] hover:border-[#00E5FF]/40 transition"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  className="btn-primary-cyan rounded-xl px-4 py-2 text-sm"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:pb-10">
        <Outlet />
      </main>

      {/* Footer (desktop) */}
      <footer className="hidden lg:block border-t border-[#A8B5D1]/12 bg-[#0B1026]/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 text-xs text-[#A8B5D1]">
          <span>
            <strong className="text-[#F1F5FF]">Krikbuzz Live</strong> — Every Ball. Every Fan. Every
            Moment. Points-only predictions; no real-money wagering.
          </span>
          <div className="flex items-center gap-5 font-semibold">
            <Link to="/matches?source=real" className="hover:text-[#00E5FF] transition">
              Real Matches
            </Link>
            <Link to="/matches/demo" className="hover:text-[#8B5CF6] transition">
              Demo Simulator
            </Link>
            <Link to="/leaderboard" className="hover:text-[#B6FF3B] transition">
              Leaderboard
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Bottom Navigation */}
      <nav
        aria-label="Mobile"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[#A8B5D1]/15 bg-[#0B1026]/95 backdrop-blur-xl lg:hidden"
      >
        {mobileItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-bold transition ${
                isActive ? 'text-[#00E5FF]' : 'text-[#A8B5D1]'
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
