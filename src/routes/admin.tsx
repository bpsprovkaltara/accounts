import { createFileRoute } from '@tanstack/react-router'
import { MyPage } from '@/components/inside'
import { Overview } from '@/components/overview'
import { People } from '@/components/people'
import { adminPage } from '@/functions'
import { Alert, AlertDescription } from '@/ui/alert'

export const Route = createFileRoute('/admin')({ loader: () => adminPage(), component: Admin })

function Admin() {
  const { me, menaraId, fresh, counts } = Route.useLoaderData()
  return (
    <MyPage me={me} title="Pegawai" note="Lepas akun Google yang terhubung, atau tambah admin.">
      {!fresh && <Alert variant="warning" className="mb-5"><AlertDescription className="text-content-primary">Data dari Menara belum diperbarui lebih dari 30 menit.</AlertDescription></Alert>}
      <Overview {...counts} />
      <People me={menaraId} />
    </MyPage>
  )
}
