<p align="center">
  <img src="mobile/assets/icon.png" width="110" alt="StyleBook logo"/>
</p>

<h1 align="center">StyleBook</h1>
<p align="center"><b>Beauty & barber booking platform for Ghana</b><br/>
Find a shop near you and book an exact time slot — while owners run their whole business from one dashboard.</p>

<p align="center"><b>🚀 Status:</b> backend built for Railway (deployment currently paused) · Android APK built with EAS · mobile app also runs via Expo Go</p>

---

## Why StyleBook

Booking a haircut in Ghana is informal: walk in, sit, wait. Customers lose time; shop owners can't plan their day. StyleBook digitizes the whole booking flow for customers and shop owners alike.

## Features

**Customer side**
- Discover shops by name, category (Salon / Barbershop / Spa / Nails) and city
- 🧭 **Near me** — GPS search sorted by real distance (Haversine)
- Shop profiles: live open/closed status, services & prices, photo gallery, verified reviews with owner replies, share to WhatsApp
- **Smart booking** — 3-step flow with time slots generated from each day's real opening hours, service-duration blocking, no double bookings, past times hidden, 30-min buffers at open/close
- 45-second auto-confirm if the shop doesn't respond
- Bookings hub: upcoming / rescheduled / completed / cancelled, reschedule with live availability, 10-minute appointment reminders
- 🔔 **Notification centre** — in-app bell plus real push notifications, with per-category preferences that follow the account across devices
- Payment confirmations with an emailed receipt when a shop records your payment
- Instagram-style feed of shop posts (like, comment, book from a post)
- Favourites, review history, dark/light theme (light default)
- Sign-up sends a verification code but doesn't gate access, so new customers and owners land straight in the app

**Owner side**
- Business dashboard: stats, pending-booking alerts, **earnings this month** from recorded payments, quick actions
- Bookings inbox with confirm / cancel / **mark paid**
- 💵 **Payment recording** — cash, mobile money or card taken at the shop, logged against the booking; the customer gets a push notification and an emailed receipt
- Shop profile editor: cover photo, gallery (plan-limited), services with edit/delete, per-day opening hours, GPS location pin, location description
- Posts with captions, review replies (edit/delete)
- Subscription plans: Free / Pro (GHS 120/mo) / Enterprise (GHS 300/mo), with a simulated mobile-money or card checkout (demo mode only), reflected live across the app the moment you upgrade
- Demo data (with `DEMO_MODE=true`) seeded automatically on first boot — 10 shops across 6 Ghanaian cities, ready for a walkthrough with zero setup

## Tech stack

| Layer | Technology |
|---|---|
| Mobile app | React Native (Expo SDK 54) · TypeScript · React Navigation · Axios |
| Backend | Spring Boot 3.2 · Java 17 · Spring Security (JWT) · Spring Data JPA |
| Database | PostgreSQL — 17 tables, UUID keys, FK-enforced relationships |
| Auth | Stateless JWT · BCrypt password hashing · role + ownership checks |
| Realtime | STOMP over WebSocket (SockJS), JWT-authenticated and limited to your own notification topic |
| Push | Expo Push API — no Firebase credentials needed on the server |
| Email | Switchable provider over HTTP APIs: console (testing), Brevo or SendGrid |
| Hosting | Railway — Docker deploy, managed Postgres |
| Distribution | EAS Build — installable Android APK |

## Architecture

Client–server. The mobile app owns presentation; **all business rules live on the server** (availability, conflicts, review eligibility, plan limits, chat membership — nothing is trusted from the client). The backend is a modular monolith — Auth / Shop / Booking / Review / Post / Promo / Notification services with clean boundaries, deliberately structured so any domain can be extracted to a microservice when scale demands it.

Highlights:
- **Slot engine** — per-day opening windows + 30-min buffers → 30-min interval candidates → duration-overlap rejection against existing bookings → today's past times removed
- **Auto-confirm scheduler** — `@Scheduled` jobs promote pending bookings after 45s and complete finished ones (unlocking reviews)
- **Event-driven notifications** — bookings, reviews, post interactions and payments publish domain events; listeners turn them into notifications, so no feature needs to know the notification system exists
- **One delivery pipeline** — every notification is filtered through the user's preferences, stored, broadcast over WebSocket to any open app, and pushed via Expo to every registered device

A full walkthrough of the layers, data model and request flows lives in [`ARCHITECTURE.md`](ARCHITECTURE.md).

## Deployment

The backend runs as a Docker container on **Railway**, connected to a managed **PostgreSQL** instance. Demo shop images ship inside the Docker image itself (committed under `backend/uploads/`, copied in at build time) and are served from a static `/uploads` route.

> **Note on uploads:** files written at runtime live on the container filesystem, which Railway replaces on every deploy. For persistent user uploads, attach a Railway **Volume** and point `stylebook.upload.dir` at its mount path — `WebConfig` checks the volume first and falls back to the baked-in demo images.

Transactional email (verification codes, password resets, booking confirmations, payment receipts) goes through one `EmailService.send` method. `EMAIL_PROVIDER` picks the provider: `console` (default, sends nothing and prints codes in the terminal in demo mode), `brevo` or `sendgrid`. All providers use HTTPS APIs rather than SMTP, because outbound SMTP ports are commonly blocked on hosting platforms. See [`EMAIL_SETUP.md`](EMAIL_SETUP.md). Account email verification is sent but not enforced at login, for a smoother onboarding/demo experience; the enforcement path remains in place and can be enabled per environment.

Push notifications go through the **Expo Push API**, which fans out to FCM and APNs. This keeps Firebase credentials off the server entirely — the backend stores an Expo push token per signed-in device and POSTs to `exp.host`.

## Running locally

### Quick demo (recommended for walkthroughs)

**Needs:** JDK 17 · Maven · Node.js · the Expo Go app on your phone. No database to install.

1. Double-click **`start-demo.bat`** in the project folder.
2. Wait until it says **READY** (the first run downloads libraries and takes a few minutes).
3. With your phone on the same WiFi, open Expo Go and scan the QR code in the *StyleBook app* window.
4. Sign in with a demo account — password `demo123` for all:
   customer `ama@demoshops.com` · owners `kofi@demoshops.com` (Free plan), `adjoa@demoshops.com` (Pro plan).

The demo uses a built-in database stored in `backend/data/`, finds your computer's WiFi address
by itself and points the app at it. Options: `start-demo.bat -Reset` (fresh demo data),
`start-demo.bat -Hotspot` (phone connected to this laptop's Windows Mobile Hotspot — use this when
the venue WiFi stops devices from seeing each other), `start-demo.bat -Ip 192.168.1.20`.
To stop, close the two StyleBook windows.

### Full setup with PostgreSQL

```bash
# 1. Database (one time)
psql -U postgres
CREATE DATABASE stylebook_db;
CREATE USER stylebook_user WITH PASSWORD 'stylebook_password';
GRANT ALL PRIVILEGES ON DATABASE stylebook_db TO stylebook_user;
\c stylebook_db
GRANT ALL ON SCHEMA public TO stylebook_user;

# 2. Backend  (http://localhost:8080 — tables auto-create)
#    Set JWT_SECRET and SPRING_DATASOURCE_* first (see the table below), then:
cd backend
run-backend.bat

# 3. Mobile app
cd mobile
npm install --legacy-peer-deps
# put EXPO_PUBLIC_API_URL=http://<your computer's IP>:8080/api in mobile/.env.local
npx expo start --clear
# scan the QR with Expo Go — phone and computer on the same WiFi
```

### Configuration (environment variables)

| Variable | Needed | Meaning |
|---|---|---|
| `JWT_SECRET` | **Always** | Long random secret for signing tokens. There is no default: the app will not start without it. Use a different value locally and in production, and never commit it. |
| `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` | Always | Database connection, e.g. `jdbc:postgresql://localhost:5432/stylebook_db` locally. |
| `DEMO_MODE` | Local demos only | `true` seeds the demo shops and accounts, lets new owners pick any plan and makes the simulated plan checkout work. **Never set on a public deployment.** |
| `DEMO_PASSWORD` | With `DEMO_MODE` | Password for all demo accounts, including the demo admin. The local start scripts use `demo123`. On a hosted demo, set a long private one; without it, demo accounts can't sign in. |
| `APP_BASE_URL` | Production | Public URL of the backend, used in image links. Defaults to `http://localhost:8080`; `start-demo.bat` sets it to your WiFi address. |
| `EMAIL_PROVIDER` | Optional | `console` (default), `brevo` or `sendgrid`. |
| `EMAIL_FROM_ADDRESS` | With a real provider | A sender address verified with your provider. |
| `BREVO_API_KEY` / `SENDGRID_API_KEY` | With that provider | Provider API key. Keep it in the host's variables, never in a file. |
| `RATE_LIMIT_ENABLED` | Optional | Defaults to `true`. |
| `WS_REQUIRE_AUTH` | Optional | Defaults to `true`. |

On Windows, `setx NAME "value"` saves a variable for new windows (restart VS Code afterwards so it sees it). A `backend/Dockerfile` is included for container-based deploys.

> Push notifications cannot be delivered to Expo Go on SDK 54. Use the APK build below to test them.

## Building the Android app

```bash
cd mobile
npx eas-cli login
npx eas-cli build -p android --profile preview
```

The `preview` profile produces an installable **APK** (rather than a Play Store App Bundle). EAS builds in the cloud and returns a download link and QR code — no Android Studio required. The APK talks to the deployed Railway backend, so it runs anywhere on mobile data with no laptop involved.

## Project structure

```
stylebook/
├── backend/          Spring Boot API — controllers / services / repositories / entities / DTOs
├── mobile/           Expo app — screens (auth, customer, owner) / navigation / contexts / api client
├── docs/             Defense presentation and Q&A
├── tools/            One-time repository clean-up script
├── start-demo.bat    One-click local demo (no database needed)
└── ARCHITECTURE.md   How the system fits together, end to end
```

## Security

- Passwords hashed with BCrypt; stateless JWT with a secret that must be supplied (no default in code).
- Verification and password-reset codes: 6 digits, expire after 10 minutes, cancelled after 5 wrong attempts; requesting a new code has a 30-second cooldown.
- Per-IP rate limiting on the API, with tight limits on login, sign-up and code endpoints (answers `429`).
- Only reading is public under `/api/shops` and `/api/posts`; everything that changes data needs a token. Ownership is checked on the server, and the acting user always comes from the token, never from the request.
- WebSocket connections need a valid JWT and can only subscribe to their own notification topic.
- Uploads accept only real JPEG, PNG, GIF or WebP images (checked by content, not by file name).
- Demo accounts and free plan upgrades exist only in demo mode.

Full list of fixes: [`SECURITY_FIXES.md`](SECURITY_FIXES.md).

## Roadmap

Real mobile money integration (Paystack / Hubtel) to replace the simulated upgrade checkout · object storage or a mounted volume for user uploads · staff-level booking calendars · SMS verification (Hubtel / mNotify / Arkesel) · verified sending domain for production-grade email · per-account login lockout · map view · more automated tests

---
