# Deploying the Ecolive Kenya website to GoDaddy (cPanel + MySQL)

The site is a single Node.js app. It serves the website and the CMS and keeps **everything in MySQL**: content, users, messages and uploaded images. Nothing is stored in files on the server, so backing up the database backs up the whole site.

**What you need:** a GoDaddy cPanel hosting plan that has **"Setup Node.js App"** in cPanel (under *Software*), plus MySQL. If your cPanel doesn't have *Setup Node.js App*, ask GoDaddy to enable Node.js, or use a GoDaddy VPS (see the end of this guide).

---

## 1. Build the upload package (on your computer)

```bash
npm run setup      # first time only
npm run package
```

This creates **`deploy/ecolive-app.zip`**.

If you're moving the **existing** site's content, users and photos, also export your local database:

```bash
npm run export-data --prefix server
```

This creates the folder **`server/export/`** containing:

- `01-structure-and-content.sql`: all tables, text content, users (with their passwords) and settings
- `02-images.sql`, `03-images.sql`, …: the images, split into files under 1 MB each
- `ecolive-data-all.sql` and `ecolive-data-all.sql.zip`: everything in a single file

Skip this for a brand-new site: the app fills an empty database with the starter content itself.

## 2. Create the MySQL database (cPanel → MySQL® Databases)

1. **Create New Database**, e.g. `ecolive`. cPanel adds your account prefix, so it becomes something like `abc123_ecolive`.
2. **Add New User** with a strong password, e.g. `abc123_wfsapp`.
3. **Add User To Database** and tick **ALL PRIVILEGES**.

Write down the full database name, user name and password.

## 3. (Existing site only) Import your data (cPanel → phpMyAdmin)

1. Select your new database on the left.
2. Click **Import** and upload **`ecolive-data-all.sql.zip`**, then press **Import** (or **Go**).
3. If that's refused (for example *"Could not start the import"* or *"file too large"*), import the small files one at a time instead: **`01-structure-and-content.sql` first**, then `02-images.sql`, `03-images.sql`, … in number order.
4. Still refused? Open `01-structure-and-content.sql` in a text editor, copy everything, and paste it into phpMyAdmin's **SQL** tab, then press **Go**. Do the same with each images file.

> ⚠️ This replaces any website data already in that database.

## 4. Upload the app (cPanel → File Manager)

1. Go to your home folder (e.g. `/home/abc123/`). Don't use `public_html`.
2. **Upload** `ecolive-app.zip`, then right-click it → **Extract**.
   You should now have `/home/abc123/ecolive-app/` containing `app.cjs`.

## 5. Create the Node.js app (cPanel → Setup Node.js App → Create Application)

| Setting | Value |
|---|---|
| Node.js version | **20** or **22** (18.17+ works) |
| Application mode | Production |
| Application root | `ecolive-app` |
| Application URL | your domain, e.g. `ecolive.org` |
| Application startup file | `app.cjs` |

Under **Environment variables**, add:

| Name | Value |
|---|---|
| `DB_HOST` | `localhost` |
| `DB_NAME` | `abc123_ecolive` (your full name from step 2) |
| `DB_USER` | `abc123_wfsapp` |
| `DB_PASSWORD` | the password from step 2 |
| `SESSION_SECRET` | a long random string (the one in `server/.env.production`). Changing it later signs everyone out. |
| `ADMIN_EMAIL` | *(new site only)* the first admin's email |
| `ADMIN_PASSWORD` | *(new site only)* a temporary password; you'll be asked to change it |

Click **Create**, then **Run NPM Install**, then **Restart**.

> **Instead of environment variables**, use the `.env` file. If `server/.env.production` exists when you run `npm run package` (replace `CPANELUSER` in it with your cPanel username first), it's included in the zip as `ecolive-app/.env`, and you can skip the variables above. Use the `DB_PASSWORD` from that file when you create the MySQL user in step 2. The zip then contains passwords, so keep it private.

## 6. Check it works

- Open `https://your-domain/api/health`. It should show `{"ok":true,"database":"ready"}`.
- Open `https://your-domain`. The website should load with its photos.
- Open `https://your-domain/admin` and sign in.
  - Imported site: use your existing logins.
  - New site: use `ADMIN_EMAIL` / `ADMIN_PASSWORD`, then set a new password when asked.

The first start creates the tables and runs any pending **migrations** automatically.

---

## Updating the site later

1. On your computer, run `npm run package`.
2. In File Manager, upload the new zip and extract it over `ecolive-app/`. This keeps your `.env`, if you made one. Your data is safe because it's all in MySQL.
3. In **Setup Node.js App**: click **Run NPM Install** (only needed if dependencies changed), then **Restart**.

New database migrations run by themselves on restart.
To run them by hand: open the app's virtual-environment command shown at the top of *Setup Node.js App* in cPanel's **Terminal**, then run `npm run migrate` (and `npm run migrate:status` to see applied and pending migrations).

## Backups

Everything, images included, is in the database:

- **phpMyAdmin → Export → Quick → SQL** downloads a full backup.
- Or use cPanel's **Backup** page (MySQL database backups).

To restore, import that file with phpMyAdmin.

## Troubleshooting

| Problem | What to check |
|---|---|
| "We're sorry, but something went wrong" / app won't start | *Setup Node.js App* → open the app → check the log file (often `stderr.log` in `ecolive-app/`). Make sure the startup file is `app.cjs` and that **Run NPM Install** finished. |
| `/api/health` shows `"database":"unavailable"` | `DB_NAME` / `DB_USER` must include the cPanel prefix. The user must be added to the database with ALL PRIVILEGES. Then **Restart**. The app retries every 30 seconds by itself. |
| phpMyAdmin import times out | Re-run the import; it's safe to repeat. Or ask GoDaddy to import the file for you. |
| Image upload fails | Images are limited to `MAX_UPLOAD_MB` (default 8). Files are stored in 256 KB pieces, so MySQL's `max_allowed_packet` limit doesn't matter. |
| Too many connections | Lower `DB_POOL_SIZE` (default 5). |

## Alternative: GoDaddy VPS

```bash
# on the server, with Node 20+ and MySQL installed
cd ecolive-app && npm install --omit=dev
cp .env.example .env   # fill in DB_* values
npm install -g pm2 && pm2 start app.cjs --name ecolive && pm2 save
```

Then point Nginx at `http://127.0.0.1:4000` (or your `PORT`).
