import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [svelte()],
  build: { rollupOptions: { input: { main: 'index.html', projector: 'projector.html', stage: 'stage.html' } } },
  server: { port: 5180, strictPort: true },
});
