import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, BedDouble, Tag, Sparkles, Edit3, Loader2 } from 'lucide-react';
import { FeatureGate, useApp } from '../../context/AppContext';
import { formatMoney } from '../../utils/billing';
import AnimatedImage from '../../components/AnimatedImage';
import PendingOverlay from '../../components/PendingOverlay';

export default function AdminRoomsPricingPage() {
  const {
    rooms,
    coupons,
    settings,
    featureFlags,
    addRoom,
    updateRoom,
    updatePhysicalRoomStatus,
    addCoupon,
    toggleCoupon,
    isActionPending,
  } = useApp();

  const [showAddRoom, setShowAddRoom] = useState(false);
  const [newRoom, setNewRoom] = useState({
    name: '',
    categoryBadge: 'New Suite',
    shortDesc: '',
    basePrice: 8500,
    weekendSurgePercent: 15,
    sizeSqFt: 520,
    maxAdults: 2,
    maxChildren: 1,
    bedType: 'King Bed',
    viewType: 'Garden View',
  });

  const [newCoupon, setNewCoupon] = useState({
    code: '',
    type: 'PERCENT',
    value: 10,
    minNights: 1,
    maxDiscount: 3000,
  });

  const handleAddRoom = async (e) => {
    e.preventDefault();
    await addRoom({
      ...newRoom,
      basePrice: Number(newRoom.basePrice),
      weekendSurgePercent: Number(newRoom.weekendSurgePercent),
      description: newRoom.shortDesc,
      amenities: ['High-Speed Wi-Fi', 'Smart TV', 'Rain Shower', 'Espresso Bar'],
      images: ['/images/royal-suite.jpg'],
      physicalRooms: [{ id: `pr-${Date.now()}`, number: String(Math.floor(400 + Math.random() * 99)), floor: '4th Floor', status: 'READY' }],
      mealPlans: [
        { code: 'EP', name: 'Room Only (EP)', pricePerNight: 0 },
        { code: 'CP', name: 'Breakfast Included (CP)', pricePerNight: 950 },
      ],
    });
    setShowAddRoom(false);
    setNewRoom({ ...newRoom, name: '', shortDesc: '' });
  };

  const handleAddCoupon = async (e) => {
    e.preventDefault();
    if (!newCoupon.code.trim()) return;
    await addCoupon({
      ...newCoupon,
      code: newCoupon.code.trim().toUpperCase(),
      value: Number(newCoupon.value),
      minNights: Number(newCoupon.minNights),
      maxDiscount: Number(newCoupon.maxDiscount),
    });
    setNewCoupon({ code: '', type: 'PERCENT', value: 10, minNights: 1, maxDiscount: 3000 });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">Inventory &amp; Rates</span>
          <h1 className="font-display text-3xl font-bold text-slate-900 mt-2">Suites, Rooms &amp; Pricing</h1>
        </div>
        <button
          type="button"
          onClick={() => setShowAddRoom(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold brand-btn cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Suite Category
        </button>
      </div>

      {/* Room Categories */}
      <div className="grid gap-5">
        {rooms.map((room) => {
          const roomBusy = isActionPending(`room:${room.id}`);
          return (
            <div key={room.id} className="relative overflow-hidden glass-panel rounded-3xl p-6 space-y-5">
              <PendingOverlay active={roomBusy} label="Updating suite status..." />
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <AnimatedImage
                    src={room.images?.[0]}
                    alt={room.name}
                    wrapperClassName="w-24 h-16 rounded-2xl shrink-0"
                    className="w-full h-full object-cover"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-xl font-bold text-slate-900">{room.name}</h2>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                          room.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {room.isActive ? 'ACTIVE' : 'HIDDEN'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {room.sizeSqFt} sq ft • {room.bedType} • Max {room.maxAdults} Adults • {room.images?.length || 0} photos
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-end gap-2.5 sm:gap-3">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-400 uppercase">Base Rate</label>
                    <input
                      type="number"
                      disabled={roomBusy}
                      value={room.basePrice}
                      onChange={(e) => updateRoom(room.id, { basePrice: Number(e.target.value) })}
                      className="w-28 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono-num font-bold"
                    />
                  </div>
                  {featureFlags.enableDynamicPricing && (
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-400 uppercase">Weekend +%</label>
                      <input
                        type="number"
                        disabled={roomBusy}
                        value={room.weekendSurgePercent}
                        onChange={(e) => updateRoom(room.id, { weekendSurgePercent: Number(e.target.value) })}
                        className="w-20 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono-num font-bold"
                      />
                    </div>
                  )}
                  <Link
                    to={`/admin/rooms/${room.id}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit Details
                  </Link>
                  <button
                    type="button"
                    disabled={roomBusy}
                    onClick={() => updateRoom(room.id, { isActive: !room.isActive })}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {roomBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                    {roomBusy ? 'Updating...' : room.isActive ? 'Hide Suite' : 'Activate'}
                  </button>
                </div>
              </div>

              <FeatureGate flag="enableMultiRoomAssignment">
                <div className="pt-4 border-t border-slate-200/70 space-y-2">
                  <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <BedDouble className="w-4 h-4 text-slate-400" /> Physical Room Units
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    {room.physicalRooms.map((pr) => {
                      const unitBusy = isActionPending(`unit:${pr.id}`);
                      return (
                        <div
                          key={pr.id}
                          className="px-3 py-2 rounded-2xl bg-white/80 border border-slate-200 flex items-center gap-2 text-xs"
                        >
                          <span className="font-mono-num font-bold text-slate-900">#{pr.number}</span>
                          {unitBusy ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700">
                              <Loader2 className="w-3 h-3 animate-spin" /> Updating...
                            </span>
                          ) : (
                            <select
                              disabled={roomBusy || unitBusy}
                              value={pr.status}
                              onChange={(e) => updatePhysicalRoomStatus(room.id, pr.id, e.target.value)}
                              className="text-[11px] font-semibold bg-transparent focus:outline-none cursor-pointer"
                            >
                              <option value="READY">READY</option>
                              <option value="OCCUPIED">OCCUPIED</option>
                              <option value="CLEANING">CLEANING</option>
                              <option value="MAINTENANCE">MAINTENANCE</option>
                            </select>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </FeatureGate>
            </div>
          );
        })}
      </div>

      {/* Coupons & Promo Builder (Feature Gated) */}
      <FeatureGate flag="enableCouponsAndPromos">
        <div className="glass-panel rounded-3xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Tag className="w-5 h-5 text-amber-600" />
            <h2 className="font-display text-xl font-bold text-slate-900">Coupons &amp; Promo Codes</h2>
          </div>

          <form onSubmit={handleAddCoupon} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              required
              value={newCoupon.code}
              onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })}
              placeholder="Code (e.g. WINTER20)"
              className="px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-mono-num uppercase"
            />
            <select
              value={newCoupon.type}
              onChange={(e) => setNewCoupon({ ...newCoupon, type: e.target.value })}
              className="px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-semibold"
            >
              <option value="PERCENT">Percentage (%)</option>
              <option value="FLAT">Flat Discount</option>
            </select>
            <input
              type="number"
              value={newCoupon.value}
              onChange={(e) => setNewCoupon({ ...newCoupon, value: e.target.value })}
              placeholder="Value"
              className="px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-mono-num"
            />
            <input
              type="number"
              value={newCoupon.minNights}
              onChange={(e) => setNewCoupon({ ...newCoupon, minNights: e.target.value })}
              placeholder="Min Nights"
              className="px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-mono-num"
            />
            <button
              type="submit"
              disabled={isActionPending('coupon:create')}
              className="px-4 py-2.5 rounded-2xl text-xs font-semibold brand-btn inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-65"
            >
              {isActionPending('coupon:create') && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isActionPending('coupon:create') ? 'Creating...' : 'Create Promo'}
            </button>
          </form>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {coupons.map((c) => {
              const cBusy = isActionPending(`coupon:${c.id}`);
              return (
                <div key={c.id} className="relative overflow-hidden p-4 rounded-2xl bg-white/80 border border-slate-200 flex items-center justify-between">
                  <PendingOverlay active={cBusy} label="Updating..." />
                  <div>
                    <p className="font-mono-num text-sm font-bold text-slate-900">{c.code}</p>
                    <p className="text-[11px] text-slate-500">
                      {c.type === 'PERCENT' ? `${c.value}% off` : `${formatMoney(c.value, settings)} flat off`} • Min {c.minNights}n
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={cBusy}
                    onClick={() => toggleCoupon(c.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 ${
                      c.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {cBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                    {cBusy ? 'Updating...' : c.isActive ? 'Active' : 'Paused'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </FeatureGate>

      {showAddRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4">
          <form onSubmit={handleAddRoom} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-xl font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-600" /> Add New Suite Category
            </h3>
            <input
              required
              value={newRoom.name}
              onChange={(e) => setNewRoom({ ...newRoom, name: e.target.value })}
              placeholder="Suite Name (e.g. Presidential Penthouse)"
              className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-xs"
            />
            <input
              required
              value={newRoom.shortDesc}
              onChange={(e) => setNewRoom({ ...newRoom, shortDesc: e.target.value })}
              placeholder="Short marketing description"
              className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-xs"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Base Nightly Rate</label>
                <input
                  type="number"
                  value={newRoom.basePrice}
                  onChange={(e) => setNewRoom({ ...newRoom, basePrice: e.target.value })}
                  className="w-full px-3 py-2 rounded-2xl border border-slate-200 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Size (sq ft)</label>
                <input
                  type="number"
                  value={newRoom.sizeSqFt}
                  onChange={(e) => setNewRoom({ ...newRoom, sizeSqFt: e.target.value })}
                  className="w-full px-3 py-2 rounded-2xl border border-slate-200 text-xs font-mono-num"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddRoom(false)} className="px-4 py-2 rounded-full text-xs font-semibold bg-slate-100 cursor-pointer">
                Cancel
              </button>
              <button
                type="submit"
                disabled={isActionPending('room:create')}
                className="px-5 py-2 rounded-full text-xs font-semibold brand-btn inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-65"
              >
                {isActionPending('room:create') && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {isActionPending('room:create') ? 'Saving...' : 'Save Suite'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
