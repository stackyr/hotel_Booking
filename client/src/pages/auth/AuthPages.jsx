import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Lock,
  Mail,
  User,
  Phone,
  ArrowRight,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Check,
  Loader2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

function AuthSplitShell({ imageUrl, badgeText, title, subtitle, children }) {
  const { settings } = useApp();

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-3 sm:py-6 lg:py-8">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="glass-panel no-hover-card rounded-3xl sm:rounded-[2rem] overflow-hidden grid md:grid-cols-12 shadow-2xl"
      >
        {/* Mobile Hotel Hero Banner (< md) */}
        <div className="md:hidden relative h-36 sm:h-44 flex flex-col justify-between p-4 text-white">
          <img
            src={imageUrl || settings.heroImage}
            alt={settings.hotelName}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/25" />
          <div className="relative z-10 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-white/15 border border-white/20 text-amber-200 backdrop-blur-sm">
              <Sparkles className="w-3 h-3" />
              {settings.hotelName}
            </span>
          </div>
          <div className="relative z-10">
            <p className="text-[10px] uppercase tracking-widest text-amber-300 font-semibold">
              {settings.tagline}
            </p>
            <p className="font-display text-lg font-bold leading-snug">
              Curated coastal luxury &amp; direct booking.
            </p>
          </div>
        </div>

        {/* Tablet & Desktop Left Hotel Showcase Column (>= md) */}
        <div className="md:col-span-5 lg:col-span-6 relative hidden md:flex flex-col justify-between p-6 lg:p-8 text-white min-h-[480px] lg:min-h-[540px]">
          <img
            src={imageUrl || settings.heroImage}
            alt={settings.hotelName}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/45 to-slate-950/30" />

          <div className="relative z-10 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white/15 border border-white/20 text-amber-200">
              <Sparkles className="w-3.5 h-3.5" />
              {settings.hotelName}
            </span>
          </div>

          <div className="relative z-10 space-y-4">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-widest text-amber-300 font-semibold">
                {settings.tagline}
              </p>
              <h2 className="font-display text-2xl lg:text-3xl font-bold leading-tight">
                Curated coastal luxury, effortless direct reservations.
              </h2>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {['Best Direct Rates', 'Instant GST Invoice', '24/7 Concierge'].map((perk) => (
                <span
                  key={perk}
                  className="inline-flex items-center gap-1 px-2.5 lg:px-3 py-1 rounded-full text-[10px] lg:text-[11px] font-medium bg-white/12 border border-white/15 text-white/95"
                >
                  <Check className="w-3 h-3 text-emerald-300" /> {perk}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right Compact Auth Form Column */}
        <div className="md:col-span-7 lg:col-span-6 p-5 sm:p-7 lg:p-8 flex flex-col justify-center space-y-4 bg-white/85">
          <div>
            <span className="accent-pill text-[11px] font-semibold px-3 py-1 rounded-full">
              {badgeText}
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-2.5">
              {title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">{subtitle}</p>
          </div>
          {children}
        </div>
      </motion.div>
    </div>
  );
}

export function LoginPage() {
  const { login, loginAsRole, loginWithGoogleDemo, devProviders, featureFlags, settings } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpMode, setOtpMode] = useState(false);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [quickRoleLoading, setQuickRoleLoading] = useState('');
  const [error, setError] = useState('');

  const showDemoSwitcher = Boolean(featureFlags?.enableDemoRoleSwitcher);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (otpMode) {
        setError('SMS OTP verification requires live SMS provider configuration.');
        return;
      }
      const res = await login(email, password);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (res.user.role === 'DEVELOPER') navigate('/dev-console');
      else if (res.user.role === 'ADMIN' || res.user.role === 'STAFF') navigate('/admin');
      else navigate('/account/bookings');
    } finally {
      setSubmitting(false);
    }
  };

  const quickRoleSwitch = async (role, target) => {
    if (quickRoleLoading || submitting) return;
    setQuickRoleLoading(role);
    try {
      const u = await loginAsRole(role);
      if (u) navigate(target);
    } finally {
      setQuickRoleLoading('');
    }
  };

  return (
    <AuthSplitShell
      imageUrl={settings.heroImage}
      badgeText="Secure Production Auth"
      title={`Welcome to ${settings.shortName}`}
      subtitle="Sign in to manage reservations, GST invoices, or hotel operations."
    >
      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {devProviders?.oauth?.googleEnabled && (
        <>
          <button
            type="button"
            onClick={async () => {
              const gEmail = window.prompt('Enter your Google account email for OAuth sign-in:');
              if (!gEmail) return;
              const res = await loginWithGoogleDemo(gEmail, gEmail.split('@')[0]);
              if (res.ok) navigate('/account/bookings');
              else setError(res.error);
            }}
            className="w-full py-2.5 px-4 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 flex items-center justify-center gap-2.5 text-xs font-semibold text-slate-800 shadow-sm transition cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.9 3.5 14.7 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c6.9 0 9.1-4.8 9.1-7.3 0-.5 0-.9-.1-1.3H12z" />
            </svg>
            Continue with Google OAuth 2.0
          </button>

          <div className="relative flex items-center justify-center">
            <span className="h-px bg-slate-200 w-full" />
            <span className="px-3 text-[11px] text-slate-400 bg-transparent shrink-0">
              {otpMode ? 'Phone OTP Login' : 'or sign in with email'}
            </span>
            <span className="h-px bg-slate-200 w-full" />
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        {!otpMode ? (
          <>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  placeholder="you@example.com"
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <label className="text-[11px] font-semibold text-slate-700">Password</label>
                <Link to="/forgot-password" className="text-[11px] font-medium text-blue-700 hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Phone Number</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98300 00000"
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs sm:text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">6-Digit SMS OTP</label>
              <input
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="Enter 6-digit OTP"
                className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-mono-num tracking-widest"
              />
            </div>
          </>
        )}

        <button
          type="submit"
          disabled={submitting || Boolean(quickRoleLoading)}
          className="w-full py-3 rounded-full text-xs sm:text-sm font-semibold brand-btn flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65 disabled:cursor-wait"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Logging in...
            </>
          ) : (
            <>
              {otpMode ? 'Verify OTP & Sign In' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          New guest?{' '}
          <Link to="/register" className="font-semibold text-slate-900 hover:underline">
            Create account
          </Link>
        </span>
        {devProviders?.sms?.isEnabled && devProviders?.oauth?.phoneOtpEnabled && (
          <button
            type="button"
            onClick={() => setOtpMode((v) => !v)}
            className="text-[11px] font-semibold text-slate-700 hover:text-slate-950 flex items-center gap-1 cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5" />
            {otpMode ? 'Use Email' : 'Use OTP'}
          </button>
        )}
      </div>

      {/* Compact Quick Demo Switcher Row (controlled from Super-Admin Feature Switchboard) */}
      {showDemoSwitcher && (
        <div className="pt-3 border-t border-slate-200/80 space-y-2">
          <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
            Quick Demo Login (Toggleable in Dev Mode)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              disabled={Boolean(quickRoleLoading) || submitting}
              onClick={() => quickRoleSwitch('GUEST', '/account/bookings')}
              className="py-2 px-2 rounded-xl text-[11px] font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/70 flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
            >
              {quickRoleLoading === 'GUEST' && <Loader2 className="w-3 h-3 animate-spin" />}
              Guest
            </button>
            {featureFlags.enableStaffRole && (
              <button
                type="button"
                disabled={Boolean(quickRoleLoading) || submitting}
                onClick={() => quickRoleSwitch('STAFF', '/admin')}
                className="py-2 px-2 rounded-xl text-[11px] font-semibold bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200/70 flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
              >
                {quickRoleLoading === 'STAFF' && <Loader2 className="w-3 h-3 animate-spin" />}
                Staff
              </button>
            )}
            <button
              type="button"
              disabled={Boolean(quickRoleLoading) || submitting}
              onClick={() => quickRoleSwitch('ADMIN', '/admin')}
              className="py-2 px-2 rounded-xl text-[11px] font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200/70 flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
            >
              {quickRoleLoading === 'ADMIN' && <Loader2 className="w-3 h-3 animate-spin" />}
              Admin
            </button>
            <button
              type="button"
              disabled={Boolean(quickRoleLoading) || submitting}
              onClick={() => quickRoleSwitch('DEVELOPER', '/dev-console')}
              className="py-2 px-2 rounded-xl text-[11px] font-bold bg-slate-900 hover:bg-slate-800 text-amber-300 flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
            >
              {quickRoleLoading === 'DEVELOPER' ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <ShieldCheck className="w-3 h-3" />
              )}{' '}
              Dev
            </button>
          </div>
        </div>
      )}
    </AuthSplitShell>
  );
}

export function RegisterPage() {
  const { register } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await register(form);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      navigate('/account/bookings');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitShell
      imageUrl="/images/ocean-villa.jpg"
      badgeText="Guest Membership"
      title="Create Guest Account"
      subtitle="Join for faster checkouts, member offers, and instant GST invoices."
    >
      {error && <div className="rounded-2xl bg-rose-50 text-rose-700 text-xs p-3">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Full Name</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full pl-9 pr-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs"
                placeholder="Rohan Sen"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Phone Number</label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full pl-9 pr-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs"
                placeholder="+91 98300 11223"
              />
            </div>
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">Email Address</label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs"
              placeholder="rohan@example.com"
            />
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">Password (min 8 chars)</label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs"
              placeholder="Min 8 strong characters"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 rounded-full text-xs sm:text-sm font-semibold brand-btn cursor-pointer disabled:opacity-60"
        >
          {submitting ? 'Creating Account...' : 'Create Account'}
        </button>
      </form>
      <p className="text-center text-xs text-slate-500">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-slate-900 hover:underline">
          Sign in
        </Link>
      </p>
    </AuthSplitShell>
  );
}

export function ForgotPasswordPage() {
  const { requestPasswordReset } = useApp();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await requestPasswordReset(email);
      if (res.ok) setSent(true);
      else setError(res.error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitShell
      imageUrl="/images/royal-suite.jpg"
      badgeText="Account Recovery"
      title="Reset Password"
      subtitle="Receive a SHA-256 encrypted 15-minute reset link via email."
    >
      {error && <div className="rounded-2xl bg-rose-50 text-rose-700 text-xs p-3">{error}</div>}
      {sent ? (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 space-y-2">
          <p className="font-semibold">Reset Link Dispatched</p>
          <p className="text-xs">
            If an account exists for {email}, a secure reset link has been sent via the active Email Adapter.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-4 py-3 rounded-2xl bg-white border border-slate-200 text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-full text-sm font-semibold brand-btn cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Sending Reset Link...' : 'Send Reset Link'}
          </button>
        </form>
      )}
      <Link to="/login" className="text-center text-xs font-semibold text-slate-700 hover:underline">
        Back to Sign In
      </Link>
    </AuthSplitShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { resetPasswordWithToken } = useApp();
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const token = params.get('token') || '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await resetPasswordWithToken(token, newPassword);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      navigate('/login');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitShell
      imageUrl="/images/deluxe-marble.jpg"
      badgeText="Security Update"
      title="Set New Password"
      subtitle="All existing sessions will be rotated automatically upon saving."
    >
      {error && <div className="rounded-2xl bg-rose-50 text-rose-700 text-xs p-3">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          type="password"
          required
          minLength={8}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="New strong password (min 8 chars)"
          className="w-full px-4 py-3 rounded-2xl bg-white border border-slate-200 text-sm"
        />
        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 rounded-full text-sm font-semibold brand-btn cursor-pointer disabled:opacity-60"
        >
          {submitting ? 'Updating Password...' : 'Update Password'}
        </button>
      </form>
    </AuthSplitShell>
  );
}
