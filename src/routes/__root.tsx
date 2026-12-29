import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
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
    links: [{ rel: 'stylesheet', href: css }],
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
