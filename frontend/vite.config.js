import fs from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The API port comes from server/.env (PORT=...), so the proxy always matches the server.
function apiPort() {
  if (process.env.API_PORT) return process.env.API_PORT
  try {
    const m = fs.readFileSync(new URL('../server/.env', import.meta.url), 'utf8').match(/^\s*PORT\s*=\s*(\d+)/m)
    if (m) return m[1]
  } catch { /* no server/.env: fall back to the server's default */ }
  return '4000'
}

export default defineConfig({
  plugins: [react()],
  server: {
    // Listen on the local network too, so phones/other computers can open the dev site
    host: true,
    proxy: { '/api': `http://localhost:${apiPort()}` },
  },
})
