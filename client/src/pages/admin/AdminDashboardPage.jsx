import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
} from 'recharts';
import { IndianRupee, BedDouble, CalendarCheck, TrendingUp, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { REVENUE_CHART_DATA } from '../../data/defaultState';
import { formatMoney } from '../../utils/billing';

export default function AdminDashboardPage() {
  const { bookings, rooms, settings } = useApp();

  const activeBookings = bookings.filter((b) => b.status !== 'CANCELLED' && b.status !== 'NO_SHOW');
  const totalRevenue = activeBookings.reduce((sum, b) => sum + (b.totalAmount || 0), 0);
  const collectedRevenue = activeBookings.reduce((sum, b) => sum + (b.paidAmount || 0), 0);
  const inHouseCount = bookings.filter((b) => b.status === 'CHECKED_IN').length;
  const pendingCount = bookings.filter((b) => b.status === 'PENDING').length;

  const totalPhysicalRooms = rooms.reduce((sum, cat) => sum + cat.physicalRooms.length, 0);
  const occupiedPhysical = rooms.reduce(
    (sum, cat) => sum + cat.physicalRooms.filter((pr) => pr.status === 'OCCUPIED').length,
    0
  );
  const occupancyRate = totalPhysicalRooms ? Math.round((occupiedPhysical / totalPhysicalRooms) * 100) : 0;

  const roomPopularity = rooms.map((r) => ({
    name: r.name.split(' ').slice(0, 2).join(' '),
    bookings: bookings.filter((b) => b.roomCategoryId === r.id && b.status !== 'CANCELLED').length,
  }));

  const kpis = [
    {
      label: 'Total Booking Value',
      value: formatMoney(totalRevenue, settings),
      sub: `Collected: ${formatMoney(collectedRevenue, settings)}`,
      icon: IndianRupee,
    },
    {
      label: 'Live Occupancy',
      value: `${occupancyRate}%`,
      sub: `${occupiedPhysical} of ${totalPhysicalRooms} rooms occupied`,
      icon: BedDouble,
    },
    {
      label: 'Guests In-House',
      value: String(inHouseCount),
      sub: `${pendingCount} pending approvals`,
      icon: Users,
    },
    {
      label: 'Total Reservations',
      value: String(activeBookings.length),
      sub: 'Direct Web + Walk-In',
      icon: TrendingUp,
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">Live Analytics</span>
        <h1 className="font-display text-3xl font-bold text-slate-900 mt-2">Hotel Operations Overview</h1>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="glass-panel card-lift rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{kpi.label}</span>
              <div
                className="w-9 h-9 rounded-2xl flex items-center justify-center text-white"
                style={{ background: 'var(--brand-primary)' }}
              >
                <kpi.icon className="w-4 h-4" />
              </div>
            </div>
            <p className="font-mono-num text-2xl font-bold text-slate-900">{kpi.value}</p>
            <p className="text-[11px] text-slate-500">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 min-w-0 glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">Revenue Trend (6 Months)</h2>
              <p className="text-xs text-slate-500">Monthly booking revenue across direct &amp; walk-in stays</p>
            </div>
          </div>
          <div className="h-56 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={REVENUE_CHART_DATA}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1e3a8a" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#1e3a8a" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="revenue" stroke="#1e3a8a" strokeWidth={2.5} fill="url(#revGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 min-w-0 glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">Suite Demand</h2>
            <p className="text-xs text-slate-500">Active reservations by category</p>
          </div>
          <div className="h-56 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={roomPopularity}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="bookings" fill="#ca8a04" radius={[10, 10, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Bookings Desk */}
      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <CalendarCheck className="w-5 h-5 text-slate-700" />
          <h2 className="font-display text-xl font-bold text-slate-900">Recent Reservations Activity</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500 uppercase">
                <th className="py-2.5">Ref</th>
                <th className="py-2.5">Guest</th>
                <th className="py-2.5">Suite / Room</th>
                <th className="py-2.5">Stay Dates</th>
                <th className="py-2.5">Status</th>
                <th className="py-2.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.slice(0, 6).map((b) => (
                <tr key={b.id}>
                  <td className="py-3 font-mono-num font-bold text-slate-800">{b.id}</td>
                  <td className="py-3 font-medium text-slate-900">{b.guestName}</td>
                  <td className="py-3 text-slate-600">
                    {b.roomName} {b.assignedRoomNumber ? `(#${b.assignedRoomNumber})` : ''}
                  </td>
                  <td className="py-3 text-slate-600">
                    {b.checkIn} → {b.checkOut}
                  </td>
                  <td className="py-3">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-800">
                      {b.status}
                    </span>
                  </td>
                  <td className="py-3 text-right font-mono-num font-bold text-slate-900">
                    {formatMoney(b.totalAmount, settings)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
