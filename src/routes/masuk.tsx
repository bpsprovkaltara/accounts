import { createFileRoute } from '@tanstack/react-router'
import { GoogleButton } from '@/components/google-button'
import { Panel } from '@/components/panel'

// No `validateSearch` here or on /nip: it could rewrite the address, and the server checks a signature over it.
export const Route = createFileRoute('/masuk')({ component: Masuk })

function Masuk() {
  return (
    <Panel title="Masuk">
      <p className="text-body-sm text-content-secondary">
        Gunakan akun Google Anda. Akun yang sama berlaku untuk semua aplikasi.
      </p>
      <GoogleButton />
      <p className="text-body-sm text-content-secondary">
        Baru pertama kali? Siapkan NIP dan ponsel dengan nomor WhatsApp yang terdaftar di Kepegawaian.
      </p>
    </Panel>
  )
}
