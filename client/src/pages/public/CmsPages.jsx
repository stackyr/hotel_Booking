import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Phone, Mail, MapPin, Send, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import AnimatedImage from '../../components/AnimatedImage';

export function AboutPage() {
  const { settings } = useApp();
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div className="glass-panel rounded-3xl p-6 sm:p-10 lg:p-12 space-y-5 sm:space-y-6">
        <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">Our Story</span>
        <h1 className="font-display text-2xl sm:text-4xl font-bold text-slate-900">{settings.hotelName}</h1>
        <p className="text-slate-700 leading-relaxed text-sm sm:text-base">{settings.policies.about}</p>
        <div className="rounded-3xl overflow-hidden h-56 sm:h-72">
          <AnimatedImage
            src={settings.heroImage}
            alt={settings.hotelName}
            wrapperClassName="w-full h-full"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    </div>
  );
}

export function GalleryPage() {
  const { settings } = useApp();
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div>
        <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">Visual Showcase</span>
        <h1 className="font-display text-4xl font-bold text-slate-900 mt-2">Property Gallery</h1>
      </div>
      <div className="grid sm:grid-cols-2 gap-6">
        {settings.galleryImages?.map((item) => (
          <div key={item.id} className="glass-panel card-lift rounded-3xl overflow-hidden group">
            <div className="h-72 overflow-hidden">
              <AnimatedImage
                src={item.url}
                alt={item.caption}
                hoverZoom
                wrapperClassName="w-full h-full"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-4 text-sm font-semibold text-slate-800">{item.caption}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ContactPage() {
  const { settings, submitContactInquiry } = useApp();
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [sent, setSent] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    submitContactInquiry(form);
    setSent(true);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 grid lg:grid-cols-2 gap-6 sm:gap-8">
      <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
        <div>
          <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">24/7 Concierge</span>
          <h1 className="font-display text-3xl font-bold text-slate-900 mt-2">Get in Touch</h1>
          <p className="text-sm text-slate-600 mt-1">Direct reservations, private events, or airport transfers.</p>
        </div>

        <div className="space-y-4 text-sm">
          <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/75 border border-slate-200/70">
            <Phone className="w-5 h-5 text-blue-900" />
            <div>
              <p className="text-xs text-slate-500">Front Desk &amp; WhatsApp</p>
              <p className="font-semibold text-slate-900">{settings.contact.phone}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/75 border border-slate-200/70">
            <Mail className="w-5 h-5 text-blue-900" />
            <div>
              <p className="text-xs text-slate-500">Email</p>
              <p className="font-semibold text-slate-900">{settings.contact.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/75 border border-slate-200/70">
            <MapPin className="w-5 h-5 text-blue-900" />
            <div>
              <p className="text-xs text-slate-500">Address</p>
              <p className="font-semibold text-slate-900">{settings.contact.address}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-3xl p-6 sm:p-8">
        {sent ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-12">
            <ShieldCheck className="w-12 h-12 text-emerald-600" />
            <h2 className="font-display text-2xl font-bold text-slate-900">Message Received</h2>
            <p className="text-sm text-slate-600 max-w-sm">
              Thank you, {form.name}. Our concierge team will respond within 30 minutes.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <h2 className="font-display text-2xl font-bold text-slate-900">Send a Message</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Your Name"
                className="w-full px-4 py-3 rounded-2xl bg-white/90 border border-slate-200 text-sm"
              />
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="Phone / WhatsApp (optional)"
                className="w-full px-4 py-3 rounded-2xl bg-white/90 border border-slate-200 text-sm"
              />
            </div>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="Email Address"
              className="w-full px-4 py-3 rounded-2xl bg-white/90 border border-slate-200 text-sm"
            />
            <input
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="Subject (e.g. Airport Pickup, Group Event)"
              className="w-full px-4 py-3 rounded-2xl bg-white/90 border border-slate-200 text-sm"
            />
            <textarea
              required
              rows={4}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="How can we assist your stay?"
              className="w-full px-4 py-3 rounded-2xl bg-white/90 border border-slate-200 text-sm"
            />
            <button type="submit" className="w-full py-3.5 rounded-full text-sm font-semibold brand-btn flex items-center justify-center gap-2 cursor-pointer">
              <Send className="w-4 h-4" /> Send Inquiry
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function PolicyPage() {
  const { slug } = useParams();
  const { settings } = useApp();
  const titles = {
    cancellation: 'Cancellation & Refund Policy',
    terms: 'Terms & House Rules',
    privacy: 'Privacy & Data Security',
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <div className="glass-panel rounded-3xl p-8 sm:p-10 space-y-4">
        <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">{settings.hotelName}</span>
        <h1 className="font-display text-3xl font-bold text-slate-900">{titles[slug] || 'Hotel Policy'}</h1>
        <p className="text-sm text-slate-700 leading-relaxed">
          {settings.policies?.[slug] || settings.policies.terms}
        </p>
      </div>
    </div>
  );
}
