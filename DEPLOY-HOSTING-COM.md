# Deploying the Ecolive Kenya website to hosting.com from GitHub (cPanel + MySQL)

The site is one Node.js app. It serves both the website and the CMS, and it keeps **everything in MySQL**: content, users, messages and uploaded images. Backing up the database backs up the whole site.

**What you need:** a hosting.com plan with **cPanel**, where cPanel → *Software* shows **"Setup Node.js App"**. Their shared, reseller and managed VPS plans with cPanel include it. If you can't find it, ask hosting.com support to enable Node.js on your account.

---

## 1. The production branch on GitHub (automatic)

Every push to `main` on https://github.com/BonifaceNgila/ecolive254 runs the **Build production branch** action (`.github/workflows/production.yml`). It builds the website and publishes the ready-to-run app to the **`production`** branch: `app.cjs`, the server code and the built site in `public/`. hosting.com runs that branch as it is, so nothing needs building on the server.

Before you start, check that the action has run at least once. On GitHub, open **Actions**: the latest **Build production branch** run should be green, and the branch list should show `production`. To run it by hand, open **Actions → Build production branch → Run workflow**.

**If GitHub Actions isn't available** (for example the run says *"account is locked due to a billing issue"*), build and push the branch from your computer instead:

```bash
npm run publish-production
```

## 2. Create the MySQL database (cPanel → Databases → MySQL® Databases)

1. **Create New Database**, e.g. `ecolive`. cPanel adds your account prefix, so the name becomes something like `abc123_ecolive`.
2. **Add New User**, e.g. `ecoapp`, which becomes `abc123_ecoapp`. Use the **Password Generator** and save the password somewhere safe.
3. **Add User To Database**, then tick **ALL PRIVILEGES** and click **Make Changes**.

Write down the full database name, the full user name and the password.

## 3. Bring over the existing content (cPanel → phpMyAdmin)

Skip this step for a brand-new, empty site. In that case the app fills the database with starter content when it first starts.

1. Get a SQL backup of the current site's database. For example, export it from the current host, or use `npm run export-data --prefix server` to export the local copy into `server/export/`.
2. In phpMyAdmin, click your new database on the left, then **Import**, choose the `.sql` (or `.sql.zip`) file and press **Import**.
3. If it's refused because the file is too large or the statement is too large, import the split files from `server/export/` one at a time. Start with `01-structure-and-content.sql`, then `02-images.sql`, `03-images.sql`, and so on, in number order.

> ⚠️ Importing replaces anything already in that database. The SQL files contain password hashes, so never email them or upload them anywhere public.

## 4. Clone the app from GitHub (cPanel → Files → Git™ Version Control)

1. Click **Create**, and leave **Clone a Repository** switched on.
2. **Clone URL**: `https://github.com/BonifaceNgila/ecolive254.git`
3. **Repository Path**: `ecolive-app`, which becomes `/home/abc123/ecolive-app`. Use your home folder, **not** `public_html`.
4. **Repository Name**: `ecolive-app`, then click **Create**.
5. Click **Manage** on the new repository, then open **Pull or Deploy**. Under **Checked-Out Branch**, choose **`production`** and click **Update**.
   The folder `ecolive-app` should now contain `app.cjs`, `package.json`, `src/` and `public/`.

> The repository is public, so no keys are needed. If you make it private later, create an SSH key under cPanel → *Security* → **SSH Access**, add the public key on GitHub as a read-only **Deploy key** (repo → Settings → Deploy keys), and change the clone URL to `git@github.com:BonifaceNgila/ecolive254.git`.

## 5. Create the Node.js app (cPanel → Software → Setup Node.js App → Create Application)

| Setting | Value |
|---|---|
| Node.js version | **22** or **20** (anything from 18.17 up works) |
| Application mode | Production |
| Application root | `ecolive-app` |
| Application URL | your domain, e.g. `ecolivekenya.org` (leave the path box empty) |
| Application startup file | `app.cjs` |

Under **Environment variables**, click **Add Variable** for each of these:

| Name | Value |
|---|---|
| `DB_HOST` | `localhost` |
| `DB_NAME` | the full database name from step 2, e.g. `abc123_ecolive` |
| `DB_USER` | the full user name from step 2, e.g. `abc123_ecoapp` |
| `DB_PASSWORD` | the password from step 2 |
| `SESSION_SECRET` | a long random string; see below |
| `ADMIN_EMAIL` | *(only for a new, empty site)* the first admin's email |
| `ADMIN_PASSWORD` | *(only for a new, empty site)* a temporary password; you'll be asked to change it |

To make a `SESSION_SECRET`, run this on your computer and paste in the output:
`node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`
If you change it later, everyone is signed out.

Then click **Create**. Next click **Run NPM Install** and wait until it finishes. Finally, click **Restart**.

## 6. Turn on HTTPS

cPanel → *Security* → **SSL/TLS Status**. Tick your domain and click **Run AutoSSL**. The certificate is free and renews by itself.

If the domain was registered somewhere else, first point it at hosting.com. You can change its nameservers to the ones hosting.com gave you, or point its A record at your server's IP address (shown in cPanel's right-hand column). DNS can take a few hours to update.

## 7. Check it works

- `https://your-domain/api/health` should show `{"ok":true,"database":"ready"}`.
- `https://your-domain` should load the website with its photos.
- `https://your-domain/admin` should let you sign in: with your existing logins if you imported data, or with `ADMIN_EMAIL` and `ADMIN_PASSWORD` on a new site.

The first start creates any missing tables and runs pending **migrations** automatically, including the Ecolive Kenya rename.

---

## Updating the site later

1. Push your changes to `main` on GitHub and wait for the **Build production branch** action to go green, which takes about 2 minutes. Without Actions, run `npm run publish-production` instead.
2. cPanel → **Git™ Version Control** → **Manage** → **Pull or Deploy** → **Update from Remote**.
3. cPanel → **Setup Node.js App** → click **Run NPM Install** (only needed if dependencies changed), then **Restart**.

New database migrations run by themselves on restart. Your data is safe, because it's all in MySQL.

**Without GitHub:** run `npm run package` on your computer, upload `deploy/ecolive-app.zip` in File Manager, extract it over `ecolive-app/`, then **Restart**. Don't mix the two methods in the same folder.

## Backups

- **phpMyAdmin → Export → Quick → SQL** downloads a full backup, images included.
- Or use cPanel → *Files* → **Backup** → *Download a MySQL Database Backup*.

## Troubleshooting

| Problem | What to check |
|---|---|
| cPanel's Git page says it can't update | Something changed files inside `ecolive-app` (for example a zip extracted over it). Delete the repository in Git™ Version Control (tick *remove files* only if nothing else is in that folder), clone it again (step 4) and **Restart**. |
| "We're sorry, but something went wrong" / the app won't start | Look at `ecolive-app/stderr.log` in File Manager. Check that the startup file is `app.cjs`, that **Run NPM Install** finished without errors, and then **Restart**. |
| `/api/health` says `"database":"unavailable"` | `DB_NAME` and `DB_USER` must include the cPanel prefix, and the user must be added to the database with ALL PRIVILEGES. Then **Restart**. The app also retries by itself every 30 seconds. |
| The domain shows the hosting.com default page | An `index.html` in `public_html` can get in the way. Rename it, then **Restart** the app. |
| phpMyAdmin import times out or is refused | Use the split files from `server/export/` (step 3), or open a ticket asking hosting.com support to import the file for you. |
| "Too many connections" | Add the variable `DB_POOL_SIZE` with the value `3`, then **Restart**. |
