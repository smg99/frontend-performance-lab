import type { AnalyzerContext } from '../schemas/analyzer'

export interface AnalyzerBenchmarkCase {
  id: string
  inputBytes: number
  context: AnalyzerContext
}

export interface AnalyzerBenchmarkResult {
  warnings?: string[]
}

export interface AnalyzerBenchmarkCaseReport {
  id: string
  inputBytes: number
  samples: number
  crashes: number
  crashRate: number
  latencyMs: AnalyzerLatencySummary
  failures: string[]
}

export interface AnalyzerLatencySummary {
  p50: number
  p95: number
  max: number
}

export interface AnalyzerBenchmarkReport {
  iterations: number
  sampleCount: number
  crashedSamples: number
  crashRate: number
  latencyMs: AnalyzerLatencySummary
  cases: AnalyzerBenchmarkCaseReport[]
}

interface AnalyzerBenchmarkOptions {
  iterations?: number
  now?: () => number
}

const RULE_FAILURE_WARNING_PREFIX = 'Rule execution failed:'

export function runAnalyzerBenchmark(
  cases: AnalyzerBenchmarkCase[],
  execute: (context: AnalyzerContext) => AnalyzerBenchmarkResult,
  options: AnalyzerBenchmarkOptions = {}
): AnalyzerBenchmarkReport {
  const iterations = options.iterations ?? 5
  const now = options.now ?? (() => performance.now())

  if (!Number.isInteger(iterations) || iterations < 1) {
    throw new RangeError('Analyzer benchmark iterations must be a positive integer.')
  }
  if (cases.length === 0) throw new RangeError('Analyzer benchmark requires at least one case.')

  const ids = new Set<string>()
  for (const benchmarkCase of cases) {
    if (!benchmarkCase.id.trim())
      throw new TypeError('Analyzer benchmark case IDs cannot be empty.')
    if (ids.has(benchmarkCase.id))
      throw new TypeError('Analyzer benchmark case IDs must be unique.')
    if (!Number.isFinite(benchmarkCase.inputBytes) || benchmarkCase.inputBytes < 0) {
      throw new RangeError('Analyzer benchmark input sizes must be finite and non-negative.')
    }
    ids.add(benchmarkCase.id)
  }

  const allLatencies: number[] = []
  const reports = [...cases]
    .sort((left, right) => left.id.localeCompare(right.id))
    .map(benchmarkCase => {
      const latencies: number[] = []
      const failures: string[] = []
      let crashes = 0

      for (let iteration = 0; iteration < iterations; iteration += 1) {
        const startedAt = now()
        let warnings: string[] = []
        let failure: string | undefined

        try {
          warnings =
            execute({ ...benchmarkCase.context }).warnings?.filter(warning =>
              warning.startsWith(RULE_FAILURE_WARNING_PREFIX)
            ) ?? []
        } catch (error) {
          failure = error instanceof Error ? error.message : String(error)
        }

        const elapsed = now() - startedAt
        if (!Number.isFinite(elapsed) || elapsed < 0) {
          throw new RangeError('Analyzer benchmark clock must produce finite, monotonic values.')
        }
        latencies.push(elapsed)
        allLatencies.push(elapsed)

        if (failure !== undefined || warnings.length > 0) {
          crashes += 1
          failures.push(failure ?? warnings.join('; '))
        }
      }

      return {
        id: benchmarkCase.id,
        inputBytes: benchmarkCase.inputBytes,
        samples: iterations,
        crashes,
        crashRate: crashes / iterations,
        latencyMs: summarizeLatencies(latencies),
        failures
      }
    })

  const totalSamples = cases.length * iterations

  return {
    iterations,
    sampleCount: totalSamples,
    crashedSamples: reports.reduce((total, report) => total + report.crashes, 0),
    crashRate: reports.reduce((total, report) => total + report.crashes, 0) / totalSamples,
    latencyMs: summarizeLatencies(allLatencies),
    cases: reports
  }
}

function summarizeLatencies(latencies: number[]): AnalyzerLatencySummary {
  const sorted = [...latencies].sort((left, right) => left - right)
  if (sorted.length === 0) throw new RangeError('Analyzer benchmark requires measured samples.')

  return {
    p50: sorted[Math.ceil(sorted.length * 0.5) - 1],
    p95: sorted[Math.ceil(sorted.length * 0.95) - 1],
    max: sorted[sorted.length - 1]
  }
}
