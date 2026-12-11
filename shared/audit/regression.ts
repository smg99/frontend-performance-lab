import { z } from 'zod'

export type AuditFindingStatus = 'open' | 'recovered'

export interface AuditFinding {
  key: string
  audit: string
  rule: string
  location: string
  detail: string
  owner: string
}

export function auditFindingKey(
  finding: Pick<AuditFinding, 'audit' | 'rule' | 'location'>
): string {
  return `${finding.audit}:${finding.rule}:${finding.location}`
}

export interface ReconciledAuditFinding extends AuditFinding {
  status: AuditFindingStatus
}

export interface StoredAuditReport {
  findings: ReconciledAuditFinding[]
}

export interface AuditRegressionReport {
  findings: ReconciledAuditFinding[]
  summary: {
    active: number
    recovered: number
    added: number
  }
}

const auditFindingSchema = z
  .object({
    key: z.string().min(1),
    audit: z.string().min(1),
    rule: z.string().min(1),
    location: z.string().min(1),
    detail: z.string().min(1),
    owner: z.string().regex(/^@[A-Za-z0-9-]+$/)
  })
  .refine(finding => finding.key === auditFindingKey(finding), {
    message: 'audit finding key must match audit, rule, and location'
  })

const reconciledAuditFindingSchema = auditFindingSchema.extend({
  status: z.enum(['open', 'recovered'])
})

const storedAuditReportSchema = z.object({
  findings: z.array(reconciledAuditFindingSchema)
})

export function parseAuditFindings(input: unknown): AuditFinding[] {
  return z.array(auditFindingSchema).parse(input)
}

export function parseStoredAuditReport(input: unknown): StoredAuditReport {
  return storedAuditReportSchema.parse(input)
}

const buildReportSchema = z
  .object({
    passed: z.boolean(),
    failures: z.array(
      z.object({
        metric: z.enum([
          'javascriptBytes',
          'javascriptGzipBytes',
          'stylesheetBytes',
          'stylesheetGzipBytes'
        ]),
        actual: z.number().finite().nonnegative(),
        limit: z.number().finite().nonnegative()
      })
    )
  })
  .refine(report => report.passed === (report.failures.length === 0), {
    message: 'build audit pass state must match its failures'
  })

const accessibilityReportSchema = z
  .object({
    passed: z.boolean(),
    violations: z.array(
      z.object({
        path: z.string().min(1),
        rule: z.enum([
          'html-has-lang',
          'document-title',
          'landmark-main',
          'page-has-heading-one',
          'image-alt',
          'link-name',
          'button-name',
          'duplicate-id'
        ]),
        detail: z.string().min(1)
      })
    )
  })
  .refine(report => report.passed === (report.violations.length === 0), {
    message: 'accessibility audit pass state must match its violations'
  })

export function assertCompleteAuditSources(
  buildReportPath: string | undefined,
  accessibilityReportPath: string | undefined
): void {
  if ((buildReportPath === undefined) !== (accessibilityReportPath === undefined)) {
    throw new Error('build and accessibility reports must be provided together')
  }
}

export function collectAuditFindings(
  buildInput: unknown | null,
  accessibilityInput: unknown | null
): AuditFinding[] {
  const owner = '@smg99'
  const findings: AuditFinding[] = []
  const buildReport = buildInput === null ? null : buildReportSchema.parse(buildInput)
  const accessibilityReport =
    accessibilityInput === null ? null : accessibilityReportSchema.parse(accessibilityInput)

  for (const failure of buildReport?.failures ?? []) {
    const location = 'bundle'
    const key = auditFindingKey({
      audit: 'build-budget',
      rule: failure.metric,
      location
    })
    findings.push({
      key,
      audit: 'build-budget',
      rule: failure.metric,
      location,
      detail: `${buildMetricLabel(failure.metric)} measured ${failure.actual} bytes; configured limit is ${failure.limit} bytes.`,
      owner
    })
  }

  for (const violation of accessibilityReport?.violations ?? []) {
    const key = auditFindingKey({
      audit: 'accessibility',
      rule: violation.rule,
      location: violation.path
    })
    findings.push({
      key,
      audit: 'accessibility',
      rule: violation.rule,
      location: violation.path,
      detail: violation.detail,
      owner
    })
  }

  return findings.sort(compareFindings)
}

function buildMetricLabel(metric: string): string {
  if (metric === 'javascriptBytes') return 'JavaScript bundle'
  if (metric === 'javascriptGzipBytes') return 'JavaScript gzip bundle'
  if (metric === 'stylesheetBytes') return 'Stylesheet bundle'
  if (metric === 'stylesheetGzipBytes') return 'Stylesheet gzip bundle'
  return metric
}

export function reconcileAuditFindings(
  current: AuditFinding[],
  previous: StoredAuditReport | null
): AuditRegressionReport {
  const unique = new Map<string, AuditFinding>()
  for (const finding of current) {
    if (!unique.has(finding.key)) unique.set(finding.key, finding)
  }

  const previousByKey = new Map(
    (previous?.findings ?? [])
      .filter(finding => finding.status !== 'recovered')
      .map(finding => [finding.key, finding])
  )

  const findings: ReconciledAuditFinding[] = []
  let added = 0

  for (const finding of [...unique.values()].sort(compareFindings)) {
    if (!previousByKey.has(finding.key)) added += 1
    findings.push({ ...finding, status: 'open' })
  }

  let recovered = 0
  for (const finding of (previous?.findings ?? []).filter(item => item.status !== 'recovered')) {
    if (!unique.has(finding.key)) {
      recovered += 1
      findings.push({ ...finding, status: 'recovered' })
    }
  }

  findings.sort(compareFindings)
  const active = findings.filter(finding => finding.status === 'open').length

  return {
    findings,
    summary: { active, recovered, added }
  }
}

function compareFindings(left: AuditFinding, right: AuditFinding): number {
  return (
    left.audit.localeCompare(right.audit) ||
    left.rule.localeCompare(right.rule) ||
    left.location.localeCompare(right.location) ||
    left.key.localeCompare(right.key)
  )
}
