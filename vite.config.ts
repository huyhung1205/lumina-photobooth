import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Base './' ensures all static assets resolve cleanly on GitHub Pages subpaths
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
});
