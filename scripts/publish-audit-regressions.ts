import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import {
  syncAuditRegressionIssues,
  type AuditRegressionIssueClient
} from '../autonomy/audit-regression-issues'

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : undefined
}

const reportPath = argument('--report') ?? '.fpl/audit-regression-report.json'
const repository = process.env.GITHUB_REPOSITORY
if (!repository) {
  console.error('Audit regression issue sync failed: GITHUB_REPOSITORY is required.')
  process.exit(1)
}

const client: AuditRegressionIssueClient = {
  request: async <T>(method: 'GET' | 'POST' | 'PATCH', endpoint: string, body?: unknown) => {
    const args = ['api', '--method', method, endpoint]
    const input = body === undefined ? undefined : `${JSON.stringify(body)}\n`
    if (input !== undefined) args.push('--input', '-')
    return JSON.parse(
      execFileSync('gh', args, {
        encoding: 'utf8',
        input,
        maxBuffer: 10 * 1024 * 1024
      })
    ) as T
  }
}

try {
  const report: unknown = JSON.parse(await readFile(reportPath, 'utf8'))
  if (!report || typeof report !== 'object' || !('findings' in report))
    throw new Error('audit regression report must contain findings')

  let commit: string | null | undefined
  if ('environment' in report) {
    const environment = report.environment
    if (!environment || typeof environment !== 'object' || Array.isArray(environment))
      throw new Error('audit regression report environment must be an object')
    if ('commit' in environment) {
      if (environment.commit !== null && typeof environment.commit !== 'string')
        throw new Error('audit regression report commit must be a string or null')
      commit = environment.commit
    }
  }

  const results = await syncAuditRegressionIssues(report.findings, repository, client, { commit })
  const counts = results.reduce<Record<string, number>>((summary, result) => {
    summary[result.action] = (summary[result.action] ?? 0) + 1
    return summary
  }, {})
  console.log(
    `Audit regression issues synchronized: ${
      Object.entries(counts)
        .map(([action, count]) => `${count} ${action}`)
        .join(', ') || 'no issue changes'
    }.`
  )
} catch (error) {
  console.error(
    `Audit regression issue sync failed: ${error instanceof Error ? error.message : String(error)}`
  )
  process.exit(1)
}
