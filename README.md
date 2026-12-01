# निवृत्ति · Nivrtti

**Don't resolve complaints. Resolve what causes them.**

Nivrtti is a preventive grievance intelligence workspace built for Madhya Pradesh Public Service Management Department and CM Helpline 181 line-department officers. Rather than treating citizen tickets as isolated classification tasks, Nivrtti groups recurring multilingual failures (**Grievance DNA**), flags complaints that return strictly after an earlier ticket closure (**Resolution Echo**), supports evidence-bounded officer investigation with server-side AI reasoning, and tracks human-reviewed preventive interventions (**Prevention Ledger**).

- **Primary public deployment:** [`https://nivrtti.ai.studio/`](https://nivrtti.ai.studio/) (Google AI Studio — submitted public URL).
- **Source repository:** [`https://github.com/rajpal-pawar/nivrtti`](https://github.com/rajpal-pawar/nivrtti) (single branch `main`).

**V2 release audit, 1 December 2026.** The public URL still served the earlier workspace. Health returned HTTP 200 without V2 provider status, reasoning returned the taxonomy-v1 fallback, the audit endpoint returned 404, and a fictional audio upload returned 409. Basic review and closure persisted on reload. Two of the three V2 browser tests failed on the public site. Live Groq reasoning, Whisper transcription and V2 audit history require verification on the submitted deployment.

## Official problem statement alignment (P1)

- **Proposed owner:** Public Service Management Department; CM Helpline 181; line departments.
- **Problem:** Build an analytics layer that detects recurring grievance patterns, identifies likely service-delivery root causes, and recommends preventive interventions to department officers so repeat complaints decline.
- **Context:** CM Helpline 181 operates as a major state grievance channel; actual departmental baseline volumes must be supplied by the department during a pilot. This demo uses a seeded 384-report synthetic corpus across Indore, Dewas, Ujjain, Bhopal, and Gwalior.

## Core capabilities & architecture

### Module boundaries

- **`src/domain/`** (pure TypeScript, React-free and provider-free):
  - `model.ts`: Enumerated Madhya Pradesh districts, services, localities, departments, statuses, and deterministic UTC date/rate formatting.
  - `taxonomy.ts`: Unicode-normalized (`NFKC`) Hindi, English, and Hinglish phrase, canonical concept, failure-subtype, and infrastructure-asset extraction with ambiguity detection (ties or multi-service reports remain `Unmapped`).
  - `similarity.ts`: Discriminative similarity combining canonical concept overlap (`0.36`), subtype compatibility (`+0.18` / `-0.24`), asset cue alignment (`+0.08` / `-0.20`), landmark context (`+0.06`), and lexical + character-trigram overlap (`0.14`) atop a `0.22` base issue score—removing the earlier `0.72` base floor so unrelated failures in the same service category do not match automatically. Exposes 5 distinct relationships (`Exact duplicate`, `Near-duplicate`, `Post-resolution echo`, `Recurring service failure`, `Related independent report`).
  - `echo.ts`: Exact/near-duplicate exclusion (`<= 6h`) and strict post-closure Resolution Echo matching (`days > 0` and `<= windowDays`, non-reopened, matching most recent qualifying `Resolved` anchor, returning human-readable `reasons`).
  - `clusters.ts`: Decomposed episode builder, deterministic triage weights (`volume`, `recurrence`, `reopening`, `trend`), Grievance DNA cluster summary, and explicit **Causal Confidence** (`Moderate`, `Circumstantial`, `Low`) separated from triage priority.
  - `trends.ts`, `metrics.ts`, `geography.ts`, `ledger.ts`, `privacy.ts`, `reasoning.ts`: Weekly emergence alerts, held-out macro F1/precision/recall, verified WGS84 coordinate projection, closed-loop review history and 7-day before/after monitoring, regex PII redaction, and strict Zod reasoning envelopes.
- **`src/data/`**:
  - `synthetic.ts`: Deterministic seeded corpus (`seed = 181`, 384 reports across 12 weeks ending 29 November 2026).
  - `evaluation.ts`: Separately authored 36-case held-out multilingual benchmark (Hindi, English, Hinglish, misspellings, ambiguous multi-service cases, and unmapped queries). Never used to tune classifier weights.
  - `import.ts`: Strict CSV parser (`<= 256 KiB`, `<= 500` rows, formula-escaped export, regex PII redaction, atomic rejection on invalid rows).
- **`src/server/` & `src/app/api/`**:
  - `ai/config.ts`, `ai/types.ts`, `ai/prompt.ts`, `ai/cache.ts`, `ai/rateLimit.ts`, `ai/audit.ts`, `ai/providers/groq.ts`, `ai/providers/gemini.ts`, `assistant.ts`: Provider-agnostic server reasoning orchestration. Uses Groq (`https://api.groq.com/openai/v1/chat/completions`, default `openai/gpt-oss-120b`) with strict JSON Schema structured outputs (`strict: true`, `reasoning_effort: "low"` for `gpt-oss` models), independent local Zod + citation scope validation, bounded LRU cache (`200` entries keyed by dataset, analysis, provider, model, prompt, schema, focus, and cluster ID), process-local rate/concurrency limiter (`8/min`, `2` concurrent), bounded retry (`1` retry only on transient `502/503/504`/network failure, zero retry on `401/403/429`), and privacy-safe audit ring buffer (`100` entries). Preserves Gemini as a secondary adapter (`AI_PROVIDER=gemini`) and falls back visibly to `Rule-based` (`taxonomy-v2`).
  - `transcribe.ts` & `api/transcribe/route.ts`: Consented Groq Whisper STT (`https://api.groq.com/openai/v1/audio/transcriptions`, `whisper-large-v3-turbo`), enforcing server-side consent verification, `<= 3 MiB` limit, extension + magic-byte file signature checks, PII redaction before returning text, and zero persistence or audio/transcript logging.
  - `api/analysis/route.ts`, `api/audit/route.ts`, `api/health/route.ts`: Same-origin checks, bounded bodies, Node.js runtime (`maxDuration = 15`), non-secret status and audit endpoints.
- **`src/components/`**:
  - `useWorkspaceData.ts`, `Workspace.tsx`, `Briefing.tsx`, `Explorer.tsx`, `VoiceImportPanel.tsx`, `ClusterDetail.tsx`, `Echo.tsx`, `Geography.tsx`, `Ledger.tsx`, `Trust.tsx`, `ui.tsx`, `navigation.ts`, `session.ts`.

## Multilingual, reasoning, voice, and geospatial details

1. **Groq AI reasoning & contextual officer assistant:** In **Grievance DNA**, officers can run **Consult assistant** or click contextual investigation prompts (*Why is this issue recurring?*, *What evidence supports this hypothesis?*, *Could there be an alternative cause?*, *What should the department verify first?*, *Which preventive intervention fits?*, *How should its effectiveness be measured?*) bound exclusively to the selected synthetic cluster and up to 8 redacted evidence excerpts. The LLM never calculates counts or metrics, and fallback assessments are always labeled `Rule-based · taxonomy-v2`.
2. **Consented Speech-to-Text:** In **Grievance explorer → Voice demo**, users must check an explicit demonstration consent box before uploading audio (`WAV`, `MP3`, `WebM`, `OGG`, `M4A`, `FLAC`, `<= 3 MiB`) or recording a short microphone clip (up to 45s, with file upload remaining operable if mic permissions fail). Transcribed text is redacted, placed into an editable review box, and added to tab memory only after officer confirmation. A consent checkbox alone does not make a real government audio workflow compliant; production use requires legal basis, retention controls, and governed infrastructure.
3. **Geospatial intelligence:** Plots Indore (`22.7196°N, 75.8577°E`), Dewas (`22.9659°N, 76.0553°E`), Ujjain (`23.1824°N, 75.7764°E`), Bhopal (`23.2547°N, 77.4029°E`), and Gwalior (`26.2298°N, 78.1734°E`) using calibrated `cos(24.2°N)` projection, a `100 km` scale bar, clickable district nodes, and an accessible coordinate table. Administrative polygons are intentionally omitted rather than approximated.
4. **Prevention Ledger:** Retains cluster ID, basis assessment, officer decision (`Accepted`, `Revised`, `Rejected`), feedback reason, revised plan, assigned service role, field verification outcome, effective/target dates, redacted notes, timestamped `history[]` revisions, historical session context for matching service issues, and 7-day before/after echo checks.

## Evaluation & observed verification metrics

Running the deterministic domain engine against the 384-report synthetic corpus (`seed = 181`, 12 weeks ending 29 November 2026) and 36-case held-out multilingual benchmark produces:

- **Synthetic corpus counts:** 384 reports, 23 duplicate candidates, 361 distinct reports, 44 recurring clusters, 161 Resolution Echoes (`44.6%` repeat rate), and 2 emerging weekly alerts.
- **Held-out multilingual evaluation:** Macro F1 `0.85` (Precision `0.90`, Recall `0.83`, `30/36` exact matches across `Water supply`, `Sanitation`, `Electricity`, `Roads`, `Social welfare`, and `Unmapped`), disclosed with full per-service TP/FP/FN breakdown in **Impact and trust**.
- **Domain processing time:** `81.50 ms` measured via Vitest (`tests/analysis.test.ts`) to generate and analyze all 384 synthetic reports.
- **Disclosure:** All demo records and held-out fixtures are synthetic. Synthetic before/after echo reductions demonstrate monitoring mechanics and do not prove causal government impact.

## Responsible AI & security boundaries

- Server-side credentials only (`GROQ_API_KEY`, `GEMINI_API_KEY`; no `NEXT_PUBLIC_*` secrets).
- Imported CSV text and consented demo voice transcripts remain in browser tab memory and are never transmitted to `/api/analysis`.
- Untrusted citizen text is truncated, redacted (`redact()`), and wrapped as quoted data with prompt-injection instructions; cited IDs are verified against supplied cluster IDs.
- Regex redaction catches common phone numbers, emails, PAN-like IDs, URLs, and Devanagari digits, but cannot guarantee complete removal of names or street addresses.
- Process-local rate limiting and bounded in-memory caching protect individual Node/serverless workers, not globally across scaled multi-instance serverless containers.
- Zero automated adverse action against complainants or officers; all recommendations require human officer verification.

## Run locally & environment variables

Requires Node.js 24 (`>=24 <25` engine target; also verified locally on Node v26.14.0) and `pnpm` (`11.25.0`):

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Copy `.env.example` to `.env.local` (gitignored) and supply server-side secrets:

```env
AI_PROVIDER=groq
GROQ_API_KEY=<your-groq-api-key>
GROQ_MODEL=openai/gpt-oss-120b
GROQ_STT_MODEL=whisper-large-v3-turbo
```

## Verification commands & observed results

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:browser   # With built server on http://127.0.0.1:3181
pnpm audit --prod
```

- **Automated checks verified after final edits:**
  - `eslint .`: passed (0 errors, 0 warnings).
  - `next typegen && tsc --noEmit`: passed.
  - `vitest run`: 62/62 tests passed across `tests/analysis.test.ts` and `tests/boundaries.test.ts`, covering multilingual discrimination, negative pairs, temporal echo boundaries, Groq strict structured output, HTTP 401/403/429/5xx/timeout handling, cache isolation, Gemini compatibility, consented STT validation/redaction, and ledger history.
  - `next build --webpack`: production bundle compiled cleanly.
  - Standalone production server (`node .next/standalone/server.js`): `GET /api/health` returned HTTP `200`, security headers verified, and 3/3 Playwright workflows (`tests/browser/officer.spec.ts` using Edge) passed across `390px`, `768px`, `1280px`, and `1440px` viewports with zero horizontal overflow and single `<h1>`/`<main>`/`<nav>` landmarks per view.
  - `pnpm audit --prod`: 0 known production advisories.
- **Accessibility audit:** axe found one nested-interactive violation in the local V2 geographic view. The other six initial V2 views had no findings under the selected WCAG A/AA rules. This scan does not certify accessibility.
- **Unverified with live external API keys:** Because live `GROQ_API_KEY` credentials are configured separately by the release owner at deployment time, live Groq reasoning and Whisper transcription requests remain verified via controlled mock responses rather than live external API calls.

## Deployment (Google AI Studio primary; Cloud Run & Vercel portable)

- **Google AI Studio (Primary — `https://nivrtti.ai.studio/`):**
  1. Open the existing Nivrtti project in Google AI Studio and pull the updated `main` branch using two-way GitHub sync.
  2. Configure custom server-side secrets/environment variables in AI Studio: `AI_PROVIDER=groq`, `GROQ_API_KEY`, `GROQ_MODEL=openai/gpt-oss-120b`, and `GROQ_STT_MODEL=whisper-large-v3-turbo`.
  3. Republish the updated app to [`https://nivrtti.ai.studio/`](https://nivrtti.ai.studio/).
  4. Verify in an unauthenticated browser window: `GET https://nivrtti.ai.studio/api/health` returns `reasoningConfigured: true` and `sttConfigured: true`; **Grievance DNA → Consult assistant** returns validated `Groq` reasoning; **Grievance explorer → Voice demo** works via microphone (where host permissions allow) or audio file upload; and **Impact and trust → Model & privacy audit trail** logs privacy-safe request metadata.
- **Cloud Run compatibility:** Preserved via `Dockerfile` (`output: "standalone"`, port `8080`, non-root `node` user) and `.gcloudignore`.
- **Vercel fallback:** If AI Studio fails to inject custom runtime secrets or execute the updated backend, deploy `main` on Vercel (`pnpm install --frozen-lockfile`, `pnpm build`, Node.js 24.x) with the same four server-side environment variables. No Vercel-specific packages or runtime bindings are required.

## Suggested departmental pilot & known limitations

- **Pilot structure:** 1 line department across 3–5 districts for 8–12 weeks using de-identified historical CM Helpline 181 tickets followed by a shadow-mode officer trial against a department-supplied baseline.
- **Known limitations:** Keyword + canonical concept classification without learned dense embeddings (disclosed transparently); zone-level aggregation can conflate nearby unrelated faults without asset IDs; browser session storage and process-local audit/cache rings are demo-scoped rather than multi-officer durable databases.
