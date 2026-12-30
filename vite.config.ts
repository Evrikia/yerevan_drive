import { defineConfig } from 'vite'
import tailwind from '@tailwindcss/vite'
export default defineConfig({
  base: process.env.BASE_PATH || './',
  plugins: [tailwind()],
  optimizeDeps: { include: ['clipper-lib'] },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1300,
    rollupOptions: { output: { manualChunks: { maplibre: ['maplibre-gl'], three: ['three'] } } },
  },
})
