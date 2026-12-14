import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fetchMarkdownFile, fetchMarkdownTree } from './lib/github-client.ts'

function apiDevPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'business-reader-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next()

        const url = new URL(req.url, 'http://localhost')
        const processEnv = {
          ...process.env,
          GITHUB_TOKEN: env.GITHUB_TOKEN ?? process.env.GITHUB_TOKEN,
          GITHUB_OWNER: env.GITHUB_OWNER ?? process.env.GITHUB_OWNER,
          GITHUB_REPO: env.GITHUB_REPO ?? process.env.GITHUB_REPO,
          GITHUB_BRANCH: env.GITHUB_BRANCH ?? process.env.GITHUB_BRANCH,
        }

        const forceRefresh =
          url.searchParams.get('refresh') === '1' ||
          url.searchParams.get('refresh') === 'true'

        const sendJson = (status: number, body: unknown) => {
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Cache-Control', 'public, max-age=60')
          res.end(JSON.stringify(body))
        }

        try {
          if (url.pathname === '/api/tree') {
            const data = await fetchMarkdownTree(forceRefresh, processEnv)
            return sendJson(200, data)
          }
          if (url.pathname === '/api/file') {
            const path = url.searchParams.get('path')
            if (!path) return sendJson(400, { error: 'Query parameter "path" is required' })
            const data = await fetchMarkdownFile(path, forceRefresh, processEnv)
            return sendJson(200, data)
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Unknown error'
          return sendJson(500, { error: message })
        }

        return next()
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [
      react(),
      apiDevPlugin(env),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'icons/*.png'],
        manifest: {
          name: 'Business Reader',
          short_name: 'Business',
          description: 'Sketch-style markdown reader for your business knowledge base',
          theme_color: '#f5f0e8',
          background_color: '#f5f0e8',
          display: 'standalone',
          start_url: '/',
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          navigateFallback: '/index.html',
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.pathname.startsWith('/api/file'),
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'markdown-files-api',
                expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 14 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: ({ url }) => url.pathname === '/api/tree',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'markdown-tree-api',
                networkTimeoutSeconds: 10,
                expiration: { maxEntries: 5, maxAgeSeconds: 120 },
              },
            },
          ],
        },
      }),
    ],
    server: {
      port: 5173,
    },
  }
})