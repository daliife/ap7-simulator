import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages serves the project from https://<user>.github.io/ap7-simulator/
  base: '/ap7-simulator/',
  build: {
    // Three.js alone is larger than Vite's default 500 kB warning threshold.
    chunkSizeWarningLimit: 800,
  },
});
