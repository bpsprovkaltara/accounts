import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  server: { port: 3010, strictPort: true },
  resolve: { tsconfigPaths: true },
  // Start would bundle only a part of Better Auth. With two copies, a login forgets which app asked for it.
  environments: { ssr: { resolve: { external: ['better-auth'] } } },
  // Named here, because Start would otherwise take our src/server.ts for it.
  plugins: [tailwindcss(), tanstackStart({ server: { entry: 'start-entry.ts' } }), viteReact()],
})
