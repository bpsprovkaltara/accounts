import { cn } from '@/ui/utils'

/** The orange and green lines of the BPS logo, over the blue top of a card. */
export function Lines({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 196" preserveAspectRatio="none" aria-hidden="true" className={cn('absolute inset-x-0 top-0 w-full', className)}>
      <path d="M0 0H480V150H0z" fill="#0093dd" />
      <path d="M-10 146C130 166 350 122 490 28L490 44C356 138 134 182 -10 160z" fill="#eb891b" />
      <path d="M-10 165C140 186 364 142 490 52L490 63C366 156 140 200 -10 175z" fill="#68b92e" />
    </svg>
  )
}
