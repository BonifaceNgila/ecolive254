// `npm run dev`
//
// On your computer: runs the API server and the Vite dev server together (live reload).
//
// On a hosting / preview platform (it sets PORT in the environment and usually allows only that one
// port): builds the website once and runs a single server on PORT that serves both the site and
// the API, the same way `npm start` does in production. Vite's own port (5173) is never opened there,
// which avoids "listen EACCES: permission denied 0.0.0.0:5173".
//
// Locally PORT comes from server/.env (not the environment), so this file sees it as unset.
// Force a mode with WFS_DEV_MODE=full (both servers) or WFS_DEV_MODE=hosted.
import { spawn } from 'node:child_process'

const hosted = process.env.WFS_DEV_MODE ? process.env.WFS_DEV_MODE === 'hosted' : !!process.env.PORT

const run = (name, args, color) => {
  // One command string (not a separate args array) avoids Node's DEP0190 warning with shell: true
  const p = spawn(`npm ${args.join(' ')}`, { shell: true, stdio: ['inherit', 'pipe', 'pipe'] })
  const tag = `\x1b[${color}m[${name}]\x1b[0m `
  const out = (d) => process.stdout.write(d.toString().split('\n').filter(Boolean).map((l) => tag + l).join('\n') + '\n')
  p.stdout.on('data', out)
  p.stderr.on('data', out)
  return p
}

const procs = []
const stop = () => { procs.forEach((p) => p.kill()); process.exit() }
process.on('SIGINT', stop)
process.on('SIGTERM', stop)

if (hosted) {
  console.log(`[dev] PORT=${process.env.PORT} is set by the host: building the site, then serving site + API on that port.`)
  const build = run('build', ['run', 'build', '--prefix', 'frontend'], 33)
  procs.push(build)
  build.on('exit', (code) => {
    if (code !== 0) { console.error(`[dev] Website build failed (exit ${code}).`); process.exit(code || 1) }
    const api = run('api', ['start', '--prefix', 'server'], 35)
    procs.push(api)
    api.on('exit', (c) => process.exit(c ?? 0))
  })
} else {
  procs.push(run('api', ['run', 'dev', '--prefix', 'server'], 35))
  procs.push(run('web', ['run', 'dev', '--prefix', 'frontend'], 36))
}
