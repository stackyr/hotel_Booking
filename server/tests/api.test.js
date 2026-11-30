import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { ensureInitialDatabaseSeed } from '../src/services/seed.service.js';
import { createApp } from '../src/app.js';
import { DeveloperVault, User } from '../src/models/index.js';
import { decryptObject } from '../src/services/vault.service.js';
import { generateTotpCode } from '../src/services/totp.service.js';

let server;
let baseUrl;

function extractCookies(res) {
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  return raw.map((c) => c.split(';')[0]).join('; ');
}

function mergeCookies(existing, nextHeaderList) {
  const map = new Map();
  for (const part of String(existing || '').split(';').map((s) => s.trim()).filter(Boolean)) {
    const [k, ...v] = part.split('=');
    map.set(k, v.join('='));
  }
  for (const full of nextHeaderList || []) {
    const part = full.split(';')[0];
    const [k, ...v] = part.split('=');
    if (v.join('=') === '') map.delete(k);
    else map.set(k, v.join('='));
  }
  return [...map.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

async function api(path, { method = 'GET', body, cookie = '' } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const nextCookie = mergeCookies(cookie, setCookies);
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, cookie: nextCookie, setCookies };
}

test.before(async () => {
  process.env.NODE_ENV = 'test';
  await connectDatabase({ ephemeral: true });
  await ensureInitialDatabaseSeed();
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDatabase();
});

test('1. Auth lifecycle: bcrypt register, login, forgot-password token reset, and logout revocation', async () => {
  const reg = await api('/api/v1/auth/register', {
    method: 'POST',
    body: { name: 'Test Guest', email: 'testguest@example.com', phone: '9876543210', password: 'StrongPass@123' },
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.data.user.role, 'GUEST');
  assert.ok(reg.cookie.includes('access_token='));

  const dbUser = await User.findOne({ email: 'testguest@example.com' }).select('+passwordHash');
  assert.ok(dbUser.passwordHash.startsWith('$2'));

  // Forgot password -> reset password
  const forgot = await api('/api/v1/auth/forgot-password', {
    method: 'POST',
    body: { email: 'testguest@example.com' },
  });
  assert.equal(forgot.status, 200);
  assert.ok(forgot.data.testPreviewToken);

  const reset = await api('/api/v1/auth/reset-password', {
    method: 'POST',
    body: { token: forgot.data.testPreviewToken, newPassword: 'NewStrongPass@456' },
  });
  assert.equal(reset.status, 200);

  // Old password rejected, new password succeeds
  const badLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'testguest@example.com', password: 'StrongPass@123' },
  });
  assert.equal(badLogin.status, 401);

  const goodLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'testguest@example.com', password: 'NewStrongPass@456' },
  });
  assert.equal(goodLogin.status, 200);

  // Logout revokes refresh session
  await api('/api/v1/auth/logout', { method: 'POST', cookie: goodLogin.cookie });
  const refreshAfterLogout = await api('/api/v1/auth/refresh', {
    method: 'POST',
    cookie: goodLogin.cookie,
  });
  assert.equal(refreshAfterLogout.status, 401);
});

test('2. RBAC isolation & Demo Role Switcher blocked when Super-Admin turns it OFF', async () => {
  // Admin login
  const adminLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'owner@aureliagrand.com', password: 'Admin@2026!' },
  });
  assert.equal(adminLogin.status, 200);

  // Admin strictly blocked from Developer Mode
  const adminToDev = await api('/api/v1/dev/console', { cookie: adminLogin.cookie });
  assert.equal(adminToDev.status, 403);

  // Developer login + Step-Up TOTP 2FA unlock
  const devLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'dev@aurelia-agency.io', password: 'Dev@Secure2026!' },
  });
  assert.equal(devLogin.status, 200);

  // Blocked before step-up unlock
  const devBeforeUnlock = await api('/api/v1/dev/console', { cookie: devLogin.cookie });
  assert.equal(devBeforeUnlock.status, 403);

  const devDoc = await User.findOne({ role: 'DEVELOPER' }).select('+totpSecretEncrypted');
  const { secret } = decryptObject(devDoc.totpSecretEncrypted);
  const totpCode = generateTotpCode(secret);

  const unlock = await api('/api/v1/dev/unlock', {
    method: 'POST',
    cookie: devLogin.cookie,
    body: { password: 'Dev@Secure2026!', totpCode },
  });
  assert.equal(unlock.status, 200);

  // Super-Admin turns OFF Demo Role Switcher -> demo-login must return 403
  await api('/api/v1/dev/features', {
    method: 'PATCH',
    cookie: unlock.cookie,
    body: { enableDemoRoleSwitcher: false },
  });

  const blockedDemo = await api('/api/v1/auth/demo-login', {
    method: 'POST',
    body: { role: 'ADMIN' },
  });
  assert.equal(blockedDemo.status, 403);

  // Rotate an AES-256-GCM secret and verify masking
  const saveVault = await api('/api/v1/dev/providers/email', {
    method: 'PUT',
    cookie: unlock.cookie,
    body: {
      provider: 'resend',
      secrets: { apiKeyOrPass: 're_live_supersecret_998877' },
    },
  });
  assert.equal(saveVault.status, 200);
  assert.equal(saveVault.data.provider.maskedSecrets.apiKeyOrPass, 're_liv•••••8877');

  const vaultInDb = await DeveloperVault.findOne({ category: 'email' }).lean();
  const decrypted = decryptObject(vaultInDb.encryptedSecrets);
  assert.equal(decrypted.apiKeyOrPass, 're_live_supersecret_998877');

  // Feature Flag toggle & enforcement
  const disableCoupons = await api('/api/v1/dev/features', {
    method: 'PATCH',
    cookie: unlock.cookie,
    body: { enableCouponsAndPromos: false },
  });
  assert.equal(disableCoupons.status, 200);

  const couponBlocked = await api('/api/v1/public/coupons/validate', {
    method: 'POST',
    body: { code: 'WELCOME15', nights: 2 },
  });
  assert.equal(couponBlocked.status, 403);

  // Re-enable coupons for remaining tests
  await api('/api/v1/dev/features', {
    method: 'PATCH',
    cookie: unlock.cookie,
    body: { enableCouponsAndPromos: true },
  });

  // Diagnostics & Error Flagging probe
  const diag = await api('/api/v1/dev/diagnostics/run', { method: 'POST', cookie: unlock.cookie });
  assert.equal(diag.status, 200);
  assert.ok(diag.data.diagnostics.checks.some((c) => c.key === 'database' && c.status === 'HEALTHY'));

  const simErr = await api('/api/v1/dev/errors/test', {
    method: 'POST',
    cookie: unlock.cookie,
    body: { source: 'STORAGE' },
  });
  assert.equal(simErr.status, 200);
  assert.ok(simErr.data.diagnostics.unresolvedErrorCount >= 1);

  const clearErrs = await api('/api/v1/dev/errors/resolve-all', {
    method: 'POST',
    cookie: unlock.cookie,
  });
  assert.equal(clearErrs.status, 200);
  assert.equal(clearErrs.data.diagnostics.unresolvedErrorCount, 0);
});

test('3. Concurrent double-booking prevention & Contact Inquiry cross-client consistency', async () => {
  const boot = await api('/api/v1/public/bootstrap');
  assert.equal(boot.status, 200);
  const studio = boot.data.rooms.find((r) => r.slug === 'poolside-terrace-studio');
  assert.ok(studio);
  assert.equal(studio.physicalRooms.length, 2);

  // Fire 5 simultaneous booking requests for the 2-room category on identical dates
  const attempts = Array.from({ length: 5 }).map((_, i) =>
    api('/api/v1/public/bookings', {
      method: 'POST',
      body: {
        roomCategoryId: studio.id,
        checkIn: '2027-01-10',
        checkOut: '2027-01-12',
        adults: 2,
        guestName: `Concurrent Guest ${i}`,
        guestEmail: `cg${i}@example.com`,
        guestPhone: '+91 90000 11111',
      },
    })
  );

  const results = await Promise.all(attempts);
  const successes = results.filter((r) => r.status === 201);
  const conflicts = results.filter((r) => r.status === 409);
  assert.equal(successes.length, 2);
  assert.equal(conflicts.length, 3);
  assert.notEqual(
    successes[0].data.booking.assignedRoomNumber,
    successes[1].data.booking.assignedRoomNumber
  );

  // Contact Inquiry -> Admin Inbox -> Reply & Resolve persistence
  const contactRes = await api('/api/v1/public/contact', {
    method: 'POST',
    body: {
      name: 'Priya Bose',
      email: 'priya.bose@example.com',
      phone: '+91 98301 00998',
      subject: 'Honeymoon Villa Inquiry',
      message: 'Please share decoration package prices.',
    },
  });
  assert.equal(contactRes.status, 201);

  const adminLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'owner@aureliagrand.com', password: 'Admin@2026!' },
  });
  const adminBoot = await api('/api/v1/admin/bootstrap', { cookie: adminLogin.cookie });
  assert.equal(adminBoot.status, 200);
  const foundInq = adminBoot.data.contactMessages.find((c) => c.email === 'priya.bose@example.com');
  assert.ok(foundInq);
  assert.equal(foundInq.status, 'NEW');

  const resolve = await api(`/api/v1/admin/contacts/${foundInq.id}`, {
    method: 'PATCH',
    cookie: adminLogin.cookie,
    body: { status: 'RESOLVED', adminNote: 'Sent honeymoon package brochure.', sendReplyEmail: true },
  });
  assert.equal(resolve.status, 200);

  // Fresh fetch confirms DB consistency
  const adminBoot2 = await api('/api/v1/admin/bootstrap', { cookie: adminLogin.cookie });
  const updatedInq = adminBoot2.data.contactMessages.find((c) => c.id === foundInq.id);
  assert.equal(updatedInq.status, 'RESOLVED');
  assert.equal(updatedInq.adminNote, 'Sent honeymoon package brochure.');
});

test('4. Cancellation window cutoff, cancellation fees, block mode, and Dev Console toggle', async () => {
  const isoDaysFromNow = (delta) =>
    new Date(Date.now() + delta * 86400000).toISOString().split('T')[0];

  const [guestLogin, adminLogin, devLogin, boot] = await Promise.all([
    api('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'testguest@example.com', password: 'NewStrongPass@456' },
    }),
    api('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'owner@aureliagrand.com', password: 'Admin@2026!' },
    }),
    api('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'dev@aurelia-agency.io', password: 'Dev@Secure2026!' },
    }),
    api('/api/v1/public/bootstrap'),
  ]);
  assert.equal(guestLogin.status, 200);
  assert.equal(adminLogin.status, 200);
  assert.equal(devLogin.status, 200);

  const devDoc = await User.findOne({ role: 'DEVELOPER' }).select('+totpSecretEncrypted');
  const { secret } = decryptObject(devDoc.totpSecretEncrypted);
  const unlock = await api('/api/v1/dev/unlock', {
    method: 'POST',
    cookie: devLogin.cookie,
    body: { password: 'Dev@Secure2026!', totpCode: generateTotpCode(secret) },
  });
  assert.equal(unlock.status, 200);

  const room = boot.data.rooms[0];
  assert.ok(room);

  // Ensure cancellation charges feature is ON and set 3-day free window + ₹1500 flat fee
  await api('/api/v1/dev/features', {
    method: 'PATCH',
    cookie: unlock.cookie,
    body: { enableCancellationCharges: true },
  });
  const setOps = await api('/api/v1/admin/settings', {
    method: 'PUT',
    cookie: adminLogin.cookie,
    body: {
      operations: {
        ...boot.data.settings.operations,
        freeCancellationDays: 3,
        cancellationHours: 72,
        cancellationChargeEnabled: true,
        cancellationChargeType: 'FLAT',
        cancellationChargeValue: 1500,
        allowCancelAfterCutoff: true,
      },
    },
  });
  assert.equal(setOps.status, 200);

  // A. Inside free window (10 days ahead) -> ₹0 fee, full refund
  const freeBook = await api('/api/v1/public/bookings', {
    method: 'POST',
    cookie: guestLogin.cookie,
    body: {
      roomCategoryId: room.id,
      checkIn: isoDaysFromNow(10),
      checkOut: isoDaysFromNow(12),
      adults: 2,
      guestName: 'Test Guest',
      guestEmail: 'testguest@example.com',
      guestPhone: '9876543210',
    },
  });
  assert.equal(freeBook.status, 201);
  const cancelFree = await api(`/api/v1/public/bookings/${freeBook.data.booking.id}/cancel`, {
    method: 'POST',
    cookie: guestLogin.cookie,
  });
  assert.equal(cancelFree.status, 200);
  assert.equal(cancelFree.data.booking.cancellationFee, 0);
  assert.equal(cancelFree.data.booking.refundAmount, cancelFree.data.booking.paidAmount);

  // B. Past cutoff (1 day ahead < 3 days window) -> ₹1500 fee charged
  const lateBook = await api('/api/v1/public/bookings', {
    method: 'POST',
    cookie: guestLogin.cookie,
    body: {
      roomCategoryId: room.id,
      checkIn: isoDaysFromNow(1),
      checkOut: isoDaysFromNow(3),
      adults: 2,
      guestName: 'Test Guest',
      guestEmail: 'testguest@example.com',
      guestPhone: '9876543210',
    },
  });
  assert.equal(lateBook.status, 201);
  const cancelLate = await api(`/api/v1/public/bookings/${lateBook.data.booking.id}/cancel`, {
    method: 'POST',
    cookie: guestLogin.cookie,
  });
  assert.equal(cancelLate.status, 200);
  assert.equal(cancelLate.data.booking.cancellationFee, 1500);
  assert.equal(
    cancelLate.data.booking.refundAmount,
    Math.max(0, lateBook.data.booking.paidAmount - 1500)
  );

  // C. Admin blocks post-cutoff self-cancellation
  await api('/api/v1/admin/settings', {
    method: 'PUT',
    cookie: adminLogin.cookie,
    body: {
      operations: {
        ...setOps.data.settings.operations,
        allowCancelAfterCutoff: false,
      },
    },
  });
  const blockedBook = await api('/api/v1/public/bookings', {
    method: 'POST',
    cookie: guestLogin.cookie,
    body: {
      roomCategoryId: room.id,
      checkIn: isoDaysFromNow(2),
      checkOut: isoDaysFromNow(4),
      adults: 2,
      guestName: 'Test Guest',
      guestEmail: 'testguest@example.com',
      guestPhone: '9876543210',
    },
  });
  assert.equal(blockedBook.status, 201);
  const blockedCancel = await api(`/api/v1/public/bookings/${blockedBook.data.booking.id}/cancel`, {
    method: 'POST',
    cookie: guestLogin.cookie,
  });
  assert.equal(blockedCancel.status, 400);

  // D. Super-Admin disables enableCancellationCharges -> guest can cancel freely with ₹0 fee
  await api('/api/v1/dev/features', {
    method: 'PATCH',
    cookie: unlock.cookie,
    body: { enableCancellationCharges: false },
  });
  const toggleFreeCancel = await api(`/api/v1/public/bookings/${blockedBook.data.booking.id}/cancel`, {
    method: 'POST',
    cookie: guestLogin.cookie,
  });
  assert.equal(toggleFreeCancel.status, 200);
  assert.equal(toggleFreeCancel.data.booking.cancellationFee, 0);
});

test('5. Admin direct password reset (no verification) vs Dev TOTP Authenticator password change', async () => {
  const [adminLogin, devLogin] = await Promise.all([
    api('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'owner@aureliagrand.com', password: 'Admin@2026!' },
    }),
    api('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'dev@aurelia-agency.io', password: 'Dev@Secure2026!' },
    }),
  ]);
  assert.equal(adminLogin.status, 200);
  assert.equal(devLogin.status, 200);

  const adminBoot = await api('/api/v1/admin/bootstrap', { cookie: adminLogin.cookie });
  assert.equal(adminBoot.status, 200);
  const staffUser = adminBoot.data.users.find((u) => u.role === 'STAFF');
  const adminUser = adminBoot.data.users.find((u) => u.role === 'ADMIN');
  assert.ok(staffUser);
  assert.ok(adminUser);

  // 1. Admin changes Staff password without any old-password or OTP verification
  const staffPassRes = await api(`/api/v1/admin/users/${staffUser.id}/password`, {
    method: 'PATCH',
    cookie: adminLogin.cookie,
    body: { newPassword: 'StaffNewPass@2026!' },
  });
  assert.equal(staffPassRes.status, 200);

  const staffOldLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { email: staffUser.email, password: 'Staff@2026!' },
  });
  assert.equal(staffOldLogin.status, 401);

  const staffNewLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { email: staffUser.email, password: 'StaffNewPass@2026!' },
  });
  assert.equal(staffNewLogin.status, 200);

  // 2. Admin changes own/Admin account password cleanly without verification
  const adminSelfPass = await api(`/api/v1/admin/users/${adminUser.id}/password`, {
    method: 'PATCH',
    cookie: adminLogin.cookie,
    body: { newPassword: 'AdminNewPass@2026!' },
  });
  assert.equal(adminSelfPass.status, 200);

  const adminNewLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { email: adminUser.email, password: 'AdminNewPass@2026!' },
  });
  assert.equal(adminNewLogin.status, 200);

  // 3. Admin CANNOT change Developer password via admin route -> 403
  const devDoc = await User.findOne({ role: 'DEVELOPER' }).select('+totpSecretEncrypted');
  const blockedDevChange = await api(`/api/v1/admin/users/${devDoc._id}/password`, {
    method: 'PATCH',
    cookie: adminNewLogin.cookie,
    body: { newPassword: 'HackerPassword@123' },
  });
  assert.equal(blockedDevChange.status, 403);

  // 4. Developer unlocks Step-Up Vault, then tests password rotation with wrong vs valid TOTP
  const { secret } = decryptObject(devDoc.totpSecretEncrypted);
  const unlock = await api('/api/v1/dev/unlock', {
    method: 'POST',
    cookie: devLogin.cookie,
    body: { password: 'Dev@Secure2026!', totpCode: generateTotpCode(secret) },
  });
  assert.equal(unlock.status, 200);

  const consoleData = await api('/api/v1/dev/console', { cookie: unlock.cookie });
  assert.equal(consoleData.status, 200);
  assert.ok(consoleData.data.adminUsers.some((u) => u.role === 'ADMIN'));
  assert.equal(consoleData.data.devSecurity.is2FAEnabled, true);

  // Reject invalid 6-digit TOTP (unless 000000 happens to be the live code, use a guaranteed mismatch)
  const validTotp = generateTotpCode(secret);
  const wrongTotp = validTotp === '000000' ? '111111' : '000000';
  const badDevPass = await api('/api/v1/dev/password', {
    method: 'PATCH',
    cookie: unlock.cookie,
    body: { newPassword: 'DevNewPass@2026!', totpCode: wrongTotp },
  });
  assert.equal(badDevPass.status, 401);

  const goodDevPass = await api('/api/v1/dev/password', {
    method: 'PATCH',
    cookie: unlock.cookie,
    body: { newPassword: 'DevNewPass@2026!', totpCode: validTotp },
  });
  assert.equal(goodDevPass.status, 200);

  const devOldLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'dev@aurelia-agency.io', password: 'Dev@Secure2026!' },
  });
  assert.equal(devOldLogin.status, 401);

  const devNewLogin = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { email: 'dev@aurelia-agency.io', password: 'DevNewPass@2026!' },
  });
  assert.equal(devNewLogin.status, 200);

  // 5. Dev Console can reset Admin password without verification (using refreshed cookies post password change)
  const devAdminReset = await api(`/api/v1/dev/admin-users/${adminUser.id}/password`, {
    method: 'PATCH',
    cookie: goodDevPass.cookie,
    body: { newPassword: 'AdminFromDev@2026!' },
  });
  assert.equal(devAdminReset.status, 200);

  const adminAfterDevReset = await api('/api/v1/auth/login', {
    method: 'POST',
    body: { email: adminUser.email, password: 'AdminFromDev@2026!' },
  });
  assert.equal(adminAfterDevReset.status, 200);

  // 6. Maintenance Mode ON -> blocks Admin & Public with 503 while Developer bypasses
  const maintOn = await api('/api/v1/dev/providers/system', {
    method: 'PUT',
    cookie: goodDevPass.cookie,
    body: { publicConfig: { maintenanceMode: true } },
  });
  assert.equal(maintOn.status, 200);

  const adminBlockedMaint = await api('/api/v1/admin/bootstrap', { cookie: adminAfterDevReset.cookie });
  assert.equal(adminBlockedMaint.status, 503);
  assert.equal(adminBlockedMaint.data.maintenance, true);

  const devAllowedMaint = await api('/api/v1/admin/bootstrap', { cookie: devNewLogin.cookie });
  assert.equal(devAllowedMaint.status, 200);

  // Restore Maintenance Mode OFF cleanly
  const maintOff = await api('/api/v1/dev/providers/system', {
    method: 'PUT',
    cookie: goodDevPass.cookie,
    body: { publicConfig: { maintenanceMode: false } },
  });
  assert.equal(maintOff.status, 200);
});
