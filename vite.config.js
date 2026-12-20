import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { createCatalogSearch } from './server/catalog-search.js'
import { storyPages } from './server/story-pages.js'
import { tracingArt } from './server/tracing-art.js'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'CLOUDFLARE_')
  const catalogSearch = createCatalogSearch({
    accountId: env.CLOUDFLARE_ACCOUNT_ID,
    token: env.CLOUDFLARE_API_TOKEN,
  })
  return {
    base: './',
    plugins: [react(), storyPages(), tracingArt(), {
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
        input: {
          main: fileURLToPath(new URL('./index.html', import.meta.url)),
          birthday: fileURLToPath(new URL('./birthday/index.html', import.meta.url)),
          coloring: fileURLToPath(new URL('./coloring/index.html', import.meta.url)),
          gift: fileURLToPath(new URL('./gift/index.html', import.meta.url)),
          translate: fileURLToPath(new URL('./translate/index.html', import.meta.url)),
        },
      },
    },
    server: {
      port: 5174,
      host: '127.0.0.1',
      strictPort: true,
    },
  }
})
