import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Served from a GitHub Pages subpath in production (https://<user>.github.io/40k-duel-calculator/),
// but from root during local dev. Keep the two in sync with the repo name.
const PROD_BASE = '/40k-duel-calculator/'

export default defineConfig(({ command }) => ({
  base: command === 'build' ? PROD_BASE : '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      // start_url/scope are relative so they resolve against the (base-prefixed) manifest URL,
      // keeping the PWA installable + offline under the Pages subpath without hardcoding it here.
      manifest: {
        name: '40k Duel Calculator',
        short_name: '40k Duel',
        description:
          'Calcolatore Monte Carlo del danno per duelli unità-vs-unità in Warhammer 40.000 11ª ed.',
        lang: 'it',
        start_url: '.',
        scope: '.',
        theme_color: '#050706',
        background_color: '#050706',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
    }),
  ],
}))
