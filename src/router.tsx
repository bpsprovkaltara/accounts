import { createRouter } from '@tanstack/react-router'
import { Panel } from './components/panel'
import { routeTree } from './routeTree.gen'

export const getRouter = () =>
  createRouter({
    routeTree,
    // Taking a slash off the end also rewrites the query, and the server checks a signature over it.
    trailingSlash: 'preserve',
    defaultNotFoundComponent: () => (
      <Panel title="Halaman tidak ditemukan">
        <p>Periksa lagi alamatnya, atau buka lagi aplikasinya.</p>
      </Panel>
    ),
    defaultErrorComponent: () => (
      <Panel title="Terjadi kesalahan">
        <p>Muat ulang halaman ini. Jika tetap gagal, hubungi tim Kepegawaian.</p>
      </Panel>
    ),
  })

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
