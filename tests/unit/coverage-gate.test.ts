import { expect, test } from 'bun:test'
import { countUnloaded, readLcov } from '../../scripts/coverage-gate'

test('coverage: reads what Bun wrote', () => {
  const lcov = 'TN:\nSF:src/a.ts\nFNF:2\nFNH:1\nDA:1,3\nDA:2,0\nDA:10,1\nLF:3\nLH:2\nend_of_record\nTN:\nSF:src/b.ts\nFNF:0\nFNH:0\nDA:1,0\nend_of_record\n'
  expect([...readLcov(lcov)]).toEqual([
    ['src/a.ts', { lines: 3, linesHit: 2, functions: 2, functionsHit: 1 }],
    ['src/b.ts', { lines: 1, linesHit: 0, functions: 0, functionsHit: 0 }],
  ])
})

test('coverage: a file no test loads counts in full, without its types and comments', () => {
  const text = '// note\ntype A = {\n  b: string\n}\n\nexport function f(a: A) {\n  return [a].map((x) => x.b)\n}\n'
  expect(countUnloaded('x.ts', text)).toEqual({ lines: 2, linesHit: 0, functions: 2, functionsHit: 0 })
})
