// Builds the website and creates a cPanel-ready upload (hosting.com, GoDaddy): deploy/ecolive-app.zip
//
//   npm run package
//
// The zip contains one folder, ecolive-app/, laid out the way cPanel "Setup Node.js App" expects:
//   app.cjs            startup file
//   package.json       dependencies (install them with cPanel's "Run NPM Install")
//   src/  seed/        server code, migrations and starter photos
//   public/            the built React website
//   .env.example       settings to copy into cPanel's environment variables
// node_modules, the local database and your local .env are NOT included.
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const server = path.join(root, 'server')
const outDir = path.join(root, 'deploy')
const app = path.join(outDir, 'ecolive-app')
const zip = path.join(outDir, 'ecolive-app.zip')

console.log('1/3  Building the website…')
execSync('npm run build --prefix frontend', { cwd: root, stdio: 'inherit' })

console.log('2/3  Assembling deploy/ecolive-app …')
fs.rmSync(outDir, { recursive: true, force: true })
fs.mkdirSync(app, { recursive: true })
for (const item of ['app.cjs', 'package.json', 'package-lock.json', '.env.example', 'src', 'seed']) {
  fs.cpSync(path.join(server, item), path.join(app, item), { recursive: true })
}
fs.cpSync(path.join(root, 'frontend', 'dist'), path.join(app, 'public'), { recursive: true })
for (const doc of ['DEPLOY-HOSTING-COM.md', 'DEPLOY-GODADDY.md']) fs.cpSync(path.join(root, doc), path.join(app, doc))

// Production settings: server/.env.production becomes ecolive-app/.env
const prodEnv = path.join(server, '.env.production')
if (fs.existsSync(prodEnv)) {
  const text = fs.readFileSync(prodEnv, 'utf8')
  if (/CPANELUSER/.test(text)) console.warn('     ⚠  server/.env.production still contains CPANELUSER: replace it with your cPanel username first.')
  fs.copyFileSync(prodEnv, path.join(app, '.env'))
  console.log('     included server/.env.production as .env (contains passwords: keep the zip private)')
} else {
  console.log('     no server/.env.production: set the DB_* variables in cPanel instead')
}

console.log('3/3  Creating deploy/ecolive-app.zip …')
const attempts = process.platform === 'win32'
  ? [
      // Windows' own bsdtar (not Git Bash's GNU tar, which can't write zips)
      `"${path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe')}" -a -c -f "${zip}" -C "${outDir}" ecolive-app`,
      `powershell -NoProfile -Command "Compress-Archive -Path '${app}' -DestinationPath '${zip}' -Force"`,
    ]
  : [`tar -a -c -f "${zip}" -C "${outDir}" ecolive-app`, `cd "${outDir}" && zip -qr ecolive-app.zip ecolive-app`]
for (const cmd of attempts) {
  try { execSync(cmd, { stdio: 'inherit', shell: true }); if (fs.existsSync(zip)) break } catch { /* try next */ }
}
if (!fs.existsSync(zip)) console.warn('Could not create a zip automatically. Zip the folder deploy/ecolive-app yourself.')
if (fs.existsSync(zip)) console.log(`\nDone: ${path.relative(root, zip)} (${(fs.statSync(zip).size / 1048576).toFixed(1)} MB)\nNext: follow DEPLOY-HOSTING-COM.md (or DEPLOY-GODADDY.md)\n`)
