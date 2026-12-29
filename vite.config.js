import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { createCatalogSearch } from './server/catalog-search.js'
import { storyPages } from './server/story-pages.js'
import { tracingArt } from './server/tracing-art.js'
import { pageProtection } from './server/page-protection.js'

export default defineConfig(({ mode }) => {
  const isMobile = process.env.VITE_MOBILE_APP === '1'
  const env = loadEnv(mode, process.cwd(), 'CLOUDFLARE_')
  const catalogSearch = createCatalogSearch({
    accountId: env.CLOUDFLARE_ACCOUNT_ID,
    token: env.CLOUDFLARE_API_TOKEN,
  })
  const input = {
    birthday: fileURLToPath(new URL('./birthday/index.html', import.meta.url)),
    coloring: fileURLToPath(new URL('./coloring/index.html', import.meta.url)),
    english: fileURLToPath(new URL('./english/index.html', import.meta.url)),
    gift: fileURLToPath(new URL('./gift/index.html', import.meta.url)),
    worksheets: fileURLToPath(new URL('./worksheets/index.html', import.meta.url)),
  }
  if (!isMobile) {
    input.main = fileURLToPath(new URL('./index.html', import.meta.url))
    // Live Translate sends speech to an outside AI service, so it is not part of the children's apps.
    input.translate = fileURLToPath(new URL('./translate/index.html', import.meta.url))
    // The apps carry no links to the website, so the shareable card lives on the web only.
    input.card = fileURLToPath(new URL('./card/index.html', import.meta.url))
  }
  return {
    base: './',
    plugins: [react(), storyPages(), tracingArt(), ...(isMobile ? [] : [{
      // Counts for the owner's report. The apps are not counted, so their pages never load it.
      name: 'trendy-tally',
      apply: 'build',
      transformIndexHtml: () => [{ tag: 'script', attrs: { defer: true, src: '/trendy-tally.js' }, injectTo: 'head' }],
    }, pageProtection()]), {
      name: 'trendy-catalog-search',
      configureServer(server) {
        server.middlewares.use(catalogSearch)
      },
      configurePreviewServer(server) {
        server.middlewares.use(catalogSearch)
      },
    }],
    build: {
      sourcemap: false,
      rollupOptions: {
        output: {
          codeSplitting: {
            groups: [{ name: 'icons', test: /node_modules\/lucide-react\//, includeDependenciesRecursively: false }],
          },
        },
        input,
      },
    },
    server: {
      fs: { deny: ['.env', '.env.*', '*.{crt,pem,jks}', '**/.git/**', '**/.studio-books.local/**', '**/scripts/world-books.py', '**/keystore.properties'] },
      port: 5174,
      host: '127.0.0.1',
      strictPort: true,
    },
  }
})
