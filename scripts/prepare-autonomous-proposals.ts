import path from 'node:path'
import { prepareProposalPayloads } from '../autonomy/prepare-proposals'
import { formatProposalPayloadReport } from '../autonomy/proposal-report'
import { getAllBrowserAPIs, getAllExperiments, getAllRecipes } from '../shared/registry'

const outputDirectory = path.resolve('artifacts/autonomy')
const payloadsPath = path.join(outputDirectory, 'proposal-payloads.json')
const existingContent = [...getAllExperiments(), ...getAllBrowserAPIs(), ...getAllRecipes()]
const args = process.argv.slice(2)
const generatedCandidateIds: string[] = []
if (args.length > 0) {
  for (let index = 0; index < args.length; index += 2) {
    if (args[index] !== '--generate' || !args[index + 1]?.trim()) {
      throw new Error(
        'Usage: npm run autonomy:prepare-proposals [-- --generate <discovery-candidate-id> ...]'
      )
    }
    generatedCandidateIds.push(args[index + 1])
  }
}
const payloads = prepareProposalPayloads(
  outputDirectory,
  {
    existingIds: existingContent.map(item => item.id),
    existingTitles: existingContent.map(item => ('title' in item ? item.title : item.name))
  },
  generatedCandidateIds.length > 0 ? { generatedCandidateIds } : undefined
)
console.log(formatProposalPayloadReport(payloads))
console.log(`Payload file: ${payloadsPath}`)
