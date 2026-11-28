import mongoose from 'mongoose';

const encryptedBlobSchema = new mongoose.Schema(
  {
    ciphertext: { type: String, default: '' },
    iv: { type: String, default: '' },
    authTag: { type: String, default: '' },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    passwordHash: { type: String, select: false },
    googleId: { type: String, default: '' },
    role: {
      type: String,
      enum: ['GUEST', 'STAFF', 'ADMIN', 'DEVELOPER'],
      default: 'GUEST',
    },
    authMethod: { type: String, enum: ['EMAIL', 'GOOGLE', 'OTP'], default: 'EMAIL' },
    status: { type: String, enum: ['ACTIVE', 'SUSPENDED'], default: 'ACTIVE' },
    isVerified: { type: Boolean, default: false },
    is2FAEnabled: { type: Boolean, default: false },
    totpSecretEncrypted: { type: encryptedBlobSchema, select: false },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const refreshSessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    familyId: { type: String, required: true, index: true },
    userAgent: { type: String, default: '' },
    ip: { type: String, default: '' },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const verificationTokenSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    email: { type: String, required: true, lowercase: true },
    type: { type: String, enum: ['PASSWORD_RESET', 'EMAIL_VERIFY', 'PHONE_OTP'], required: true },
    tokenHash: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const hotelSettingsSchema = new mongoose.Schema(
  {
    _id: { type: String, default: 'default' },
    hotelName: { type: String, required: true },
    shortName: { type: String, required: true },
    tagline: { type: String, default: '' },
    description: { type: String, default: '' },
    tags: [{ type: String }],
    heroImage: { type: String, default: '/images/hero-hotel.jpg' },
    heroImages: [{ type: String }],
    galleryImages: [{ id: String, url: String, caption: String }],
    theme: {
      primaryColor: { type: String, default: '#1e3a8a' },
      secondaryColor: { type: String, default: '#3b82f6' },
      accentColor: { type: String, default: '#ca8a04' },
      surfaceColor: { type: String, default: '#f8fafc' },
      radiusPreset: { type: String, default: 'rounded-3xl' },
    },
    contact: {
      phone: String,
      whatsapp: String,
      email: String,
      address: String,
      mapUrl: String,
    },
    socials: {
      instagram: String,
      facebook: String,
      twitter: String,
      youtube: String,
      tripadvisor: String,
    },
    operations: {
      currency: { type: String, default: 'INR' },
      currencySymbol: { type: String, default: '₹' },
      timezone: { type: String, default: 'Asia/Kolkata' },
      checkInTime: { type: String, default: '14:00' },
      checkOutTime: { type: String, default: '11:00' },
      cancellationHours: { type: Number, default: 48 },
      freeCancellationDays: { type: Number, default: 2, min: 0 },
      cancellationChargeEnabled: { type: Boolean, default: true },
      cancellationChargeType: { type: String, enum: ['FLAT', 'PERCENT', 'ONE_NIGHT'], default: 'FLAT' },
      cancellationChargeValue: { type: Number, default: 1500, min: 0 },
      allowCancelAfterCutoff: { type: Boolean, default: true },
    },
    seo: {
      metaTitle: String,
      metaDescription: String,
      keywords: String,
    },
    invoiceConfig: {
      legalName: String,
      taxId: String,
      taxLabel: String,
      sacCode: String,
      splitTax: Boolean,
      billingAddress: String,
      invoicePrefix: String,
      invoiceAccentColor: String,
      showLogo: Boolean,
      logoUrl: String,
      signatureName: String,
      signatureTitle: String,
      signatureImageUrl: String,
      watermarkEnabled: Boolean,
      watermarkText: String,
      watermarkImageUrl: String,
      watermarkOpacity: Number,
      showPaidStamp: Boolean,
      bankDetails: String,
      footerNote: String,
      taxSlabs: [{ id: String, label: String, maxRate: Number, percent: Number }],
      taxInclusiveDisplay: Boolean,
    },
    policies: {
      about: String,
      cancellation: String,
      terms: String,
      privacy: String,
    },
    featureFlags: {
      enableBreakfastAndMeals: { type: Boolean, default: true },
      enableAddonsAndServices: { type: Boolean, default: true },
      enableCouponsAndPromos: { type: Boolean, default: true },
      enableDynamicPricing: { type: Boolean, default: true },
      enableGuestReviews: { type: Boolean, default: true },
      enableMultiRoomAssignment: { type: Boolean, default: true },
      enableStaffRole: { type: Boolean, default: true },
      enableGalleryAndCmsPages: { type: Boolean, default: true },
      enableCancellationCharges: { type: Boolean, default: true },
      enableDemoRoleSwitcher: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

const roomCategorySchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    categoryBadge: { type: String, default: 'Luxury Suite' },
    shortDesc: { type: String, default: '' },
    description: { type: String, default: '' },
    basePrice: { type: Number, required: true, min: 0 },
    weekendSurgePercent: { type: Number, default: 0, min: 0 },
    sizeSqFt: { type: Number, default: 450 },
    maxAdults: { type: Number, default: 2, min: 1 },
    maxChildren: { type: Number, default: 1, min: 0 },
    bedType: { type: String, default: 'King Bed' },
    viewType: { type: String, default: 'Garden View' },
    amenities: [{ type: String }],
    images: [{ type: String }],
    physicalRooms: [
      {
        id: String,
        number: { type: String, required: true },
        floor: { type: String, default: '1st Floor' },
        status: {
          type: String,
          enum: ['READY', 'OCCUPIED', 'CLEANING', 'MAINTENANCE'],
          default: 'READY',
        },
      },
    ],
    mealPlans: [
      {
        code: String,
        name: String,
        pricePerNight: Number,
      },
    ],
    rating: { type: Number, default: 5.0 },
    reviewCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const addonCatalogSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: ['per_stay', 'per_night'], default: 'per_stay' },
    showAtCheckout: { type: Boolean, default: true },
    category: { type: String, default: 'Service' },
  },
  { timestamps: true }
);

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: { type: String, enum: ['PERCENT', 'FLAT'], required: true },
    value: { type: Number, required: true, min: 1 },
    minNights: { type: Number, default: 1 },
    maxDiscount: { type: Number, default: 5000 },
    usedCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const bookingSchema = new mongoose.Schema(
  {
    bookingRef: { type: String, required: true, unique: true },
    invoiceNumber: { type: String, required: true, unique: true },
    roomCategoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'RoomCategory', required: true },
    roomName: { type: String, required: true },
    assignedRoomNumber: { type: String, default: '' },
    guestId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    guestName: { type: String, required: true },
    guestEmail: { type: String, required: true, lowercase: true },
    guestPhone: { type: String, required: true },
    specialRequest: { type: String, default: '' },
    checkIn: { type: String, required: true },
    checkOut: { type: String, required: true },
    nights: { type: Number, required: true, min: 1 },
    adults: { type: Number, default: 2 },
    children: { type: Number, default: 0 },
    mealPlanCode: { type: String, default: 'EP' },
    mealPlanName: { type: String, default: 'Room Only (EP)' },
    couponCode: { type: String, default: null },
    paymentMethod: { type: String, default: 'PAY_AT_HOTEL' },
    paymentStatus: { type: String, enum: ['PENDING', 'PARTIAL', 'PAID'], default: 'PENDING' },
    paidAmount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW'],
      default: 'CONFIRMED',
    },
    source: { type: String, enum: ['WEBSITE', 'WALK_IN'], default: 'WEBSITE' },
    lineItems: [
      {
        id: String,
        label: String,
        qty: Number,
        unitPrice: Number,
        total: Number,
        type: { type: String, enum: ['ROOM', 'MEAL', 'ADDON', 'DISCOUNT', 'TAX'], default: 'ADDON' },
      },
    ],
    totalAmount: { type: Number, required: true, min: 0 },
    cancellationFee: { type: Number, default: 0, min: 0 },
    refundAmount: { type: Number, default: 0, min: 0 },
    cancelledAt: { type: String, default: null },
  },
  { timestamps: true }
);

// Hardware-level atomic unique lock preventing double-booking across concurrent requests
const roomDateLockSchema = new mongoose.Schema(
  {
    roomCategoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'RoomCategory', required: true },
    physicalRoomNumber: { type: String, required: true },
    nightDate: { type: String, required: true },
    bookingRef: { type: String, required: true, index: true },
  },
  { timestamps: true }
);
roomDateLockSchema.index(
  { roomCategoryId: 1, physicalRoomNumber: 1, nightDate: 1 },
  { unique: true }
);

const reviewSchema = new mongoose.Schema(
  {
    guestName: { type: String, required: true },
    roomName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true },
    date: { type: String, required: true },
    isApproved: { type: Boolean, default: true },
    reply: { type: String, default: null },
  },
  { timestamps: true }
);

const contactInquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '' },
    subject: { type: String, default: 'General Inquiry' },
    message: { type: String, required: true },
    status: { type: String, enum: ['NEW', 'IN_PROGRESS', 'RESOLVED'], default: 'NEW' },
    adminNote: { type: String, default: '' },
    repliedAt: { type: String, default: null },
  },
  { timestamps: true }
);

const developerVaultSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      required: true,
      unique: true,
      enum: ['database', 'storage', 'email', 'sms', 'payment', 'oauth', 'system'],
    },
    provider: { type: String, default: '' },
    isEnabled: { type: Boolean, default: true },
    publicConfig: { type: mongoose.Schema.Types.Mixed, default: {} },
    maskedSecrets: { type: mongoose.Schema.Types.Mixed, default: {} },
    encryptedSecrets: { type: encryptedBlobSchema, default: () => ({}) },
    lastTested: { type: String, default: '' },
  },
  { timestamps: true }
);

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: String, default: 'system' },
    actorName: { type: String, required: true },
    role: { type: String, required: true },
    action: { type: String, required: true },
    target: { type: String, default: '' },
    ip: { type: String, default: '' },
  },
  { timestamps: true }
);

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 1050 },
});

const systemErrorLogSchema = new mongoose.Schema(
  {
    source: {
      type: String,
      enum: ['API', 'DATABASE', 'STORAGE', 'EMAIL', 'SMS', 'PAYMENT', 'AUTH', 'SYSTEM'],
      default: 'API',
    },
    severity: { type: String, enum: ['CRITICAL', 'WARNING'], default: 'CRITICAL' },
    method: { type: String, default: 'INTERNAL' },
    path: { type: String, default: '/' },
    statusCode: { type: Number, default: 500 },
    message: { type: String, required: true },
    details: { type: String, default: '' },
    resolved: { type: Boolean, default: false, index: true },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema);
export const User = mongoose.models.User || mongoose.model('User', userSchema);
export const RefreshSession =
  mongoose.models.RefreshSession || mongoose.model('RefreshSession', refreshSessionSchema);
export const VerificationToken =
  mongoose.models.VerificationToken || mongoose.model('VerificationToken', verificationTokenSchema);
export const HotelSettings =
  mongoose.models.HotelSettings || mongoose.model('HotelSettings', hotelSettingsSchema);
export const RoomCategory =
  mongoose.models.RoomCategory || mongoose.model('RoomCategory', roomCategorySchema);
export const AddonCatalog =
  mongoose.models.AddonCatalog || mongoose.model('AddonCatalog', addonCatalogSchema);
export const Coupon = mongoose.models.Coupon || mongoose.model('Coupon', couponSchema);
export const Booking = mongoose.models.Booking || mongoose.model('Booking', bookingSchema);
export const RoomDateLock =
  mongoose.models.RoomDateLock || mongoose.model('RoomDateLock', roomDateLockSchema);
export const Review = mongoose.models.Review || mongoose.model('Review', reviewSchema);
export const ContactInquiry =
  mongoose.models.ContactInquiry || mongoose.model('ContactInquiry', contactInquirySchema);
export const DeveloperVault =
  mongoose.models.DeveloperVault || mongoose.model('DeveloperVault', developerVaultSchema);
export const AuditLog = mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);
export const SystemErrorLog =
  mongoose.models.SystemErrorLog || mongoose.model('SystemErrorLog', systemErrorLogSchema);
