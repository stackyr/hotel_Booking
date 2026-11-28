import { useState } from 'react';
import { Save, Plus, X, Star, ShieldBan, CheckCircle2, Loader2 } from 'lucide-react';
import { FeatureGate, useApp } from '../../context/AppContext';
import PendingOverlay from '../../components/PendingOverlay';

export function AdminBrandingPage() {
  const { settings, updateSettings, isActionPending } = useApp();
  const [form, setForm] = useState(settings);
  const [newTag, setNewTag] = useState('');

  const addTag = () => {
    if (!newTag.trim()) return;
    setForm((prev) => ({ ...prev, tags: [...(prev.tags || []), newTag.trim()] }));
    setNewTag('');
  };

  const removeTag = (tag) => {
    setForm((prev) => ({ ...prev, tags: prev.tags.filter((t) => t !== tag) }));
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

      {/* Live Theme Colors & Currency */}
      <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5 text-xs">
        <h2 className="font-display text-xl font-bold text-slate-900">2. Theme Palette &amp; Currency</h2>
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
        <h2 className="font-display text-xl font-bold text-slate-900">3. Contact, Social Media &amp; SEO</h2>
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
                    <div className="flex gap-2">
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
