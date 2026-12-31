import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import touchIcon from '@/assets/icon-180.png?no-inline'
import pngIcon from '@/assets/icon-48.png?no-inline'
import icon from '@/assets/icon.svg?no-inline'
import css from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Accounts · BPS Provinsi Kalimantan Utara' },
      { name: 'description', content: 'Satu akun untuk semua aplikasi BPS Provinsi Kalimantan Utara' },
      { name: 'robots', content: 'noindex' },
    ],
    links: [
      { rel: 'stylesheet', href: css },
      { rel: 'icon', type: 'image/png', sizes: '48x48', href: pngIcon }, // for a Safari that does not show SVG
      { rel: 'icon', type: 'image/svg+xml', sizes: 'any', href: icon },
      { rel: 'apple-touch-icon', href: touchIcon },
    ],
  }),
  component: Outlet,
  shellComponent: ({ children }: { children: React.ReactNode }) => (
    <html lang="id">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  ),
})
