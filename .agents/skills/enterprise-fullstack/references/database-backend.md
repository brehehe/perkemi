# Contents
- 5. Database optimization for millions and billions of records
- 5.1 Query efficiency
- 5.2 Index strategy
- 5.3 Large-scale database architecture
- 5.4 Mandatory query regression guardrails
- 5.5 Schema, query cost and storage engineering
- 5.6 Hybrid database access: Eloquent, Query Builder, bound SQL and native PDO
- 5.7 Mandatory full index inventory and SoftDeletes engineering
- 6. Intelligent pagination strategy
- 7. Laravel backend architecture
- 7.1 PHP request-path and runtime overhead
- 7.2 Mandatory thin-controller audit and refactoring
- 7.3 Responsibility allocation and service design
- 7.4 Illustrative feature-oriented backend structure
- 7.5 Transaction, query and big-data boundaries
- 7.6 Safe incremental extraction procedure
- 7.7 Backend boundaries, integrity and concurrency

5. Database optimization for millions and billions of records
5.1 Query efficiency
Audit all frequently executed database queries.

Avoid:

SELECT * when only specific columns are required.
Unbounded get() operations.
Model::all() on potentially large tables.
Loading entire tables into PHP memory.
Performing filtering, sorting, or pagination in PHP collections for large datasets.
Unnecessary relationship loading.
N+1 queries.
Repeated database queries inside loops.
Repeated COUNT(*) queries on huge datasets.
Deep OFFSET pagination.
Unnecessary DISTINCT operations.
Unnecessary joins.
Expensive correlated subqueries without justification.
Functions or casts on indexed columns that prevent efficient index usage.
Unbounded wildcard searches such as LIKE '%keyword%' on large tables without suitable search indexes.
Prefer:

Selecting required columns only.
Database-side filtering and sorting.
Eager loading only required relationships.
Constrained eager loading.
Efficient joins or EXISTS queries where appropriate.
Indexed date-range queries.
Query Builder for high-volume operations where Eloquent hydration is unnecessary.
Parameter binding.
Bounded result sets.
Stable and deterministic ordering.
Cursor or keyset pagination.
Always verify improvements using execution plans and realistic workloads.

5.2 Index strategy
Inspect existing indexes before adding new indexes.

Evaluate indexes for:

event_id
tenant_id, if applicable
Foreign keys
Status fields
Frequently searched fields
Date-range filters
Sorting fields
Composite filter combinations
Unique business constraints
Potential composite indexes may include:

(event_id, created_at, id)
(event_id, status, created_at, id)
(tenant_id, event_id, created_at, id)
These are illustrative examples, not mandatory migrations.

Determine actual index column order using query predicates, sorting requirements, selectivity, database engine behavior, and EXPLAIN results.

Avoid redundant, overlapping, or excessive indexes.

Consider covering indexes only where justified.

Evaluate UUID storage efficiency and index size. Do not change existing primary key types or UUID formats without compatibility analysis and a migration plan.

Use EXPLAIN or EXPLAIN ANALYZE where safe and supported.

Never execute expensive production diagnostics without understanding their impact.

5.3 Large-scale database architecture
When justified by measured workload, evaluate:

Table partitioning.
Partition pruning.
Read replicas.
Connection pooling.
Archival of historical records.
Data retention policies.
Dedicated analytical storage.
Horizontal database scaling.
Sharding.
Materialized views where supported.
Incrementally maintained summary tables.
Dedicated search engines.
Do not introduce distributed infrastructure solely because record counts are large.

Respect database-specific limitations involving partitions, foreign keys, uniqueness, transactions, and migrations.

Maintain data integrity and tenant isolation.

5.4 Mandatory query regression guardrails
For each critical endpoint record normalized SQL fingerprints, count, cumulative SQL time, slowest query, duplicate fingerprints, rows examined/returned, estimated versus actual cardinality where supported, and index usage. Profile authorization, middleware, shared props, model accessors, resources, appended attributes, observers, navigation counters and dropdowns as well as controllers. Detect N+1 in Blade and React-related server serialization. Enable lazy-loading violation detection in development/test where supported; do not introduce uncontrolled production failures.

Test query counts at multiple page sizes and relationship cardinalities. Interactive list query counts must not grow linearly with returned rows. Prefer bounded eager loading with necessary key columns, withExists or indexed existence checks when only existence is needed, and constrained aggregates when justified. Do not replace N+1 with enormous joins or unbounded eager loads. Compare plans before and after using realistic distributions, including large events, skewed status values, empty results and deep navigation. Parameterize SQL and allowlist sort/filter identifiers. Keep date predicates sargable; use half-open ranges with correct timezone handling. Avoid exact totals where not necessary; never substitute estimates for legally or financially required totals.

Measure cold and warm cache behavior separately, including cache misses under concurrency. Check lock waits, transactions, pool saturation, replica lag and write amplification. Evaluate index changes against read/write cost and storage. Use safe non-executing EXPLAIN first; EXPLAIN ANALYZE executes statements and must be restricted to safe workloads. Use sampled/redacted query monitoring and cumulative query-time hooks supported by installed Laravel; never log secrets or raw PII. Add regression tests for bounded query counts and critical query shapes, with documented per-route budgets rather than a universal arbitrary count.

5.5 Schema, query cost and storage engineering
Inventory column types, nullability, constraints, foreign keys, cardinality, row widths, index sizes, data growth, hot keys and skewed tenant/event distributions. Estimate storage including indexes, replication, temporary space and backup overhead.
Use exact decimal or appropriately scaled integer representations for money; preserve rounding and currency rules. Verify timezone handling and half-open date predicates. Do not change UUID formats, primary keys or precision without a compatibility and migration plan.
Use database constraints to enforce business uniqueness and integrity. Audit soft-delete uniqueness semantics, cascade effects, orphan records and nullable values before adding constraints. Prefer structured indexed fields for frequently queried JSON attributes when evidence supports migration; avoid selecting large text/blob columns in lists.
Investigate full scans, sort spills, temporary tables, cardinality misestimates, lock waits, buffer misses and write amplification using engine-specific diagnostics. Compare plans with realistic data skew and concurrent writes. Maintain statistics and engine-appropriate maintenance policies. Do not blindly force indexes or denormalize.
Apply a zero-unbounded-large-query policy across controllers, services, commands, exports, scheduled jobs, validation, model accessors and serialization. Every interactive list or lookup must have a server-enforced limit; bound expensive filter ranges and complexity where compatible with business requirements. Large offline scans must have explicit batch size, checkpoints, resource budgets and cancellation or recovery semantics.
Avoid offset-based deep batch scans, huge IN lists, excessive joins, per-row network calls and loading all IDs. For mutable data, use a stable indexed traversal key, define snapshot or watermark semantics, and handle concurrent updates/deletes. Verify driver buffering before claiming streaming is constant-memory.
Acceptance: document query plans, rows examined, memory, I/O, index/write trade-offs and data correctness; prove that ordinary paginated operations remain bounded as dataset size grows.

5.6 Hybrid database access: Eloquent, Query Builder, bound SQL and native PDO
Retain Eloquent for domain writes, relationships, casts, observers, policies and lifecycle behavior where needed. Prefer Query Builder or explicit projection for high-volume read models. Use bound raw SQL through Laravel's connection for complex set-based queries, CTEs and window functions when supported and measured.
Native PDO is an optional, benchmark-driven hot-path implementation, never a blanket replacement. Compare identical SQL, result shape, transaction semantics, query plan, warm/cold latency, p95, CPU and peak memory across all four approaches. Optimize SQL and indexing before bypassing abstractions.
Reuse the correct Laravel-managed connection via DB::connection()->getPdo() where appropriate. Do not create independent per-request connections or enable persistent PDO connections by default. Explicitly preserve read/write routing, sticky reads, transaction ownership, connection recovery, timezone and driver options. Do not call PDO commit/rollback inside a Laravel-managed transaction.
Use prepared statements, typed parameter binding and allowlisted identifiers. Evaluate native versus emulated prepares per driver; do not change global settings blindly. Never concatenate user-controlled SQL. Prefer explicit associative fetch mode and bounded result sets; avoid fetchAll for unbounded results.
Raw SQL and Query Builder do not automatically apply Eloquent global scopes, SoftDeletes, casts, observers or model events. Enforce authorized event/tenant scope and active-record predicates for every relevant table and join; preserve write invariants, audit logs, timestamps, cache invalidation and after-commit behavior explicitly. Test parity against the existing implementation.
PDO bypasses some Laravel query instrumentation, retry and modification tracking. Add redacted timing and error metrics and preserve read-after-write consistency explicitly. Keep PDO inside a focused Query Object or specialized infrastructure adapter, never scattered through controllers or TSX.
Streaming: distinguish PHP iteration from driver buffering. For MySQL unbuffered reads use a dedicated managed connection only if justified; close cursors in finally and do not run another statement on that connection until consumed. Prefer bounded keyset batches for resumable work. Never hold long-lived snapshots unnecessarily. Select batch size from measured memory, lock duration and throughput.
Illustrative bounded read, assuming authorization has already resolved the event and the table uses SoftDeletes (adapt schema and types):

$rows = DB::table('registrations')
    ->select(['id', 'name', 'status', 'created_at'])
    ->where('event_id', $authorizedEventId)
    ->whereNull('deleted_at')
    ->orderByDesc('created_at')->orderByDesc('id')
    ->cursorPaginate(25);
For a measured PDO alternative, use the same predicates and ordering, bind a bounded integer LIMIT, fetch only requested rows, and implement validated keyset navigation if pagination is required. Do not replace this example with unbounded fetchAll or drop tenant constraints where applicable.

5.7 Mandatory full index inventory and SoftDeletes engineering
Inspect actual database engine/version, migrations and live schema. Inventory primary, unique, foreign-key, composite, expression, partial and existing deleted_at indexes, size, cardinality, usage over representative periods, statistics freshness and write amplification. Do not infer unused indexes from a short observation window.
Map each important query fingerprint to equality predicates, range predicates, joins, sort direction, tie-breaker and projection. Examine EXPLAIN first; use executing plans only in safe controlled environments. Compare rows examined, filesort/temporary work, buffers, estimates, latency, lock waits and write throughput before/after.
Audit every model using SoftDeletes and every raw read/write path, including joins, relation counts, validation uniqueness, reports, cache, exports, jobs, restore, withTrashed and onlyTrashed. Default active queries must exclude deleted records. For outer joins, put predicates in the correct ON/WHERE position to preserve semantics. Do not add SoftDeletes to every model indiscriminately.
Illustrative MySQL/InnoDB candidate for active event lists: (event_id, deleted_at, created_at, id); add tenant_id or status in appropriate positions only if the real predicates and plans justify it. Do not blindly add a standalone deleted_at index or every permutation. Low selectivity alone does not determine composite-index value.
Illustrative PostgreSQL candidate: CREATE INDEX idx_reg_active_event_date ON registrations (event_id, created_at DESC, id DESC) WHERE deleted_at IS NULL; Evaluate separate deleted-record access patterns and index predicate compatibility. Use engine-specific online/concurrent migration procedures and document transaction restrictions.
Decide whether business identifiers remain reserved after deletion or can be reused. A unique composite (event_id, email, deleted_at) does NOT reliably enforce active-only uniqueness under default NULL-distinct semantics in MySQL/PostgreSQL. PostgreSQL can use a unique partial index on (event_id, email) WHERE deleted_at IS NULL; MySQL can evaluate a generated nullable active-marker (1 for active, NULL for deleted) with a unique key on non-null business key columns plus marker. Verify actual engine, collation, NULL semantics, normalized keys, tenant scope and existing duplicates before migration. Handle restore conflicts atomically and surface a meaningful error. Never rely solely on application validation for concurrent uniqueness.
Preserve auditability, retention and referential integrity. Soft delete is an UPDATE, not a foreign-key cascade; explicitly define child visibility, restore and authorized purge semantics. Invalidate cache and reconcile aggregates after committed delete/restore. Never forceDelete, truncate, purge or archive existing business data without an approved policy and explicit authorization for destructive operations.
Measure active/deleted ratios, table/index growth and maintenance needs (e.g. PostgreSQL vacuum/analyze or engine-specific statistics maintenance). Plan bounded archive/prune jobs only when approved. Do not run blocking rebuilds or maintenance blindly. Test migrations with representative table size, disk headroom, replication impact and rollback/forward recovery.
Deliver an index decision matrix: table, existing index, query, candidate, plan evidence, read/write impact, migration risk, keep/add/remove recommendation, execution and verification status.
6. Intelligent pagination strategy
Choose pagination based on actual UX and dataset characteristics.

Small datasets
Use normal pagination when exact totals and page numbers are inexpensive and useful.

Large datasets
Prefer simple pagination when next and previous navigation is sufficient.

Very large datasets
Prefer cursor or keyset pagination.

Requirements:

Stable, deterministic, indexed ordering.
Unique tie-breaker column.
Validated cursor input.
Cursor reset when filters or sorting change.
Correct handling of concurrent inserts and deletes.
No unnecessary exact total count.
No loading all records.
Default page size: 25 records.

Allowed page sizes where useful:

10
25
50
100
Enforce server-side maximum page size.

Do not expose unlimited page size or an unsafe "Show All" option.

Do not force numeric page navigation onto cursor-paginated datasets.

For massive datasets, provide previous and next controls, meaningful filtering, and optional clearly labeled approximate totals when appropriate.

7. Laravel backend architecture
Keep controllers focused on HTTP concerns.

Separate complex logic into appropriate components:

Form Requests
Actions
Services
Query Objects
Filters
DTOs
API Resources
Policies
Jobs
Events and Listeners
Domain-specific modules
Use these abstractions only when they improve clarity or reuse.

Avoid unnecessary repository patterns and excessive layers that simply forward calls.

Recommended illustrative structure:

app/
├── Domain/
│   └── Event/
│       ├── Actions/
│       ├── Services/
│       ├── Queries/
│       ├── Data/
│       ├── Filters/
│       └── Jobs/
├── Http/
│   ├── Controllers/
│   │   └── Admin/
│   ├── Requests/
│   └── Resources/
├── Models/
└── Policies/
Adapt the structure to the existing project rather than enforcing a new architecture unnecessarily.

Requirements:

Thin controllers.
Explicit request validation.
Reusable query filters.
Clear method and class responsibilities.
Strict event and tenant scoping.
Consistent API response contracts.
Predictable error handling.
Explicit database transactions where required.
Short-lived database transactions.
No external network calls inside long-running database transactions.
No duplicate business logic.
No speculative abstractions.
7.1 PHP request-path and runtime overhead
Profile service provider boot, global middleware, session locks, authentication, authorization, event resolution, view composers, resource serialization, filesystem/network calls, and synchronous logging. Resolve authorized event context once per request where safe; do not cache permissions globally. Remove duplicate work while preserving policy checks. Avoid synchronous remote calls on critical routes unless essential. Configure explicit timeouts and handle failure. Inspect PHP-FPM/worker saturation, OPcache, autoload optimization, database connections and memory. Evaluate Octane only after profiling and validate long-lived worker state isolation; never treat it as a default fix.

Use version-compatible deployment optimization commands, production asset build, debug disabled, and correct cache configuration on staging/production. Confirm configuration caching compatibility and worker restart requirements. Never change production environment or credentials without approval. Distinguish local artisan serve, Vite HMR, debug tooling and Xdebug overhead from deployed behavior.

7.2 Mandatory thin-controller audit and refactoring
Inventory every controller (admin, public, API, authentication, imports, exports, webhooks and invokable controllers), including inherited controllers and traits. Record source lines, method lengths, responsibilities, dependencies, routes, query counts, transaction boundaries, duplicated logic, authorization and tests. Prioritize mixed-responsibility controllers and hot paths; do not refactor only the reference pages.

Controllers own HTTP orchestration: accept validated input, obtain authorized scope, invoke a focused use case or read query, and return an Inertia response, resource, redirect or appropriate HTTP status. Simple scoped CRUD may remain inline when extraction adds no value. Move complex queries, business rules, aggregation, file processing, external integrations and multi-step mutations to appropriate collaborators. Never move a 1,000-line controller wholesale into a 1,000-line service.

Use the existing container and constructor or method injection. Prefer explicit typed dependencies and return values. Avoid service-locator calls, circular dependencies, static global mutable state, hidden I/O in constructors and unnecessary interfaces. Do not move HTTP response generation into domain services or pass an entire Request object through domain layers. Keep existing route names, parameters, middleware, authorization, validation messages, redirect targets, flash messages, status codes, response contracts and Inertia page names compatible.

7.3 Responsibility allocation and service design
Component	Responsibility
Controller	HTTP orchestration and response mapping
Form Request	Input validation, normalization and request-level authorization where appropriate
Policy / Gate	Record-level and action-level authorization
Action / Use Case	One cohesive business operation, e.g. RegisterParticipant or UpdateEventFees
Service	Cohesive reusable business capability or external integration
Query Object	Complex scoped read queries, projections, aggregation and pagination
Eloquent Scope / Filter	Reusable composable predicates and allowlisted filtering
DTO	Typed validated input or bounded output when it clarifies contracts
Resource / Presenter	Explicit response fields, without hidden database queries
Job	Bounded, retryable asynchronous work
Event / Listener	Decoupled side effects with clear delivery and transaction semantics
Repository	Optional persistence abstraction only where real substitution or complexity warrants it
Use one clear owner for each business rule. Keep domain-specific code within existing module boundaries. A service should represent a coherent capability rather than an entire controller or application. Do not create a service, action, repository, interface, DTO and mapper for every trivial endpoint. Use an Action for a discrete operation and a Service for reusable behavior when useful; neither is mandatory for simple CRUD. Query Objects should accept authorized scope and validated filter values, not raw HTTP input. Centralize reusable predicates without hiding expensive SQL or widening event scope.

7.4 Illustrative feature-oriented backend structure
app/
├── Http/
│   ├── Controllers/Admin/Event/
│   │   ├── EventController.php
│   │   ├── EventDatesController.php
│   │   ├── EventFeesController.php
│   │   └── EventExportController.php
│   ├── Requests/Admin/Event/
│   │   ├── ListEventsRequest.php
│   │   └── UpdateEventFeesRequest.php
│   └── Resources/EventResource.php
├── Domain/Event/
│   ├── Actions/UpdateEventFees.php
│   ├── Services/EventFeeCalculator.php
│   ├── Queries/ListEventsQuery.php
│   ├── Queries/EventStatisticsQuery.php
│   ├── Filters/EventFilters.php
│   ├── Data/EventListCriteria.php
│   └── Jobs/ExportEventRegistrations.php
├── Models/
└── Policies/
This is illustrative, not a required folder migration. If the existing repository uses app/Services, app/Actions or feature modules successfully, follow those conventions. Split controllers by coherent resource or use case, not by arbitrary line count. Use invokable controllers for genuinely standalone endpoints where appropriate. Keep public route contracts unchanged even if internal controller classes change.

7.5 Transaction, query and big-data boundaries
Define a single explicit transaction owner for each atomic write use case; preserve rollback behavior, business invariants and concurrency controls. Avoid nested transaction boundaries without justification. Use unique constraints, atomic updates, appropriate locking and idempotency where required. Keep external calls outside long transactions. Dispatch dependent work after successful commit when appropriate, using supported mechanisms; assess durable delivery or an outbox only if the business requires it. Do not assume after-commit dispatch alone guarantees delivery.

Keep interactive query results bounded throughout Controller -> Action/Service -> Query -> Resource -> Inertia. Do not allow services, accessors, observers, resources, listeners or authorization checks to reintroduce N+1 queries, unbounded collections, repeated counts or unnecessary hydration. Preserve the original laziness of deferred/optional Inertia props; do not execute their queries eagerly during extraction. For large operations, use bounded batches, streaming, database-native operations and isolated queues as specified in Sections 5, 11 and 12. Verify cursor ordering, tenant/event scoping, query plans, resource memory and latency after moving logic. Do not use global caching of user-specific authorization or mutable request state.

When splitting mutation logic, preserve model events, casts, observers, audit trails and side effects. Bulk writes may bypass model hooks; explicitly verify equivalent behavior before substituting them. Avoid introducing extra database round trips or repeated authorization context resolution merely because responsibilities are separated. Jobs must receive minimal identifiers or bounded payloads, restore the intended scope, and enforce the authorization and revocation semantics required by the workflow.

7.6 Safe incremental extraction procedure
Map current routes and behavior; capture baseline tests, SQL fingerprints, memory, payload and latency.
Add characterization tests for existing successful and failing requests, including unauthorized and cross-event access.
Extract validation, filters and query logic first where appropriate; preserve response shape.
Extract cohesive write actions and reusable business services; preserve transaction and side-effect semantics.
Move expensive background work only where appropriate and preserve user-visible business behavior.
Replace duplicated implementations with the verified shared owner; remove dead code only after checking references.
Run focused tests and compare query counts, cumulative SQL time, memory, payload and timings after each meaningful change.
Review the complete dependency graph and reject new god services, circular dependencies and pass-through layers. Keep changes small, reversible and documented.
7.7 Backend boundaries, integrity and concurrency
Audit fat models, middleware, listeners, observers, service providers, commands and jobs as well as controllers. Extract cohesive use cases and reusable business rules; avoid God Services, generic helper dumping grounds, circular dependencies and pass-through layers. Keep HTTP objects at HTTP boundaries, and pass validated typed inputs and authorized context into business operations. Preserve existing dependency injection conventions.
Keep model accessors, casts, serialization and observers free of hidden unbounded I/O. Make expensive work explicit. Check side effects when replacing Eloquent writes with bulk SQL: events, timestamps, auditing, casts and invariants may differ.
Put transaction boundaries at the use-case level. Enforce invariants with unique/check constraints where supported, atomic conditional updates or appropriate locks. For event capacity, payment and registration workflows, test simultaneous attempts, duplicate submissions and conflicting updates. Do not implement read-then-write quota checks without concurrency protection.
Use deterministic lock order, short transactions, bounded deadlock retries and consistent isolation semantics. Retry only operations safe to repeat. Never retry external side effects blindly. Use idempotency keys scoped to actor/event/operation, validate payload equivalence, and persist outcomes atomically where appropriate.
Dispatch side effects after commit using supported mechanisms. If reliable delivery across database and queue is a real requirement, evaluate transactional outbox and idempotent consumers; document delivery guarantees and reconciliation. Verify webhook signatures, replay handling and duplicate payment events if applicable.
Keep authorization explicit for every entry point, including jobs, commands and deferred requests. Avoid global mutable request state and stale authorization in persistent workers. Preserve response shape, status, validation errors, flash messages and redirect behavior.
Acceptance: characterize existing contracts before extraction; test rollback, duplicate delivery, concurrent capacity and financial invariants; compare query count, latency and peak memory before/after. A smaller controller alone is not performance evidence.

