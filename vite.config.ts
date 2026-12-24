import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so the build also works from a sub-folder.
  base: './',
  server: { port: 5180 },
  // Three.js alone is over Vite's default 500 kB warning limit.
  build: { chunkSizeWarningLimit: 2000 },
});
