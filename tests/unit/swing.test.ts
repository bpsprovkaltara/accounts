import { expect, test } from 'bun:test'
import { type Hanging, pushed, swing, swingAll } from '@/components/swing'

const still: Hanging = { angle: 0, speed: 0 }

test('a card that was pushed swings and comes to rest', () => {
  let card: Hanging = { angle: 0, speed: 40 }
  const angles: number[] = []
  for (let i = 0; i < 60 * 8; i++) angles.push((card = swing(card, 1 / 60)).angle)
  expect(Math.max(...angles)).toBeGreaterThan(3)
  expect(Math.min(...angles)).toBeLessThan(-1)
  expect(Math.abs(card.angle)).toBeLessThan(0.1)
})

test('a slow device shows the same swing', () => {
  const after = (frames: number) => {
    let card: Hanging = { angle: 0, speed: 40 }
    for (let i = 0; i < frames; i++) card = swing(card, 0.6 / frames)
    return card.angle
  }
  expect(after(12)).toBeCloseTo(after(60), 5)
})

test('the cards behind follow later and never further than the front card', () => {
  let cards = Array.from({ length: 6 }, () => still)
  const furthest = cards.map(() => 0)
  const when = cards.map(() => 0)
  for (let push = 0; push < 20; push++) cards[5] = { ...cards[5]!, speed: pushed(cards[5]!.speed, 30) }
  for (let i = 0; i < 60 * 4; i++) {
    cards = swingAll(cards, 1 / 60, 0)
    cards.forEach(({ angle }, k) => {
      if (Math.abs(angle) > furthest[k]!) [furthest[k], when[k]] = [Math.abs(angle), i]
    })
  }
  expect(furthest[5]).toBeLessThan(16)
  for (let k = 0; k < 5; k++) {
    expect(furthest[k]!).toBeLessThanOrEqual(furthest[k + 1]! * 1.05)
    expect(when[k]!).toBeGreaterThan(when[k + 1]!)
  }
})
