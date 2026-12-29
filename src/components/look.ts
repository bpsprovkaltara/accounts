import { buttonVariants } from '@/ui/button-variants'
import { cn } from '@/ui/utils'

// The design system's controls in the size of a card you hold in your hand.
export const bigButton = 'h-14 w-full rounded-xl text-[1.0625rem] font-semibold'
export const bigInput = 'h-14 rounded-xl bg-white px-4.5 text-[1.375rem] font-medium tabular-nums'
export const bigLabel = 'text-base font-semibold'
export const smallButton = 'h-10.5 rounded-[9px] px-4 text-[0.9375rem] font-semibold'
/** For a link that looks like the big button. */
export const bigLink = cn(buttonVariants(), bigButton)
