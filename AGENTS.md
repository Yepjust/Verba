# Verba shared working agreement

These instructions apply to the Architect, Developer and Reviewer. Role-specific rules live in `.opencode/agents/`.

## Authority and evidence

- The Product Owner's latest explicit decision governs. Preserve earlier decisions and mark one superseded only when the Product Owner explicitly replaces it.
- Keep confirmed decisions, proposals, implementation, testing, independent review, Product Owner acceptance and unresolved questions as separate states. Never infer acceptance from source inspection, a successful build or a reviewer report.
- `PROJECT.md` records current architecture and decisions; `TASKS.md` records authorization and progress; `USER_FEEDBACK.md` records Product Owner observations and decisions; `ROADMAP.md` records priorities; `CHANGELOG.md` records significant changes and their verification state.
- Existing guides and historical notes are references. Conflicts are unresolved questions, not permission to rewrite history or choose a new product behavior.
- Read only the sections and files needed for the assigned task. Avoid generated directories, unrelated logs and old AI conversation transcripts.

## Approval and ownership

- Only the Product Owner may accept a result. Until then its status is **Awaiting Product Owner verification**.
- Application implementation requires an exact approved objective, acceptance criteria and file scope. An interactive tool-permission approval does not broaden that product scope or authorize premium models, backups or Git mutations.
- The Architect plans and owns the five project-memory documents. It does not implement application code and has no shell or Code Mode access.
- The Developer alone implements approved application tasks. It must stop before any additional file or changed acceptance criterion and return a scope-expansion request through the Architect.
- The Reviewer is independent and local-read-only. Default-deny permissions block shell, file edits, Code Mode, browser actions, external access and subagents; only local read/glob/grep are allowed.
- `AGENTS.md`, `opencode.jsonc` and `.opencode/agents/` changes require separate Product Owner approval.
- One child agent at a time is the default. Do not invoke exploratory agents or unnecessary second opinions.

## Safety and recovery

- Do not initialize Git, run Git mutations, modify repository settings, create/copy/restore backups or access outside the project without separate explicit Product Owner approval.
- No application implementation begins until the backup gate in `PROJECT.md` is satisfied. The initial backup operation itself requires separate approval.
- Never expose API keys or other secrets. Do not add user text or credentials to logs or project-memory documents. Use minimal anonymized reproductions.
- Preserve working code and user content. Never reload or discard unsaved application state as a side effect of testing.
- Restoration and deletion are separate operations requiring approval; snapshots must not silently overwrite one another.

## Product invariants

- Corrections use the existing AI rewrite plus server-side diff architecture. Model-provided offsets and AI-computed dictation scores are not allowed.
- The user's text changes only through the approved interaction. Text is corrected in its own language, not translated.
- UI language and writing language remain independent. Scores remain deterministic.
- Preserve the current visual language, keyboard/non-colour accessibility cues and bilingual behavior.
- Keep changes small and testable. Report exactly what was checked and what remains unknown.

## Cost and context

- Default models are fixed in the three role files. Do not silently substitute models or use premium variants.
- `opencode-go/kimi-k3.1-pro#high` is escalation-only and requires separate Product Owner approval for a narrow deliverable.
- Routine planning uses no child agents. Low-risk implementation uses only Developer unless review is required by risk or requested by the Product Owner.
- Reviewer work is targeted at the requirement and changed files, not a repeated whole-repository audit.
- Large logs, test output and documentation should be narrowed to relevant excerpts before delegation.

## Project-memory ownership

The Architect maintains `PROJECT.md`, `ROADMAP.md`, `TASKS.md`, `CHANGELOG.md` and `USER_FEEDBACK.md`. Other roles return recommended updates rather than editing them. Update these records when decisions, architecture, task state, verification or Product Owner feedback changes; do not record proposals as confirmed facts.
