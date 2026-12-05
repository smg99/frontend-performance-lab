export type AuditFindingStatus = 'open' | 'recovered'

export interface AuditFinding {
  key: string
  audit: string
  rule: string
  location: string
  detail: string
  owner: string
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

interface BuildReport {
  passed: boolean
  failures?: Array<{ metric: string; actual: number; limit: number }>
}

interface AccessibilityReport {
  passed: boolean
  violations?: Array<{ path: string; rule: string; detail: string }>
}

export function collectAuditFindings(
  buildReport: BuildReport | null,
  accessibilityReport: AccessibilityReport | null
): AuditFinding[] {
  const owner = '@smg99'
  const findings: AuditFinding[] = []

  for (const failure of buildReport?.failures ?? []) {
    const location = 'bundle'
    const key = `build-budget:${failure.metric}:${location}`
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
    const key = `accessibility:${violation.rule}:${violation.path}`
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
