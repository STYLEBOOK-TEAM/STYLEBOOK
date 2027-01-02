# Security

The security measures in StyleBook and the files that implement them.

| # | Problem | Fix | File(s) |
|---|---------|-----|---------|
| 1 | JWT secret had a default written in the code | No default: the app won't start unless `JWT_SECRET` is set. Sign-ins last 30 days (`JWT_EXPIRATION_MS`) | application.properties |
| 2 | 6-digit codes could be brute-forced; reset requests had no cooldown | 5 wrong tries cancels the code; reset has a 30s cooldown; constant-time compare | AuthService, User |
| 3 | Any logged-in user could read/mark anyone's notifications; WebSocket topics were open | Identity comes from the token; ownership checked; WebSocket needs a JWT and own-topic only | NotificationController, NotificationService, UserDeviceService, WebSocketConfig, WebSocketAuthInterceptor |
| 4 | Uploads accepted any file type | Only JPEG/PNG/GIF/WebP, detected by content | FileUploadService |
| 5 | Demo accounts (password `demo123`) seeded everywhere | Seeder only runs when `DEMO_MODE=true` | DemoDataSeeder, application.properties |
| 6 | Free upgrade to paid plans | Upgrades/choosing a paid plan only in demo mode | ShopService, AuthService |
| 7 | Write endpoints under /api/shops and /api/posts were open to unauthenticated requests | Only GET is public there | SecurityConfig |
| 8 | CORS wildcard + credentials; error text leaked | Credentials off; unexpected-error details removed | SecurityConfig, GlobalExceptionHandler |
| 9 | No limit on how fast one address could hit login/sign-up/code endpoints | Per-IP rate limiting, answers 429 with Retry-After | RateLimitFilter, application.properties |
| 10 | The online demo used a password printed in this repo, for the demo admin too | Password comes from `DEMO_PASSWORD`; without it the demo accounts are locked | DemoDataSeeder, properties, render.yaml |
| 11 | Bookings could be made for past dates, which allowed fake reviews | The server refuses times that have passed, for new bookings and reschedules | BookingService |
| 12 | A booking could use another shop's service (and price) | The service must belong to the shop | BookingService |
| 13 | Pending, rejected and hidden shops could still be opened and booked, and their posts showed in the feed | Only the owner can open them; no bookings | Shop, BookingService, ShopService, PostService, ReviewService, StaffService, LoyaltyService |
| 14 | Unconfirmed accounts received a working sign-in token | No token until the email code is confirmed, and older ones stop working | AuthService, UserRepository |

## Input checks, privacy and account deletion

- Every form the app sends is checked on the server too (length limits, prices above 0, ratings 1 to 5,
  required fields). A failed check comes back as `{"error": "<friendly message>", "<field>": "..."}`,
  so the app shows the message. The checks are on the request classes in `backend/.../dto/`.
- Reviews and comments show the writer as first name plus surname initial ("Ama M."), not the full name.
- Privacy policy and terms: in the app (Settings, and the links on the opening screen) and as web pages at
  `/privacy` and `/terms` on the server. The words live in `mobile/src/legal/content.ts` and
  `backend/src/main/resources/legal/*.html`; change both together.
- Delete my account: in the app (Settings > Delete my account, password needed) and on the web at
  `/account/delete` (email and password). It cancels upcoming bookings, removes reviews, saved shops,
  likes, comments, notifications and devices, takes an owner's shop off StyleBook, and wipes the
  name, email and phone. Booking records stay for the shop without the person's details. Old logins
  stop working straight away. Demo accounts (`@demoshops.com`) can't be deleted.
- Photo credits for the demo photos: Settings > Photo credits (from `docs/PHOTO-CREDITS.md`).
- Support email: stylebookghana@gmail.com, shown in the privacy policy, the terms and Settings > Help & contact
  (`mobile/src/screens/common/HelpScreen.tsx`). The same address sends the app's emails (`EMAIL_FROM_ADDRESS` on Render).

## Environment variables

| Name | Where | Meaning |
|------|-------|---------|
| `JWT_SECRET` | Render AND your computer | Required. Long random value. |
| `DEMO_MODE` | demo servers only | `true` = demo shops + simulated upgrades. The Render demo uses the `demo` profile, which turns it on. Never use it for a real launch. |
| `DEMO_PASSWORD` | wherever `DEMO_MODE` is on | Password for all demo accounts. Keep it private on an online demo. |
| `WS_REQUIRE_AUTH` | optional | Defaults to `true`. |

`run-backend.bat` sets `DEMO_MODE=true` unless you set it yourself, and stops with a message if `JWT_SECRET` or the database settings are missing. `start-demo.bat` needs neither: it creates a local-only secret in `backend/.demo-jwt-secret` (not committed) and uses a built-in database.

**Old secret in Git history.** Before fix 1, a default JWT secret was written in `application.properties`, so it is still visible in old commits. Make sure the deployed `JWT_SECRET` is a different, newly generated value before the app goes public.

## Before a real launch

Demo owners (`*@demoshops.com`, password from `DEMO_PASSWORD`) already in a deployed database are NOT
removed by turning demo mode off. Delete those users (and their shops) before going public.
Use a new database and a new `JWT_SECRET` for a real launch rather than the demo ones.

## Not changed (needs a decision or money)

- SMS verification and a verified email sending domain
- Real Paystack/Hubtel payments (replaces the simulated checkout)
- Per-account login lockout (rate limiting is per IP; a spread-out attack on one account is only slowed by the 5-code limit)

## Rate limiting notes

- Limits per IP: login 20/min, sign-up 20 per 10 min, verify/resend/forgot/reset 15 per 10 min, everything else under /api 1000/min.
- Limits are generous on purpose: many phones in Ghana share one public IP through their carrier.
- Counters are in memory (reset on restart, not shared between several app copies).
- `RATE_LIMIT_ENABLED=false` switches it off (e.g. for load tests). Default is on.
- Behind Render the real address comes from the LAST X-Forwarded-For entry. After deploying, test once from your phone on mobile data to confirm users are not all sharing one counter.
