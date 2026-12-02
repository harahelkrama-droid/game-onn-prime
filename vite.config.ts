import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// VITE_BASE_PATH só é necessário quando o site é publicado em uma subpasta
// (ex.: GitHub Pages em https://usuario.github.io/meu-List-Animes/).
// Nesse caso use VITE_BASE_PATH=/meu-List-Animes/ (com as barras).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const base = env.VITE_BASE_PATH?.trim() || '/'

  return {
    base,
    plugins: [react(), tailwindcss()],
    server: {
      host: '0.0.0.0',
      port: 5173,
      // permite o host do preview (ex.: https://5173-xxxx.e2b.app)
      allowedHosts: true,
    },
    preview: {
      host: '0.0.0.0',
      port: 4173,
      allowedHosts: true,
    },
  }
})
