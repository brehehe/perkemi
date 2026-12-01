# Contents
- 19. Compact and information-dense UI/UX
- 19.1 Mandatory Anti-Slop and information-first visual audit
- 19.2 Mandatory badge and chip reduction policy
- 19.3 Information preservation and practical page composition
- 20. Design system consistency
- 20.1 Shared visual primitives and consistency checks
- 21. Framer Motion performance and animation guidelines
- 22. Mandatory skeleton-first loading architecture
- 22.1 Global policy
- 22.2 Loading-state decision matrix
- 22.3 Laravel and Inertia integration
- 22.4 Shared component architecture
- 22.5 State lifecycle and accessibility
- 22.6 Acceptance criteria
- 22.7 Real speed, not metric manipulation
- 23. Responsive design and accessibility

19. Compact and information-dense UI/UX
Create a professional, compact, clean enterprise interface consistent with the reference pages.

Avoid:

Excessively tall page headers.
Oversized cards.
Excessive vertical spacing.
Repetitive page titles.
Unnecessary descriptions.
Decorative gradients.
Random accent colors.
Excessive border radius.
Nested cards without purpose.
Large empty sections.
Long uncontrolled scrolling.
Generic AI-generated UI patterns.
Excessive badges.
Overly decorative animations.
Prefer:

Clear visual hierarchy.
Compact page headers.
Consistent spacing.
Appropriate information density.
Readable typography.
Logical grouping.
Responsive columns.
Progressive disclosure.
Contextual actions.
Clear table toolbars.
Meaningful empty states.
Consistent iconography.
Accessible contrast.
Avoid forcing every page into a fixed viewport height.

Do not remove useful information just to reduce scrolling.

For long forms, use logical sections, steps, tabs, or accordions when appropriate.

For long data lists, prefer pagination and filtering instead of displaying all records vertically.

Use drawers or dedicated detail views when they improve navigation and readability.

19.1 Mandatory Anti-Slop and information-first visual audit
Audit every existing admin page, active tab, dialog, drawer, table, form, dashboard widget, empty/error state and mobile layout, including screens in the selected execution profile. Inspect real populated, empty, loading, long-text, permission-limited and high-volume states. Treat existing reference pages as a visual baseline, not permission to reproduce their visual noise. Keep navigation, business workflows, essential information and permissions intact.

Design for operational tasks, not marketing or decorative presentation. Every visual element must support reading, comparison, decision-making, navigation, feedback or a real action.
Use one clear page title, only useful supporting context, and a compact action area. Remove redundant eyebrow labels, repeated headings, generic introductory copy and duplicate descriptions. Preserve event identity, dates, fees, currency, payment status, quota and other decision-critical facts.
Prefer flat sections, whitespace, subtle dividers and aligned typography over card-in-card layouts. Use cards only for meaningful independent groups or interactive surfaces. Avoid generic bento grids, oversized KPI cards, ornamental icons, gradients, glass effects, excessive shadows, rounded pills and decorative accent bars.
Use a restrained neutral palette and the existing brand accent for primary actions. Semantic colors are for genuine status or severity, never arbitrary categorization. Do not rely on color alone. Align monetary values and numeric columns, use tabular numerals where appropriate, and label units and timezones clearly.
Keep one prominent primary action per logical task when appropriate; secondary actions should be quieter, with destructive actions clearly distinguished. Do not hide frequently used or essential actions in overflow menus simply to achieve visual minimalism.
Prefer useful headings, labels, values and plain text over components that merely wrap text. Avoid repeated visual treatments for metadata. Keep long labels, localization and narrow screens readable; never achieve compactness by making text or touch targets unusably small.
Remove ornamental animations, unnecessary tooltips, redundant borders, gratuitous icons and duplicated status presentations. Preserve accessible names for icon-only controls and use recognizable icons only where they improve scanning or operation.
19.2 Mandatory badge and chip reduction policy
Default to plain text. A badge is an exception, not a default wrapper for every value. Inventory Badge, Chip, Tag, Pill, status components, inline equivalents and their call sites; classify each usage by its user-facing purpose before modifying it.

Content	Preferred representation
Page or section title, eyebrow, ordinary label	Plain heading or text
IDs, dates, counts, currency, ordinary category or role	Plain text, aligned value or muted metadata
Normal table cell or repeated column label	Plain cell content; no decorative pill
Selected removable filter	Compact chip only if it helps inspect or remove the filter
Meaningful workflow status, such as pending payment or failed import	One concise semantic status treatment, badge only when it materially improves scanning
Urgent exception, permission restriction or actionable warning	Accessible contextual status or warning, not repeated decorative badges
Status already conveyed by adjacent text or a dedicated status column	Do not duplicate the same status
Do not create a badge for every field, menu item, section, category, KPI, label or table cell. Do not add generic NEW, PRO, PREMIUM, ACTIVE, LIVE or similar pills without a real business meaning and a demonstrated user need.
Prefer one relevant status indicator per record or logical status dimension; retain multiple independent statuses only when they are necessary to understand or act on the record (for example registration and payment status). Do not impose an arbitrary count that hides information.
Use compact neutral styling by default, semantic colors only for meaningful distinctions, and readable text rather than color-only dots. Avoid excessive pill rounding, saturated backgrounds, decorative icons inside badges, repeated borders and multiple status legends.
Keep legitimate counters, unread indicators, filter chips and operational warnings when they serve a real purpose. Preserve status text and semantics when removing a visual wrapper. Do not delete underlying fields, change business status values, weaken permissions or remove accessible status announcements.
Reuse the existing status primitive and design tokens if needed. Consolidate duplicate variants only after checking all consumers; do not introduce a new component library or runtime dependency for cosmetic changes.
In dense tables, prioritize readable columns, consistent row height and stable alignment. Avoid repeating the same event/category/role on every row when context already makes it unambiguous, but retain it when rows can span scopes or users need it for decisions.
19.3 Information preservation and practical page composition
Before simplifying a page, inventory its fields, actions, states and user tasks. Decide what remains primary, what becomes secondary text, what is progressively disclosed, and what is truly redundant. Preserve operationally important data and make any relocated information discoverable by keyboard and touch. Do not remove useful descriptions, warnings, units, validation messages, financial totals, accessibility cues or destructive-action scope merely to reduce visual density.

Dashboard: emphasize actionable KPIs and meaningful trends; avoid duplicate KPI cards, unnecessary badges, chart decoration and repeated totals. Render independent widgets progressively as specified in Section 22.
Lists: use compact title/action row, relevant filters, clear table headings, readable rows and appropriate pagination. No card around every row, no decorative per-row motion, no unnecessary client-side rendering or data fetching.
Detail pages: show the relevant identity and essential summary once; use logical sections and existing tabs for genuinely distinct content. Do not fetch all tab data just to show counts or decorative summaries.
Forms: use visible labels, purposeful grouping, clear validation and required-field cues. Avoid duplicated helper copy, ornamental section badges and excessive nested cards. Keep primary submit and cancellation discoverable.
Mobile: preserve task order and critical information; allow intentional table overflow or alternative layouts when justified. Do not silently hide critical fields or actions.
Loading: skeleton shapes must match the simplified real layout; never reproduce discarded decorative badges as placeholders. Retain the skeleton-only initial loading policy and stable dimensions.
20. Design system consistency
Derive design tokens and reusable UI patterns from the existing reference pages.

Standardize:

Typography scale.
Font weights.
Spacing.
Surface colors.
Border colors.
Radius.
Shadows.
Buttons.
Inputs.
Select fields.
Status indicators.
Tabs.
Tables.
Dialogs.
Drawers.
Tooltips.
Skeletons.
Toast notifications.
Empty states.
Error states.
Use the existing component library and theme whenever suitable.

Do not introduce a new UI framework without a strong technical justification.

Do not create duplicate Button, Input, Dialog, Select, or Table components when reusable equivalents already exist.

Support the existing dark mode if present.

Maintain a coherent visual identity across all admin menus.

20.1 Shared visual primitives and consistency checks
Inventory typography, spacing, surface, border, radius, icon and semantic status tokens across the actual repository. Reuse existing primitives, normalize redundant variants and avoid page-specific overrides when a shared pattern suffices. Keep the design system small; do not create a wrapper for every heading or label. Use existing CSS/Tailwind utilities and tokens rather than adding a styling runtime. Inspect bundle and DOM impact of shared UI changes. Preserve dark mode, focus indicators, contrast, localization and responsive behavior. A clean interface is a functional acceptance criterion, not a reason to alter business semantics.

21. Framer Motion performance and animation guidelines
Use the existing installed Framer Motion or Motion for React version.

Animations must improve usability, not increase visual noise. Initial page and uncached route loading must follow Section 22: use content skeletons only, with no page-wide motion transition or competing progress indicator.

Prefer subtle animations for:

Tab transitions.
Dialog entry and exit.
Drawer transitions.
Dropdown appearance.
Small content state changes.
Expandable sections.
Relevant interaction feedback.
Recommended duration:

Micro-interactions: 120–180 ms.
Tab and panel transitions: 150–220 ms.
Dialog and drawer transitions: 180–250 ms.
Prefer transform and opacity animations.

Avoid:

Animating every table row.
Animating thousands of elements.
Continuous background animation.
Large staggered animations.
Heavy blur and filter animations.
Expensive layout transitions.
Animating the entire page on every request.
Delaying data presentation until animations finish.
Evaluate LazyMotion and smaller feature bundles where supported.

Respect prefers-reduced-motion.

Disable or simplify animations for large data-heavy components where appropriate.

The application must remain usable without animation.

Animations must never block navigation, search, filtering, form submission, or background processing.

22. Mandatory skeleton-first loading architecture
22.1 Global policy
Use skeleton loading as the exclusive visual loading treatment for initial page entry, uncached route navigation, and initial loading of an uncached tab or content region. Do not use full-screen spinners, blocking overlays, splash screens, or a global navigation progress bar for these transitions. If the existing framework displays a default navigation progress indicator, disable or scope it appropriately using the installed version's supported configuration.

Keep the authorized application shell mounted whenever possible: sidebar, navbar, navigation controls, and known page structure. Render a destination-specific content skeleton rather than a generic blank rectangle. Show real content immediately when it is already available; never force a skeleton on a cache hit or add artificial delays. On a cold browser load, render a lightweight shell or route fallback as early as the existing architecture permits, without exposing protected content before authorization.

22.2 Loading-state decision matrix
Operation	Required behavior
First page entry or uncached menu navigation	Destination page content skeleton
Uncached tab entry	Active tab content skeleton; keep tab bar visible
Initial dashboard	Independent KPI, chart and table skeletons
Initial table or list	Structure-matched table or list skeleton
Initial detail, drawer or dialog	Content-specific skeleton
Cached navigation	Immediate valid content; revalidate when appropriate
Search, filter, pagination or sorting	Keep same-scope existing content visible; use local pending feedback
Save, update, delete	Action-specific pending state; prevent duplicate submission
Background refresh	Non-blocking refresh with existing content when safe
Import, export and expensive jobs	Real job status and progress when measurable
Successful empty response	Contextual empty or no-results state
Failed or timed-out request	Clear error and retry; never an indefinite skeleton
Skeleton-only applies to initial content loading, not to transactional actions or background jobs. Never replace an entire page with skeletons for small local mutations. Disable actions against stale rows where the requested filter, page, or sort makes their scope ambiguous.

22.3 Laravel and Inertia integration
Inspect the installed Inertia adapter, React version, routing setup, persistent layouts, and existing loading components before implementation. Use supported deferred props, partial reloads, lazy optional props, and request lifecycle events only where compatible. For a slow Inertia navigation, display the destination skeleton from the persistent layout or an appropriate navigation boundary as soon as the visit starts, rather than waiting for the destination response to mount its page. Keep URL, active navigation, history, and cancellation behavior consistent with the router. Do not introduce a competing router or fetching library solely to support skeletons.

Separate minimal authorized shell data from expensive content. Use independent deferred boundaries for dashboard widgets and heavy sections. React Suspense may be used for supported lazy modules or suspense-enabled data sources; it does not automatically track arbitrary requests or useEffect fetching. Do not create duplicate requests to implement loading states. Handle direct URLs, browser refresh, back/forward navigation, interrupted visits, validation responses, network errors, and expired sessions. Never display previous event or tenant data while a new scope is loading.

22.4 Shared component architecture
Reuse the existing Skeleton primitive and design tokens wherever possible. Evaluate shared PageContentSkeleton, DashboardSkeleton, StatCardSkeleton, ChartSkeleton, DataTableSkeleton, FormSkeleton, DetailSkeleton, and TabContentSkeleton components, adapting names and paths to project conventions. Compose these primitives into route-specific layouts; avoid duplicating markup or creating unnecessary wrappers.

Keep placeholders aligned with actual headers, cards, columns, row heights, forms, breakpoints and dark-mode surfaces. Reserve sufficient space to prevent layout shift, without rendering placeholders for every possible record. Use a bounded number of representative rows and static or lightweight CSS animation; avoid per-cell motion instances, expensive shimmer effects and unnecessary JavaScript. Respect prefers-reduced-motion and preserve readable contrast.

22.5 State lifecycle and accessibility
Distinguish idle, initial pending, refreshing, success, empty, error and cancelled states using the actual request lifecycle. Scope pending state to the route, tab, event and relevant request identity. Ignore obsolete responses and clear pending state on success, failure and cancellation. Do not infer loading from an empty array or use arbitrary timers to simulate work. Replace skeletons immediately when usable data arrives, progressively revealing independent sections without waiting for unrelated requests.

Mark loading regions with aria-busy when appropriate, hide decorative placeholders from assistive technologies, and provide a concise accessible loading announcement. Avoid focus traps and repeated announcements. Preserve keyboard navigation and focus across updates. Never show fake values, fake chart data, or actionable skeleton controls.

22.6 Acceptance criteria
Verify cold entry, uncached menu navigation, direct tab links, cached revisits, slow networks, interrupted navigation, concurrent requests, offline and server-error states, empty responses, event switching, dark mode, mobile layouts and reduced motion. Confirm that the shell remains usable, initial content uses skeletons rather than global spinners, available content is not delayed, stale cross-scope data is never displayed, and failures terminate the loading state. Measure time to visible shell, time to usable content, LCP and CLS separately; skeletons improve perceived responsiveness but do not prove backend speed. Include actual test results and any framework limitations in the final report.

Retain optimistic updates only when business correctness and rollback behavior are understood. Never display artificial progress percentages or hide real errors behind loading animations.

22.7 Real speed, not metric manipulation
Skeleton is the only visual placeholder for initial uncached page/tab content; use no artificial delay, global progress bar or page-entry transition. Keep shell and authorized known heading visible immediately when possible. Never hide genuine LCP content, shrink a heading, or defer essential data merely to obtain a lower metric. Track shell-visible, skeleton-visible, first useful content, primary data-ready and all relevant deferred content-ready separately. Use actual router lifecycle, destination and scope keys; handle overlapping visits so older completion cannot clear newer loading state. Local mutations retain action-specific feedback; accessibility announcements remain available. Use static or inexpensive CSS placeholders and verify skeleton replacement does not shift content. For error, timeout, permission denial or cancellation, leave pending state deterministically.

23. Responsive design and accessibility
Ensure all optimized pages work appropriately on:

Desktop.
Laptop.
Tablet.
Mobile.
Maintain:

Keyboard navigation.
Visible focus states.
Semantic HTML.
Accessible labels.
Screen-reader support.
Accessible dialogs and tabs.
Appropriate color contrast.
Reduced-motion support.
Usable touch targets.
Responsive tables.
Logical reading order.
For mobile layouts, prioritize relevant information without removing important functionality.

Prevent unnecessary horizontal page overflow.

Avoid excessively small text solely to achieve compactness.

