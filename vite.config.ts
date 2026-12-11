import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Sert /api/platform pendant `npm run dev` avec le même code que Vercel. */
function platformApi(): Plugin {
  return {
    name: 'avantmoi-platform-api',
    configureServer(server) {
      server.middlewares.use('/api/platform', async (req, res) => {
        const mod = (await server.ssrLoadModule(
          '/src/platform/server/dev.ts',
        )) as typeof import('./src/platform/server/dev.ts')
        await mod.handleDev(req, res)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), platformApi()],
})
