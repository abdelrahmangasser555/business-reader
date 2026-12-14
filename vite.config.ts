import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fetchMarkdownFile, fetchRawFile, fetchRepositoryTree } from './lib/github-client.ts'
import {
  DEMO_MARKDOWN,
  DEMO_MARKDOWN_PATH,
  DEMO_PDF_PATH,
  DEMO_TREE,
  demoPdfBytes,
  isDemoMode,
} from './lib/demo-fixtures.ts'
import { fetchActivity, parseActivityPaths } from './lib/activity.ts'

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
          res.setHeader('Cache-Control', 'private, max-age=60')
          res.end(JSON.stringify(body))
        }

        const path = url.searchParams.get('path')

        const demo = isDemoMode(processEnv)

        try {
          if (url.pathname === '/api/tree') {
            if (demo) {
              return sendJson(200, {
                tree: DEMO_TREE,
                paths: [DEMO_MARKDOWN_PATH, DEMO_PDF_PATH],
                fetchedAt: new Date().toISOString(),
              })
            }
            const data = await fetchRepositoryTree(forceRefresh, processEnv)
            return sendJson(200, data)
          }
          if (url.pathname === '/api/activity') {
            const paths = parseActivityPaths(url.searchParams.get('paths'))
            if (demo) {
              const now = Date.now()
              return sendJson(200, {
                entries: paths.map((p, i) => ({
                  path: p,
                  date: new Date(now - (i + 1) * 3_600_000 * 7).toISOString(),
                  message: 'Demo commit',
                  author: 'Demo',
                })),
                fetchedAt: new Date().toISOString(),
              })
            }
            const data = await fetchActivity(paths, forceRefresh, processEnv)
            return sendJson(200, data)
          }
          if (url.pathname === '/api/file') {
            if (!path) return sendJson(400, { error: 'Query parameter "path" is required' })
            if (demo && path === DEMO_MARKDOWN_PATH) {
              return sendJson(200, {
                path,
                content: DEMO_MARKDOWN,
                fetchedAt: new Date().toISOString(),
              })
            }
            if (demo) return sendJson(404, { error: 'Demo: only demo markdown is available' })
            const raw = url.searchParams.get('raw') === '1' || url.searchParams.get('raw') === 'true'
            if (raw) {
              const data = await fetchRawFile(path, forceRefresh, processEnv)
              const filename = data.path.split('/').pop() ?? 'file'
              const download = url.searchParams.get('download') === '1'
              res.statusCode = 200
              res.setHeader('Content-Type', data.contentType)
              res.setHeader(
                'Content-Disposition',
                download ? `attachment; filename="${filename}"` : `inline; filename="${filename}"`,
              )
              res.setHeader('Cache-Control', 'private, max-age=60')
              return res.end(data.bytes)
            }
            const data = await fetchMarkdownFile(path, forceRefresh, processEnv)
            return sendJson(200, data)
          }
          if (url.pathname === '/api/raw') {
            if (!path) return sendJson(400, { error: 'Query parameter "path" is required' })
            if (demo && path === DEMO_PDF_PATH) {
              const bytes = demoPdfBytes()
              const filename = path.split('/').pop() ?? 'file'
              res.statusCode = 200
              res.setHeader('Content-Type', 'application/pdf')
              res.setHeader('Content-Disposition', `inline; filename="${filename}"`)
              res.setHeader('Cache-Control', 'private, max-age=60')
              return res.end(bytes)
            }
            if (demo) return sendJson(404, { error: 'Demo: PDF fixture only' })
            const data = await fetchRawFile(path, forceRefresh, processEnv)
            const filename = data.path.split('/').pop() ?? 'file'
            const download = url.searchParams.get('download') === '1'
            res.statusCode = 200
            res.setHeader('Content-Type', data.contentType)
            res.setHeader(
              'Content-Disposition',
              download ? `attachment; filename="${filename}"` : `inline; filename="${filename}"`,
            )
            res.setHeader('Cache-Control', 'private, max-age=60')
            return res.end(data.bytes)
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
          description: 'Markdown and documents reader for your business knowledge base',
          theme_color: '#fbfaf7',
          background_color: '#fbfaf7',
          display: 'standalone',
          start_url: '/',
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // Precache the app shell only; lazy chunks (PDF viewer, Mermaid diagrams) are cached on first use.
          globPatterns: ['**/*.{css,html,ico,png,svg,woff2}', 'assets/index-*.js', 'assets/MarkdownView-*.js', '*.js'],
          globIgnores: ['**/fixtures/**'],
          navigateFallback: '/index.html',
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.pathname.startsWith('/assets/') && url.pathname.endsWith('.js'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'lazy-chunks',
                expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [200] },
              },
            },
            {
              urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com',
              handler: 'StaleWhileRevalidate',
              options: { cacheName: 'google-fonts', expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 365 } },
            },
            {
              urlPattern: ({ url }) =>
                url.pathname.startsWith('/api/raw') ||
                (url.pathname.startsWith('/api/file') && url.search.includes('raw=1')),
              handler: 'NetworkOnly',
            },
            {
              urlPattern: ({ url }) =>
                url.pathname.startsWith('/api/file') && !url.search.includes('raw=1'),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'api-file-json',
                networkTimeoutSeconds: 10,
                expiration: { maxEntries: 40, maxAgeSeconds: 60 },
                cacheableResponse: { statuses: [200] },
              },
            },
            {
              urlPattern: ({ url }) => url.pathname === '/api/activity',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'api-activity',
                networkTimeoutSeconds: 8,
                expiration: { maxEntries: 40, maxAgeSeconds: 600 },
                cacheableResponse: { statuses: [200] },
              },
            },
            {
              urlPattern: ({ url }) => url.pathname === '/api/tree',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'api-tree',
                networkTimeoutSeconds: 10,
                expiration: { maxEntries: 5, maxAgeSeconds: 60 },
                cacheableResponse: { statuses: [200] },
              },
            },
          ],
        },
      }),
    ],
    server: {
      port: 5173,
    },
    optimizeDeps: {
      include: ['pdfjs-dist'],
    },
  }
})