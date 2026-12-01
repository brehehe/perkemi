# Contents
- 13. React and TypeScript architecture
- 14. File size and maintainability standards
- 14.1 TSX size is a maintainability signal, not a runtime metric
- 14.2 Backend file and method complexity standards (mandatory review)
- 15. React rendering optimization
- 15.1 Build, JavaScript, CSS, font and main-thread budgets
- 15.2 Frontend state, memory and dependency boundaries
- 16. Multi-tab optimization
- 17. Data table and large-list optimization
- 18. Adaptive search and filter experience
- 18.1 Network and request efficiency

13. React and TypeScript architecture
Refactor large TSX files into feature-oriented modules.

Avoid placing all tabs, tables, forms, dialogs, hooks, mutations, validation, and utilities inside one page component.

Prefer:

Feature-based folder structure.
Small focused components.
Composable hooks.
Shared UI primitives.
Separate data-fetching logic.
Separate types.
Separate table column definitions.
Separate forms and schemas.
Separate business-specific utilities.
Lazy-loaded feature modules.
Illustrative folder structure:

resources/js/
├── pages/
│   └── admin/
│       ├── dashboard/
│       │   └── index.tsx
│       └── master/
│           └── event/
│               └── detail/
│                   └── index.tsx
├── features/
│   ├── dashboard/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── services/
│   │   └── types/
│   └── event-detail/
│       ├── components/
│       │   ├── event-header.tsx
│       │   ├── event-navigation.tsx
│       │   └── event-detail-layout.tsx
│       ├── tabs/
│       │   ├── info/
│       │   │   ├── index.tsx
│       │   │   ├── components/
│       │   │   └── hooks/
│       │   ├── dates/
│       │   │   ├── index.tsx
│       │   │   ├── components/
│       │   │   └── hooks/
│       │   └── fees/
│       │       ├── index.tsx
│       │       ├── components/
│       │       └── hooks/
│       ├── hooks/
│       ├── services/
│       ├── schemas/
│       ├── types/
│       └── utils/
├── components/
│   ├── ui/
│   ├── shared/
│   ├── data-table/
│   ├── feedback/
│   └── layout/
├── hooks/
├── lib/
└── types/
Adapt folder naming, casing, aliases, and conventions to the actual repository.

Do not duplicate page ownership between the pages and features directories.

Page entry files should primarily orchestrate feature components.

14. File size and maintainability standards
Use the following as soft guidelines:

Page entry component: ideally 50–150 lines.
Standard UI component: ideally 50–200 lines.
Complex feature component: preferably below 300 lines.
Custom hook: preferably below 150–200 lines.
Controller: preferably below 150–200 lines.
Review files exceeding 300 lines.

Prioritize refactoring files exceeding 500 lines when responsibilities are mixed.

Do not split files arbitrarily just to satisfy line-count targets.

Do not create unnecessary wrapper components, fragmented one-line files, or excessive indirection.

Use semantic names and clear feature boundaries.

Keep tightly related logic together.

Maintain strict TypeScript typing.

Avoid unnecessary any types, duplicated interfaces, unsafe assertions, and unvalidated API assumptions.

14.1 TSX size is a maintainability signal, not a runtime metric
Inventory large TSX files, dependency graphs, import fan-out, bundle contribution, render duration and responsibilities. Prioritize mixed-responsibility files and expensive code paths, not line count alone. Separate page composition, feature components, table columns, schemas, hooks and expensive optional modules only at meaningful boundaries. A split into many eagerly imported files does not reduce downloaded bytes. Use dynamic imports for heavy optional code where measured beneficial. Keep static types in type-only imports where supported. Avoid barrel imports that accidentally pull large modules into critical chunks; verify actual bundler output. Preserve stable keys, component identity and existing public contracts. Do not define component types inside render or duplicate state across wrappers. Report before/after source lines, actual chunk bytes and render costs separately.

14.2 Backend file and method complexity standards (mandatory review)
Apply these soft targets to production PHP source; exclude generated files and do not count formatting changes as a substantive improvement.

File or method	Preferred target
Controller class	50–150 lines; review above 200
Controller endpoint method	10–30 lines; review above 50
Invokable controller	20–80 lines
Action / use case	50–150 lines; review above 200
Cohesive service	50–200 lines; review above 300
Query Object / Filter	30–150 lines; review above 200
Form Request / Resource / DTO	Usually 20–150 lines, depending on contract complexity
Job	50–150 lines; review above 200
Any mixed-responsibility backend file	Prioritize review above 300; high priority above 500
Shorter files are welcome. Review excessive branching, deeply nested methods, long parameter lists, duplicate logic, high coupling and unclear ownership regardless of line count. Use existing complexity/static-analysis tools when available; investigate cyclomatic complexity above 10 or nesting beyond three levels as starting signals, not hard universal gates. Use guard clauses and meaningful private helpers where they improve clarity. Do not compress formatting, split cohesive business rules arbitrarily, create one-line wrappers, or move complexity into traits to satisfy targets. Record justified exceptions. Source length is a maintainability measure, not proof of runtime speed.

15. React rendering optimization
Profile existing React rendering before applying optimizations.

Prevent:

Unnecessary parent re-renders.
Expensive computations during rendering.
Repeated sorting and filtering of large arrays.
Rendering hidden tab content unnecessarily.
Rendering thousands of DOM elements simultaneously.
Excessive global state subscriptions.
Duplicate network requests.
Unstable dependencies and repeated effects.
Unnecessary state synchronization.
Evaluate:

React.lazy().
Suspense.
Route-level code splitting.
Feature-level code splitting.
useMemo().
useCallback().
React.memo().
useDeferredValue().
useTransition().
List and table virtualization.
Narrow state subscriptions.
Stable component keys.
Apply memoization only where profiling or workload characteristics justify it.

Do not use memoization indiscriminately.

Do not use array indexes as keys for dynamic data where stable identifiers exist.

Do not keep full server datasets in React state.

Use the existing server-state solution or Inertia data flow.

Avoid adding a second competing data-fetching architecture unnecessarily.

15.1 Build, JavaScript, CSS, font and main-thread budgets
Inspect Vite entry points and import.meta.glob page resolution for accidental eager imports. Use compatible lazy route resolution and targeted feature splitting; avoid loading charting, rich editors, PDF/Excel generators, huge icon collections or inactive tabs on all routes. Inspect production manifest and actual compressed network transfer, parse/evaluate cost, duplicated libraries, unused exports and CSS. Use existing bundle analyzer if available. Avoid excessive tiny chunks and serial import waterfalls; measure cache reuse. Keep critical fonts minimal, use system fonts or subset WOFF2 where suitable, font-display strategy and selective preload only for actual critical assets. Verify text LCP with cold font cache. Avoid render-blocking scripts, opacity-zero initial content and page-entry animations that delay useful paint. Cache hashed static assets appropriately and enable compression at the serving layer; never publicly cache private Inertia responses.

For the 272 ms keyboard sample, reproduce typing, focus, shortcuts and tab navigation; inspect input delay, event processing and presentation delay. Identify long tasks (>50 ms), expensive event handlers, broad context subscriptions, synchronous validation/filtering, forced layout and React commits. Keep input updates urgent, defer expensive derived rendering when appropriate, debounce network rather than keystroke feedback, cancel outdated requests and use workers only for justified CPU-heavy client work. Do not move server-scale work into browser workers. Profile production behavior; development StrictMode checks can expose bugs but are not a reason to disable StrictMode blindly. Remove unnecessary effects, state mirrors, unstable dependencies and repeated mount fetches; do not blanket memoize. Test memory growth and listener/timer cleanup across repeated navigation.

15.2 Frontend state, memory and dependency boundaries
Maintain a clear owner for URL state, server props, local form state and genuinely global state. Derive values rather than mirroring props into effects or stores. Avoid introducing Redux, Zustand or another query cache without demonstrated need. Preserve unsaved changes deliberately and clear scope-sensitive state on event/tenant changes.
Keep input updates responsive; debounce server requests rather than keystroke feedback. Cancel obsolete work where supported and guard against out-of-order responses even when cancellation fails. Do not retain stale actionable records during scope transitions.
Audit event listeners, intervals, observers, subscriptions, object URLs, charts and detached DOM nodes. Clean up on unmount and scope change. Measure heap and listener counts after repeated route/tab/dialog cycles, allowing for garbage collection; distinguish retained leaks from normal cache growth.
Inspect imports, circular dependencies, dead code, duplicate libraries and global CSS. Use type-only imports where supported. Load heavy optional features at meaningful boundaries, not every tiny component. Check production chunk graph and real transfer/evaluation costs. Preserve accessible keyboard and screen-reader behavior.
Isolate rendering errors with appropriate existing React boundaries and provide safe recovery without swallowing authorization or server errors. Do not assume error boundaries catch all asynchronous failures.
Acceptance: demonstrate bounded browser memory, no unnecessary hidden-tab requests, no duplicated server state, stable typing responsiveness and actual chunk/render improvements where claimed.

16. Multi-tab optimization
For pages containing multiple tabs:

Load only the active tab initially, using an active-tab content skeleton if its data is unavailable.
Lazy-load heavy tab components where appropriate.
Fetch only active tab data.
Do not preload all large datasets.
Preserve relevant filters and state when switching tabs.
Use URL-based tab state when appropriate.
Support browser back and forward navigation.
Support direct links to specific tabs.
Prevent stale requests from overwriting current tab data.
Cancel obsolete requests where supported.
Optionally prefetch small, frequently visited tabs during idle time.
For pages with many tabs:

Use a compact tab bar.
Group related tabs logically.
Use horizontal overflow or a More menu where appropriate.
Maintain visibility of the active tab.
Support keyboard navigation.
Avoid excessive nested tabs.
Each substantial tab should have its own feature folder.

Do not place all tabs inside a single massive TSX file.

17. Data table and large-list optimization
Use a reusable server-driven data table architecture where multiple pages share similar requirements.

Provide features only when relevant:

Server-side pagination.
Server-side search.
Server-side sorting.
Server-side filtering.
Row selection.
Bulk actions.
Column visibility.
Responsive table behavior.
Empty states.
Structure-matched initial table skeletons and non-blocking local refresh states.
Error states.
Retry actions.
Optional sticky headers.
Optional virtualization.
Do not fetch all records and paginate in React.

Avoid rendering every row or every cell animation.

Use virtualization for genuinely large visible lists or grids when beneficial.

Do not introduce virtualization unnecessarily for a standard 25-row table.

Keep primary information visible.

Move secondary information into:

Expandable row details.
Detail drawers.
Record detail pages.
Context menus.
Tooltips for short supplementary information.
Keep important actions discoverable.

Do not hide essential financial, security, or operational information merely to make the table compact.

For large bulk selection, support server-side selection semantics instead of transferring every selected record ID to the browser.

Always clarify the scope of destructive bulk actions.

18. Adaptive search and filter experience
Do not add search, filters, or pagination to every component automatically.

Choose controls according to data size, user intent, and actual workflow.

For small static datasets:

Render directly.
Use simple grouping when helpful.
Avoid unnecessary search and pagination.
For medium datasets:

Add search when users need to locate records.
Add relevant filters.
Add pagination if the list becomes difficult to scan.
For large datasets:

Use server-side search.
Use server-side filters.
Use indexed sorting.
Use cursor or simple pagination.
Use bounded result sets.
Search requirements:

Debounce server-side search approximately 250–400 ms.
Cancel outdated requests where supported.
Prevent out-of-order response issues.
Validate query length.
Normalize search input safely.
Avoid searching unrelated columns.
Use indexed prefix or exact matching where appropriate.
Evaluate full-text, trigram, or dedicated search systems for suitable workloads.
Filter requirements:

Show commonly used filters inline.
Move advanced filters into a popover or drawer.
Display active filter count or chips when useful.
Provide clear filter reset behavior.
Preserve relevant filters in URL parameters.
Reset pagination when filter criteria change.
Avoid excessive filter controls.
Use asynchronous searchable select fields for large option datasets.
Never load hundreds of thousands of dropdown options at once.

18.1 Network and request efficiency
Build a waterfall for cold entry, warm navigation, search, filters and dialogs. Identify redundant fetches, serial dependencies, redirects, polling and oversized responses. Parallelize only independent operations within server capacity. Bound request concurrency; avoid deferred-prop fan-out and indiscriminate prefetch. Use version-supported Inertia lifecycle and cancellation, same-page partial reloads, selective caching and compression. Deduplicate equivalent safe reads, not distinct mutations. Use adaptive polling with visibility and failure backoff only when needed. Measure request count, bytes, TTFB, transfer and useful-content time; retain error and retry behavior. Never publicly cache private HTML or props.

