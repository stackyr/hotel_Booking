import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import apiClient from '../api/client';

const AppContext = createContext(null);

const EMPTY_SETTINGS = {
  hotelName: 'Loading...',
  shortName: 'Hotel',
  tagline: '',
  description: '',
  tags: [],
  heroImage: '/images/hero-hotel.jpg',
  galleryImages: [],
  theme: {
    primaryColor: '#1e3a8a',
    secondaryColor: '#3b82f6',
    accentColor: '#ca8a04',
    surfaceColor: '#f8fafc',
  },
  contact: { phone: '', whatsapp: '', email: '', address: '', mapUrl: '' },
  socials: {},
  operations: { currency: 'INR', currencySymbol: '₹', checkInTime: '14:00', checkOutTime: '11:00', cancellationHours: 48 },
  seo: {},
  invoiceConfig: { taxSlabs: [{ id: 's1', maxRate: 9999999, percent: 12 }] },
  policies: {},
};

export function AppProvider({ children }) {
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [bootError, setBootError] = useState('');
  const [settings, setSettings] = useState(EMPTY_SETTINGS);
  const [featureFlags, setFeatureFlags] = useState({});
  const [rooms, setRooms] = useState([]);
  const [addons, setAddons] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [users, setUsers] = useState([]);
  const [contactMessages, setContactMessages] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [publicCapabilities, setPublicCapabilities] = useState({
    oauth: { googleEnabled: false, phoneOtpEnabled: false, emailVerificationRequired: true },
    sms: { isEnabled: false },
    payment: { provider: 'pay_at_hotel', isEnabled: false, partialAdvancePercent: 25, payAtHotelEnabled: true },
    system: { maintenanceMode: false },
  });
  const [devProviders, setDevProviders] = useState({});
  const [dbHealth, setDbHealth] = useState({});
  const [devAdminUsers, setDevAdminUsers] = useState([]);
  const [devSecurity, setDevSecurity] = useState({});
  const [diagnostics, setDiagnostics] = useState(null);
  const [errorLogs, setErrorLogs] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [isDevUnlocked, setIsDevUnlocked] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [authTransition, setAuthTransition] = useState(null);
  const [pendingActions, setPendingActions] = useState({});
  const [toast, setToast] = useState(null);

  const runPending = useCallback(async (keys, fn) => {
    const keyList = Array.isArray(keys) ? keys : [keys];
    setPendingActions((prev) => {
      const next = { ...prev };
      for (const k of keyList) next[k] = true;
      return next;
    });
    try {
      return await fn();
    } finally {
      setPendingActions((prev) => {
        const next = { ...prev };
        for (const k of keyList) delete next[k];
        return next;
      });
    }
  }, []);

  const isActionPending = useCallback((key) => Boolean(pendingActions[key]), [pendingActions]);

  const notify = useCallback((message, type = 'success') => {
    const id = Date.now();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3600);
  }, []);

  const refreshPublicData = useCallback(async (checkIn, checkOut) => {
    const params = {};
    if (checkIn) params.checkIn = checkIn;
    if (checkOut) params.checkOut = checkOut;
    const { data } = await apiClient.get('/public/bootstrap', { params });
    if (data.settings) setSettings(data.settings);
    if (data.featureFlags) setFeatureFlags(data.featureFlags);
    if (data.rooms) setRooms(data.rooms);
    if (data.addons) setAddons(data.addons);
    if (data.reviews) setReviews(data.reviews);
    if (data.publicCapabilities) setPublicCapabilities(data.publicCapabilities);
    return data;
  }, []);

  const refreshAdminData = useCallback(async () => {
    try {
      const { data } = await apiClient.get('/admin/bootstrap');
      if (data.settings) setSettings(data.settings);
      if (data.rooms) setRooms(data.rooms);
      if (data.addons) setAddons(data.addons);
      if (data.coupons) setCoupons(data.coupons);
      if (data.bookings) setBookings(data.bookings);
      if (data.reviews) setReviews(data.reviews);
      if (data.users) setUsers(data.users);
      if (data.contactMessages) setContactMessages(data.contactMessages);
    } catch {
      // not authorized or unavailable
    }
  }, []);

  const refreshGuestBookings = useCallback(async () => {
    try {
      const { data } = await apiClient.get('/public/my-bookings');
      if (data.bookings) setBookings(data.bookings);
    } catch {
      // ignore
    }
  }, []);

  const refreshDevConsole = useCallback(async () => {
    try {
      const { data } = await apiClient.get('/dev/console');
      if (data.featureFlags) setFeatureFlags(data.featureFlags);
      if (data.providers) setDevProviders(data.providers);
      if (data.auditLogs) setAuditLogs(data.auditLogs);
      if (data.dbHealth) setDbHealth(data.dbHealth);
      if (data.adminUsers) setDevAdminUsers(data.adminUsers);
      if (data.devSecurity) setDevSecurity(data.devSecurity);
      if (data.diagnostics) setDiagnostics(data.diagnostics);
      if (data.errorLogs) setErrorLogs(data.errorLogs);
      setIsDevUnlocked(true);
      return { ok: true };
    } catch (err) {
      setIsDevUnlocked(false);
      return {
        ok: false,
        error: err.response?.data?.error || 'Failed to load Developer Console after unlock.',
      };
    }
  }, []);

  // Automatically snap client UI into full Maintenance lock if server rejects with 503 maintenance
  useEffect(() => {
    const interceptorId = apiClient.interceptors.response.use(
      (res) => res,
      (err) => {
        if (err?.response?.status === 503 && err?.response?.data?.maintenance) {
          setPublicCapabilities((prev) => ({
            ...prev,
            system: { ...(prev.system || {}), maintenanceMode: true },
          }));
        }
        return Promise.reject(err);
      }
    );
    return () => apiClient.interceptors.response.eject(interceptorId);
  }, []);

  // Initial MongoDB Bootstrap — ZERO localStorage hydration!
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [, meRes] = await Promise.all([
          refreshPublicData(),
          apiClient.get('/auth/me'),
        ]);
        if (!active) return;
        const user = meRes.data?.user || null;
        const devUnl = Boolean(meRes.data?.devUnlocked);
        setCurrentUser(user);
        setIsDevUnlocked(devUnl);

        if (user) {
          if (['ADMIN', 'STAFF', 'DEVELOPER'].includes(user.role)) {
            await refreshAdminData();
          } else {
            await refreshGuestBookings();
          }
          if (user.role === 'DEVELOPER' && devUnl) {
            await refreshDevConsole();
          }
        }
        setBootError('');
      } catch (err) {
        if (active) {
          setBootError(err.response?.data?.error || 'Could not reach Hotel Backend API.');
        }
      } finally {
        if (active) setIsBootstrapping(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [refreshPublicData, refreshAdminData, refreshGuestBookings, refreshDevConsole]);

  // Dynamic White-Label CSS Variables & SEO Metadata Injection from DB Settings
  useEffect(() => {
    const theme = settings?.theme || {};
    const root = document.documentElement;
    root.style.setProperty('--brand-primary', theme.primaryColor || '#1e3a8a');
    root.style.setProperty('--brand-secondary', theme.secondaryColor || '#3b82f6');
    root.style.setProperty('--brand-accent', theme.accentColor || '#ca8a04');
    root.style.setProperty('--brand-surface', theme.surfaceColor || '#f8fafc');
    if (settings?.seo?.metaTitle || settings?.hotelName) {
      document.title = settings.seo?.metaTitle || settings.hotelName;
    }
  }, [settings]);

  // Auth API Actions
  const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const handlePostAuth = async (user) => {
    setAuthTransition({
      mode: 'login',
      role: user.role,
      title: `Welcome, ${user.name.split(' ')[0]}`,
      subtitle: 'Preparing your personalized workspace...',
    });
    setCurrentUser(user);
    await Promise.all([
      ['ADMIN', 'STAFF', 'DEVELOPER'].includes(user.role)
        ? refreshAdminData()
        : refreshGuestBookings(),
      waitMs(480),
    ]);
    setTimeout(() => setAuthTransition(null), 160);
  };

  const login = async (email, password) => {
    try {
      const { data } = await apiClient.post('/auth/login', { email, password });
      await handlePostAuth(data.user);
      notify(`Signed in as ${data.user.name}`);
      return { ok: true, user: data.user };
    } catch (err) {
      setAuthTransition(null);
      return { ok: false, error: err.response?.data?.error || 'Login failed.' };
    }
  };

  const loginAsRole = async (role) => {
    try {
      setAuthTransition({
        mode: 'login',
        role,
        title: `Signing in (${role})...`,
        subtitle: 'Switching authenticated session...',
      });
      const { data } = await apiClient.post('/auth/demo-login', { role });
      await handlePostAuth(data.user);
      notify(`Signed in as ${data.user.name} (${data.user.role})`);
      return data.user;
    } catch (err) {
      setAuthTransition(null);
      notify(err.response?.data?.error || 'Demo login disabled', 'error');
      return null;
    }
  };

  const loginWithGoogleDemo = async (email, name) => {
    try {
      setAuthTransition({
        mode: 'login',
        role: 'GUEST',
        title: 'Signing in with Google...',
        subtitle: 'Verifying OAuth session...',
      });
      const { data } = await apiClient.post('/auth/google', { email, name });
      await handlePostAuth(data.user);
      notify(`Signed in via Google OAuth as ${data.user.name}`);
      return { ok: true, user: data.user };
    } catch (err) {
      setAuthTransition(null);
      return { ok: false, error: err.response?.data?.error || 'Google login failed.' };
    }
  };

  const register = async ({ name, email, phone, password }) => {
    try {
      const { data } = await apiClient.post('/auth/register', { name, email, phone, password });
      await handlePostAuth(data.user);
      notify('Account created & signed in!');
      return { ok: true, user: data.user };
    } catch (err) {
      setAuthTransition(null);
      return { ok: false, error: err.response?.data?.error || 'Registration failed.' };
    }
  };

  const logout = async (onAfterClear) => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setAuthTransition({
      mode: 'logout',
      title: 'Logging out...',
      subtitle: 'Revoking active tokens and securing your workspace',
    });
    try {
      await Promise.all([apiClient.post('/auth/logout').catch(() => {}), waitMs(520)]);
      setCurrentUser(null);
      setIsDevUnlocked(false);
      setBookings([]);
      setUsers([]);
      setContactMessages([]);
      setDevProviders({});
      if (typeof onAfterClear === 'function') {
        onAfterClear();
      }
      await waitMs(180);
      notify('Signed out safely', 'info');
    } finally {
      setAuthTransition(null);
      setIsLoggingOut(false);
    }
  };

  const requestPasswordReset = async (email) => {
    try {
      const { data } = await apiClient.post('/auth/forgot-password', { email });
      notify(data.message);
      return { ok: true, message: data.message };
    } catch (err) {
      return { ok: false, error: err.response?.data?.error || 'Failed to send reset email.' };
    }
  };

  const resetPasswordWithToken = async (token, newPassword) => {
    try {
      const { data } = await apiClient.post('/auth/reset-password', { token, newPassword });
      notify(data.message);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.response?.data?.error || 'Invalid or expired reset token.' };
    }
  };

  // Developer Mode Step-Up 2FA
  const unlockDevStepUp = async (password, totpCode) => {
    try {
      await apiClient.post('/dev/unlock', { password, totpCode });
      const loaded = await refreshDevConsole();
      if (!loaded?.ok) {
        return { ok: false, error: loaded?.error || 'Vault console load failed.' };
      }
      notify('Developer Mode unlocked for 15 minutes');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.response?.data?.error || 'Unlock failed.' };
    }
  };

  const demoUnlockDev = async () => {
    try {
      await apiClient.post('/dev/demo-unlock');
      const loaded = await refreshDevConsole();
      if (!loaded?.ok) {
        return { ok: false, error: loaded?.error || 'Vault console load failed.' };
      }
      notify('Developer Vault unlocked (Demo Mode)');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.response?.data?.error || 'Demo unlock disabled.' };
    }
  };

  const lockDevStepUp = async () => {
    try {
      await apiClient.post('/dev/lock');
    } catch {
      // ignore
    }
    setIsDevUnlocked(false);
    setDevProviders({});
    setDevAdminUsers([]);
    setDevSecurity({});
    notify('Developer Vault locked', 'info');
  };

  const changeDevPassword = async (newPassword, totpCode) =>
    runPending('dev-password', async () => {
      try {
        const { data } = await apiClient.patch('/dev/password', { newPassword, totpCode });
        await refreshDevConsole();
        notify(data.message || 'Developer password updated');
        return { ok: true };
      } catch (err) {
        const msg = err.response?.data?.error || 'Failed to update Developer password';
        notify(msg, 'error');
        return { ok: false, error: msg };
      }
    });

  const changeAdminPasswordFromDev = async (userId, newPassword) =>
    runPending(`dev-user-pass:${userId}`, async () => {
      try {
        const { data } = await apiClient.patch(`/dev/admin-users/${userId}/password`, { newPassword });
        await refreshDevConsole();
        await refreshAdminData();
        notify(data.message || 'Admin password updated');
        return { ok: true };
      } catch (err) {
        const msg = err.response?.data?.error || 'Failed to update Admin password';
        notify(msg, 'error');
        return { ok: false, error: msg };
      }
    });

  const toggleFeatureFlag = async (flagKey) =>
    runPending(`flag:${flagKey}`, async () => {
      try {
        const nextVal = !featureFlags[flagKey];
        const { data } = await apiClient.patch('/dev/features', { [flagKey]: nextVal });
        setFeatureFlags(data.featureFlags);
        await refreshPublicData();
        await refreshDevConsole();
        notify(`Feature "${flagKey}" is now ${nextVal ? 'ON' : 'OFF'}`);
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to toggle feature', 'error');
      }
    });

  const updateDevProvider = async (category, payload) =>
    runPending(`provider:${category}`, async () => {
      try {
        await apiClient.put(`/dev/providers/${category}`, payload);
        await refreshDevConsole();
        await refreshPublicData();
        notify(`${category.toUpperCase()} encrypted & saved to MongoDB`);
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to update provider', 'error');
      }
    });

  const testDevProvider = async (category) =>
    runPending(`provider-test:${category}`, async () => {
      try {
        const { data } = await apiClient.post(`/dev/providers/${category}/test`);
        notify(data.message, data.ok ? 'success' : 'error');
        await refreshDevConsole();
      } catch (err) {
        notify(err.response?.data?.error || 'Test failed', 'error');
      }
    });

  const downloadDevBackup = async () => {
    try {
      const { data } = await apiClient.get('/dev/backup');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${devProviders.system?.clientId || 'hotel'}-mongodb-backup.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('MongoDB JSON Snapshot downloaded');
    } catch (err) {
      notify(err.response?.data?.error || 'Backup export failed', 'error');
    }
  };

  const runDiagnostics = async () => {
    try {
      const { data } = await apiClient.post('/dev/diagnostics/run');
      if (data.diagnostics) setDiagnostics(data.diagnostics);
      if (data.errorLogs) setErrorLogs(data.errorLogs);
      notify('Full system diagnostics completed', data.diagnostics?.overallStatus === 'ALL_SYSTEMS_HEALTHY' ? 'success' : 'info');
      return data.diagnostics;
    } catch (err) {
      notify(err.response?.data?.error || 'Diagnostics check failed', 'error');
      return null;
    }
  };

  const probeSingleDiagnostic = async (key) => {
    const { data } = await apiClient.post(`/dev/diagnostics/probe/${key}`);
    if (data.errorLogs) setErrorLogs(data.errorLogs);
    setDiagnostics((prev) => {
      const existing = prev?.checks || [];
      const idx = existing.findIndex((c) => c.key === key);
      const nextChecks =
        idx >= 0
          ? existing.map((c, i) => (i === idx ? data.check : c))
          : [...existing, data.check];
      return {
        ...(prev || {}),
        checkedAt: new Date().toLocaleString('en-IN'),
        telemetry: data.telemetry || prev?.telemetry,
        checks: nextChecks,
      };
    });
    return data.check;
  };

  const resolveSystemError = async (id) =>
    runPending(`error:${id}`, async () => {
      try {
        const { data } = await apiClient.patch(`/dev/errors/${id}/resolve`);
        if (data.diagnostics) setDiagnostics(data.diagnostics);
        if (data.errorLogs) setErrorLogs(data.errorLogs);
        notify('Error flag marked resolved');
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to resolve error', 'error');
      }
    });

  const resolveAllErrors = async () =>
    runPending('errors:all', async () => {
      try {
        const { data } = await apiClient.post('/dev/errors/resolve-all');
        if (data.diagnostics) setDiagnostics(data.diagnostics);
        if (data.errorLogs) setErrorLogs(data.errorLogs);
        notify('All active error flags cleared');
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to clear errors', 'error');
      }
    });

  const triggerTestError = async (source = 'STORAGE') =>
    runPending('errors:test', async () => {
      try {
        const { data } = await apiClient.post('/dev/errors/test', { source });
        if (data.diagnostics) setDiagnostics(data.diagnostics);
        if (data.errorLogs) setErrorLogs(data.errorLogs);
        notify(`Simulated ${source} error flag triggered`, 'error');
      } catch (err) {
        notify(err.response?.data?.error || 'Simulation failed', 'error');
      }
    });

  // Admin Settings & Rooms
  const updateSettings = async (partial) =>
    runPending('settings', async () => {
      try {
        const { data } = await apiClient.put('/admin/settings', partial);
        setSettings(data.settings);
        notify('Hotel branding & settings saved to MongoDB');
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to save settings', 'error');
      }
    });

  const addRoom = async (roomData) =>
    runPending('room:create', async () => {
      try {
        await apiClient.post('/admin/rooms', roomData);
        await refreshAdminData();
        await refreshPublicData();
        notify(`Room category "${roomData.name}" created`);
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to create room', 'error');
      }
    });

  const updateRoom = async (roomId, patch) =>
    runPending(`room:${roomId}`, async () => {
      try {
        await apiClient.put(`/admin/rooms/${roomId}`, patch);
        await refreshAdminData();
        await refreshPublicData();
        notify('Room updated in MongoDB');
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to update room', 'error');
      }
    });

  const updatePhysicalRoomStatus = async (roomCategoryId, physicalRoomId, status) =>
    runPending([`room:${roomCategoryId}`, `unit:${physicalRoomId}`], async () => {
      try {
        await apiClient.patch(`/admin/rooms/${roomCategoryId}/physical/${physicalRoomId}`, { status });
        await refreshAdminData();
        await refreshPublicData();
        notify(`Room status updated to ${status}`);
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to update room status', 'error');
      }
    });

  // Addons & Coupons
  const addAddon = async (addon) =>
    runPending('addon:create', async () => {
      try {
        await apiClient.post('/admin/addons', addon);
        await refreshAdminData();
        await refreshPublicData();
        notify('Billing add-on created');
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to add item', 'error');
      }
    });

  const deleteAddon = async (addonId) =>
    runPending(`addon:${addonId}`, async () => {
      try {
        await apiClient.delete(`/admin/addons/${addonId}`);
        await refreshAdminData();
        await refreshPublicData();
        notify('Billing add-on removed', 'info');
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to remove item', 'error');
      }
    });

  const addCoupon = async (coupon) =>
    runPending('coupon:create', async () => {
      try {
        await apiClient.post('/admin/coupons', coupon);
        await refreshAdminData();
        notify(`Coupon ${coupon.code} created`);
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to create coupon', 'error');
      }
    });

  const toggleCoupon = async (couponId) =>
    runPending(`coupon:${couponId}`, async () => {
      try {
        await apiClient.patch(`/admin/coupons/${couponId}/toggle`);
        await refreshAdminData();
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to toggle coupon', 'error');
      }
    });

  const validatePromoCode = async (code, nights) => {
    try {
      const { data } = await apiClient.post('/public/coupons/validate', { code, nights });
      return { ok: true, coupon: data.coupon };
    } catch (err) {
      return { ok: false, error: err.response?.data?.error || 'Invalid promo code.' };
    }
  };

  // Availability & Bookings
  const isRoomCategoryAvailable = (roomCategoryId, checkIn, checkOut) => {
    const cat = rooms.find((r) => r.id === roomCategoryId);
    if (!cat || !cat.isActive) return { available: false, freeCount: 0, freeRooms: [] };
    if (cat.availability && (!checkIn || !checkOut)) return cat.availability;
    const usable = (cat.physicalRooms || []).filter((pr) => pr.status !== 'MAINTENANCE');
    if (cat.availability) return cat.availability;
    return { available: usable.length > 0, freeCount: usable.length, freeRooms: usable };
  };

  const createBooking = async (payload) => {
    try {
      const endpoint = payload.source === 'WALK_IN' ? '/admin/bookings' : '/public/bookings';
      const { data } = await apiClient.post(endpoint, payload);
      await refreshPublicData();
      if (currentUser) {
        if (['ADMIN', 'STAFF', 'DEVELOPER'].includes(currentUser.role)) await refreshAdminData();
        else await refreshGuestBookings();
      }
      notify(`Reservation ${data.booking.id} confirmed!`);
      return { ok: true, booking: data.booking };
    } catch (err) {
      return { ok: false, error: err.response?.data?.error || 'Booking failed.' };
    }
  };

  const cancelMyBooking = async (bookingRef) =>
    runPending(`booking:${bookingRef}`, async () => {
      try {
        const res = await apiClient.post(`/public/bookings/${bookingRef}/cancel`);
        const fee = Number(res.data?.booking?.cancellationFee ?? res.data?.cancellationOutcome?.fee ?? 0);
        await refreshGuestBookings();
        await refreshPublicData();
        notify(
          fee > 0
            ? `Booking cancelled. Fee charged: ₹${fee.toLocaleString('en-IN')}`
            : 'Booking cancelled & room lock released',
          'info'
        );
        return true;
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to cancel booking', 'error');
        return false;
      }
    });

  const updateBooking = async (bookingId, patch) =>
    runPending(`booking:${bookingId}`, async () => {
      try {
        await apiClient.patch(`/admin/bookings/${bookingId}`, patch);
        await refreshAdminData();
        await refreshPublicData();
        notify('Booking updated');
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to update booking', 'error');
      }
    });

  const addBookingLineItem = async (bookingId, item) =>
    runPending([`folio:${bookingId}`, `booking:${bookingId}`], async () => {
      try {
        await apiClient.post(`/admin/bookings/${bookingId}/line-items`, item);
        await refreshAdminData();
        notify('Extra charge added to guest bill');
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to add charge', 'error');
      }
    });

  const removeBookingLineItem = async (bookingId, lineItemId) =>
    runPending([`folio:${bookingId}`, `booking:${bookingId}`], async () => {
      try {
        await apiClient.delete(`/admin/bookings/${bookingId}/line-items/${lineItemId}`);
        await refreshAdminData();
        notify('Line item removed', 'info');
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to remove item', 'error');
      }
    });

  // Reviews, Users, Contact Inquiries
  const addReview = async (review) => {
    try {
      await apiClient.post('/public/reviews', review);
      await refreshPublicData();
      notify('Thank you! Your verified review is published.');
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to post review', 'error');
    }
  };

  const toggleReviewApproval = async (reviewId) => {
    const target = reviews.find((r) => r.id === reviewId);
    if (!target) return;
    await runPending(`review:${reviewId}`, async () => {
      try {
        await apiClient.patch(`/admin/reviews/${reviewId}`, { isApproved: !target.isApproved });
        await refreshAdminData();
        await refreshPublicData();
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to update review', 'error');
      }
    });
  };

  const replyToReview = async (reviewId, reply) =>
    runPending(`review:${reviewId}`, async () => {
      try {
        await apiClient.patch(`/admin/reviews/${reviewId}`, { reply });
        await refreshAdminData();
        await refreshPublicData();
        notify('Management reply posted');
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to post reply', 'error');
      }
    });

  const toggleUserStatus = async (userId) =>
    runPending(`user:${userId}`, async () => {
      try {
        await apiClient.patch(`/admin/users/${userId}/status`);
        await refreshAdminData();
        notify('User status updated');
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to update user', 'error');
      }
    });

  const changeUserPassword = async (userId, newPassword) =>
    runPending(`user-pass:${userId}`, async () => {
      try {
        const { data } = await apiClient.patch(`/admin/users/${userId}/password`, { newPassword });
        await refreshAdminData();
        notify(data.message || 'Password updated cleanly');
        return { ok: true };
      } catch (err) {
        const msg = err.response?.data?.error || 'Failed to update password';
        notify(msg, 'error');
        return { ok: false, error: msg };
      }
    });

  const submitContactInquiry = async (form) => {
    try {
      await apiClient.post('/public/contact', form);
      if (currentUser && ['ADMIN', 'STAFF', 'DEVELOPER'].includes(currentUser.role)) {
        await refreshAdminData();
      }
      notify('Inquiry sent & saved to Hotel Concierge Inbox!');
      return true;
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to submit inquiry', 'error');
      return false;
    }
  };

  const updateContactInquiry = async (id, patch) =>
    runPending(`contact:${id}`, async () => {
      try {
        await apiClient.patch(`/admin/contacts/${id}`, patch);
        await refreshAdminData();
        notify('Inquiry updated');
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to update inquiry', 'error');
      }
    });

  const deleteContactInquiry = async (id) =>
    runPending(`contact:${id}`, async () => {
      try {
        await apiClient.delete(`/admin/contacts/${id}`);
        await refreshAdminData();
        notify('Inquiry deleted', 'info');
      } catch (err) {
        notify(err.response?.data?.error || 'Failed to delete inquiry', 'error');
      }
    });

  // Merge public capabilities safely with unlocked devProviders
  const mergedDevProviders = {
    database: devProviders.database || {},
    storage: devProviders.storage || {},
    email: devProviders.email || {},
    sms: devProviders.sms || publicCapabilities.sms,
    payment: devProviders.payment || publicCapabilities.payment,
    oauth: devProviders.oauth || publicCapabilities.oauth,
    system: devProviders.system || publicCapabilities.system,
  };

  const unreadContactCount = contactMessages.filter((c) => c.status === 'NEW').length;

  return (
    <AppContext.Provider
      value={{
        isBootstrapping,
        bootError,
        settings,
        featureFlags,
        rooms,
        addons,
        coupons,
        bookings,
        reviews,
        users,
        contactMessages,
        unreadContactCount,
        auditLogs,
        dbHealth,
        devAdminUsers,
        devSecurity,
        diagnostics,
        errorLogs,
        devProviders: mergedDevProviders,
        currentUser,
        toast,
        notify,
        isDevUnlocked,
        isLoggingOut,
        authTransition,
        pendingActions,
        isActionPending,
        refreshPublicData,
        refreshAdminData,
        login,
        loginAsRole,
        loginWithGoogleDemo,
        register,
        logout,
        requestPasswordReset,
        resetPasswordWithToken,
        unlockDevStepUp,
        demoUnlockDev,
        lockDevStepUp,
        changeDevPassword,
        changeAdminPasswordFromDev,
        toggleFeatureFlag,
        updateDevProvider,
        testDevProvider,
        downloadDevBackup,
        runDiagnostics,
        probeSingleDiagnostic,
        resolveSystemError,
        resolveAllErrors,
        triggerTestError,
        updateSettings,
        addRoom,
        updateRoom,
        updatePhysicalRoomStatus,
        addAddon,
        deleteAddon,
        addCoupon,
        toggleCoupon,
        validatePromoCode,
        isRoomCategoryAvailable,
        createBooking,
        cancelMyBooking,
        updateBooking,
        addBookingLineItem,
        removeBookingLineItem,
        addReview,
        toggleReviewApproval,
        replyToReview,
        toggleUserStatus,
        changeUserPassword,
        submitContactInquiry,
        updateContactInquiry,
        deleteContactInquiry,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export function useFeature(flagKey) {
  const { featureFlags } = useApp();
  return Boolean(featureFlags?.[flagKey]);
}

export function FeatureGate({ flag, fallback = null, children }) {
  const enabled = useFeature(flag);
  if (!enabled) return fallback;
  return children;
}
