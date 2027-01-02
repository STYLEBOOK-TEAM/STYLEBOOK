<p align="center">
  <img src="mobile/assets/icon.png" width="110" alt="StyleBook logo"/>
</p>

<h1 align="center">StyleBook</h1>
<p align="center"><b>Booking app for barbershops, salons, nail bars and spas in Ghana</b><br/>
Customers find a shop and book an exact time. Owners run their bookings, team and payments from one dashboard.</p>

---

## Why StyleBook

Getting a haircut or your hair done in Ghana usually means walking in and waiting. Customers lose
time, and shop owners can't plan their day. StyleBook lets customers book a real, free time slot,
and gives owners one place to manage bookings, stylists, payments and their shop page.

## What it does

**Customers**
- Find shops by name, category (salon, barbershop, nails, spa) and city, or sort by distance with **Near me**.
- See shops on a **map**.
- Shop pages with opening hours, services and prices, photos, reviews with owner replies, and sharing to WhatsApp.
- **Book in three steps**, with an optional choice of **stylist**. Times come from the shop's real opening hours, and a time that is already taken is never offered.
- Manage bookings: upcoming, past, cancel, reschedule, reminders.
- **Loyalty stamps**: every Nth visit at a shop is discounted, and past bookings can be repeated with one tap.
- Reviews with a photo, a feed of shop posts, favourites, notifications, light and dark mode, and **English or Twi**.

**Shop owners**
- Dashboard with this month's revenue, pending bookings and recent reviews.
- Bookings inbox: confirm, cancel, mark as paid (cash, mobile money or card).
- **Business insights**: revenue, busiest days and times, top services and stylists.
- **Team**: add stylists, so customers can choose who serves them.
- Shop page editor: logo, cover photo, gallery, services, opening hours, map location. The logo is the
  round picture customers see next to the shop's name in the feed, lists, map and bookings.
- Posts, review replies, promotions and a loyalty offer.
- Plans: Free, Pro and Enterprise (the payment step is simulated in demo mode).

**Admin**
- New shops wait for approval before customers can see them. The admin approves, rejects or hides shops.

## Try it

The demo server is at `https://stylebook-demo.onrender.com`. The Android app (APK) talks to it.
The free server sleeps when nobody uses it, so the first request after a break takes up to a
minute; the app shows a waiting message while it wakes up.

When started on your own computer, all demo accounts use the password **`demo123`**.
The online demo uses a private one (`DEMO_PASSWORD` in Render):

| Account | Who |
|---|---|
| `ama@demoshops.com` | Customer |
| `kofi@demoshops.com` | Owner, Kofi's Barbering Salon (Free plan, loyalty offer) |
| `adjoa@demoshops.com` | Owner, Adjoa's Braids & Natural Hair (Pro plan) |
| `dede@demoshops.com` | Owner, Glow by Dede Makeup Studio (Enterprise plan) |
| `admin@demoshops.com` | App admin (approves new shops) |
| `amina@demoshops.com` | Owner whose new shop is waiting for approval |

**Demo shops:** Kofi's Barbering Salon (Madina, Accra), Fresh Lines Barber Studio (Ayeduase,
Kumasi), Volta Cutz (Ho), Northern Kings Barbershop (Tamale), Auntie Akos Hair & Beauty (Adum,
Kumasi), Adjoa's Braids & Natural Hair (Dansoman, Accra), Maame Esi Hair Corner (Cape Coast),
Glow by Dede Makeup Studio (Spintex, Accra), Harbour City Nails (Tema), Shea Glow Spa
(Takoradi), and Savelugu Nail & Foot Care (Tamale), which is waiting for approval.

The shop photos are real photos from Wikimedia Commons, used under their Creative Commons
licences. Credits are in [`docs/PHOTO-CREDITS.md`](docs/PHOTO-CREDITS.md).

Accounts you create yourself are kept when the server restarts, as long as the server has its
permanent database set up (see [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)). The demo shops
refresh themselves every two weeks so their booking history stays recent.

## Tech stack

| Part | Technology |
|---|---|
| Mobile app | React Native (Expo SDK 54), TypeScript, React Navigation, Axios |
| Backend | Spring Boot 3.2, Java 17, Spring Security (JWT), Spring Data JPA |
| Database | PostgreSQL (Neon, free plan) in the cloud; built-in H2 for the local demo |
| Hosting | Render (free plan, Docker) |
| Email | Brevo (sign-up codes, password resets, receipts) |
| Push | Expo Push API |
| App build | EAS Build, installable Android APK |

How the parts fit together is explained in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Project folder

```
stylebook/
├── backend/          Spring Boot API (controllers, services, repositories, entities)
│   └── uploads/      Demo shop photos, built into the server image
├── mobile/           Expo app (screens, navigation, contexts, API client)
├── docs/             Architecture, deployment, security, photo credits, defense slides and Q&A
├── tools/            update-and-build.bat (save to GitHub + new APK), build-apk.bat
├── render.yaml       Render setup for the demo server
├── start-demo.bat    One-click local demo on a laptop (no database needed)
└── README.md
```

## Updating the app

After changes, double-click **`tools\update-and-build.bat`**. It saves everything to GitHub
(Render then redeploys the server by itself) and builds a new APK, then prints the download
link. Details and the one-time database setup are in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Running it on a laptop

**Needs:** JDK 17, Maven, Node.js, and the Expo Go app on your phone. No database to install.

1. Double-click **`start-demo.bat`**.
2. Wait until it says **READY** (the first run downloads libraries and takes a few minutes).
3. With your phone on the same WiFi, open Expo Go and scan the QR code in the *StyleBook app* window.
4. Sign in with a demo account from the table above.

Options: `start-demo.bat -Reset` (fresh local data), `start-demo.bat -Hotspot` (phone on the
laptop's hotspot), `start-demo.bat -Ip 192.168.1.20`. To stop, close the two StyleBook windows.

To run the backend against your own PostgreSQL instead, set `JWT_SECRET` and the
`SPRING_DATASOURCE_*` variables and run `backend\run-backend.bat`.

## Security

Passwords are hashed with BCrypt, sign-in uses signed tokens that last 30 days, codes expire and
lock after 5 wrong tries, the API is rate-limited, uploads must be real images, and every change
is checked against the signed-in user on the server. Every form is checked on the server as well,
there is a privacy policy and terms (in the app and at `/privacy` and `/terms`), and people can
delete their account in Settings or at `/account/delete`. Details: [`docs/SECURITY.md`](docs/SECURITY.md).

## Next steps

Real mobile money payments (Paystack or Hubtel) instead of the simulated checkout, SMS codes
(Hubtel, mNotify or Arkesel), a verified email domain, and more automated tests.

## Credits

Started as a KNUST group project. Now led and maintained by **Adesina Elijah**. Thanks to the
original team.
