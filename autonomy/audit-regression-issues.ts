import { createHash } from 'node:crypto'
import { z } from 'zod'
import { auditFindingKey, type ReconciledAuditFinding } from '../shared/audit/regression'

const findingSchema = z
  .strictObject({
    key: z.string().min(1),
    audit: z.string().min(1),
    rule: z.string().min(1),
    location: z.string().min(1),
    detail: z.string().min(1),
    owner: z.string().regex(/^@[A-Za-z0-9-]+$/),
    status: z.enum(['open', 'recovered'])
  })
  .refine(finding => finding.key === auditFindingKey(finding), {
    message: 'audit finding key must match audit, rule, and location'
  })

const issueSchema = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  body: z.string(),
  html_url: z.string().url(),
  state: z.enum(['open', 'closed']),
  assignees: z.array(z.object({ login: z.string() }))
})

const searchResultSchema = z.object({
  total_count: z.number().int().nonnegative(),
  items: z.array(issueSchema)
})

const commitSchema = z.string().regex(/^[a-f\d]{40}$/i)
const reportCommitSchema = z
  .object({
    environment: z
      .object({
        commit: commitSchema
      })
      .passthrough()
  })
  .passthrough()

export type RegressionIssue = z.infer<typeof issueSchema>

export interface AuditRegressionIssueClient {
  request<T>(method: 'GET' | 'POST' | 'PATCH', endpoint: string, body?: unknown): Promise<T>
}

export interface SyncedRegressionIssue {
  key: string
  issueNumber: number
  issueUrl: string
  action: 'created' | 'updated' | 'reopened' | 'closed'
}

export interface AuditRegressionIssueContext {
  commit?: string | null
}

export function assertAuditReportCommit(report: unknown, expectedCommit: string): void {
  if (!commitSchema.safeParse(expectedCommit).success)
    throw new Error('invalid expected audit report commit')

  const parsedReport = reportCommitSchema.safeParse(report)
  if (!parsedReport.success)
    throw new Error('audit regression report must contain a valid environment.commit')
  if (parsedReport.data.environment.commit.toLowerCase() !== expectedCommit.toLowerCase())
    throw new Error('audit regression report commit does not match triggering CI commit')
}

interface IssueOperation {
  finding: ReconciledAuditFinding
  existing: RegressionIssue | undefined
  action: SyncedRegressionIssue['action'] | undefined
}

export async function syncAuditRegressionIssues(
  untrustedFindings: unknown,
  repository: string,
  client: AuditRegressionIssueClient,
  context: AuditRegressionIssueContext = {}
): Promise<SyncedRegressionIssue[]> {
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository))
    throw new Error(`invalid repository name: ${repository}`)
  if (context.commit != null && !/^[a-f\d]{40}$/i.test(context.commit))
    throw new Error('invalid audit report commit')

  const findings = z.array(findingSchema).parse(untrustedFindings)
  const keys = new Set<string>()
  for (const finding of findings) {
    if (keys.has(finding.key)) throw new Error(`duplicate audit regression key: ${finding.key}`)
    keys.add(finding.key)
  }

  const operations: IssueOperation[] = []
  for (const finding of findings) {
    const marker = markerFor(finding.key)
    const query = encodeURIComponent(
      `repo:${repository} is:issue in:body "fpl-audit-regression-id: ${marker}"`
    )
    const search = searchResultSchema.parse(
      await client.request('GET', `search/issues?q=${query}&per_page=100`)
    )
    if (search.total_count > search.items.length)
      throw new Error('GitHub issue search returned an incomplete result')
    const matches = search.items.filter(issue => issue.body.includes(issueMarker(marker)))
    if (matches.length > 1)
      throw new Error(`multiple GitHub issues match audit regression key: ${finding.key}`)

    const existing = matches[0]
    let action: IssueOperation['action']
    if (finding.status === 'open') {
      if (!existing) action = 'created'
      else if (existing.state === 'closed') action = 'reopened'
      else if (needsUpdate(existing, finding, repository, context.commit)) action = 'updated'
    } else if (existing?.state === 'open') {
      action = 'closed'
    }

    operations.push({ finding, existing, action })
  }

  const results: SyncedRegressionIssue[] = []
  for (const { finding, existing, action } of operations) {
    if (!action) continue

    const content = issueContent(finding, repository, context.commit)
    let issue: RegressionIssue
    if (action === 'created') {
      issue = issueSchema.parse(
        await client.request('POST', `repos/${repository}/issues`, {
          title: content.title,
          body: content.body,
          assignees: [finding.owner.slice(1)]
        })
      )
    } else {
      if (!existing) throw new Error(`cannot ${action} missing audit regression issue`)
      const state = action === 'closed' ? 'closed' : 'open'
      issue = issueSchema.parse(
        await client.request('PATCH', `repos/${repository}/issues/${existing.number}`, {
          title: content.title,
          body: content.body,
          state,
          assignees: [finding.owner.slice(1)]
        })
      )
    }
    results.push({
      key: finding.key,
      issueNumber: issue.number,
      issueUrl: issue.html_url,
      action
    })
  }

  return results
}

function needsUpdate(
  issue: RegressionIssue,
  finding: ReconciledAuditFinding,
  repository: string,
  commit: string | null | undefined
): boolean {
  const content = issueContent(finding, repository, commit)
  return (
    issue.title !== content.title ||
    issue.body !== content.body ||
    !issue.assignees.some(assignee => assignee.login === finding.owner.slice(1))
  )
}

function issueContent(
  finding: ReconciledAuditFinding,
  repository: string,
  commit: string | null | undefined
): { title: string; body: string } {
  const title = singleLine(
    `FPL audit regression: ${finding.audit}/${finding.rule} (${finding.location})`
  ).slice(0, 240)
  const marker = issueMarker(markerFor(finding.key))
  const body = [
    marker,
    '',
    '## FPL audit regression',
    '',
    `- **Status:** ${finding.status}`,
    `- **Owner:** ${escapeHtml(finding.owner)}`,
    `- **Audit:** <code>${escapeHtml(finding.audit)}</code>`,
    `- **Rule:** <code>${escapeHtml(finding.rule)}</code>`,
    `- **Location:** <code>${escapeHtml(finding.location)}</code>`,
    ...(commit
      ? [
          `- **Source commit:** <a href="https://github.com/${repository}/commit/${commit}"><code>${commit}</code></a>`
        ]
      : []),
    '',
    '### Finding',
    '',
    `<blockquote>${escapeHtml(singleLine(finding.detail))}</blockquote>`,
    ''
  ].join('\n')
  return { title, body }
}

function markerFor(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}

function issueMarker(marker: string): string {
  return `<!-- fpl-audit-regression-id: ${marker} -->`
}

function singleLine(value: string): string {
  return value
    .replaceAll('\n', ' ')
    .replaceAll('\r', ' ')
    .replaceAll('\t', ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function escapeHtml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}
