// Startup file for cPanel "Setup Node.js App" (Phusion Passenger), e.g. on GoDaddy.
// Passenger loads the startup file with require(), which can't load ES modules directly,
// so this small CommonJS file imports the real server.
import('./src/index.js').catch((err) => {
  console.error('[ecolive] failed to start:', err)
  process.exit(1)
})
