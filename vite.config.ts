import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

const ALLOWED_SIG_PREFIX = 'https://firebasestorage.googleapis.com/v0/b/ambulancias-villarrica.'

function localSigProxyPlugin(): Plugin {
  return {
    name: 'local-sig-proxy',
    configureServer(server) {
      server.middlewares.use('/api/sig-proxy', async (req, res) => {
        try {
          const parsed = new URL(req.url || '', 'http://localhost')
          const targetUrl = parsed.searchParams.get('url')
          if (!targetUrl || !targetUrl.startsWith(ALLOWED_SIG_PREFIX)) {
            res.statusCode = 400
            res.end('URL no permitida')
            return
          }
          const upstream = await fetch(targetUrl)
          if (!upstream.ok) {
            res.statusCode = upstream.status
            res.end('Firma no encontrada')
            return
          }
          const buf = Buffer.from(await upstream.arrayBuffer())
          res.setHeader('Content-Type', upstream.headers.get('content-type') || 'image/png')
          res.setHeader('Cache-Control', 'public, max-age=86400')
          res.end(buf)
        } catch {
          res.statusCode = 502
          res.end('Error obteniendo firma')
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), localSigProxyPlugin()],
})
