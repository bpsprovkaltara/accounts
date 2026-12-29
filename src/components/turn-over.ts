import { flushSync } from 'react-dom'

/** Changes what is on the card while it is turned over. Without support, or for people who want less motion, it just changes. */
export function turnOver(change: () => void) {
  if (!('startViewTransition' in document) || matchMedia('(prefers-reduced-motion: reduce)').matches) return change()
  const page = document.documentElement
  page.dataset.turn = ''
  void document.startViewTransition(() => flushSync(change)).finished.finally(() => delete page.dataset.turn)
}
