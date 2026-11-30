import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ShieldAlert,
  Lock,
  Unlock,
  Database,
  Cloud,
  Mail,
  MessageSquare,
  CreditCard,
  KeyRound,
  Sliders,
  Activity,
  Download,
  CheckCircle2,
  ArrowLeft,
  Eye,
  EyeOff,
  Copy,
  Save,
  AlertTriangle,
  RefreshCw,
  Server,
  Cpu,
  Bug,
  CheckCheck,
  Loader2,
  LogOut,
  Radar,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FEATURE_FLAG_META } from '../../data/defaultState';
import PendingOverlay from '../../components/PendingOverlay';

const STATUS_STYLES = {
  HEALTHY: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  WARNING: 'bg-amber-50 text-amber-800 border-amber-200',
  ERROR: 'bg-rose-50 text-rose-700 border-rose-200',
  DISABLED: 'bg-slate-100 text-slate-500 border-slate-200',
};

const DIAGNOSTIC_STEPS = [
  { key: 'api', label: 'Express API & Feature Gate Engine', scanText: 'Scanning Helmet, CORS, Mongo-Sanitize, Zod & RBAC routes...' },
  { key: 'database', label: 'MongoDB Database & Atomic Locks', scanText: 'Pinging WiredTiger database & checking RoomDateLock unique indexes...' },
  { key: 'auth', label: 'Bcrypt-12, JWT & TOTP 2FA Core', scanText: 'Verifying Bcrypt-12 hashes, Refresh rotation & Step-Up tokens...' },
  { key: 'vault', label: 'AES-256-GCM Secret Vault Integrity', scanText: 'Running 256-bit Master Key cipher/decipher roundtrip test...' },
  { key: 'storage', label: 'Cloud Storage Adapter', scanText: 'Probing Cloud Storage bucket & encrypted secret keys...' },
  { key: 'email', label: 'Email Notification Provider', scanText: 'Checking Email API / SMTP configuration & trigger rules...' },
  { key: 'sms', label: 'SMS / OTP Gateway', scanText: 'Inspecting SMS Gateway DLT & Sender ID credentials...' },
  { key: 'payment', label: 'Payment Gateway & Webhooks', scanText: 'Validating Razorpay / Stripe keys & HMAC webhook secrets...' },
  { key: 'oauth', label: 'Google OAuth 2.0 & Sessions', scanText: 'Checking Google Client ID, Secret & OAuth callback URI...' },
];

export default function DevConsolePage() {
  const {
    currentUser,
    login,
    isDevUnlocked,
    unlockDevStepUp,
    demoUnlockDev,
    lockDevStepUp,
    logout,
    isLoggingOut,
    featureFlags,
    toggleFeatureFlag,
    devProviders,
    updateDevProvider,
    testDevProvider,
    downloadDevBackup,
    probeSingleDiagnostic,
    resolveSystemError,
    resolveAllErrors,
    triggerTestError,
    changeDevPassword,
    changeAdminPasswordFromDev,
    devAdminUsers,
    devSecurity,
    diagnostics,
    errorLogs,
    auditLogs,
    dbHealth,
    isActionPending,
    notify,
  } = useApp();

  const navigate = useNavigate();
  const [tab, setTab] = useState('diagnostics');
  const [stepPass, setStepPass] = useState('');
  const [totp, setTotp] = useState('');
  const [unlockErr, setUnlockErr] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [demoUnlocking, setDemoUnlocking] = useState(false);
  const [secretInputs, setSecretInputs] = useState({});
  const [draftOverrides, setDraftOverrides] = useState({});
  const [revealField, setRevealField] = useState({});
  const [runningDiag, setRunningDiag] = useState(false);
  const [scanState, setScanState] = useState({ visible: false, currentIndex: -1, steps: [] });
  const [devNewPass, setDevNewPass] = useState('');
  const [devConfirmPass, setDevConfirmPass] = useState('');
  const [devPassTotp, setDevPassTotp] = useState('');
  const [showDevPass, setShowDevPass] = useState(false);
  const [showTotpSecret, setShowTotpSecret] = useState(false);
  const [devPassError, setDevPassError] = useState('');
  const [adminPassDrafts, setAdminPassDrafts] = useState({});
  const [adminPassVisible, setAdminPassVisible] = useState({});
  const [devLoginEmail, setDevLoginEmail] = useState('dev@aurelia-agency.io');
  const [devLoginPass, setDevLoginPass] = useState('');
  const [devLoginErr, setDevLoginErr] = useState('');
  const [devLoggingIn, setDevLoggingIn] = useState(false);

  if (!currentUser) {
    if (!devProviders?.system?.maintenanceMode) {
      return <Navigate to="/login" replace />;
    }
    return (
      <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-slate-950">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setDevLoginErr('');
            setDevLoggingIn(true);
            try {
              const res = await login(devLoginEmail.trim(), devLoginPass);
              if (!res.ok) {
                setDevLoginErr(res.error);
              } else if (res.user?.role !== 'DEVELOPER') {
                setDevLoginErr('Only Developer accounts can access /dev-console during Maintenance Mode.');
              }
            } finally {
              setDevLoggingIn(false);
            }
          }}
          className="glass-panel no-hover-card rounded-3xl p-6 sm:p-8 max-w-md w-full space-y-5 bg-white"
        >
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-2xl text-white flex items-center justify-center shadow-md shrink-0"
              style={{ background: 'var(--brand-primary)' }}
            >
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-800">
                Maintenance Active
              </span>
              <h1 className="font-display text-xl font-bold text-slate-900 mt-0.5">Developer Sign In</h1>
            </div>
          </div>

          {devLoginErr && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {devLoginErr}
            </div>
          )}

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Developer Email</label>
              <input
                type="email"
                required
                value={devLoginEmail}
                onChange={(e) => setDevLoginEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-slate-900"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Developer Password</label>
              <input
                type="password"
                required
                value={devLoginPass}
                onChange={(e) => setDevLoginPass(e.target.value)}
                placeholder="Enter Developer password"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-slate-900"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={devLoggingIn}
            className="w-full py-3 rounded-full text-xs font-bold brand-btn flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {devLoggingIn && <Loader2 className="w-4 h-4 animate-spin" />}
            {devLoggingIn ? 'Signing In...' : 'Sign In to Developer Console'}
          </button>
        </form>
      </div>
    );
  }

  if (currentUser.role !== 'DEVELOPER') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="glass-panel rounded-3xl p-8 max-w-md w-full text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900">403 — Developer Vault Forbidden</h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            Strictly isolated from Client Admins, Staff, and Guests.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link to="/login" className="px-5 py-2.5 rounded-full text-xs font-semibold brand-btn">
              Developer Sign In
            </Link>
            <Link to="/" className="px-5 py-2.5 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-700">
              Exit
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!isDevUnlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (unlocking || demoUnlocking) return;
            setUnlockErr('');
            setUnlocking(true);
            try {
              const res = await unlockDevStepUp(stepPass, totp.trim());
              if (!res.ok) setUnlockErr(res.error);
            } finally {
              setUnlocking(false);
            }
          }}
          className="glass-panel no-hover-card rounded-3xl p-8 max-w-md w-full space-y-6"
        >
          <div className="flex items-center gap-3.5">
            <div
              className="w-12 h-12 rounded-2xl text-white flex items-center justify-center shadow-md"
              style={{ background: 'var(--brand-primary)' }}
            >
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">Super-Admin Vault</h1>
              <p className="text-xs text-slate-500">Step-Up 2FA Required • Password + TOTP</p>
            </div>
          </div>

          {unlockErr && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {unlockErr}
            </div>
          )}

          <div className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">Developer Password</label>
              <input
                type="password"
                required
                value={stepPass}
                onChange={(e) => setStepPass(e.target.value)}
                placeholder="Enter Developer password"
                className="w-full px-4 py-3 rounded-2xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/25"
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">6-Digit TOTP Authenticator Code</label>
              <input
                type="text"
                inputMode="numeric"
                required
                maxLength={6}
                value={totp}
                onChange={(e) => setTotp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full px-4 py-3 rounded-2xl bg-white border border-slate-200 text-slate-900 font-mono-num tracking-[0.35em] text-center text-base focus:outline-none focus:ring-2 focus:ring-blue-500/25"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={unlocking || demoUnlocking}
            className="w-full py-3.5 rounded-full text-xs font-bold brand-btn flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65 disabled:cursor-wait"
          >
            {unlocking ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Verifying 2FA &amp; Loading Vault...
              </>
            ) : (
              <>
                <Unlock className="w-4 h-4" /> Unlock Command Center
              </>
            )}
          </button>

          {featureFlags?.enableDemoRoleSwitcher && (
            <button
              type="button"
              disabled={unlocking || demoUnlocking}
              onClick={async () => {
                setUnlockErr('');
                setDemoUnlocking(true);
                try {
                  const res = await demoUnlockDev();
                  if (!res.ok) setUnlockErr(res.error);
                } finally {
                  setDemoUnlocking(false);
                }
              }}
              className="w-full py-2.5 rounded-full text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-65"
            >
              {demoUnlocking ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Unlocking Vault...
                </>
              ) : (
                '1-Click Demo Vault Unlock (Demo ON)'
              )}
            </button>
          )}

          <Link to="/" className="block text-center text-xs text-slate-500 hover:text-slate-900 font-medium">
            Return to Hotel Storefront
          </Link>
        </form>
      </div>
    );
  }

  const getVal = (cat, field, fallback = '') =>
    draftOverrides[cat]?.[field] !== undefined
      ? draftOverrides[cat][field]
      : devProviders[cat]?.[field] ?? fallback;

  const setVal = (cat, field, val) =>
    setDraftOverrides((prev) => ({
      ...prev,
      [cat]: { ...(prev[cat] || {}), [field]: val },
    }));

  const saveCategory = async (cat, publicFields, secretKeys = []) => {
    const publicConfig = {};
    for (const f of publicFields) {
      publicConfig[f] = getVal(cat, f);
    }
    const secrets = {};
    for (const sk of secretKeys) {
      const inputKey = `${cat}.${sk}`;
      if (secretInputs[inputKey]?.trim()) {
        secrets[sk] = secretInputs[inputKey].trim();
      }
    }
    await updateDevProvider(cat, {
      provider: getVal(cat, 'provider'),
      isEnabled: Boolean(getVal(cat, 'isEnabled', true)),
      publicConfig,
      secrets,
    });
    const nextSecrets = { ...secretInputs };
    for (const sk of secretKeys) delete nextSecrets[`${cat}.${sk}`];
    setSecretInputs(nextSecrets);
  };

  const toggleReveal = (key) => setRevealField((prev) => ({ ...prev, [key]: !prev[key] }));
  const copyText = (text, label) => {
    navigator.clipboard?.writeText(text);
    notify(`${label} copied to clipboard`);
  };

  const handleRunDiagnostics = async () => {
    if (runningDiag) return;
    setTab('diagnostics');
    setRunningDiag(true);

    const initialSteps = DIAGNOSTIC_STEPS.map((s) => ({
      ...s,
      phase: 'pending',
      result: null,
    }));
    setScanState({ visible: true, currentIndex: 0, steps: initialSteps });

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    for (let i = 0; i < DIAGNOSTIC_STEPS.length; i += 1) {
      const step = DIAGNOSTIC_STEPS[i];
      setScanState((prev) => ({
        ...prev,
        currentIndex: i,
        steps: prev.steps.map((st, idx) => (idx === i ? { ...st, phase: 'scanning' } : st)),
      }));

      try {
        const [probeRes] = await Promise.all([probeSingleDiagnostic(step.key), sleep(420)]);
        setScanState((prev) => ({
          ...prev,
          steps: prev.steps.map((st, idx) =>
            idx === i ? { ...st, phase: 'done', result: probeRes } : st
          ),
        }));
      } catch (err) {
        setScanState((prev) => ({
          ...prev,
          steps: prev.steps.map((st, idx) =>
            idx === i
              ? {
                  ...st,
                  phase: 'done',
                  result: { status: 'ERROR', latencyMs: 0, detail: err.message || 'Probe failed' },
                }
              : st
          ),
        }));
      }
    }

    setRunningDiag(false);
    notify('Sequential full-stack diagnostics scan complete');
  };

  const unresolvedErrors = (errorLogs || []).filter((e) => !e.resolved);
  const tel = diagnostics?.telemetry || {};

  const renderSecretField = ({ id, label, placeholder, currentMasked }) => (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-slate-700 font-semibold">{label}</label>
        <span className="font-mono-num text-[11px] text-amber-700 font-semibold">
          Vault: {currentMasked || 'Not configured'}
        </span>
      </div>
      <div className="relative">
        <input
          type={revealField[id] ? 'text' : 'password'}
          value={secretInputs[id] || ''}
          onChange={(e) => setSecretInputs({ ...secretInputs, [id]: e.target.value })}
          placeholder={placeholder}
          className="w-full pl-3.5 pr-10 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-mono-num focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />
        <button
          type="button"
          onClick={() => toggleReveal(id)}
          className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          {revealField[id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );

  const navItems = [
    {
      id: 'diagnostics',
      label: 'Diagnostics & Errors',
      icon: Activity,
      badge: unresolvedErrors.length > 0 ? unresolvedErrors.length : null,
    },
    { id: 'providers', label: 'API Vault & Services', icon: KeyRound },
    { id: 'features', label: 'Feature Switchboard', icon: Sliders },
    { id: 'security', label: 'Security & Passwords', icon: ShieldCheck },
    { id: 'system', label: 'System & Audit Logs', icon: Server },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Light Modern Left Sidebar (Desktop) */}
      <aside className="hidden lg:block lg:w-72 lg:shrink-0 lg:p-5">
        <div className="glass-panel no-hover-card rounded-3xl p-5 h-full flex flex-col justify-between space-y-6 sticky top-5 max-h-[calc(100vh-2.5rem)] overflow-y-auto">
          <div className="space-y-6">
            <div className="flex items-center gap-3 px-1">
              <div
                className="w-10 h-10 rounded-2xl text-white flex items-center justify-center shadow-md shrink-0"
                style={{ background: 'var(--brand-primary)' }}
              >
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="accent-pill text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">
                  Super-Admin
                </span>
                <h1 className="font-display text-lg font-bold text-slate-900 truncate mt-0.5">
                  Developer Console
                </h1>
              </div>
            </div>

            <nav className="space-y-1.5">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-xs font-semibold transition cursor-pointer ${
                    tab === item.id
                      ? 'bg-slate-900 text-white shadow-md'
                      : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100/80'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <item.icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.badge && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white animate-pulse">
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </div>

          <div className="space-y-2 pt-4 border-t border-slate-200/80 text-xs">
            <Link
              to="/admin"
              className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200/70 text-slate-800 font-semibold transition"
            >
              Client Admin Panel
              <ArrowLeft className="w-3.5 h-3.5 rotate-180" />
            </Link>
            <Link
              to="/"
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-slate-600 hover:text-slate-950 hover:bg-slate-100/70 font-semibold transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Public Storefront
            </Link>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={lockDevStepUp}
                className="py-2.5 rounded-2xl bg-rose-50 text-rose-700 border border-rose-200 font-semibold cursor-pointer flex items-center justify-center gap-1 hover:bg-rose-100"
              >
                <Lock className="w-3.5 h-3.5" /> Lock
              </button>
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => logout(() => navigate('/login', { replace: true }))}
                className="py-2.5 rounded-2xl bg-white border border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 font-semibold cursor-pointer flex items-center justify-center gap-1.5 transition disabled:opacity-65"
              >
                {isLoggingOut ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" /> Out...
                  </>
                ) : (
                  <>
                    <LogOut className="w-3.5 h-3.5" /> Sign Out
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Light Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Health & Action Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3.5 sm:px-8 py-3 flex flex-col gap-2.5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {unresolvedErrors.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setTab('diagnostics')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 animate-pulse cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{unresolvedErrors.length} Active Error Flag{unresolvedErrors.length > 1 ? 's' : ''}</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>All Systems Healthy • 0 Errors</span>
                </span>
              )}
              <span className="hidden md:inline-block text-xs text-slate-500">
                Client: <span className="font-mono-num font-semibold text-slate-700">{devProviders.system?.clientId || 'CLIENT-001'}</span> • Last probe: {diagnostics?.checkedAt || 'Just now'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={handleRunDiagnostics}
                disabled={runningDiag}
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full text-[11px] sm:text-xs font-semibold brand-btn cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${runningDiag ? 'animate-spin' : ''}`} />
                {runningDiag ? 'Probing...' : 'Run Full Diagnostics'}
              </button>
              <Link
                to="/admin"
                className="lg:hidden px-2.5 py-1.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-800"
              >
                Admin
              </Link>
              <Link
                to="/"
                className="lg:hidden px-2.5 py-1.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-800"
              >
                Site
              </Link>
              <button
                type="button"
                onClick={lockDevStepUp}
                className="lg:hidden px-2.5 py-1.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200"
              >
                Lock
              </button>
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => logout(() => navigate('/login', { replace: true }))}
                className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold bg-white text-slate-700 border border-slate-200 disabled:opacity-60"
                title="Sign Out"
              >
                {isLoggingOut ? <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" /> : <LogOut className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isLoggingOut ? 'Logging out...' : 'Sign Out'}</span>
              </button>
            </div>
          </div>

          {/* Mobile & Tablet Horizontal Tab Bar */}
          <div className="lg:hidden w-full flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer flex items-center gap-1.5 shrink-0 ${
                  tab === item.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                <item.icon className="w-3.5 h-3.5" />
                {item.label}
                {item.badge && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-500 text-white">{item.badge}</span>
                )}
              </button>
            ))}
          </div>
        </header>

        <div className="p-3.5 sm:p-6 lg:p-8 max-w-6xl w-full min-w-0 mx-auto space-y-6 sm:space-y-8 overflow-x-hidden">
          {/* TAB 1: Diagnostics, Health & Error Flagging */}
          {tab === 'diagnostics' && (
            <div className="space-y-8">
              {/* Telemetry Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
                {[
                  {
                    label: 'MongoDB Latency',
                    value: `${tel.dbLatencyMs ?? 1} ms`,
                    sub: dbHealth.status || 'CONNECTED',
                    icon: Database,
                    accent: 'text-emerald-700 bg-emerald-50',
                  },
                  {
                    label: 'Server Memory (RSS)',
                    value: `${tel.memoryUsedMb ?? 0} MB`,
                    sub: `Heap: ${tel.heapUsedMb ?? 0} MB • ${tel.nodeVersion || 'Node'}`,
                    icon: Cpu,
                    accent: 'text-sky-700 bg-sky-50',
                  },
                  {
                    label: 'Process Uptime',
                    value: `${tel.uptimeSeconds ?? 0}s`,
                    sub: `${tel.counts?.bookings ?? 0} bookings • ${tel.counts?.rooms ?? 0} suites`,
                    icon: Server,
                    accent: 'text-indigo-700 bg-indigo-50',
                  },
                  {
                    label: 'Active Error Flags',
                    value: String(unresolvedErrors.length),
                    sub: unresolvedErrors.length > 0 ? 'Action required below' : 'Zero unresolved issues',
                    icon: Bug,
                    accent: unresolvedErrors.length > 0 ? 'text-rose-700 bg-rose-50' : 'text-emerald-700 bg-emerald-50',
                  },
                ].map((c) => (
                  <div key={c.label} className="glass-panel card-lift rounded-3xl p-5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">{c.label}</span>
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${c.accent}`}>
                        <c.icon className="w-4 h-4" />
                      </div>
                    </div>
                    <p className="font-mono-num text-2xl font-bold text-slate-900">{c.value}</p>
                    <p className="text-[11px] text-slate-500">{c.sub}</p>
                  </div>
                ))}
              </div>

              {/* Animated Sequential Live Scanner Panel */}
              <AnimatePresence>
                {scanState.visible && (
                  <motion.div
                    initial={{ opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    className="glass-panel rounded-3xl p-4 sm:p-6 space-y-4 sm:space-y-5 border-2 border-blue-200/80 min-w-0"
                  >
                    {(() => {
                      const total = scanState.steps.length || 1;
                      const doneCount = scanState.steps.filter((s) => s.phase === 'done').length;
                      const pct = Math.round((doneCount / total) * 100);
                      const activeStep = scanState.steps.find((s) => s.phase === 'scanning');
                      return (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-blue-50 text-blue-800 flex items-center justify-center shrink-0">
                                {runningDiag ? (
                                  <Loader2 className="w-5 h-5 animate-spin" />
                                ) : (
                                  <Radar className="w-5 h-5 text-emerald-600" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 leading-snug">
                                  {runningDiag
                                    ? `Scanning [${Math.min(doneCount + 1, total)}/${total}]: ${activeStep?.label || ''}`
                                    : `Diagnostics Scan Complete (${doneCount}/${total} Modules Verified)`}
                                </h3>
                                <p className="text-[11px] sm:text-xs text-slate-500">
                                  {runningDiag
                                    ? activeStep?.scanText
                                    : 'All backend routes, security ciphers, MongoDB indexes, and service adapters probed.'}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                              <span className="font-mono-num text-sm font-bold text-slate-900">{pct}%</span>
                              {!runningDiag && (
                                <button
                                  type="button"
                                  onClick={() => setScanState((p) => ({ ...p, visible: false }))}
                                  className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                                >
                                  Dismiss
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <motion.div
                              className="h-full rounded-full"
                              style={{ background: 'linear-gradient(90deg, var(--brand-primary), var(--brand-accent))' }}
                              initial={{ width: '0%' }}
                              animate={{ width: `${pct}%` }}
                              transition={{ duration: 0.35, ease: 'easeOut' }}
                            />
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 text-xs min-w-0">
                            {scanState.steps.map((st) => (
                              <motion.div
                                key={st.key}
                                layout
                                className={`p-3 rounded-2xl border transition flex items-start justify-between gap-2 min-w-0 ${
                                  st.phase === 'scanning'
                                    ? 'bg-blue-50/80 border-blue-300 shadow-sm'
                                    : st.phase === 'done'
                                      ? 'bg-white border-slate-200'
                                      : 'bg-slate-50/70 border-slate-200/60 opacity-60'
                                }`}
                              >
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <p className="font-semibold text-slate-900 truncate">{st.label}</p>
                                  <p className="text-[11px] text-slate-500 break-words sm:truncate">
                                    {st.phase === 'scanning'
                                      ? 'Probing live endpoint...'
                                      : st.phase === 'done'
                                        ? st.result?.detail
                                        : 'Queued for scan...'}
                                  </p>
                                </div>
                                <div className="shrink-0 flex flex-col items-end gap-1">
                                  {st.phase === 'scanning' ? (
                                    <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
                                  ) : st.phase === 'done' ? (
                                    <>
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                          STATUS_STYLES[st.result?.status] || STATUS_STYLES.DISABLED
                                        }`}
                                      >
                                        {st.result?.status}
                                      </span>
                                      <span className="font-mono-num text-[10px] text-slate-400">
                                        {st.result?.latencyMs ?? 0}ms
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-[10px] font-semibold text-slate-400">Queued</span>
                                  )}
                                </div>
                              </motion.div>
                            ))}
                          </div>
                        </>
                      );
                    })()}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Service & Infrastructure Health Probes */}
              <div className="glass-panel rounded-3xl p-4 sm:p-6 space-y-4 sm:space-y-5 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                      Backend, Database, Storage &amp; API Health Matrix
                    </h2>
                    <p className="text-xs text-slate-500">
                      Real-time probe of every infrastructure module and AES-256-GCM encrypted vault secret.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isActionPending('errors:test')}
                    onClick={() => triggerTestError('STORAGE')}
                    className="px-4 py-2 rounded-full text-[11px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {isActionPending('errors:test') && <Loader2 className="w-3 h-3 animate-spin" />}
                    {isActionPending('errors:test') ? 'Triggering...' : 'Simulate Test Error Flag'}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 text-xs min-w-0">
                  {(diagnostics?.checks || []).map((chk) => (
                    <div
                      key={chk.key}
                      className="minimal-tile p-4 rounded-2xl bg-white flex flex-col justify-between gap-3 min-w-0"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-bold text-slate-900">{chk.name}</p>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                            STATUS_STYLES[chk.status] || STATUS_STYLES.DISABLED
                          }`}
                        >
                          {chk.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">{chk.detail}</p>
                      <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400 pt-2 border-t border-slate-100">
                        <span>Module: {chk.key.toUpperCase()}</span>
                        <span>{chk.latencyMs} ms</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Error Flag Inspector */}
              <div className="glass-panel rounded-3xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-900 flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5 text-rose-600" />
                      Live Error Flag Monitor (Backend, API, DB &amp; Storage)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Any unhandled API exception, database disconnect, or adapter failure is flagged here automatically.
                    </p>
                  </div>
                  {unresolvedErrors.length > 0 && (
                    <button
                      type="button"
                      disabled={isActionPending('errors:all')}
                      onClick={resolveAllErrors}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer disabled:opacity-60"
                    >
                      {isActionPending('errors:all') ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCheck className="w-3.5 h-3.5" />
                      )}
                      {isActionPending('errors:all') ? 'Resolving All...' : 'Resolve All Flags'}
                    </button>
                  )}
                </div>

                {errorLogs.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200/70 text-center space-y-2">
                    <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                    <p className="text-sm font-semibold text-slate-900">No Errors Recorded</p>
                    <p className="text-xs text-slate-500">
                      All backend routes, MongoDB queries, and storage adapters are operating cleanly.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 text-xs">
                    {errorLogs.map((err) => {
                      const errBusy = isActionPending(`error:${err.id}`);
                      return (
                        <div
                          key={err.id}
                          className={`relative overflow-hidden p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                            err.resolved
                              ? 'bg-slate-50 border-slate-200/70 opacity-65'
                              : 'bg-rose-50/70 border-rose-200'
                          }`}
                        >
                          <PendingOverlay active={errBusy} label="Resolving flag..." />
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  err.resolved ? 'bg-slate-200 text-slate-600' : 'bg-rose-600 text-white'
                                }`}
                              >
                                {err.resolved ? 'RESOLVED' : err.severity}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono-num font-semibold text-[10px]">
                                {err.source}
                              </span>
                              <span className="font-mono-num text-[11px] text-slate-600">
                                {err.method} {err.path} ({err.statusCode})
                              </span>
                              <span className="text-[11px] text-slate-400">{err.createdAt}</span>
                            </div>
                            <p className="font-semibold text-slate-900">{err.message}</p>
                            {err.details && (
                              <p className="font-mono-num text-[11px] text-slate-600 break-all">{err.details}</p>
                            )}
                          </div>
                          {!err.resolved && (
                            <button
                              type="button"
                              disabled={errBusy}
                              onClick={() => resolveSystemError(err.id)}
                              className="px-4 py-2 rounded-full text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
                            >
                              {errBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                              {errBusy ? 'Resolving...' : 'Resolve Flag'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Encrypted API Vault */}
          {tab === 'providers' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 text-xs min-w-0">
              {/* 1. Database */}
              <div className="relative overflow-hidden glass-panel rounded-3xl p-4 sm:p-6 space-y-4 min-w-0">
                <PendingOverlay active={isActionPending('provider:database')} label="Saving DB Vault..." />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Database className="w-5 h-5 text-emerald-700" />
                    <h3 className="font-display text-lg font-bold text-slate-900">1. MongoDB &amp; Backups</h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                    {dbHealth.status || 'CONNECTED'}
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Database Host</label>
                    <select
                      value={getVal('database', 'provider', 'mongodb-atlas')}
                      onChange={(e) => setVal('database', 'provider', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-semibold"
                    >
                      <option value="mongodb-atlas">MongoDB Atlas</option>
                      <option value="mongodb-selfhosted">Self-Hosted MongoDB</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Auto Backup Cron</label>
                    <input
                      value={getVal('database', 'autoBackupCron', '0 4 * * *')}
                      onChange={(e) => setVal('database', 'autoBackupCron', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-mono-num"
                    />
                  </div>
                </div>
                {renderSecretField({
                  id: 'database.mongoUri',
                  label: 'Backup / Secondary MongoDB URI',
                  placeholder: 'mongodb+srv://...',
                  currentMasked: devProviders.database?.maskedSecrets?.mongoUri,
                })}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={downloadDevBackup}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Export JSON Snapshot
                  </button>
                  <button
                    type="button"
                    onClick={() => saveCategory('database', ['autoBackupCron', 'backupTarget'], ['mongoUri'])}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full brand-btn font-semibold cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Save DB Config
                  </button>
                </div>
              </div>

              {/* 2. Cloud Storage */}
              <div className="relative overflow-hidden glass-panel rounded-3xl p-4 sm:p-6 space-y-4 min-w-0">
                <PendingOverlay active={isActionPending('provider:storage') || isActionPending('provider-test:storage')} label="Updating Storage Vault..." />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Cloud className="w-5 h-5 text-sky-700" />
                    <h3 className="font-display text-lg font-bold text-slate-900">2. Cloud Storage Adapter</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDevProvider('storage', { isEnabled: !devProviders.storage?.isEnabled })
                    }
                    className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                      devProviders.storage?.isEnabled
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {devProviders.storage?.isEnabled ? 'ENABLED' : 'LOCAL ONLY'}
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Provider</label>
                    <select
                      value={getVal('storage', 'provider', 'cloudflare-r2')}
                      onChange={(e) => setVal('storage', 'provider', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-semibold"
                    >
                      <option value="cloudflare-r2">Cloudflare R2</option>
                      <option value="aws-s3">AWS S3</option>
                      <option value="cloudinary">Cloudinary</option>
                      <option value="local-disk">Local Disk</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Bucket Name</label>
                    <input
                      value={getVal('storage', 'bucket', '')}
                      onChange={(e) => setVal('storage', 'bucket', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Access Key ID</label>
                    <input
                      value={getVal('storage', 'accessKeyId', '')}
                      onChange={(e) => setVal('storage', 'accessKeyId', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Public CDN URL</label>
                    <input
                      value={getVal('storage', 'publicUrl', '')}
                      onChange={(e) => setVal('storage', 'publicUrl', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900"
                    />
                  </div>
                </div>
                {renderSecretField({
                  id: 'storage.secretKey',
                  label: 'Secret Access Key',
                  placeholder: 'Enter Storage Secret Key...',
                  currentMasked: devProviders.storage?.maskedSecrets?.secretKey,
                })}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => testDevProvider('storage')}
                    className="inline-flex items-center gap-1.5 text-sky-700 font-semibold hover:underline cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Test Upload
                  </button>
                  <button
                    type="button"
                    onClick={() => saveCategory('storage', ['bucket', 'accessKeyId', 'publicUrl'], ['secretKey'])}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full brand-btn font-semibold cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Save Storage Vault
                  </button>
                </div>
              </div>

              {/* 3. Email Provider */}
              <div className="relative overflow-hidden glass-panel rounded-3xl p-4 sm:p-6 space-y-4 min-w-0">
                <PendingOverlay active={isActionPending('provider:email') || isActionPending('provider-test:email')} label="Updating Email Vault..." />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Mail className="w-5 h-5 text-indigo-700" />
                    <h3 className="font-display text-lg font-bold text-slate-900">3. Email Provider</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateDevProvider('email', { isEnabled: !devProviders.email?.isEnabled })}
                    className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                      devProviders.email?.isEnabled
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {devProviders.email?.isEnabled ? 'ENABLED' : 'DISABLED'}
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Provider</label>
                    <select
                      value={getVal('email', 'provider', 'resend')}
                      onChange={(e) => setVal('email', 'provider', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-semibold"
                    >
                      <option value="resend">Resend API</option>
                      <option value="custom-smtp">Custom SMTP (Nodemailer)</option>
                      <option value="sendgrid">SendGrid</option>
                      <option value="amazon-ses">Amazon SES</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">From Name</label>
                    <input
                      value={getVal('email', 'fromName', '')}
                      onChange={(e) => setVal('email', 'fromName', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">From Email</label>
                    <input
                      value={getVal('email', 'fromEmail', '')}
                      onChange={(e) => setVal('email', 'fromEmail', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="sm:col-span-2">
                      <label className="block text-slate-600 font-semibold mb-1">SMTP Host</label>
                      <input
                        value={getVal('email', 'smtpHost', '')}
                        onChange={(e) => setVal('email', 'smtpHost', e.target.value)}
                        className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 font-semibold mb-1">Port</label>
                      <input
                        type="number"
                        value={getVal('email', 'smtpPort', 465)}
                        onChange={(e) => setVal('email', 'smtpPort', Number(e.target.value))}
                        className="w-full px-2.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-mono-num"
                      />
                    </div>
                  </div>
                </div>
                {renderSecretField({
                  id: 'email.apiKeyOrPass',
                  label: 'Email API Key / SMTP Password',
                  placeholder: 're_live_... or SMTP password',
                  currentMasked: devProviders.email?.maskedSecrets?.apiKeyOrPass,
                })}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => testDevProvider('email')}
                    className="inline-flex items-center gap-1.5 text-indigo-700 font-semibold hover:underline cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Send Test Email
                  </button>
                  <button
                    type="button"
                    onClick={() => saveCategory('email', ['fromName', 'fromEmail', 'smtpHost', 'smtpPort'], ['apiKeyOrPass'])}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full brand-btn font-semibold cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Save Email Vault
                  </button>
                </div>
              </div>

              {/* 4. SMS Gateway */}
              <div className="relative overflow-hidden glass-panel rounded-3xl p-4 sm:p-6 space-y-4 min-w-0">
                <PendingOverlay active={isActionPending('provider:sms') || isActionPending('provider-test:sms')} label="Updating SMS Vault..." />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <MessageSquare className="w-5 h-5 text-emerald-700" />
                    <h3 className="font-display text-lg font-bold text-slate-900">4. SMS / OTP Gateway</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateDevProvider('sms', { isEnabled: !devProviders.sms?.isEnabled })}
                    className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                      devProviders.sms?.isEnabled
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {devProviders.sms?.isEnabled ? 'ENABLED' : 'DISABLED'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Provider</label>
                    <select
                      value={getVal('sms', 'provider', 'msg91')}
                      onChange={(e) => setVal('sms', 'provider', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-semibold"
                    >
                      <option value="msg91">MSG91</option>
                      <option value="twilio">Twilio</option>
                      <option value="fast2sms">Fast2SMS</option>
                      <option value="vonage">Vonage</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Sender ID</label>
                    <input
                      value={getVal('sms', 'senderId', '')}
                      onChange={(e) => setVal('sms', 'senderId', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">DLT Template ID</label>
                    <input
                      value={getVal('sms', 'dltTemplateId', '')}
                      onChange={(e) => setVal('sms', 'dltTemplateId', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-mono-num"
                    />
                  </div>
                </div>
                {renderSecretField({
                  id: 'sms.apiKey',
                  label: 'SMS API Key / SID',
                  placeholder: 'Enter SMS API Key...',
                  currentMasked: devProviders.sms?.maskedSecrets?.apiKey,
                })}
                {renderSecretField({
                  id: 'sms.authSecret',
                  label: 'SMS Auth Secret',
                  placeholder: 'Enter Auth Secret...',
                  currentMasked: devProviders.sms?.maskedSecrets?.authSecret,
                })}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => testDevProvider('sms')}
                    className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold hover:underline cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Send Test SMS
                  </button>
                  <button
                    type="button"
                    onClick={() => saveCategory('sms', ['senderId', 'dltTemplateId'], ['apiKey', 'authSecret'])}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full brand-btn font-semibold cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Save SMS Vault
                  </button>
                </div>
              </div>

              {/* 5. Payment Gateway */}
              <div className="relative overflow-hidden glass-panel rounded-3xl p-4 sm:p-6 space-y-4 min-w-0">
                <PendingOverlay active={isActionPending('provider:payment')} label="Saving Payment Vault..." />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <CreditCard className="w-5 h-5 text-amber-700" />
                    <h3 className="font-display text-lg font-bold text-slate-900">5. Payment Gateway</h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 uppercase font-bold">
                    {getVal('payment', 'mode', 'live')}
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Gateway</label>
                    <select
                      value={getVal('payment', 'provider', 'razorpay')}
                      onChange={(e) => setVal('payment', 'provider', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-semibold"
                    >
                      <option value="razorpay">Razorpay</option>
                      <option value="stripe">Stripe</option>
                      <option value="pay_at_hotel">Pay at Hotel Only</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Mode</label>
                    <select
                      value={getVal('payment', 'mode', 'live')}
                      onChange={(e) => setVal('payment', 'mode', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-semibold"
                    >
                      <option value="live">Live Production</option>
                      <option value="sandbox">Sandbox</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Public Key</label>
                    <input
                      value={getVal('payment', 'publicKey', '')}
                      onChange={(e) => setVal('payment', 'publicKey', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Advance %</label>
                    <input
                      type="number"
                      min={5}
                      max={100}
                      value={getVal('payment', 'partialAdvancePercent', 25)}
                      onChange={(e) => setVal('payment', 'partialAdvancePercent', Number(e.target.value))}
                      className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-mono-num"
                    />
                  </div>
                </div>
                {renderSecretField({
                  id: 'payment.secretKey',
                  label: 'Gateway Secret Key',
                  placeholder: 'rzp_sec_... or sk_live_...',
                  currentMasked: devProviders.payment?.maskedSecrets?.secretKey,
                })}
                {renderSecretField({
                  id: 'payment.webhookSecret',
                  label: 'Webhook Signing Secret',
                  placeholder: 'whsec_...',
                  currentMasked: devProviders.payment?.maskedSecrets?.webhookSecret,
                })}
                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 text-slate-700 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(getVal('payment', 'payAtHotelEnabled', true))}
                      onChange={(e) => setVal('payment', 'payAtHotelEnabled', e.target.checked)}
                    />
                    Allow Pay at Hotel
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      saveCategory(
                        'payment',
                        ['mode', 'publicKey', 'partialAdvancePercent', 'payAtHotelEnabled'],
                        ['secretKey', 'webhookSecret']
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full brand-btn font-semibold cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Save Payment Vault
                  </button>
                </div>
              </div>

              {/* 6. Google OAuth */}
              <div className="relative overflow-hidden glass-panel rounded-3xl p-4 sm:p-6 space-y-4 min-w-0">
                <PendingOverlay active={isActionPending('provider:oauth')} label="Saving OAuth Vault..." />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <KeyRound className="w-5 h-5 text-rose-600" />
                    <h3 className="font-display text-lg font-bold text-slate-900">6. Google OAuth 2.0</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDevProvider('oauth', {
                        publicConfig: { googleEnabled: !devProviders.oauth?.googleEnabled },
                      })
                    }
                    className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                      devProviders.oauth?.googleEnabled
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {devProviders.oauth?.googleEnabled ? 'Google ON' : 'Google OFF'}
                  </button>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Google Client ID</label>
                  <input
                    value={getVal('oauth', 'googleClientId', '')}
                    onChange={(e) => setVal('oauth', 'googleClientId', e.target.value)}
                    className="w-full px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-mono-num"
                  />
                </div>
                {renderSecretField({
                  id: 'oauth.googleSecret',
                  label: 'Google Client Secret',
                  placeholder: 'GOCSPX-...',
                  currentMasked: devProviders.oauth?.maskedSecrets?.googleSecret,
                })}
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Callback Redirect URI</label>
                  <div className="flex gap-2">
                    <input
                      value={getVal('oauth', 'callbackUrl', '')}
                      onChange={(e) => setVal('oauth', 'callbackUrl', e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 rounded-2xl bg-white border border-slate-200 text-slate-700 font-mono-num"
                    />
                    <button
                      type="button"
                      onClick={() => copyText(getVal('oauth', 'callbackUrl', ''), 'Callback URI')}
                      className="px-3 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      saveCategory(
                        'oauth',
                        ['googleClientId', 'callbackUrl', 'sessionExpiryDays', 'emailVerificationRequired', 'phoneOtpEnabled'],
                        ['googleSecret']
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full brand-btn font-semibold cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Save OAuth Vault
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Feature Switchboard */}
          {tab === 'features' && (
            <div className="glass-panel rounded-3xl p-6 space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900">Client Feature Switchboard</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Persisted in MongoDB. Turning OFF any module immediately enforces 403 on backend APIs and hides UI elements.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 min-w-0">
                {FEATURE_FLAG_META.map((item) => {
                  const enabled = Boolean(featureFlags[item.key]);
                  const flagBusy = isActionPending(`flag:${item.key}`);
                  return (
                    <div
                      key={item.key}
                      className="relative overflow-hidden minimal-tile p-4 sm:p-5 rounded-2xl bg-white flex items-center justify-between gap-3 sm:gap-4 min-w-0"
                    >
                      <PendingOverlay active={flagBusy} label="Updating module..." />
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">{item.label}</h3>
                          <span className="font-mono-num text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-500">
                            {item.key}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        disabled={flagBusy}
                        aria-checked={enabled}
                        onClick={() => toggleFeatureFlag(item.key)}
                        className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer disabled:opacity-60 ${
                          enabled ? 'bg-emerald-600' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                            enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: Security & Passwords */}
          {tab === 'security' && (
            <div className="space-y-6 text-xs">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Developer Password Change (Requires 6-Digit Authenticator OTP) */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setDevPassError('');
                    if (devNewPass.trim().length < 8) {
                      setDevPassError('Password must be at least 8 characters.');
                      return;
                    }
                    if (devNewPass !== devConfirmPass) {
                      setDevPassError('Passwords do not match.');
                      return;
                    }
                    if (!/^\d{6}$/.test(devPassTotp.trim())) {
                      setDevPassError('Enter a valid 6-digit TOTP Authenticator code.');
                      return;
                    }
                    const res = await changeDevPassword(devNewPass, devPassTotp.trim());
                    if (res.ok) {
                      setDevNewPass('');
                      setDevConfirmPass('');
                      setDevPassTotp('');
                    } else if (res.error) {
                      setDevPassError(res.error);
                    }
                  }}
                  className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold uppercase">
                        <Lock className="w-3 h-3" /> TOTP 2FA Required
                      </span>
                      <h2 className="font-display text-xl font-bold text-slate-900 mt-1.5">
                        Developer Account Password
                      </h2>
                      <p className="text-slate-500 mt-0.5">
                        Account: <span className="font-semibold text-slate-800">{devSecurity.email || currentUser.email}</span>
                      </p>
                    </div>
                  </div>

                  {devPassError && (
                    <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                      {devPassError}
                    </div>
                  )}

                  <div className="space-y-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">New Developer Password</label>
                      <div className="relative">
                        <input
                          type={showDevPass ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={devNewPass}
                          onChange={(e) => setDevNewPass(e.target.value)}
                          placeholder="Minimum 8 characters"
                          className="w-full pl-3.5 pr-10 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => setShowDevPass((v) => !v)}
                          className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {showDevPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Confirm New Password</label>
                      <input
                        type={showDevPass ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={devConfirmPass}
                        onChange={(e) => setDevConfirmPass(e.target.value)}
                        placeholder="Re-enter new Developer password"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        6-Digit Authenticator OTP Code (Google Authenticator / Authy)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        maxLength={6}
                        value={devPassTotp}
                        onChange={(e) => setDevPassTotp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="w-full px-4 py-3 rounded-2xl bg-white border border-slate-200 text-slate-900 font-mono-num tracking-[0.35em] text-center text-base"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isActionPending('dev-password')}
                    className="w-full py-3 rounded-full font-semibold brand-btn inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {isActionPending('dev-password') ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                    {isActionPending('dev-password') ? 'Verifying OTP & Saving...' : 'Change Developer Password'}
                  </button>
                </form>

                {/* Authenticator App Setup Details */}
                <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                        <Smartphone className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-display text-lg font-bold text-slate-900">TOTP Authenticator Binding</h3>
                        <p className="text-slate-500">
                          Status: <span className="font-semibold text-emerald-700">{devSecurity.is2FAEnabled ? 'Active (RFC-6238)' : 'Not configured'}</span>
                        </p>
                      </div>
                    </div>

                    <p className="text-slate-600 leading-relaxed">
                      Developer password changes and vault Step-Up Unlocks require a live 6-digit code from your registered Authenticator app. You can inspect and bind the setup key below.
                    </p>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-700">Base32 Setup Key</span>
                        <button
                          type="button"
                          onClick={() => setShowTotpSecret((v) => !v)}
                          className="inline-flex items-center gap-1 text-blue-700 font-semibold cursor-pointer"
                        >
                          {showTotpSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          {showTotpSecret ? 'Hide Key' : 'Reveal Key'}
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 font-mono-num text-slate-900">
                        <span className="truncate">
                          {showTotpSecret ? (devSecurity.totpSecret || '—') : '•••• •••• •••• ••••'}
                        </span>
                        {devSecurity.totpSecret && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(devSecurity.totpSecret);
                              notify('TOTP Base32 key copied');
                            }}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer shrink-0"
                            title="Copy Secret Key"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {devSecurity.otpAuthUri && showTotpSecret && (
                    <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-blue-900">otpauth:// URI</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(devSecurity.otpAuthUri);
                            notify('otpauth URI copied');
                          }}
                          className="text-blue-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" /> Copy URI
                        </button>
                      </div>
                      <p className="font-mono-num text-[10px] text-blue-800 break-all">{devSecurity.otpAuthUri}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Direct Password Reset for All Admin & Staff Accounts (No Verification) */}
              <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    All Admin &amp; Staff Accounts — Direct Password Reset
                  </h2>
                  <p className="text-slate-500 mt-0.5">
                    Reset any Hotel Owner (`ADMIN`) or Front-Desk (`STAFF`) password directly without email or OTP verification.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(devAdminUsers || []).map((u) => {
                    const busy = isActionPending(`dev-user-pass:${u.id}`);
                    const val = adminPassDrafts[u.id] || '';
                    return (
                      <div key={u.id} className="minimal-tile p-4 rounded-2xl bg-white space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 text-sm truncate">{u.name}</p>
                            <p className="text-slate-500 truncate">{u.email}</p>
                          </div>
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            u.role === 'ADMIN' ? 'bg-blue-50 text-blue-800' : 'bg-amber-50 text-amber-800'
                          }`}>
                            {u.role}
                          </span>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <div className="relative flex-1">
                            <input
                              type={adminPassVisible[u.id] ? 'text' : 'password'}
                              value={val}
                              onChange={(e) => setAdminPassDrafts((prev) => ({ ...prev, [u.id]: e.target.value }))}
                              placeholder="New password (min 8 chars)"
                              className="w-full pl-3 pr-9 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900"
                            />
                            <button
                              type="button"
                              onClick={() => setAdminPassVisible((prev) => ({ ...prev, [u.id]: !prev[u.id] }))}
                              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                              {adminPassVisible[u.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                          <button
                            type="button"
                            disabled={busy || val.trim().length < 8}
                            onClick={async () => {
                              const res = await changeAdminPasswordFromDev(u.id, val.trim());
                              if (res.ok) {
                                setAdminPassDrafts((prev) => ({ ...prev, [u.id]: '' }));
                              }
                            }}
                            className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                            {busy ? 'Saving...' : 'Set Password'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: System & Audit */}
          {tab === 'system' && (
            <div className="space-y-6 text-xs">
              <div className="glass-panel rounded-3xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-900">Client Instance &amp; Maintenance Mode</h2>
                    <p className="text-slate-500">Stored in MongoDB — affects all clients &amp; browsers simultaneously.</p>
                  </div>
                  <button
                    type="button"
                    disabled={isActionPending('provider:system')}
                    onClick={() =>
                      updateDevProvider('system', {
                        publicConfig: { maintenanceMode: !devProviders.system?.maintenanceMode },
                      })
                    }
                    className={`px-5 py-2.5 rounded-full font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-65 ${
                      devProviders.system?.maintenanceMode
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-900 text-white'
                    }`}
                  >
                    {isActionPending('provider:system') && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {isActionPending('provider:system')
                      ? 'Updating Maintenance Mode...'
                      : `Maintenance Mode: ${devProviders.system?.maintenanceMode ? 'ON' : 'OFF'}`}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Client ID</label>
                    <input
                      value={getVal('system', 'clientId', '')}
                      onChange={(e) => setVal('system', 'clientId', e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Client Label</label>
                    <input
                      value={getVal('system', 'clientLabel', '')}
                      onChange={(e) => setVal('system', 'clientLabel', e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Rate Limit (req/min)</label>
                    <input
                      type="number"
                      value={getVal('system', 'rateLimitPerMin', 120)}
                      onChange={(e) => setVal('system', 'rateLimitPerMin', Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-900 font-mono-num"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={isActionPending('provider:system')}
                    onClick={() => saveCategory('system', ['clientId', 'clientLabel', 'rateLimitPerMin'], ['jwtSecret'])}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full brand-btn font-semibold cursor-pointer disabled:opacity-65"
                  >
                    {isActionPending('provider:system') ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    {isActionPending('provider:system') ? 'Saving System Config...' : 'Save System Config'}
                  </button>
                </div>
              </div>

              <div className="glass-panel rounded-3xl p-6 space-y-4">
                <h2 className="font-display text-xl font-bold text-slate-900">Immutable MongoDB Security Audit Trail</h2>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-slate-500 uppercase">
                        <th className="py-2.5">Timestamp</th>
                        <th className="py-2.5">Actor</th>
                        <th className="py-2.5">Role</th>
                        <th className="py-2.5">Action</th>
                        <th className="py-2.5">Target</th>
                        <th className="py-2.5">IP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {auditLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="py-3 text-slate-500">{log.timestamp}</td>
                          <td className="py-3 font-semibold text-slate-900">{log.actorName}</td>
                          <td className="py-3">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                              {log.role}
                            </span>
                          </td>
                          <td className="py-3 font-mono-num text-emerald-700 font-semibold">{log.action}</td>
                          <td className="py-3 text-slate-700">{log.target}</td>
                          <td className="py-3 font-mono-num text-slate-500">{log.ip}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
