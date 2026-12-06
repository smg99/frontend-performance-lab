import { describe, expect, it } from 'vitest'
import {
  syncAuditRegressionIssues,
  type AuditRegressionIssueClient,
  type RegressionIssue
} from '../../autonomy/audit-regression-issues'
import type { ReconciledAuditFinding } from '../../shared/audit/regression'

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
  private nextNumber = 1

  async request<T>(method: 'GET' | 'POST' | 'PATCH', endpoint: string, body?: unknown): Promise<T> {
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
  it('creates an owned issue for a seeded regression and closes it after recovery', async () => {
    const client = new MemoryGitHubClient()

    const created = await syncAuditRegressionIssues(
      [finding],
      'smg99/frontend-performance-lab',
      client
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
    await syncAuditRegressionIssues([finding], 'smg99/frontend-performance-lab', client)

    const updated = await syncAuditRegressionIssues(
      [{ ...finding, detail: 'The bundle is now 3500000 bytes.' }],
      'smg99/frontend-performance-lab',
      client
    )

    expect(updated[0]).toMatchObject({ issueNumber: 1, action: 'updated' })
    expect(client.issues).toHaveLength(1)
    expect(client.issues[0].body).toContain('The bundle is now 3500000 bytes.')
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
})
