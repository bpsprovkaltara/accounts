import { smallButton } from './look'
import { Button } from '@/ui/button'

/** The question under a row of a list, before something is changed. */
export function Confirm({ danger, busy, onYes, onNo, children }: {
  danger: boolean
  busy: boolean
  onYes: () => void
  onNo: () => void
  children: React.ReactNode
}) {
  return (
    <div role="alertdialog" aria-label="Konfirmasi" className="animate-in fade-in-0 slide-in-from-top-1 duration-base ease-out mt-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl bg-surface-sunken px-4.5 py-3.5 text-[0.96875rem] lg:ml-7">
      <p className="max-w-[52ch]">{children}</p>
      <div className="flex gap-2">
        <Button className={smallButton} autoFocus variant="tertiary" onClick={onNo}>Batal</Button>
        <Button className={smallButton} variant={danger ? 'destructive' : 'default'} loading={busy} onClick={onYes}>Ya, lanjutkan</Button>
      </div>
    </div>
  )
}
