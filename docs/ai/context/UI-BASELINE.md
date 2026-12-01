# UI baseline

Basis: working tree at `4c536a1cad137ffa832460b1de6e878d90ff5fb6` on 2026-11-30. **Source reference only.** No dated browser captures, accessibility inspection, or approved rendered baseline were available.

- **Dashboard:** `admin.dashboard`, using an authorized event where appropriate. Source has separate deferred/visible skeletons for summary, latest registrations, and detail. [Dashboard](../../../resources/js/Pages/Admin/Dashboard.jsx)
- **Event Information, Dates, and Fees:** `admin.master.event.detail.default` or `admin.master.event.detail`, with `tab=info`, `tab=dates`, and `tab=fees`. Source has distinct tab components. Use an event resolved from authorized context. [Event detail](../../../resources/js/Pages/Admin/Master/Event/Detail.jsx) · [Tab components](../../../resources/js/Pages/Admin/Master/Event/Tabs)
- **Candidate mismatch for verification:** the app entry configures Inertia progress and the Dashboard also renders local content skeletons. Check whether global progress appears on applicable uncached admin visits before selecting a change. [App entry](../../../resources/js/app.jsx) · [V7 §22](../MASTER-PROMPT-V7.md)

A rendered baseline needs browser/build, role and redacted scope, viewport/theme, screenshot or trace, visible fields/actions, computed values, keyboard and focus checks, and real loading/empty/error states. Compare cached and uncached visits, cancellation, and event changes. Preserve original evidence for before/after review.
