import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import type { AnalyzerContext } from '../shared/schemas/analyzer'
import {
  runAnalyzerBenchmark,
  type AnalyzerBenchmarkCase
} from '../shared/audit/analyzer-benchmark'
import { getConfiguredEngine } from '../shared/utils/analyzer/rules/index'

interface FixtureExpectation {
  context: Pick<AnalyzerContext, 'filename' | 'language' | 'framework'>
}

const fixtureRoot = resolve('shared/utils/analyzer/test-fixtures')
const outputArgument = process.argv.indexOf('--out')
const outputPath =
  outputArgument >= 0 ? process.argv[outputArgument + 1] : '.fpl/analyzer-benchmark-report.json'

if (!outputPath || outputPath.startsWith('--')) {
  console.error('Analyzer benchmark failed: --out must be followed by a report path.')
  process.exit(1)
}

async function loadCases(): Promise<AnalyzerBenchmarkCase[]> {
  const categories = (await readdir(fixtureRoot, { withFileTypes: true }))
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort()
  const cases: AnalyzerBenchmarkCase[] = []

  for (const category of categories) {
    const categoryPath = join(fixtureRoot, category)
    const fixtures = (await readdir(categoryPath, { withFileTypes: true }))
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name)
      .sort()

    for (const fixture of fixtures) {
      const fixturePath = join(categoryPath, fixture)
      const files = (await readdir(fixturePath)).sort()
      const sourceFile = files.find(file => file.startsWith('source.'))
      if (!sourceFile || !files.includes('expected-report.json')) {
        throw new Error(`Analyzer fixture is incomplete: ${relative(fixtureRoot, fixturePath)}`)
      }

      const [code, expectationText] = await Promise.all([
        readFile(join(fixturePath, sourceFile), 'utf8'),
        readFile(join(fixturePath, 'expected-report.json'), 'utf8')
      ])
      const expectation = JSON.parse(expectationText) as FixtureExpectation
      cases.push({
        id: relative(fixtureRoot, fixturePath),
        inputBytes: Buffer.byteLength(code),
        context: {
          filename: expectation.context.filename,
          language: expectation.context.language,
          framework: expectation.context.framework,
          code
        }
      })
    }
  }

  if (cases.length === 0) throw new Error(`No analyzer fixtures found under ${fixtureRoot}.`)
  return cases
}

try {
  const cases = await loadCases()
  const engine = getConfiguredEngine()
  const benchmark = runAnalyzerBenchmark(cases, context => {
    const report = engine.analyze([context])
    return { warnings: report.warnings }
  })
  const report = {
    generatedAt: new Date().toISOString(),
    environment: {
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      ci: Boolean(process.env.CI),
      commit: process.env.GITHUB_SHA ?? null
    },
    scope: 'Registered analyzer fixtures; observed measurements only, with no certified threshold.',
    ...benchmark
  }

  await mkdir(dirname(outputPath), { recursive: true })
  await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
  console.log(
    `Analyzer benchmark: ${report.sampleCount} measured runs across ${cases.length} fixtures; ` +
      `p50 ${report.latencyMs.p50.toFixed(2)} ms, p95 ${report.latencyMs.p95.toFixed(2)} ms, ` +
      `${report.crashedSamples} crashes.`
  )

  if (report.crashedSamples > 0) process.exitCode = 1
} catch (error) {
  console.error(
    `Analyzer benchmark failed: ${error instanceof Error ? error.message : String(error)}`
  )
  process.exitCode = 1
}
