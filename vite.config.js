import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base so the PWA works from any sub-path (CasaOS, Nginx, GitHub Pages, ...).
export default defineConfig({
  base: './',
  plugins: [react()],
})
