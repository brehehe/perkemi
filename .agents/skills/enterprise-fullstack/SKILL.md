---
name: enterprise-fullstack
description: Audit, implement, refactor and verify existing Laravel, PHP, React, TypeScript and Inertia applications, including database scaling, Redis, queues, payload reduction, skeleton-first navigation, Baseline UI, anti-slop design, accessibility, security and deployment. Use for full-stack optimization, admin dashboards, Panitera court coordination, scoring and results, event management, slow routes, UI reviews, new or changed screens, large TSX or controllers, query tuning and production readiness. Supports Codex and Gemini CLI with shared repository skills. Preserve existing business contracts and prove improvements with actual evidence.
---
# Enterprise Full-Stack V7

## Operating contract
- Inspect repository instructions, scoped agent rules, installed dependencies, git status and authorized environment first. Preserve user changes. Never bypass sandbox or approval requirements.
- Maintain Laravel + React + Inertia, existing business behavior, event/tenant isolation, and design language. Correctness, security and accessibility precede performance and visual polish.
- For a full audit, read all seven V5 domain references below in phases, plus the V6 UI and agent references. For a narrow task, read relevant domain references and applicable security, verification and UI gates. Do not expand narrow requests into wholesale rewrites.
- Discover actual installed skills: UI/UX Pro Max, Impeccable, Anti-Slop, Baseline UI (`baseline-ui`, upstream `ibelick/ui-skills`), Gemini Frontend Design, Motion, Laravel, React, TypeScript, database, accessibility, security/testing. Read applicable instructions before edits. Report actual names, paths, use and missing capabilities. Apply bundled equivalent rules if missing, without claiming external activation. Never automatically install third-party skills or execute remote scripts.
- Resolve compatible overlapping rules using the stricter requirement; V7 supplements V6 and V5. Existing framework compatibility and approved project tokens outrank illustrative stack preferences. Use no new dependency solely to satisfy a design skill.

## Mandatory project component preflight
- Read [component governance V7](references/component-governance.md) for every frontend task. Discover the actual `resources/js/Components` tree, preserving exact casing and mixed JSX/TSX/JS/TS. Audit Admin, Charts, Tournament, Tiebreak, UI, PublicSiteChrome.jsx and index.js; verify ownership, reuse, imports/exports, loading, accessibility and domain parity. For full audits cover every discovered component; narrow tasks cover affected consumers.
- Verify installed skill discovery against the historical project inventory in that reference. Do not treat search results as installation.

## Smart Perkemi menu profiles

Use the requested route to find its profile in the [Master Prompt V7](../../../docs/ai/MASTER-PROMPT-V7.md). The profile determines the scope and the workflows to verify.

- `/admin/panitera` and `/admin/koordinator-court`: §39 for court coordination, roster, attendance, categories, and QR issuance.
- `/admin/panitera/scoring`: [Pusat Kendali Panitera](../../../docs/ai/TASK-STATUS.md#pusat-kendali-panitera-v7-implementation--2026-12-01) for the scoring overview, category and pool navigation, and the on-demand Randori bracket.
- `/admin/panitera/scoring/matches/{tournamentMatch}`: §40 for Embu and Randori match detail, timers, score state, and next-match navigation.
- `/admin/panitera/scoring/embu-result`: §41 for Embu standings, tie-breaks, finalists, and official champions.
- `/admin/panitera/scoring/randori-result`: §42 for Randori brackets, round lists, court scope, stored BYEs, and championship readiness.
- `/admin/laporan?report=…` and `/admin/laporan/rekap-embu`: §43 for all ten report tabs, event scope, report pagination, XLSX/PDF and Berita Acara.
- `/admin/panitera/scoring/champions`: §43 for the Podium editor, court coverage, stored match data and official result generation.
- `/wasit`, `/absensi-wasit`, and `/wasit/history`: §44 for referee identity, event/court check-in, polling, attendance and score history.
- `/admin/master/event/detail` and `/admin/master/event/{event}/detail`: §45 for all 15 Detail Event tabs, configuration forms, personnel, event-scoped queries, partial navigation, exports, and data synchronization.
- `/kontingen/registrasi`, `/kontingen/riwayat-pendaftaran`, `/kontingen/jadwal`, `/kontingen/bagan`, `/kontingen/hasil/*`, `/kontingen/atlet`, `/kontingen/official`, and `/admin/pendaftaran/registrasi/{registration}/detail`: §46 for the contingent portal, master data, read-only tournament views, and the registration wizard.
- `/admin/panitera/scoring/monitors/{eventCourt}`, `/state`, and `/timer`: §47 for all five court monitor modes, snapshot queries, live timing, and public monitor compatibility.
- Panitera timer transitions and admin or public court monitors: §50 for authoritative Embu/Randori time, Reverb delivery, HTTP fallback, and cross-device verification.
- `/`, `/event/{slug}`, and `/athelete`: §48 for the public homepage, event landing, live partial data, and athlete directory and profiles.
- `/login`, `/register`, `/forgot-password`, and `/reset-password/{token}`: §49 for authentication queries, registration, and queued email password recovery.

Use [TASK-STATUS.md](../../../docs/ai/TASK-STATUS.md) for prior evidence. Other dependent routes inherit the shared V7 rules and the applicable business contracts.

## Workflow
1. Inventory affected routes, controllers, schema/indexes, components, permissions, jobs and runtime. Capture matched before measurements and UI snapshots. For full scope use a route matrix, P0–P3 findings and prioritized plan.
2. Fix correctness/security and measured SQL/payload bottlenecks first. Keep work reversible. Use bounded projections, deterministic indexed pagination, scoped cache and idempotent jobs. Optimize queries before switching to PDO; preserve soft-delete and model semantics.
3. Refactor cohesive backend/frontend boundaries; avoid speculative layers. Preserve route/response contracts and installed-version Inertia behavior.
4. For authorized UI work, read [Baseline UI](references/baseline-ui.md) and [UI/loading](references/ui-loading.md). Use the requested menu and affected shared components as its visual reference. Preserve the existing presentation during query-only work. This scope takes precedence over visual references in the historical V5 and V6 copies. Keep essential data and authorization intact during loading.
5. Run relevant tests, build, lint, typecheck, security/authorization checks and matched benchmarks. Test responsive, keyboard, dark mode (if supported), empty, error, loading, cancelled and cross-scope states. Do not claim tests or visual checks without evidence.
6. Report file-by-file changes, commands and exit status, actual metrics, risks, unverified work, and next actions. Use [report templates](references/evidence-templates.md). Continue implementation where safe instead of stopping at recommendations.

## Reference map (full V5 policy preserved)
- [Audit and skills, sections 1–4](references/audit.md)
- [Database/backend, sections 5–7](references/database-backend.md)
- [Inertia, Redis, analytics and queues, sections 8–12](references/data-delivery.md)
- [React and data tables, sections 13–18](references/frontend.md)
- [UI, motion, skeletons and accessibility, sections 19–23](references/ui-loading.md)
- [Security, budgets, tests and deployment, sections 24–28](references/security-verification.md)
- [Execution and final report, sections 29–31](references/execution-report.md)
- [Baseline UI and visual baseline V6](references/baseline-ui.md)
- [Codex/Gemini installation and execution V6](references/agent-compatibility.md)
- [Evidence templates V6](references/evidence-templates.md)
- [Original V5 including verbatim appendix](references/original-v5.md): archival source; consult for exact wording, do not execute duplicate appendix as separate work.

- [Component governance and project skill inventory V7](references/component-governance.md)
- [Complete supplied V6 source](references/original-v6.md): authoritative inherited wording; consult applicable sections, not duplicate work.
