import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import {
  AddonCatalog,
  Booking,
  ContactInquiry,
  Counter,
  Coupon,
  HotelSettings,
  RefreshSession,
  Review,
  RoomCategory,
  User,
} from '../models/index.js';
import { rejectIfMaintenanceMode, requireFeature, requireRole, validate, verifyAuth } from '../middleware/security.js';
import { calculateStayPricingServer } from '../services/billing.service.js';
import { acquireAtomicRoomLock, releaseBookingLocks } from '../services/bookingLock.service.js';
import { dispatchEmail } from '../services/adapters.service.js';
import { writeAudit } from '../services/audit.service.js';
import { formatBookingDoc, formatRoomDoc } from './public.routes.js';
import { issueSessionTokens } from './auth.routes.js';

const router = express.Router();

router.use(verifyAuth);
router.use(requireRole('ADMIN', 'STAFF', 'DEVELOPER'));
router.use(rejectIfMaintenanceMode);

router.get('/bootstrap', async (req, res, next) => {
  try {
    const [settings, rooms, addons, coupons, bookings, reviews, users, contacts] = await Promise.all([
      HotelSettings.findById('default').lean(),
      RoomCategory.find().sort({ basePrice: 1 }).lean(),
      AddonCatalog.find().lean(),
      Coupon.find().sort({ createdAt: -1 }).lean(),
      Booking.find().sort({ createdAt: -1 }).lean(),
      Review.find().sort({ createdAt: -1 }).lean(),
      User.find({ role: { $ne: 'DEVELOPER' } }).sort({ createdAt: -1 }).lean(),
      ContactInquiry.find().sort({ createdAt: -1 }).lean(),
    ]);

    return res.json({
      ok: true,
      settings,
      rooms: rooms.map((r) => formatRoomDoc(r)),
      addons: addons.map((a) => ({
        id: String(a._id),
        name: a.name,
        description: a.description,
        price: a.price,
        unit: a.unit,
        showAtCheckout: a.showAtCheckout,
        category: a.category,
      })),
      coupons: coupons.map((c) => ({
        id: String(c._id),
        code: c.code,
        type: c.type,
        value: c.value,
        minNights: c.minNights,
        maxDiscount: c.maxDiscount,
        usedCount: c.usedCount,
        isActive: c.isActive,
      })),
      bookings: bookings.map(formatBookingDoc),
      reviews: reviews.map((r) => ({
        id: String(r._id),
        guestName: r.guestName,
        roomName: r.roomName,
        rating: r.rating,
        comment: r.comment,
        date: r.date,
        isApproved: r.isApproved,
        reply: r.reply,
      })),
      users: users.map((u) => ({
        id: String(u._id),
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        authMethod: u.authMethod,
        isVerified: u.isVerified,
        status: u.status,
        joinedAt: u.createdAt ? new Date(u.createdAt).toISOString().split('T')[0] : '',
      })),
      contactMessages: contacts.map((c) => ({
        id: String(c._id),
        name: c.name,
        email: c.email,
        phone: c.phone,
        subject: c.subject,
        message: c.message,
        status: c.status,
        adminNote: c.adminNote,
        repliedAt: c.repliedAt,
        createdAt: c.createdAt ? new Date(c.createdAt).toLocaleString('en-IN') : '',
      })),
    });
  } catch (err) {
    next(err);
  }
});

// Admin can update branding, theme, invoiceConfig, policies, SEO, socials — NEVER featureFlags!
router.put('/settings', requireRole('ADMIN', 'DEVELOPER'), async (req, res, next) => {
  try {
    const existing = await HotelSettings.findById('default');
    if (!existing) return res.status(404).json({ ok: false, error: 'Settings missing.' });

    const allowedKeys = [
      'hotelName',
      'shortName',
      'tagline',
      'description',
      'tags',
      'heroImage',
      'heroImages',
      'galleryImages',
      'theme',
      'contact',
      'socials',
      'operations',
      'seo',
      'invoiceConfig',
      'policies',
    ];
    for (const k of allowedKeys) {
      if (req.body[k] !== undefined) {
        existing[k] = req.body[k];
      }
    }
    await existing.save();
    await writeAudit({ req, action: 'UPDATED_HOTEL_SETTINGS', target: Object.keys(req.body).join(', ') });
    return res.json({ ok: true, settings: existing.toObject() });
  } catch (err) {
    next(err);
  }
});

function pickAllowed(body, keys) {
  const out = {};
  for (const k of keys) {
    if (body && body[k] !== undefined) out[k] = body[k];
  }
  return out;
}

const ROOM_ALLOWED_FIELDS = [
  'name',
  'categoryBadge',
  'shortDesc',
  'description',
  'basePrice',
  'weekendSurgePercent',
  'sizeSqFt',
  'maxAdults',
  'maxChildren',
  'bedType',
  'viewType',
  'amenities',
  'images',
  'physicalRooms',
  'mealPlans',
  'isActive',
];

// Rooms CRUD
router.post('/rooms', requireRole('ADMIN', 'DEVELOPER'), async (req, res, next) => {
  try {
    const slug =
      req.body.slug ||
      String(req.body.name || 'suite')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
    const payload = pickAllowed(req.body, ROOM_ALLOWED_FIELDS);
    const created = await RoomCategory.create({ ...payload, slug: `${slug}-${Date.now().toString().slice(-4)}` });
    await writeAudit({ req, action: 'CREATED_ROOM_CATEGORY', target: created.name });
    return res.status(201).json({ ok: true, room: formatRoomDoc(created) });
  } catch (err) {
    next(err);
  }
});

router.put('/rooms/:id', requireRole('ADMIN', 'DEVELOPER'), async (req, res, next) => {
  try {
    const payload = pickAllowed(req.body, ROOM_ALLOWED_FIELDS);
    const updated = await RoomCategory.findByIdAndUpdate(req.params.id, payload, { new: true });
    if (!updated) return res.status(404).json({ ok: false, error: 'Room not found.' });
    await writeAudit({ req, action: 'UPDATED_ROOM_CATEGORY', target: updated.name });
    return res.json({ ok: true, room: formatRoomDoc(updated) });
  } catch (err) {
    next(err);
  }
});

router.patch('/rooms/:id/physical/:unitId', async (req, res, next) => {
  try {
    const room = await RoomCategory.findById(req.params.id);
    if (!room) return res.status(404).json({ ok: false, error: 'Room not found.' });
    const unit = room.physicalRooms.find((u) => u.id === req.params.unitId || String(u._id) === req.params.unitId);
    if (!unit) return res.status(404).json({ ok: false, error: 'Physical room unit not found.' });
    unit.status = req.body.status;
    await room.save();
    return res.json({ ok: true, room: formatRoomDoc(room) });
  } catch (err) {
    next(err);
  }
});

// Walk-in booking
router.post('/bookings', async (req, res, next) => {
  try {
    const { roomCategoryId, guestName, guestEmail, guestPhone, checkIn, checkOut, paidNow } = req.body;
    const [settings, room] = await Promise.all([
      HotelSettings.findById('default').lean(),
      RoomCategory.findById(roomCategoryId).lean(),
    ]);
    if (!room) return res.status(404).json({ ok: false, error: 'Room not found.' });

    const pricing = calculateStayPricingServer({ room, checkIn, checkOut, settings });
    const counter = await Counter.findOneAndUpdate(
      { _id: 'booking_seq' },
      { $inc: { seq: 1 } },
      { upsert: true, new: true }
    );
    const seq = counter.seq + 1050;
    const bookingRef = `BK-2026-${seq}`;
    const prefix = settings?.invoiceConfig?.invoicePrefix || 'AGR-2026-';
    const invoiceNumber = `${prefix}${String(seq).padStart(4, '0')}`;

    const lockResult = await acquireAtomicRoomLock({ roomCategoryId, checkIn, checkOut, bookingRef });
    const paid = Number(paidNow || 0);

    const created = await Booking.create({
      bookingRef,
      invoiceNumber,
      roomCategoryId: room._id,
      roomName: room.name,
      assignedRoomNumber: lockResult.assignedRoomNumber,
      guestName,
      guestEmail: guestEmail || 'walkin@hotel.local',
      guestPhone,
      checkIn,
      checkOut,
      nights: pricing.nights,
      paymentMethod: 'DESK_CASH_UPI',
      paymentStatus: paid >= pricing.totalAmount ? 'PAID' : paid > 0 ? 'PARTIAL' : 'PENDING',
      paidAmount: paid,
      status: 'CHECKED_IN',
      source: 'WALK_IN',
      lineItems: pricing.lineItems,
      totalAmount: pricing.totalAmount,
    });

    await writeAudit({ req, action: 'WALKIN_BOOKING_CREATED', target: bookingRef });
    return res.status(201).json({ ok: true, booking: formatBookingDoc(created) });
  } catch (err) {
    next(err);
  }
});

router.patch('/bookings/:bookingRef', async (req, res, next) => {
  try {
    const booking = await Booking.findOne({ bookingRef: req.params.bookingRef });
    if (!booking) return res.status(404).json({ ok: false, error: 'Booking not found.' });
    const allowedPatch = pickAllowed(req.body, [
      'status',
      'assignedRoomNumber',
      'paymentStatus',
      'paidAmount',
      'paymentMethod',
      'specialRequest',
    ]);
    Object.assign(booking, allowedPatch);
    await booking.save();

    if (['CANCELLED', 'NO_SHOW', 'CHECKED_OUT'].includes(booking.status)) {
      await releaseBookingLocks(booking.bookingRef);
    }
    await writeAudit({ req, action: 'UPDATED_BOOKING', target: `${booking.bookingRef} -> ${booking.status}` });
    return res.json({ ok: true, booking: formatBookingDoc(booking) });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/bookings/:bookingRef/line-items',
  requireFeature('enableAddonsAndServices'),
  async (req, res, next) => {
    try {
      const booking = await Booking.findOne({ bookingRef: req.params.bookingRef });
      if (!booking) return res.status(404).json({ ok: false, error: 'Booking not found.' });

      const item = {
        id: `li-${Date.now()}`,
        label: String(req.body.label || 'Extra Service'),
        qty: Number(req.body.qty || 1),
        unitPrice: Number(req.body.unitPrice || 0),
        total: Number(req.body.total || 0),
        type: req.body.type || 'ADDON',
      };
      booking.lineItems.push(item);
      booking.totalAmount = Math.max(
        0,
        booking.lineItems.reduce((sum, li) => sum + Number(li.total || 0), 0)
      );
      booking.paymentStatus =
        booking.paidAmount >= booking.totalAmount ? 'PAID' : booking.paidAmount > 0 ? 'PARTIAL' : 'PENDING';
      await booking.save();
      return res.json({ ok: true, booking: formatBookingDoc(booking) });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/bookings/:bookingRef/line-items/:itemId',
  requireFeature('enableAddonsAndServices'),
  async (req, res, next) => {
    try {
      const booking = await Booking.findOne({ bookingRef: req.params.bookingRef });
      if (!booking) return res.status(404).json({ ok: false, error: 'Booking not found.' });
      booking.lineItems = booking.lineItems.filter((li) => li.id !== req.params.itemId);
      booking.totalAmount = Math.max(
        0,
        booking.lineItems.reduce((sum, li) => sum + Number(li.total || 0), 0)
      );
      booking.paymentStatus =
        booking.paidAmount >= booking.totalAmount ? 'PAID' : booking.paidAmount > 0 ? 'PARTIAL' : 'PENDING';
      await booking.save();
      return res.json({ ok: true, booking: formatBookingDoc(booking) });
    } catch (err) {
      next(err);
    }
  }
);

// Addons & Coupons
router.post('/addons', requireRole('ADMIN', 'DEVELOPER'), requireFeature('enableAddonsAndServices'), async (req, res, next) => {
  try {
    const a = await AddonCatalog.create(req.body);
    return res.status(201).json({
      ok: true,
      addon: { id: String(a._id), name: a.name, description: a.description, price: a.price, unit: a.unit, showAtCheckout: a.showAtCheckout, category: a.category },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/addons/:id', requireRole('ADMIN', 'DEVELOPER'), requireFeature('enableAddonsAndServices'), async (req, res, next) => {
  try {
    await AddonCatalog.findByIdAndDelete(req.params.id);
    return res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/coupons', requireRole('ADMIN', 'DEVELOPER'), requireFeature('enableCouponsAndPromos'), async (req, res, next) => {
  try {
    const c = await Coupon.create(req.body);
    return res.status(201).json({
      ok: true,
      coupon: { id: String(c._id), code: c.code, type: c.type, value: c.value, minNights: c.minNights, maxDiscount: c.maxDiscount, usedCount: c.usedCount, isActive: c.isActive },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/coupons/:id/toggle', requireRole('ADMIN', 'DEVELOPER'), requireFeature('enableCouponsAndPromos'), async (req, res, next) => {
  try {
    const c = await Coupon.findById(req.params.id);
    if (!c) return res.status(404).json({ ok: false, error: 'Coupon not found.' });
    c.isActive = !c.isActive;
    await c.save();
    return res.json({ ok: true, isActive: c.isActive });
  } catch (err) {
    next(err);
  }
});

// Reviews, Users, Contact Inquiries
router.patch('/reviews/:id', requireRole('ADMIN', 'DEVELOPER'), requireFeature('enableGuestReviews'), async (req, res, next) => {
  try {
    const r = await Review.findByIdAndUpdate(req.params.id, req.body, { new: true });
    return res.json({ ok: true, review: r });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id/status', requireRole('ADMIN', 'DEVELOPER'), async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.role === 'DEVELOPER') {
      return res.status(403).json({ ok: false, error: 'Cannot modify this account.' });
    }
    user.status = user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    await user.save();
    await writeAudit({ req, action: 'USER_STATUS_CHANGED', target: `${user.email} -> ${user.status}` });
    return res.json({ ok: true, status: user.status });
  } catch (err) {
    next(err);
  }
});

// Direct Admin/Staff/Guest password update without verification (never allows DEVELOPER)
router.patch(
  '/users/:id/password',
  requireRole('ADMIN', 'DEVELOPER'),
  validate(
    z.object({
      newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
    })
  ),
  async (req, res, next) => {
    try {
      const target = await User.findById(req.params.id);
      if (!target) {
        return res.status(404).json({ ok: false, error: 'Account not found.' });
      }
      if (target.role === 'DEVELOPER') {
        return res.status(403).json({
          ok: false,
          error: '403 Forbidden: Developer password can only be updated in Developer Console with TOTP Authenticator.',
        });
      }

      target.passwordHash = await bcrypt.hash(req.validated.newPassword, 12);
      target.tokenVersion = (target.tokenVersion || 0) + 1;
      target.failedLoginAttempts = 0;
      target.lockUntil = null;
      await target.save();

      await RefreshSession.updateMany({ userId: target._id }, { revokedAt: new Date() });

      // Keep the acting Admin's own active browser session signed in when updating their own password
      if (String(target._id) === String(req.user._id)) {
        await issueSessionTokens({ user: target, req, res });
      }

      await writeAudit({
        req,
        action: 'ADMIN_PASSWORD_CHANGED',
        target: `${target.email} (${target.role})`,
      });
      return res.json({
        ok: true,
        message: `Password updated for ${target.name} (${target.role}).`,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/contacts/:id',
  validate(
    z.object({
      status: z.enum(['NEW', 'IN_PROGRESS', 'RESOLVED']).optional(),
      adminNote: z.string().optional(),
      sendReplyEmail: z.boolean().optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const contact = await ContactInquiry.findById(req.params.id);
      if (!contact) return res.status(404).json({ ok: false, error: 'Inquiry not found.' });
      if (req.validated.status) contact.status = req.validated.status;
      if (req.validated.adminNote !== undefined) contact.adminNote = req.validated.adminNote;
      if (req.validated.sendReplyEmail && req.validated.adminNote) {
        contact.repliedAt = new Date().toLocaleString('en-IN');
        await dispatchEmail({
          to: contact.email,
          subject: `Re: ${contact.subject}`,
          text: req.validated.adminNote,
        });
      }
      await contact.save();
      await writeAudit({ req, action: 'CONTACT_INQUIRY_UPDATED', target: `${contact.email} -> ${contact.status}` });
      return res.json({ ok: true, contact });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/contacts/:id', async (req, res, next) => {
  try {
    await ContactInquiry.findByIdAndDelete(req.params.id);
    return res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
