import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Upload,
  ImagePlus,
  Star,
  ArrowUp,
  ArrowDown,
  BedDouble,
  Coffee,
  Check,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { FeatureGate, useApp } from '../../context/AppContext';
import { formatMoney } from '../../utils/billing';
import AnimatedImage from '../../components/AnimatedImage';

const QUICK_AMENITIES = [
  'High-Speed Wi-Fi',
  'Private Balcony',
  'Soaking Tub',
  'Rain Shower',
  'Smart TV 55"',
  'Espresso Bar',
  'Mini Bar',
  'Workspace Desk',
  'Butler Service',
  '24h Room Service',
  'Plunge Pool',
  'Ocean View',
];

export default function AdminRoomDetailPage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { rooms, settings, updateRoom, isActionPending, notify } = useApp();

  const existing = rooms.find((r) => r.id === roomId);
  const [form, setForm] = useState(() => (existing ? structuredClone(existing) : null));
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newAmenity, setNewAmenity] = useState('');
  const [newUnit, setNewUnit] = useState({ number: '', floor: '1st Floor', status: 'READY' });
  const [newMeal, setNewMeal] = useState({ code: '', name: '', pricePerNight: 1000 });

  if (!existing || !form) {
    return (
      <div className="glass-panel rounded-3xl p-10 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-slate-900">Room Category Not Found</h1>
        <Link to="/admin/rooms" className="inline-block px-5 py-2.5 rounded-full text-xs font-semibold brand-btn">
          Back to Rooms
        </Link>
      </div>
    );
  }

  const handleSaveAll = async (e) => {
    e.preventDefault();
    const cleanSlug =
      form.slug?.trim() ||
      form.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    await updateRoom(existing.id, {
      ...form,
      slug: cleanSlug,
      basePrice: Number(form.basePrice),
      weekendSurgePercent: Number(form.weekendSurgePercent),
      sizeSqFt: Number(form.sizeSqFt),
      maxAdults: Number(form.maxAdults),
      maxChildren: Number(form.maxChildren),
    });
    navigate('/admin/rooms');
  };

  // Image Handlers
  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      if (!file.type.startsWith('image/')) {
        notify('Only image files are allowed', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setForm((prev) => ({ ...prev, images: [...(prev.images || []), reader.result] }));
          notify(`Uploaded "${file.name}" to suite gallery`);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleAddImageUrl = () => {
    if (!newImageUrl.trim()) return;
    setForm((prev) => ({ ...prev, images: [...(prev.images || []), newImageUrl.trim()] }));
    setNewImageUrl('');
    notify('Image URL added');
  };

  const moveImage = (index, dir) => {
    setForm((prev) => {
      const list = [...(prev.images || [])];
      const target = index + dir;
      if (target < 0 || target >= list.length) return prev;
      [list[index], list[target]] = [list[target], list[index]];
      return { ...prev, images: list };
    });
  };

  const removeImage = (index) => {
    setForm((prev) => {
      const list = prev.images.filter((_, i) => i !== index);
      return { ...prev, images: list };
    });
  };

  // Amenities Handlers
  const toggleAmenity = (label) => {
    setForm((prev) => {
      const has = prev.amenities.includes(label);
      return {
        ...prev,
        amenities: has ? prev.amenities.filter((a) => a !== label) : [...prev.amenities, label],
      };
    });
  };

  const addCustomAmenity = () => {
    const val = newAmenity.trim();
    if (!val || form.amenities.includes(val)) return;
    setForm((prev) => ({ ...prev, amenities: [...prev.amenities, val] }));
    setNewAmenity('');
  };

  // Physical Room Units
  const addPhysicalUnit = () => {
    if (!newUnit.number.trim()) return;
    setForm((prev) => ({
      ...prev,
      physicalRooms: [
        ...prev.physicalRooms,
        { id: `pr-${Date.now()}`, number: newUnit.number.trim(), floor: newUnit.floor, status: newUnit.status },
      ],
    }));
    setNewUnit({ number: '', floor: '1st Floor', status: 'READY' });
  };

  const removePhysicalUnit = (unitId) => {
    setForm((prev) => ({
      ...prev,
      physicalRooms: prev.physicalRooms.filter((pr) => pr.id !== unitId),
    }));
  };

  // Meal Plans
  const updateMealPrice = (code, price) => {
    setForm((prev) => ({
      ...prev,
      mealPlans: prev.mealPlans.map((m) => (m.code === code ? { ...m, pricePerNight: Number(price) } : m)),
    }));
  };

  const addMealPlan = () => {
    if (!newMeal.code.trim() || !newMeal.name.trim()) return;
    setForm((prev) => ({
      ...prev,
      mealPlans: [
        ...(prev.mealPlans || []),
        {
          code: newMeal.code.trim().toUpperCase(),
          name: newMeal.name.trim(),
          pricePerNight: Number(newMeal.pricePerNight || 0),
        },
      ],
    }));
    setNewMeal({ code: '', name: '', pricePerNight: 1000 });
  };

  const removeMealPlan = (code) => {
    setForm((prev) => ({
      ...prev,
      mealPlans: prev.mealPlans.filter((m) => m.code !== code),
    }));
  };

  return (
    <form onSubmit={handleSaveAll} className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/admin/rooms"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-950"
          >
            <ArrowLeft className="w-4 h-4" /> Back to All Suites
          </Link>
          <h1 className="font-display text-3xl font-bold text-slate-900">
            Edit Suite Details — {form.name}
          </h1>
          <p className="text-xs text-slate-500">
            Update gallery photos, pricing, capacity, amenities, meal plans, and physical room units.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to={`/rooms/${form.slug}`}
            className="px-4 py-2.5 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-800 hover:bg-slate-50"
          >
            View Live Page
          </Link>
          <button
            type="submit"
            disabled={isActionPending(`room:${existing.id}`)}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-semibold brand-btn cursor-pointer disabled:opacity-65"
          >
            {isActionPending(`room:${existing.id}`) ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {isActionPending(`room:${existing.id}`) ? 'Saving Changes...' : 'Save All Suite Details'}
          </button>
        </div>
      </div>

      {/* 1. Room Images Manager */}
      <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">1. Suite Photo Gallery</h2>
            <p className="text-xs text-slate-500">
              First image acts as the Cover Photo across Home &amp; Room listings. Upload files or paste CDN URLs.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Upload Photo(s)
            <input type="file" accept="image/*" multiple onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <ImagePlus className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="url"
              value={newImageUrl}
              onChange={(e) => setNewImageUrl(e.target.value)}
              placeholder="Paste image URL (https://... or /images/...)"
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={handleAddImageUrl}
            className="px-5 py-2.5 rounded-2xl text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 cursor-pointer"
          >
            Add URL
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {form.images?.map((img, idx) => (
            <div key={img + idx} className="minimal-tile rounded-2xl overflow-hidden bg-white/80 flex flex-col">
              <div className="relative h-44">
                <AnimatedImage
                  src={img}
                  alt={`${form.name} ${idx + 1}`}
                  wrapperClassName="w-full h-full"
                  className="w-full h-full object-cover"
                />
                {idx === 0 && (
                  <span className="absolute top-3 left-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-400 text-slate-950 shadow">
                    <Star className="w-3 h-3 fill-slate-950" /> Cover Photo
                  </span>
                )}
              </div>
              <div className="p-3 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveImage(idx, -1)}
                    className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
                    title="Move Left / Earlier"
                  >
                    <ArrowUp className="w-3.5 h-3.5 -rotate-90" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === form.images.length - 1}
                    onClick={() => moveImage(idx, 1)}
                    className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
                    title="Move Right / Later"
                  >
                    <ArrowDown className="w-3.5 h-3.5 -rotate-90" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => removeImage(idx)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Core Suite Details & Pricing */}
      <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-slate-900">2. Suite Information, Pricing &amp; Capacity</h2>
          <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Visible on Public Website
          </label>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Suite Title</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">URL Slug</label>
            <input
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Category Badge</label>
            <input
              value={form.categoryBadge}
              onChange={(e) => setForm({ ...form, categoryBadge: e.target.value })}
              placeholder="Most Popular / Private Pool"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Base Nightly Rate ({settings.operations.currencySymbol})
            </label>
            <input
              type="number"
              required
              min={100}
              value={form.basePrice}
              onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 font-mono-num font-bold"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Weekend Surge (+%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={form.weekendSurgePercent}
              onChange={(e) => setForm({ ...form, weekendSurgePercent: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Suite Area (sq ft)</label>
            <input
              type="number"
              value={form.sizeSqFt}
              onChange={(e) => setForm({ ...form, sizeSqFt: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Bed Configuration</label>
            <input
              value={form.bedType}
              onChange={(e) => setForm({ ...form, bedType: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">View / Aspect</label>
            <input
              value={form.viewType}
              onChange={(e) => setForm({ ...form, viewType: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Max Adults</label>
              <input
                type="number"
                min={1}
                max={10}
                value={form.maxAdults}
                onChange={(e) => setForm({ ...form, maxAdults: e.target.value })}
                className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Max Children</label>
              <input
                type="number"
                min={0}
                max={8}
                value={form.maxChildren}
                onChange={(e) => setForm({ ...form, maxChildren: e.target.value })}
                className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 font-mono-num"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">Short Card Summary</label>
          <input
            required
            value={form.shortDesc}
            onChange={(e) => setForm({ ...form, shortDesc: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">Full Suite Description</label>
          <textarea
            rows={4}
            required
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200"
          />
        </div>
      </div>

      {/* 3. Amenities Manager */}
      <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5 text-xs">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-600" />
          <h2 className="font-display text-xl font-bold text-slate-900">3. Suite Amenities</h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {Array.from(new Set([...QUICK_AMENITIES, ...(form.amenities || [])])).map((am) => {
            const active = form.amenities.includes(am);
            return (
              <button
                key={am}
                type="button"
                onClick={() => toggleAmenity(am)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full font-semibold border transition cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {active && <Check className="w-3 h-3 text-emerald-400" />}
                {am}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2 max-w-sm">
          <input
            value={newAmenity}
            onChange={(e) => setNewAmenity(e.target.value)}
            placeholder="Custom amenity (e.g. Fireplace)"
            className="flex-1 px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200"
          />
          <button
            type="button"
            onClick={addCustomAmenity}
            className="px-4 py-2.5 rounded-2xl bg-slate-900 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>
      </div>

      {/* 4. Meal Plans & Physical Room Units */}
      <div className="grid lg:grid-cols-2 gap-6 text-xs">
        <FeatureGate flag="enableBreakfastAndMeals">
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Coffee className="w-5 h-5 text-amber-600" />
              <h2 className="font-display text-xl font-bold text-slate-900">4. Meal Plans</h2>
            </div>

            <div className="space-y-2.5">
              {form.mealPlans?.map((mp) => (
                <div key={mp.code} className="p-3 rounded-2xl bg-white/85 border border-slate-200 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-num font-bold text-slate-900 mr-2">{mp.code}</span>
                    <span className="text-slate-700 font-medium">{mp.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      value={mp.pricePerNight}
                      onChange={(e) => updateMealPrice(mp.code, e.target.value)}
                      className="w-24 px-2.5 py-1.5 rounded-xl border border-slate-200 font-mono-num font-bold text-right"
                    />
                    <button
                      type="button"
                      onClick={() => removeMealPlan(mp.code)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-12 gap-2 pt-2 border-t border-slate-200/70">
              <input
                value={newMeal.code}
                onChange={(e) => setNewMeal({ ...newMeal, code: e.target.value })}
                placeholder="Code (AP)"
                className="col-span-3 px-2.5 py-2 rounded-xl bg-white border border-slate-200 font-mono-num uppercase"
              />
              <input
                value={newMeal.name}
                onChange={(e) => setNewMeal({ ...newMeal, name: e.target.value })}
                placeholder="Full Board (AP)"
                className="col-span-5 px-2.5 py-2 rounded-xl bg-white border border-slate-200"
              />
              <input
                type="number"
                value={newMeal.pricePerNight}
                onChange={(e) => setNewMeal({ ...newMeal, pricePerNight: e.target.value })}
                className="col-span-2 px-2 py-2 rounded-xl bg-white border border-slate-200 font-mono-num"
              />
              <button
                type="button"
                onClick={addMealPlan}
                className="col-span-2 py-2 rounded-xl bg-slate-900 text-white font-semibold cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>
        </FeatureGate>

        <FeatureGate flag="enableMultiRoomAssignment">
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <BedDouble className="w-5 h-5 text-blue-800" />
              <h2 className="font-display text-xl font-bold text-slate-900">5. Physical Room Numbers</h2>
            </div>

            <div className="space-y-2">
              {form.physicalRooms?.map((pr) => (
                <div key={pr.id} className="p-3 rounded-2xl bg-white/85 border border-slate-200 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-num font-bold text-slate-900">Room #{pr.number}</span>
                    <span className="text-slate-500 ml-2">({pr.floor})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                      {pr.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => removePhysicalUnit(pr.id)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-12 gap-2 pt-2 border-t border-slate-200/70">
              <input
                value={newUnit.number}
                onChange={(e) => setNewUnit({ ...newUnit, number: e.target.value })}
                placeholder="Room # (e.g. 205)"
                className="col-span-4 px-3 py-2 rounded-xl bg-white border border-slate-200 font-mono-num"
              />
              <input
                value={newUnit.floor}
                onChange={(e) => setNewUnit({ ...newUnit, floor: e.target.value })}
                placeholder="Floor"
                className="col-span-5 px-3 py-2 rounded-xl bg-white border border-slate-200"
              />
              <button
                type="button"
                onClick={addPhysicalUnit}
                className="col-span-3 py-2 rounded-xl bg-slate-900 text-white font-semibold cursor-pointer"
              >
                + Unit
              </button>
            </div>
          </div>
        </FeatureGate>
      </div>

      {/* Bottom Save Bar */}
      <div className="glass-panel rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="text-xs text-slate-600">
          Live Base Tariff Preview:{' '}
          <span className="font-mono-num font-bold text-slate-900 text-sm">
            {formatMoney(form.basePrice, settings)} / night
          </span>{' '}
          • {form.images?.length || 0} photos • {form.physicalRooms?.length || 0} units
        </div>
        <button
          type="submit"
          disabled={isActionPending(`room:${existing.id}`)}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-semibold brand-btn cursor-pointer disabled:opacity-65"
        >
          {isActionPending(`room:${existing.id}`) ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          {isActionPending(`room:${existing.id}`) ? 'Saving Changes...' : 'Save All Changes'}
        </button>
      </div>
    </form>
  );
}
