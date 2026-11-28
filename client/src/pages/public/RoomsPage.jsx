import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { SlidersHorizontal, Star, Users, Maximize2, Coffee, Check } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatMoney, getNightsCount } from '../../utils/billing';
import AnimatedImage from '../../components/AnimatedImage';

export default function RoomsPage() {
  const { rooms, settings, featureFlags, isRoomCategoryAvailable, refreshPublicData } = useApp();
  const [params] = useSearchParams();

  const [checkIn, setCheckIn] = useState(params.get('checkIn') || '');
  const [checkOut, setCheckOut] = useState(params.get('checkOut') || '');
  const [adults, setAdults] = useState(Number(params.get('adults') || 2));
  const [maxPrice, setMaxPrice] = useState(25000);
  const [sortBy, setSortBy] = useState('recommended');
  const [breakfastOnly, setBreakfastOnly] = useState(false);

  useEffect(() => {
    if (checkIn && checkOut) {
      refreshPublicData(checkIn, checkOut).catch(() => {});
    }
  }, [checkIn, checkOut, refreshPublicData]);

  const nights = getNightsCount(checkIn, checkOut);

  const filteredRooms = useMemo(() => {
    const list = rooms
      .filter((r) => r.isActive)
      .filter((r) => r.maxAdults >= adults)
      .filter((r) => r.basePrice <= maxPrice)
      .filter((r) => !breakfastOnly || r.mealPlans?.some((m) => m.code !== 'EP'));

    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.basePrice - b.basePrice);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.basePrice - a.basePrice);
    if (sortBy === 'rating') return [...list].sort((a, b) => b.rating - a.rating);
    return list;
  }, [rooms, adults, maxPrice, sortBy, breakfastOnly]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2">
        <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">
          Live Room Inventory
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900">
          Suites, Villas &amp; Sanctuaries
        </h1>
        <p className="text-sm text-slate-600">
          Real-time availability check powered by atomic date-locking.
        </p>
      </div>

      {/* Filters Panel */}
      <div className="glass-panel rounded-3xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5 sm:gap-4 items-end">
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Check-In</label>
          <input
            type="date"
            value={checkIn}
            onChange={(e) => setCheckIn(e.target.value)}
            className="w-full px-3 py-2.5 rounded-2xl bg-white/90 border border-slate-200 text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Check-Out</label>
          <input
            type="date"
            value={checkOut}
            min={checkIn}
            onChange={(e) => setCheckOut(e.target.value)}
            className="w-full px-3 py-2.5 rounded-2xl bg-white/90 border border-slate-200 text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Adults</label>
          <select
            value={adults}
            onChange={(e) => setAdults(Number(e.target.value))}
            className="w-full px-3 py-2.5 rounded-2xl bg-white/90 border border-slate-200 text-sm"
          >
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>{n} Adults</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            Max Nightly Rate ({formatMoney(maxPrice, settings)})
          </label>
          <input
            type="range"
            min={4000}
            max={25000}
            step={500}
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            className="w-full accent-blue-900"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Sort By</label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full px-3 py-2.5 rounded-2xl bg-white/90 border border-slate-200 text-sm"
          >
            <option value="recommended">Recommended</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>
        {featureFlags.enableBreakfastAndMeals ? (
          <button
            type="button"
            onClick={() => setBreakfastOnly((v) => !v)}
            className={`px-3.5 py-2.5 rounded-2xl text-xs font-semibold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
              breakfastOnly
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white/80 text-slate-700 border-slate-200'
            }`}
          >
            <Coffee className="w-3.5 h-3.5" />
            Meal Plans Available
          </button>
        ) : (
          <div className="flex items-center gap-1.5 text-xs text-slate-500 pb-2">
            <SlidersHorizontal className="w-3.5 h-3.5" /> {filteredRooms.length} Suites Found
          </div>
        )}
      </div>

      {/* Room Cards */}
      <div className="space-y-6">
        {filteredRooms.length === 0 ? (
          <div className="glass-panel rounded-3xl p-12 text-center space-y-3">
            <p className="font-display text-2xl font-bold text-slate-900">No rooms match your filter</p>
            <p className="text-sm text-slate-600">Try increasing your max nightly rate or adjusting guest count.</p>
          </div>
        ) : (
          filteredRooms.map((room, idx) => {
            const avail = isRoomCategoryAvailable(room.id, checkIn, checkOut);
            return (
              <motion.div
                key={room.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="glass-panel card-lift rounded-3xl overflow-hidden grid lg:grid-cols-12"
              >
                <div className="lg:col-span-5 relative min-h-[240px]">
                  <AnimatedImage
                    src={room.images?.[0]}
                    alt={room.name}
                    hoverZoom
                    wrapperClassName="w-full h-full min-h-[240px]"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-4 left-4 z-20 px-3 py-1 rounded-full text-xs font-semibold bg-white/95 text-slate-900 shadow-sm">
                    {room.categoryBadge}
                  </span>
                </div>

                <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-5">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-display text-2xl font-bold text-slate-900">{room.name}</h2>
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          {room.rating} ({room.reviewCount})
                        </span>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            avail.available ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {avail.available ? `${avail.freeCount} rooms free` : 'Sold out for dates'}
                        </span>
                      </div>
                    </div>

                    <p className="text-sm text-slate-600">{room.description}</p>

                    <div className="flex flex-wrap gap-4 text-xs font-medium text-slate-700 pt-1">
                      <span className="inline-flex items-center gap-1.5">
                        <Maximize2 className="w-3.5 h-3.5 text-slate-400" /> {room.sizeSqFt} sq ft
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-slate-400" /> Max {room.maxAdults} Adults, {room.maxChildren} Children
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2">
                      {room.amenities.slice(0, 5).map((am) => (
                        <span
                          key={am}
                          className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full bg-white/80 border border-slate-200/80 text-slate-700"
                        >
                          <Check className="w-3 h-3 text-emerald-600" /> {am}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-200/70">
                    <div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-mono-num text-2xl font-bold text-slate-900">
                          {formatMoney(room.basePrice, settings)}
                        </span>
                        <span className="text-xs text-slate-500">/ night + taxes</span>
                      </div>
                      {checkIn && checkOut && (
                        <p className="text-xs text-slate-500">
                          Est. {nights} {nights === 1 ? 'night' : 'nights'}:{' '}
                          <span className="font-semibold text-slate-800">
                            {formatMoney(room.basePrice * nights, settings)}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 w-full sm:w-auto">
                      <Link
                        to={`/rooms/${room.slug}?checkIn=${checkIn}&checkOut=${checkOut}&adults=${adults}`}
                        className="flex-1 sm:flex-none text-center px-5 py-2.5 rounded-full text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-50 text-slate-800"
                      >
                        Details
                      </Link>
                      <Link
                        to={`/checkout?room=${room.id}&checkIn=${checkIn}&checkOut=${checkOut}&adults=${adults}`}
                        className={`flex-1 sm:flex-none text-center px-6 py-2.5 rounded-full text-xs font-semibold ${
                          avail.available
                            ? 'brand-btn'
                            : 'bg-slate-200 text-slate-500 pointer-events-none'
                        }`}
                      >
                        {avail.available ? 'Book Suite' : 'Unavailable'}
                      </Link>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}
