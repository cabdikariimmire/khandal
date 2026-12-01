import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import os from 'node:os'

const lanAddress = Object.values(os.networkInterfaces())
  .flat()
  .find((entry) => entry && entry.family === 'IPv4' && !entry.internal && !entry.address.startsWith('169.254.'))
  ?.address;

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react()],
  // During local development, QR codes must point to the computer's LAN IP.
  // `localhost` on a phone points back to the phone itself.
  define: command === 'serve'
    ? { 'import.meta.env.VITE_PUBLIC_APP_URL': JSON.stringify(`http://${lanAddress || 'localhost'}:3000`) }
    : {},
  server: {
    host: '0.0.0.0',
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
}))
