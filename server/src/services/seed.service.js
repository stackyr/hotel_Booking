import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import {
  AddonCatalog,
  AuditLog,
  Booking,
  ContactInquiry,
  Coupon,
  DeveloperVault,
  HotelSettings,
  Review,
  RoomCategory,
  RoomDateLock,
  User,
} from '../models/index.js';
import { encryptObject, maskSecret } from './vault.service.js';
import { getNightDates } from './billing.service.js';

const addDaysIso = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().split('T')[0];
};

export async function ensureSeedOnce() {
  if (!globalThis.__hotelSeedPromise) {
    globalThis.__hotelSeedPromise = ensureInitialDatabaseSeed().catch((err) => {
      if (err?.code === 11000) return; // Parallel serverless cold-start seed completed first
      globalThis.__hotelSeedPromise = null;
      throw err;
    });
  }
  return globalThis.__hotelSeedPromise;
}

export async function ensureInitialDatabaseSeed() {
  const settingsExist = await HotelSettings.findById('default').lean();
  if (settingsExist) return;

  await HotelSettings.create({
    _id: 'default',
    hotelName: 'Aurelia Grand Sanctuary',
    shortName: 'Aurelia',
    tagline: 'Coastal Elegance & Curated Serenity',
    description:
      'An architectural beachfront sanctuary overlooking emerald waters, blending artisanal hospitality, private plunge-pool villas, and effortless modern luxury.',
    tags: ['Boutique Luxury', 'Infinity Pool', 'Sea View', 'Couple Friendly', '24/7 Concierge'],
    heroImage: '/images/hero-hotel.jpg',
    heroImages: [
      '/images/hero-hotel.jpg',
      '/images/ocean-villa.jpg',
      '/images/royal-suite.jpg',
      '/images/deluxe-marble.jpg',
    ],
    galleryImages: [
      { id: 'g1', url: '/images/hero-hotel.jpg', caption: 'Twilight Infinity Pool & Courtyard' },
      { id: 'g2', url: '/images/royal-suite.jpg', caption: 'Royal Skyline Suite' },
      { id: 'g3', url: '/images/ocean-villa.jpg', caption: 'Oceanfront Private Plunge Villa' },
      { id: 'g4', url: '/images/deluxe-marble.jpg', caption: 'Calacatta Spa Sanctuary' },
    ],
    theme: {
      primaryColor: '#1e3a8a',
      secondaryColor: '#3b82f6',
      accentColor: '#ca8a04',
      surfaceColor: '#f8fafc',
      radiusPreset: 'rounded-3xl',
    },
    contact: {
      phone: '+91 98300 44510',
      whatsapp: '+919830044510',
      email: 'concierge@aureliagrand.com',
      address: '14 Marine Promenade, South Bay, Goa 403515',
      mapUrl: 'https://maps.google.com/?q=Goa+Beach',
    },
    socials: {
      instagram: 'https://instagram.com',
      facebook: 'https://facebook.com',
      twitter: 'https://x.com',
      youtube: 'https://youtube.com',
      tripadvisor: 'https://tripadvisor.com',
    },
    operations: {
      currency: 'INR',
      currencySymbol: '₹',
      timezone: 'Asia/Kolkata',
      checkInTime: '14:00',
      checkOutTime: '11:00',
      cancellationHours: 48,
      freeCancellationDays: 2,
      cancellationChargeEnabled: true,
      cancellationChargeType: 'FLAT',
      cancellationChargeValue: 1500,
      allowCancelAfterCutoff: true,
    },
    seo: {
      metaTitle: 'Aurelia Grand Sanctuary | Luxury Coastal Hotel & Suites',
      metaDescription:
        'Book direct for exclusive member privileges, flexible check-in, and curated oceanfront suites.',
      keywords: 'luxury hotel, boutique resort, sea view suites, direct hotel booking',
    },
    invoiceConfig: {
      legalName: 'Aurelia Hospitality Pvt. Ltd.',
      taxId: '30AABCA9182F1Z4',
      taxLabel: 'GST',
      sacCode: '996311',
      splitTax: true,
      billingAddress: '14 Marine Promenade, South Bay, Goa 403515',
      invoicePrefix: 'AGR-2026-',
      invoiceAccentColor: '#1e3a8a',
      showLogo: true,
      logoUrl: '',
      signatureName: 'Arjun Malhotra',
      signatureTitle: 'General Manager • Authorized Signatory',
      signatureImageUrl: '',
      watermarkEnabled: true,
      watermarkText: 'AURELIA GRAND',
      watermarkImageUrl: '',
      watermarkOpacity: 8,
      showPaidStamp: true,
      bankDetails: 'UPI: aurelia.stay@hdfcbank • Bank: HDFC South Bay • A/C: 50200084910234 • IFSC: HDFC0001042',
      footerNote:
        'Thank you for staying with Aurelia Grand Sanctuary. All disputes subject to South Bay jurisdiction.',
      taxSlabs: [
        { id: 'slab-1', label: 'Standard Tariff (<= 7,500)', maxRate: 7500, percent: 12 },
        { id: 'slab-2', label: 'Luxury Tariff (> 7,500)', maxRate: 9999999, percent: 18 },
      ],
      taxInclusiveDisplay: false,
    },
    policies: {
      about:
        'Founded on the principle of unhurried luxury, Aurelia Grand Sanctuary pairs warm coastal architecture with hyper-personalized hospitality.',
      cancellation:
        'Complimentary cancellation up to 48 hours prior to scheduled check-in. Cancellations within 48 hours or no-shows incur a 1-night room tariff plus applicable taxes.',
      terms:
        'A valid government-issued photo ID is mandatory for all guests upon check-in. Quiet hours are observed from 10:30 PM to 7:00 AM.',
      privacy:
        'Guest identity records, encrypted booking folios, and payment references are protected with strict AES-256 encryption.',
    },
    featureFlags: {
      enableBreakfastAndMeals: true,
      enableAddonsAndServices: true,
      enableCouponsAndPromos: true,
      enableDynamicPricing: true,
      enableGuestReviews: true,
      enableMultiRoomAssignment: true,
      enableStaffRole: true,
      enableGalleryAndCmsPages: true,
      enableCancellationCharges: true,
      enableDemoRoleSwitcher: !env.isProd,
    },
  });

  // Bcrypt cost factor 12 for production security
  const [guestHash, staffHash, adminHash, devHash] = await Promise.all([
    bcrypt.hash('Guest@2026!', 12),
    bcrypt.hash('Staff@2026!', 12),
    bcrypt.hash('Admin@2026!', 12),
    bcrypt.hash('Dev@Secure2026!', 12),
  ]);

  const devTotpSecret = 'JBSWY3DPEHPK3PXP';

  const [guestUser] = await User.create([
    {
      name: 'Ananya Chatterjee',
      email: 'ananya.c@example.com',
      phone: '+91 98745 12034',
      passwordHash: guestHash,
      role: 'GUEST',
      authMethod: 'EMAIL',
      isVerified: true,
      is2FAEnabled: false,
      status: 'ACTIVE',
    },
    {
      name: 'Kabir Verma (Front Desk)',
      email: 'frontdesk@aureliagrand.com',
      phone: '+91 98300 44511',
      passwordHash: staffHash,
      role: 'STAFF',
      authMethod: 'EMAIL',
      isVerified: true,
      is2FAEnabled: false,
      status: 'ACTIVE',
    },
    {
      name: 'Arjun Malhotra (Hotel Owner)',
      email: 'owner@aureliagrand.com',
      phone: '+91 98300 44510',
      passwordHash: adminHash,
      role: 'ADMIN',
      authMethod: 'EMAIL',
      isVerified: true,
      is2FAEnabled: false,
      status: 'ACTIVE',
    },
    {
      name: 'Soham (Lead Developer)',
      email: 'dev@aurelia-agency.io',
      phone: '+91 90000 00001',
      passwordHash: devHash,
      role: 'DEVELOPER',
      authMethod: 'EMAIL',
      isVerified: true,
      is2FAEnabled: true,
      totpSecretEncrypted: encryptObject({ secret: devTotpSecret }),
      status: 'ACTIVE',
    },
  ]);

  const createdRooms = await RoomCategory.insertMany([
    {
      slug: 'deluxe-marble-sanctuary',
      name: 'Deluxe Marble Sanctuary',
      categoryBadge: 'Most Popular',
      shortDesc: 'Spa-inspired Calacatta bath, freestanding soaking tub, and oak king suite.',
      description:
        'Designed for serene rest, the Deluxe Marble Sanctuary pairs warm brushed oak interiors with a luminous Calacatta marble bathroom, freestanding soaking tub, acoustic glazing, and private espresso bar.',
      basePrice: 6800,
      weekendSurgePercent: 15,
      sizeSqFt: 480,
      maxAdults: 2,
      maxChildren: 1,
      bedType: 'King Bed',
      viewType: 'Courtyard & Garden',
      amenities: ['High-Speed Wi-Fi', 'Soaking Tub', 'Rain Shower', 'Smart TV 55"', 'Espresso Bar', '24h Room Service'],
      images: ['/images/deluxe-marble.jpg', '/images/royal-suite.jpg'],
      physicalRooms: [
        { id: 'pr-101', number: '101', floor: '1st Floor', status: 'READY' },
        { id: 'pr-102', number: '102', floor: '1st Floor', status: 'OCCUPIED' },
        { id: 'pr-103', number: '103', floor: '1st Floor', status: 'CLEANING' },
      ],
      mealPlans: [
        { code: 'EP', name: 'Room Only (EP)', pricePerNight: 0 },
        { code: 'CP', name: 'Artisan Breakfast Included (CP)', pricePerNight: 950 },
        { code: 'MAP', name: 'Breakfast + Coastal Dinner (MAP)', pricePerNight: 2200 },
      ],
      rating: 4.9,
      reviewCount: 64,
      isActive: true,
    },
    {
      slug: 'royal-skyline-suite',
      name: 'Royal Skyline Suite',
      categoryBadge: 'Signature Suite',
      shortDesc: 'Corner panoramic glass suite with separate oak lounge and dusk vistas.',
      description:
        'Elevated on our upper floors, the Royal Skyline Suite offers sweeping twilight views, custom bouclé lounge seating, automated sheer drapery, and complimentary evening butler service.',
      basePrice: 11500,
      weekendSurgePercent: 20,
      sizeSqFt: 740,
      maxAdults: 3,
      maxChildren: 2,
      bedType: 'Super King + Lounge',
      viewType: 'Skyline & Bay Horizon',
      amenities: ['Panoramic Glass', 'Private Lounge', 'Butler Service', 'Workspace Desk', 'Dyson Hairdryer', 'Bathtub'],
      images: ['/images/royal-suite.jpg', '/images/deluxe-marble.jpg'],
      physicalRooms: [
        { id: 'pr-201', number: '201', floor: '2nd Floor', status: 'OCCUPIED' },
        { id: 'pr-202', number: '202', floor: '2nd Floor', status: 'READY' },
      ],
      mealPlans: [
        { code: 'EP', name: 'Room Only (EP)', pricePerNight: 0 },
        { code: 'CP', name: 'Artisan Breakfast Included (CP)', pricePerNight: 1100 },
        { code: 'MAP', name: 'Breakfast + Coastal Dinner (MAP)', pricePerNight: 2600 },
      ],
      rating: 4.95,
      reviewCount: 41,
      isActive: true,
    },
    {
      slug: 'oceanfront-plunge-villa',
      name: 'Oceanfront Plunge Villa',
      categoryBadge: 'Private Pool',
      shortDesc: 'Direct sea-facing travertine villa with heated private plunge pool.',
      description:
        'Step directly from crisp linen bedding onto your private travertine sun deck and infinity-edge plunge pool.',
      basePrice: 18900,
      weekendSurgePercent: 20,
      sizeSqFt: 1120,
      maxAdults: 4,
      maxChildren: 2,
      bedType: 'King Canopy Bed',
      viewType: 'Direct Oceanfront',
      amenities: ['Private Plunge Pool', 'Sun Deck', 'Outdoor Rain Shower', 'Soundbar', 'Airport Pickup', 'Mini Bar'],
      images: ['/images/ocean-villa.jpg', '/images/hero-hotel.jpg'],
      physicalRooms: [
        { id: 'pr-301', number: '301', floor: 'Beachfront', status: 'READY' },
        { id: 'pr-302', number: '302', floor: 'Beachfront', status: 'MAINTENANCE' },
      ],
      mealPlans: [
        { code: 'EP', name: 'Villa Only (EP)', pricePerNight: 0 },
        { code: 'CP', name: 'Floating Breakfast Included (CP)', pricePerNight: 1400 },
        { code: 'MAP', name: 'Half Board Gourmet Dining (MAP)', pricePerNight: 3200 },
      ],
      rating: 5.0,
      reviewCount: 29,
      isActive: true,
    },
    {
      slug: 'poolside-terrace-studio',
      name: 'Poolside Terrace Studio',
      categoryBadge: 'Value Luxury',
      shortDesc: 'Ground-level glass studio steps away from the main infinity pool.',
      description:
        'Ideal for weekend escapes and digital nomads seeking serene surroundings with direct pool deck access.',
      basePrice: 5400,
      weekendSurgePercent: 10,
      sizeSqFt: 410,
      maxAdults: 2,
      maxChildren: 1,
      bedType: 'Queen Bed',
      viewType: 'Infinity Pool',
      amenities: ['Pool Deck Access', 'High-Speed Wi-Fi', 'Work Desk', 'Smart TV', 'Tea & Coffee Station'],
      images: ['/images/hero-hotel.jpg', '/images/deluxe-marble.jpg'],
      physicalRooms: [
        { id: 'pr-104', number: '104', floor: 'Ground', status: 'READY' },
        { id: 'pr-105', number: '105', floor: 'Ground', status: 'READY' },
      ],
      mealPlans: [
        { code: 'EP', name: 'Room Only (EP)', pricePerNight: 0 },
        { code: 'CP', name: 'Artisan Breakfast Included (CP)', pricePerNight: 850 },
      ],
      rating: 4.8,
      reviewCount: 52,
      isActive: true,
    },
  ]);

  await AddonCatalog.insertMany([
    {
      name: 'Chauffeur Airport Pickup (Sedan)',
      description: 'Private meet-and-greet AC sedan from Dabolim or Mopa Airport.',
      price: 1800,
      unit: 'per_stay',
      showAtCheckout: true,
      category: 'Transfer',
    },
    {
      name: 'Couple Aromatherapy Spa (60 min)',
      description: 'Holistic warm essential oil massage at Aurelia Wellness Pavilion.',
      price: 4200,
      unit: 'per_stay',
      showAtCheckout: true,
      category: 'Wellness',
    },
    {
      name: 'Extra Plush Rollaway Bed',
      description: 'Full-size memory foam rollaway bed with luxury linens.',
      price: 1500,
      unit: 'per_night',
      showAtCheckout: true,
      category: 'Room',
    },
    {
      name: 'Guaranteed Late Checkout (4:00 PM)',
      description: 'Relax until late afternoon before your departure.',
      price: 2000,
      unit: 'per_stay',
      showAtCheckout: true,
      category: 'Privilege',
    },
    {
      name: 'In-Room Curated Minibar Refill',
      description: 'Artisanal cold brews, sparkling juices, and gourmet snacks.',
      price: 950,
      unit: 'per_stay',
      showAtCheckout: false,
      category: 'Dining',
    },
  ]);

  await Coupon.insertMany([
    { code: 'WELCOME15', type: 'PERCENT', value: 15, minNights: 2, maxDiscount: 5000, usedCount: 18, isActive: true },
    { code: 'DIRECT1000', type: 'FLAT', value: 1000, minNights: 1, maxDiscount: 1000, usedCount: 34, isActive: true },
  ]);

  await Review.insertMany([
    {
      guestName: 'Rohan & Diya Sen',
      roomName: 'Oceanfront Plunge Villa',
      rating: 5,
      comment:
        'Waking up to the sound of waves from our private plunge pool felt unreal. Instant GST invoice made travel effortless.',
      date: '2026-11-12',
      isApproved: true,
      reply: 'Thank you Rohan & Diya! We look forward to welcoming you back.',
    },
    {
      guestName: 'Siddharth Nair',
      roomName: 'Royal Skyline Suite',
      rating: 5,
      comment:
        'Immaculate oak interiors, whisper-quiet acoustics, and floating breakfast was worth every rupee.',
      date: '2026-11-18',
      isApproved: true,
      reply: null,
    },
    {
      guestName: 'Elena Rostova',
      roomName: 'Deluxe Marble Sanctuary',
      rating: 5,
      comment:
        'That Calacatta marble soaking tub after an evening swim in the infinity pool is pure therapy.',
      date: '2026-11-22',
      isApproved: true,
      reply: null,
    },
  ]);

  await ContactInquiry.insertMany([
    {
      name: 'Devika Menon',
      email: 'devika.menon@example.com',
      phone: '+91 98201 55421',
      subject: 'Private Anniversary Villa & Airport Pickup',
      message: 'Planning a 4-night stay in the Oceanfront Plunge Villa next month. Can you arrange midnight pickup?',
      status: 'NEW',
      adminNote: '',
    },
    {
      name: 'Karan Singhania',
      email: 'karan.s@corporate-stay.in',
      phone: '+91 99100 77812',
      subject: 'Corporate Group Booking (6 Suites) + GST Invoice',
      message: 'Need 6 Royal Skyline Suites from Dec 12–15 with company GSTIN billing.',
      status: 'IN_PROGRESS',
      adminNote: 'Shared 15% corporate tariff sheet via email.',
      repliedAt: '2026-11-28 14:15 IST',
    },
  ]);

  const b1CheckIn = addDaysIso(-1);
  const b1CheckOut = addDaysIso(2);
  const b2CheckIn = addDaysIso(0);
  const b2CheckOut = addDaysIso(3);

  await Booking.insertMany([
    {
      bookingRef: 'BK-2026-1041',
      invoiceNumber: 'AGR-2026-041',
      roomCategoryId: createdRooms[1]._id,
      roomName: createdRooms[1].name,
      assignedRoomNumber: '201',
      guestId: guestUser._id,
      guestName: 'Ananya Chatterjee',
      guestEmail: 'ananya.c@example.com',
      guestPhone: '+91 98745 12034',
      checkIn: b1CheckIn,
      checkOut: b1CheckOut,
      nights: 3,
      adults: 2,
      children: 0,
      mealPlanCode: 'CP',
      mealPlanName: 'Artisan Breakfast Included (CP)',
      couponCode: 'DIRECT1000',
      paymentMethod: 'RAZORPAY',
      paymentStatus: 'PAID',
      paidAmount: 43224,
      status: 'CHECKED_IN',
      source: 'WEBSITE',
      lineItems: [
        { id: 'li-1', label: 'Royal Skyline Suite (3 nights @ ₹11,500)', qty: 3, unitPrice: 11500, total: 34500, type: 'ROOM' },
        { id: 'li-2', label: 'Artisan Breakfast Included (CP)', qty: 3, unitPrice: 1100, total: 3300, type: 'MEAL' },
        { id: 'li-3', label: 'Promo Discount (DIRECT1000)', qty: 1, unitPrice: -1000, total: -1000, type: 'DISCOUNT' },
        { id: 'li-4', label: 'GST (18% — CGST 9% + SGST 9%)', qty: 1, unitPrice: 6424, total: 6424, type: 'TAX' },
      ],
      totalAmount: 43224,
    },
    {
      bookingRef: 'BK-2026-1042',
      invoiceNumber: 'AGR-2026-042',
      roomCategoryId: createdRooms[2]._id,
      roomName: createdRooms[2].name,
      assignedRoomNumber: '301',
      guestId: guestUser._id,
      guestName: 'Vikramaditya Rao',
      guestEmail: 'vikram.rao@example.com',
      guestPhone: '+91 99201 77410',
      checkIn: b2CheckIn,
      checkOut: b2CheckOut,
      nights: 3,
      adults: 2,
      children: 1,
      mealPlanCode: 'MAP',
      mealPlanName: 'Half Board Gourmet Dining (MAP)',
      couponCode: null,
      paymentMethod: 'RAZORPAY',
      paymentStatus: 'PARTIAL',
      paidAmount: 20000,
      status: 'CONFIRMED',
      source: 'WEBSITE',
      lineItems: [
        { id: 'li-1', label: 'Oceanfront Plunge Villa (3 nights @ ₹18,900)', qty: 3, unitPrice: 18900, total: 56700, type: 'ROOM' },
        { id: 'li-2', label: 'Half Board Gourmet Dining (MAP)', qty: 3, unitPrice: 3200, total: 9600, type: 'MEAL' },
        { id: 'li-3', label: 'Chauffeur Airport Pickup (Sedan)', qty: 1, unitPrice: 1800, total: 1800, type: 'ADDON' },
        { id: 'li-4', label: 'GST (18% — CGST 9% + SGST 9%)', qty: 1, unitPrice: 12258, total: 12258, type: 'TAX' },
      ],
      totalAmount: 80358,
    },
  ]);

  const locks = [
    ...getNightDates(b1CheckIn, b1CheckOut).map((nightDate) => ({
      roomCategoryId: createdRooms[1]._id,
      physicalRoomNumber: '201',
      nightDate,
      bookingRef: 'BK-2026-1041',
    })),
    ...getNightDates(b2CheckIn, b2CheckOut).map((nightDate) => ({
      roomCategoryId: createdRooms[2]._id,
      physicalRoomNumber: '301',
      nightDate,
      bookingRef: 'BK-2026-1042',
    })),
  ];
  await RoomDateLock.insertMany(locks);

  await DeveloperVault.insertMany([
    {
      category: 'database',
      provider: 'mongodb-atlas',
      isEnabled: true,
      publicConfig: {
        autoBackupCron: '0 4 * * *',
        backupTarget: 'cloudflare-r2',
        lastBackup: '2026-11-28 04:00 IST',
      },
      maskedSecrets: { mongoUri: maskSecret('mongodb+srv://admin:secret@cluster0.mongodb.net/aurelia') },
      encryptedSecrets: encryptObject({ mongoUri: '' }),
    },
    {
      category: 'storage',
      provider: 'cloudflare-r2',
      isEnabled: true,
      publicConfig: {
        bucket: 'aurelia-media-prod',
        accessKeyId: 'r2_ak_9120x8c4a1',
        publicUrl: 'https://cdn.aureliagrand.com',
        region: 'auto',
        maxFileMb: 10,
      },
      maskedSecrets: { secretKey: 'r2_liv•••••84c2' },
      encryptedSecrets: encryptObject({ secretKey: 'r2_live_demo_secret_84c2' }),
      lastTested: '2026-11-28 11:20 IST',
    },
    {
      category: 'email',
      provider: 'resend',
      isEnabled: true,
      publicConfig: {
        fromName: 'Aurelia Reservations',
        fromEmail: 'bookings@aureliagrand.com',
        smtpHost: 'smtp.resend.com',
        smtpPort: 465,
        smtpUser: 'resend',
        triggers: { bookingConfirm: true, invoicePdf: true, passwordReset: true },
      },
      maskedSecrets: { apiKeyOrPass: 're_liv•••••9f1a' },
      encryptedSecrets: encryptObject({ apiKeyOrPass: 're_live_demo_9f1a' }),
      lastTested: '2026-11-28 09:45 IST',
    },
    {
      category: 'sms',
      provider: 'msg91',
      isEnabled: true,
      publicConfig: {
        senderId: 'AURLIA',
        dltTemplateId: '11071698412290',
        triggers: { otpLogin: true, bookingAlert: true, checkinReminder: false },
      },
      maskedSecrets: { apiKey: 'msg91_•••••33b1', authSecret: 'msg_se•••••77c4' },
      encryptedSecrets: encryptObject({ apiKey: 'msg91_demo_33b1', authSecret: 'msg_sec_77c4' }),
    },
    {
      category: 'payment',
      provider: 'razorpay',
      isEnabled: true,
      publicConfig: {
        mode: 'live',
        publicKey: 'rzp_live_98xK2mP4qL',
        partialAdvancePercent: 25,
        payAtHotelEnabled: true,
      },
      maskedSecrets: { secretKey: 'rzp_se•••••71d0', webhookSecret: 'whsec_•••••9a88' },
      encryptedSecrets: encryptObject({ secretKey: 'rzp_sec_demo_71d0', webhookSecret: 'whsec_demo_9a88' }),
    },
    {
      category: 'oauth',
      provider: 'google',
      isEnabled: true,
      publicConfig: {
        googleEnabled: !env.isProd,
        googleClientId: '74829104-aurelia.apps.googleusercontent.com',
        callbackUrl: `${env.clientUrl}/api/v1/auth/google/callback`,
        emailVerificationRequired: true,
        phoneOtpEnabled: true,
        sessionExpiryDays: 7,
      },
      maskedSecrets: { googleSecret: 'GOCSPX•••••4xQ9' },
      encryptedSecrets: encryptObject({ googleSecret: 'GOCSPX-demo-4xQ9' }),
    },
    {
      category: 'system',
      provider: 'platform',
      isEnabled: true,
      publicConfig: {
        clientId: 'CLIENT-AURELIA-001',
        clientLabel: 'Aurelia Personal Flagship',
        maintenanceMode: false,
        rateLimitPerMin: 120,
      },
      maskedSecrets: { jwtSecret: 'jwt_ma•••••8e2b' },
      encryptedSecrets: encryptObject({ jwtSecret: '' }),
    },
  ]);

  await AuditLog.create({
    actorId: 'system',
    actorName: 'Bootstrap Seeder',
    role: 'SYSTEM',
    action: 'DATABASE_INITIALIZED',
    target: 'Seeded settings, rooms, users (bcrypt-12), and AES-256-GCM vault',
    ip: '127.0.0.1',
  });
}
