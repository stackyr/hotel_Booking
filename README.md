# hotel_Booking — White-Label Hotel Booking Platform (MERN Stack)

A complete, production-hardened, white-label **Hotel Booking Web Application** built on the **MERN Stack (`MongoDB`, `Express.js`, `React`, `Node.js`, `Tailwind CSS`, `JavaScript`)**. Architected so a single codebase can power your own flagship hotel or be deployed and rebranded for unlimited hospitality clients directly from the **Admin Panel** and **Super-Admin Developer Console**—without editing source code.

---

## Key Capabilities

### 1. Public Hotel Storefront & Guest Experience
- **Hero & Live Availability Search**: Editorial twilight hero with multi-layer readability contrast, instant check-in/check-out/guest/promo search, and real-time MongoDB `RoomDateLock` availability checks.
- **Suites & Rooms Explorer (`/rooms`, `/rooms/:slug`)**: Filter by dates, guest capacity, max nightly rate, and meal plans; interactive image gallery, amenities list, dynamic weekend pricing preview, and mobile sticky reservation bar.
- **Multi-Step Direct Checkout (`/checkout`)**: Dynamically adapts to enabled Feature Flags (`Meal Plans`, `Optional Add-Ons`, `Promo/Coupon Codes`), calculates authoritative totals on the server, and supports **Online Full Payment**, **Partial Advance %**, or **Pay at Hotel**.
- **Guest Portal (`/account/bookings`)**: View active/past/cancelled stays, self-service cancellation (automatically releases `RoomDateLock` dates), download/print GST Tax Invoices, and submit verified post-stay reviews.
- **CMS, Gallery & Contact (`/about`, `/gallery`, `/contact`, `/policies/:slug`)**: Editable hotel story, property gallery, policy pages, and live Contact Inquiry form connected straight to the Admin Contact Monitor.
- **Responsive Glassmorphic UI**: Hardware-accelerated 60/120fps scrolling, minimal theme-adaptive scrollbar, shimmer image loading states, smooth mobile drawer navigation, and an architectural hero-merge loading preloader.

### 2. White-Label Client Admin Panel (`/admin`)
- **Operations Dashboard**: Live booking value, collected revenue, live occupancy %, in-house guests, pending approvals, and 6-month Recharts revenue/demand analytics.
- **Hotel Branding, Theme, Tags, SEO & Socials (`/admin/branding`)**: Change hotel name, tagline, description, property badges, primary/secondary/accent/surface CSS theme colors live, currency (`INR`, `USD`, `EUR`, `GBP`), check-in/check-out rules, SEO meta tags, contact details, and social media URLs.
- **Rooms, Images & Dynamic Pricing (`/admin/rooms`, `/admin/rooms/:roomId`)**: Full room details editor with local image upload & URL support, cover-photo reordering, amenities selector, meal plan pricing, physical room numbers (`101`, `102`, ...), weekend surge multipliers, and coupon/promo builder.
- **Bookings & Guest Folio Operations (`/admin/bookings`)**: Search/filter reservations, create manual walk-in bookings, assign physical room numbers, transition stay statuses, and add/remove custom charges or discounts on active guest folios.
- **Customizable Bill, Logo, Signature, Watermark & GST Engine (`/admin/billing`)**:
  - Upload custom **Invoice Logo** and **Authorized Signature / Stamp**.
  - Configure **Text or Image Watermark** with adjustable opacity (`4%–35%`).
  - Manage **GSTIN / VAT ID**, **SAC/HSN code**, **CGST + SGST split**, **PAID stamp**, Bank/UPI details, and **Dynamic Tariff Tax Slabs**.
  - Build custom **Checkout & Folio Add-Ons** and preview changes live before printing/saving PDF.
- **Contact Inquiry Monitoring (`/admin/contacts`)**: Live concierge inbox with unread badge counts, status tracking (`NEW`, `IN_PROGRESS`, `RESOLVED`), internal notes, and 1-click email reply dispatch.
- **Users & Review Moderation (`/admin/users`)**: Guest account activation/suspension and verified guest review moderation with management replies.

### 3. High-Security Super-Admin Developer Mode (`/dev-console`)
Strictly isolated from Client Admins, Staff, and Guests (`403 Forbidden` enforced at backend middleware):
- **Live Sequential Diagnostics & Health Scanner**: Step-by-step live probes across Express APIs, MongoDB & `RoomDateLock` indexes, Bcrypt/JWT/TOTP core, AES-256-GCM Secret Vault roundtrip, Cloud Storage, Email, SMS, Payment Gateway, and Google OAuth—complete with latency metrics, server RSS/Heap memory, and animated scan progress.
- **Real-Time Error Flagging (`SystemErrorLog`)**: Automatically captures unhandled API exceptions, database disconnects, and adapter errors with stack previews, severity badges, and resolve/clear controls.
- **Encrypted API Vault (`AES-256-GCM`)**: Hot-swappable configuration for **MongoDB Backups**, **Cloud Storage** (`Cloudflare R2`, `AWS S3`, `Cloudinary`, `Supabase`, `Local Disk`), **Email** (`Resend`, `Custom SMTP`, `SendGrid`, `Amazon SES`), **SMS / OTP** (`MSG91`, `Twilio`, `Fast2SMS`, `Vonage`), **Payment Gateway** (`Razorpay`, `Stripe`, `Pay at Hotel`), **Google OAuth 2.0**, and **Maintenance Mode**. Secrets are encrypted at rest and displayed write-only masked (`re_liv•••••8877`).
- **Granular Client Feature Switchboard (`9` Flags)**: Toggle modules (`enableBreakfastAndMeals`, `enableAddonsAndServices`, `enableCouponsAndPromos`, `enableDynamicPricing`, `enableGuestReviews`, `enableMultiRoomAssignment`, `enableStaffRole`, `enableGalleryAndCmsPages`, `enableDemoRoleSwitcher`) ON/OFF per client with instant UI + backend `403` enforcement.
- **Immutable Security Audit Trail**: Records every login, password reset, setting edit, provider rotation, feature toggle, and booking lifecycle event with actor, role, target, IP, and timestamp.

---

## System Architecture

```mermaid
flowchart TD
    Guest["Public Guest"] --> ReactClient["React + Vite + Tailwind Client"]
    Admin["Hotel Owner / Staff"] --> ReactClient
    Dev["Super-Admin Developer"] --> ReactClient

    ReactClient -->|"/api/v1 (HttpOnly Cookies)"| ExpressAPI["Express.js REST API + RBAC + Feature Gates"]
    ExpressAPI --> Auth["Bcrypt-12 + JWT + Rotating Refresh + TOTP 2FA"]
    ExpressAPI --> Lock["Atomic RoomDateLock + Counter Engine"]
    ExpressAPI --> Billing["Server-Side Pricing & GST Engine"]
    ExpressAPI --> Vault["AES-256-GCM Secret Vault"]
    ExpressAPI --> Monitor["Diagnostics & SystemErrorLog Monitor"]

    Lock --> Mongo[("MongoDB")]
    Billing --> Mongo
    Vault --> Mongo
    Monitor --> Mongo
```

---

## Production Security Hardening

| Security Layer | Implementation |
| :--- | :--- |
| **Password Hashing** | `bcryptjs` with **cost factor 12** for registration, login, and password resets. |
| **Session & Token Rotation** | Short-lived `15m` Access JWT + `HttpOnly`, `SameSite=Lax` Refresh Token (SHA-256 hashed in `RefreshSession` with token-family reuse detection and instant logout revocation). |
| **Brute-Force Protection** | Account lockout after 5 failed password attempts (`15m` lock) + `express-rate-limit` on `/auth`, `/dev`, and public write endpoints. |
| **Forgot / Reset Password** | 32-byte `crypto.randomBytes` token stored SHA-256 hashed in `VerificationToken` (`15m` TTL); password reset increments `tokenVersion` and revokes all refresh sessions. |
| **Developer Step-Up 2FA** | `/api/v1/dev/*` requires `DEVELOPER` role **plus** Step-Up unlock verified against Bcrypt password + RFC-6238 6-digit TOTP Authenticator code (`dev_stepup` cookie). |
| **Secret Vault Encryption** | All third-party API keys are encrypted with `AES-256-GCM` (unique 12-byte IV + AuthTag) using `MASTER_ENCRYPTION_KEY` in `server/.env` and never returned unmasked. |
| **Zero Double-Booking Lock** | `RoomDateLock` compound unique index `{ roomCategoryId, physicalRoomNumber, nightDate }` paired with atomic `Counter` sequence prevents overbooking under concurrent requests. |
| **Server-Side Price Integrity** | Checkout room tariffs, weekend surges, meal plans, add-ons, coupons, and GST slabs are recalculated exclusively on the server from MongoDB records. |
| **Input & Header Hardening** | `helmet`, strict `cors` (`credentials: true`), `express-mongo-sanitize` (NoSQL injection protection), and `zod` schema validation on request bodies. |
| **Demo Mode Lockout** | `enableDemoRoleSwitcher` can be toggled OFF from `/dev-console`, immediately disabling `/api/v1/auth/demo-login` and `/api/v1/dev/demo-unlock` with `403 Forbidden`. |

---

## Project Structure

```text
hotel-booking-mern/
├── client/                     # React 19 + Vite + Tailwind CSS v4 (JavaScript)
│   ├── public/images/          # Curated hospitality imagery
│   └── src/
│       ├── api/                # Axios client with automatic refresh-token retry
│       ├── components/         # AnimatedImage, SplashPreloader, InvoiceModal, SmoothScroll
│       ├── context/            # MongoDB-backed AppContext & <FeatureGate />
│       ├── layouts/            # PublicLayout, AdminLayout
│       ├── pages/
│       │   ├── public/         # Home, Rooms, RoomDetail, Checkout, GuestPortal, CMS
│       │   ├── auth/           # Split-screen Login, Register, Forgot & Reset Password
│       │   ├── admin/          # Dashboard, Bookings, Contacts, Rooms, RoomDetail, Billing, Branding
│       │   └── dev/            # Light-mode Super-Admin Diagnostics, Vault & Feature Console
│       └── utils/              # Currency & stay billing calculators
└── server/                     # Node.js + Express.js + Mongoose (JavaScript)
    ├── src/
    │   ├── config/             # Env validation & MongoDB (external URI or persistent WiredTiger)
    │   ├── middleware/         # verifyAuth, requireRole, requireDevStepUp, requireFeature, Zod
    │   ├── models/             # Mongoose schemas & RoomDateLock unique compound index
    │   ├── routes/             # auth, public, admin, dev REST APIs (/api/v1/*)
    │   └── services/           # vault (AES-256-GCM), totp, bookingLock, billing, adapters, errorMonitor, seed
    └── tests/                  # Automated security, RBAC, concurrency & DB consistency suite
```

---

## Getting Started Locally

### Prerequisites
- **Node.js 20+** and **npm**
- **MongoDB** (Atlas URI in `server/.env`, or leave `MONGO_URI=` blank in development to auto-boot an embedded persistent WiredTiger MongoDB instance at `server/.mongodb-data`).

### 1. Configure & Start Backend (`server/`)
```bash
cd server
npm install
cp .env.example .env
# Edit server/.env to set MONGO_URI (for production), MASTER_ENCRYPTION_KEY, and JWT secrets
npm run dev
```
The API listens on `http://localhost:5000` and automatically initializes default settings, rooms, and encrypted vault entries on an empty database.

### 2. Start Frontend (`client/`)
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api` requests to `http://127.0.0.1:5000` so `HttpOnly` auth cookies work seamlessly on localhost.

---

## Automated Testing & Verification

Run the backend security, RBAC, concurrency, and diagnostics test suite:
```bash
cd server
npm test
```
Verified test coverage (`tests/api.test.js`):
1. **Auth Lifecycle**: Bcrypt-12 registration, login, SHA-256 forgot-password reset, session rotation, and logout revocation.
2. **RBAC & Developer Vault**: Client Admin `403` isolation, Step-Up RFC-6238 TOTP unlock, `AES-256-GCM` secret encryption/masking, Feature Flag `403` enforcement, Demo Role Switcher lockout, and Live Diagnostics / Error Flagging.
3. **Concurrency & Cross-Client Persistence**: Simultaneous `Promise.all` room bookings verifying atomic `RoomDateLock` (`201` vs `409 Conflict`) and Contact Inquiry -> Admin Inbox resolution persistence.

Build and lint the React frontend:
```bash
cd client
npm run build
npm run lint
```

---

## Deploying to Vercel (Production)

This repository is pre-configured for **single-domain full-stack deployment on Vercel** via [`vercel.json`](vercel.json) and [`api/index.js`](api/index.js):
- **Frontend (`client/dist`)** is served globally on Vercel CDN with SPA routing fallback and security headers.
- **Backend (`/api/*`)** routes to the serverless Express entrypoint at `api/index.js` on the **exact same origin**, so `HttpOnly`, `SameSite=Lax`, `Secure` cookies work across all browsers without cross-site CORS issues.
- **Serverless MongoDB Pooling**: Connections are cached globally (`maxPoolSize: 10`) and fresh production databases auto-seed once with `enableDemoRoleSwitcher: false`.

### Vercel Environment Variables
Add the following in **Vercel Project Settings -> Environment Variables**:

| Variable | Required | Description |
| :--- | :---: | :--- |
| `NODE_ENV` | Yes | Set to `production` |
| `MONGO_URI` | Yes | MongoDB Atlas connection string (`mongodb+srv://...`) |
| `MASTER_ENCRYPTION_KEY` | Yes | 64-character hex string (32 bytes) for `AES-256-GCM` vault |
| `JWT_ACCESS_SECRET` | Yes | High-entropy random secret for 15m access JWTs |
| `JWT_REFRESH_SECRET` | Yes | High-entropy random secret for refresh session rotation |
| `JWT_STEPUP_SECRET` | Yes | High-entropy random secret for Developer Step-Up 2FA tokens |
| `CLIENT_URL` | Optional | Auto-detected from `VERCEL_PROJECT_PRODUCTION_URL`; set if adding a custom domain |

---

## Default Seeded Credentials (Development Bootstrap)
> Change all default passwords and turn OFF `enableDemoRoleSwitcher` in `/dev-console` before going live in production.

| Role | Email | Password | Notes |
| :--- | :--- | :--- | :--- |
| **Developer (Super-Admin)** | `dev@aurelia-agency.io` | `Dev@Secure2026!` | 2FA TOTP Setup Key: `JBSWY3DPEHPK3PXP` |
| **Hotel Owner (Admin)** | `owner@aureliagrand.com` | `Admin@2026!` | Full hotel, rooms, billing & contact control |
| **Front-Desk Staff** | `frontdesk@aureliagrand.com` | `Staff@2026!` | Check-in/out, folio charges & inquiries |
| **Guest** | `ananya.c@example.com` | `Guest@2026!` | Guest portal & booking history |
