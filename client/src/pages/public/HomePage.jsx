import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  Users,
  Sparkles,
  ArrowRight,
  Star,
  ShieldCheck,
  Waves,
  Wifi,
  Coffee,
  Car,
  MapPin,
  Tag,
} from 'lucide-react';
import { FeatureGate, useApp } from '../../context/AppContext';
import { formatMoney } from '../../utils/billing';
import AnimatedImage from '../../components/AnimatedImage';

const todayPlus = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

export default function HomePage() {
  const { settings, rooms, reviews, featureFlags, isRoomCategoryAvailable } = useApp();
  const navigate = useNavigate();

  const [checkIn, setCheckIn] = useState(todayPlus(2));
  const [checkOut, setCheckOut] = useState(todayPlus(4));
  const [adults, setAdults] = useState(2);
  const [promo, setPromo] = useState('');
  const [heroIdx, setHeroIdx] = useState(0);

  const heroSlides = useMemo(() => {
    const custom = Array.isArray(settings.heroImages) ? settings.heroImages.filter(Boolean) : [];
    if (custom.length > 0) return custom;
    const fallback = [settings.heroImage, ...(settings.galleryImages || []).map((g) => g.url)].filter(Boolean);
    return Array.from(new Set(fallback));
  }, [settings.heroImages, settings.heroImage, settings.galleryImages]);

  const activeSlideIndex = heroSlides.length > 0 ? heroIdx % heroSlides.length : 0;
  const currentHeroSrc = heroSlides[activeSlideIndex] || settings.heroImage || '/images/hero-hotel.jpg';

  useEffect(() => {
    if (heroSlides.length <= 1) return undefined;
    const timer = setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % heroSlides.length);
    }, 6200);
    return () => clearInterval(timer);
  }, [heroSlides.length]);

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams({
      checkIn,
      checkOut,
      adults: String(adults),
      ...(promo.trim() ? { promo: promo.trim().toUpperCase() } : {}),
    });
    navigate(`/rooms?${params.toString()}`);
  };

  const approvedReviews = reviews.filter((r) => r.isApproved);

  return (
    <div className="space-y-14 sm:space-y-20 pb-12 overflow-x-clip">
      {/* Ambient Moving Hero Section */}
      <section className="px-3 sm:px-6 pt-3 sm:pt-4">
        <div
          style={{ contain: 'layout paint' }}
          className="max-w-7xl mx-auto relative rounded-[1.5rem] sm:rounded-[2.25rem] overflow-hidden shadow-2xl min-h-[480px] sm:min-h-[580px] lg:min-h-[640px] flex items-end isolate bg-slate-950"
        >
          {/* GPU-Accelerated Smooth Zoom-In Crossfade Slideshow */}
          <AnimatePresence mode="sync" initial={false}>
            <motion.img
              key={`${activeSlideIndex}-${currentHeroSrc}`}
              src={currentHeroSrc}
              alt={settings.hotelName}
              initial={{ opacity: 0, scale: 1 }}
              animate={{ opacity: 1, scale: 1.07 }}
              exit={{ opacity: 0, scale: 1.09 }}
              transition={{
                opacity: { duration: 1.25, ease: [0.22, 1, 0.36, 1] },
                scale: { duration: 7.4, ease: 'linear' },
              }}
              className="absolute inset-0 w-full h-full object-cover will-change-transform"
            />
          </AnimatePresence>

          {heroSlides.length > 1 && (
            <div className="hidden sm:flex items-center gap-1.5 absolute top-6 right-7 z-20 px-3 py-1.5 rounded-full bg-slate-950/45 border border-white/15 backdrop-blur-sm">
              {heroSlides.map((slideUrl, idx) => (
                <button
                  key={`${slideUrl}-${idx}`}
                  type="button"
                  aria-label={`Hero slide ${idx + 1}`}
                  onClick={() => setHeroIdx(idx)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === activeSlideIndex ? 'w-6 bg-amber-300' : 'w-1.5 bg-white/45 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>
          )}

          {/* Multi-layer directional dark scrim for crisp text legibility */}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/55 to-slate-950/20" />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/45 to-transparent" />

          {/* Static soft radial accent glow (zero repaint overhead) */}
          <div
            className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full opacity-30"
            style={{ background: 'radial-gradient(circle, var(--brand-accent), transparent 70%)' }}
          />

          <div className="relative z-10 w-full p-4 sm:p-10 lg:p-14 space-y-6 sm:space-y-8">
            {/* Frosted dark readability plate behind hero copy */}
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-2xl rounded-3xl bg-slate-950/60 border border-white/15 p-5 sm:p-7 space-y-3.5 shadow-xl"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold bg-amber-400/20 text-amber-200 border border-amber-300/30">
                  <Sparkles className="w-3.5 h-3.5" />
                  {settings.tagline}
                </span>
                {settings.tags?.slice(0, 2).map((tag) => (
                  <span
                    key={tag}
                    className="hidden sm:inline-block px-3 py-1 rounded-full text-xs font-medium bg-white/10 text-white/90 border border-white/15"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold text-white leading-[1.1] tracking-tight drop-shadow-sm">
                {settings.hotelName}
              </h1>

              <p className="text-slate-200 text-xs sm:text-base leading-relaxed line-clamp-3 sm:line-clamp-none">
                {settings.description}
              </p>
            </motion.div>

            {/* Floating Glass Availability Search Bar — Clean Mobile, Tablet & Desktop Grid */}
            <motion.form
              onSubmit={handleSearch}
              initial={{ opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
              className="glass-panel glass-blur no-hover-card rounded-3xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:contents gap-2.5">
                <div>
                  <label className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-semibold text-slate-600 mb-1.5">
                    <Calendar className="w-3.5 h-3.5" /> Check-In
                  </label>
                  <input
                    type="date"
                    value={checkIn}
                    min={todayPlus(0)}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-2xl bg-white/95 border border-slate-200 text-xs sm:text-sm font-medium text-slate-900"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-semibold text-slate-600 mb-1.5">
                    <Calendar className="w-3.5 h-3.5" /> Check-Out
                  </label>
                  <input
                    type="date"
                    value={checkOut}
                    min={checkIn}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-2xl bg-white/95 border border-slate-200 text-xs sm:text-sm font-medium text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-semibold text-slate-600 mb-1.5">
                  <Users className="w-3.5 h-3.5" /> Guests
                </label>
                <select
                  value={adults}
                  onChange={(e) => setAdults(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-white/95 border border-slate-200 text-sm font-medium text-slate-900"
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'Adult' : 'Adults'}
                    </option>
                  ))}
                </select>
              </div>

              {featureFlags.enableCouponsAndPromos ? (
                <div>
                  <label className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-semibold text-slate-600 mb-1.5">
                    <Tag className="w-3.5 h-3.5" /> Promo Code
                  </label>
                  <input
                    type="text"
                    value={promo}
                    onChange={(e) => setPromo(e.target.value)}
                    placeholder="WELCOME15"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-white/95 border border-slate-200 text-sm font-mono-num uppercase text-slate-900"
                  />
                </div>
              ) : (
                <div className="hidden lg:flex items-center text-xs text-slate-600 px-2 pb-2">
                  <ShieldCheck className="w-4 h-4 mr-1.5 text-emerald-600 shrink-0" />
                  Best Direct Rate Guaranteed
                </div>
              )}

              <button
                type="submit"
                className="sm:col-span-2 lg:col-span-1 w-full min-h-[46px] py-3 px-5 rounded-2xl text-sm font-semibold brand-btn flex items-center justify-center gap-2 cursor-pointer"
              >
                Check Availability
                <ArrowRight className="w-4 h-4" />
              </button>
            </motion.form>
          </div>
        </div>
      </section>

      {/* Featured Suites & Villas */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">
              Curated Accommodations
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-slate-900 mt-3">
              Signature Suites &amp; Villas
            </h2>
          </div>
          <Link
            to="/rooms"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800 hover:text-slate-950"
          >
            Explore all suites <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {rooms
            .filter((r) => r.isActive)
            .map((room) => {
              const avail = isRoomCategoryAvailable(room.id, checkIn, checkOut);
              return (
                <div
                  key={room.id}
                  className="glass-panel card-lift rounded-3xl overflow-hidden group flex flex-col"
                >
                  <div className="relative h-56 sm:h-64 overflow-hidden">
                    <AnimatedImage
                      src={room.images?.[0]}
                      alt={room.name}
                      hoverZoom
                      wrapperClassName="w-full h-full"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-3.5 left-3.5 flex flex-wrap gap-2 z-20">
                      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-white/95 text-slate-900 shadow-sm">
                        {room.categoryBadge}
                      </span>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          avail.available ? 'bg-emerald-500/95 text-white' : 'bg-rose-500/95 text-white'
                        }`}
                      >
                        {avail.available ? `${avail.freeCount} Available` : 'Sold Out'}
                      </span>
                    </div>
                    <div className="absolute bottom-3.5 right-3.5 z-20 px-3.5 py-1.5 rounded-full bg-slate-950/85 text-white text-xs font-semibold">
                      <span className="font-mono-num text-sm">{formatMoney(room.basePrice, settings)}</span> / night
                    </div>
                  </div>

                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-5">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-xl sm:text-2xl font-bold text-slate-900">{room.name}</h3>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 shrink-0">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          {room.rating}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{room.shortDesc}</p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <span className="text-[11px] sm:text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                          {room.sizeSqFt} sq ft
                        </span>
                        <span className="text-[11px] sm:text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                          {room.bedType}
                        </span>
                        <span className="text-[11px] sm:text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                          Up to {room.maxAdults} Adults
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-slate-200/70 gap-3">
                      <Link
                        to={`/rooms/${room.slug}?checkIn=${checkIn}&checkOut=${checkOut}&adults=${adults}`}
                        className="text-xs sm:text-sm font-semibold text-slate-800 hover:underline py-2"
                      >
                        View Details
                      </Link>
                      <Link
                        to={`/checkout?room=${room.id}&checkIn=${checkIn}&checkOut=${checkOut}&adults=${adults}${
                          promo ? `&promo=${promo}` : ''
                        }`}
                        className="px-5 py-2.5 rounded-full text-xs font-semibold brand-btn"
                      >
                        Reserve Now
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      </section>

      {/* Hospitality Highlights */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="glass-panel rounded-3xl p-5 sm:p-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {[
            { icon: Waves, title: 'Infinity Pool & Beach', desc: 'Heated twilight pool steps away from private coastal cabanas.' },
            { icon: Wifi, title: 'Fiber Mesh Workspaces', desc: 'Symmetric 500 Mbps Wi-Fi across every villa, suite, and lounge.' },
            { icon: Coffee, title: 'Artisanal Coastal Dining', desc: 'Farm-to-table morning spreads and sunset chef tasting menus.' },
            { icon: Car, title: 'Chauffeur & Concierge', desc: 'Seamless airport pickups, private tours, and 24/7 digital desk.' },
          ].map((item) => (
            <div
              key={item.title}
              className="minimal-tile rounded-2xl p-5 bg-white/70 space-y-3"
            >
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-md"
                style={{ background: 'var(--brand-primary)' }}
              >
                <item.icon className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-slate-900">{item.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Verified Guest Reviews (Feature Gated) */}
      <FeatureGate flag="enableGuestReviews">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div>
            <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">
              Verified Stays
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-3">
              Guest Reflections
            </h2>
          </div>
          <div className="grid md:grid-cols-3 gap-5 sm:gap-6">
            {approvedReviews.map((rev) => (
              <div
                key={rev.id}
                className="glass-panel card-lift rounded-3xl p-6 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-1 text-amber-500">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="w-4 h-4 fill-amber-500" />
                    ))}
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">“{rev.comment}”</p>
                </div>
                <div className="pt-3 border-t border-slate-200/70">
                  <p className="text-sm font-bold text-slate-900">{rev.guestName}</p>
                  <p className="text-xs text-slate-500">{rev.roomName} • {rev.date}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </FeatureGate>

      {/* Location CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="glass-dark rounded-3xl p-6 sm:p-12 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <MapPin className="w-4 h-4 shrink-0" />
              {settings.contact.address}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold">Book Direct for Priority Upgrades</h2>
            <p className="text-xs sm:text-sm text-slate-300">
              Check-in {settings.operations.checkInTime} • Check-out {settings.operations.checkOutTime} • Free cancellation up to{' '}
              {settings.operations.cancellationHours}h prior.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={settings.contact.mapUrl}
              target="_blank"
              rel="noreferrer"
              className="px-5 py-3 rounded-full text-xs font-semibold bg-white/15 hover:bg-white/25 border border-white/20 transition"
            >
              Open Google Maps
            </a>
            <Link
              to="/rooms"
              className="px-6 py-3 rounded-full text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 transition"
            >
              Browse Available Suites
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
