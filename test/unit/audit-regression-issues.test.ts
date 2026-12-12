import { describe, expect, it } from 'vitest'
import {
  assertAuditReportCommit,
  syncAuditRegressionIssues,
  type AuditRegressionIssueClient,
  type RegressionIssue
} from '../../autonomy/audit-regression-issues'
import {
  collectAuditFindings,
  reconcileAuditFindings,
  type ReconciledAuditFinding
} from '../../shared/audit/regression'

const finding: ReconciledAuditFinding = {
  key: 'build-budget:javascriptBytes:_nuxt',
  audit: 'build-budget',
  rule: 'javascriptBytes',
  location: '_nuxt',
  detail: 'JavaScript bundle measured 3000000 bytes; configured limit is 2000000 bytes.',
  owner: '@smg99',
  status: 'open'
}

class MemoryGitHubClient implements AuditRegressionIssueClient {
  issues: RegressionIssue[] = []
  searchTotalCount: number | undefined
  requests = 0
  private nextNumber = 1

  async request<T>(method: 'GET' | 'POST' | 'PATCH', endpoint: string, body?: unknown): Promise<T> {
    this.requests += 1
    if (method === 'GET') {
      const query = new URLSearchParams(endpoint.split('?')[1])
      const searchTerm = query.get('q')?.split(' in:body "')[1]?.replace(/"$/, '')
      const items = this.issues.filter(
        issue => searchTerm !== undefined && issue.body.includes(searchTerm)
      )
      return { total_count: this.searchTotalCount ?? items.length, items } as T
    }

    if (method === 'POST') {
      const payload = body as { title: string; body: string; assignees: string[] }
      const issue = {
        title: payload.title,
        body: payload.body,
        assignees: payload.assignees.map(login => ({ login })),
        number: this.nextNumber++,
        html_url: `https://github.com/smg99/frontend-performance-lab/issues/${this.nextNumber - 1}`,
        state: 'open'
      }
      this.issues.push(issue)
      return issue as T
    }

    const number = Number(endpoint.split('/').at(-1))
    const issue = this.issues.find(item => item.number === number)
    if (!issue) throw new Error(`Unknown issue ${number}`)
    const patch = body as {
      title: string
      body: string
      state: 'open' | 'closed'
      assignees: string[]
    }
    Object.assign(issue, {
      ...patch,
      assignees: patch.assignees.map(login => ({ login }))
    })
    return issue as T
  }
}

describe('audit regression issue synchronization', () => {
  it('requires the regression report commit to match the triggering CI run', () => {
    const commit = 'a'.repeat(40)

    expect(() =>
      assertAuditReportCommit({ environment: { commit, node: 'v22.0.0' }, findings: [] }, commit)
    ).not.toThrow()
    expect(() =>
      assertAuditReportCommit({ environment: { commit: 'b'.repeat(40) } }, commit)
    ).toThrow('does not match triggering CI commit')
    expect(() => assertAuditReportCommit({ findings: [] }, commit)).toThrow(
      'must contain a valid environment.commit'
    )
    expect(() => assertAuditReportCommit({ environment: { commit: null } }, commit)).toThrow(
      'must contain a valid environment.commit'
    )
    expect(() => assertAuditReportCommit({ environment: { commit } }, 'not-a-commit')).toThrow(
      'invalid expected audit report commit'
    )
  })

  it('creates, recovers, and reopens one issue across reconciled audit reports', async () => {
    const client = new MemoryGitHubClient()
    const failingBuild = {
      passed: false,
      failures: [{ metric: 'javascriptBytes', actual: 3000000, limit: 2000000 }]
    }
    const healthyBuild = { passed: true, failures: [] }
    const healthyAccessibility = { passed: true, violations: [] }
    const seededReport = reconcileAuditFindings(
      collectAuditFindings(failingBuild, healthyAccessibility),
      null
    )

    expect(seededReport.summary).toEqual({ active: 1, recovered: 0, added: 1 })

    const created = await syncAuditRegressionIssues(
      seededReport.findings,
      'smg99/frontend-performance-lab',
      client
    )
    expect(created.map(result => result.action)).toEqual(['created'])
    expect(client.issues).toHaveLength(1)
    expect(client.issues[0]).toMatchObject({
      assignees: [{ login: 'smg99' }],
      state: 'open'
    })

    const recoveredReport = reconcileAuditFindings(
      collectAuditFindings(healthyBuild, healthyAccessibility),
      seededReport
    )
    expect(recoveredReport.summary).toEqual({ active: 0, recovered: 1, added: 0 })

    const closed = await syncAuditRegressionIssues(
      recoveredReport.findings,
      'smg99/frontend-performance-lab',
      client
    )
    expect(closed.map(result => result.action)).toEqual(['closed'])
    expect(client.issues).toHaveLength(1)
    expect(client.issues[0]).toMatchObject({
      state: 'closed',
      body: expect.stringContaining('**Status:** recovered')
    })

    const recurringReport = reconcileAuditFindings(
      collectAuditFindings(failingBuild, healthyAccessibility),
      recoveredReport
    )
    const reopened = await syncAuditRegressionIssues(
      recurringReport.findings,
      'smg99/frontend-performance-lab',
      client
    )

    expect(reopened.map(result => result.action)).toEqual(['reopened'])
    expect(reopened[0].issueNumber).toBe(created[0].issueNumber)
    expect(client.issues).toHaveLength(1)
    expect(client.issues[0].state).toBe('open')
  })

  it('creates an owned issue for a seeded regression and closes it after recovery', async () => {
    const client = new MemoryGitHubClient()
    const commit = 'a'.repeat(40)

    const created = await syncAuditRegressionIssues(
      [finding],
      'smg99/frontend-performance-lab',
      client,
      { commit }
    )

    expect(created).toEqual([
      {
        key: finding.key,
        issueNumber: 1,
        issueUrl: 'https://github.com/smg99/frontend-performance-lab/issues/1',
        action: 'created'
      }
    ])
    expect(client.issues[0]).toMatchObject({
      title: 'FPL audit regression: build-budget/javascriptBytes (_nuxt)',
      body: expect.stringContaining('JavaScript bundle measured 3000000 bytes'),
      assignees: [{ login: 'smg99' }],
      state: 'open'
    })
    expect(client.issues[0].body).toContain(
      `**Source commit:** <a href="https://github.com/smg99/frontend-performance-lab/commit/${commit}"><code>${commit}</code></a>`
    )

    const recovered = await syncAuditRegressionIssues(
      [{ ...finding, status: 'recovered' }],
      'smg99/frontend-performance-lab',
      client
    )

    expect(recovered).toEqual([
      {
        key: finding.key,
        issueNumber: 1,
        issueUrl: 'https://github.com/smg99/frontend-performance-lab/issues/1',
        action: 'closed'
      }
    ])
    expect(client.issues[0].state).toBe('closed')
    expect(client.issues[0].body).toContain('**Status:** recovered')
  })

  it('reuses an existing open issue instead of creating duplicates on retry', async () => {
    const client = new MemoryGitHubClient()

    await syncAuditRegressionIssues([finding], 'smg99/frontend-performance-lab', client)
    const retry = await syncAuditRegressionIssues(
      [finding],
      'smg99/frontend-performance-lab',
      client
    )

    expect(client.issues).toHaveLength(1)
    expect(retry).toEqual([])
  })

  it('reopens the same issue when a recovered regression returns', async () => {
    const client = new MemoryGitHubClient()

    await syncAuditRegressionIssues([finding], 'smg99/frontend-performance-lab', client)
    await syncAuditRegressionIssues(
      [{ ...finding, status: 'recovered' }],
      'smg99/frontend-performance-lab',
      client
    )
    const reopened = await syncAuditRegressionIssues(
      [{ ...finding, detail: 'The bundle is still over budget.', status: 'open' }],
      'smg99/frontend-performance-lab',
      client
    )

    expect(reopened[0]).toMatchObject({ issueNumber: 1, action: 'reopened' })
    expect(client.issues).toHaveLength(1)
    expect(client.issues[0].state).toBe('open')
    expect(client.issues[0].body).toContain('The bundle is still over budget.')
  })

  it('updates the existing issue when an open finding changes', async () => {
    const client = new MemoryGitHubClient()
    const firstCommit = 'a'.repeat(40)
    const latestCommit = 'b'.repeat(40)
    await syncAuditRegressionIssues([finding], 'smg99/frontend-performance-lab', client, {
      commit: firstCommit
    })

    const updated = await syncAuditRegressionIssues(
      [{ ...finding, detail: 'The bundle is now 3500000 bytes.' }],
      'smg99/frontend-performance-lab',
      client,
      { commit: latestCommit }
    )

    expect(updated[0]).toMatchObject({ issueNumber: 1, action: 'updated' })
    expect(client.issues).toHaveLength(1)
    expect(client.issues[0].body).toContain('The bundle is now 3500000 bytes.')
    expect(client.issues[0].body).not.toContain(firstCommit)
    expect(client.issues[0].body).toContain(latestCommit)
  })

  it('fails closed when multiple issues carry the same regression identity', async () => {
    const client = new MemoryGitHubClient()
    await syncAuditRegressionIssues([finding], 'smg99/frontend-performance-lab', client)
    client.issues.push({
      ...client.issues[0],
      number: 2,
      html_url: 'https://github.com/smg99/frontend-performance-lab/issues/2'
    })

    await expect(
      syncAuditRegressionIssues([finding], 'smg99/frontend-performance-lab', client)
    ).rejects.toThrow('multiple GitHub issues match audit regression key')

    expect(client.issues).toHaveLength(2)
    expect(client.issues.every(issue => issue.state === 'open')).toBe(true)
  })

  it('does not publish when GitHub search reports a truncated result set', async () => {
    const client = new MemoryGitHubClient()
    client.searchTotalCount = 101

    await expect(
      syncAuditRegressionIssues([finding], 'smg99/frontend-performance-lab', client)
    ).rejects.toThrow('GitHub issue search returned an incomplete result')

    expect(client.issues).toHaveLength(0)
  })

  it('rejects malformed source commits before searching or publishing', async () => {
    const client = new MemoryGitHubClient()

    await expect(
      syncAuditRegressionIssues([finding], 'smg99/frontend-performance-lab', client, {
        commit: 'not-a-commit'
      })
    ).rejects.toThrow('invalid audit report commit')

    expect(client.issues).toHaveLength(0)
  })

  it('rejects inconsistent finding identities before searching or publishing', async () => {
    const client = new MemoryGitHubClient()

    await expect(
      syncAuditRegressionIssues(
        [{ ...finding, key: 'build-budget:stylesheetBytes:bundle' }],
        'smg99/frontend-performance-lab',
        client
      )
    ).rejects.toThrow('audit finding key must match audit, rule, and location')

    expect(client.requests).toBe(0)
    expect(client.issues).toHaveLength(0)
  })
})
