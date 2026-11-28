import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Maximize2,
  Users,
  BedDouble,
  Eye,
  Star,
  Calendar,
  Coffee,
  ShieldCheck,
} from 'lucide-react';
import { FeatureGate, useApp } from '../../context/AppContext';
import { calculateStayPricing, describeCancellationPolicy, formatMoney } from '../../utils/billing';
import AnimatedImage from '../../components/AnimatedImage';
import apiClient from '../../api/client';

const plusDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().split('T')[0];
};

export default function RoomDetailPage() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { rooms, settings, featureFlags, isRoomCategoryAvailable } = useApp();

  const room = rooms.find((r) => r.slug === slug) || rooms[0];

  const [activeImage, setActiveImage] = useState(0);
  const [checkIn, setCheckIn] = useState(params.get('checkIn') || plusDays(2));
  const [checkOut, setCheckOut] = useState(params.get('checkOut') || plusDays(4));
  const [adults, setAdults] = useState(Number(params.get('adults') || 2));
  const [mealPlanCode, setMealPlanCode] = useState(room?.mealPlans?.[0]?.code || 'EP');
  const [liveAvail, setLiveAvail] = useState(null);

  useEffect(() => {
    if (!room?.id || !checkIn || !checkOut) return;
    let active = true;
    apiClient
      .get('/public/availability', { params: { roomCategoryId: room.id, checkIn, checkOut } })
      .then(({ data }) => {
        if (active) setLiveAvail(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [room?.id, checkIn, checkOut]);

  if (!room) return null;

  const avail = liveAvail || isRoomCategoryAvailable(room.id, checkIn, checkOut);
  const pricing = calculateStayPricing({
    room,
    checkIn,
    checkOut,
    mealPlanCode,
    settings,
    featureFlags,
  });

  const handleProceed = () => {
    navigate(
      `/checkout?room=${room.id}&checkIn=${checkIn}&checkOut=${checkOut}&adults=${adults}&meal=${mealPlanCode}`
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 lg:pb-12 space-y-8">
      <Link to="/rooms" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-950">
        <ArrowLeft className="w-4 h-4" /> Back to All Suites
      </Link>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left Gallery & Specs */}
        <div className="lg:col-span-7 space-y-6">
          <div className="glass-panel rounded-3xl overflow-hidden">
            <div className="relative h-60 sm:h-80 lg:h-[420px]">
              <AnimatedImage
                key={room.images?.[activeImage] || room.images?.[0]}
                src={room.images?.[activeImage] || room.images?.[0]}
                alt={room.name}
                wrapperClassName="w-full h-full"
                className="w-full h-full object-cover"
              />
              <span className="absolute top-4 left-4 z-20 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/85 backdrop-blur-md text-slate-900">
                {room.categoryBadge}
              </span>
            </div>
            {room.images?.length > 1 && (
              <div className="p-3 flex gap-3 overflow-x-auto no-scrollbar bg-white/60">
                {room.images.map((img, i) => (
                  <button
                    key={img + i}
                    type="button"
                    onClick={() => setActiveImage(i)}
                    className={`w-24 h-16 rounded-2xl overflow-hidden border-2 transition cursor-pointer shrink-0 ${
                      activeImage === i ? 'border-blue-800 scale-[1.02]' : 'border-transparent opacity-70'
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900">{room.name}</h1>
                <p className="text-sm text-slate-500 mt-1">{room.viewType}</p>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-50 text-amber-800 text-xs font-semibold">
                <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                {room.rating} ({room.reviewCount} verified reviews)
              </div>
            </div>

            <p className="text-slate-700 leading-relaxed text-sm sm:text-base">{room.description}</p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { icon: Maximize2, label: 'Suite Size', val: `${room.sizeSqFt} sq ft` },
                { icon: BedDouble, label: 'Bedding', val: room.bedType },
                { icon: Users, label: 'Capacity', val: `${room.maxAdults} Adults` },
                { icon: Eye, label: 'Aspect', val: room.viewType },
              ].map((spec) => (
                <div key={spec.label} className="p-3.5 rounded-2xl bg-white/75 border border-slate-200/70 space-y-1">
                  <spec.icon className="w-4 h-4 text-slate-400" />
                  <p className="text-[11px] text-slate-500">{spec.label}</p>
                  <p className="text-xs font-bold text-slate-900">{spec.val}</p>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <h3 className="font-semibold text-slate-900 text-sm">Suite Amenities Included</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {room.amenities.map((am) => (
                  <div key={am} className="flex items-center gap-2 text-xs text-slate-700">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                    {am}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Sticky Booking Calculator */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="flex items-baseline justify-between border-b border-slate-200/80 pb-4">
              <div>
                <span className="font-mono-num text-3xl font-bold text-slate-900">
                  {formatMoney(pricing.nightlyRate, settings)}
                </span>
                <span className="text-xs text-slate-500"> / night</span>
                {pricing.weekendSurgeApplied && (
                  <span className="block text-[11px] font-semibold text-amber-700 mt-0.5">
                    Includes +{room.weekendSurgePercent}% dynamic weekend rate
                  </span>
                )}
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  avail.available ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                }`}
              >
                {avail.available ? `${avail.freeCount} Left` : 'Sold Out'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="flex items-center gap-1 text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  <Calendar className="w-3 h-3" /> Check-in
                </label>
                <input
                  type="date"
                  value={checkIn}
                  min={plusDays(0)}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-2xl bg-white/90 border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="flex items-center gap-1 text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  <Calendar className="w-3 h-3" /> Check-out
                </label>
                <input
                  type="date"
                  value={checkOut}
                  min={checkIn}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-2xl bg-white/90 border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">Guests</label>
              <select
                value={adults}
                onChange={(e) => setAdults(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white/90 border border-slate-200 text-sm"
              >
                {Array.from({ length: room.maxAdults }).map((_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {i + 1} {i === 0 ? 'Adult' : 'Adults'}
                  </option>
                ))}
              </select>
            </div>

            <FeatureGate flag="enableBreakfastAndMeals">
              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-500">
                  <Coffee className="w-3.5 h-3.5" /> Select Meal Plan
                </label>
                <div className="space-y-2">
                  {room.mealPlans?.map((mp) => (
                    <button
                      key={mp.code}
                      type="button"
                      onClick={() => setMealPlanCode(mp.code)}
                      className={`w-full p-3 rounded-2xl border text-left text-xs flex items-center justify-between transition cursor-pointer ${
                        mealPlanCode === mp.code
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white/80 text-slate-800 border-slate-200 hover:bg-white'
                      }`}
                    >
                      <span className="font-semibold">{mp.name}</span>
                      <span className="font-mono-num">
                        {mp.pricePerNight === 0 ? 'Included' : `+${formatMoney(mp.pricePerNight, settings)}/night`}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </FeatureGate>

            {/* Transparent Price Breakdown */}
            <div className="rounded-2xl bg-white/75 border border-slate-200/80 p-4 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>
                  Room ({pricing.nights} {pricing.nights === 1 ? 'night' : 'nights'})
                </span>
                <span className="font-mono-num font-semibold text-slate-900">
                  {formatMoney(pricing.roomSubtotal, settings)}
                </span>
              </div>
              {pricing.mealTotal > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Meal Plan ({mealPlanCode})</span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {formatMoney(pricing.mealTotal, settings)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>
                  {settings.invoiceConfig.taxLabel} ({pricing.taxPercent}%)
                </span>
                <span className="font-mono-num font-semibold text-slate-900">
                  {formatMoney(pricing.taxAmount, settings)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                <span>Total Payable</span>
                <span className="font-mono-num">{formatMoney(pricing.grandTotal, settings)}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={!avail.available}
              onClick={handleProceed}
              className="w-full py-3.5 rounded-full text-sm font-semibold brand-btn disabled:opacity-50 cursor-pointer"
            >
              {avail.available ? 'Proceed to Checkout' : 'No Rooms Available'}
            </button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 text-center">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Instant confirmation &bull; {describeCancellationPolicy(settings, featureFlags)}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Booking Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 glass-panel border-t border-white/80 px-4 py-3 flex items-center justify-between gap-4">
        <div>
          <p className="font-mono-num text-lg font-bold text-slate-900">{formatMoney(pricing.grandTotal, settings)}</p>
          <p className="text-[11px] text-slate-500">{pricing.nights} nights incl. taxes</p>
        </div>
        <button
          type="button"
          disabled={!avail.available}
          onClick={handleProceed}
          className="px-6 py-3 rounded-full text-xs font-semibold brand-btn disabled:opacity-50"
        >
          Reserve Suite
        </button>
      </div>
    </div>
  );
}
