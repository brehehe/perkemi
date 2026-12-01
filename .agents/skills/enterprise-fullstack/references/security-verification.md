# Contents
- 24. Event isolation, authorization, and security
- 24.1 Security hardening and abuse resistance
- 25. Performance monitoring and observability
- 25.1 Runtime capacity, observability and resilience
- 26. Performance acceptance targets
- 26.1 Initial internal performance budgets and release gates
- 26.2 V4 resource and interaction budgets
- 27. Testing strategy
- 100 records.
- 1 million records.
- 27.1 Mandatory end-to-end performance regression suite
- 27.2 Controller and service refactoring regression tests
- 27.3 Automated quality and architecture governance
- 27.4 Anti-Slop visual and information regression tests
- 28. Safe migration and production deployment
- 28.1 Data lifecycle, backup and disaster recovery
- 28.2 Full-stack reproducible setup and deployment runbook

24. Event isolation, authorization, and security
The application uses event-specific navigation through event_id.

Treat event_id as untrusted request input.

Validate:

Event existence.
Event ownership or membership.
User access permission.
Tenant scope, if applicable.
Allowed actions.
Related record ownership.
Ensure event scope is consistently applied to:

Queries.
Relations.
API responses.
Cache keys.
Background jobs.
Reports.
Exports.
Imports.
Bulk operations.
Prevent:

IDOR vulnerabilities.
Cross-event data leakage.
Cross-tenant cache leakage.
SQL injection.
Unsafe dynamic sorting.
Mass assignment vulnerabilities.
Unbounded resource consumption.
Unauthorized export access.
Race conditions.
Use allowlists for sortable columns and supported filters.

Never rely on frontend visibility as the only authorization mechanism.

24.1 Security hardening and abuse resistance
Audit authentication/session lifecycle, CSRF, XSS, mass assignment, parameter binding, object-level authorization, CORS where relevant, upload size/type/content checks, private storage and signed download expiry. Prevent unsafe HTML rendering, arbitrary sort identifiers, path traversal and accidental PII exposure. Verify policy enforcement on all routes, deferred requests, jobs, exports and cached data; test cross-event and cross-tenant access explicitly. Apply scoped rate limits and resource limits to expensive search, export and authentication endpoints. Audit dependency vulnerabilities using existing compatible tooling; review fixes instead of automatically upgrading major versions. Keep secrets out of source, browser props, logs and test artifacts. Preserve audit trails for sensitive business changes; use redaction and access controls. Security failures cannot be waived to meet performance budgets.

25. Performance monitoring and observability
Establish measurable baselines and monitor:

API latency p50, p95, and p99.
Database query duration.
Query count per request.
Rows examined versus rows returned.
Database CPU and I/O.
Lock contention.
PHP memory usage.
Cache hit rate.
Queue depth.
Queue processing duration.
Failed jobs.
Frontend bundle size.
React render duration.
Browser long tasks.
LCP.
INP.
CLS.
Use compatible existing tools or evaluate:

Laravel Pulse.
Laravel Telescope in appropriate environments.
Laravel Horizon.
Database slow query logs.
React DevTools Profiler.
Browser Performance tools.
Lighthouse.
Application performance monitoring.
Do not enable unrestricted debugging or detailed query recording in production.

Avoid exposing sensitive information in logs.

25.1 Runtime capacity, observability and resilience
Inventory PHP-FPM/process limits, OPcache, autoload, session driver, web server compression/timeouts, DB pools, Redis memory and queue workers. Calculate connection demand across web, jobs and scheduled processes with headroom; measure saturation, CPU, RSS, disk I/O, network and lock waits under realistic mixed workloads. Do not copy tuning values blindly. Evaluate long-lived runtimes only with evidence and request-state isolation tests.

Use correlated request/job identifiers, sampled traces, structured redacted logs and low-cardinality metrics. Monitor error rates, saturation, queue age, cache misses and real user latency; define actionable alerts and owners. Never instrument every record or expose private payloads. Define timeout budgets across dependencies; retry only safe operations with finite backoff. Isolate optional widget failures, handle expired sessions and network interruptions, and use controlled degradation rather than unlimited retries. Test Redis failure, database timeout, job failure and recovery in safe environments. Report unavailable monitoring and untested failure modes.

26. Performance acceptance targets
Treat these as initial benchmark objectives, not unconditional guarantees.

Typical indexed queries: target 50 ms or less.
Interactive API responses: target p95 of 300 ms or less.
Cached dashboard summary API: target 200 ms or less.
Initial page LCP: target 2.5 seconds or less.
INP: target 200 ms or less.
CLS: target 0.1 or less.
Search debounce: approximately 250–400 ms.
Default table page size: 25 records.
Maximum regular page size: 100 records unless justified.
Interactive response time and total background processing time must be measured separately.

Use production-representative workloads and document:

Dataset size.
Hardware.
Database configuration.
Concurrent users.
Cache state.
Network conditions.
Benchmark methodology.
If a target cannot be achieved, identify the bottleneck, measured results, and next recommended improvement.

Do not fabricate performance improvements or benchmark results.

26.1 Initial internal performance budgets and release gates
These are proposed engineering targets to calibrate against baseline and environment, not promises or official thresholds except the Core Web Vitals good thresholds. Define route classes (simple CRUD, dashboard, complex analytics) and document approved exceptions.

Metric	Starting target / investigation threshold
Field Core Web Vitals p75	LCP <=2.5 s, INP <=200 ms, CLS <=0.1
Production-like local simple route LCP	aim <=1.5 s; investigate reproducible >2.5 s
Same-scope warm SPA navigation to useful content	aim p95 <=700 ms
Uncached interactive navigation to primary data	aim p95 <=1.5 s on defined test network
TTFB (initial document)	aim <=800 ms; inspect server and network components
Cumulative SQL time for typical interactive endpoint	aim p95 <=100 ms; justify exceptions
Initial compressed Inertia JSON for simple list	start <=100 KiB; measure and calibrate
Initial compressed JS transfer for simple cold route	start <=250 KiB including shared chunks; calibrate
Main-thread tasks	investigate tasks >50 ms on interaction path
Skeleton visual stability	target CLS 0 for skeleton replacement
Do not compare dev-mode and production numbers as equivalent. Separate initial document LCP from SPA navigation timing; use custom performance marks for Inertia visit start, shell, primary data and content commit, with names supported by the installed runtime. Do not claim a new standard LCP for every client-side navigation unless measurement support is verified. Use real-user monitoring where permitted, aggregate p75 by device and route with privacy safeguards; distinguish missing metrics from zero. Record cold/warm and p50/p95 separately; do not average percentiles. Define query-count, payload, bundle and latency baselines per route; reject reproducible material regressions (initial alert threshold 10% beyond measurement noise) unless justified and reviewed. Never weaken security or omit necessary content to pass a budget.

26.2 V4 resource and interaction budgets
Extend existing budgets with an internal INP aspiration of <=100 ms for typical interactions (official good threshold remains <=200 ms), zero unnecessary N+1 queries, duplicate requests, inactive-tab requests and artificial delays, and zero tolerated cross-scope leaks. Investigate browser long tasks over 50 ms. Establish measured per-route PHP peak-memory, query-count, rows-examined, request-count, DOM-size and per-worker RSS budgets; establish connection, queue-age and throughput limits from actual capacity. Use realistic cold/warm and mixed read/write workloads. Report percentiles and error rates together; do not improve latency by rejecting legitimate work or hiding essential content. Treat targets as calibrated engineering objectives, not universal guarantees. Require documented exceptions, owners and follow-up for material regressions; correctness and security are non-negotiable.

27. Testing strategy
Add or improve tests for:

Existing business functionality.
Event and tenant isolation.
Authorization.
Request validation.
Search and filtering.
Sorting.
Pagination.
Cursor navigation.
Cache invalidation.
Background jobs.
Job idempotency.
Concurrent operations.
Imports and exports.
Dashboard aggregation correctness.
Empty and error states.
Responsive behavior.
Tab navigation.
Skeleton lifecycle, slow requests, cancellation, cached navigation, error recovery, and cross-event loading isolation.
Where suitable, use:

Laravel PHPUnit or Pest.
Existing React testing tools.
Playwright or existing browser testing tools.
Load-testing tools such as k6 or equivalent.
Test with representative dataset sizes:

100 records.
10,000 records.
100,000 records.
1 million records.
Larger datasets when infrastructure permits.
Evaluate projected billion-scale behavior using execution plans, realistic cardinality, storage estimates, and controlled benchmarks.

Clearly distinguish actual billion-record testing from extrapolation.

Never generate billions of records on a production database merely to test performance.

27.1 Mandatory end-to-end performance regression suite
Run existing PHP and TypeScript tests, lint, type check and production build. Add route matrix smoke tests and representative browser traces for direct entry, navigation, cached revisit, active/inactive tabs, rapid filter typing, slow network, failures and event switching. Assert only required props are evaluated, no inactive tab requests, bounded SQL counts, no duplicate requests, no full reload on ordinary internal navigation, correct stale response cancellation and skeleton lifecycle. Check actual primary data correctness alongside timing. Test small and realistically large datasets; run safe concurrent load tests outside production. Record command, exit status, output and artifacts. Add CI budget checks for build size and deterministic query counts; use repeated controlled timing runs for noisy latency tests. No claims of successful tests without execution.

27.2 Controller and service refactoring regression tests
Add or extend HTTP feature tests for route names, methods, bindings, middleware, request validation, policy decisions, event/tenant isolation, redirects, flash messages, status codes, Inertia component names and props, including partial/deferred requests. Cover success, invalid input, missing records, unauthorized records and errors. Test extracted actions/services for business rules, transaction rollback, concurrent mutations, idempotency and required model events or external side effects. Use real database integration tests for query objects, filtering, sorting and pagination; verify query counts do not grow linearly with returned rows. Mock only appropriate external boundaries; do not mock away SQL behavior or authorization. Verify queued work and after-commit behavior with suitable integration tests. Run existing static analysis and formatting checks; do not introduce a new dependency solely to enforce line limits. Compare before/after query cost, memory and latency under equivalent conditions; reject material unexplained regressions.

27.3 Automated quality and architecture governance
Use existing compatible PHP formatting/static analysis (Pint, PHPStan/Larastan if available), TypeScript checking, ESLint, formatting, PHPUnit/Pest and browser tests. Discover installed commands from manifests and CI; do not assume tools exist or add dependencies without justification. Audit circular imports, duplicate logic, unsafe assertions, mixed responsibilities and unbounded queries. Introduce targeted architecture tests or rules when maintainable; avoid arbitrary file-length failures. Preserve strict typing and avoid suppressions merely to pass checks. Record existing failures separately from introduced failures. Add deterministic CI checks for query growth, payload shape, authorization and bundle budgets; use controlled repeated performance jobs for noisy timing. Test concurrency, idempotency, rollback, cache outage, queue recovery, memory growth, keyboard interactions and representative production-like workloads. Track technical debt with evidence, severity, owner and remediation criteria. Do not claim tests passed unless executed.

27.4 Anti-Slop visual and information regression tests
Capture before/after views of representative routes and all materially changed layouts at supported desktop, tablet and mobile widths, light/dark mode where available, with realistic long labels, statuses, empty results and loading states. Use existing browser/test tooling; do not add a visual test framework without justification. Check keyboard navigation, focus, accessible status labels, contrast, action discoverability, permission-based visibility, financial/status accuracy and skeleton geometry. Record badge counts by purpose before/after as an audit signal, not a quota; verify retained statuses and removed wrappers against the information inventory. Review actual DOM nodes, render cost, payload and bundle impact where material. Reject improvements that conceal necessary information, introduce horizontal page overflow, duplicate requests, slow initial content, or regress established performance budgets. Report screenshots and untested states explicitly; do not claim visual verification without browser evidence.

28. Safe migration and production deployment
Database and architecture changes must be production-safe.

For large tables:

Evaluate online or concurrent index creation where supported.
Avoid unnecessary table rewrites.
Estimate migration time and disk requirements.
Use incremental backfills.
Make backfills resumable.
Control migration workload.
Avoid long exclusive locks.
Prepare rollback or forward-recovery procedures.
Maintain compatibility during rolling deployments where required.
Do not automatically execute destructive production migrations.

Do not delete existing business data.

Do not replace authentication, routing, database architecture, or major dependencies without justification.

Do not perform irreversible changes without explicit approval.

28.1 Data lifecycle, backup and disaster recovery
Classify hot, warm and cold data by actual access and retention requirements. Forecast growth and storage costs; evaluate archival and partitioning only where they preserve query performance, integrity and reporting. Define retention, legal/business holds, audit requirements, authorized deletion and restore procedures before moving or deleting data. Never delete financial/audit data merely for speed. Use resumable bounded archival and verification of counts, checksums or business totals; maintain lookup and reporting compatibility. Define recovery point and recovery time objectives with stakeholders. Verify backup encryption, access, retention and restore drills in isolated environments; a backup is not proof of recoverability. Plan safe rollouts with backward-compatible schema changes, worker restart, health checks, rollback/forward recovery and monitoring. Do not execute destructive changes, production load tests or infrastructure changes without authorization.

28.2 Full-stack reproducible setup and deployment runbook
Detect exact PHP/Laravel, database, Redis, Node/package-manager, React, TypeScript, Inertia adapter and Vite versions from manifests, lockfiles and runtime. Keep supported existing versions; propose upgrades separately with compatibility evidence. Inspect OS/service manager and existing Docker/Sail or native deployment before choosing commands.
Provide prerequisites, required PHP extensions (including PDO driver and Redis client as applicable), reproducible lockfile-based Composer and frontend install, safe environment template, key/session setup for new environments only, database connectivity, Redis connectivity, queue/scheduler startup, asset build and smoke tests. Never regenerate an existing APP_KEY or overwrite existing database data.
Distinguish local development from staging/production. Use existing package manager and scripts; production examples may include composer install --no-dev --optimize-autoloader, npm ci and npm run build only where the lockfile/scripts match. Use version-compatible Laravel config/route/view caching after validation; no blanket optimize:clear on production. Ensure APP_DEBUG=false in production, correct public web root, secure cookies and trusted proxy configuration. Keep Vite HMR, Xdebug and verbose diagnostics out of production.
Provide PHP-FPM/OPcache and web server tuning based on measured worker RSS, CPU, RAM and connection capacity. Bound FPM and queue concurrency against database and Redis connections. Configure hashed asset caching and compression; protect private HTML/JSON and uploads. Evaluate Octane/SSR only with evidence.
Document service supervision for queues, scheduler (one coordinated execution where required), health checks, graceful worker restart on deployment, migration approval, backup/restore, rollback, and zero/low downtime strategy appropriate to existing infrastructure. Provide safe staging commands and clearly label production steps requiring approval. Never run destructive commands such as migrate:fresh, db:wipe, forceDelete or Redis flush against existing production data.
Deliver actual configuration diffs, environment variables without secrets, commands executed with exit status, deployment checklist and unresolved prerequisites. Do not claim Redis, PHP extensions or production services are installed unless verified.
