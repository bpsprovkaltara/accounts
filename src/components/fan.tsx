import { useEffect, useRef } from 'react'
import { type Hanging, pushed, swingAll } from './swing'
import { Lines } from './lines'
import kinara from '@/assets/app-kinara.webp'
import menara from '@/assets/app-menara.webp'
import newReminder from '@/assets/app-new-reminder.webp'
import sigura from '@/assets/app-sigura.webp'
import suaraku from '@/assets/app-suaraku.webp'

/** From the back to the front, with the angle each card rests at. */
const APPS: [picture: string, rest: number][] = [[suaraku, 52], [newReminder, -36], [kinara, 35], [sigura, -19], [menara, 17]]
const COUNT = APPS.length + 1
const place = (rest: number, order: number) => ({ '--rest': rest, '--order': order, '--sway': `var(--sway-${order}, 0)` }) as React.CSSProperties

/** The staff card with the cards of the five apps behind it. The mouse or a finger sets them swinging. */
export function Fan() {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const fan = root.current
    if (!fan || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // The staff card is last and leads; each card behind it follows the one in front, a little later.
    // They still swing a little from being hung up.
    let cards: Hanging[] = Array.from({ length: COUNT }, (_, order) => ({ angle: 0, speed: order === COUNT - 1 ? 45 : 0 }))
    let request = 0
    let last = 0
    const push = (amount: number) => void (cards[COUNT - 1] = { ...cards[COUNT - 1]!, speed: pushed(cards[COUNT - 1]!.speed, amount) })

    const frame = (now: number) => {
      request = requestAnimationFrame(frame)
      const seconds = Math.min(0.05, (now - last) / 1000)
      last = now
      cards = swingAll(cards, seconds, Math.sin(now / 1100) + Math.sin(now / 1900)) // a little wind
      cards.forEach(({ angle }, order) => fan.style.setProperty(`--sway-${order}`, angle.toFixed(3)))
    }
    // Drawn only while it can be seen.
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(request)
      last = performance.now()
      if (entry?.isIntersecting) request = requestAnimationFrame(frame)
    })
    seen.observe(fan.querySelector('[data-front]')!)

    const near = ({ clientX, clientY }: PointerEvent) => {
      const { left, top, width } = fan.querySelector('[data-front]')!.getBoundingClientRect()
      const x = (clientX - left) / width - 0.5
      const y = (clientY - top) / width
      return Math.abs(x) < 1.6 && y > -0.6 && y < 2 ? x : null
    }
    // Moving past takes the cards along; what hangs down swings the other way round its hook.
    const moved = (event: PointerEvent) => void (event.pointerType === 'mouse' && near(event) !== null && push(event.movementX * -0.35))
    const pressed = (event: PointerEvent) => {
      const x = near(event)
      if (x !== null) push(x < 0 ? -45 : 45)
    }
    addEventListener('pointermove', moved, { passive: true })
    addEventListener('pointerdown', pressed, { passive: true })
    return () => {
      cancelAnimationFrame(request)
      seen.disconnect()
      removeEventListener('pointermove', moved)
      removeEventListener('pointerdown', pressed)
    }
  }, [])

  return (
    <div ref={root} aria-hidden="true" className="fan">
      {/* All shadows are one layer, so they do not get darker where they overlap. */}
      <div className="absolute translate-x-(--cast) translate-y-[calc(var(--cast)*1.19)] opacity-50 *:bg-[#42617a] *:shadow-[0_0_5px_1px_#42617a]">
        {APPS.map(([picture, rest], order) => <span key={picture} className="fan-card" style={place(rest, order)} />)}
        <span className="fan-card" style={place(-3, APPS.length)} />
      </div>
      {APPS.map(([picture, rest], order) => (
        <img key={picture} src={picture} alt="" className="fan-card max-w-none shadow-[0_0_0_0.5px_rgb(255_255_255/0.5),0_2px_10px_rgb(12_35_64/0.45)]" style={place(rest, order)} />
      ))}
      <div data-front="" className="fan-card hang carry-card isolation-auto! [--strap:inherit] [--cast:inherit]" style={place(-3, APPS.length)}>
        <div className="@container relative size-full overflow-hidden rounded-[inherit] bg-[#f3f6f6] shadow-[0_2px_10px_rgb(12_35_64/0.45)]">
          <Lines className="h-[98cqw]" />
          <div className="relative px-[8cqw] pt-[13cqw] text-white">
            <p className="head text-[12cqw]">Accounts</p>
            <p className="mt-[1cqw] text-[4.6cqw] leading-tight">BPS Provinsi Kalimantan Utara</p>
          </div>
          <div className="absolute inset-x-[8cqw] top-[104cqw] text-foreground">
            <p className="text-[4cqw] leading-tight text-content-secondary">Nama</p>
            <p className="head text-[11cqw] tracking-tight">Ani Contoh</p>
            <p className="mt-[5cqw] text-[4cqw] leading-tight text-content-secondary">NIP</p>
            <p className="mt-0 text-[7.4cqw] leading-tight font-semibold tabular-nums [font-stretch:80%]">19900101 201501 2 001</p>
          </div>
        </div>
      </div>
    </div>
  )
}
