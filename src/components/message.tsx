import { Alert, AlertDescription } from '@/ui/alert'
import { cn } from '@/ui/utils'

/** What went wrong. It drops in, and on the login card it also makes the card shake (`styles.css`). */
export function Message({ children, className, ...props }: Omit<React.ComponentProps<typeof Alert>, 'variant'>) {
  return (
    <Alert variant="danger" className={cn('px-3.5 py-2.5 [&>svg]:top-3.5 animate-in fade-in-0 slide-in-from-top-1 duration-base ease-out', className)} {...props}>
      <AlertDescription className="text-[0.9375rem] text-content-primary">{children}</AlertDescription>
    </Alert>
  )
}
