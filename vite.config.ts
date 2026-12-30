import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { contentSecurityPolicy } from './scripts/content-security-policy.ts'
import { featuresOf } from './src/data/public-site.ts'

const OUT_DIRS: Record<string, string> = {
  // The public site leaves out what is not free to use there yet, so it is not mixed up with others.
  public: 'dist-public',
  // Only a page that measures the site.
  performance: 'dist-performance',
}

const makePwa = (isDisabled: boolean) =>
  VitePWA({
    disable: isDisabled,
    // `src/pwa.ts` offers a new version, and waits for an answer.
    registerType: 'prompt',
    injectRegister: false,
    manifest: {
      id: '/',
      name: 'Gazer: live 3D sky map',
      short_name: 'Gazer',
      description:
        'See everything overhead: a live 3D map of satellites, planets, stars and constellations.',
      dir: 'ltr',
      lang: 'en-GB',
      start_url: '/',
      display: 'standalone',
      background_color: '#0b1026',
      theme_color: '#0b1026',
      categories: ['education', 'science', 'utilities'],
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
        { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        {
          src: '/icon-monochrome-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'monochrome',
        },
      ],
    },
    workbox: {
      // Everything the sky needs. Orbital data is kept by the site itself, in IndexedDB.
      globPatterns: ['**/*.{html,css,js,bin,png,svg,ico,woff2}', 'licences.txt'],
      // Only for the globe, for a closer look at a satellite or a plane, and for other sites that show a link.
      globIgnores: [
        '**/coastlines-*.bin',
        '**/shapes-*.bin',
        '**/flag-*.svg',
        '**/load-model-*.js',
        '**/load-aircraft-*.js',
        'social-card.png',
      ],
      maximumFileSizeToCacheInBytes: 4_000_000,
      navigateFallback: '/index.html',
      cleanupOutdatedCaches: true,
      // From the first visit on, so that whatever is opened then is kept too.
      clientsClaim: true,
      runtimeCaching: [
        {
          // Maps, textures, models, flags, facts, stories and the city list. Each is kept once someone has needed it. Their
          // names change with what is in them, so a copy is never out of date.
          urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/'),
          handler: 'CacheFirst',
          options: {
            cacheName: 'gazer-assets',
            expiration: { maxEntries: 500 },
            // A server may say that a copy depends on who asked. Every copy here is the same.
            matchOptions: { ignoreVary: true },
          },
        },
      ],
    },
  })

export default defineConfig(({ mode }) => ({
  base: '/',
  // The star catalogue.
  assetsInclude: ['**/*.bin'],
  // `pnpm dev:phone` uses HTTPS, with a certificate it makes itself and keeps in node_modules.
  plugins: [
    react(),
    tailwindcss(),
    mode === 'phone' && basicSsl(),
    contentSecurityPolicy(featuresOf(mode)),
    makePwa(mode === 'performance'),
  ],
  build: {
    outDir: OUT_DIRS[mode] ?? 'dist',
    // Data is fetched, which the security policy does not allow from inside the code.
    assetsInlineLimit: (path) => (path.endsWith('.json') ? false : undefined),
    ...(mode === 'performance' && { rolldownOptions: { input: 'spikes/performance.html' } }),
    // `pnpm bundle-size` checks the size that matters, so silence Vite's own 500 kB warning.
    chunkSizeWarningLimit: 5000,
    // Their licences ask for a copy of their notices. The credits link to it.
    license: { fileName: 'licences.txt' },
  },
  // satellite.js brings a worker that Vite's default format cannot hold.
  worker: { format: 'es' },
  server: { port: 5210, strictPort: true },
  preview: { port: 5211, strictPort: true },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'site',
          environment: 'jsdom',
          include: ['src/**/*.test.{ts,tsx}'],
          setupFiles: ['src/test-setup.ts'],
          // Vitest empties style sheets otherwise. A test reads a colour from this one.
          css: { include: /index\.css/ },
        },
      },
      {
        test: {
          name: 'node',
          environment: 'node',
          include: ['scripts/**/*.test.ts'],
        },
      },
    ],
  },
}))
