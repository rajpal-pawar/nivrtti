# P1 implementation trace
| Officer need | Delivery and verification |
| --- | --- |
| Find repeat service failures | Multilingual taxonomy, locality/time clusters, deduplicated post-resolution pairs and weekly alerts. Verify chronology and negative cases with Vitest. |
| Review evidence and act | Briefing, explorer, DNA detail, echo timeline, geographic view and a session-local ledger. Trace each hypothesis to record IDs. |
| Measure preventive work | Held-out synthetic F1, repeat rate, reviewed acceptance, action closure and detection latency with explicit denominators. |
| Protect identities | Synthetic public workspace, bounded local CSV import, redaction, server-owned Gemini evidence and human review. |
| Ship a reproducible pilot | Seeded five-district dataset, lockfile, health endpoint and Cloud Run container. Verify main, tracked bytes and production HTTP. |

The implementation evidence is directly inspectable.

| Boundary | Source | Verification |
| --- | --- | --- |
| Language, geography and chronology | `src/domain/taxonomy.ts`, `similarity.ts`, `clusters.ts`, `echo.ts` | `tests/analysis.test.ts` covers negative cases, deduplication, time ordering and configurable thresholds. |
| Counts, time series and evaluation | `src/domain/metrics.ts`, `trends.ts`, `src/data/evaluation.ts` | Held-out F1, exact window boundaries, short observation periods and weekly total reconciliation. |
| Evidence and feedback | `src/domain/reasoning.ts`, `ledger.ts`, `src/components/ClusterDetail.tsx`, `Ledger.tsx` | Browser workflow follows cited evidence to revised action, closure, reload and reset. |
| Untrusted data and model access | `src/data/import.ts`, `src/server/assistant.ts`, `src/app/api/analysis/route.ts` | `tests/boundaries.test.ts` validates file bounds, erroneous closures, request body limits, fallback and citation scope. Browser test confirms local CSV isolation. |
| Production delivery | `Dockerfile`, `.gcloudignore`, `src/app/api/health/route.ts`, README release instructions | Standalone HTTP smoke test, production browser tests, lint, strict types, dependency audit, branch and byte checks. Organizer-approved Google AI Studio hosting passed the public health and browser workflow checks. Cloud Run remains an optional target. |

Pilot scope is one department across three to five districts for eight to twelve weeks. Actual baselines and any operating authority must come from the department.
