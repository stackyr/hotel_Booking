import { useState } from 'react';
import {
  Save,
  Plus,
  X,
  Star,
  ShieldBan,
  CheckCircle2,
  Loader2,
  Upload,
  ImagePlus,
  Trash2,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import { FeatureGate, useApp } from '../../context/AppContext';
import PendingOverlay from '../../components/PendingOverlay';
import AnimatedImage from '../../components/AnimatedImage';

export function AdminBrandingPage() {
  const { settings, updateSettings, isActionPending, notify } = useApp();
  const [form, setForm] = useState(() => {
    const initialHeroSlides =
      Array.isArray(settings.heroImages) && settings.heroImages.length > 0
        ? settings.heroImages
        : Array.from(
            new Set([settings.heroImage, ...(settings.galleryImages || []).map((g) => g.url)].filter(Boolean))
          );
    return {
      ...settings,
      heroImages: initialHeroSlides,
    };
  });
  const [newTag, setNewTag] = useState('');
  const [newHeroUrl, setNewHeroUrl] = useState('');

  const addTag = () => {
    if (!newTag.trim()) return;
    setForm((prev) => ({ ...prev, tags: [...(prev.tags || []), newTag.trim()] }));
    setNewTag('');
  };

  const removeTag = (tag) => {
    setForm((prev) => ({ ...prev, tags: prev.tags.filter((t) => t !== tag) }));
  };

  const updateHeroSlides = (updater) => {
    setForm((prev) => {
      const nextSlides = updater(prev.heroImages || []);
      return {
        ...prev,
        heroImages: nextSlides,
        heroImage: nextSlides[0] || prev.heroImage,
      };
    });
  };

  const handleHeroFileUpload = (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      if (!file.type.startsWith('image/')) {
        notify('Only image files are allowed', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          updateHeroSlides((list) => [...list, reader.result]);
          notify(`Added "${file.name}" to Hero slideshow`);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleAddHeroUrl = () => {
    const url = newHeroUrl.trim();
    if (!url) return;
    updateHeroSlides((list) => [...list, url]);
    setNewHeroUrl('');
    notify('Hero background image added');
  };

  const moveHeroSlide = (index, dir) => {
    updateHeroSlides((list) => {
      const target = index + dir;
      if (target < 0 || target >= list.length) return list;
      const copy = [...list];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const removeHeroSlide = (index) => {
    if ((form.heroImages || []).length <= 1) {
      notify('At least 1 Hero background image must remain', 'error');
      return;
    }
    updateHeroSlides((list) => list.filter((_, i) => i !== index));
  };

  const handleSave = (e) => {
    e.preventDefault();
    updateSettings(form);
  };

  return (
    <form onSubmit={handleSave} className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">White-Label Customization</span>
          <h1 className="font-display text-3xl font-bold text-slate-900 mt-2">
            Hotel Identity, Tags, Theme &amp; Socials
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Rebrand this entire hotel platform for any client in seconds—changes apply live across the website.
          </p>
        </div>
        <button
          type="submit"
          disabled={isActionPending('settings')}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-semibold brand-btn cursor-pointer disabled:opacity-65"
        >
          {isActionPending('settings') ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {isActionPending('settings') ? 'Publishing Branding...' : 'Publish Live Branding'}
        </button>
      </div>

      <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5 text-xs">
        <h2 className="font-display text-xl font-bold text-slate-900">1. Hotel Name, Description &amp; Tags</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Hotel Brand Name</label>
            <input
              value={form.hotelName}
              onChange={(e) => setForm({ ...form, hotelName: e.target.value })}
              className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Short Name / Navbar Badge</label>
            <input
              value={form.shortName}
              onChange={(e) => setForm({ ...form, shortName: e.target.value })}
              className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">Tagline</label>
            <input
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">Hotel Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="block font-semibold text-slate-700">Property Tags &amp; Highlights</label>
          <div className="flex flex-wrap gap-2">
            {form.tags?.map((tag) => (
              <span key={tag} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 text-white font-medium">
                {tag}
                <button type="button" onClick={() => removeTag(tag)} className="hover:text-rose-300 cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2 max-w-sm pt-1">
            <input
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              placeholder="Add tag (e.g. Pet Friendly)"
              className="flex-1 px-3.5 py-2 rounded-2xl bg-white border border-slate-200"
            />
            <button type="button" onClick={addTag} className="px-4 py-2 rounded-2xl bg-slate-900 text-white font-semibold inline-flex items-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        </div>
      </div>

      {/* Hero Background Slideshow Manager */}
      <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              2. Hero Background Slideshow (Zoom &amp; Auto-Switch)
            </h2>
            <p className="text-xs text-slate-500">
              Images cycle smoothly on the homepage with a gentle zoom-in effect. Slide #1 also sets the primary cover.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Upload Hero Photo(s)
            <input type="file" accept="image/*" multiple onChange={handleHeroFileUpload} className="hidden" />
          </label>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <ImagePlus className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={newHeroUrl}
              onChange={(e) => setNewHeroUrl(e.target.value)}
              placeholder="Paste image URL (https://... or /images/hero-hotel.jpg)"
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={handleAddHeroUrl}
            className="px-5 py-2.5 rounded-2xl text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 cursor-pointer"
          >
            Add Slide URL
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(form.heroImages || []).map((imgUrl, idx) => (
            <div key={`${imgUrl.slice(0, 40)}-${idx}`} className="minimal-tile rounded-2xl overflow-hidden bg-white/85 flex flex-col">
              <div className="relative h-36">
                <AnimatedImage
                  src={imgUrl}
                  alt={`Hero slide ${idx + 1}`}
                  wrapperClassName="w-full h-full"
                  className="w-full h-full object-cover"
                />
                <span
                  className={`absolute top-2.5 left-2.5 z-20 px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow ${
                    idx === 0 ? 'bg-amber-400 text-slate-950' : 'bg-slate-900/80 text-white'
                  }`}
                >
                  {idx === 0 ? 'Primary Cover' : `Slide #${idx + 1}`}
                </span>
              </div>
              <div className="p-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveHeroSlide(idx, -1)}
                    className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
                    title="Move Earlier"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === (form.heroImages?.length || 1) - 1}
                    onClick={() => moveHeroSlide(idx, 1)}
                    className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
                    title="Move Later"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => removeHeroSlide(idx)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Theme Colors & Currency */}
      <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5 text-xs">
        <h2 className="font-display text-xl font-bold text-slate-900">3. Theme Palette &amp; Currency</h2>
        <div className="grid sm:grid-cols-4 gap-4">
          {[
            { key: 'primaryColor', label: 'Primary Brand Color' },
            { key: 'secondaryColor', label: 'Secondary Glow' },
            { key: 'accentColor', label: 'Luxury Accent Color' },
            { key: 'surfaceColor', label: 'Background Surface' },
          ].map((c) => (
            <div key={c.key} className="p-3 rounded-2xl bg-white/80 border border-slate-200 flex items-center justify-between">
              <span className="font-semibold text-slate-700">{c.label}</span>
              <input
                type="color"
                value={form.theme[c.key]}
                onChange={(e) => setForm({ ...form, theme: { ...form.theme, [c.key]: e.target.value } })}
                className="w-9 h-9 rounded-xl cursor-pointer border-0"
              />
            </div>
          ))}
        </div>

        <div className="grid sm:grid-cols-3 gap-4 pt-2">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Currency Code</label>
            <select
              value={form.operations.currency}
              onChange={(e) => {
                const map = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
                setForm({
                  ...form,
                  operations: { ...form.operations, currency: e.target.value, currencySymbol: map[e.target.value] || '$' },
                });
              }}
              className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 font-semibold"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Check-In Time</label>
            <input
              value={form.operations.checkInTime}
              onChange={(e) => setForm({ ...form, operations: { ...form.operations, checkInTime: e.target.value } })}
              className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Check-Out Time</label>
            <input
              value={form.operations.checkOutTime}
              onChange={(e) => setForm({ ...form, operations: { ...form.operations, checkOutTime: e.target.value } })}
              className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200"
            />
          </div>
        </div>
      </div>

      {/* Contact, Socials & SEO */}
      <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5 text-xs">
        <h2 className="font-display text-xl font-bold text-slate-900">4. Contact, Social Media &amp; SEO</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Phone</label>
            <input
              value={form.contact.phone}
              onChange={(e) => setForm({ ...form, contact: { ...form.contact, phone: e.target.value } })}
              className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Support Email</label>
            <input
              value={form.contact.email}
              onChange={(e) => setForm({ ...form, contact: { ...form.contact, email: e.target.value } })}
              className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Instagram URL</label>
            <input
              value={form.socials.instagram}
              onChange={(e) => setForm({ ...form, socials: { ...form.socials, instagram: e.target.value } })}
              className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Facebook URL</label>
            <input
              value={form.socials.facebook}
              onChange={(e) => setForm({ ...form, socials: { ...form.socials, facebook: e.target.value } })}
              className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">SEO Meta Title</label>
            <input
              value={form.seo.metaTitle}
              onChange={(e) => setForm({ ...form, seo: { ...form.seo, metaTitle: e.target.value } })}
              className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200"
            />
          </div>
        </div>
      </div>
    </form>
  );
}

export function AdminUsersReviewsPage() {
  const { users, reviews, toggleUserStatus, toggleReviewApproval, replyToReview, isActionPending } = useApp();
  const [replyText, setReplyText] = useState({});

  return (
    <div className="space-y-8">
      <div>
        <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">Directory &amp; Trust</span>
        <h1 className="font-display text-3xl font-bold text-slate-900 mt-2">Users &amp; Guest Reviews</h1>
      </div>

      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-slate-900">Registered Accounts</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500 uppercase">
                <th className="py-2.5">Name</th>
                <th className="py-2.5">Email</th>
                <th className="py-2.5">Role</th>
                <th className="py-2.5">Auth</th>
                <th className="py-2.5">Status</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users
                .filter((u) => u.role !== 'DEVELOPER')
                .map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 font-semibold text-slate-900">{u.name}</td>
                    <td className="py-3 text-slate-600">{u.email}</td>
                    <td className="py-3">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100">{u.role}</span>
                    </td>
                    <td className="py-3 text-slate-500">{u.authMethod}</td>
                    <td className="py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                          u.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      {u.role === 'GUEST' && (
                        <button
                          type="button"
                          disabled={isActionPending(`user:${u.id}`)}
                          onClick={() => toggleUserStatus(u.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                        >
                          {isActionPending(`user:${u.id}`) ? (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin text-blue-600" /> Updating...
                            </>
                          ) : u.status === 'ACTIVE' ? (
                            <>
                              <ShieldBan className="w-3 h-3 text-rose-600" /> Suspend
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Activate
                            </>
                          )}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      <FeatureGate flag="enableGuestReviews">
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">Guest Review Moderation</h2>
          <div className="space-y-3">
            {reviews.map((r) => {
              const revBusy = isActionPending(`review:${r.id}`);
              return (
                <div key={r.id} className="relative overflow-hidden p-4 rounded-2xl bg-white/80 border border-slate-200 space-y-3">
                  <PendingOverlay active={revBusy} label="Updating review..." />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{r.guestName}</p>
                      <p className="text-[11px] text-slate-500">{r.roomName} • {r.date}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" /> {r.rating}
                      </span>
                      <button
                        type="button"
                        disabled={revBusy}
                        onClick={() => toggleReviewApproval(r.id)}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 ${
                          r.isApproved ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {revBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                        {r.isApproved ? 'Published' : 'Hidden'}
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-700">{r.comment}</p>
                  {r.reply ? (
                    <p className="text-xs bg-slate-50 p-2.5 rounded-xl text-slate-600">
                      <span className="font-semibold text-slate-800">Management Reply:</span> {r.reply}
                    </p>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        disabled={revBusy}
                        value={replyText[r.id] || ''}
                        onChange={(e) => setReplyText({ ...replyText, [r.id]: e.target.value })}
                        placeholder="Write official hotel reply..."
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                      />
                      <button
                        type="button"
                        disabled={revBusy}
                        onClick={() => replyToReview(r.id, replyText[r.id] || 'Thank you for your feedback!')}
                        className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        {revBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                        Reply
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </FeatureGate>
    </div>
  );
}
