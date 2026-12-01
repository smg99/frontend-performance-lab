import { describe, expect, it } from 'vitest'
import { runAnalyzerBenchmark } from '../../shared/audit/analyzer-benchmark'

function benchmarkCase(id: string, inputBytes: number) {
  return {
    id,
    inputBytes,
    context: { filename: `${id}.js`, code: 'a', language: 'js', framework: 'vanilla' }
  }
}

describe('analyzer benchmark', () => {
  it('reports per-case and aggregate latency percentiles from measured runs', () => {
    const times = [0, 1, 1, 4, 4, 7, 7, 15]
    let timeIndex = 0

    const report = runAnalyzerBenchmark(
      [benchmarkCase('small', 10), benchmarkCase('large', 20)],
      () => ({}),
      { iterations: 2, now: () => times[timeIndex++] }
    )

    expect(report).toMatchObject({
      iterations: 2,
      sampleCount: 4,
      crashedSamples: 0,
      crashRate: 0,
      latencyMs: { p50: 3, p95: 8, max: 8 },
      cases: [
        {
          id: 'large',
          inputBytes: 20,
          samples: 2,
          crashes: 0,
          crashRate: 0,
          latencyMs: { p50: 1, p95: 3, max: 3 },
          failures: []
        },
        {
          id: 'small',
          inputBytes: 10,
          samples: 2,
          crashes: 0,
          crashRate: 0,
          latencyMs: { p50: 3, p95: 8, max: 8 },
          failures: []
        }
      ]
    })
  })

  it('counts thrown calls and analyzer rule-failure warnings as crashes', () => {
    let call = 0

    const report = runAnalyzerBenchmark(
      [benchmarkCase('failure-case', 1)],
      () => {
        call += 1
        if (call === 1) throw new Error('unexpected analyzer failure')
        return { warnings: ['Rule execution failed: test rule crashed'] }
      },
      { iterations: 2, now: () => 0 }
    )

    expect(report).toMatchObject({
      sampleCount: 2,
      crashedSamples: 2,
      crashRate: 1,
      cases: [
        {
          id: 'failure-case',
          crashes: 2,
          crashRate: 1,
          failures: ['unexpected analyzer failure', 'Rule execution failed: test rule crashed']
        }
      ]
    })
  })

  it('rejects empty cases, duplicate IDs and invalid iteration counts', () => {
    const execute = () => ({})
    const emptyIdCase = benchmarkCase(' ', 0)
    const invalidSizeCase = benchmarkCase('invalid-size', Number.NaN)

    expect(() => runAnalyzerBenchmark([], execute)).toThrow('at least one case')
    expect(() => runAnalyzerBenchmark([emptyIdCase], execute)).toThrow('IDs cannot be empty')
    expect(() => runAnalyzerBenchmark([invalidSizeCase], execute)).toThrow(
      'finite and non-negative'
    )
    expect(() =>
      runAnalyzerBenchmark([benchmarkCase('same', 0), benchmarkCase('same', 0)], execute)
    ).toThrow('unique')
    expect(() =>
      runAnalyzerBenchmark([benchmarkCase('case', 0)], execute, { iterations: 0 })
    ).toThrow('positive integer')
  })

  it('rejects a clock that moves backwards', () => {
    const times = [1, 0]
    let timeIndex = 0

    expect(() =>
      runAnalyzerBenchmark([benchmarkCase('case', 0)], () => ({}), {
        iterations: 1,
        now: () => times[timeIndex++]
      })
    ).toThrow('finite, monotonic values')
  })
})
