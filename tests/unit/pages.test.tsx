import { expect, test } from 'bun:test'
import { RouterProvider, createMemoryHistory, createRootRoute, createRoute, createRouter } from '@tanstack/react-router'
import { renderToStaticMarkup } from 'react-dom/server'
import { AppList } from '@/components/app-list'
import { Apps } from '@/components/apps'
import { EventList } from '@/components/event-list'
import { GoogleButton } from '@/components/google-button'
import { MyPage } from '@/components/inside'
import { Landing } from '@/components/landing'
import { NipForm } from '@/components/nip-form'
import { Overview } from '@/components/overview'

/** The HTML as the server sends it, before any script runs. */
async function html(page: React.ReactNode) {
  const root = createRootRoute()
  const only = createRoute({ getParentRoute: () => root, path: '/', component: () => page })
  const router = createRouter({ routeTree: root.addChildren([only]), history: createMemoryHistory({ initialEntries: ['/'] }) })
  await router.load()
  return renderToStaticMarkup(<RouterProvider router={router} />)
}
const links = (text: string) => [...text.matchAll(/<a [^>]*href="([^"]+)"/g)].map((link) => link[1])
const text = (page: string) => page.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

test('the landing page leads only to the login and the privacy page', async () => {
  const page = await html(<Landing />)
  expect(text(page)).toContain('Satu kartu untuk semua.')
  expect([...new Set(links(page))].sort()).toEqual(['/masuk', '/privasi'])
})

test('only an admin sees the menu', async () => {
  const me = { nama: 'Ani Contoh', email: 'ani@example.com' }
  const page = (admin: boolean) => html(<MyPage me={{ ...me, admin }} title="Judul" note="Catatan">Isi</MyPage>)
  expect(links(await page(true))).toEqual(['/', '/admin', '/aplikasi', '/kejadian', '/riwayat', '/riwayat', '/privasi'])
  const plain = await page(false)
  expect(links(plain)).toEqual(['/riwayat', '/riwayat', '/privasi'])
  expect(text(plain)).toContain('Ani Contoh')
  expect(text(plain)).toContain('Masuk sebagai ani@example.com')
})

test('the home page links every connected app, with a picture when we have one', async () => {
  const apps = [{ id: 'kinara', name: 'Kinara', url: 'https://kinara.example/', text: 'Kinerja', logo: null }, { id: 'baru', name: 'Baru', url: 'https://baru.example/', text: null, logo: null }]
  const page = await html(<AppList apps={apps} />)
  expect(links(page)).toEqual(['https://kinara.example/', 'https://baru.example/'])
  expect(page.match(/<img/g)).toHaveLength(2) // the picture and the logo of Kinara
  expect(text(page)).toContain('Kinara Kinerja')
  expect(text(await html(<AppList apps={[]} />))).toContain('Belum ada aplikasi yang tersambung')
})

test('the page with the apps shows which one is off', async () => {
  const app = { clientId: 'baru', name: 'Baru', callback: 'https://baru.example/cb', on: true, hidden: true, text: '', logo: null }
  const page = async (on: boolean) => text(await html(<Apps apps={[{ ...app, on }]} publicUrl="https://accounts.example" />))
  expect(await page(true)).toContain('Baru Tidak di beranda ID: baru https://baru.example/cb Ubah Secret baru Matikan')
  expect(await page(false)).toContain('Baru Mati Tidak di beranda ID: baru https://baru.example/cb Ubah Secret baru Nyalakan')
})

test('the overview names who cannot link, with the reason in words', async () => {
  const page = text(await html(<Overview total={3} linked={1} syncedAt={null} blocked={[{ menaraId: 'm', nama: 'Citra Contoh', why: 'no_number' }]} />))
  expect(page).toContain('1 dari 3')
  expect(page).toContain('Citra Contoh nomor WhatsApp kosong di Menara')
})

test('events: known ones in words, an unknown one as it is', async () => {
  const entry = { at: '29 Des 2026, 14.02', detail: null, oleh: null, tentang: null }
  const page = text(await html(
    <EventList
      log={[
        { ...entry, id: '2', action: 'code_not_sent', detail: 'no_number', tentang: 'Citra Contoh' },
        { ...entry, id: '1', action: 'something_new', detail: 'detail_baru', oleh: 'Ani Contoh' },
      ]}
    />,
  ))
  expect(page).toContain('Kode tidak dikirim 29 Des 2026, 14.02 Citra Contoh oleh Sistem nomor WhatsApp kosong di Menara')
  expect(page).toContain('something_new 29 Des 2026, 14.02 – oleh Ani Contoh detail_baru')
  expect(text(await html(<EventList log={[]} />))).toContain('Belum ada kejadian.')
})

test('nothing can be sent before the script of the page runs', async () => {
  for (const [page, button] of [[<GoogleButton key="google" />, 'Masuk dengan Google'], [<NipForm key="nip">Di bawah</NipForm>, 'Kirim kode']] as const)
    expect(await html(page)).toMatch(new RegExp(`<button[^>]* disabled=""[^>]*>${button}`))
})
