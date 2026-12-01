# Performance baseline

Basis: working tree at `4c536a1cad137ffa832460b1de6e878d90ff5fb6` on 2026-11-30. **Current baseline not measured.**

- **Historical observations.** V7 §§4.1 and 8.2 carry user-reported LCP and INP samples and a document change from 3.53 s to 1.37 s and 3,578 KB to 1,348 KB. The captures, comparable conditions, and wire-versus-decoded interpretation were unavailable in this phase. Keep these numbers as reproduction leads. [Master Prompt V7](../MASTER-PROMPT-V7.md)
- **Code paths to measure.** Dashboard already defers summary and marks detail and latest registrations optional. Event Detail has broader relation selection when `tab` is absent or `all`. Inertia shared props, the Blade root, and route assets are attribution candidates. Source inspection does not establish their byte or latency contribution. [Dashboard controller](../../../app/Http/Controllers/Admin/DashboardController.php) · [Event view service](../../../app/Services/Admin/Master/EventDetailViewService.php) · [Inertia middleware](../../../app/Http/Middleware/HandleInertiaRequests.php) · [Blade root](../../../resources/views/app.blade.php)
- **Evidence needed.** Capture matched build/dataset/role/theme and cold/warm state for Dashboard and Event Info, Dates, Fees, including default and direct-tab navigation. Measure TTFB and document completion, decoded/wire HTML and Inertia JSON, initial assets, SQL counts and time, LCP/INP/CLS or SPA useful-content time. Record shell and skeleton visibility separately from primary data-ready. Compare only matched runs and store redacted evidence.

Open questions: where the reported document bytes came from, which actions reproduce the reported interaction delay, and whether deferred content improves time to usable data on the current revision.

## V7 fixture measurements · 2026-12-01

The Event Detail view service was invoked directly on a minimal synthetic event with no related rows. Each request used a fresh event instance and the same migrated in-memory SQLite schema. Bytes are the uncompressed JSON encoding of the service result. Middleware, shared Inertia props, HTML, assets, and rendering are outside this measurement.

| Event Detail tab | SQL statements | View data in bytes |
| --- | ---: | ---: |
| Default | 42 | 4,425 |
| Information | 14 | 4,256 |
| Dates | 13 | 4,256 |
| Fees | 15 | 4,256 |
| All | 42 | 4,425 |

The registration list plan on migrated in-memory SQLite used `registrations_event_created_id_idx` with an event filter and `registrations_event_status_created_idx` with event and status filters. Both query shapes applied soft-delete filtering and requested the first 15 rows ordered by creation time and then ID, descending. PostgreSQL planning, realistic cardinality, and search predicates still need measurement. [Index migration](../../../database/migrations/2026_11_27_105223_add_performance_indexes_to_registrations_and_contingents.php)

The production build reported the main JavaScript entry at 361.76 kB, or 108.02 kB gzip. This is the size of one build artifact. Authenticated network transfer, route LCP, INP, CLS, and usable-content timing remain unmeasured.
