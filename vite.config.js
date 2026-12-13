import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base so the PWA works from any sub-path (CasaOS, Nginx, GitHub Pages, ...).
// In development `npm run dev:server` (Express on :8095) provides the API and the uploaded wallpapers.
const backend = 'http://localhost:8095'

export default defineConfig({
  base: './',
  plugins: [react()],
  server: { proxy: { '/api': backend, '/uploads': backend } },
  preview: { proxy: { '/api': backend, '/uploads': backend } },
})
