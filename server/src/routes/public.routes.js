import express from 'express';
import { z } from 'zod';
import {
  AddonCatalog,
  Booking,
  ContactInquiry,
  Counter,
  Coupon,
  DeveloperVault,
  HotelSettings,
  Review,
  RoomCategory,
} from '../models/index.js';
import {
  attachUserIfPresent,
  publicWriteLimiter,
  rejectIfMaintenanceMode,
  requireFeature,
  validate,
  verifyAuth,
} from '../middleware/security.js';
import { calculateCancellationOutcome, calculateStayPricingServer } from '../services/billing.service.js';
import {
  acquireAtomicRoomLock,
  getCategoryAvailability,
  releaseBookingLocks,
} from '../services/bookingLock.service.js';
import { dispatchEmail, dispatchSms } from '../services/adapters.service.js';
import { writeAudit } from '../services/audit.service.js';

const router = express.Router();

function formatRoomDoc(doc, avail = null) {
  return {
    id: String(doc._id),
    slug: doc.slug,
    name: doc.name,
    categoryBadge: doc.categoryBadge,
    shortDesc: doc.shortDesc,
    description: doc.description,
    basePrice: doc.basePrice,
    weekendSurgePercent: doc.weekendSurgePercent,
    sizeSqFt: doc.sizeSqFt,
    maxAdults: doc.maxAdults,
    maxChildren: doc.maxChildren,
    bedType: doc.bedType,
    viewType: doc.viewType,
    amenities: doc.amenities || [],
    images: doc.images || [],
    physicalRooms: doc.physicalRooms || [],
    mealPlans: doc.mealPlans || [],
    rating: doc.rating,
    reviewCount: doc.reviewCount,
    isActive: doc.isActive,
    ...(avail ? { availability: avail } : {}),
  };
}

function formatBookingDoc(b) {
  return {
    id: b.bookingRef,
    _id: String(b._id),
    invoiceNumber: b.invoiceNumber,
    roomCategoryId: String(b.roomCategoryId),
    roomName: b.roomName,
    assignedRoomNumber: b.assignedRoomNumber,
    guestId: b.guestId ? String(b.guestId) : null,
    guestName: b.guestName,
    guestEmail: b.guestEmail,
    guestPhone: b.guestPhone,
    checkIn: b.checkIn,
    checkOut: b.checkOut,
    nights: b.nights,
    adults: b.adults,
    children: b.children,
    mealPlanCode: b.mealPlanCode,
    mealPlanName: b.mealPlanName,
    couponCode: b.couponCode,
    paymentMethod: b.paymentMethod,
    paymentStatus: b.paymentStatus,
    paidAmount: b.paidAmount,
    status: b.status,
    source: b.source,
    lineItems: b.lineItems || [],
    totalAmount: b.totalAmount,
    cancellationFee: b.cancellationFee || 0,
    refundAmount: b.refundAmount || 0,
    cancelledAt: b.cancelledAt || null,
    createdAt: b.createdAt ? new Date(b.createdAt).toISOString().split('T')[0] : '',
  };
}

router.get('/bootstrap', async (req, res, next) => {
  try {
    const { checkIn, checkOut } = req.query;
    const [settings, rooms, addons, reviews, vaults] = await Promise.all([
      HotelSettings.findById('default').lean(),
      RoomCategory.find({ isActive: true }).sort({ basePrice: 1 }).lean(),
      AddonCatalog.find().lean(),
      Review.find({ isApproved: true }).sort({ createdAt: -1 }).lean(),
      DeveloperVault.find({ category: { $in: ['oauth', 'payment', 'sms', 'system'] } }).lean(),
    ]);

    const flags = settings?.featureFlags || {};
    const roomsWithAvail = await Promise.all(
      rooms.map(async (r) => {
        const avail = await getCategoryAvailability(r._id, checkIn, checkOut);
        return formatRoomDoc(r, avail);
      })
    );

    const vaultMap = Object.fromEntries(vaults.map((v) => [v.category, v]));
    const publicCapabilities = {
      oauth: {
        googleEnabled: Boolean(vaultMap.oauth?.publicConfig?.googleEnabled),
        phoneOtpEnabled: Boolean(vaultMap.oauth?.publicConfig?.phoneOtpEnabled && vaultMap.sms?.isEnabled),
        emailVerificationRequired: Boolean(vaultMap.oauth?.publicConfig?.emailVerificationRequired),
      },
      sms: {
        isEnabled: Boolean(vaultMap.sms?.isEnabled),
      },
      payment: {
        provider: vaultMap.payment?.provider || 'pay_at_hotel',
        isEnabled: Boolean(vaultMap.payment?.isEnabled),
        partialAdvancePercent: Number(vaultMap.payment?.publicConfig?.partialAdvancePercent || 25),
        payAtHotelEnabled: vaultMap.payment?.publicConfig?.payAtHotelEnabled !== false,
      },
      system: {
        maintenanceMode: Boolean(vaultMap.system?.publicConfig?.maintenanceMode),
      },
    };

    return res.json({
      ok: true,
      settings,
      featureFlags: flags,
      rooms: roomsWithAvail,
      addons: flags.enableAddonsAndServices
        ? addons.map((a) => ({
            id: String(a._id),
            name: a.name,
            description: a.description,
            price: a.price,
            unit: a.unit,
            showAtCheckout: a.showAtCheckout,
            category: a.category,
          }))
        : [],
      reviews: flags.enableGuestReviews
        ? reviews.map((r) => ({
            id: String(r._id),
            guestName: r.guestName,
            roomName: r.roomName,
            rating: r.rating,
            comment: r.comment,
            date: r.date,
            isApproved: r.isApproved,
            reply: r.reply,
          }))
        : [],
      publicCapabilities,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/availability', async (req, res, next) => {
  try {
    const { roomCategoryId, checkIn, checkOut } = req.query;
    if (!roomCategoryId) {
      return res.status(400).json({ ok: false, error: 'roomCategoryId is required.' });
    }
    const avail = await getCategoryAvailability(roomCategoryId, checkIn, checkOut);
    return res.json({ ok: true, ...avail });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/coupons/validate',
  requireFeature('enableCouponsAndPromos'),
  validate(z.object({ code: z.string().min(1), nights: z.number().int().min(1).default(1) })),
  async (req, res, next) => {
    try {
      const { code, nights } = req.validated;
      const coupon = await Coupon.findOne({ code: code.toUpperCase(), isActive: true }).lean();
      if (!coupon) {
        return res.status(404).json({ ok: false, error: 'Invalid or expired promo code.' });
      }
      if (nights < (coupon.minNights || 1)) {
        return res.status(400).json({
          ok: false,
          error: `Coupon ${coupon.code} requires at least ${coupon.minNights} nights.`,
        });
      }
      return res.json({
        ok: true,
        coupon: {
          id: String(coupon._id),
          code: coupon.code,
          type: coupon.type,
          value: coupon.value,
          minNights: coupon.minNights,
          maxDiscount: coupon.maxDiscount,
          isActive: coupon.isActive,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

const bookingCreateSchema = z.object({
  roomCategoryId: z.string().min(1),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  adults: z.number().int().min(1).max(10).default(2),
  children: z.number().int().min(0).max(8).default(0),
  mealPlanCode: z.string().optional().default('EP'),
  selectedAddonIds: z.array(z.string()).optional().default([]),
  couponCode: z.string().nullable().optional(),
  paymentMode: z.enum(['PAY_AT_HOTEL', 'ONLINE_ADVANCE', 'ONLINE_FULL']).default('PAY_AT_HOTEL'),
  guestName: z.string().min(2),
  guestEmail: z.string().email(),
  guestPhone: z.string().min(6),
  specialRequest: z.string().optional().default(''),
});

router.post(
  '/bookings',
  publicWriteLimiter,
  attachUserIfPresent,
  rejectIfMaintenanceMode,
  validate(bookingCreateSchema),
  async (req, res, next) => {
    try {
      const body = req.validated;
      if (new Date(body.checkOut) <= new Date(body.checkIn)) {
        return res.status(400).json({ ok: false, error: 'Check-out date must be after check-in date.' });
      }

      const [settings, room, payVault] = await Promise.all([
        HotelSettings.findById('default').lean(),
        RoomCategory.findById(body.roomCategoryId).lean(),
        DeveloperVault.findOne({ category: 'payment' }).lean(),
      ]);

      if (!room || !room.isActive) {
        return res.status(404).json({ ok: false, error: 'Selected room suite not found.' });
      }

      const addons =
        settings?.featureFlags?.enableAddonsAndServices && body.selectedAddonIds.length
          ? await AddonCatalog.find({ _id: { $in: body.selectedAddonIds } }).lean()
          : [];

      const coupon =
        settings?.featureFlags?.enableCouponsAndPromos && body.couponCode
          ? await Coupon.findOne({ code: body.couponCode.toUpperCase(), isActive: true }).lean()
          : null;

      // Authoritative Server-Side Pricing & GST Tax Calculation (never trusts client totals)
      const pricing = calculateStayPricingServer({
        room,
        checkIn: body.checkIn,
        checkOut: body.checkOut,
        mealPlanCode: body.mealPlanCode,
        addons,
        coupon,
        settings,
      });

      const counter = await Counter.findOneAndUpdate(
        { _id: 'booking_seq' },
        { $inc: { seq: 1 } },
        { upsert: true, new: true }
      );
      const seq = counter.seq + 1050;
      const bookingRef = `BK-2026-${seq}`;
      const prefix = settings?.invoiceConfig?.invoicePrefix || 'AGR-2026-';
      const invoiceNumber = `${prefix}${String(seq).padStart(4, '0')}`;

      const lockResult = await acquireAtomicRoomLock({
        roomCategoryId: room._id,
        checkIn: body.checkIn,
        checkOut: body.checkOut,
        bookingRef,
      });

      let paidAmount = 0;
      let paymentStatus = 'PENDING';
      let paymentMethod = 'PAY_AT_HOTEL';
      const advPct = Number(payVault?.publicConfig?.partialAdvancePercent || 25);

      if (body.paymentMode === 'ONLINE_FULL' && payVault?.isEnabled) {
        paidAmount = pricing.totalAmount;
        paymentStatus = 'PAID';
        paymentMethod = (payVault.provider || 'ONLINE').toUpperCase();
      } else if (body.paymentMode === 'ONLINE_ADVANCE' && payVault?.isEnabled) {
        paidAmount = Math.round((pricing.totalAmount * advPct) / 100);
        paymentStatus = 'PARTIAL';
        paymentMethod = (payVault.provider || 'ONLINE').toUpperCase();
      }

      try {
        const created = await Booking.create({
          bookingRef,
          invoiceNumber,
          roomCategoryId: room._id,
          roomName: room.name,
          assignedRoomNumber: settings?.featureFlags?.enableMultiRoomAssignment
            ? lockResult.assignedRoomNumber
            : 'Category Pool',
          guestId: req.user?._id || null,
          guestName: body.guestName,
          guestEmail: body.guestEmail.toLowerCase(),
          guestPhone: body.guestPhone,
          specialRequest: body.specialRequest,
          checkIn: body.checkIn,
          checkOut: body.checkOut,
          nights: pricing.nights,
          adults: body.adults,
          children: body.children,
          mealPlanCode: pricing.mealPlanCode,
          mealPlanName: pricing.mealPlanName,
          couponCode: coupon?.code || null,
          paymentMethod,
          paymentStatus,
          paidAmount,
          status: 'CONFIRMED',
          source: 'WEBSITE',
          lineItems: pricing.lineItems,
          totalAmount: pricing.totalAmount,
        });

        if (coupon) {
          await Coupon.updateOne({ _id: coupon._id }, { $inc: { usedCount: 1 } });
        }

        await Promise.all([
          dispatchEmail({
            to: body.guestEmail,
            subject: `Reservation Confirmed (${bookingRef}) — ${settings?.hotelName}`,
            text: `Your stay in ${room.name} (${body.checkIn} to ${body.checkOut}) is confirmed. Invoice: ${invoiceNumber}.`,
          }),
          dispatchSms({
            to: body.guestPhone,
            message: `${settings?.shortName}: Booking ${bookingRef} confirmed (${body.checkIn}).`,
          }),
          writeAudit({
            req,
            user: req.user || { name: body.guestName, role: 'GUEST' },
            action: 'BOOKING_CREATED',
            target: `${bookingRef} (${room.name})`,
          }),
        ]);

        return res.status(201).json({ ok: true, booking: formatBookingDoc(created) });
      } catch (err) {
        await releaseBookingLocks(bookingRef);
        throw err;
      }
    } catch (err) {
      next(err);
    }
  }
);

router.get('/my-bookings', verifyAuth, async (req, res, next) => {
  try {
    const query =
      req.user.role === 'GUEST'
        ? { $or: [{ guestId: req.user._id }, { guestEmail: req.user.email }] }
        : {};
    const list = await Booking.find(query).sort({ createdAt: -1 }).lean();
    return res.json({ ok: true, bookings: list.map(formatBookingDoc) });
  } catch (err) {
    next(err);
  }
});

router.post('/bookings/:bookingRef/cancel', verifyAuth, async (req, res, next) => {
  try {
    const [booking, settings] = await Promise.all([
      Booking.findOne({ bookingRef: req.params.bookingRef }),
      HotelSettings.findById('default').lean(),
    ]);
    if (!booking) {
      return res.status(404).json({ ok: false, error: 'Booking not found.' });
    }
    if (
      req.user.role === 'GUEST' &&
      String(booking.guestId) !== String(req.user._id) &&
      booking.guestEmail !== req.user.email
    ) {
      return res.status(403).json({ ok: false, error: '403 Forbidden: Cannot cancel another guest booking.' });
    }
    if (booking.status === 'CANCELLED') {
      return res.status(400).json({ ok: false, error: 'Booking is already cancelled.' });
    }

    const outcome = calculateCancellationOutcome({
      booking,
      settings,
      featureFlags: settings?.featureFlags,
    });
    if (!outcome.canCancel && req.user.role === 'GUEST') {
      return res.status(400).json({ ok: false, error: outcome.reason });
    }

    booking.status = 'CANCELLED';
    booking.cancellationFee = outcome.fee;
    booking.refundAmount = outcome.refundAmount;
    booking.cancelledAt = new Date().toISOString().split('T')[0];
    await booking.save();
    await releaseBookingLocks(booking.bookingRef);
    await writeAudit({
      req,
      action: 'BOOKING_CANCELLED',
      target: `${booking.bookingRef} (Fee: ₹${outcome.fee}, Refund: ₹${outcome.refundAmount})`,
    });
    return res.json({ ok: true, booking: formatBookingDoc(booking), cancellationOutcome: outcome });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/reviews',
  verifyAuth,
  requireFeature('enableGuestReviews'),
  validate(
    z.object({
      roomName: z.string().min(2),
      rating: z.number().int().min(1).max(5),
      comment: z.string().min(5).max(1000),
    })
  ),
  async (req, res, next) => {
    try {
      const rev = await Review.create({
        guestName: req.user.name,
        roomName: req.validated.roomName,
        rating: req.validated.rating,
        comment: req.validated.comment,
        date: new Date().toISOString().split('T')[0],
        isApproved: true,
      });
      return res.status(201).json({
        ok: true,
        review: {
          id: String(rev._id),
          guestName: rev.guestName,
          roomName: rev.roomName,
          rating: rev.rating,
          comment: rev.comment,
          date: rev.date,
          isApproved: rev.isApproved,
          reply: rev.reply,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/contact',
  publicWriteLimiter,
  rejectIfMaintenanceMode,
  validate(
    z.object({
      name: z.string().min(2).max(80),
      email: z.string().email(),
      phone: z.string().max(24).optional().default(''),
      subject: z.string().max(150).optional().default('General Inquiry'),
      message: z.string().min(5).max(2000),
    })
  ),
  async (req, res, next) => {
    try {
      const created = await ContactInquiry.create(req.validated);
      await writeAudit({
        req,
        user: { name: req.validated.name, role: 'GUEST' },
        action: 'CONTACT_INQUIRY_RECEIVED',
        target: `${req.validated.email} — ${req.validated.subject}`,
      });
      return res.status(201).json({ ok: true, id: String(created._id) });
    } catch (err) {
      next(err);
    }
  }
);

export { formatRoomDoc, formatBookingDoc };
export default router;
