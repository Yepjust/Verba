# Verba roadmap

Last updated: 22 November 2026  
Owner: Architect  
This is a prioritization document, not implementation authorization. Every task still requires its own Product Owner approval and exact file scope.

## Current gate

### R-000 — Workflow establishment

**State:** Implemented in W-000; awaiting Product Owner verification.

Create the ten approved OpenCode/workflow documents, verify the requested model catalogue IDs, establish least-privilege permissions and preserve known decisions without modifying application behavior.

### R-001 — Backup and recovery

**State:** Deferred by Product Owner decision on 22 November 2026. No backup operation or Git action is authorized. The previous pre-implementation gate does not block this investigation unless the decision is changed.

## Immediate proposed product work after W-002 findings

**State:** V-001 and V-013 accepted; V-014 implemented and awaiting PO verification; other candidates remain proposed.

1. **V-001 — Prevent asynchronous Corrector results from acting on changed text.** **State:** Implemented and independently reviewed; awaiting Product Owner verification. Reproduced highest-risk text-corruption bug; delayed-response safety test now passes.
2. **V-002 — Intentional-foreign-word guardrail.** Retest under v9 preserved `amie`; awaiting Product Owner verification.
3. **V-003 — Correct-mode coverage.** v9 fixed age and “very like” examples but missed `two kilo → two kilos`; partly open.
5. **V-005 — Decide and verify incremental highlight behavior.** Requires a product-intent decision before implementation.
6. **V-006 — Clear/New completed-popover safety.** Accepted by Product Owner on 22 November 2026.
7. **V-007 — Passage-level Corrector coverage and completeness.** Prompt v9 improved coverage; V-010/V-011 fixed malformed contractions and quote/contrast safety, but quoted-dialogue coverage remains model-dependent (e.g. Polished missed “I am agree”). Not accepted.
8. **V-008 — Explanation coverage.** Accepted by Product Owner on 22 November 2026 after live verification.
9. **V-009 — Punctuation/style noise in Correct.** Decide whether valid quotation style should remain untouched.
10. **V-010 — Malformed contraction hunks.** Accepted by Product Owner on 22 November 2026 after direct testing.
11. **V-011 — Deterministic quote/contrast protection.** Accepted by Product Owner on 22 November 2026.
12. **V-012 — Contextual vocabulary (`affaires` → belongings).** Proposed from restaurant passage test; not authorized.
13. **V-013 — Whole-token hunk alignment.** Accepted 23 November 2026.
14. **V-014 — Model-independent correction policy pack.** Implemented and live-verified under prompt v10; awaiting PO acceptance.
15. **V-015 — Check-button loading animation.** Implemented and runtime-verified; awaiting PO acceptance.

The order below is an Architect recommendation based on static source inspection, not a claim that each issue has been reproduced at runtime.

1. **Corrector text/state integrity**  
   Investigate and prevent stale checks from painting or accepting results after text edits/clears. This protects the central user-text invariant.
2. **Dictation exercise and submission isolation**  
   Reproduce target-buffer/race candidates, then propose a narrowly scoped correction and regression checks.
3. **Privacy and sensitive-data handling**  
   Review diagnostic text logging, model-name markup construction, credential-save errors and cache/provider boundaries. Product wording and threat-model choices must be presented rather than assumed.
4. **Dictation playback robustness**  
   Confirm recent range/replay behavior with the Product Owner and investigate range validity, rejected playback and media cleanup without undoing approved behavior.
5. **Shell, accessibility and Settings consistency**  
   Address verified keyboard/focus/full-screen/Cancel/i18n gaps one small area at a time, with interface testing by the Product Owner.

## Product decisions needed before related work

- YouTube caption retrieval versus paste-only target text (`U-001`).
- Persistence across sessions (`U-002`).
- Desired incremental Corrector highlight/explanation behavior (`U-003`).
- Settings Cancel semantics (`U-004`).
- Provider-data disclosure and retention policy (`U-006`).
- Long-term API-key storage (`U-007`).
- External backup and optional Git adoption (`U-008`, `U-009`).

## Verification and maintainability track

**State:** Proposed; tasks not approved.

- Establish focused regression tests around each approved bug fix before considering a broad test architecture.
- Add assertion-based frontend coverage only where justified by an approved task; avoid installing a large framework merely for process symmetry.
- Clarify HTTP/provider/cache test coverage as those areas are modified.
- Reconcile README and product-guide inconsistencies only after the relevant Product Owner decision is recorded.
- Keep accepted-task summaries in `CHANGELOG.md`; keep `TASKS.md` focused on active/upcoming work and relevant unresolved history.

## Deferred / explicitly not current implementation authorization

- Desktop wrapper and OS keychain integration.
- User accounts, collaboration, payments, mobile application and translation as a primary feature.
- New correction modes, paragraph Retry, per-mode type toggles or a new `correct` deletion contract.
- Automatic restoration of the removed Dictation language field or assistance notice.
- Broad rewrites prompted only by static review.
- Git operations, repository-setting changes, backup creation/restoration and premium escalation.

## Product Owner checkpoints

No roadmap item becomes product-complete through implementation, automated tests or independent review. Each delivered task ends with a concise testing guide and the Product Owner's explicit acceptance or feedback.
