# StyleBook — How the App Works

A walkthrough of the whole system: what each layer does, how a request travels through it, and
how the pieces connect to each other.

StyleBook is a two-sided salon and barbershop booking platform for Ghana. Customers discover
shops, book appointments and review them. Shop owners manage their profile,
services, opening hours, bookings, posts and payments. Both sides use the same mobile app,
which branches on the user's role at login.

---

## 1. The two halves

```
C:\stylebook
├── backend/     Spring Boot REST API + PostgreSQL      (deployed on Render)
├── mobile/      Expo / React Native app in TypeScript  (customer + owner + admin)
└── docs/        Architecture, deployment, security, photo credits, defense slides and Q&A
```

They talk over HTTPS only. The app has no database access; the backend serves no HTML. The
single point of contact is `mobile/src/services/api.ts`, which reads the server address from
`EXPO_PUBLIC_API_URL` (set per build in `eas.json`, or by `start-demo.bat` for a local demo).

| | Backend | Mobile |
|---|---|---|
| Language | Java 17 | TypeScript |
| Framework | Spring Boot 3.2 | Expo SDK 54 / React Native 0.81 |
| Storage | PostgreSQL (Neon) via JPA/Hibernate; H2 for the local demo | AsyncStorage (token + prefs only) |
| Auth | JWT, HS256, 30-day expiry | Token in `Authorization` header |
| Deploy | Docker → Render | Expo / EAS build (APK) |

---

## 2. Backend architecture

The backend is a conventional layered Spring application. Every feature follows the same path:

```
HTTP request
    │
    ▼
JwtAuthFilter          reads Bearer token, puts a UUID into the SecurityContext
    │
    ▼
Controller             thin — pulls the caller's UUID, delegates, wraps in ResponseEntity
    │
    ▼
Service                all business rules, authorisation and transactions live here
    │
    ├──► Repository    Spring Data JPA, mostly derived queries
    │
    └──► Event         published for anything another feature cares about
              │
              ▼
         Listener      turns the event into a notification
              │
              ▼
    NotificationService  saves it, broadcasts over WebSocket, sends push
```

### Package layout

| Package | Responsibility |
|---|---|
| `config` | Security, CORS, WebSocket, async pool, static file serving, startup data |
| `security` | `JwtUtils` (sign/parse), `JwtAuthFilter` (per-request authentication) |
| `controller` | HTTP surface only. No business logic. |
| `service` | Business rules, ownership checks, transactions |
| `repository` | Spring Data JPA interfaces |
| `entity` | JPA-mapped tables |
| `dto` | Request/response shapes, with static `from(entity)` mappers |
| `event` | Java records describing something that happened |
| `listener` | Reacts to events, creates notifications |
| `exception` | `GlobalExceptionHandler` — one place that turns exceptions into JSON |

### Why the layers are drawn this way

**Controllers never trust the client for identity.** They read the caller from the JWT
(`authentication.getPrincipal()` or `@AuthenticationPrincipal`), never from a request body
field. A client cannot claim to be someone else.

**Authorisation lives in services, not controllers.** Every mutating service method re-loads
the entity and checks ownership before touching it — `booking.getShop().getOwner().getId()
.equals(ownerId)` or it throws. This means the rule is enforced no matter which controller
calls it.

**Events decouple features.** Booking code doesn't know notifications exist; it publishes
`BookingRequestedEvent` and moves on. This is why the notification system could be extended
to payments without touching booking logic.

---

## 3. Authentication and authorisation

### Registration and verification

```
POST /api/auth/register/customer   → creates User(role=CUSTOMER, emailVerified=false)
POST /api/auth/register/owner      → creates User(role=OWNER) AND a Shop in one transaction
    │
    ├─ password hashed with BCrypt
    ├─ 6-digit OTP generated (SecureRandom), valid 10 minutes
    ├─ OTP emailed via Brevo's HTTP API (async — never blocks the response)
    └─ JWT returned immediately, so the app can proceed to the OTP screen
        │
        ▼
POST /api/auth/verify-otp          → sets emailVerified=true, clears the code, returns a fresh JWT
POST /api/auth/resend-otp          → 30-second cooldown enforced server-side
```

Registering as an owner creates the `User` and the `Shop` together. That's why an owner never
has an "create your shop" step — it already exists by the time they first log in, which is
also why `AuthResponse` carries a `shopId`.

### Password reset

`forgot-password` returns the same message whether or not the email exists. That's deliberate:
it stops the endpoint being used to discover which emails are registered. The miss is logged
server-side, though, so a typo and a genuine delivery failure can be told apart in the Render
logs rather than both looking like silence.

All email lookups go through `findByEmailIgnoreCase`, and addresses are trimmed and lowercased
on registration. Exact-match lookups were the reason a password reset could silently do
nothing: registration emails the OTP using the `User` object it just built, with no lookup at
all, so verification worked while a differently-cased address on the reset screen matched no
row and returned the friendly message having sent nothing.

### The token

`JwtUtils` signs `HS256` with the subject set to the user's UUID, plus `email` and `role`
claims. `JwtAuthFilter` runs before Spring's own filters, validates the signature, and places
**the raw `UUID`** as the authentication principal with a `ROLE_CUSTOMER` / `ROLE_OWNER`
authority.

That choice explains a pattern you'll see everywhere:

```java
UUID userId = (UUID) authentication.getPrincipal();   // older controllers
@AuthenticationPrincipal UUID userId                  // newer controllers
```

Both get the same thing. There's no `UserDetails` object and no per-request database lookup
for the caller's identity.

### What's public

`SecurityConfig` permits without a token:

```
/api/auth/**    /uploads/**    /ws/**
GET /api/shops/**    GET /api/posts/**      (reading only)
```

Everything else, including every write under `/api/shops` and `/api/posts`, requires a valid
JWT. `GET /api/shops/my-shop` and `GET /api/shops/favourites` are listed before the public rule,
so they also need a token. Ownership is then checked again in the service layer.

The admin is a normal account with the `admin` flag set; `/api/admin/**` checks that flag in
`AdminService`.

---

## 4. The data model

```
User (CUSTOMER | OWNER, optional admin flag)
 ├── owns ──────────► Shop ──┬──► Service      (name, price, durationMinutes)
 │   (approvalStatus,         ├──► Staff        (stylists customers can choose)
 │    loyalty offer)          ├──► ShopPhoto    (gallery)
 │                            ├──► Post ──┬──► Like
 │                            │            └──► Comment
 │                            └──► Promo
 │
 ├── books ─────────► Booking ────► Review     (one per booking, optional photo)
 │                    (staff, payment, loyalty discount)
 ├── favourites ────► Favourite (User ↔ Shop)
 └── receives ──────► Notification
                      NotificationPreferences  (one row per user)
                      UserDevice               (one row per signed-in device)

StoredFile   a copy of every uploaded image, so uploads survive a server restart
```

### Table notes

**`shops.openingHours` is a JSON string, not a relation.** It looks like
`{"MON":"09:00-19:00","SAT":"08:00-20:00"}` — a missing day means closed. Both the backend
(`BookingService.getOpeningWindow`) and the app (`BookingScreen.parseHours`,
`OpeningHoursScreen`) parse it independently. Keys are the first three letters of the day,
uppercase.

**`shops.avgRating` and `reviewCount` are denormalised.** `ReviewService.updateShopRating`
recalculates and writes them every time a review is created, so shop lists don't have to
aggregate reviews on every read.

**`posts.likeCount` is denormalised** the same way, maintained by `PostService.toggleLike`.

**`notifications.data` is a JSON column** holding whatever context the notification needs
(`bookingId`, `shopName`, `amount`…). `notification_channels` is an `@ElementCollection` side
table recording which channels each notification went out on.

**`bookings.payment_status` is nullable on purpose.** Hibernate's `ddl-auto=update` cannot add
a `NOT NULL` column to a table that already has rows, so it's nullable at the database level,
always set in code, and read as `UNPAID` when null.

---

## 5. Core flows

### 5.1 Booking — the central flow

```
Customer picks service → date → time in BookingScreen (a 4-step wizard)
    │
    │  GET /api/bookings/shop/{shopId}/slots?date=&serviceId=
    │      BookingService.getAvailableSlots:
    │        1. parse openingHours for that weekday → closed? return open:false
    │        2. bookable window = [open + 30min, close - 30min]
    │        3. walk in 30-minute steps
    │        4. drop any slot overlapping an existing PENDING/CONFIRMED booking
    │        5. drop slots already past, if the date is today
    ▼
POST /api/bookings
    │  assertSlotAvailable() re-checks everything server-side — the slot list is a
    │  convenience, not the authority. Two customers racing for the last slot both
    │  see it offered; only one gets past this check.
    │
    ├─ Booking saved as PENDING with autoConfirmAt = now + 45 seconds
    └─ publish BookingRequestedEvent → owner gets a notification + push
        │
        ▼
Owner sees it in the Bookings Inbox and taps Confirm
    │  PUT /api/bookings/{id}/confirm  → CONFIRMED
    │  publish BookingStatusChangedEvent → customer notified
    │  + confirmation email
    │
    │  …or does nothing, and the scheduled job confirms it automatically after 45s.
    ▼
Appointment happens
    │  completeFinishedBookings() (every 60s) flips CONFIRMED → COMPLETED
    │  once bookingTime + service duration has passed
    ▼
Owner taps Mark Paid → PUT /api/bookings/{id}/payment
    │  records method (CASH | MOBILE_MONEY | CARD) and amount, defaulting to
    │  the listed service price
    ├─ publish PaymentReceivedEvent → customer gets an in-app notification + push
    └─ send an emailed receipt (async, best-effort — a failed send
       must never undo a payment that was genuinely collected)
    ▼
Customer leaves a review (only allowed on CONFIRMED or COMPLETED bookings, once each)
    └─ publish ReviewCreatedEvent → owner notified; shop rating recalculated
```

The 45-second auto-confirm is the design's opinion that a booking shouldn't sit in limbo. An
owner who's busy with a client doesn't cost the customer a confirmation.

### 5.2 Notifications — the shared spine

Four things in the app produce notifications, and they all converge:

```
BookingService ──► BookingRequestedEvent ─────┐
               ──► BookingStatusChangedEvent ─┤
ReviewService  ──► ReviewCreatedEvent ────────┼──► @EventListener
PostService    ──► PostInteractionEvent ──────┤    (4 listener classes)
BookingService ──► PaymentReceivedEvent ──────┘         │
                                                        ▼
                                        NotificationService.createNotification()
                                                        │
                    ┌───────────────────────────────────┼───────────────────────┐
                    ▼                                   ▼                       ▼
        NotificationPreferences check          save to notifications    STOMP broadcast to
        muted category → return null,          table                    /topic/notifications/{userId}
        nothing stored or sent                                                  │
        push muted → drop PUSH channel,                                         ▼
        keep the in-app record                                    PushNotificationService (@Async)
                                                                  POST https://exp.host/--/api/v2/push/send
                                                                  to every active UserDevice
```

Preferences are checked **inside** `NotificationService`, not at each call site. That keeps the
listeners simple and means a new notification type automatically respects the user's settings.

Push goes through **Expo's push service**, not Firebase directly — Expo forwards to FCM and
APNs, so the backend holds no Google credentials. `UserDevice.fcmToken` stores an Expo token
(`ExponentPushToken[…]`) despite the column name.

### 5.3 Media upload

```
App picks an image (expo-image-picker) → multipart POST
    ├─ /api/shops/my-shop/cover-photo
    ├─ /api/shops/my-shop/gallery
    ├─ /api/posts/upload-image
    ├─ /api/promos/upload-image
    └─ /api/reviews/upload-image
        │
        ▼
FileUploadService: checks it is a real image, picks a UUID filename,
        writes it to stylebook.upload.dir AND saves a copy in the stored_files table,
        returns an absolute URL: {APP_BASE_URL}/uploads/{uuid}.jpg
        │
        ▼
WebConfig serves /uploads/** from disk
(UploadRestorer writes missing files back from stored_files at startup)
```

Because URLs are stored **absolute** in the database, changing the backend's address breaks
every existing image. That's what `ImageUrlMigrator` exists for — see §7.

---

## 6. Background jobs

| Job | Interval | What it does |
|---|---|---|
| `autoConfirmBookings` | 10s | PENDING bookings past `autoConfirmAt` become CONFIRMED |
| `completeFinishedBookings` | 60s | CONFIRMED bookings whose end time has passed become COMPLETED |

Both are `@Scheduled` on `BookingService`, enabled by `@EnableScheduling` on the application
class.

Separately, `@EnableAsync` powers `EmailService` (Brevo calls) and `PushNotificationService`.
`AsyncConfig` bounds that work to a 2–8 thread pool with a 200-task queue and a caller-runs
overflow policy, so a burst of notifications slows down rather than exhausting the container.

---

## 7. What happens on startup

`StyleBookApplication.main` first checks for a `DATABASE_URL` (the `postgresql://user:pass@host/db`
form that Neon shows) and turns it into the JDBC settings Spring needs. Then three
`CommandLineRunner`s run in order:

**`UploadRestorer` (`@Order(0)`)** writes back any uploaded image that is in the `stored_files`
table but missing from the uploads folder. A free Render server loses that folder on every
restart; this is what keeps uploaded photos working.

**`ImageUrlMigrator` (`@Order(1)`)** rewrites any image URL that points at a local or private
address (localhost, 192.168.x and so on) to the current `APP_BASE_URL`. It matters for the laptop
demo, whose address changes with every WiFi network. Idempotent.

**`DemoDataSeeder` (`@Order(2)`, demo mode only)** creates ten Ghanaian demo shops (barbershops
in Madina, Ayeduase, Ho and Tamale; salons in Adum, Dansoman, Cape Coast and Spintex; a nail bar
in Tema; a spa in Takoradi) with services, stylists, about a month of booking history, reviews,
posts, promos and loyalty offers, plus an admin and one shop waiting for approval. All demo
accounts use the password in `DEMO_PASSWORD` (`demo123` when started locally). A `SEED_VERSION` constant and the seed date are recorded on
the marker account: when the version changes, or the data is more than 14 days old, the demo
data is wiped and rebuilt. Only `@demoshops.com` accounts and their shops are touched. Photos
come from `backend/uploads/` (real Commons photos, see `docs/PHOTO-CREDITS.md`), baked into the
Docker image.

---

## 8. The mobile app

### Navigation

`AppNavigator` is the whole routing story, and it branches three ways on auth state:

```
isLoading ──► spinner

!user ──────► Onboarding → RoleSelection → CustomerLogin / OwnerLogin
                        → VerifyEmail / ForgotPassword / ResetPassword

user.role === 'CUSTOMER' ──► CustomerTabs  (Discover · Feed · Bookings · Profile)
                             + ShopProfile, ShopMap, Booking, SavedShops, MyReviews, Settings
                             + AdminShops (only for the admin account)

user.role === 'OWNER' ─────► OwnerTabs     (Dashboard · Bookings · Profile · Settings)
                             + CreatePost, OwnerReviews, OpeningHours, OwnerStats, Staff, Loyalty
```

Because the stacks are mounted conditionally, a customer build literally has no owner screens
in its navigator, and vice versa. Logging out unmounts everything.

### State

There is no Redux. Three React contexts hold everything global:

- **`AuthContext`** — `user`, `token`, `login()`, `logout()`. Persists to AsyncStorage.
  `login()` also fires `registerForPush()`; `logout()` unregisters the device first, while the
  token is still valid.
- **`ThemeContext`** — light/dark palettes, persisted. Light is the default. The brand colour is
  deep green (from the app icon), headings use the Young Serif font (`theme/fonts.ts`). Every
  screen wraps itself in `ThemedScreen` and pulls colours from `useTheme()`.
- **`LanguageContext`** — English or Twi, persisted. Texts live in `src/i18n/strings.ts` and are
  read with `t('key')`.

Everything else is local `useState` inside each screen, loaded on mount or on focus.

**`REMEMBER_LOGIN` is `true`** in `AuthContext`: the saved token is kept between app starts
until it expires (30 days). On start the app also asks the server once whether the account still
exists, and signs out only on a clear "unknown account" answer, never on a network error.

### The API layer

`src/services/api.ts` is a single axios instance with a request interceptor that attaches the
bearer token from AsyncStorage. Endpoints are grouped by domain — `authAPI`, `shopsAPI`,
`bookingsAPI`, `reviewsAPI`, `postsAPI`, `promosAPI`, `notificationsAPI`, `staffAPI`,
`loyaltyAPI`, `adminAPI` — so a
screen imports only the group it needs.

`src/services/push.ts` handles Expo push tokens: permission prompt, Android notification
channel, token fetch using the EAS `projectId` from `app.json`, then registration with the
backend. Every function is best-effort — push failing never blocks sign-in.

---

## 9. API reference

### Public (no token)
```
POST   /api/auth/register/customer      POST   /api/auth/verify-otp
POST   /api/auth/register/owner         POST   /api/auth/resend-otp
POST   /api/auth/login                  POST   /api/auth/forgot-password
                                        POST   /api/auth/reset-password
GET    /uploads/**                      WS     /ws
```

### Shops
```
GET    /api/shops?query=&category=      GET    /api/shops/my-shop
GET    /api/shops/nearby?lat=&lng=      PUT    /api/shops/my-shop
GET    /api/shops/{shopId}              PUT    /api/shops/my-shop/plan
POST   /api/shops/{shopId}/favourite    POST   /api/shops/my-shop/cover-photo
GET    /api/shops/favourites            POST   /api/shops/my-shop/gallery
                                        DELETE /api/shops/my-shop/gallery/{photoId}
                                        POST   /api/shops/my-shop/services
                                        PUT    /api/shops/my-shop/services/{serviceId}
                                        DELETE /api/shops/my-shop/services/{serviceId}
```

### Bookings
```
POST   /api/bookings                    PUT    /api/bookings/{id}/confirm
GET    /api/bookings/shop/{id}/slots    PUT    /api/bookings/{id}/cancel
GET    /api/bookings/upcoming           PUT    /api/bookings/{id}/reschedule
GET    /api/bookings/past               PUT    /api/bookings/{id}/payment
GET    /api/bookings/shop/upcoming      DELETE /api/bookings/{id}
GET    /api/bookings/shop/all           DELETE /api/bookings/shop/cancelled
```

### Reviews, posts, promos
```
POST   /api/reviews                     GET    /api/posts/feed
POST   /api/reviews/{id}/reply          GET    /api/posts/trending
DELETE /api/reviews/{id}/reply          GET    /api/posts/shop/{shopId}
GET    /api/reviews/shop/{shopId}       POST   /api/posts
GET    /api/reviews/shop/{id}/breakdown POST   /api/posts/upload-image
GET    /api/reviews/my-reviews          POST   /api/posts/{id}/like
                                        POST   /api/posts/{id}/comments
GET    /api/promos                      GET    /api/posts/{id}/comments
GET    /api/promos/my                   DELETE /api/posts/{id}
POST   /api/promos
POST   /api/promos/upload-image
DELETE /api/promos/{promoId}
```

### Staff, loyalty, admin
```
GET    /api/shops/{shopId}/staff        GET    /api/shops/{shopId}/loyalty
GET    /api/staff/my                    PUT    /api/loyalty/my-shop
POST   /api/staff                       GET    /api/admin/shops?status=
PUT    /api/staff/{staffId}             GET    /api/admin/counts
                                        POST   /api/admin/shops/{id}/approve | reject | hide
POST   /api/reviews/upload-image
```

### Notifications
```
GET    /api/notifications?userId=       GET    /api/notifications/preferences
GET    /api/notifications/unread-count  PUT    /api/notifications/preferences
PATCH  /api/notifications/{id}/read     POST   /api/notifications/devices
PATCH  /api/notifications/mark-all-read DELETE /api/notifications/devices
```

---

## 10. Deployment

The backend ships as a multi-stage Docker build: Maven + Temurin 17 to build the jar, then a
JRE-only image to run it. `server.port=${PORT:8080}` picks up Render's injected port. Render
deploys the `demo-release` branch with the `demo` profile (see `render.yaml`). The database is a
free Neon PostgreSQL given as `DATABASE_URL`; without it the demo falls back to a built-in H2
file that is lost on every restart.

Schema is managed by `spring.jpa.hibernate.ddl-auto=update` — Hibernate creates and alters
tables to match the entities on boot. There are no migration files.

Step-by-step setup and the update routine are in `docs/DEPLOYMENT.md`.

---

## 11. Things worth knowing

**Plan limits are partly enforced.** Three limits are enforced on the server: 3 gallery photos
on the Free plan (`ShopService.addGalleryPhoto`), 5 posts (`PostService.createPost`), and promos
being Pro/Enterprise only (`PromoService.create`). The advertised 10-booking limit isn't
implemented.

**Slot booking has a small race window.** `assertSlotAvailable` re-checks availability inside
the transaction, but without a unique constraint or row lock two simultaneous requests could
both pass. A unique index on `(shop_id, staff_id, booking_date, booking_time)` for active
bookings would close it.

**Tests.** `BookingSlotEngineTest` covers the slot generator and the opening-hours parser,
including per-stylist availability (14 tests). Other services have no tests yet.

**Subscription upgrades are simulated.** `PlanCheckoutModal` walks through a mobile-money or
card checkout and then calls `PUT /api/shops/my-shop/plan`. No money moves. Real payments would
mean a Paystack or Hubtel integration and a webhook to confirm payment before the plan changes.

**`@ExceptionHandler` suppresses Spring's own logging.** Once a handler in
`GlobalExceptionHandler` claims an exception, Spring logs nothing itself, so the handlers log
explicitly — WARN for deliberate business errors, ERROR with a stack trace for anything else.

**Free hosting limits.** The Render server sleeps after 15 idle minutes and takes up to a minute
to wake; the Neon database sleeps after 5 idle minutes and wakes in under a second. The
connection pool in `application-demo.properties` is kept small and recycles connections so a
sleeping database doesn't leave broken connections behind.

**`firebase-service-account.json`** holds only placeholder values and is read by nothing (push
goes through Expo). It is git-ignored.
