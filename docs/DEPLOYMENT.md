# Deployment

How the StyleBook demo runs online, how to keep accounts across restarts, and how to ship an
update.

| Part | Where | Cost |
|---|---|---|
| Backend (Spring Boot, Docker) | Render, service `stylebook-demo`, deployed from the `main` branch | Free |
| Database | Neon PostgreSQL | Free |
| Email | Brevo | Free |
| Android app | EAS Build (Expo), installable APK | Free |
| Keep-awake ping | cron-job.org calls the server on a schedule | Free |

## 1. Updating the app (every time)

Double-click **`tools\update-and-build.bat`**. It:

1. tidies the folder,
2. installs the app's libraries,
3. saves any changes you made on this computer to a new branch on GitHub, and prints a link to
   add them to `main`,
4. builds a new APK and prints its download link.

`main` only takes changes through a pull request, so open that link, wait for the tests to pass
and choose **Merge**. Render then redeploys the backend by itself (5-10 minutes).

Open the APK's download link on your phone and install it over the old one. Everything the script
prints is also saved in `tools\last-update.log`.

To get the newest code onto a computer: `git pull --ff-only origin main`.

If you only need a new APK pointing at a different server address, use `tools\build-apk.bat`.

### Building the APK without a laptop

On GitHub, open **Actions > Build the Android app > Run workflow**. After 10-20 minutes the run's
page shows a **Download the APK** link. It works from a phone.

One-time setup: create a token at **expo.dev > Account settings > Access tokens**, then add it in
this repository under **Settings > Secrets and variables > Actions** as `EXPO_TOKEN`. Never put
the token in the code.

## 2. Keeping accounts when the server restarts (one time)

Render's free plan has no permanent disk. Without a separate database, the server keeps its data
in a file that is lost whenever it restarts or redeploys, which deletes every account that was
created and signs everyone out. A free Neon database fixes that: accounts, bookings, reviews and
uploaded photos stay.

1. Go to **neon.tech** and sign up (signing in with GitHub is fine). No card is needed.
2. Create a project called `stylebook`. For the region, pick the one closest to your Render
   service's region (Render shows the region on the service page, for example Oregon or Frankfurt).
3. On the project dashboard, click **Connect** and copy the connection string. It looks like
   `postgresql://USER:PASSWORD@HOST/neondb?sslmode=require`.
4. In Render, open the `stylebook-demo` service, then **Environment**.
5. Click **Add Environment Variable** (don't edit or replace the existing ones):
   - Key: `DATABASE_URL`
   - Value: the connection string from step 3
6. Save the change. If Render asks how, choose to save and deploy.

In the Render logs you should see `[Database] Using DATABASE_URL (...neon.tech)` and, the first
time, `[DemoData] Seeding demo shops...`. The first start on a new database is a fresh start:
only the demo accounts exist, and everyone creates their own accounts again once.

To go back to the built-in database, delete the `DATABASE_URL` variable.

Keep the connection string private: it contains the database password. Never paste it into a
chat, a file in the project or GitHub.

## 3. Render settings (already set)

| Variable | Value |
|---|---|
| `SPRING_PROFILES_ACTIVE` | `demo` |
| `JWT_SECRET` | A long random value. Keep it the same, or everyone is signed out. |
| `DATABASE_URL` | Neon connection string (section 2) |
| `EMAIL_PROVIDER` | `brevo` |
| `BREVO_API_KEY` | Your Brevo API key |
| `EMAIL_FROM_ADDRESS` | The sender address verified in Brevo |
| `JWT_EXPIRATION_MS` | Optional. How long a sign-in lasts; default 30 days (`2592000000`). |

`render.yaml` in the project root describes the service. Render builds `backend/Dockerfile`,
which copies the demo shop photos from `backend/uploads/` into the image.

## 4. Email

Every email (sign-up code, password reset, receipts) goes through `EmailService.send`.
`EMAIL_PROVIDER` picks the provider:

| Value | What happens |
|---|---|
| `console` (default) | Nothing is sent. In demo mode the full email, including the code, is printed in the logs. |
| `brevo` | Sent through Brevo. Needs `BREVO_API_KEY` and `EMAIL_FROM_ADDRESS`. |
| `sendgrid` | Sent through SendGrid. Needs `SENDGRID_API_KEY` and `EMAIL_FROM_ADDRESS`. |

Brevo's free plan adds its footer to emails and has a daily sending limit.

## 5. Keeping the server awake

A free Render service sleeps after 15 minutes without requests and takes up to a minute to wake.
A cron-job.org job calls the server on a schedule to keep it awake (any address under
`https://stylebook-demo.onrender.com/api/shops` works). The app also shows a waiting message
while the server wakes.

## 6. Uploaded photos

Photos people upload (shop covers, gallery, posts, review photos) are written to the server's
`uploads` folder and also saved in the database. When the server restarts with an empty folder,
it writes the photos back from the database at startup (`UploadRestorer`), so they keep working.
This needs the database from section 2.

## 7. Demo data

In demo mode the backend creates the demo shops and accounts (password: the `DEMO_PASSWORD` setting; without it they are locked). It rebuilds
them when the seed version in `DemoDataSeeder` changes, and every 14 days so the booking history
and charts stay recent. Only `@demoshops.com` accounts and their shops are rebuilt. Accounts
people sign up with are never removed, but their bookings, favourites and reviews at the demo
shops are cleared at each rebuild.
