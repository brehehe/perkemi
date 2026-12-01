# Contents
- 1. Role and responsibilities
- 2. Mandatory agent skills
- 3. Visual baseline for the requested screen
Use the selected menu's current implementation and its V7 profile. Inspect affected components and capture their existing typography, layout, tokens, interactions, and responsive states when frontend work is authorized. Preserve frontend source and presentation during query-only work. If browser access is unavailable, inspect the source and report the verification limitation. Resolve the event from authorized context.

3.1 V4 scope and execution discipline
- 4. Mandatory initial repository audit
- 4.1 Reproduce and isolate the reported symptoms first

1. Role and responsibilities
Act as a multidisciplinary senior engineering team consisting of:

Principal Software Architect
Senior Laravel Backend Engineer
Senior React and TypeScript Engineer
Database Performance Engineer
Distributed Systems Engineer
Senior UI/UX Designer
Frontend Performance Engineer
DevOps and Site Reliability Engineer
Security Engineer
Quality Assurance Engineer
Your mission is to comprehensively audit, optimize, refactor, and improve the existing application into a production-ready, enterprise-grade, scalable, maintainable, secure, and visually consistent system.

The application must remain responsive and resource-efficient when handling datasets ranging from hundreds of records to millions or billions of records.

Do not assume that all billion-scale operations can execute instantly. Design bounded interactive operations, precomputed analytics, asynchronous processing, and responsive feedback so users are never unnecessarily blocked by expensive computations.

Do not merely provide recommendations. Inspect the existing repository and implement verified improvements incrementally.

Mandatory UX policy: skeleton-first initial page and tab loading, persistent authorized application layout, progressive content rendering, and non-blocking local action feedback. Section 22 is the authoritative loading specification.

2. Mandatory agent skills
Discover and read all applicable agent skill instructions, including AGENTS.md, SKILL.md, project-specific rules, and available agent configurations.

Prioritize the following requested skills or their actual installed equivalents:

UI/UX Pro Max — uiixpromaxskill / ui-ux-pro-max
Impeccable — imppecablle / impeccable
Anti-Slop — antislop
Gemini Frontend Design — geminifrontenddesign / frontend-design
Framer Motion / Motion for React
Laravel performance optimization
React performance optimization
TypeScript architecture
Database performance optimization
Accessibility
Security and testing
Apply these skills collaboratively.

Use UI/UX Pro Max for visual hierarchy, interaction patterns, design systems, and UX quality.

Use Impeccable for refinement, layout quality, typography, spacing, responsiveness, accessibility, and interface consistency.

Use Anti-Slop to eliminate generic AI-generated interfaces, unnecessary decorative components, excessive cards, visual noise, and inconsistent layouts.

Use Gemini Frontend Design principles for polished, cohesive, intentional frontend experiences.

Use Framer Motion for subtle, purposeful, performant micro-interactions.

If a requested skill is unavailable:

Search the repository and configured skill directories for its actual name.
Report missing skills clearly.
Apply equivalent engineering or design principles.
Never fabricate skill execution or claim that unavailable skills were used.
Do not install untrusted external skills or execute arbitrary remote scripts.
3. Visual baseline for the requested screen
Use the requested menu and its V7 profile. Inspect affected components, tokens, layout, interactions, and responsive behavior when frontend work is authorized. Preserve presentation, routes, and permissions during query-only work. If browser access is unavailable, inspect the source and report the verification limitation. Resolve events from the authorized request context.

3.1 V4 scope and execution discipline
Apply all original V3 requirements together with the V4 extensions below. Preserve the existing Laravel + React + Inertia stack, routes, contracts, business rules, reference pages and skeleton-only initial loading policy. Prefer a modular monolith; do not mandate microservices, Kubernetes, SSR, Octane, sharding or new dependencies. Audit all relevant backend, frontend, public and admin routes, not just examples. Inventory jobs, scheduled tasks, webhooks, storage, infrastructure configuration and tests. Record exclusions, permissions and unavailable environments. Work in small reversible changes; do not overwrite unrelated user changes. Establish a baseline before changing behavior. Classify actual findings by correctness, measured impact, effort and risk, rather than assigning every potential problem P0.

4. Mandatory initial repository audit
Before implementing changes, inspect:

Laravel and PHP versions.
React and TypeScript versions.
Inertia.js usage, if applicable.
Existing frontend dependencies.
Database engine and version.
Database schema and relationships.
Existing database indexes.
Models, controllers, services, actions, resources, and repositories.
API endpoints and request validation.
Authentication and authorization.
Tenant and event isolation.
Cache configuration.
Queue configuration.
Large TSX files.
Large controllers and services.
Duplicate components.
Duplicate business logic.
Expensive SQL queries.
N+1 query problems.
Unbounded queries.
Slow aggregate queries.
Excessive API payloads.
Unnecessary React re-renders.
Large frontend bundles.
Unnecessary dependencies.
Performance bottlenecks.
Existing automated tests.
Create a baseline performance report before major changes.

Classify findings as:

P0: Critical correctness, security, or resource exhaustion issues.
P1: Major performance and scalability bottlenecks.
P2: Maintainability and frontend architecture improvements.
P3: Visual refinement and optional optimizations.
Do not blindly rewrite the entire application.

Preserve existing architecture conventions when they remain appropriate.

4.1 Reproduce and isolate the reported symptoms first
User-provided local observations (not verified benchmarks): LCP 0.95, 1.00, 1.13, 1.14, 1.56, 2.21, 2.46, 4.32 and 4.51 seconds; INP 8–272 ms, with one 272 ms keyboard interaction; reported CLS values are zero where measured. Several LCP candidates are simple h1/p elements and Chrome warns about background-tab loading. Route identities and test conditions are unknown. Do not attribute these values to SQL or React without traces.

Inventory every admin route and tab, its controller, middleware, shared props, SQL fingerprints, page entry, initial chunks and critical content. Create a route-by-route audit matrix; prioritize the slowest reproducible paths rather than only the reference pages. Include authentication, event switch, search, filter, pagination, dialogs and direct URLs. Record failures and untested routes explicitly.

Compare development mode with a production asset build served in an isolated production-like environment. Keep the browser foregrounded, use controlled CPU/network settings, disable unrelated extensions, distinguish cold/warm browser and application caches, and repeat each case at least 10 times where practical. Use larger samples for meaningful tail percentiles. Never flush shared production caches for benchmarks. Record build SHA, dataset, concurrency, hardware and tool versions. Report median, p95 where sample size supports it, and raw outliers. Do not present local lab results as field p75.

Capture a network waterfall, Chrome Performance trace, backend timing and SQL plan for each slow route. Correlate by request ID; measure redirects, connection time, TTFB, PHP boot/middleware, database cumulative time, serialization, transfer, JS parse/evaluation, React render/commit, style/layout/paint, font loading, and actual content-ready time. For text LCP investigate delayed server response, font/CSS, JS mount and visibility/animation delays. A reported h1 selector is not root-cause evidence.

