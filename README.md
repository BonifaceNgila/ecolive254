# EcoLive 254 – Website & CMS

Website for **EcoLive 254 (Kwale, Kenya)**, with a built-in content management system (CMS) so staff can update the site without touching code.

- **Frontend:** React + Vite + Tailwind CSS (`/frontend`)
- **Backend / CMS API:** Node.js + Express (`/server`)
- **Database:** MySQL / MariaDB. It stores **everything**: content, users, messages and uploaded images.
- **Admin dashboard:** `/admin` on the website
- **Hosting:** ready for GoDaddy cPanel. See **[DEPLOY-GODADDY.md](DEPLOY-GODADDY.md)**.

## Run it locally

Requirements: **Node.js 18.17+** (22.13+ only if you use the SQLite import script) and a local **MySQL or MariaDB** (XAMPP works).

1. Create an empty database, e.g. `ecolive` (utf8mb4).
2. Copy `server/.env.example` to `server/.env` and fill in the `DB_*` values.
3. Run:

```bash
npm run setup     # install dependencies (first time only)
npm run dev       # starts the API (port 4000) and the website (port 5173)
```

On first start the server creates the tables and starter content by itself (see *Database migrations* below).
Open http://localhost:5173 for the website and http://localhost:5173/admin for the CMS.

**First login on a new database:** `admin@ecolive254.org` / `ChangeMe123!`, or whatever `ADMIN_EMAIL` / `ADMIN_PASSWORD` are set to. You'll be asked to change the password.

## What the CMS manages

| Section | What it controls |
|---|---|
| Pages & Settings | Organisation name, logo, contacts, WhatsApp, socials, homepage banner, impact numbers, About page (story, mission, vision, values), Get Involved text, M-Pesa & bank donation details |
| Stories & News | Blog posts (News / Impact Story / Event) with rich-text editor and images |
| Programs | Program cards and detail pages (icon, summary, full description) |
| Gallery | Photos, grouped into albums |
| Team | "Meet our team" on the About page |
| Testimonials | Quotes on the homepage |
| Partners | Partner/supporter logos |
| Inbox | Messages from the Contact, Volunteer and Partner forms |
| Users | Add editors/admins |

**Starter content** comes from EcoLive 254's public Facebook page (facebook.com/EcoLive254), as of December 2026: the Intro text, contact details (0707 880356, ecolive.in@gmail.com, Kwale 80405), six posts from March–May 2026 (as Journal stories), 38 photos (as the Gallery, programme and page images, in `server/seed/images/`) and the ECO-LIVE logo. The text lives in [server/src/content.js](server/src/content.js). The About story, programme descriptions and values were written from those posts. **Have the team review them.**

**Still to fill in** (Pages & Settings): M-Pesa / bank details, office hours, and whether WhatsApp uses the same number. No team members or testimonials are seeded, so those sections stay hidden until they're added. Many photos show school learners: confirm the organisation has consent to publish them on the website, as it did on Facebook.

## Database migrations

- Migrations live in [server/src/migrations/](server/src/migrations/) as `NNN_name.js` files that export `up(conn)`.
- They run **automatically when the server starts**, in order, once each. A MySQL lock stops two processes from migrating at the same time.
- Applied migrations are recorded in the `schema_migrations` table.

```bash
npm run migrate                       # apply pending migrations by hand
npm run migrate:status --prefix server
```

To change the schema later, add a new file, e.g. `003_add_events.js`. Don't edit migrations that have already run on the live site.

## How images are stored

Uploads are checked by their file contents (JPG, PNG, WEBP or GIF only) and saved in MySQL: a `files` row plus the bytes in 256 KB `file_chunks`. Splitting them up means uploads work even where MySQL's `max_allowed_packet` is small, as on shared hosting. Images are served from `/api/uploads/...` with browser caching (ETag, 30 days).

To bring in photos from Instagram or Facebook, unzip the account's "Download your information" export into [instagram-photos/](instagram-photos/) and run `npm run import-photos --prefix server -- ../instagram-photos`. Every picture becomes a stored file and a draft Gallery item, captioned from the export, and duplicates are skipped. See [instagram-photos/README.md](instagram-photos/README.md).

## Moving the old SQLite data to MySQL

The site used SQLite before. To carry its content, users and uploaded photos over:

```bash
npm run import-sqlite -- --out ecolive-data.sql   # a file to import with phpMyAdmin (for GoDaddy)
npm run import-sqlite -- --replace                 # or straight into the database in server/.env
```

The `.sql` file contains password hashes and messages. Keep it private (it's git-ignored).

## Accessibility

- An accessibility menu on every page (the round button at bottom-left, or **Alt + A**) offers: text size, high contrast, grayscale, readable font, text spacing, highlight links, big cursor, stop animations, reading guide, and **read page aloud**. Each visitor's choices are remembered on their device.
- Built in: skip-to-content link, visible keyboard focus, ARIA labels, and respect for the "reduce motion" system setting.

## Deploy (production)

```bash
npm run package     # builds the site and creates deploy/ecolive-app.zip
```

Then follow **[DEPLOY-GODADDY.md](DEPLOY-GODADDY.md)**: create the MySQL database, upload and extract the zip, create the Node.js app (startup file `app.cjs`), and set the `DB_*` environment variables.
It also covers a VPS setup with pm2.

### Backups

Everything is in MySQL, so one database backup covers the whole site, images included. Use phpMyAdmin → Export, or cPanel → Backup.
