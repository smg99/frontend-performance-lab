import { describe, expect, it } from 'vitest'
import {
  assertCompleteAuditSources,
  collectAuditFindings,
  parseAuditFindings,
  parseStoredAuditReport,
  reconcileAuditFindings,
  type AuditFinding,
  type StoredAuditReport
} from '../../shared/audit/regression'

const buildFinding: AuditFinding = {
  key: 'build-budget:javascriptBytes:_nuxt',
  audit: 'build-budget',
  rule: 'javascriptBytes',
  location: '_nuxt',
  detail: 'JavaScript bundle exceeded its configured budget.',
  owner: '@smg99'
}

const accessibilityFinding: AuditFinding = {
  key: 'accessibility:document-title:/broken',
  audit: 'accessibility',
  rule: 'document-title',
  location: '/broken',
  detail: 'The document must include a non-empty title.',
  owner: '@smg99'
}

describe('audit regression reconciliation', () => {
  it('validates current findings before reconciliation', () => {
    expect(parseAuditFindings([buildFinding])).toEqual([buildFinding])
    expect(() => parseAuditFindings([{ ...buildFinding, owner: '' }])).toThrow()
    expect(() =>
      parseAuditFindings([{ ...buildFinding, key: 'build-budget:stylesheetBytes:bundle' }])
    ).toThrow()
    expect(() => parseAuditFindings({ findings: [buildFinding] })).toThrow()
  })

  it('validates restored findings and status before reconciliation', () => {
    const previous: StoredAuditReport = {
      findings: [{ ...buildFinding, status: 'open' }]
    }

    expect(parseStoredAuditReport(previous)).toEqual(previous)
    expect(() =>
      parseStoredAuditReport({ findings: [{ ...buildFinding, status: 'unknown' }] })
    ).toThrow()
    expect(() =>
      parseStoredAuditReport({
        findings: [{ ...buildFinding, key: 'build-budget:stylesheetBytes:bundle', status: 'open' }]
      })
    ).toThrow()
    expect(() => parseStoredAuditReport({ findings: [{ key: buildFinding.key }] })).toThrow()
    expect(() => parseStoredAuditReport({ findings: {} })).toThrow()
  })

  it('requires both audit reports when building a complete regression snapshot', () => {
    expect(() => assertCompleteAuditSources('build.json', undefined)).toThrow(
      'build and accessibility reports must be provided together'
    )
    expect(() => assertCompleteAuditSources(undefined, 'accessibility.json')).toThrow(
      'build and accessibility reports must be provided together'
    )
    expect(() => assertCompleteAuditSources('build.json', 'accessibility.json')).not.toThrow()
    expect(() => assertCompleteAuditSources(undefined, undefined)).not.toThrow()
  })

  it('collects owned actionable findings from build and accessibility reports', () => {
    const findings = collectAuditFindings(
      {
        passed: false,
        failures: [{ metric: 'javascriptBytes', actual: 3000000, limit: 2000000 }]
      },
      {
        passed: false,
        violations: [
          {
            path: '/broken',
            rule: 'document-title',
            detail: 'The document must include a non-empty title.'
          }
        ]
      }
    )

    expect(findings).toEqual([
      {
        key: 'accessibility:document-title:/broken',
        audit: 'accessibility',
        rule: 'document-title',
        location: '/broken',
        detail: 'The document must include a non-empty title.',
        owner: '@smg99'
      },
      {
        key: 'build-budget:javascriptBytes:bundle',
        audit: 'build-budget',
        rule: 'javascriptBytes',
        location: 'bundle',
        detail: 'JavaScript bundle measured 3000000 bytes; configured limit is 2000000 bytes.',
        owner: '@smg99'
      }
    ])
  })

  it('rejects an incomplete failed build report instead of treating it as recovered', () => {
    expect(() => collectAuditFindings({ passed: false }, null)).toThrow()
  })

  it('rejects an incomplete failed accessibility report instead of treating it as recovered', () => {
    expect(() => collectAuditFindings(null, { passed: false })).toThrow()
  })

  it('rejects a build report whose pass state disagrees with its failures', () => {
    expect(() => collectAuditFindings({ passed: false, failures: [] }, null)).toThrow()
  })

  it('rejects an accessibility report whose pass state disagrees with its violations', () => {
    expect(() =>
      collectAuditFindings(null, {
        passed: true,
        violations: [{ path: '/broken', rule: 'document-title', detail: 'Missing title.' }]
      })
    ).toThrow()
  })

  it('deduplicates seeded findings and marks them open', () => {
    const report = reconcileAuditFindings([buildFinding, buildFinding], null)

    expect(report.summary).toEqual({ active: 1, recovered: 0, added: 1 })
    expect(report.findings).toEqual([{ ...buildFinding, status: 'open' }])
  })

  it('reuses an existing open finding and does not create noise', () => {
    const previous: StoredAuditReport = {
      findings: [{ ...buildFinding, status: 'open' }]
    }

    const report = reconcileAuditFindings([buildFinding], previous)

    expect(report.summary).toEqual({ active: 1, recovered: 0, added: 0 })
    expect(report.findings[0].status).toBe('open')
  })

  it('recovers findings that disappear and keeps the recovered finding actionable history', () => {
    const previous: StoredAuditReport = {
      findings: [
        { ...buildFinding, status: 'open' },
        { ...accessibilityFinding, status: 'open' }
      ]
    }

    const report = reconcileAuditFindings([buildFinding], previous)

    expect(report.summary).toEqual({ active: 1, recovered: 1, added: 0 })
    expect(report.findings.find(finding => finding.key === buildFinding.key)?.status).toBe('open')
    expect(report.findings.find(finding => finding.key === accessibilityFinding.key)?.status).toBe(
      'recovered'
    )
  })

  it('sorts findings deterministically by audit, rule and location', () => {
    const report = reconcileAuditFindings([buildFinding, accessibilityFinding], null)

    expect(report.findings.map(finding => finding.key)).toEqual([
      'accessibility:document-title:/broken',
      'build-budget:javascriptBytes:_nuxt'
    ])
  })
})
