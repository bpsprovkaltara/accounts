/** Something that hangs: degrees from where it rests, and degrees per second. */
export type Hanging = { angle: number; speed: number }

/** Where it is a moment later: it falls back to `middle` and loses speed. */
export function swing({ angle, speed }: Hanging, seconds: number, middle = 0, pull = 26, drag = 1.5): Hanging {
  // Small steps, so a slow device does not throw the card around.
  const steps = Math.max(1, Math.ceil(seconds / 0.01))
  const step = seconds / steps
  for (let i = 0; i < steps; i++) {
    speed += (pull * (middle - angle) - drag * speed) * step
    angle += speed * step
  }
  return { angle, speed }
}

/** Cards on one hook, the front card last. The front one swings by itself and each card behind it follows the one before
    it, a little later but never further: further, and the fan falls apart. */
export function swingAll(cards: Hanging[], seconds: number, middle: number): Hanging[] {
  return cards.reduceRight<Hanging[]>((moved, card) => {
    const front = moved[0]
    return [front ? swing(card, seconds, front.angle, 400, 28) : swing(card, seconds, middle), ...moved]
  }, [])
}

/** The speed after a push. However hard the push, the cards stay on the wall. */
export const pushed = (speed: number, push: number) => Math.max(-70, Math.min(70, speed + push))
