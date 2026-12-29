import { useEffect, useRef } from 'react'

/**
 * Lets what is inside (`rise`, `fill-in`, `draw`) wait until it is on the screen. Only what is still below the
 * screen waits, so nothing that is already visible disappears, and without this script everything just shows.
 */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const element = ref.current
    if (!element || matchMedia('(prefers-reduced-motion: reduce)').matches || element.getBoundingClientRect().top < innerHeight) return
    element.dataset.wait = ''
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return
      seen.disconnect()
      delete element.dataset.wait
    }, { rootMargin: '0px 0px -18% 0px' })
    seen.observe(element)
    return () => {
      seen.disconnect()
      delete element.dataset.wait
    }
  }, [])
  return ref
}
