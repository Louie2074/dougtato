import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { proxy: { '/api/coop/': 'http://localhost:8080' } },
});
