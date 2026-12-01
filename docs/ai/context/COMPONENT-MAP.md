# Component map

Basis: working tree at `4c536a1cad137ffa832460b1de6e878d90ff5fb6` on 2026-11-30. Recursive inventory found 104 files in [Components](../../../resources/js/Components), including untracked source, with 92 JSX and 12 JS files. Selected imports were checked. Coverage by leaf, accessibility, dependency graph, and Linux build still need verification under [V7 §§34–37](../MASTER-PROMPT-V7.md).

- [Admin](../../../resources/js/Components/Admin) has three modules. `EventSwitcherModal` is imported by Admin, Referee, and Contingent layouts. Check those consumers before modifying it.
- [Charts](../../../resources/js/Components/Charts) contains Arbitration, medal-bar, and status-doughnut modules. Review chart data bounds and bundle costs on the affected route.
- [Tournament](../../../resources/js/Components/Tournament) contains `FestivalPoolVisualizer`, referenced by the drawing page's `DrawingBracketView`. [Drawing consumer](../../../resources/js/Pages/Admin/Tournament/Partials/DrawingBracketView.jsx)
- [Tiebreak](../../../resources/js/Components/Tiebreak) contains `EmbuTiebreakPanel`, referenced in Arbitration scoring/report and Panitera result views. Verify behavior against the owning scoring workflows before changing presentation.
- [PublicSiteChrome.jsx](../../../resources/js/Components/PublicSiteChrome.jsx) exports public header/footer used by athlete pages. Keep public and authenticated layouts separate.
- [index.js](../../../resources/js/Components/index.js) re-exports UI and Charts. Verify consumers and bundle output before altering export boundaries.
- [UI](../../../resources/js/Components/UI) has 94 files. Reuse candidates include Button, Badge, Input, Textarea, Select, Combobox, Checkbox, Drawer, Tabs, Pagination, Table, EmptyState, Skeleton, PageHeading, and SectionHeading. Check variants, behavior, and consumer contracts before extending. The inventory does not establish availability or absence of every V7 capability.

## V7 component follow-up · 2026-12-01

The current inventory contains 105 source files, excluding the new test. Admin has four modules including `EventRefereeImport`. Charts, Tournament, Tiebreak, the public shell, and the 94 UI modules remain in their existing locations. The case-sensitive static check covered 470 component-related import specifiers and found a single unresolved reference at the shared entry. Vite reproduced the failure before the explicit chart exports and compiled the entry after the change. Existing Dashboard and Arbitration pages still use direct imports. Source inventory and build evidence leave responsive layout, keyboard operation, and assistive technology behavior open. [Entry](../../../resources/js/Components/index.js) · [Entry test](../../../resources/js/Components/index.test.js)
