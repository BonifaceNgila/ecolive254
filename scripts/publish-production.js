// Builds the app and pushes it to the "production" branch on GitHub, which hosting.com clones.
//
//   npm run publish-production
//
// Does on your computer what .github/workflows/production.yml does on GitHub, for when
// GitHub Actions isn't available. Keeps the branch's history, so cPanel's "Update from Remote"
// (a plain git pull) keeps working. Your working copy and current branch are not touched.
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sh = (cmd, cwd = root) => execSync(cmd, { cwd, stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim()
const BRANCH = 'production'

const remote = sh('git remote get-url origin')
const sha = sh('git rev-parse --short HEAD')
if (sh('git status --porcelain --untracked-files=no')) console.warn('⚠  You have uncommitted changes: they will be included in this build.')

execSync('node scripts/package.js', { cwd: root, stdio: 'inherit' })
const app = path.join(root, 'deploy', 'ecolive-app')
if (fs.existsSync(path.join(root, 'deploy', 'ecolive-app', '.env'))) {
  console.error('Refusing to publish: deploy/ecolive-app/.env (from server/.env.production) holds passwords. Move server/.env.production away and try again.')
  process.exit(1)
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ecolive-publish-'))
try {
  try {
    execSync(`git clone -q --depth 1 --branch ${BRANCH} "${remote}" .`, { cwd: work, stdio: 'pipe' })
    console.log(`Updating the existing ${BRANCH} branch`)
  } catch {
    sh(`git init -q -b ${BRANCH}`, work); sh(`git remote add origin "${remote}"`, work)
    console.log(`Creating the ${BRANCH} branch`)
  }
  for (const item of fs.readdirSync(work)) if (item !== '.git') fs.rmSync(path.join(work, item), { recursive: true, force: true })
  fs.cpSync(app, work, { recursive: true })
  fs.writeFileSync(path.join(work, '.gitignore'), 'node_modules\n.env\ntmp/\n*.log\n')
  sh('git add -A', work)
  if (!sh('git status --porcelain', work)) { console.log('No changes to publish.'); process.exit(0) }
  sh(`git -c core.autocrlf=false commit -q -m "Build of main@${sha}"`, work)
  execSync(`git push -q origin ${BRANCH}`, { cwd: work, stdio: 'inherit' })
  console.log(`\nPublished main@${sha} to the ${BRANCH} branch.\nOn hosting.com: Git Version Control → Manage → Pull or Deploy → Update from Remote, then Setup Node.js App → Restart.`)
} finally {
  fs.rmSync(work, { recursive: true, force: true })
}
