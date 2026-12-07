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

## Environment variables

| Name | Where | Meaning |
|------|-------|---------|
| `JWT_SECRET` | Railway AND your computer | Required. Long random value. |
| `DEMO_MODE` | your computer only | `true` = demo shops + simulated upgrades. Leave unset on Railway. |
| `WS_REQUIRE_AUTH` | optional | Defaults to `true`. |

`run-backend.bat` now sets `DEMO_MODE=true` for you and stops with a message if `JWT_SECRET` is missing.

## If your Railway database already has demo data

Demo owners (`*@demoshops.com`, password `demo123`) already in a deployed database are NOT
removed by turning demo mode off. Delete those users (and their shops) before going public.

## Not changed (needs a decision or money)

- SMS verification and a verified SendGrid sending domain
- Real Paystack/Hubtel payments (replaces the simulated checkout)
- Rate limiting by IP (a good next step)
