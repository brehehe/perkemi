# Agent handoff

Snapshot: `4c536a1cad137ffa832460b1de6e878d90ff5fb6` on `main`, 2026-11-30, with pre-existing modified and untracked paths. Status outside this docs phase belongs to the existing working tree.

1. Start with [task status](TASK-STATUS.md), [initial audit](INITIAL-AUDIT.md), and [decisions](DECISION-LOG.md). Load only the sections needed from [Master Prompt V7](MASTER-PROMPT-V7.md) and the [context index](context/PROJECT-CONTEXT.md).
2. Resolve instructions and activate the repo [enterprise-fullstack V7 skill](../../.agents/skills/enterprise-fullstack/SKILL.md) through the available client. Use the [skill matrix](context/SKILL-MATRIX.md) for phase selection. Codex discovery was observed. Gemini CLI discovery still needs verification. The docs are shared through relative paths.
3. Compare HEAD and working-tree status against this snapshot. Recheck touched sources and affected conclusions before trusting them after a change. Start with the existing [implementation plan](IMPLEMENTATION-PLAN.md), and attach previously missing evidence if available.
4. Current verification covers documentation paths and selected source facts. No fresh application test/build/browser/query/timing result is carried forward. On engineering execution, record changed paths, commands, exit codes, artifact references, risk, and verification status before updating handoff.

Current phase produced only the derived Markdown under `docs/ai/`. If reverting this phase, isolate the newly created documentation from the existing master prompt and unrelated working-tree changes.

The later Dashboard implementation and its verification limits are recorded in [Dashboard follow-up](TASK-STATUS.md#dashboard-follow-up--2026-11-30). Check that section before reworking event-switch loading or registration controls.

For Verification, Weigh-in, Match Groups, and Match Categories Report, load the latest [operational pages status](TASK-STATUS.md#verification-weigh-in-and-match-categories--2026-11-30) and its linked sources. Check authenticated rendering and event switching in a browser when a session is available.

For referee data, court assignments, scoring, and evaluation, start with the [Arbitration follow-up](TASK-STATUS.md#arbitration-and-referee-operations-follow-up--2026-12-01). Its verification applies to the recorded working tree and test fixtures.

For court coordination and the Panitera scoring and result screens, read the [Panitera follow-up](TASK-STATUS.md#panitera-follow-up--2026-12-01). The two Embu bell test failures reproduced on the base revision and should be tracked separately from this work.

For the latest execution, start with the [V7 full-run status](TASK-STATUS.md#v7-full-run--2026-12-01). The full PHP and JavaScript suites pass at the same base HEAD with working-tree changes. Triage locked dependencies first, then measure the four reference views with an authenticated session and realistic data. Compare the default and explicit Event Detail tabs before changing the default payload contract. [Fixture measurements](context/PERFORMANCE-BASELINE.md)
