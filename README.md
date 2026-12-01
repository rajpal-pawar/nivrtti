# निवृत्ति · Nivrtti

**Don't resolve complaints. Resolve what causes them.**

Nivrtti helps Madhya Pradesh department officers investigate recurring service failures across CM Helpline 181 workflows. The public demo uses 384 fictional reports across Indore, Dewas, Ujjain, Bhopal and Gwalior. It makes no claim about actual departmental performance, citizen identities or officer conduct.

**[Open the live officer workspace](https://nivrtti.ai.studio/)** · Public Google AI Studio deployment. The organizer approved alternative hosting for this submission.

## P1 · Grievance Root-Cause Intelligence and Repeat-Complaint Prevention

The chosen vertical is public-service management. The challenge asks for an analytics layer that detects recurring grievance patterns, identifies likely service-delivery root causes and recommends preventive interventions to department officers. Closing an individual ticket can hide a continuing service failure. Grievance DNA groups related evidence, Resolution Echo checks whether complaints returned after closure, and Prevention Ledger tracks the officer’s decision and subsequent recurrence.

The Next.js and React workspace uses strict TypeScript, Tailwind CSS and Lucide. Pure domain modules compute counts in the browser. Zod validates the CSV and server boundaries, and a Next.js API route mediates Google Gen AI requests. Partitioned comparisons, memoized analysis, bounded imports and paginated records keep work proportional to the pilot dataset. [Requirement and test traceability](docs/REQUIREMENTS.md)

**Live AI status.** The release owner reports unconfigured Gemini credentials. The public audit observed a labelled rule-based assessment and the diagnostic “Model unavailable or evidence validation failed.” This confirms a working fallback. The diagnostic alone cannot establish the credential state. Live Gemini inference remains unverified.

## Try the officer workflow

1. Open **Prevention briefing** and choose **Review evidence** on the priority signal. The district selector applies across the workspace. The chart exposes its weekly values in a table.
2. In **Grievance DNA**, inspect the reports, score breakdown, working hypothesis and verification steps. Evidence chips focus the cited report. **Consult assistant** requests a structured assessment of that synthetic cluster.
3. Open **Resolution Echo** to inspect earlier closures alongside subsequent complaints. Change the recurrence window to see how the counts respond.
4. Choose **Record officer review** on a cluster. Accept, reject or revise the proposal, record a feedback reason and set the intervention status. The ledger retains the assessment on which the decision was based.
5. For a retrospective synthetic trial, use **18 November 2026** as the effective date of a started or closed intervention. Inspect the two seven-day echo counts. A date too close to either dataset boundary gives an insufficient-data result. Timing alone cannot establish causation.
6. **Impact and trust** shows the resulting acceptance and closure rates. **Geographic intelligence** compares districts using a labelled schematic and accessible table. **Grievance explorer** supports text, language, service and status filters.

## Run locally

Use Node.js 24 and pnpm 11.25.0. From the repository root run the following commands.

```sh
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:3000`. The demo can run entirely with rule-based analysis. To enable Gemini, copy `.env.example` to `.env.local`, set a server-side `GEMINI_API_KEY` and select a structured-output model available to your Google project with `GEMINI_MODEL`. Restart the server after configuration changes. Production secrets belong in a managed secret store.

## How the evidence is calculated

| Signal | Rule |
| --- | --- |
| Grievance DNA | Unicode-normalized Hindi, English and Hinglish phrases map to five services and seven issue types. Unrecognised or tied matches stay unmapped. The input department is metadata, excluded from prediction. |
| Duplicate candidate | Within the same district, zone and issue partition, exact normalized text or token Jaccard similarity of at least 0.85 within six hours. Later candidates remain visible in the explorer and leave the distinct-report denominator. |
| Recurring cluster | At least two distinct reports sharing an issue and locality, separated into episodes after more than 28 inactive days. These reports can remain independent even if closely related. |
| Resolution Echo | A later distinct report matches the most recent qualifying resolved case in its partition. Filing must be strictly after closure and within the inclusive recurrence window (default 21 days). A reopened report is a separate signal. |
| Similarity | A matching issue contributes 0.72 and token Jaccard contributes up to 0.28. The default 0.72 threshold permits cross-language taxonomy matches. The method uses lexical evidence and a hand-authored taxonomy. |
| Emerging alert | Compare two complete adjacent seven-day windows. The recent window needs at least four reports, at least twice the prior count, and an increase of three or more. |
| Priority | Two points per distinct report capped at 30, five per echo capped at 35, five per reopening capped at 15, and 20 for a current trend alert. The detail view exposes every component. |

The generator uses seed 181 and fixed UTC timestamps over twelve weeks ending 29 November 2026. The synthetic observation period is known. For CSVs, the first filing and the last filing or closure bound the assumed observation period. Missing source records can bias every measure. Zone-level matches can conflate unrelated faults.

**Evaluation.** Macro F1 uses 19 separately authored held-out multilingual fixtures including an unmapped class. Repeat rate uses distinct later reports with echoes divided by all distinct reports. Alert latency measures the elapsed time from the first report in the current weekly burst to the report that first crossed the threshold. Acceptance uses accepted reviews divided by all reviewed clusters. Closure uses closed interventions divided by accepted and revised interventions. A future departmental pilot should use separately annotated historical data, a department-supplied baseline and an 8–12 week shadow trial across 3–5 districts.

## Data boundaries and generative AI

The explorer provides a downloadable example with the strict import schema. Supported fields are `id,district,locality,language,department,text,status,createdAt,resolvedAt`. Use fictional or de-identified pseudonymous IDs, enumerated districts and zones, ISO timestamps with timezone, and an empty closure for open cases. The parser rejects unknown or missing columns, malformed rows, repeated IDs, invalid dates, inconsistent case status, files over 256 KiB and more than 500 records. One invalid row rejects the import and preserves the current dataset.

Imported text and reviews stay in tab memory. The synthetic ledger uses session storage and contains structured decisions and the associated synthetic assessment. Reload restores synthetic decisions. Use **Clear review decisions** to erase the register or **Return to synthetic demo** to discard imported records. These mechanisms provide a demonstration workflow. A multi-officer pilot needs authentication, a governed store, retention controls and an independent audit trail. Regex redaction cannot guarantee anonymization. Remove names, addresses and identifiable free text before import. The application does not collect speech.

Codex assisted with implementation and test authoring. Runtime generative reasoning uses the server-side Google Gen AI SDK. The endpoint accepts only a server-owned synthetic cluster ID. It reconstructs up to eight evidence records, redacts and truncates each excerpt, treats the text as untrusted, and validates the output schema and cited IDs. A validated output includes a hypothesis, alternatives, limitations, verification steps, proposed interventions and success indicators. Counts always come from the domain engine.

Each model instance permits up to five new calls per minute and two concurrent generations, with an eight-second HTTP timeout and one attempt. Identical in-flight requests coalesce. Validated results are cached by dataset version, analysis version, model and cluster for the process lifetime. Successful model generations log the model, synthetic IDs, timestamp and an output digest. Errors, quota limits and missing credentials produce a visibly labelled rule-based assessment. Imported data and non-default recurrence windows use local reasoning.

## Source layout and checks

- `src/domain/` contains classification, similarity, clustering, echoes, trends, evaluation, review state and reasoning validation.
- `src/data/` contains reproducible generation, independent evaluation fixtures and bounded CSV import.
- `src/server/` and `src/app/api/` implement Gemini, the bounded analysis route and health checks.
- `src/components/` contains the seven officer views, shared filters and session-local workflow.
- `tests/` covers domain and API boundaries. `tests/browser/` follows the production officer workflow, CSV isolation and mobile navigation.

```sh
pnpm test
pnpm lint
pnpm typecheck
pnpm build
pnpm audit --prod
```

For browser tests, start a built application on port 3181, install Playwright Chromium with `pnpm exec playwright install chromium` and run `pnpm test:browser`. Set `TEST_BASE_URL` for a different server or `PLAYWRIGHT_CHANNEL=msedge` to use an installed Edge browser.

The 1 December 2026 release check passed 50 Vitest cases, three production-browser workflows, ESLint, strict TypeScript and the standalone production build. The health endpoint returned HTTP 200. Automated WCAG A/AA scans of the seven initial views reported zero violations, and all seven fit a 390 px viewport. These checks do not substitute for a departmental accessibility review. The production dependency audit reported no known advisories at verification time.

With the default settings the synthetic briefing shows 384 reports, 23 duplicate candidates, 44 recurring clusters, 167 echoes and two emerging alerts. The repeat rate is 167/361 (46.3%). The held-out synthetic macro F1 rounds to 0.95. The three browser workflows also passed anonymously on the Google AI Studio deployment. All seven public views opened and the health endpoint returned HTTP 200. The service does not expose a Git commit identifier. Provider success and failure paths were exercised using controlled test responses.

## Optional Cloud Run deployment

The Dockerfile builds a standalone Next.js server, copies static chunks, runs as the non-root Node user and binds to `0.0.0.0` on Cloud Run’s `PORT`. Production headers restrict framing, browser capabilities and network origins. API keys and build artifacts are excluded from the Docker and Cloud Build contexts.

For a local container smoke test where Docker is available, run:

```sh
docker build -t nivrtti .
docker run --rm -p 3181:8080 nivrtti
```

After owner approval for a billing-enabled project, the following PowerShell commands deploy a public source build and verify the returned URL. The Cloud Run, Cloud Build and Artifact Registry APIs and build permissions are prerequisites. Public invocation requires the chosen project’s policy to permit it. Source deployment can create an Artifact Registry repository. [Google Cloud source deployment documentation](https://cloud.google.com/run/docs/deploying-source-code)

```powershell
$projectId = 'YOUR_APPROVED_PROJECT_ID'
gcloud run deploy nivrtti --source . --project $projectId --region asia-south1 --allow-unauthenticated --min-instances 0 --max-instances 1 --memory 512Mi --cpu 1 --timeout 30s
$serviceUrl = gcloud run services describe nivrtti --project $projectId --region asia-south1 --format='value(status.url)'
Invoke-RestMethod "$serviceUrl/api/health"
(Invoke-WebRequest $serviceUrl).StatusCode
```

Open the returned URL without signing in and repeat the evidence-to-ledger workflow before submitting. A successful local build does not verify cloud permissions or public availability.

## Planned pilot improvements

A departmental pilot would require access control, governed storage, independently annotated departmental data and longitudinal validation. Consented speech transcription is outside this text-only release.

## Methodology credit

The project adapts Arjun Mangarath’s rubric-to-feature mapping, early vertical slice and production verification workflow. The application implementation and synthetic fixtures were created for this brief. [Make-Life-Vibe](https://github.com/arjunmangarath/Make-Life-Vibe)
