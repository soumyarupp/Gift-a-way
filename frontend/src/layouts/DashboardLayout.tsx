import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  Bell,
  CalendarHeart,
  Cloud,
  Gift,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  Menu,
  Server,
  Settings,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { ENV } from '@/config/env';
import { SantaSortLogo, TwinklingLightsGarland } from '@/components/christmas/ChristmasIllustrations';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { UserRole } from '@/types';
import { cn } from '@/utils/cn';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

const ROLE_NAV_ITEMS: Record<UserRole, NavItem[]> = {
  organizer: [
    { to: '/organizer', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/organizer/events', label: 'Events', icon: CalendarHeart },
    { to: '/organizer/participants', label: 'Participants', icon: Users },
    { to: '/organizer/restrictions', label: 'Restrictions', icon: ShieldAlert },
    { to: '/organizer/matching', label: 'Smart Matching', icon: Sparkles },
    { to: '/organizer/dropouts', label: 'Dropout Manager', icon: UserX },
    { to: '/organizer/wishlists', label: 'Wishlists', icon: Gift },
    { to: '/organizer/notifications', label: 'Notifications', icon: Bell },
    { to: '/organizer/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/organizer/settings', label: 'Settings', icon: Settings },
  ],
  participant: [
    { to: '/participant', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/participant/assignment', label: 'My Secret Santa', icon: Gift },
    { to: '/participant/wishlist', label: 'My Wishlist', icon: HeartHandshake },
    { to: '/participant/recipient-wishlist', label: 'Recipient Wishlist', icon: Sparkles },
    { to: '/participant/notifications', label: 'Notifications', icon: Bell },
    { to: '/participant/profile', label: 'Profile', icon: UserCheck },
  ],
  admin: [
    { to: '/admin', label: 'System Monitoring', icon: Activity, end: true },
    { to: '/admin/infrastructure', label: 'System Health', icon: Server },
  ],
};

const ROLE_LABELS: Record<UserRole, string> = {
  organizer: 'Organizer Console',
  participant: 'Participant Portal',
  admin: 'System Administrator',
};

export function DashboardLayout() {
  const { user, logout, loginDemo } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const activeMode: UserRole = location.pathname.startsWith('/organizer')
    ? 'organizer'
    : location.pathname.startsWith('/participant')
      ? 'participant'
      : user.role;

  const navItems = ROLE_NAV_ITEMS[activeMode];
  const canSwitchWorkspace = user.role === 'participant' || user.role === 'organizer';

  const handleLogout = () => {
    logout();
    showToast({ title: 'Signed out', description: 'Happy holidays from Gift-A-Way!', variant: 'info' });
    navigate('/login');
  };

  const handleQuickRoleSwitch = async (nextRole: UserRole) => {
    try {
      await loginDemo(nextRole);
      const targetPath =
        nextRole === 'organizer' ? '/organizer' : nextRole === 'participant' ? '/participant' : '/admin';
      showToast({
        title: `Switched to ${ROLE_LABELS[nextRole]}`,
        description: 'Connected to live backend session.',
        variant: 'success',
      });
      navigate(targetPath);
      setMobileOpen(false);
    } catch (err) {
      showToast({
        title: 'Role switch failed',
        description: err instanceof Error ? err.message : 'Unable to switch role.',
        variant: 'error',
      });
    }
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-festive-gradient text-christmas-snow">
      <div className="relative border-b border-christmas-gold/20 px-5 pb-4 pt-5">
        <TwinklingLightsGarland className="mb-2 opacity-80" />
        <Link to="/" className="block" onClick={() => setMobileOpen(false)}>
          <SantaSortLogo inverted />
        </Link>
        <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-christmas-gold/30 bg-white/10 px-3 py-1 text-[11px] font-semibold text-christmas-gold">
          <Sparkles className="h-3 w-3" />
          {ROLE_LABELS[activeMode]}
        </div>
        {canSwitchWorkspace && (
          <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-christmas-gold/25 bg-black/20 p-1">
            <button
              type="button"
              onClick={() => {
                navigate('/participant');
                setMobileOpen(false);
              }}
              className={cn(
                'rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors',
                activeMode === 'participant'
                  ? 'bg-christmas-gold text-christmas-navy shadow-sm'
                  : 'text-christmas-snow/80 hover:bg-white/10 hover:text-white'
              )}
            >
              Participant
            </button>
            <button
              type="button"
              onClick={() => {
                navigate('/organizer');
                setMobileOpen(false);
              }}
              className={cn(
                'rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors',
                activeMode === 'organizer'
                  ? 'bg-christmas-gold text-christmas-navy shadow-sm'
                  : 'text-christmas-snow/80 hover:bg-white/10 hover:text-white'
              )}
            >
              Organizer
            </button>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Dashboard navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150',
                  isActive
                    ? 'bg-gold-gradient text-christmas-navy font-semibold shadow-gold'
                    : 'text-christmas-snow/80 hover:bg-white/10 hover:text-white'
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Backend Status & Quick Role Switcher */}
      <div className="border-t border-christmas-gold/20 p-4 space-y-3 bg-black/15">
        <div className="rounded-xl border border-christmas-gold/25 bg-white/5 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-christmas-gold">
              <Cloud className="h-3.5 w-3.5" />
              Backend API
            </span>
            <span className="rounded-lg bg-christmas-emerald/30 px-2 py-0.5 text-[11px] font-semibold text-christmas-gold">
              Connected
            </span>
          </div>
          {ENV.ENABLE_DEMO_MODE && (
            <>
              <p className="mt-1.5 text-[11px] text-christmas-snow/65">
                Quick Role Switcher:
              </p>
              <div className="mt-1.5 grid grid-cols-3 gap-1">
                {(['organizer', 'participant', 'admin'] as UserRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => handleQuickRoleSwitch(r)}
                    className={cn(
                      'rounded-lg px-1.5 py-1 text-[10px] font-semibold capitalize transition-colors',
                      user.role === r
                        ? 'bg-christmas-gold text-christmas-navy'
                        : 'bg-white/10 text-christmas-snow/80 hover:bg-white/20'
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-christmas-red font-bold text-xs text-white ring-2 ring-christmas-gold/50">
              {user.avatarInitials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{user.name}</p>
              <p className="truncate text-[11px] text-christmas-snow/60">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-lg p-2 text-christmas-snow/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-christmas-snow flex">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-72">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-christmas-navy/60 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 280, damping: 28 }}
              className="fixed inset-y-0 left-0 z-50 w-72 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="absolute right-3 top-3 z-10 rounded-lg bg-white/15 p-1.5 text-white hover:bg-white/25"
              >
                <X className="h-5 w-5" />
              </button>
              <SidebarContent />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-72 min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-christmas-gold/20 bg-christmas-snow/90 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-xl border border-christmas-navy/15 bg-white p-2 text-christmas-navy hover:bg-christmas-cream lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-christmas-emerald">
                {ROLE_LABELS[activeMode]}
              </p>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 bg-snow-radial">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="mx-auto max-w-7xl"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
