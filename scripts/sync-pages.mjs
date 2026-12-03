import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Copia os arquivos compilados pelo Vite em `dist/` para lugares estáticos na raiz
 * (`index.html`, `404.html`, `favicon.svg`, `_redirects`, `.nojekyll` e `assets/`),
 * garantindo que o GitHub Pages sirva o app direto da branch `main` (path `/`)
 * mesmo no modo "Deploy from a branch" legado — enquanto `app.html` continua
 * sendo a entrada limpa do Vite em desenvolvimento e em novos builds.
 */
const root = process.cwd()
const dist = resolve(root, 'dist')

if (!existsSync(resolve(dist, 'app.html'))) {
  throw new Error('dist/app.html não encontrado. Rode "vite build" antes.')
}

// Em dist/ também deixamos index.html pronto (útil para Vercel, Netlify e GitHub Actions)
cpSync(resolve(dist, 'app.html'), resolve(dist, 'index.html'))

// Limpa assets antigos na raiz e copia os novos gerados pelo build
const rootAssets = resolve(root, 'assets')
rmSync(rootAssets, { recursive: true, force: true })
mkdirSync(rootAssets, { recursive: true })
cpSync(resolve(dist, 'assets'), rootAssets, { recursive: true })

// Se houver vídeos de divulgação em dist/videos, sincroniza na raiz também
if (existsSync(resolve(dist, 'videos'))) {
  const rootVideos = resolve(root, 'videos')
  mkdirSync(rootVideos, { recursive: true })
  cpSync(resolve(dist, 'videos'), rootVideos, { recursive: true })
}

cpSync(resolve(dist, 'app.html'), resolve(root, 'index.html'))
cpSync(resolve(dist, '404.html'), resolve(root, '404.html'))
cpSync(resolve(dist, 'favicon.svg'), resolve(root, 'favicon.svg'))
cpSync(resolve(dist, '_redirects'), resolve(root, '_redirects'))
writeFileSync(resolve(root, '.nojekyll'), '')
writeFileSync(resolve(dist, '.nojekyll'), '')
