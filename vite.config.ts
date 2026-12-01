import { defineConfig, loadEnv, type Plugin, type PreviewServer, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'
import { handleChat } from './server/chat.mjs'

/**
 * Lists the photographs present in public/images at dev/build time.
 * Components ask this list before rendering an <img>, so a missing photo
 * becomes a gradient placeholder without a 404 in the console. Dropping a
 * file with the expected name into public/images reloads the dev page and
 * the photo appears with no code change (a production build picks it up on
 * the next `npm run build`).
 */
function imageManifest(): Plugin {
  const id = 'virtual:image-manifest'
  const resolved = '\0' + id
  const dir = path.resolve(process.cwd(), 'public/images')
  const list = () =>
    fs.existsSync(dir)
      ? fs.readdirSync(dir).filter((f) => /\.(webp|avif|jpe?g|png)$/i.test(f))
      : []
  return {
    name: 'image-manifest',
    resolveId: (s) => (s === id ? resolved : undefined),
    load: (s) => (s === resolved ? `export default ${JSON.stringify(list())}` : undefined),
    configureServer(server) {
      server.watcher.add(dir)
      const onChange = (file: string) => {
        if (!path.resolve(file).startsWith(dir)) return
        const mod = server.moduleGraph.getModuleById(resolved)
        if (mod) server.moduleGraph.invalidateModule(mod)
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.on('add', onChange)
      server.watcher.on('unlink', onChange)
    },
  }
}

/** Serves the chat assistant at /api/chat during `npm run dev` and `npm run preview` (server.mjs does it in production). */
function chatApi(env: Record<string, string>): Plugin {
  const mount = (server: ViteDevServer | PreviewServer) => {
    server.middlewares.use('/api/chat', (req, res) => {
      handleChat(req, res, env).catch((err) => console.error('[chat]', err))
    })
  }
  return { name: 'chat-api', configureServer: mount, configurePreviewServer: mount }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), imageManifest(), chatApi(loadEnv(mode, process.cwd(), ''))],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(idPath) {
          if (idPath.includes('node_modules/gsap') || idPath.includes('node_modules/lenis')) return 'motion'
        },
      },
    },
  },
}))
