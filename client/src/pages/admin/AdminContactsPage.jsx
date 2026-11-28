import { useMemo, useState } from 'react';
import {
  Search,
  Mail,
  Phone,
  CheckCircle2,
  Clock,
  Inbox,
  Send,
  Trash2,
  Loader2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import LiveRefreshControls from '../../components/LiveRefreshControls';
import PendingOverlay from '../../components/PendingOverlay';

export default function AdminContactsPage() {
  const { contactMessages = [], updateContactInquiry, deleteContactInquiry, isActionPending, notify } = useApp();

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [noteDrafts, setNoteDrafts] = useState({});

  const stats = useMemo(() => {
    return {
      total: contactMessages.length,
      newCount: contactMessages.filter((c) => c.status === 'NEW').length,
      inProgress: contactMessages.filter((c) => c.status === 'IN_PROGRESS').length,
      resolved: contactMessages.filter((c) => c.status === 'RESOLVED').length,
    };
  }, [contactMessages]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contactMessages.filter((c) => {
      const matchStatus = statusFilter === 'ALL' || c.status === statusFilter;
      const matchQ =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.message.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [contactMessages, statusFilter, search]);

  const sendReply = (item) => {
    const text = (noteDrafts[item.id] ?? item.adminNote ?? '').trim();
    if (!text) {
      notify('Enter a response or note first', 'error');
      return;
    }
    updateContactInquiry(item.id, {
      adminNote: text,
      status: 'RESOLVED',
      sendReplyEmail: true,
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">
            Live Guest Concierge Inbox
          </span>
          <h1 className="font-display text-3xl font-bold text-slate-900 mt-2">
            Contact &amp; Inquiry Monitoring
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Every inquiry submitted from the public Contact Us page appears here instantly for front-desk follow-up.
          </p>
        </div>
        <LiveRefreshControls intervalMs={15000} />
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Inquiries', value: stats.total, icon: Inbox, color: 'text-slate-900' },
          { label: 'Unread / New', value: stats.newCount, icon: Mail, color: 'text-rose-600' },
          { label: 'In Progress', value: stats.inProgress, icon: Clock, color: 'text-amber-600' },
          { label: 'Resolved', value: stats.resolved, icon: CheckCircle2, color: 'text-emerald-600' },
        ].map((k) => (
          <div key={k.label} className="glass-panel card-lift rounded-3xl p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{k.label}</span>
              <k.icon className={`w-4 h-4 ${k.color}`} />
            </div>
            <p className="font-mono-num text-2xl font-bold text-slate-900">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Search & Filter */}
      <div className="glass-panel rounded-3xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search inquiries by guest name, email, subject, or message..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-semibold"
        >
          <option value="ALL">All Inquiries</option>
          <option value="NEW">New / Unread</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="RESOLVED">Resolved</option>
        </select>
      </div>

      {/* Inquiries List */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="glass-panel rounded-3xl p-10 text-center space-y-2">
            <p className="font-display text-xl font-bold text-slate-900">No inquiries found</p>
            <p className="text-xs text-slate-500">
              Try submitting the public Contact form to see new inquiries appear here live.
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const busy = isActionPending(`contact:${item.id}`);
            return (
              <div key={item.id} className="relative overflow-hidden glass-panel rounded-3xl p-6 space-y-4">
                <PendingOverlay active={busy} label="Updating inquiry..." />
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          item.status === 'NEW'
                            ? 'bg-rose-100 text-rose-700'
                            : item.status === 'IN_PROGRESS'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {item.status}
                      </span>
                      <span className="text-[11px] text-slate-400">{item.createdAt}</span>
                      {item.repliedAt && (
                        <span className="text-[11px] text-emerald-700 font-medium">
                          • Replied {item.repliedAt}
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-xl font-bold text-slate-900">{item.subject}</h2>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <span className="font-semibold text-slate-900">{item.name}</span>
                      <a href={`mailto:${item.email}`} className="inline-flex items-center gap-1 hover:underline">
                        <Mail className="w-3.5 h-3.5 text-slate-400" /> {item.email}
                      </a>
                      {item.phone && (
                        <a href={`tel:${item.phone}`} className="inline-flex items-center gap-1 hover:underline">
                          <Phone className="w-3.5 h-3.5 text-slate-400" /> {item.phone}
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      disabled={busy}
                      value={item.status}
                      onChange={(e) => updateContactInquiry(item.id, { status: e.target.value })}
                      className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold disabled:opacity-60"
                    >
                      <option value="NEW">NEW</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="RESOLVED">RESOLVED</option>
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => deleteContactInquiry(item.id)}
                      className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 cursor-pointer disabled:opacity-60"
                      title="Delete inquiry"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-xs sm:text-sm text-slate-700 leading-relaxed">
                  {item.message}
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    disabled={busy}
                    value={noteDrafts[item.id] ?? item.adminNote ?? ''}
                    onChange={(e) => setNoteDrafts({ ...noteDrafts, [item.id]: e.target.value })}
                    placeholder="Write reply message or internal front-desk note..."
                    className="flex-1 px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs disabled:opacity-60"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => sendReply(item)}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold brand-btn cursor-pointer shrink-0 disabled:opacity-65"
                  >
                    {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    {busy ? 'Sending...' : 'Reply & Resolve'}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
