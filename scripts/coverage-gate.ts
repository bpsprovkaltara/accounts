import { Glob } from 'bun'
import ts from 'typescript'

/** Whole percentages reached on 29 December 2026. They only go up; the aim is 80 (docs/testing.md). */
const THRESHOLDS = { lines: 59, functions: 50 }
const SOURCE = new Glob('src/**/*.{ts,tsx}')
const EXCLUDE = [
  /^src\/generated\//, // Prisma client
  /^src\/routeTree\.gen\.ts$/, // written by TanStack Router
  /^src\/ui\//, // copies from the BPS design system, tested there
  /\.d\.ts$/, // types only
]

type Count = { lines: number; linesHit: number; functions: number; functionsHit: number }

/** Bun leaves out files that no test loads. Here every line and function in them counts as not covered. */
export function countUnloaded(path: string, text: string): Count {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest)
  const lines = new Set<number>()
  let functions = 0
  const visit = (node: ts.Node) => {
    if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) return
    if (ts.isFunctionLike(node) && 'body' in node && node.body) functions++
    lines.add(source.getLineAndCharacterOfPosition(node.getStart(source)).line)
    ts.forEachChild(node, visit)
  }
  source.statements.forEach(visit)
  return { lines: lines.size, linesHit: 0, functions, functionsHit: 0 }
}

export function readLcov(text: string): Map<string, Count> {
  const files = new Map<string, Count>()
  for (const record of text.split('end_of_record')) {
    const path = /^SF:(.+)$/m.exec(record)?.[1]
    if (!path) continue
    const number = (key: string) => Number(new RegExp(`^${key}:(\\d+)$`, 'm').exec(record)?.[1] ?? 0)
    const hits = [...record.matchAll(/^DA:\d+,(\d+)/gm)].map((line) => Number(line[1]))
    files.set(path, {
      lines: hits.length, linesHit: hits.filter(Boolean).length, functions: number('FNF'), functionsHit: number('FNH'),
    })
  }
  return files
}

if (import.meta.main) {
  const tests = Bun.spawnSync(
    ['bun', 'test', '--isolate', '--coverage', '--coverage-reporter=lcov', '--coverage-dir=coverage'],
    { stdio: ['inherit', 'inherit', 'inherit'] },
  )
  if (tests.exitCode !== 0) process.exit(tests.exitCode || 1)

  const loaded = readLcov(await Bun.file('coverage/lcov.info').text())
  const total: Count = { lines: 0, linesHit: 0, functions: 0, functionsHit: 0 }
  for (const path of [...SOURCE.scanSync('.')].sort()) {
    if (EXCLUDE.some((pattern) => pattern.test(path))) continue
    const count = loaded.get(path) ?? countUnloaded(path, await Bun.file(path).text())
    for (const key of ['lines', 'linesHit', 'functions', 'functionsHit'] as const) total[key] += count[key]
    console.log(`${path.padEnd(40)} lines ${count.linesHit}/${count.lines}  functions ${count.functionsHit}/${count.functions}`)
  }
  for (const metric of ['lines', 'functions'] as const) {
    const percent = (100 * total[`${metric}Hit`]) / total[metric]
    const enough = percent >= THRESHOLDS[metric]
    console.log(`${enough ? 'ok  ' : 'FAIL'} ${metric}: ${percent.toFixed(2)}%, at least ${THRESHOLDS[metric]}%`)
    if (!enough) process.exitCode = 1
  }
}
