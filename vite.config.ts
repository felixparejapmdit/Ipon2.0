import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Relative asset paths: the build works from any sub-path, e.g. GitHub Pages /Ipon2.0/.
  base: './',
  plugins: [react(), tailwindcss()],
  build: { target: 'es2022', sourcemap: true },
  // Project-specific ports instead of Vite's shared defaults (5173/4173), so IPON never collides with other local apps.
  server: { port: 5317, strictPort: true },
  preview: { port: 4317, strictPort: true },
})
