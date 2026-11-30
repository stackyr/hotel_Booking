import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarDays,
  BedDouble,
  ReceiptIndianRupee,
  Palette,
  Users,
  Inbox,
  ShieldAlert,
  ArrowLeft,
  Menu,
  X,
  Lock,
  LogOut,
  Loader2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import MaintenanceScreen from '../components/MaintenanceScreen';

export default function AdminLayout() {
  const { currentUser, settings, featureFlags, devProviders, unreadContactCount, logout, isLoggingOut } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    };
  }, [sidebarOpen]);

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (devProviders?.system?.maintenanceMode && currentUser.role !== 'DEVELOPER') {
    return <MaintenanceScreen />;
  }

  const allowed =
    currentUser.role === 'ADMIN' ||
    currentUser.role === 'DEVELOPER' ||
    (currentUser.role === 'STAFF' && featureFlags.enableStaffRole);

  if (!allowed) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="glass-panel rounded-3xl p-8 max-w-md w-full text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900">403 — Admin Access Required</h1>
          <p className="text-xs text-slate-600">
            This control center is strictly restricted to authorized Hotel Admin, Staff, or Developer accounts.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link to="/login" className="px-5 py-2.5 rounded-full text-xs font-semibold brand-btn">
              Sign In as Admin
            </Link>
            <Link to="/" className="px-5 py-2.5 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-700">
              Back to Site
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isStaffOnly = currentUser.role === 'STAFF';

  const navItems = [
    { to: '/admin', label: 'Dashboard & Stats', icon: LayoutDashboard, end: true },
    { to: '/admin/bookings', label: 'Bookings & Folio', icon: CalendarDays },
    { to: '/admin/contacts', label: 'Contact Inquiries', icon: Inbox, badge: unreadContactCount },
    ...(!isStaffOnly
      ? [
          { to: '/admin/rooms', label: 'Rooms & Pricing', icon: BedDouble },
          { to: '/admin/billing', label: 'Billing & Invoice Setup', icon: ReceiptIndianRupee },
          { to: '/admin/branding', label: 'Branding, SEO & Social', icon: Palette },
          { to: '/admin/users', label: 'Users & Reviews', icon: Users },
        ]
      : [{ to: '/admin/rooms', label: 'Room Status Board', icon: BedDouble }]),
  ];

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-semibold transition ${
      isActive ? 'bg-slate-900 text-white shadow-md' : 'text-slate-600 hover:bg-white/80 hover:text-slate-950'
    }`;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Mobile & Tablet Header */}
      <div className="lg:hidden glass-panel px-4 py-3 flex items-center justify-between gap-2 sticky top-0 z-40">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="relative p-2 rounded-xl bg-white/80 text-slate-800 cursor-pointer shrink-0"
            aria-label="Toggle Admin Navigation"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            {unreadContactCount > 0 && !sidebarOpen && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                {unreadContactCount}
              </span>
            )}
          </button>
          <span className="font-display font-bold text-base text-slate-900 truncate">{settings.shortName} Admin</span>
        </div>
        <Link to="/" className="text-xs font-semibold text-blue-800 shrink-0 px-3 py-1.5 rounded-full bg-blue-50">
          View Site
        </Link>
      </div>

      {/* Sidebar */}
      <aside
        data-lenis-prevent
        className={`${
          sidebarOpen
            ? 'fixed inset-0 z-30 bg-white/95 backdrop-blur-xl p-4 pt-20 overflow-y-auto overscroll-contain no-scrollbar'
            : 'hidden'
        } lg:block lg:w-72 lg:shrink-0 lg:p-5`}
      >
        <div className="glass-panel no-hover-card rounded-3xl p-5 flex flex-col justify-between space-y-6 lg:sticky lg:top-5 lg:max-h-[calc(100vh-2.5rem)] lg:overflow-y-auto no-scrollbar">
          <div className="space-y-6">
            <div>
              <span className="accent-pill text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full">
                {currentUser.role} Portal
              </span>
              <h2 className="font-display text-xl font-bold text-slate-900 mt-2">{settings.hotelName}</h2>
              <p className="text-[11px] text-slate-500">{currentUser.email}</p>
            </div>

            <nav className="space-y-1.5">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setSidebarOpen(false)}
                  className={linkClass}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  {item.badge > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>

            {currentUser.role === 'DEVELOPER' && (
              <div className="pt-3 border-t border-slate-200/70">
                <Link
                  to="/dev-console"
                  className="flex items-center gap-2.5 px-4 py-3 rounded-2xl text-xs font-semibold bg-amber-500/15 text-amber-950 border border-amber-500/30 hover:bg-amber-500/25 transition"
                >
                  <ShieldAlert className="w-4 h-4 text-amber-700" />
                  Open Developer Mode
                </Link>
              </div>
            )}
          </div>

          <div className="space-y-2 pt-4 border-t border-slate-200/70">
            <Link
              to="/"
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold text-slate-700 hover:bg-white/80"
            >
              <ArrowLeft className="w-4 h-4" /> Public Hotel Site
            </Link>
            <button
              type="button"
              disabled={isLoggingOut}
              onClick={() => logout(() => navigate('/login', { replace: true }))}
              className="w-full flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer transition disabled:opacity-65"
            >
              {isLoggingOut ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Logging out...
                </>
              ) : (
                <>
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </>
              )}
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
        {devProviders?.system?.maintenanceMode && (
          <div className="mb-4 px-4 py-2 rounded-2xl bg-amber-500 text-slate-950 text-xs font-semibold text-center">
            Maintenance Mode is ON by Dev — Visible only to Developer
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
