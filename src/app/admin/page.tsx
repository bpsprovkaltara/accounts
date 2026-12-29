import { notFound } from 'next/navigation'
import { adminId, recentAudit } from '@/admin'
import { syncIsFresh } from '@/menara-sync'
import { server } from '@/server'
import { currentUser } from '@/session'
import { Alert, AlertDescription } from '@/ui/alert'
import { Card } from '@/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ui/table'
import { People } from './people'

const LABEL: Record<string, string> = {
  code_sent: 'Kode dikirim',
  code_not_sent: 'Kode tidak dikirim',
  code_guessed: 'Kode salah 5 kali',
  linked: 'Akun terhubung',
  notice_not_sent: 'Pemberitahuan tidak terkirim',
  access_ended: 'Akses ditutup',
  admin_login: 'Admin masuk',
  admin_added: 'Admin ditambah',
  admin_removed: 'Admin dihapus',
  link_reset: 'Hubungan direset',
  app_saved: 'Aplikasi disimpan',
}
const REASON: Record<string, string> = {
  nip_shared: 'NIP dipakai dua pegawai',
  already_linked: 'sudah terhubung dengan akun lain',
  no_number: 'nomor WhatsApp kosong di Menara',
  number_shared: 'nomor WhatsApp dipakai dua pegawai',
  limit: 'sudah 3 kode dalam satu jam',
  total_limit: 'sudah 100 kode dalam satu jam untuk semua pegawai',
  '400 unknown_user': 'nomor belum dikenal New Reminder',
  new_reminder_unreachable: 'New Reminder tidak bisa dihubungi',
}
const time = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Makassar' })

export default async function Admin() {
  const user = await currentUser()
  const { db } = server()
  const me = user && (await adminId(db, user.id))
  if (!me) notFound()
  const [log, fresh] = await Promise.all([recentAudit(db, user.id), syncIsFresh(db)])
  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8">
      <h1 className="text-2xl font-semibold text-content-primary">Admin Accounts</h1>
      {!fresh && <Alert variant="warning"><AlertDescription className="text-content-primary">Data dari Menara belum diperbarui lebih dari 30 menit.</AlertDescription></Alert>}
      <People me={me} />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-content-primary">50 kejadian terakhir</h2>
        <Card variant="surface" className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4">Waktu (WITA)</TableHead>
                <TableHead>Kejadian</TableHead>
                <TableHead>Pegawai</TableHead>
                <TableHead>Oleh</TableHead>
                <TableHead>Keterangan</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {log.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="px-4 tabular-nums">{time.format(entry.at)}</TableCell>
                  <TableCell>{LABEL[entry.action] ?? entry.action}</TableCell>
                  <TableCell>{entry.tentang ?? '–'}</TableCell>
                  <TableCell>{entry.oleh ?? 'Sistem'}</TableCell>
                  <TableCell>{(entry.detail && REASON[entry.detail]) ?? entry.detail ?? '–'}</TableCell>
                </TableRow>
              ))}
              {!log.length && (
                <TableRow>
                  <TableCell colSpan={5} className="px-4 py-6 text-content-secondary">Belum ada kejadian.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
      </section>
    </main>
  )
}
