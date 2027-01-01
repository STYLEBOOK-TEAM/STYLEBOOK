# StyleBook security fixes

Everything below is already applied in this folder. Files that changed are listed so you can
review them with `git diff` before you commit.

| # | Problem | Fix | File(s) |
|---|---------|-----|---------|
| 1 | JWT secret had a default written in the code | No default: the app won't start unless `JWT_SECRET` is set | application.properties |
| 2 | 6-digit codes could be brute-forced; reset requests had no cooldown | 5 wrong tries cancels the code; reset has a 30s cooldown; constant-time compare | AuthService, User |
| 3 | Any logged-in user could read/mark anyone's notifications; WebSocket topics were open | Identity comes from the token; ownership checked; WebSocket needs a JWT and own-topic only | NotificationController, NotificationService, UserDeviceService, WebSocketConfig, WebSocketAuthInterceptor |
| 4 | Uploads accepted any file type | Only JPEG/PNG/GIF/WebP, detected by content | FileUploadService |
| 5 | Demo accounts (password `demo123`) seeded everywhere | Seeder only runs when `DEMO_MODE=true` | DemoDataSeeder, application.properties |
| 6 | Free upgrade to paid plans | Upgrades/choosing a paid plan only in demo mode | ShopService, AuthService |
| 7 | Write endpoints under /api/shops and /api/posts were open to unauthenticated requests | Only GET is public there | SecurityConfig |
| 8 | CORS wildcard + credentials; error text leaked | Credentials off; unexpected-error details removed | SecurityConfig, GlobalExceptionHandler |
| 9 | No limit on how fast one address could hit login/sign-up/code endpoints | Per-IP rate limiting, answers 429 with Retry-After | RateLimitFilter, application.properties |
| 10 | The hosted demo used a password printed in this repo, for the demo admin too | Password comes from `DEMO_PASSWORD`; without it the demo accounts are locked | DemoDataSeeder, properties, render.yaml |
| 11 | Bookings could be made for past dates, which allowed fake reviews | The server refuses times that have passed, for new bookings and reschedules | BookingService |
| 12 | A booking could use another shop's service (and price) | The service must belong to the shop | BookingService |
| 13 | Pending, rejected and hidden shops could still be opened and booked, and their posts showed in the feed | Only the owner can open them; no bookings | Shop, BookingService, ShopService, PostService, ReviewService, StaffService, LoyaltyService |
| 14 | Unconfirmed accounts received a working sign-in token | No token until the email code is confirmed | AuthService |

## Environment variables

| Name | Where | Meaning |
|------|-------|---------|
| `JWT_SECRET` | Railway AND your computer | Required. Long random value. |
| `DEMO_MODE` | your computer only | `true` = demo shops + simulated upgrades. Leave unset on Railway. |
| `DEMO_PASSWORD` | wherever `DEMO_MODE` is on | Password for all demo accounts. Keep it private on a hosted demo. |
| `WS_REQUIRE_AUTH` | optional | Defaults to `true`. |

`run-backend.bat` sets `DEMO_MODE=true` unless you set it yourself, and stops with a message if `JWT_SECRET` or the database settings are missing. `start-demo.bat` needs neither: it creates a local-only secret in `backend/.demo-jwt-secret` (not committed) and uses a built-in database.

**Old secret in Git history.** Before fix 1, a default JWT secret was written in `application.properties`, so it is still visible in old commits. Make sure the Railway `JWT_SECRET` is a different, newly generated value before the app goes public.

## If your Railway database already has demo data

Demo owners (`*@demoshops.com`, password `demo123`) already in a deployed database are NOT
removed by turning demo mode off. Delete those users (and their shops) before going public.

## Not changed (needs a decision or money)

- SMS verification and a verified SendGrid sending domain
- Real Paystack/Hubtel payments (replaces the simulated checkout)
- Per-account login lockout (rate limiting is per IP; a spread-out attack on one account is only slowed by the 5-code limit)

## Rate limiting notes

- Limits per IP: login 20/min, sign-up 20 per 10 min, verify/resend/forgot/reset 15 per 10 min, everything else under /api 1000/min.
- Limits are generous on purpose: many phones in Ghana share one public IP through their carrier.
- Counters are in memory (reset on restart, not shared between several app copies).
- `RATE_LIMIT_ENABLED=false` switches it off (e.g. for load tests). Default is on.
- Behind Railway the real address comes from the LAST X-Forwarded-For entry. After deploying, test once from your phone on mobile data to confirm users are not all sharing one counter.
