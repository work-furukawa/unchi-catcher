import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { target: ['safari18', 'chrome131', 'edge131', 'firefox133'] },
});
