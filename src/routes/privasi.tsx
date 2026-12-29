import { Link, createFileRoute } from '@tanstack/react-router'
import { Panel } from '@/components/panel'

export const Route = createFileRoute('/privasi')({
  head: () => ({ meta: [{ title: 'Kebijakan privasi · Accounts BPS Provinsi Kalimantan Utara' }] }),
  component: Privasi,
})

// A public promise, also shown to Google. Change it together with what the server stores or shares.
const PARTS: { title: string; text?: string; points?: string[] }[] = [
  {
    title: 'Untuk apa Accounts',
    text: 'Accounts adalah halaman masuk untuk aplikasi internal BPS Provinsi Kalimantan Utara. Pegawai masuk dengan akun Google, lalu menghubungkannya sekali saja dengan data pegawai lewat NIP dan kode WhatsApp.',
  },
  {
    title: 'Data yang kami simpan',
    points: [
      'Dari Google: nama, alamat email, tautan foto profil, dan nomor ID akun Google Anda. Kami tidak meminta akses ke Gmail, Drive, kontak, atau data Google lainnya, dan tidak pernah menerima kata sandi Anda.',
      'Dari data kepegawaian BPS: nama, NIP, nomor WhatsApp, dan status pegawai.',
      'Catatan masuk dan permintaan kode: waktu, alamat IP, dan jenis peramban, serta catatan kejadian penting seperti akun terhubung atau dilepas.',
    ],
  },
  {
    title: 'Cara kami memakainya',
    text: 'Hanya untuk memastikan siapa yang masuk, mengirim kode lewat WhatsApp, dan menjaga keamanan akun. Data dari Google tidak dipakai untuk iklan dan tidak dijual.',
  },
  {
    title: 'Siapa yang menerimanya',
    text: 'Aplikasi internal BPS Provinsi Kalimantan Utara yang Anda buka hanya menerima ID pegawai Anda dan waktu masuk. Nama, email, dan foto dari akun Google Anda tidak ikut dikirim. Kode dikirim lewat layanan pesan internal kami dan WhatsApp. Selain itu, data tidak dibagikan kepada pihak luar, kecuali diwajibkan oleh hukum.',
  },
  {
    title: 'Berapa lama disimpan',
    points: [
      'Akun Google yang terhubung: sampai hubungannya dilepas.',
      'Akun Google yang tidak pernah dihubungkan: dihapus setelah sekitar 7 hari.',
      'Sesi masuk: berakhir paling lama 12 jam.',
      'Catatan kejadian penting: tetap disimpan untuk pemeriksaan keamanan, dengan alamat email yang disamarkan.',
    ],
  },
  {
    title: 'Hak Anda',
    text: 'Anda dapat meminta akun Google Anda dilepas dan dihapus dari Accounts, atau meminta data yang salah diperbaiki, melalui tim Kepegawaian BPS Provinsi Kalimantan Utara. Anda juga dapat mencabut izin Accounts di pengaturan akun Google Anda.',
  },
]

function Privasi() {
  return (
    <Panel title="Kebijakan privasi">
      {PARTS.map(({ title, text, points }) => (
        <section key={title} className="space-y-1.5 text-body-sm text-content-secondary">
          <h2 className="font-semibold text-content-primary">{title}</h2>
          {text && <p>{text}</p>}
          {points && <ul className="list-disc space-y-1 pl-5">{points.map((point) => <li key={point}>{point}</li>)}</ul>}
        </section>
      ))}
      <p className="text-body-sm text-content-secondary">Berlaku sejak 29 Desember 2026.</p>
      <Link to="/masuk" className="text-body-sm text-content-primary underline">Ke halaman masuk</Link>
    </Panel>
  )
}
