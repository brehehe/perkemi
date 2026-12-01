# Contents
- 8. API and Inertia payload optimization
- 8.1 Inertia critical-path contract (mandatory)
- 8.2 Mandatory initial HTML and Inertia payload reduction
- 9. Caching and Redis strategy
- 9.1 Cache capacity and failure isolation
- 9.2 Redis integration and production setup contract
- 10. Dashboard and analytical optimization
- 11. Queue, batch, and asynchronous processing
- 11.1 Resource budgets, backpressure and worker lifecycle
- 12. Large import and export optimization

8. API and Inertia payload optimization
Send only the data required by the current page or active tab.

Do not serialize entire Eloquent model graphs.

Use API Resources, DTOs, or explicit response mapping.

If the application uses Inertia.js, evaluate supported features such as:

Partial reloads.
Deferred props.
Lazy evaluation of optional props.
Conditional prop loading.
State preservation.
Scroll preservation.
Request cancellation and stale response protection.
Use only features supported by the installed Inertia version.

Do not reload the entire application when changing a single filter.

Separate critical data from optional or expensive data.

Examples:

Initial page: event identity, navigation, permissions, and active tab data.
Secondary request: charts, summaries, or optional statistics.
User interaction: dialogs, dropdown search results, and detailed record data.
Avoid unnecessary repeated requests.

Preserve compatibility with existing routes and frontend contracts.

8.1 Inertia critical-path contract (mandatory)
Inspect composer.lock, package lockfile, createInertiaApp configuration, page resolver, HandleInertiaRequests::share(), layouts and route links. Keep shared props small and universally needed; evaluate expensive closures lazily and exclude unused shared data. Do not execute a query before wrapping its result in a closure. Do not send all events, permissions matrices, dropdown options or counts globally. Retain authorization on every request including deferred and partial requests.

Use installed-version equivalents of lazy closures, optional props, deferred props, partial reloads and persistent layouts. Partial reloads are for the same page component; use correct only/except keys and include dependent props when filters change. Deferred groups must follow criticality and avoid request storms, duplicate aggregates and sequential waterfalls. Keep minimal identity, permissions, route metadata and available primary data in the initial response. Load expensive independent widgets after initial render; preserve real content on safe same-scope refresh. Avoid duplicating initial props with useEffect requests, copying props into global stores, or introducing a second router. Measure uncompressed JSON, compressed transfer, serialization cost and deferred completion separately. Verify validation redirects, history, cancellation, asset-version reloads and event/tenant isolation.

Use Inertia Link/router for internal compatible visits, normal navigation only where needed. Prefetch selectively if supported, respecting authorization, cache invalidation and network constraints. Never prefetch every admin link. A cold initial document cannot render React skeleton before required HTML/JS arrives; optimize TTFB and boot first. SSR is an optional measured trade-off, not a mandatory rewrite; test hydration and server overhead before adoption.

8.2 Mandatory initial HTML and Inertia payload reduction
User-reported baseline from the supplied screenshot: document request 3.53 s -> 1.37 s; HTML 3,578 KB -> 1,348 KB; prior LCP 3.82 s, CLS 0, INP 96 ms; current vitals not yet measured. User targets: document 100–500 ms, HTML 50–200 KB, LCP <=2.5 s, CLS <=0.1, INP <=200 ms. These are reported observations, not verified benchmarks. Confirm whether KB denotes decoded resource size or compressed transfer and whether document duration includes redirects/download; do not conflate with TTFB.

Capture the actual initial HTML response, headers, waterfall and subsequent Inertia JSON. Attribute bytes to root page props (including escaped JSON), shared props, route definitions, inline SVG/base64, translations, permissions, navigation, debug output, SSR markup, inline scripts/styles and other sources. Report top keys by UTF-8 bytes with safe redaction; never persist sensitive payloads in public artifacts.
Audit HandleInertiaRequests, root Blade view, route helper exports (if present), middleware, resource serialization, model appends and nested relations. Replace whole models and global datasets with minimal authorized projections. Avoid sending all routes, all events, all users, dropdown options, inactive tabs and full permission matrices where not needed. Restrict route manifests only after verifying client route compatibility.
Keep primary usable data and authorized shell on critical path; defer independent heavy data using installed-version mechanisms. Avoid eager evaluation before closures. Use partial reload for same component, not a replacement for route navigation. Group independent deferred requests to avoid storms; measure all data-ready time, not just initial HTML.
Keep HTML, Inertia JSON, JS/CSS and image sizes separate. Measure decoded bytes and wire bytes (gzip/Brotli where supported), serialization time and browser parse cost. Compression does not fix overfetching. Private responses must not be cached publicly; configure correct Vary behavior for Inertia and compression at the serving layer.
For simple initial document routes aim for decoded HTML <=200 KB (50–200 KB planning range) and document completion p95 <=500 ms (100–500 ms planning range) on a documented production-like local/regional network. Retain earlier budgets for compressed props/JS. Define explicit exceptions for complex routes; never remove required content or weaken authorization merely to meet a byte target.
9. Caching and Redis strategy
Inspect existing cache infrastructure.

Use Redis or the existing supported cache backend when appropriate.

Evaluate caching for:

Dashboard summary cards.
Aggregated statistics.
Frequently accessed event metadata.
Reference data.
Expensive read-only queries.
Frequently used configuration.
Stable lookup values.
Use scoped cache keys containing relevant dimensions:

Tenant identifier.
Event identifier.
User or permission scope, when required.
Filter parameters.
Date range.
Cache version.
Prevent cross-tenant or cross-user data leakage.

Implement appropriate:

TTL.
Cache invalidation.
Atomic locks.
Cache stampede protection.
Stale-while-revalidate where supported and safe.
Cache warming for high-value predictable workloads.
Cache hit-rate monitoring.
Do not cache every arbitrary filter combination.

Do not rely on caching to hide incorrect or unoptimized database queries.

Do not serve stale transactional, financial, or availability information when business correctness requires fresh data.

Invalidate relevant caches after successful committed changes.

9.1 Cache capacity and failure isolation
Classify each cache by owner, scope, freshness requirement, key cardinality, TTL, invalidation trigger and maximum footprint. Keep sensitive responses private; cache hashed static assets separately from authenticated Inertia data. Include tenant/event and permission scope when necessary; invalidate after committed writes and permission changes. Avoid unbounded keys, large serialized graphs and indefinite retention. Use TTL jitter, bounded single-flight locks and safe stale-while-revalidate only for data that permits staleness. Measure hit rate, miss latency, eviction, memory and hot keys. Prevent a Redis outage or cold cache from flooding the database: use bounded fallback, backoff, load shedding or explicit unavailable states. Do not mix evictable cache with correctness-critical queue/session/lock storage without evaluating isolation and eviction behavior. Test failure, concurrent misses, invalidation races and recovery.

9.2 Redis integration and production setup contract
Inspect existing Redis version, deployment topology, PHP extensions and Laravel configuration. Prefer PhpRedis when available and benchmarked; use Predis when compatible and justified. Do not install or switch clients blindly. Verify the actual configured driver and connection with a scoped smoke test.
Produce a version-matched .env.example and configuration/runbook, without secrets. Evaluate REDIS_CLIENT, host/port or URL, authentication/TLS, connection and read timeouts, prefix, cache store, session driver and queue connection using the installed Laravel config keys. CACHE_STORE versus older CACHE_DRIVER must be verified. Never overwrite real .env or rotate credentials without authorization.
Separate disposable cache from durable queue/session workloads where reliability requires it, ideally via separate instances with independent memory and eviction policies. Logical Redis databases/prefixes isolate names, not memory or eviction; Redis Cluster restrictions must be respected. Cache may use measured eviction; queue/session must not be silently evicted. Size memory, persistence, replication and failover according to RPO/RTO and workload.
Use bounded TTL with jitter, scoped key versions, locks with ownership and finite duration, and after-commit invalidation. Avoid KEYS, FLUSHALL, FLUSHDB and global cache clearing on shared production infrastructure. Use bounded SCAN only when necessary; avoid huge values, unbounded sets and hot keys.
Configure cache miss and Redis outage behavior with timeouts, bounded fallback and load shedding; avoid database stampedes. Do not fail open on authorization, sessions or transactional constraints. Test cache hit/miss, invalidation on delete/restore, concurrency, outage, worker restart and cross-event isolation.
For Redis queues, align worker timeout below retry_after with sufficient margin, configure retries/backoff, idempotency, worker memory/restart limits, queue priorities and concurrency. Evaluate Horizon only if compatible. Separate bulk imports/exports from interactive jobs. Dispatch dependent work after commit where appropriate.
Monitor Redis memory, evictions, latency, connections, hit rate, persistence/failover health and queue backlog. Do not expose Redis publicly; use network restrictions, ACLs and secret management.
10. Dashboard and analytical optimization
Never recompute every dashboard statistic from billions of raw records on every page request.

Evaluate:

Incremental aggregation.
Summary tables.
Read models.
Scheduled aggregation jobs.
Cached KPI responses.
Materialized views where supported.
Precomputed chart datasets.
Time-bucket aggregation.
Potential summary tables may include:

event_daily_statistics
event_registration_summary
event_payment_summary
event_attendance_summary
These names are examples only. Inspect existing schema before creating anything.

Requirements:

Aggregate by relevant business dimensions.
Update summaries incrementally where possible.
Handle duplicate events safely.
Handle updates and deletes correctly.
Support reconciliation with source-of-truth data.
Track last successful aggregation time.
Clearly communicate stale or delayed statistics when applicable.
Keep critical transactional values accurate.
Never send millions of chart data points to the browser.

Use appropriate time buckets and bounded chart resolutions.

Dashboard widgets must not block initial page rendering while expensive analytics are loading. Give each independent widget a structure-matched skeleton and reveal it as soon as authorized data is available.

11. Queue, batch, and asynchronous processing
Move expensive operations out of synchronous HTTP requests when appropriate.

Examples:

Large imports.
Large exports.
Bulk updates.
Bulk deletions.
Report generation.
Email notifications.
Statistical recalculation.
Historical data migration.
Large reconciliation processes.
File processing.
Use appropriate Laravel features:

Jobs.
Queues.
Bus batches.
chunkById().
lazyById().
Streaming.
Bulk inserts.
Upserts.
Database-native set-based operations.
Do not process millions of records inside a single HTTP request.

Implement:

Bounded batch sizes.
Controlled concurrency.
Retry and backoff policies.
Idempotent jobs.
Duplicate job prevention.
Failed job handling.
Timeout policies.
Progress tracking.
Checkpointing for long-running tasks.
Cancellation where feasible.
Backpressure and rate limiting.
Use Laravel Horizon only if compatible with the existing Redis queue infrastructure.

Separate high-priority interactive workloads from heavy background workloads.

Never compromise transactional correctness for speed.

11.1 Resource budgets, backpressure and worker lifecycle
Define queue classes by latency sensitivity and workload cost. Limit workers, batch sizes and per-event concurrency against database connection and CPU capacity; prevent bulk jobs from starving interactive traffic. Set job timeout, retry visibility and worker termination settings coherently for the installed queue driver. Use bounded exponential backoff with jitter, finite retries, failed-job review, idempotency and resumable checkpoints. Do not retry permanent validation errors. Pass identifiers and scoped criteria rather than large model graphs. Re-check relevant authorization and business state at execution and download. Monitor queue age, throughput, failures, peak RSS and database contention. Recycle long-lived workers safely and verify deployments restart them when required. Test crash recovery, duplicate delivery, partial completion, cancellation and concurrent interactive load.

12. Large import and export optimization
Import
Stream large files instead of loading entire files into memory.
Validate records incrementally.
Use bounded batches.
Prevent duplicate imports.
Support row-level error reporting.
Use bulk database operations where appropriate.
Provide job progress and completion status.
Avoid long database locks.
Export
Generate large exports asynchronously.
Stream or chunk results.
Avoid loading all records into memory.
Split oversized exports into appropriate files or formats.
Store generated files securely.
Apply expiration and access control.
Provide a clear download state when processing is complete.
Never freeze the browser while processing large files.

The UI should respond immediately with a meaningful accepted or processing state.

