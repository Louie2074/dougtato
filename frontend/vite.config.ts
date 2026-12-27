import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { proxy: { '/api/coop/friends': 'http://localhost:8080' } },
});
