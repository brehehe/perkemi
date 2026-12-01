# Contents
- 29. Implementation workflow
- 29.1 V4 incremental execution gates
- 30. Mandatory final deliverables
- 30.1 Required evidence tables
- 30.2 Mandatory backend refactoring evidence
- 30.3 V4 evidence and readiness matrix
- 30.4 V5 mandatory evidence and completion gates
- 30.5 Mandatory visual audit evidence and acceptance
- 31. Non-negotiable rules

29. Implementation workflow
Execute improvements in the following order:

Phase 1 — Audit and baseline
Create the full route inventory and reproduce the reported slow LCP and keyboard INP before choosing fixes. Capture production-like build traces and query evidence.

Inspect repository, reference pages, database, dependencies, skills, and existing performance.

Document concrete issues and prioritize them.

Phase 2 — Database and backend
Fix critical query problems, N+1 issues, missing justified indexes, unbounded data loading, pagination, and excessive payloads.

Phase 3 — Caching and background processing
Optimize dashboard aggregates, cache invalidation, expensive jobs, imports, exports, and other high-volume operations.

Phase 4 — Frontend architecture
Refactor oversized TSX files, isolate tabs, extract reusable components, improve state boundaries, and optimize data fetching.

Phase 5 — UI/UX consistency
Apply the design and interaction baseline from the selected menu and its V7 profile.

Improve information density, search, filters, pagination, responsive behavior, and accessibility. Implement and verify the mandatory skeleton-first architecture in Section 22 across all applicable admin routes.

Apply Sections 19.1–19.3 and 20.1 across the route inventory. Audit badges, cards, typography and redundant information; preserve operational statuses, actions and data. Capture before/after evidence and verify Section 27.4 before completing visual refinement.

Phase 6 — Motion and interaction refinement
Apply subtle Framer Motion animations only where valuable.

Verify reduced-motion behavior and frontend performance.

Phase 7 — Verification
Enforce route-specific budgets and regression tests from sections 26 and 27. Re-test the same conditions and report actual data-ready timing, not only skeleton visibility.

Run relevant tests, builds, linting, type checking, profiling, and benchmark comparisons.

Fix introduced regressions before completing the task.

29.1 V4 incremental execution gates
Within the existing seven phases, first inventory routes, schemas, dependencies and workload capacity; then fix confirmed correctness/security and expensive query issues, extract cohesive backend boundaries, optimize cache/queues and data lifecycle, refine Inertia/frontend critical paths and skeleton UX, and verify runtime and resilience. For each change record baseline, hypothesis, files, risk, tests and measured outcome. Avoid wholesale rewrites and simultaneous unrelated changes. Where access or tooling is missing, implement only safe verified work and explicitly mark blocked tasks. Finish with a prioritized remaining backlog, not unsupported readiness claims.

30. Mandatory final deliverables
Provide a final report containing:

Executive summary.
Detected technology versions.
Agent skills actually used.
Missing or unavailable skills.
Original performance bottlenecks.
Backend changes implemented.
Database query improvements.
Index changes and justification.
Cache strategy.
Queue and background processing improvements.
Frontend architecture changes.
Before-and-after folder structure.
Large TSX files successfully refactored.
Shared components created or reused.
UI/UX consistency improvements.
Search, filter, and pagination decisions.
Animation optimizations.
Security improvements.
Tests executed and actual results.
Measured before-and-after performance.
Remaining bottlenecks.
Migration and deployment requirements.
Risks and trade-offs.
Recommended next steps for million- and billion-record scaling.
Skeleton-first implementation coverage, shared components, navigation lifecycle, accessibility, measured loading performance, and remaining limitations.
Include a file-by-file summary of meaningful changes.

Clearly distinguish implemented work, proposed work, and unverified assumptions.

30.1 Required evidence tables
Deliver a route inventory with URL/component, dataset, cold/warm TTFB, SQL count/time, compressed props/JS, LCP or SPA useful-content timing, INP, CLS, root cause, change, before/after and verification status. Include SQL fingerprints and redacted plan evidence for bottlenecks, actual index impact, largest chunks and TSX responsibility changes, request waterfall changes, and skeleton time versus real data-ready time. Include unresolved routes, unavailable tools, unexecuted tests and explicit environment limits. Rank remaining risks by measured user impact. Link reproducible local trace/report artifacts where available. Do not invent baseline values for the supplied anonymous samples.

30.2 Mandatory backend refactoring evidence
Provide a controller-by-controller audit table with route or use case, original and final file/method lengths, mixed responsibilities, extracted classes, justification, tests and status. List services/actions/query objects created or reused, their ownership, dependencies and any remaining complexity exceptions. Show before/after backend folder structure, route/response compatibility evidence, authorization and transaction checks, query count/time, memory and latency where measured. Distinguish untouched simple controllers, completed extractions and remaining work. Do not claim that moving code between files improved runtime without measurements. No god controllers, god services or speculative abstraction layers may be introduced by this refactor.

30.3 V4 evidence and readiness matrix
Include a coverage matrix for backend boundaries, schema/query cost, concurrency/integrity, memory, frontend state and dependency graph, network, cache, queues, runtime capacity, lifecycle, security, resilience, backup/restore, code quality and regression gates. For each record baseline evidence, actual change, validation command/result, before/after measurement, status (implemented and verified / implemented but unverified / proposed / blocked), remaining risk and next action. Include per-route query and payload budgets, capacity assumptions and test dataset sizes; distinguish actual million/billion-scale tests from projections. Report controller/service line counts separately from runtime gains. Document failure-recovery tests, restore drill evidence and deployment/rollback requirements. No fabricated metrics or green status for unavailable tools.

30.4 V5 mandatory evidence and completion gates
Produce a full document-byte attribution table, initial versus subsequent Inertia response size, wire versus decoded bytes, TTFB versus complete document timing, SQL cumulative time and useful-content timing. Re-run the screenshot baseline under matched foreground conditions; measure current LCP, CLS and INP rather than assuming improvement.
Produce per-hot-path Eloquent/Builder/raw SQL/PDO comparison where PDO is considered, including semantic parity, peak memory, connection routing and observability. Reject complexity without meaningful measured benefit.
Produce SoftDeletes coverage and index matrix, active/deleted/restore authorization and uniqueness concurrency tests, aggregate/cache correctness and migration impact. Test against the actual database engine, not only SQLite substitutes for engine-specific behavior.
Produce Redis and deployment readiness matrix with connectivity, cache/session/queue isolation, invalidation, outage recovery, worker limits and production build results. Record unavailable infrastructure and unexecuted tests.
Execute in order: reproduce baseline and attribute HTML bytes; fix overfetching and critical SQL; audit indexes and soft-delete correctness; select hybrid access only with evidence; configure Redis/runtime safely; refine frontend and skeletons; run functional, security and performance regression tests. Preserve earlier workflow and all release gates. Do not stop at a plan when implementation is possible; do not claim completed work without evidence.
30.5 Mandatory visual audit evidence and acceptance
Deliver a route/tab/component-level Anti-Slop matrix: original visual issue, user task affected, badge/chip purpose, redundant versus meaningful information, action taken, retained or relocated fields, shared primitives reused, before/after evidence, accessibility checks, performance impact and verification status. Include representative before/after screenshots when available; record blocked browser checks separately. Report exceptions for retained operational badges and warnings. Verify every changed route preserves business functionality and information access, has a clear visual hierarchy, avoids redundant labels and decoration, and satisfies Section 19 and the skeleton-first policy. Never claim that fewer badges alone establish faster runtime or that a subjective appearance review proves accessibility.

31. Non-negotiable rules
Never use skeletons or deferred props to conceal slow essential data.

Never equate shorter TSX source files with faster runtime without bundle/render evidence.

Never claim query optimization, production readiness or a passing performance budget without verification.

Preserve Inertia as the primary navigation/data flow unless evidence justifies a change.

Preserve existing business logic.

Preserve working functionality.

Preserve authorization and event isolation.

Preserve route compatibility.

Do not load entire large datasets.

Do not render massive DOM trees.

Do not execute expensive operations synchronously when asynchronous processing is appropriate.

Do not add unnecessary dependencies.

Do not overengineer simple features.

Do not sacrifice data correctness for speed.

Do not fabricate benchmark results.

Do not use fake or placeholder production data.

Do not blindly apply generic UI templates.

Do not use decorative badges or pills as a default text treatment; retain meaningful statuses and essential information.

Do not trade accessible, discoverable information or business functionality for cosmetic minimalism.

Do not animate every data row.

Do not create massive monolithic TSX files.

Do not blindly add search, filters, or pagination to small datasets.

Do not introduce unnecessary abstractions.

Do not silently remove features.

Do not claim billion-scale readiness without supporting evidence.

Use skeletons as the sole initial page-content loading treatment; never force artificial loading delays or block the application shell for ordinary navigation.

Never expose stale data from a different event, tenant, or authorization scope during loading.

The final application must feel fast, compact, consistent, intuitive, reliable, and maintainable.

Prioritize correctness first, measured performance second, maintainability third, and visual refinement throughout the implementation.

Start by auditing the repository and mandatory reference pages. Then execute the improvements incrementally, verify each major change, and deliver the final implementation report.

Reference documentation for verification
Consult documentation matching the installed dependency versions before adopting any API.

Core Web Vitals: https://web.dev/articles/vitals
LCP diagnosis: https://web.dev/articles/optimize-lcp
Inertia documentation: https://inertiajs.com/
Laravel database monitoring: https://laravel.com/docs/12.x/database
Laravel deployment: https://laravel.com/docs/12.x/deployment
These references inform the audit; they do not establish the repository version or prove implementation results.

V5 technical references (match installed versions)
Laravel database / PDO: https://laravel.com/docs/12.x/database
Laravel query builder: https://laravel.com/docs/12.x/queries
PostgreSQL partial indexes: https://www.postgresql.org/docs/current/indexes-partial.html
MySQL composite indexes: https://dev.mysql.com/doc/refman/8.4/en/multiple-column-indexes.html
MySQL generated-column indexes: https://dev.mysql.com/doc/refman/8.4/en/generated-column-index-optimizations.html
Inertia: https://inertiajs.com/
