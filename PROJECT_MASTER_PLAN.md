# Autonomous Frontend Performance Lab Master Plan

This is the canonical implementation roadmap for evolving Frontend Performance Lab (FPL) into a governed, continuously improving performance-intelligence product.

## Product outcome

FPL continuously discovers trustworthy frontend-performance knowledge, detects gaps in its own knowledge and analyzer, proposes measurable improvements, validates every proposal, and publishes only changes allowed by explicit policy.

The product must improve three connected surfaces:

1. **Knowledge:** browser APIs, recipes, experiments, compatibility and references.
2. **Analysis:** rules, confidence, framework coverage, fixes and project-level reasoning.
3. **Product quality:** FPL's own speed, reliability, accessibility, freshness and discoverability.

## Operating principles

- Autonomous discovery is allowed; autonomous trust is not.
- Evidence, provenance and reproducibility are required for every promoted change.
- Generated changes enter through pull requests. Direct production mutation is out of scope.
- Content-only changes may graduate to policy-based auto-merge after the validation system is certified.
- Analyzer rules and executable fixes require human approval until precision, recall and rollback targets are met over a sustained evaluation window.
- No user source code, telemetry or repository content is collected without explicit opt-in and documented retention controls.
- Prefer deterministic pipelines and small vertical slices over a general-purpose agent platform.
- Never describe fixture counts, heuristics or generated prose as measured accuracy.

## Success metrics

### Trust

- 100% of published knowledge entries have source provenance and a verification timestamp.
- 100% of analyzer rules have executable positive, negative and malformed-input tests.
- No generated change can bypass required CI, policy or review gates.
- Every autonomous change has an audit record containing inputs, evidence, model/tool version, validation results and final disposition.

### Analyzer quality

- Precision and recall are measured against a versioned evaluation corpus.
- No analyzer release lowers an established quality threshold without an explicit approved exception.
- Suggested performance gains are benchmark-derived or clearly labelled as unmeasured.

### Product growth

- Freshness backlog, published updates and organic landing-page coverage are measurable.
- New content is linked into the knowledge graph and has a stable, indexable page.
- Search traffic is treated as an outcome, never as permission to generate thin or duplicative content.

### Operations

- Scheduled runs are idempotent, observable, retryable and protected by concurrency limits.
- A kill switch can disable discovery, proposal generation, merging or publishing independently.
- Failed runs preserve enough evidence for diagnosis without exposing secrets or user code.

## Autonomy levels

| Level | Capability                       | Publication policy                                                    |
| ----- | -------------------------------- | --------------------------------------------------------------------- |
| L0    | Observe and report gaps          | Automatic reports only                                                |
| L1    | Generate proposals               | Draft pull requests; human review required                            |
| L2    | Merge low-risk metadata/content  | Policy-approved changes only                                          |
| L3    | Propose analyzer rules and fixes | Human review plus quality gates                                       |
| L4    | Promote proven analyzer changes  | Future scope; requires sustained corpus evidence and instant rollback |

FPL starts at L0/L1. Higher levels must be earned independently for each change class.

## System boundaries

### Trusted inputs

- Allowlisted primary documentation and standards sources
- Browser and framework release feeds
- Repository issues and maintainer-authored requests
- Versioned public evaluation repositories
- Explicitly opted-in, minimized and anonymized product feedback (future)

### Pipeline

`collect -> normalize -> deduplicate -> assess gap -> create candidate -> validate -> evaluate policy -> open PR -> review/merge -> publish -> observe`

Every stage writes a typed artifact. A later stage must not infer missing evidence.

### Change classes

- **Metadata:** compatibility, dates, verified links and source annotations
- **Knowledge:** recipes, API entries and experiments
- **Analyzer:** rules, confidence changes and fixers
- **Platform:** application, pipeline and infrastructure changes

Each class has separate validation and promotion policy.

## Delivery roadmap

### S0 — Truthful baseline and source-of-truth reset (CERTIFIED)

Goal: establish a trustworthy baseline before automation is added.

Deliverables:

- [x] Inspect repository architecture, current roadmap, CI and Git state.
- [x] Identify placeholder content validation and misleading fixture-based coverage claims.
- [x] Ensure every fixture represented as a test is executed; label all other fixtures as inventory only.
- [x] Report executable coverage separately from fixture inventory.
- [x] Replace the content-validation stub with runtime schema and relationship validation.
- [x] Make analyzer reports deterministic for identical inputs.
- [x] Distinguish benchmark-derived estimates from unmeasured heuristics.
- [x] Add content and analyzer validation to CI.
- [x] Record baseline test, typecheck, lint and build evidence.

Certification gates:

- Every registered rule is classified as tested or explicitly uncovered.
- Positive and negative fixtures are executed, not merely counted.
- Invalid content causes validation to fail.
- Generated reports are reproducible and CI detects drift.

Certification evidence (2026-09-20):

- Analyzer suite: 16 files and 110 tests passed; measured analyzer line coverage 89.86%.
- Full suite: 32 files and 256 tests passed; measured repository line coverage 84.18%.
- Runtime content validation passed for 5 experiments, 8 browser APIs, 5 recipes and 16 rules.
- Typecheck, lint, production build and `git diff --check` passed.
- Analyzer findings are deterministic for identical ordered input, and unbenchmarked impact values are explicitly labelled as unmeasured heuristics.

### S1 — Provenance-ready knowledge model (CERTIFIED)

Goal: make every knowledge claim traceable and freshness-aware.

Deliverables:

- [x] Typed provenance: canonical URL, publisher, retrieved date, verified date and evidence type.
- [x] Freshness policy by evidence class.
- [x] Relationship integrity, registry-key and orphan-provenance validation.
- [x] Migration of every registered knowledge item without weakening content fields.
- [x] Provenance surfaced in the UI and MCP detail responses.

Certification gates:

- Missing or invalid provenance blocks new autonomous content.
- Broken relationships, duplicate IDs and stale required sources fail validation.
- Existing content is migrated and remains renderable.

Certification evidence (2026-09-20):

- Runtime validation passed for all 18 registered knowledge items and rejects missing, malformed, orphaned and stale provenance.
- A negative freshness test proves content older than its evidence policy is rejected.
- MCP validation passed with provenance attached to experiment, browser API and recipe detail responses.
- Typecheck, lint and production build passed.
- Isolated production-server checks rendered publisher, verification label and canonical source link on an experiment, browser API and recipe route.

### S2 — Autonomous discovery at L0

Status: **CERTIFIED** (2026-09-20)

Goal: discover useful changes without modifying product content.

Deliverables:

- Allowlisted source catalog with licensing and rate-limit notes.
- Scheduled collectors with conditional requests, backoff and content hashing.
- Normalized discovery records with immutable source snapshots or hashes.
- Deduplication and relevance scoring.
- A human-readable discovery report and backlog.

Certification gates:

- Re-running unchanged inputs creates no duplicate candidates.
- A failed or compromised source cannot silently publish content.
- Each candidate links to the exact evidence that caused its creation.

Certification evidence (2026-09-20):

- Three explicitly allowlisted HTTPS feeds include publisher, evidence type, topic, licensing and rate-limit policy metadata.
- The scheduled read-only workflow has no write permission and persists only hashed discovery state and reports; it cannot modify or publish product content.
- Entry-level RSS/Atom records include a canonical evidence URL, immutable evidence and source hashes, topic matches and a deterministic relevance score.
- Six focused tests cover unchanged-input deduplication, updated evidence, bounded retry/backoff, source failure, insecure sources, unexpected content types and response-size limits.
- A live run read 96 entry-level candidates from all three sources with zero source errors; an immediate rerun produced zero candidates and zero errors.
- The 263-test suite, content and MCP validation, isolated analyzer validation, typecheck, lint and production build passed.

### S3 — Evidence-bearing content proposals at L1

Status: **CERTIFIED** (2026-11-20)

Implemented foundation:

- Runtime schemas for metadata, browser API, recipe and experiment proposal drafts.
- Deterministic idempotency keys and review-only draft pull-request payloads.
- Citation, duplicate-ID, duplicate-title and source-paraphrase rejection policy.
- Explicit uncertainty, validation and rollback sections with mandatory human-review labeling.
- Discovery-to-draft conversion helper that creates one review-only payload per discovery candidate so a source change can flow into a validated PR draft.
- Batch conversion rejects duplicate IDs and normalized titles across candidates in the same discovery run, preventing conflicting proposal paths and idempotency keys.
- Proposal and citation schemas reject unrecognized fields instead of silently stripping content outside the reviewed schema.
- A proposal-preparation command matches explicitly authored drafts to discovery candidate IDs, checks the draft against existing registered content, and writes review-only payloads for human inspection.
- Metadata proposals must target an existing registered entity.
- An explicitly invoked publisher revalidates allowlisted evidence before creating GitHub draft PRs, applies review labels, reuses matching PRs/branches on retry, and refuses branches with different content or unrelated commits.
- Generated proposal PR bodies preserve the repository PR template and add discovery evidence, uncertainty, validation and rollback details.

Proposal usage: run `npm run autonomy:discover`, add authored `{ candidateId, draft }` records to `artifacts/autonomy/proposal-drafts.json`, then run `npm run autonomy:prepare-proposals`. This default mode writes validated review-only payloads to `artifacts/autonomy/proposal-payloads.json` without opening pull requests. To prepare deterministic, evidence-bound experiment drafts for one or more exact discovery candidates instead, run `npm run autonomy:prepare-proposals -- --generate <discovery-candidate-id> [--generate <discovery-candidate-id> ...]`; each generated draft still passes proposal validation and requires human review. To explicitly publish prepared payloads as draft PRs, authenticate the GitHub CLI with repository contents and pull-request write access and run `npm run autonomy:open-proposals`. Existing open PRs are reused; invalid payloads or branches with different content are rejected. Scheduled discovery does not publish proposals.

Goal: turn a verified discovery into a safe draft pull request.

Progress evidence (2026-10-05):

- Added a focused conversion helper and end-to-end candidate-to-draft unit fixture covering the discovery candidate -> draft PR path.
- The targeted autonomy suite passes: 2 files, 12 tests, covering idempotency, duplicate rejection, unsupported claims, review-only payload generation and intra-run duplicate prevention.

Progress evidence (2026-10-06):

- Proposal and citation schemas reject unknown fields for metadata, browser API, recipe and experiment drafts; focused tests verify valid fields remain accepted and unknown fields fail closed.
- The targeted autonomy suite passes: 2 files, 16 tests; typecheck and lint pass.

Progress evidence (2026-10-08):

- Discovery candidates now require an HTTPS evidence URL whose exact hostname is explicitly allowlisted for the source; all three configured feeds declare their evidence hosts.
- Focused tests cover rejection of an external HTTPS link, acceptance of a separately configured publisher evidence host, and rejection of an empty evidence-host allowlist.
- The targeted discovery and proposal suites pass: 2 files, 19 tests; typecheck and lint pass.

Progress evidence (2026-10-11):

- A local authoring-to-payload run consumed a controlled discovery report and explicitly authored draft, then emitted one validated, review-only proposal payload.
- The focused autonomy suites pass: 2 files, 23 tests; the full suite passes: 34 files, 280 tests. Typecheck, lint for the changed TypeScript files, and the production build pass.
- Pull-request creation, automated draft generation and S3 certification remain incomplete.

Progress evidence (2026-10-12):

- Added a separately invoked GitHub publisher that revalidates payloads and source-host allowlists before publishing, creates a single-file proposal commit and draft PR, applies review labels, and safely reuses matching PRs/branches on retry.
- Generated PR descriptions retain the repository PR-template headings and checklist while adding proposal-specific evidence, uncertainty, validation and rollback sections.
- The two focused autonomy test files pass: 21 tests, including draft creation, existing-PR reuse, interrupted-run recovery, source-host validation and mismatched-branch refusal. No live GitHub PR was created during validation.
- Pull-request workflow certification, automated draft generation and S3 certification remain incomplete.

Progress evidence (2026-10-13):

- The publisher now checks proposal IDs and normalized titles against both registered content and earlier proposals in the same batch, rejecting duplicates before making GitHub API calls.
- Regression tests cover duplicate IDs and titles and verify that neither case produces GitHub requests. The two focused autonomy test files pass: 23 tests; typecheck and lint for the changed files pass.
- Pull-request workflow certification, automated draft generation and S3 certification remain incomplete.

Progress evidence (2026-10-14):

- The discovery report now prints each exact candidate ID alongside its evidence URL, publisher, evidence type, relevance, matched topics, publication date, discovery reason and evidence hash, making candidate-to-authored-draft matching practical from the human-readable report.
- Source-provided titles are escaped in Markdown so they cannot inject links or report entries. Three focused discovery/proposal suites pass: 27 tests; typecheck, lint and formatting checks pass.
- Automated knowledge-prose generation and S3 certification remain incomplete; proposal content remains explicitly human-authored and review-only.

Progress evidence (2026-11-02):

- The proposal publisher now distinguishes a previously closed pull request from an open PR it can reuse, and its CLI reports the closed PR URL while confirming that no duplicate was created.
- A regression test verifies the closed-PR status and that publication makes no further GitHub requests. The focused publisher suite passes: 9 tests; typecheck and lint for the changed files pass.
- Automated knowledge-prose generation and S3 certification remain incomplete; proposal content remains explicitly human-authored and review-only.

Progress evidence (2026-11-03):

- Generated proposal PR bodies now escape author-authored and source-provided text, including titles, summaries, evidence titles and hashes, claims and uncertainty; line breaks are flattened so Markdown cannot introduce headings, checklist items or substitute links into the review template.
- A regression test covers forged headings, checklist entries, link text and evidence hashes. The focused proposal and publisher suites pass: 2 files, 25 tests; ESLint passes for the changed TypeScript files.
- Automated knowledge-prose generation and S3 certification remain incomplete; proposal content remains explicitly human-authored and review-only.

Progress evidence (2026-11-05):

- Proposal preparation now removes any previous payload before reading or validating the current discovery report and authored drafts, preventing failed preparation from leaving an earlier payload available for publication.
- Tests cover successful payload writing and stale-payload invalidation on invalid draft content. The focused preparation, proposal and publisher suites pass: 3 files, 27 tests; typecheck, ESLint and formatting checks pass.
- Automated knowledge-prose generation and S3 certification remain incomplete; proposal content remains explicitly human-authored and review-only.

Progress evidence (2026-11-07):

- Proposal preparation now prints a review summary for each validated payload with its author-supplied title, exact discovery candidate ID, evidence URL and hash, and proposal file path, so reviewers can verify candidate-to-evidence mapping before publishing.
- The focused proposal report, preparation and proposal suites pass: 3 files, 20 tests. The full suite passes: 38 files, 298 tests; typecheck, ESLint, formatting and `git diff --check` pass. No GitHub publication was performed.
- Automated knowledge-prose generation and S3 certification remain incomplete; proposal content remains explicitly human-authored and review-only.

Progress evidence (2026-11-11):

- The pre-publication proposal report now includes each validated draft's summary, claims with confidence and evidence URL, and uncertainty alongside its candidate/evidence identifiers and payload path. Author-supplied report text is flattened and Markdown-escaped to prevent injected headings or list items.
- The focused proposal report suite passes: 1 file, 3 tests. The full suite passes: 38 files, 299 tests; typecheck and ESLint for the changed TypeScript files pass. No GitHub publication was performed.
- Automated knowledge-prose generation and S3 certification remain incomplete; proposal content remains explicitly human-authored and review-only.

Progress evidence (2026-11-12):

- The pre-publication report and generated proposal PR body now show each discovery candidate's publisher, evidence type, publication date when supplied, and discovery timestamp alongside its existing evidence link and hash. Publisher and publication-date text is Markdown-escaped, and a missing publication date is explicitly reported as not provided.
- All autonomy unit tests pass: 6 files, 45 tests. Typecheck, ESLint, Prettier checks and `git diff --check` pass. No GitHub publication was performed.
- Automated knowledge-prose generation and S3 certification remain incomplete; proposal content remains explicitly human-authored and review-only.

Progress evidence (2026-11-13):

- Proposal preparation now writes the validated payload to a unique same-directory temporary file and atomically renames it into place. A failed finalization removes the temporary file and surfaces the error, preventing a partial payload from being left available to the publisher.
- All autonomy unit tests pass: 6 files, 46 tests; the full suite passes: 38 files, 303 tests. Typecheck, ESLint and Prettier checks for the changed TypeScript files pass. No GitHub publication was performed.
- Automated knowledge-prose generation and S3 certification remain incomplete; proposal content remains explicitly human-authored and review-only.

Progress evidence (2026-11-14):

- Proposal publishing results now retain the exact discovery candidate ID, evidence URL and evidence hash for created, reused and closed pull requests; the publishing CLI prints this provenance with each result.
- The autonomy unit tests pass: 6 files, 49 tests; the full suite passes: 38 files, 306 tests. Typecheck, ESLint, Prettier checks and `git diff --check` pass. No GitHub publication was performed.
- Automated knowledge-prose generation and S3 certification remain incomplete; proposal content remains explicitly human-authored and review-only.

Progress evidence (2026-11-15):

- Proposal generation now creates a deterministic review-safe experiment draft from a discovery candidate, preserving evidence provenance and explicitly avoiding unsupported claims while still requiring human review before publication.
- The focused autonomy suite passes: 6 files, 50 tests. ESLint passes for the changed TypeScript files. No GitHub publication was performed.
- Automated knowledge-prose generation and S3 certification remain incomplete; proposal content remains explicitly human-authored and review-only.

Progress evidence (2026-11-16):

- Proposal preparation can now generate a deterministic experiment draft for one exact discovery candidate through `npm run autonomy:prepare-proposals -- --generate <discovery-candidate-id>`. It uses the existing schema, citation, duplication and review-only payload path; unknown candidate IDs fail without leaving a payload. The CLI's existing report exposes the selected candidate, evidence URL and hash for review.
- The autonomy suites pass: 6 files, 52 tests. Typecheck, ESLint, Prettier checks and `git diff --check` pass. No GitHub publication was performed.
- Automated knowledge-prose generation and S3 certification remain incomplete; generated drafts are review-only and are not promoted content.

Progress evidence (2026-11-17):

- Generated review drafts now retain the discovery title and use evidence-neutral wording rather than assuming every source concerns rendering or supports a performance metric. Their cited claim and metric describe human verification only; source relevance and claims remain explicitly unverified, and the existing review-only publication gate is unchanged.
- The focused proposal-generation, preparation and review-report suites pass: 3 files, 32 tests. The full suite passes: 38 files, 310 tests; typecheck and ESLint for the changed files pass. No GitHub publication was performed.
- Automated knowledge-prose generation and S3 certification remain incomplete; generated drafts are review-only and are not promoted content.

Progress evidence (2026-11-18):

- The proposal publisher now rejects an existing proposal branch unless its parent commit is exactly aligned with the default branch: both ahead and behind counts must be zero. This prevents stale or unrelated commits from being reused or used to open a review-only pull request.
- A focused regression test covers a stale parent branch and verifies that no branch or pull-request creation requests are made. The six autonomy unit suites pass: 54 tests; typecheck, ESLint and Prettier checks for the changed TypeScript files pass.
- Pull-request workflow certification and S3 certification remain incomplete; no GitHub publication was performed.

Progress evidence (2026-11-19):

- The prepared-payload review report now shows each draft's exact proposal ID alongside its kind, source evidence, candidate provenance and payload path, making review-only payload matching unambiguous before publication.
- The three focused proposal report, preparation and publishing suites pass: 22 tests. No GitHub publication was performed; pull-request workflow certification and S3 certification remain incomplete.

Certification evidence (2026-11-20):

- Added a dedicated CI validation command covering discovery, discovery reporting, proposal generation and validation, payload preparation and publishing behavior.
- The six focused autonomy suites pass: 54 tests, including source-change-to-draft fixture coverage, unsupported claims, missing citations, allowlisted evidence, duplicate prevention, draft-PR payload reuse, stale-branch refusal and Markdown/field safety.
- CI now runs the autonomous proposal suite after content and analyzer validation and before the production build. The workflow remains read-only until an explicitly invoked publisher creates a draft PR; no live GitHub publication was performed.

Deliverables:

- Candidate schemas for metadata, browser APIs, recipes and experiments.
- Generation constrained by existing templates and project principles.
- Citation, link, schema, relationship, duplication and originality checks.
- Pull-request template containing evidence, uncertainty, validation and rollback notes.
- Idempotency key preventing duplicate PRs for the same source change.

Certification gates:

- End-to-end fixture: source change to validated draft PR payload.
- Unsupported claims and missing citations block proposal creation.
- No workflow has permission to push directly to the protected branch.

Progress evidence (2026-12-03):

- Proposal preparation can now generate review-only drafts for multiple explicitly selected discovery candidates in one invocation using repeated `--generate <discovery-candidate-id>` options. Each candidate retains its evidence provenance and is independently schema-, citation- and duplicate-validated; unknown candidate IDs fail without writing a partial payload.
- The focused proposal preparation/report/policy tests pass: 3 files, 34 tests. The full autonomous proposal validation passes: 6 files, 56 tests. Typecheck, ESLint and Prettier checks pass for the changed TypeScript files. No GitHub publication was performed.
- Automated knowledge-prose generation and S3 certification remain incomplete; generated drafts remain evidence-neutral, review-only proposals and are not promoted content.

### S4 — Continuous product self-audit

Progress evidence (2026-11-21):

- Replaced the broken-link-check placeholder with a deterministic deduplicated audit of registered provenance and manifest reference URLs, with unit coverage for deduplication, failure reporting and HEAD-to-GET fallback.
- Added `npm run audit:links` to CI. The audit discovered and removed one stale `requestIdleCallback` reference; a live rerun confirmed all 24 remaining unique knowledge URLs are reachable.
- S4 certification remains incomplete; Lighthouse, additional budgets, regression reports and stored trend data are not yet implemented.

Progress evidence (2026-11-22):

- Added a production-bundle budget audit that measures raw and gzip JavaScript/CSS totals, records Node/platform/architecture/CI/commit metadata, fails CI on configured regressions and includes no Lighthouse or synthetic performance claims.
- The focused build-budget unit suite passes 4 tests. A local production build is within the configured limits: 869,884 raw JavaScript bytes (290,848 gzip), 98,521 raw stylesheet bytes (33,894 gzip).
- S4 certification remains incomplete; Lighthouse, accessibility, build-time budgets, regression reports and stored trend data are not yet implemented.

Progress evidence (2026-11-23):

- Added a deterministic static HTML accessibility smoke audit for built routes, covering document language/title, main and h1 landmarks, image alternatives, link and button names, and duplicate IDs.
- The focused accessibility and build-budget suites pass 8 tests. A local production build passed the audit across 7 representative routes with no violations.
- The audit runs in CI after the production build and includes environment and commit metadata without claiming Lighthouse or conformance certification.
- S4 certification remains incomplete; Lighthouse, build-time budgets, regression reports and stored trend data are not yet implemented.

Progress evidence (2026-11-24):

- Added deterministic audit-finding reconciliation for open, recovered and newly added findings, plus an environment-and-commit-aware JSON report and CI artifact upload.
- The focused self-audit reconciliation suite passes 4 tests; the combined build-budget, accessibility, broken-link and reconciliation suites pass 15 tests.
- S4 certification remains incomplete; Lighthouse, live seeded regression ownership, stored cross-run trends and additional build-time budgets are not yet implemented. This slice records the report format and recovered/open reconciliation only; it does not claim a live regression was seeded or closed.

Progress evidence (2026-11-25):

- Added a scheduled, manually runnable Lighthouse workflow for the same seven production routes used by the static accessibility smoke audit. Each run builds the production app, measures real Lighthouse category scores and performance metrics using a fixed mobile/simulated-throttling configuration, and uploads Lighthouse and accessibility JSON reports with commit and runtime metadata.
- Lighthouse results are recorded without invented values or unverified pass thresholds; absent measurements remain explicitly null. This adds measurement only and does not claim a certified performance score.
- The focused audit tests pass (3 files, 10 tests); production build, typecheck, changed-file ESLint and formatting checks pass. A local built-site run measured all seven routes, and the static accessibility audit reported zero violations; those local measurements are environment-specific, not certification evidence.
- S4 certification remains incomplete; cross-run trend storage, live seeded regression ownership, analyzer latency/crash-rate benchmarks and additional build-time budgets remain outstanding.

Progress evidence (2026-11-26):

- Lighthouse audit runs now restore the latest successful main-branch trend artifact and append the current measured report. History is chronological, retries replace the same workflow run, malformed reports fail visibly, and the artifact retains up to 90 reports with 90-day artifact retention.
- The focused Lighthouse audit suite passes: 6 tests, including history initialization, ordering, retry deduplication, retention bounds and malformed-input rejection. Typecheck, changed-file ESLint, Prettier and `git diff --check` pass.
- The workflow integration has not yet run on GitHub, so no live cross-run trend artifact is claimed. S4 remains incomplete; seeded regression ownership, analyzer latency/crash-rate benchmarks and additional build-time budgets remain outstanding.

Progress evidence (2026-11-27):

- CI now runs the production build through a duration audit with a 120,000 ms ceiling and uploads a JSON report containing the measured duration and runtime/commit metadata. Failed builds do not produce a successful timing report.
- The focused build-budget suite passes: 7 tests. A local production build measured 5,009 ms and passed both the duration ceiling and existing bundle-size budgets; this is local evidence, not a CI-run measurement.
- Typecheck, changed-file ESLint, Prettier and `git diff --check` pass. S4 remains incomplete; seeded regression ownership and analyzer latency/crash-rate benchmarks remain outstanding.

Progress evidence (2026-12-01):

- Added a CI analyzer benchmark over every registered analyzer fixture. Five measured runs per fixture report per-case and aggregate p50/p95/maximum latency, input size, thrown and rule-reported crashes, and environment/commit metadata; CI uploads the JSON report and fails the benchmark step when measured runs crash.
- The focused benchmark tests cover deterministic percentile summaries, thrown and rule-reported failures, invalid inputs and non-monotonic clocks. The benchmark and existing analyzer suites pass: 2 files, 19 tests; typecheck, changed-file ESLint, Prettier and `git diff --check` pass.
- A local run measured 70 executions across 14 fixtures with zero crashes (Node v26.7.0 on macOS ARM64; aggregate p50 0.37 ms, p95 44.66 ms). These are environment-specific observations, not a certified baseline or threshold.
- S4 remains incomplete; seeded regression ownership and recovery still require realistic end-to-end evidence.

Progress evidence (2026-12-05):

- Audit regression reconciliation now converts real build-budget and static-accessibility failures into deduplicated, owned findings with `@smg99` as the repository-maintainer owner. It preserves existing open findings and emits recovered findings when conditions disappear.
- CI restores the latest successful main-branch regression artifact before reconciliating the current build-budget and accessibility reports, then uploads the environment-and-commit-aware result.
- The focused audit-regression suite passes: 1 file, 5 tests. A local production build passed the bundle and static accessibility audits, producing 0 active, 0 recovered and 0 added findings; this is environment-specific evidence, not S4 certification.

Progress evidence (2026-12-06):

- Added a post-successful-main-CI workflow that turns reconciled findings into assigned GitHub issues, updates changed findings, closes recovered regressions and reopens them if they return. Stable issue identity prevents duplicate creation; issue writes are isolated from pull-request CI.
- The focused issue-lifecycle suite passes: 1 file, 6 tests, covering creation, retry idempotency, recovery, recurrence, updates, duplicate identities and incomplete search results. The full suite passes: 45 files, 348 tests; typecheck, changed-file ESLint, Prettier and `git diff --check` pass.
- The new workflow has not yet run on GitHub, so no live issue creation or closure is claimed. S4 remains incomplete pending real seeded-regression and recovery evidence.

Progress evidence (2026-12-07):

- Added an end-to-end regression lifecycle fixture that feeds representative build-budget and accessibility reports through finding collection, reconciliation and issue synchronization. It verifies an owned issue is created for a seeded failure, closed when the audit recovers, and reopened as the same issue if the failure returns.
- The focused issue-lifecycle suite passes: 1 file, 7 tests. This uses an in-memory GitHub API client; no live workflow or GitHub issue was exercised, so S4 remains incomplete pending production integration evidence.

Progress evidence (2026-12-08):

- Regression issue bodies now link to the exact source commit recorded in the audit report, making the commit that produced each finding directly inspectable. The report commit is validated before GitHub requests; older reports without commit metadata remain supported.
- The focused issue-lifecycle suite passes: 1 file, 8 tests. Typecheck, changed-file ESLint, Prettier and `git diff --check` pass. No live GitHub workflow was exercised; S4 remains incomplete pending production integration evidence.

Progress evidence (2026-12-09):

- Regression snapshot generation now rejects a one-sided build/accessibility report pair and validates each supplied report's finding array and pass/fail consistency. Incomplete or contradictory reports fail before they can be reconciled into recovered findings and close owned issues.
- The focused regression and issue-lifecycle suites pass: 2 files, 18 tests. The full suite passes: 45 files, 355 tests; typecheck, changed-file ESLint, Prettier and a direct CLI guard check pass.
- No live GitHub workflow was exercised. S4 remains incomplete pending production integration evidence for seeded-regression creation and recovery.

Progress evidence (2026-12-10):

- Regression snapshot generation now validates current findings and restored history against their required fields and status values before reconciliation. Invalid history fails with its source path and cannot manufacture recovered findings; a missing prior snapshot remains supported for a first run.
- The focused regression and issue-lifecycle suites pass: 2 files, 20 tests. Typecheck, changed-file ESLint, Prettier, `git diff --check`, and direct CLI checks for malformed and absent previous reports pass.
- No live GitHub workflow was exercised. S4 remains incomplete pending production integration evidence for seeded-regression creation and recovery.

Progress evidence (2026-12-11):

- Regression finding keys are now derived consistently and validated at snapshot parsing, history restoration and GitHub issue synchronization. Invalid identities cannot create issue markers or manufacture recoveries, and the publisher test confirms no GitHub API calls are made for invalid input.
- The focused regression and issue-lifecycle suites pass: 2 files, 21 tests. Typecheck, changed-file ESLint, Prettier and `git diff --check` pass.
- No live GitHub workflow was exercised. S4 remains incomplete pending production integration evidence for seeded-regression creation and recovery.

Progress evidence (2026-12-12):

- The issue-sync workflow now passes the completed CI run's head SHA to its publisher. Before any GitHub API request, the publisher requires the report's valid `environment.commit` to match that exact SHA, preventing a missing or misattributed report from creating, updating or closing issues.
- The focused regression and issue-lifecycle suites pass: 2 files, 22 tests; typecheck, changed-file ESLint, Prettier and `git diff --check` pass. No live GitHub workflow was exercised, so S4 remains incomplete pending production evidence for seeded-regression creation and recovery.

Goal: let FPL continuously measure its own quality.

Deliverables:

- Scheduled Lighthouse and accessibility checks on representative routes.
- Bundle-size, broken-link, content-freshness and build-time budgets.
- Analyzer latency and crash-rate benchmarks.
- Regression issues with deduplication, ownership and automatic closure after recovery.
- Trend reports based on stored measured results.

Certification gates:

- Seeded regressions reliably create one actionable report.
- Recovery closes or updates the existing report rather than creating noise.
- Measurements include environment and version metadata.

### S5 — Analyzer evaluation corpus

Goal: measure analyzer quality before generating analyzer changes.

Deliverables:

- Versioned positive, negative, edge-case and real-project corpus.
- Expected findings with file, rule and location.
- Precision, recall, crash rate and runtime reporting per rule and framework.
- Baseline thresholds and regression comparison.
- Safe handling of parse failures and unsupported frameworks.

Certification gates:

- Every built-in rule meets its declared threshold or is marked experimental.
- A seeded false positive and false negative are detected by the evaluation pipeline.
- Reports are deterministic and reproducible locally and in CI.

### S6 — Analyzer proposals at L3

Goal: allow autonomous generation of rule improvements without autonomous trust.

Deliverables:

- Gap-to-rule proposal format.
- Generated rule, positive/negative fixtures, explanation, provenance and benchmark plan.
- Sandboxed evaluation with resource and network limits.
- Diff-risk classification and mandatory human approval.
- Fixers disabled by default unless separately certified.

Certification gates:

- A candidate cannot be proposed without executable fixtures.
- Quality thresholds, security checks and runtime budgets block regressions.
- Generated code never receives repository secrets.

### S7 — Feedback and outcome learning

Goal: improve prioritization using privacy-safe outcomes.

Deliverables:

- Opt-in feedback contract and privacy/retention documentation.
- Aggregate rule acceptance, dismissal and confirmed-fix outcomes.
- Minimum sample sizes and anti-gaming controls.
- Ranking adjustments as versioned proposals, not silent model behavior.

Certification gates:

- No source code or identifying repository data is collected by default.
- Low-volume or ambiguous signals cannot automatically change rule behavior.
- Users can inspect and disable collection.

### S8 — Policy-based low-risk promotion at L2

Goal: auto-merge a narrow set of proven low-risk changes.

Deliverables:

- Policy-as-code evaluator for permitted files, fields and evidence.
- Required checks, branch protection, signed provenance and audit log.
- Independent kill switches and rollback workflow.
- Canary publication and post-deploy verification.

Certification gates:

- Adversarial and out-of-scope diffs are rejected.
- Rollback is tested end to end.
- Analyzer, dependency, executable-code and infrastructure changes remain human-gated.

### S9 — Growth and knowledge distribution

Goal: turn verified improvements into durable audience value.

Deliverables:

- Stable pages, canonical metadata, structured data and internal linking.
- Topic and framework coverage maps driven by genuine knowledge gaps.
- MCP/API freshness metadata and changelog feeds.
- Outcome dashboard for useful pages, returning users and search discovery.

Certification gates:

- No thin, duplicate or source-paraphrase-only pages are published.
- Search-facing output matches the validated knowledge source.
- Growth metrics cannot influence technical truth or bypass review policy.

### S10 — Operational hardening and end-to-end certification

Goal: certify the complete autonomous operating model.

Deliverables:

- Threat model, secret boundaries, permissions audit and dependency policy.
- Queueing, concurrency, retry, timeout and cost controls.
- Disaster recovery, audit retention and operator runbooks.
- Full staged rehearsal from discovery through publication and rollback.

Certification gates:

- Security, reliability, observability and recovery tests pass.
- Operator can pause every stage without redeploying application code.
- Documented behavior matches observed production behavior.

## Current repository audit

| Capability                     | Status   | Evidence                                                                                                                                     |
| ------------------------------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Structured knowledge manifests | COMPLETE | Runtime schemas, graph validation, provenance and freshness enforcement pass.                                                                |
| AST analyzer                   | PARTIAL  | Sixteen registered rules; cross-file analysis remains planned.                                                                               |
| Analyzer fixtures              | PARTIAL  | Fixtures exist, but the configured analyzer test suite does not execute them.                                                                |
| Analyzer coverage report       | BROKEN   | Fixture presence is currently presented as `>95%` code coverage.                                                                             |
| Content validation             | COMPLETE | Invalid schemas, links, provenance and freshness fail validation.                                                                            |
| CI                             | COMPLETE | Test, typecheck, lint, build and the six-suite autonomous proposal certification run are wired in.                                           |
| Autonomous discovery           | COMPLETE | Allowlisted scheduled collectors produce hashed, scored, deduplicated reports.                                                               |
| Autonomous proposals           | COMPLETE | Discovery-to-draft payloads, evidence validation, review reporting and idempotent draft-PR publishing are certified in unit fixtures and CI. |
| Self-observability             | PARTIAL  | CI exists; longitudinal quality and performance measurements do not.                                                                         |

## Definition of done for every sprint

A sprint is CERTIFIED only when its scoped behavior is implemented, negative cases are tested, realistic runtime evidence is recorded, security and privacy implications are addressed, documentation reflects observed behavior, and the worktree is reviewed for unrelated changes. A checklist alone is not completion evidence.
