import { createRouter } from '@tanstack/react-router'
import { Panel } from './components/panel'
import { routeTree } from './routeTree.gen'

export const getRouter = () =>
  createRouter({
    routeTree,
    defaultNotFoundComponent: () => (
      <Panel title="Halaman tidak ditemukan">
        <p className="text-body-sm text-content-secondary">Periksa lagi alamatnya, atau buka lagi aplikasinya.</p>
      </Panel>
    ),
    defaultErrorComponent: () => (
      <Panel title="Terjadi kesalahan">
        <p className="text-body-sm text-content-secondary">Muat ulang halaman ini. Jika tetap gagal, hubungi tim Kepegawaian.</p>
      </Panel>
    ),
  })

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
