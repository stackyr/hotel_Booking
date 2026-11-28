import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Sparkles,
  Tag,
  User,
  FileText,
  ArrowRight,
  Lock,
} from 'lucide-react';
import { FeatureGate, useApp } from '../../context/AppContext';
import { calculateStayPricing, describeCancellationPolicy, formatMoney } from '../../utils/billing';
import InvoiceModal from '../../components/InvoiceModal';

const plusDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().split('T')[0];
};

export default function CheckoutPage() {
  const [params] = useSearchParams();
  const {
    rooms,
    addons,
    settings,
    featureFlags,
    devProviders,
    currentUser,
    createBooking,
    validatePromoCode,
    notify,
  } = useApp();

  const room = rooms.find((r) => r.id === params.get('room')) || rooms[0];
  const [checkIn, setCheckIn] = useState(params.get('checkIn') || plusDays(2));
  const [checkOut, setCheckOut] = useState(params.get('checkOut') || plusDays(4));
  const [adults, setAdults] = useState(Number(params.get('adults') || 2));
  const [children, setChildren] = useState(0);
  const [mealPlanCode, setMealPlanCode] = useState(params.get('meal') || room?.mealPlans?.[0]?.code || 'EP');
  const [selectedAddonIds, setSelectedAddonIds] = useState([]);
  const [promoInput, setPromoInput] = useState(params.get('promo') || '');
  const [appliedCoupon, setAppliedCoupon] = useState(null);

  const [guest, setGuest] = useState({
    name: currentUser?.name || '',
    email: currentUser?.email || '',
    phone: currentUser?.phone || '',
    specialRequest: '',
  });

  const [paymentMode, setPaymentMode] = useState(
    devProviders.payment.isEnabled && devProviders.payment.provider !== 'pay_at_hotel'
      ? 'ONLINE_ADVANCE'
      : 'PAY_AT_HOTEL'
  );
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [showInvoice, setShowInvoice] = useState(false);

  const checkoutAddons = useMemo(() => addons.filter((a) => a.showAtCheckout), [addons]);

  const pricing = calculateStayPricing({
    room,
    checkIn,
    checkOut,
    mealPlanCode,
    selectedAddonIds,
    addonsCatalog: addons,
    coupon: appliedCoupon,
    settings,
    featureFlags,
  });

  const toggleAddon = (id) => {
    setSelectedAddonIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const applyPromo = async () => {
    const res = await validatePromoCode(promoInput.trim().toUpperCase(), pricing.nights);
    if (!res.ok) {
      notify(res.error, 'error');
      return;
    }
    setAppliedCoupon(res.coupon);
    notify(`Coupon ${res.coupon.code} applied!`);
  };

  const advancePercent = devProviders.payment.partialAdvancePercent || 25;
  const advanceAmount = Math.round((pricing.grandTotal * advancePercent) / 100);

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!guest.name.trim() || !guest.email.trim() || !guest.phone.trim()) {
      notify('Please complete guest name, email, and phone.', 'error');
      return;
    }

    const res = await createBooking({
      roomCategoryId: room.id,
      checkIn,
      checkOut,
      adults,
      children,
      mealPlanCode,
      selectedAddonIds,
      couponCode: appliedCoupon?.code || null,
      paymentMode,
      guestName: guest.name,
      guestEmail: guest.email,
      guestPhone: guest.phone,
      specialRequest: guest.specialRequest,
    });

    if (!res.ok) {
      notify(res.error, 'error');
      return;
    }
    setConfirmedBooking(res.booking);
  };

  if (confirmedBooking) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-panel rounded-3xl p-8 sm:p-10 text-center space-y-6"
        >
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="space-y-2">
            <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">
              Reservation Confirmed
            </span>
            <h1 className="font-display text-3xl font-bold text-slate-900">
              We await your arrival, {confirmedBooking.guestName}
            </h1>
            <p className="text-sm text-slate-600">
              Booking Ref <span className="font-mono-num font-bold text-slate-900">{confirmedBooking.id}</span> • Assigned Room:{' '}
              <span className="font-semibold text-slate-900">#{confirmedBooking.assignedRoomNumber}</span>
            </p>
          </div>

          <div className="rounded-2xl bg-white/80 border border-slate-200/80 p-5 text-left text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500">Suite</span>
              <span className="font-semibold text-slate-900">{confirmedBooking.roomName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Dates</span>
              <span className="font-semibold text-slate-900">
                {confirmedBooking.checkIn} → {confirmedBooking.checkOut} ({confirmedBooking.nights} nights)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Total Amount</span>
              <span className="font-mono-num font-bold text-slate-900">
                {formatMoney(confirmedBooking.totalAmount, settings)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Paid Now</span>
              <span className="font-mono-num font-semibold text-emerald-700">
                {formatMoney(confirmedBooking.paidAmount, settings)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowInvoice(true)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-semibold brand-btn cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              View / Print Tax Invoice
            </button>
            <Link
              to="/account/bookings"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-800 hover:bg-slate-50"
            >
              Go to My Stays
            </Link>
          </div>
        </motion.div>

        {showInvoice && <InvoiceModal booking={confirmedBooking} onClose={() => setShowInvoice(false)} />}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">
          Encrypted Direct Checkout
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 mt-2">
          Complete Your Reservation
        </h1>
      </div>

      <form onSubmit={handleConfirm} className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Dates & Meal Plan */}
          <div className="glass-panel rounded-3xl p-6 space-y-5">
            <h2 className="font-display text-xl font-bold text-slate-900">1. Stay Preferences</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Check-In</label>
                <input
                  type="date"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-2xl bg-white/90 border border-slate-200 text-xs font-medium"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Check-Out</label>
                <input
                  type="date"
                  value={checkOut}
                  min={checkIn}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-2xl bg-white/90 border border-slate-200 text-xs font-medium"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Adults</label>
                <input
                  type="number"
                  min={1}
                  max={room.maxAdults}
                  value={adults}
                  onChange={(e) => setAdults(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-2xl bg-white/90 border border-slate-200 text-xs font-medium"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Children</label>
                <input
                  type="number"
                  min={0}
                  max={room.maxChildren}
                  value={children}
                  onChange={(e) => setChildren(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-2xl bg-white/90 border border-slate-200 text-xs font-medium"
                />
              </div>
            </div>

            <FeatureGate flag="enableBreakfastAndMeals">
              <div className="space-y-2 pt-2">
                <label className="block text-xs font-semibold text-slate-700">Meal Plan</label>
                <div className="grid sm:grid-cols-3 gap-2.5">
                  {room.mealPlans?.map((mp) => (
                    <button
                      key={mp.code}
                      type="button"
                      onClick={() => setMealPlanCode(mp.code)}
                      className={`p-3 rounded-2xl border text-left text-xs transition cursor-pointer ${
                        mealPlanCode === mp.code
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white/80 border-slate-200 text-slate-800'
                      }`}
                    >
                      <p className="font-semibold">{mp.code}</p>
                      <p className="opacity-80 text-[11px] mt-0.5">{mp.name}</p>
                      <p className="font-mono-num font-bold mt-1">
                        {mp.pricePerNight === 0 ? 'Included' : `+${formatMoney(mp.pricePerNight, settings)}/n`}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </FeatureGate>
          </div>

          {/* Customizable Add-Ons (Feature Gated) */}
          <FeatureGate flag="enableAddonsAndServices">
            <div className="glass-panel rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-600" />
                  Enhance Your Stay (Optional Add-Ons)
                </h2>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {checkoutAddons.map((addon) => {
                  const active = selectedAddonIds.includes(addon.id);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() => toggleAddon(addon.id)}
                      className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                          : 'bg-white/80 border-slate-200 text-slate-800 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold">{addon.name}</p>
                        <span className="font-mono-num text-xs font-bold shrink-0">
                          +{formatMoney(addon.price, settings)}
                        </span>
                      </div>
                      <p className="text-[11px] opacity-75 mt-1">{addon.description}</p>
                      <span className="inline-block text-[10px] uppercase tracking-wider opacity-70 mt-2">
                        {addon.unit === 'per_night' ? 'Charged per night' : 'Flat per stay'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </FeatureGate>

          {/* Guest Information */}
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-slate-900 flex items-center gap-2">
              <User className="w-5 h-5 text-slate-500" />
              2. Primary Guest Details
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name (as per ID)</label>
                <input
                  required
                  value={guest.name}
                  onChange={(e) => setGuest({ ...guest, name: e.target.value })}
                  placeholder="Ananya Chatterjee"
                  className="w-full px-4 py-3 rounded-2xl bg-white/90 border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email (for PDF Invoice)</label>
                <input
                  type="email"
                  required
                  value={guest.email}
                  onChange={(e) => setGuest({ ...guest, email: e.target.value })}
                  placeholder="guest@example.com"
                  className="w-full px-4 py-3 rounded-2xl bg-white/90 border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
                <input
                  required
                  value={guest.phone}
                  onChange={(e) => setGuest({ ...guest, phone: e.target.value })}
                  placeholder="+91 98745 12034"
                  className="w-full px-4 py-3 rounded-2xl bg-white/90 border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Special Requests</label>
                <input
                  value={guest.specialRequest}
                  onChange={(e) => setGuest({ ...guest, specialRequest: e.target.value })}
                  placeholder="High floor, early arrival..."
                  className="w-full px-4 py-3 rounded-2xl bg-white/90 border border-slate-200 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Payment Options */}
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-slate-900 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-slate-500" />
              3. Payment Selection
            </h2>
            <div className="grid sm:grid-cols-3 gap-3">
              {devProviders.payment.isEnabled && devProviders.payment.provider !== 'pay_at_hotel' && (
                <>
                  <button
                    type="button"
                    onClick={() => setPaymentMode('ONLINE_ADVANCE')}
                    className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                      paymentMode === 'ONLINE_ADVANCE'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white/80 border-slate-200 text-slate-800'
                    }`}
                  >
                    <p className="text-xs font-bold">Pay {advancePercent}% Advance</p>
                    <p className="font-mono-num text-sm font-bold mt-1">{formatMoney(advanceAmount, settings)}</p>
                    <p className="text-[11px] opacity-75 mt-1">Via {devProviders.payment.provider}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMode('ONLINE_FULL')}
                    className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                      paymentMode === 'ONLINE_FULL'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white/80 border-slate-200 text-slate-800'
                    }`}
                  >
                    <p className="text-xs font-bold">Pay Full Online</p>
                    <p className="font-mono-num text-sm font-bold mt-1">{formatMoney(pricing.grandTotal, settings)}</p>
                    <p className="text-[11px] opacity-75 mt-1">Instant zero-balance folio</p>
                  </button>
                </>
              )}
              {devProviders.payment.payAtHotelEnabled && (
                <button
                  type="button"
                  onClick={() => setPaymentMode('PAY_AT_HOTEL')}
                  className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                    paymentMode === 'PAY_AT_HOTEL'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white/80 border-slate-200 text-slate-800'
                  }`}
                >
                  <p className="text-xs font-bold">Pay at Hotel Desk</p>
                  <p className="font-mono-num text-sm font-bold mt-1">{formatMoney(0, settings)} Now</p>
                  <p className="text-[11px] opacity-75 mt-1">Settle on check-in</p>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Sticky Bill Summary */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-4 border-b border-slate-200/80 pb-4">
              <img src={room.images?.[0]} alt={room.name} className="w-20 h-16 rounded-2xl object-cover shrink-0" />
              <div>
                <p className="text-xs text-slate-500">{room.categoryBadge}</p>
                <h3 className="font-display text-lg font-bold text-slate-900">{room.name}</h3>
                <p className="text-xs text-slate-600">
                  {checkIn} → {checkOut} ({pricing.nights} nights)
                </p>
              </div>
            </div>

            <FeatureGate flag="enableCouponsAndPromos">
              <div className="flex gap-2">
                <div className="relative flex-1 min-w-0">
                  <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Promo code (WELCOME15)"
                    className="w-full pl-9 pr-3 py-2.5 rounded-2xl bg-white/90 border border-slate-200 text-xs font-mono-num uppercase"
                  />
                </div>
                <button
                  type="button"
                  onClick={applyPromo}
                  className="px-4 py-2.5 rounded-2xl text-xs font-semibold bg-slate-900 text-white cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </FeatureGate>

            <div className="space-y-2.5 text-xs">
              {pricing.lineItems.map((li) => (
                <div key={li.id} className="flex justify-between gap-4">
                  <span className={li.type === 'DISCOUNT' ? 'text-emerald-700 font-medium' : 'text-slate-600'}>
                    {li.label}
                  </span>
                  <span
                    className={`font-mono-num font-semibold shrink-0 ${
                      li.type === 'DISCOUNT' ? 'text-emerald-700' : 'text-slate-900'
                    }`}
                  >
                    {formatMoney(li.total, settings)}
                  </span>
                </div>
              ))}
              <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
                <span>Grand Total</span>
                <span className="font-mono-num">{formatMoney(pricing.grandTotal, settings)}</span>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-full text-sm font-semibold brand-btn flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              Confirm &amp; Lock Room
              <ArrowRight className="w-4 h-4" />
            </button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 text-center">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>{describeCancellationPolicy(settings, featureFlags)} &bull; Atomic room lock</span>
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
