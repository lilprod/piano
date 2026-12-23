import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'MusiQuest',
        short_name: 'MusiQuest',
        description: 'Apprends le piano et la guitare en jouant.',
        lang: 'fr',
        display: 'standalone',
        start_url: '/',
        background_color: '#2e0f1a',
        theme_color: '#2e0f1a',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Tout est précaché : l'application doit marcher sans réseau, contenu compris.
        globPatterns: ['**/*.{js,css,html,svg,png,webp,json,woff2}'],
      },
    }),
  ],
  test: {
    // Environnement node par défaut ; pour le DOM : // @vitest-environment jsdom en tête de fichier.
    include: ['src/**/*.test.{ts,tsx}'],
    passWithNoTests: true,
  },
});
