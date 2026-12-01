# Project context

Smart PERKEMI V2 supports event administration, contingent registration, tournament operations, scoring, and public event access. This snapshot covers the local working tree at HEAD `4c536a1cad137ffa832460b1de6e878d90ff5fb6` (main), reviewed 2026-11-30. It includes existing modified and untracked work and cannot be reconstructed from HEAD alone. The [audit record](../INITIAL-AUDIT.md) defines verification status and limits.

[Master Prompt V7](../MASTER-PROMPT-V7.md) is the comprehensive specification. These notes record repository evidence for Codex and Gemini CLI.

- Local executables reported PHP 8.4.27 and Node 24.13.0. `composer show --direct` reported Laravel 13.30.1, Inertia Laravel 3.3.3, Reverb 1.11.1, Boost 2.7.1, and Pest 4.7.8.
- [package-lock.json](../../../package-lock.json) resolves React 19.3.0, Inertia React 3.9.1, Vite 8.2.2, Tailwind CSS 4.3.3, and framer-motion 14.12.0. These are npm lockfile values. The working tree also has [bun.lock](../../../bun.lock). Confirm the intended package manager and installed tree before build verification.
- The app entry resolves `Pages/**/*.jsx`; keep existing path case and language conventions. [React entry](../../../resources/js/app.jsx)

Load only the material needed for the task:

- Server and domain work: [architecture](ARCHITECTURE-MAP.md), [business rules](BUSINESS-RULES.md), [database](DATABASE-MAP.md).
- Frontend work: [components](COMPONENT-MAP.md), [design system](DESIGN-SYSTEM.md), [UI baseline](UI-BASELINE.md).
- Measurement: [performance baseline](PERFORMANCE-BASELINE.md). Tool choice: [skill matrix](SKILL-MATRIX.md).
- Continuation: [task status](../TASK-STATUS.md), [decisions](../DECISION-LOG.md), [implementation plan](../IMPLEMENTATION-PLAN.md), [handoff](../AGENT-HANDOFF.md).
