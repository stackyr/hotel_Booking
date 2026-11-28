import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Building2,
  Menu,
  X,
  User,
  LogOut,
  Loader2,
  LayoutDashboard,
  ShieldAlert,
  CalendarCheck,
  Phone,
  Mail,
  MapPin,
  Wrench,
} from 'lucide-react';
import { FeatureGate, useApp } from '../context/AppContext';

export default function PublicLayout() {
  const { settings, currentUser, logout, isLoggingOut, devProviders } = useApp();
  const [openForRoute, setOpenForRoute] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();

  const currentRoute = location.pathname + location.search;
  const mobileOpen = openForRoute === currentRoute;
  const setMobileOpen = (updater) => {
    setOpenForRoute((prev) => {
      const isOpen = prev === currentRoute;
      const next = typeof updater === 'function' ? updater(isOpen) : updater;
      return next ? currentRoute : null;
    });
  };

  const authBypassRoute = ['/login', '/forgot-password', '/reset-password'].includes(location.pathname);
  const maintenanceActive =
    !authBypassRoute &&
    devProviders?.system?.maintenanceMode &&
    currentUser?.role !== 'ADMIN' &&
    currentUser?.role !== 'DEVELOPER';

  const navLinkClass = ({ isActive }) =>
    `px-3.5 py-2.5 rounded-full text-sm font-medium transition-all block ${
      isActive ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-700 hover:bg-white/75 hover:text-slate-950'
    }`;

  if (maintenanceActive) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="glass-panel rounded-3xl p-8 sm:p-12 max-w-lg text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center bg-amber-100 text-amber-700">
            <Wrench className="w-7 h-7" />
          </div>
          <h1 className="font-display text-3xl font-bold text-slate-900">{settings.hotelName}</h1>
          <p className="text-slate-600 text-sm leading-relaxed">
            Our digital concierge is currently undergoing scheduled maintenance. Please check back shortly or contact our front desk directly at{' '}
            <span className="font-semibold text-slate-900">{settings.contact.phone}</span>.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-slate-900 text-white"
          >
            Admin / Developer Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {devProviders?.system?.maintenanceMode && (
        <div className="bg-amber-500 text-slate-950 text-xs font-semibold text-center py-1.5 px-4">
          Maintenance Mode is ON — Visible only to Admin &amp; Developer accounts
        </div>
      )}

      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3">
        <div className="max-w-7xl mx-auto glass-panel rounded-full px-3.5 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-white shadow-md shrink-0"
              style={{ background: 'var(--brand-primary)' }}
            >
              <Building2 className="w-4 h-4" />
            </div>
            <div className="leading-tight truncate">
              <span className="font-display font-bold text-sm sm:text-lg text-slate-900 block truncate">
                {settings.hotelName}
              </span>
              <span className="text-[11px] text-slate-500 hidden sm:block truncate">{settings.tagline}</span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/rooms" className={navLinkClass}>
              Suites &amp; Rooms
            </NavLink>
            <FeatureGate flag="enableGalleryAndCmsPages">
              <NavLink to="/gallery" className={navLinkClass}>
                Gallery
              </NavLink>
              <NavLink to="/about" className={navLinkClass}>
                About
              </NavLink>
            </FeatureGate>
            <NavLink to="/contact" className={navLinkClass}>
              Contact
            </NavLink>
          </nav>

          <div className="hidden lg:flex items-center gap-2.5">
            {currentUser ? (
              <>
                <Link
                  to="/account/bookings"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-white/80 hover:bg-white text-slate-800 border border-slate-200/70 transition"
                >
                  <CalendarCheck className="w-3.5 h-3.5" />
                  My Stays
                </Link>
                {(currentUser.role === 'ADMIN' ||
                  currentUser.role === 'DEVELOPER' ||
                  currentUser.role === 'STAFF') && (
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    Admin
                  </Link>
                )}
                {currentUser.role === 'DEVELOPER' && (
                  <Link
                    to="/dev-console"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-900 border border-amber-500/30 hover:bg-amber-500/25 transition"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Dev Mode
                  </Link>
                )}
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={() => logout(() => navigate('/'))}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold hover:bg-rose-50 text-slate-600 hover:text-rose-600 transition cursor-pointer disabled:opacity-65"
                  title="Sign out"
                >
                  {isLoggingOut ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" />
                      <span>Logging out...</span>
                    </>
                  ) : (
                    <>
                      <LogOut className="w-3.5 h-3.5" />
                      <span className="hidden xl:inline">Sign Out</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-slate-800 hover:bg-white/80 transition"
                >
                  <User className="w-3.5 h-3.5" />
                  Sign In
                </Link>
                <Link
                  to="/rooms"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold brand-btn shadow-md"
                >
                  Book Your Stay
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden w-10 h-10 rounded-full flex items-center justify-center bg-white/75 hover:bg-white text-slate-800 shrink-0 transition cursor-pointer"
            aria-label="Toggle Menu"
            aria-expanded={mobileOpen}
          >
            <AnimatePresence mode="wait" initial={false}>
              {mobileOpen ? (
                <motion.span
                  key="close"
                  initial={{ rotate: -90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: 90, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                >
                  <X className="w-5 h-5" />
                </motion.span>
              ) : (
                <motion.span
                  key="menu"
                  initial={{ rotate: 90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: -90, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                >
                  <Menu className="w-5 h-5" />
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
      </header>

      {/* Fixed Glass Mobile Navigation Overlay — smoothly animates open & close without shifting Hero */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              key="mobile-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setMobileOpen(false)}
              className="lg:hidden fixed inset-0 z-30 bg-slate-950/35 backdrop-blur-sm"
            />
            <motion.div
              key="mobile-drawer"
              data-lenis-prevent
              initial={{ opacity: 0, y: -16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -14, scale: 0.97 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="lg:hidden fixed top-[74px] inset-x-3 z-40 glass-panel glass-blur no-hover-card rounded-3xl p-4 space-y-3 shadow-2xl max-h-[calc(100vh-92px)] overflow-y-auto overscroll-contain no-scrollbar"
            >
              <div className="grid gap-1">
                <NavLink to="/" end className={navLinkClass}>
                  Home
                </NavLink>
                <NavLink to="/rooms" className={navLinkClass}>
                  Suites &amp; Rooms
                </NavLink>
                <FeatureGate flag="enableGalleryAndCmsPages">
                  <NavLink to="/gallery" className={navLinkClass}>
                    Gallery
                  </NavLink>
                  <NavLink to="/about" className={navLinkClass}>
                    About
                  </NavLink>
                </FeatureGate>
                <NavLink to="/contact" className={navLinkClass}>
                  Contact
                </NavLink>
              </div>
              <div className="pt-3 border-t border-slate-200/70 flex flex-wrap gap-2">
                {currentUser ? (
                  <>
                    <Link
                      to="/account/bookings"
                      className="flex-1 text-center px-4 py-2.5 rounded-full text-xs font-semibold bg-white text-slate-800 border border-slate-200"
                    >
                      My Stays
                    </Link>
                    {(currentUser.role === 'ADMIN' ||
                      currentUser.role === 'DEVELOPER' ||
                      currentUser.role === 'STAFF') && (
                      <Link
                        to="/admin"
                        className="flex-1 text-center px-4 py-2.5 rounded-full text-xs font-semibold bg-slate-900 text-white"
                      >
                        Admin Panel
                      </Link>
                    )}
                    {currentUser.role === 'DEVELOPER' && (
                      <Link
                        to="/dev-console"
                        className="w-full text-center px-4 py-2.5 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-900"
                      >
                        Developer Mode
                      </Link>
                    )}
                    <button
                      type="button"
                      disabled={isLoggingOut}
                      onClick={async () => {
                        await logout(() => {
                          setMobileOpen(false);
                          navigate('/');
                        });
                      }}
                      className="w-full px-4 py-2.5 rounded-full text-xs font-semibold text-rose-600 bg-rose-50 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65"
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
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      className="flex-1 text-center px-4 py-3 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-900"
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/rooms"
                      className="flex-1 text-center px-4 py-3 rounded-full text-xs font-semibold brand-btn"
                    >
                      Book Now
                    </Link>
                  </>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-12 sm:mt-20 border-t border-slate-200/80 bg-white/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="sm:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0"
                style={{ background: 'var(--brand-primary)' }}
              >
                <Building2 className="w-4 h-4" />
              </div>
              <span className="font-display font-bold text-lg sm:text-xl text-slate-900">{settings.hotelName}</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md leading-relaxed">{settings.description}</p>
            <div className="flex flex-wrap gap-2">
              {settings.tags?.map((tag) => (
                <span key={tag} className="accent-pill text-[11px] sm:text-xs font-medium px-3 py-1 rounded-full">
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-3 text-xs sm:text-sm">
            <h4 className="font-semibold text-slate-900">Contact &amp; Concierge</h4>
            <p className="flex items-center gap-2 text-slate-600">
              <Phone className="w-4 h-4 shrink-0 text-slate-400" /> {settings.contact.phone}
            </p>
            <p className="flex items-center gap-2 text-slate-600 break-all sm:break-normal">
              <Mail className="w-4 h-4 shrink-0 text-slate-400" /> {settings.contact.email}
            </p>
            <p className="flex items-start gap-2 text-slate-600">
              <MapPin className="w-4 h-4 shrink-0 text-slate-400 mt-0.5" /> {settings.contact.address}
            </p>
          </div>

          <div className="space-y-3 text-sm">
            <h4 className="font-semibold text-slate-900">Policies &amp; Social</h4>
            <ul className="space-y-1.5 text-slate-600">
              <li>
                <Link to="/policies/cancellation" className="hover:text-slate-950">
                  Cancellation Policy
                </Link>
              </li>
              <li>
                <Link to="/policies/terms" className="hover:text-slate-950">
                  Terms &amp; House Rules
                </Link>
              </li>
              <li>
                <Link to="/policies/privacy" className="hover:text-slate-950">
                  Privacy &amp; Data Security
                </Link>
              </li>
            </ul>
            <div className="flex items-center gap-2.5 pt-2">
              {settings.socials?.instagram && (
                <a
                  href={settings.socials.instagram}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Instagram"
                  className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-700 flex items-center justify-center transition"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                  </svg>
                </a>
              )}
              {settings.socials?.facebook && (
                <a
                  href={settings.socials.facebook}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Facebook"
                  className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-700 flex items-center justify-center transition"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                  </svg>
                </a>
              )}
              {settings.socials?.twitter && (
                <a
                  href={settings.socials.twitter}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="X"
                  className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-700 flex items-center justify-center transition"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </a>
              )}
              {settings.socials?.youtube && (
                <a
                  href={settings.socials.youtube}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="YouTube"
                  className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-700 flex items-center justify-center transition"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
                    <path d="m10 15 5-3-5-3v6Z" />
                  </svg>
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="border-t border-slate-200/70 py-4 px-4 text-center text-xs text-slate-500">
          © 2026 {settings.hotelName}. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
