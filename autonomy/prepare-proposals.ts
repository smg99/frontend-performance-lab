import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { z } from 'zod'
import { discoveryCandidateSchema } from './discovery'
import {
  createDraftPullRequestsFromAuthoredDrafts,
  generateProposalDraft,
  type DraftPullRequestPayload,
  type ProposalContext
} from './proposals'

const discoveryReportSchema = z.object({
  candidates: z.array(discoveryCandidateSchema)
})

export function prepareProposalPayloads(
  outputDirectory: string,
  context: ProposalContext,
  options: { generatedCandidateId?: string; generatedCandidateIds?: string[] } = {}
): DraftPullRequestPayload[] {
  const payloadsPath = path.join(outputDirectory, 'proposal-payloads.json')

  try {
    fs.unlinkSync(payloadsPath)
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
  }

  const discoveryPath = path.join(outputDirectory, 'discovery-report.json')
  const discoveryReport = discoveryReportSchema.parse(
    JSON.parse(fs.readFileSync(discoveryPath, 'utf8'))
  )
  let authoredDrafts: unknown
  if (options.generatedCandidateId && options.generatedCandidateIds) {
    throw new Error('provide generatedCandidateId or generatedCandidateIds, not both')
  }
  const generatedCandidateIds =
    options.generatedCandidateIds ??
    (options.generatedCandidateId ? [options.generatedCandidateId] : undefined)
  if (generatedCandidateIds) {
    if (generatedCandidateIds.length === 0)
      throw new Error('at least one generated discovery candidate ID is required')
    authoredDrafts = generatedCandidateIds.map(candidateId => {
      const candidate = discoveryReport.candidates.find(item => item.id === candidateId)
      if (!candidate) throw new Error(`unknown discovery candidate: ${candidateId}`)
      return { candidateId: candidate.id, draft: generateProposalDraft(candidate) }
    })
  } else {
    authoredDrafts = JSON.parse(
      fs.readFileSync(path.join(outputDirectory, 'proposal-drafts.json'), 'utf8')
    )
  }
  const payloads = createDraftPullRequestsFromAuthoredDrafts(
    discoveryReport.candidates,
    authoredDrafts,
    context
  )

  fs.mkdirSync(outputDirectory, { recursive: true })
  const temporaryPayloadsPath = path.join(outputDirectory, `.proposal-payloads-${randomUUID()}.tmp`)
  try {
    fs.writeFileSync(temporaryPayloadsPath, `${JSON.stringify(payloads, null, 2)}\n`, {
      flag: 'wx'
    })
    fs.renameSync(temporaryPayloadsPath, payloadsPath)
  } catch (error) {
    try {
      fs.unlinkSync(temporaryPayloadsPath)
    } catch (cleanupError) {
      if (!(
        cleanupError instanceof Error &&
        'code' in cleanupError &&
        cleanupError.code === 'ENOENT'
      ))
        throw new AggregateError(
          [error, cleanupError],
          'failed to clean up temporary proposal payload',
          { cause: cleanupError }
        )
    }
    throw new Error('failed to finalize proposal payload', { cause: error })
  }
  return payloads
}
