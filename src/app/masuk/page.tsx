import { Panel } from '../panel'
import { GoogleButton } from './google-button'

export default function Masuk() {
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
