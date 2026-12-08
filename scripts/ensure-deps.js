// Make sure the server / frontend packages are installed, without failing on locked-down hosts.
//
//   node scripts/ensure-deps.js server            (before "npm start")
//   node scripts/ensure-deps.js frontend:dev      (before "npm run build"; :dev includes build tools)
//   node scripts/ensure-deps.js server frontend:dev
//
// If every package a folder needs is already in its node_modules, nothing runs, so a normal start
// never touches npm. Otherwise it runs npm install with a cache folder in the system temp directory,
// because some hosts (e.g. GoDaddy's app containers) have a read-only, root-owned npm cache
// ("npm error EACCES ... /npm-cache ... root-owned files").
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const targets = process.argv.slice(2)
if (!targets.length) { console.error('usage: node scripts/ensure-deps.js server|frontend[:dev] ...'); process.exit(2) }

let failed = false
for (const target of targets) {
  const [name, mode] = target.split(':')
  const dir = path.join(root, name)
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'))
  const wanted = Object.keys({ ...pkg.dependencies, ...(mode === 'dev' ? pkg.devDependencies : {}) })
  const missing = wanted.filter((dep) => !fs.existsSync(path.join(dir, 'node_modules', dep, 'package.json')))
  if (!missing.length) { console.log(`[deps] ${name}: all ${wanted.length} packages present`); continue }

  const cache = path.join(os.tmpdir(), 'ecolive-npm-cache')
  console.log(`[deps] ${name}: installing (${missing.length} missing, e.g. ${missing.slice(0, 3).join(', ')}) with cache ${cache}`)
  const args = ['install', '--no-audit', '--no-fund', mode === 'dev' ? '--include=dev' : '--omit=dev', '--cache', cache]
  const r = spawnSync('npm', args, { cwd: dir, stdio: 'inherit', shell: process.platform === 'win32' })
  if (r.status !== 0) { console.error(`[deps] ${name}: npm install failed (exit ${r.status})`); failed = true }
}
process.exit(failed ? 1 : 0)
