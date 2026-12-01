# Design system

Basis: working tree at `4c536a1cad137ffa832460b1de6e878d90ff5fb6` on 2026-11-30. Observations from CSS and component paths. Runtime computed values and design approvals are pending.

- `app.css` declares a class-based dark variant and theme font families Inter, Cinzel, and DM Sans. It includes dark overrides scoped to `.theme-shell` and auth theme custom properties under `:root` and `html.dark`. Use each declaration in its observed scope. [CSS source](../../../resources/css/app.css)
- Shared UI separates Elements, Forms, Headings, DataDisplay, Navigation, Feedback, and Overlays, among other groups. Start with the [component map](COMPONENT-MAP.md) before adding a primitive.
- On the four canonical admin views, capture computed typography, spacing, surfaces, control sizes, focus states, and skeleton geometry from real rendered screens before standardizing values. Preserve domain information and use a badge only when its meaning helps users act or scan. [UI baseline](UI-BASELINE.md) · [Master Prompt V7 §§19–23, 32](../MASTER-PROMPT-V7.md)

Open questions: which hard-coded class values should become shared tokens, which variants currently differ by screen, and which dark-mode overrides are still required by rendered consumers.
