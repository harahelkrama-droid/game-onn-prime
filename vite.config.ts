import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Em desenvolvimento (`npm run dev`), serve `app.html` para qualquer rota SPA
 * mesmo quando `index.html` na raiz é o bundle estático do GitHub Pages.
 */
function devAppHtmlFallback(): Plugin {
  return {
    name: 'dev-app-html-fallback',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url ?? '/'
        const cleanPath = url.split('?')[0]
        const acceptsHtml = (req.headers.accept ?? '').includes('text/html')
        const isAssetOrModule =
          cleanPath.startsWith('/src/') ||
          cleanPath.startsWith('/@') ||
          cleanPath.startsWith('/node_modules/') ||
          /\.[a-z0-9]+$/i.test(cleanPath)

        if (req.method === 'GET' && acceptsHtml && (!isAssetOrModule || cleanPath === '/index.html')) {
          try {
            const raw = readFileSync(resolve(server.config.root, 'app.html'), 'utf8')
            const html = await server.transformIndexHtml(url, raw)
            res.statusCode = 200
            res.setHeader('Content-Type', 'text/html; charset=utf-8')
            res.end(html)
            return
          } catch (error) {
            next(error)
            return
          }
        }
        next()
      })
    },
  }
}

// VITE_BASE_PATH permite ajustar o caminho base (por padrão usa './' em produção
// para funcionar tanto na raiz quanto em subpastas como GitHub Pages).
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, '.', '')
  const base = env.VITE_BASE_PATH?.trim() || (command === 'build' ? './' : '/')

  return {
    base,
    plugins: [devAppHtmlFallback(), react(), tailwindcss()],
    build: {
      rollupOptions: {
        input: 'app.html',
      },
    },
    server: {
      host: '0.0.0.0',
      port: 5173,
    watch: {
      ignored: ['**/assets/**', '**/dist/**', '**/index.html', '**/404.html'],
    },
    allowedHosts: true,
    },
    preview: {
      host: '0.0.0.0',
      port: 4173,
      allowedHosts: true,
    },
  }
})
