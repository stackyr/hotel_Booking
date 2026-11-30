import { useState } from 'react';
import { FileText, Plus, Trash2, Save, Receipt, Upload, Image as ImageIcon, Stamp, Loader2, CalendarClock } from 'lucide-react';
import { FeatureGate, useApp } from '../../context/AppContext';
import { describeCancellationPolicy, formatMoney } from '../../utils/billing';
import InvoiceModal, { InvoicePaper } from '../../components/InvoiceModal';
import PendingOverlay from '../../components/PendingOverlay';

export default function AdminBillingConfigPage() {
  const { settings, featureFlags, addons, bookings, updateSettings, addAddon, deleteAddon, isActionPending, notify } = useApp();
  const settingsBusy = isActionPending('settings');

  const [inv, setInv] = useState(settings.invoiceConfig);
  const [opsDraft, setOpsDraft] = useState({});
  const ops = {
    freeCancellationDays: 2,
    cancellationChargeEnabled: true,
    cancellationChargeType: 'FLAT',
    cancellationChargeValue: 1500,
    allowCancelAfterCutoff: true,
    ...settings.operations,
    ...opsDraft,
  };
  const setOps = (next) => setOpsDraft(next);

  const [newSlab, setNewSlab] = useState({ label: '', maxRate: 15000, percent: 18 });
  const [newAddon, setNewAddon] = useState({
    name: '',
    description: '',
    price: 1200,
    unit: 'per_stay',
    showAtCheckout: true,
    category: 'Service',
  });
  const [previewInvoiceModal, setPreviewInvoiceModal] = useState(false);

  const handleSaveInvoiceConfig = (e) => {
    e.preventDefault();
    updateSettings({ invoiceConfig: inv });
  };

  const handleSaveCancellationPolicy = async (e) => {
    e.preventDefault();
    const freeDays = Math.max(0, Math.round(Number(ops.freeCancellationDays || 0)));
    const chargeValue = Math.max(0, Number(ops.cancellationChargeValue || 0));
    await updateSettings({
      operations: {
        ...settings.operations,
        ...ops,
        freeCancellationDays: freeDays,
        cancellationHours: freeDays * 24,
        cancellationChargeValue: chargeValue,
      },
    });
    setOpsDraft({});
  };

  const handleImageUpload = (fieldKey, label) => (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please select a valid PNG/JPG/SVG/WebP image', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setInv((prev) => ({ ...prev, [fieldKey]: reader.result }));
        notify(`${label} attached to invoice template`);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const updateSlab = (slabId, patch) => {
    setInv((prev) => ({
      ...prev,
      taxSlabs: prev.taxSlabs.map((s) => (s.id === slabId ? { ...s, ...patch } : s)),
    }));
  };

  const addTaxSlab = () => {
    if (!newSlab.label.trim()) return;
    setInv((prev) => ({
      ...prev,
      taxSlabs: [
        ...(prev.taxSlabs || []),
        {
          id: `slab-${Date.now()}`,
          label: newSlab.label.trim(),
          maxRate: Number(newSlab.maxRate),
          percent: Number(newSlab.percent),
        },
      ].sort((a, b) => a.maxRate - b.maxRate),
    }));
    setNewSlab({ label: '', maxRate: 15000, percent: 18 });
  };

  const removeTaxSlab = (slabId) => {
    if ((inv.taxSlabs || []).length <= 1) {
      notify('At least 1 tax slab must remain', 'error');
      return;
    }
    setInv((prev) => ({
      ...prev,
      taxSlabs: prev.taxSlabs.filter((s) => s.id !== slabId),
    }));
  };

  const handleCreateAddon = (e) => {
    e.preventDefault();
    if (!newAddon.name.trim()) return;
    addAddon({ ...newAddon, price: Number(newAddon.price) });
    setNewAddon({ name: '', description: '', price: 1200, unit: 'per_stay', showAtCheckout: true, category: 'Service' });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">Customizable Billing Engine</span>
          <h1 className="font-display text-3xl font-bold text-slate-900 mt-2">
            Invoice Designer, Logo, Signature, Watermark &amp; GST
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Upload your hotel logo, signature/stamp, watermark, and configure full GST / VAT slabs &amp; bill items.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPreviewInvoiceModal(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-slate-900 text-white cursor-pointer"
        >
          <FileText className="w-4 h-4" /> Fullscreen Print Preview
        </button>
      </div>

      {/* 1. Full Invoice & GST Form */}
      <form onSubmit={handleSaveInvoiceConfig} className="space-y-6">
        {/* Logo, Signature & Watermark Uploads */}
        <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6 text-xs">
          <h2 className="font-display text-xl font-bold text-slate-900">
            1. Bill Branding: Logo, Signature &amp; Watermark
          </h2>

          <div className="grid md:grid-cols-3 gap-5">
            {/* Logo Upload */}
            <div className="minimal-tile rounded-2xl p-4 bg-white/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-blue-800" /> Invoice Logo
                </span>
                <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold">
                  <input
                    type="checkbox"
                    checked={inv.showLogo !== false}
                    onChange={(e) => setInv({ ...inv, showLogo: e.target.checked })}
                  />
                  Show
                </label>
              </div>
              <div className="h-24 rounded-xl bg-slate-50 border border-dashed border-slate-300 flex items-center justify-center p-2 overflow-hidden">
                {inv.logoUrl ? (
                  <img src={inv.logoUrl} alt="Bill Logo" className="max-h-full max-w-full object-contain" />
                ) : (
                  <span className="text-[11px] text-slate-400">Default Hotel Icon</span>
                )}
              </div>
              <div className="flex gap-2">
                <label className="flex-1 text-center py-2 rounded-xl bg-slate-900 text-white font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" /> Upload Logo
                  <input type="file" accept="image/*" onChange={handleImageUpload('logoUrl', 'Logo')} className="hidden" />
                </label>
                {inv.logoUrl && (
                  <button
                    type="button"
                    onClick={() => setInv({ ...inv, logoUrl: '' })}
                    className="px-3 py-2 rounded-xl bg-rose-50 text-rose-600 font-semibold cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <input
                value={inv.logoUrl || ''}
                onChange={(e) => setInv({ ...inv, logoUrl: e.target.value })}
                placeholder="Or paste Logo URL..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200"
              />
            </div>

            {/* Signature / Stamp Upload */}
            <div className="minimal-tile rounded-2xl p-4 bg-white/80 space-y-3">
              <span className="font-bold text-slate-900 flex items-center gap-1.5">
                <Stamp className="w-4 h-4 text-amber-700" /> Signature / Stamp
              </span>
              <div className="h-24 rounded-xl bg-slate-50 border border-dashed border-slate-300 flex items-center justify-center p-2 overflow-hidden">
                {inv.signatureImageUrl ? (
                  <img src={inv.signatureImageUrl} alt="Signature" className="max-h-full max-w-full object-contain" />
                ) : (
                  <span className="text-[11px] text-slate-400">No signature image attached</span>
                )}
              </div>
              <div className="flex gap-2">
                <label className="flex-1 text-center py-2 rounded-xl bg-slate-900 text-white font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" /> Upload Sign/Stamp
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload('signatureImageUrl', 'Signature')}
                    className="hidden"
                  />
                </label>
                {inv.signatureImageUrl && (
                  <button
                    type="button"
                    onClick={() => setInv({ ...inv, signatureImageUrl: '' })}
                    className="px-3 py-2 rounded-xl bg-rose-50 text-rose-600 font-semibold cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <input
                value={inv.signatureImageUrl || ''}
                onChange={(e) => setInv({ ...inv, signatureImageUrl: e.target.value })}
                placeholder="Or paste Signature URL..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200"
              />
            </div>

            {/* Watermark Settings */}
            <div className="minimal-tile rounded-2xl p-4 bg-white/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Invoice Watermark</span>
                <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold">
                  <input
                    type="checkbox"
                    checked={Boolean(inv.watermarkEnabled)}
                    onChange={(e) => setInv({ ...inv, watermarkEnabled: e.target.checked })}
                  />
                  Enabled
                </label>
              </div>
              <input
                value={inv.watermarkText || ''}
                onChange={(e) => setInv({ ...inv, watermarkText: e.target.value })}
                placeholder="Watermark Text (e.g. AURELIA GRAND)"
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 uppercase font-semibold"
              />
              <div>
                <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                  <span>Watermark Opacity</span>
                  <span className="font-mono-num font-bold">{inv.watermarkOpacity ?? 10}%</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={35}
                  value={inv.watermarkOpacity ?? 10}
                  onChange={(e) => setInv({ ...inv, watermarkOpacity: Number(e.target.value) })}
                  className="w-full accent-blue-900"
                />
              </div>
              <div className="flex gap-2">
                <label className="flex-1 text-center py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" /> Image Watermark
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload('watermarkImageUrl', 'Watermark Image')}
                    className="hidden"
                  />
                </label>
                {inv.watermarkImageUrl && (
                  <button
                    type="button"
                    onClick={() => setInv({ ...inv, watermarkImageUrl: '' })}
                    className="px-3 py-2 rounded-xl bg-rose-50 text-rose-600 font-semibold cursor-pointer"
                  >
                    Text Mode
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Legal, Signatory, Accent & GST Rules */}
        <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6 text-xs">
          <h2 className="font-display text-xl font-bold text-slate-900">
            2. Legal Entity, Signatory &amp; GST / Tax Configuration
          </h2>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Legal Company / Hotel Name</label>
              <input
                value={inv.legalName}
                onChange={(e) => setInv({ ...inv, legalName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">GSTIN / VAT / Tax ID</label>
              <input
                value={inv.taxId}
                onChange={(e) => setInv({ ...inv, taxId: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 font-mono-num uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tax Label (GST / VAT / IGST)</label>
              <input
                value={inv.taxLabel}
                onChange={(e) => setInv({ ...inv, taxLabel: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">SAC / HSN Code (e.g. 996311)</label>
              <input
                value={inv.sacCode || ''}
                onChange={(e) => setInv({ ...inv, sacCode: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Invoice Number Prefix</label>
              <input
                value={inv.invoicePrefix}
                onChange={(e) => setInv({ ...inv, invoicePrefix: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 font-mono-num"
              />
            </div>
            <div className="flex items-center justify-between px-3.5 py-2 rounded-2xl bg-white border border-slate-200">
              <span className="font-semibold text-slate-700">Invoice Accent Color</span>
              <input
                type="color"
                value={inv.invoiceAccentColor || '#1e3a8a'}
                onChange={(e) => setInv({ ...inv, invoiceAccentColor: e.target.value })}
                className="w-8 h-8 rounded-lg border-0 cursor-pointer"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Signatory Name</label>
              <input
                value={inv.signatureName}
                onChange={(e) => setInv({ ...inv, signatureName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Signatory Title</label>
              <input
                value={inv.signatureTitle || ''}
                onChange={(e) => setInv({ ...inv, signatureTitle: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200"
              />
            </div>
            <div className="flex flex-col justify-center gap-2">
              <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(inv.splitTax)}
                  onChange={(e) => setInv({ ...inv, splitTax: e.target.checked })}
                />
                Split Tax (CGST + SGST)
              </label>
              <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(inv.showPaidStamp)}
                  onChange={(e) => setInv({ ...inv, showPaidStamp: e.target.checked })}
                />
                Show PAID Stamp on Settled Bills
              </label>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block font-semibold text-slate-700 mb-1">Registered Billing Address</label>
              <input
                value={inv.billingAddress}
                onChange={(e) => setInv({ ...inv, billingAddress: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block font-semibold text-slate-700 mb-1">Bank / UPI Payment Details on Bill</label>
              <input
                value={inv.bankDetails || ''}
                onChange={(e) => setInv({ ...inv, bankDetails: e.target.value })}
                placeholder="UPI ID, Bank Name, Account Number, IFSC..."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 font-mono-num"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block font-semibold text-slate-700 mb-1">Custom Terms &amp; Footer Note</label>
              <input
                value={inv.footerNote}
                onChange={(e) => setInv({ ...inv, footerNote: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200"
              />
            </div>
          </div>

          {/* Dynamic Tax Slabs Builder */}
          <div className="pt-4 border-t border-slate-200/70 space-y-3">
            <h3 className="font-bold uppercase tracking-wider text-slate-500">
              Dynamic GST / Tax Slabs (By Nightly Room Tariff)
            </h3>
            <div className="space-y-2">
              {inv.taxSlabs?.map((slab) => (
                <div
                  key={slab.id}
                  className="p-3 rounded-2xl bg-white/85 border border-slate-200 grid md:grid-cols-12 gap-2 items-center"
                >
                  <input
                    value={slab.label}
                    onChange={(e) => updateSlab(slab.id, { label: e.target.value })}
                    className="md:col-span-5 px-3 py-2 rounded-xl border border-slate-200 font-semibold"
                  />
                  <div className="md:col-span-4 flex items-center gap-2">
                    <span className="text-slate-500 shrink-0">Max Rate &lt;=</span>
                    <input
                      type="number"
                      value={slab.maxRate}
                      onChange={(e) => updateSlab(slab.id, { maxRate: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono-num"
                    />
                  </div>
                  <div className="md:col-span-2 flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      max={40}
                      value={slab.percent}
                      onChange={(e) => updateSlab(slab.id, { percent: Number(e.target.value) })}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 font-mono-num font-bold text-right"
                    />
                    <span className="font-bold text-slate-500">%</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeTaxSlab(slab.id)}
                    className="md:col-span-1 p-2 rounded-xl text-rose-500 hover:bg-rose-50 flex justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid md:grid-cols-12 gap-2 pt-2">
              <input
                value={newSlab.label}
                onChange={(e) => setNewSlab({ ...newSlab, label: e.target.value })}
                placeholder="New slab label (e.g. Budget Tier)"
                className="md:col-span-5 px-3 py-2 rounded-xl bg-white border border-slate-200"
              />
              <input
                type="number"
                value={newSlab.maxRate}
                onChange={(e) => setNewSlab({ ...newSlab, maxRate: e.target.value })}
                placeholder="Max tariff"
                className="md:col-span-3 px-3 py-2 rounded-xl bg-white border border-slate-200 font-mono-num"
              />
              <input
                type="number"
                value={newSlab.percent}
                onChange={(e) => setNewSlab({ ...newSlab, percent: e.target.value })}
                placeholder="Tax %"
                className="md:col-span-2 px-3 py-2 rounded-xl bg-white border border-slate-200 font-mono-num"
              />
              <button
                type="button"
                onClick={addTaxSlab}
                className="md:col-span-2 py-2 rounded-xl bg-slate-900 text-white font-semibold cursor-pointer"
              >
                + Add Slab
              </button>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isActionPending('settings')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-semibold brand-btn cursor-pointer disabled:opacity-65"
            >
              {isActionPending('settings') ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {isActionPending('settings') ? 'Saving Template...' : 'Save & Publish Invoice Template'}
            </button>
          </div>
        </div>
      </form>

      {/* 3. Live Real-Time Customized Invoice Preview */}
      {bookings[0] && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-slate-900">
              3. Live Invoice Template Preview (Updates as you edit above)
            </h2>
          </div>
          <div className="rounded-3xl overflow-hidden border border-slate-200 shadow-lg">
            <InvoicePaper booking={bookings[0]} invoiceConfigOverride={inv} />
          </div>
        </div>
      )}

      {/* 4. Customizable Extra Bill Items & Checkout Add-Ons Catalog */}
      <FeatureGate
        flag="enableAddonsAndServices"
        fallback={
          <div className="glass-panel rounded-3xl p-6 text-xs text-slate-500">
            Extra Bill Add-ons module is currently turned OFF by Developer Mode.
          </div>
        }
      >
        <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-amber-600" />
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                4. Custom Extra Charges &amp; Checkout Add-Ons Catalog
              </h2>
              <p className="text-xs text-slate-500">
                Define items guests can select during checkout OR front-desk staff can add to a guest bill.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateAddon} className="grid md:grid-cols-12 gap-3 items-end text-xs">
            <div className="md:col-span-3">
              <label className="block font-semibold text-slate-600 mb-1">Item Name</label>
              <input
                required
                value={newAddon.name}
                onChange={(e) => setNewAddon({ ...newAddon, name: e.target.value })}
                placeholder="e.g. Candlelight Dinner"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block font-semibold text-slate-600 mb-1">Description</label>
              <input
                value={newAddon.description}
                onChange={(e) => setNewAddon({ ...newAddon, description: e.target.value })}
                placeholder="Poolside 4-course meal"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-600 mb-1">Price</label>
              <input
                type="number"
                required
                value={newAddon.price}
                onChange={(e) => setNewAddon({ ...newAddon, price: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 font-mono-num"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-600 mb-1">Charge Unit</label>
              <select
                value={newAddon.unit}
                onChange={(e) => setNewAddon({ ...newAddon, unit: e.target.value })}
                className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 font-semibold"
              >
                <option value="per_stay">Per Stay</option>
                <option value="per_night">Per Night</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={isActionPending('addon:create')}
                className="w-full py-2.5 rounded-2xl font-semibold brand-btn inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-65"
              >
                {isActionPending('addon:create') ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                {isActionPending('addon:create') ? 'Adding...' : 'Add Item'}
              </button>
            </div>
            <label className="md:col-span-12 flex items-center gap-2 text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={newAddon.showAtCheckout}
                onChange={(e) => setNewAddon({ ...newAddon, showAtCheckout: e.target.checked })}
              />
              Show this item to guests during Online Checkout
            </label>
          </form>

          <div className="grid sm:grid-cols-2 gap-3">
            {addons.map((a) => {
              const aBusy = isActionPending(`addon:${a.id}`);
              return (
                <div key={a.id} className="relative overflow-hidden minimal-tile p-4 rounded-2xl bg-white/80 flex items-start justify-between gap-3">
                  <PendingOverlay active={aBusy} label="Removing item..." />
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-slate-900">{a.name}</p>
                      {a.showAtCheckout && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-800">
                          Checkout Visible
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{a.description}</p>
                    <p className="font-mono-num text-xs font-bold text-slate-800 mt-2">
                      {formatMoney(a.price, settings)} ({a.unit === 'per_night' ? 'per night' : 'per stay'})
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={aBusy}
                    onClick={() => deleteAddon(a.id)}
                    className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                  >
                    {aBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </FeatureGate>

      {/* 5. Cancellation Window & Late Charges */}
      <FeatureGate
        flag="enableCancellationCharges"
        fallback={
          <div className="bg-amber-50 border border-amber-200 rounded-3xl p-5 text-sm text-amber-800">
            Cancellation Window &amp; Charges is currently disabled in Developer Console (`/dev-console`). Guests receive unlimited free cancellations until re-enabled.
          </div>
        }
      >
        <form
          onSubmit={handleSaveCancellationPolicy}
          className="relative overflow-hidden bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-5 shadow-sm"
        >
          <PendingOverlay active={settingsBusy} label="Saving cancellation policy..." />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
                  <CalendarClock className="w-5 h-5 text-sky-600" />
                  5. Cancellation Window &amp; Charges
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure how many days before check-in guests can cancel for free, and whether late cancellations incur a fee or are blocked.
                </p>
              </div>
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold self-start sm:self-center">
                {describeCancellationPolicy({ ...settings, operations: ops }, featureFlags)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">
                  Free Cancellation Window (Days before Check-in)
                </label>
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={ops.freeCancellationDays ?? 2}
                  onChange={(e) => setOps({ ...ops, freeCancellationDays: Number(e.target.value) })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-num"
                />
                <p className="text-[11px] text-slate-400 mt-1">0 = free only on check-in day or earlier</p>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">
                  After Cutoff Behavior
                </label>
                <select
                  value={ops.allowCancelAfterCutoff === false ? 'BLOCK' : 'ALLOW_WITH_FEE'}
                  onChange={(e) => setOps({ ...ops, allowCancelAfterCutoff: e.target.value !== 'BLOCK' })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="ALLOW_WITH_FEE">Allow cancellation (apply charges)</option>
                  <option value="BLOCK">Block self-cancellation after cutoff</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">
                  Late Cancellation Charge Mode
                </label>
                <select
                  disabled={ops.allowCancelAfterCutoff === false || ops.cancellationChargeEnabled === false}
                  value={ops.cancellationChargeType || 'FLAT'}
                  onChange={(e) => setOps({ ...ops, cancellationChargeType: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white disabled:bg-slate-50 disabled:text-slate-400"
                >
                  <option value="FLAT">Flat Fee ({settings.operations?.currencySymbol || '₹'})</option>
                  <option value="PERCENT">Percentage of Total (%)</option>
                  <option value="ONE_NIGHT">First Night Room Tariff</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">
                  {ops.cancellationChargeType === 'PERCENT' ? 'Charge Percentage (%)' : `Charge Amount (${settings.operations?.currencySymbol || '₹'})`}
                </label>
                <input
                  type="number"
                  min={0}
                  max={ops.cancellationChargeType === 'PERCENT' ? 100 : 1000000}
                  disabled={
                    ops.allowCancelAfterCutoff === false ||
                    ops.cancellationChargeEnabled === false ||
                    ops.cancellationChargeType === 'ONE_NIGHT'
                  }
                  value={ops.cancellationChargeValue ?? 1500}
                  onChange={(e) => setOps({ ...ops, cancellationChargeValue: Number(e.target.value) })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-num disabled:bg-slate-50 disabled:text-slate-400"
                />
              </div>
            </div>

            {ops.allowCancelAfterCutoff !== false && (
              <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ops.cancellationChargeEnabled !== false}
                  onChange={(e) => setOps({ ...ops, cancellationChargeEnabled: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Deduct late cancellation fee after free window ends (uncheck for ₹0 charge)
              </label>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <p className="text-xs text-slate-500">
                Example on a {formatMoney(12000, settings)} 2-night booking: guests cancel free up to{' '}
                <span className="font-semibold text-slate-700">{ops.freeCancellationDays ?? 0} day(s)</span> prior;
                {ops.allowCancelAfterCutoff === false
                  ? ' online cancellation locks afterwards.'
                  : ops.cancellationChargeEnabled === false
                    ? ' ₹0 fee afterwards.'
                    : ops.cancellationChargeType === 'PERCENT'
                      ? ` ${Math.min(100, Number(ops.cancellationChargeValue || 0))}% (${formatMoney(Math.round((12000 * Math.min(100, Number(ops.cancellationChargeValue || 0))) / 100), settings)}) fee applies afterwards.`
                      : ops.cancellationChargeType === 'ONE_NIGHT'
                        ? ` 1 night (${formatMoney(6000, settings)}) fee applies afterwards.`
                        : ` ${formatMoney(Number(ops.cancellationChargeValue || 0), settings)} flat fee applies afterwards.`}
              </p>

              <button
                type="submit"
                disabled={settingsBusy}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold brand-btn cursor-pointer disabled:opacity-60 shrink-0"
              >
                {settingsBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {settingsBusy ? 'Saving...' : 'Save Cancellation Policy'}
              </button>
            </div>
          </form>
      </FeatureGate>

      {previewInvoiceModal && bookings[0] && (
        <InvoiceModal
          booking={bookings[0]}
          invoiceConfigOverride={inv}
          onClose={() => setPreviewInvoiceModal(false)}
        />
      )}
    </div>
  );
}
