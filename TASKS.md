# Verba tasks

Last updated: 12 December 2026  
Owner: Architect  
Only this document's explicit approval fields authorize work. Proposals, review findings and tool-permission grants do not expand scope.

## W-000 — Establish the cost-efficient three-agent workflow

**Task status:** Awaiting Product Owner verification of created files  
**Product decision basis:** D-014, D-015 and the Product Owner's explicit approval of exactly ten workflow/configuration files on 22 November 2026  
**Approved scope:** `opencode.jsonc`; `AGENTS.md`; `.opencode/agents/architect.md`, `developer.md`, `reviewer.md`; `PROJECT.md`; `ROADMAP.md`; `TASKS.md`; `CHANGELOG.md`; `USER_FEEDBACK.md`  
**Excluded:** Application source, existing product documents, backups/restores, Git/repository settings, Developer launch and application implementation  
**Review route:** No implementation Developer or Reviewer launched, per Product Owner instruction

### Acceptance criteria

- Create exactly the ten approved files.
- Use the four approved model IDs only if freshly present in OpenCode Go.
- Default-deny unspecified Reviewer actions; allow only local read/glob/grep and deny secrets.
- Prevent Architect application edits and shell execution; restrict its routine writes to project memory and its delegation to Developer/Reviewer.
- Restrict Developer writes to application paths/task authorization, require permission for other shell commands, deny Git and prevent subagents/configuration/memory writes.
- Preserve known decisions and record unresolved questions rather than resolving them.
- Do not perform backup, Git or application implementation work.

### Implementation report

All ten files were created in the approved locations. Existing application source and existing product documents were not edited. No backup was created, no Git command was run and no Developer/Reviewer was launched.

Exact configured models:

- Architect: `opencode-go/qwen3.8-flash#medium`
- Developer: `opencode-go/deepseek-v4.1-flash#high`
- Reviewer: `opencode-go/minimax-m3.1-flash#medium`
- Escalation only: `opencode-go/kimi-k3.1-pro#high`

All four base model IDs were freshly reported active by the OpenCode Go catalogue immediately before creation; requested variants were advertised. No model completion was requested.

### Verification

- Catalogue ID/variant lookup: **Passed** on 22 November 2026.
- Expected-path inspection: **Passed**; seven root workflow documents and three agent definitions are present.
- Root JSON/frontmatter/rule-shape inspection: **Passed by direct read-only review** against the OpenCode V2 shapes. A missing Developer `action: edit` entry for `scripts/**` was found and corrected during setup.
- Permission-order inspection: **Passed by direct inspection**. Reviewer has only read/glob/grep allowances; Architect has no shell or application-edit allowance; Developer's Git denial follows its general shell-ask rule; secret-read denials follow general read allowances.
- Parser/live-client configuration-load verification: **Not independently exercised**; direct inspection is not a substitute for a client-side runtime test.
- Live agent launch and model invocation: **Not performed**, intentionally.
- Destructive permission probing: **Not performed**, intentionally.
- Application build/test: **Not performed**; no application files changed.

### Known limitations

Model catalogue availability does not prove completion quality or future availability. Static rule inspection does not exercise every OpenCode client/tool interaction. No claim is made that the application itself is tested or accepted.

### Product Owner verification guide

1. Inspect the ten new workflow files; no application behavior should have changed.
2. If desired, start a new session and verify that **Architect** is the default primary role. This is optional and not a request to launch implementation.
3. Confirm that the role/model assignments and the Reviewer's read-only limits match expectations.
4. Decide whether to authorize the separate backup-setup phase. No backup will be made automatically.

**PO acceptance:** Pending.

---

## W-001 — Backup/recovery gate

**Status:** Deferred by the Product Owner on 22 November 2026 for the current Corrector investigation.  
**Decision:** “Backup is not necessary for now.” This decision defers W-001; it does not authorize backup creation, restores or Git.  
**Implementation:** None.  
**PO acceptance:** The deferral itself is an explicit PO decision.

## W-002 — Corrector runtime investigation

**Task status:** Awaiting Product Owner review of findings  
**Approved action:** Run Verba and identify possible Corrector improvements  
**Implementation:** None; no application/configuration changes were made  
**Verification performed:** Existing release server started; fresh browser tab used; Correct/Better/Polished tested in English and French writing mode; Accept/Undo/Redo and keyboard popover activation tested.  
**Findings:** Critical stale-check race, language-guard violation and an apparent Correct-mode grammar boundary gap. A suspected Escape-popover gap was corrected: Escape closes it. See `PROJECT.md` and V-001–V-005.  
**PO acceptance of investigation results:** Pending. No correction task is authorized.

---

## Proposed Corrector improvement candidates — not approved

| ID | Reproduced observation | Proposed priority | Review route when approved |
| --- | --- | --- | --- |
| V-001 | An outstanding Check can install highlights after the editor text has changed. Fixed and accepted 23 November 2026 after delegated verification. | Accepted | Developer + Reviewer |
| V-002 | Correct mode changed intentional French `amie` to English `friend` in an earlier English-writing sample. Current v9 prompt retest preserved `mon amie`/`amie`; awaiting Product Owner verification. | Likely fixed / verify | Product Owner test |
| V-003 | Correct-mode coverage improved under v9 but remains incomplete. New restaurant passage: Correct fixed age, `am agree`, `Unhopefully`, `boring`, irregular verbs and `didn't found`, but left `I never lose` ungrammatical and `returned back` redundant. A previous run also missed `two kilo → two kilos`. | High / partly fixed | Developer + Reviewer if pursued |
| V-006 | Completed-suggestion popover could remain open through Clear/New and a later stale Accept could alter new text. Implemented in `web/src/main.ts`; runtime safety test passed. **Accepted 22 November 2026.** | Accepted | Architect runtime verified |
| V-004 | **Corrected:** Escape does close the suggestion popover; no improvement task is needed. | Closed as not-a-defect | None |
| V-005 | Highlight snapshots are buffered and painted only on completion, while the product guide describes incremental highlighting and an “Explaining…” phase. Product intent needs confirmation before work. | Needs product decision | Developer + Reviewer if approved |
| V-007 | London learner passage: all modes skipped grammatical errors inside quoted speech (`I am agree`, `I have 25 years`), although Correct fixes those unquoted. Correct also emitted an incomplete age correction in a multi-error sentence (`have 25 years → am 25`, leaving `I am 25 years`). Better/Polished missed `Actually` as a false-friend context and `live this adventure`; some errors found in isolated sentences were missed in the full passage. See UF-008. | High | Developer + Reviewer |
| V-008 | London learner passage: three identical short five-suggestion checks returned **5, 1 and 5 explanations**, confirming intermittent partial explanation coverage. The server forwards partial results without requesting missing IDs. **Accepted 22 November 2026 after direct Product Owner testing.** | Accepted | Developer + Reviewer |
| V-009 | London learner passage: Correct rewrote valid straight quotation punctuation into curly quotes and changed a comma to a semicolon, adding stylistic punctuation noise. Decide whether quote style should remain untouched in Correct. | Medium / product decision | Developer + Reviewer if approved |
| V-010 | V-007 live retest produced malformed model rewrites `dn't`/`idn't`, which diff faithfully surfaced as malformed hunks. Direct diff probes with properly spelled contractions produced correct hunks. Validation implemented and reviewed. **Accepted 22 November 2026 after direct Product Owner testing.** | Accepted | Developer + Reviewer |
| V-011 | V-007 live retest: quote-style and explicit age-contrast handling remain inconsistent. Non-destructive quote normalization + protected-example hunk filtering implemented in `rewrite.rs`/`routes.rs`; source-reviewed and live-verified without paragraph errors. **Accepted 22 November 2026.** | Accepted | Developer + Reviewer |
| V-012 | Restaurant test passage: all modes changed contextual French `mes affaires` to `my affairs` instead of `my belongings`/`my things`; Better also changed `didn't found` toward `hadn't found` rather than `didn't find`. A context-sensitive vocabulary/coverage candidate; not authorized. | Medium | Developer + Reviewer if approved |
| V-013 | Partial-word highlights and nonsensical fragments were traced to character-level diff alignment plus `expand_word` limitations. Fixed by token-level diffing and insertion anchoring. **Accepted 23 November 2026.** | Accepted | Developer + Reviewer |
| V-014 | Prompt v10 correction contract, false-friend guidance, narrow exact bad-mapping guards, and live passage verification. Broader guards removed after review to avoid false positives. **Awaiting PO verification.** | Implemented / reviewed | Developer + Reviewer |
| V-015 | Corrector Check button now shows an animated spinner while a check is pending and returns to the check icon afterward; respects reduced motion. **Awaiting PO verification.** | Implemented / runtime-verified | Developer + Architect |
| V-016 | "A paragraph could not be checked" on the French passage: an unpaired backtick character inside the misspelled word for "s'appelle" made the raw backtick-count guard reject every correct repair. Guard removed; balanced inline-code protection retained; the failure reason is now shown in the UI. Live-verified. **Awaiting PO verification.** | Implemented / live-verified | Developer + Architect |
| V-017 | Correct-mode French passage reported "the model changed a number": the model can spell digits out (100 -> cent), which the number guard rejects. Prompt v11 forbids digit<->word conversion in every mode; the guard's reason now doubles as an explicit retry hint. Live-verified. **Awaiting PO verification.** | Implemented / live-verified | Developer + Architect |
| V-018 | Explanation quality: punctuation hunks produced vague or invented wording (quoting ", peut-être," fragments, naming words not in the text). Explanation prompt now requires grounding in the paragraph/correction and names the mark plus the neighbouring word; context marks the changed span with ⟦ ⟧; the quote-count rejection now doubles as an explicit retry instruction. Live-verified. **Awaiting PO verification.** | Implemented / live-verified | Developer + Architect |
| V-019 | Punctuation-only hunks were whitespace-anchored, invisible and hard to explain. `diff.rs` now expands them to include the adjacent whole word (preceding preferred, following fallback), so suggestions read "soirs " -> "soirs, "; the explanation prompt quotes words exactly as written and names the mark separately. Reviewed; 136 tests; live-verified. **Awaiting PO verification.** | Implemented / reviewed | Developer + Reviewer |

These entries are findings, not authorization. Each future task must receive its own acceptance criteria, exact file scope and explicit approval.

## Dictation test fixes — implemented, awaiting Product Owner verification

| ID | Observation | Implemented fix | Files |
| --- | --- | --- | --- |
| D-001 | The Dictation player did not recognize `youtube.com/shorts/<id>` links (`parseYouTubeId` only handled `?v=`, `youtu.be/`, `/embed/` and a bare 11-char id), so the requested Shorts link left the player empty. | Added a `/shorts/` pattern; verified against the provided link, `www` and query variants, watch, youtu.be, embed and bare id. | `web/src/media.ts` |
| D-002 | `POST /api/dictation/explain` returned `done` with zero explanations: the shared explanation prompt and the dictation parser expected different JSON shapes. The Product Owner clarified that Dictation is not supposed to have explanations at all. | Removed the explanation call, detail line and dead frontend types. Results now show the typed text and the target text side by side, with missed words highlighted in red. | `web/src/dictation.ts`, `api.ts`, `types.ts`, `styles.css` |

**Approval:** Product Owner instruction "Fix 1. As for 2, there aren't supposed to be explanations…", 30 November 2026.  
**D-002 detail:** no AI call is made on submit; the score, attempts and chips are unchanged; the backend `/api/dictation/explain` endpoint is now unused by the frontend and remains for a separate cleanup decision.  
**Verification:** `npm run build` passed; the served bundle `index-BAmk0isB.js` contains the Shorts pattern and no `dictation/explain` call; parser proven against the provided URL. Live playback and visual layout were not exercised (browser tools denied to the Architect).  
**PO acceptance:** Pending.

### D-003 — Dictation UI fixes: implemented, awaiting Product Owner verification

**Approval:** Product Owner's four in-app comments on 1 December 2026.  
**Scope:** `web/index.html`; `web/src/styles.css`; `web/src/dictation.ts`.  
**Fixes:** (1) `.two` now reserves 168px for the floating player so the whole dictation textarea and results are visible; (2) the media stage is centered and height-capped (`min(38vh, 340px)`, video width auto, iframe full width, black stage only when media exists); (3) the "Upload" text became an upload icon (`#ic-up`) inside the file button; (4) the target status text became a check/cross icon with `aria-label`/`title` from the existing i18n strings.  
**Verification:** `npm run build` passed; the served HTML, CSS and bundle contain the new markup and rules. Visual placement and icon spacing were not observed (browser tools denied).  
**PO acceptance:** Pending.

### D-004 — Dictation transport row centered: implemented

**Approval:** Product Owner in-app comment on 5 December 2026: center the player transport elements, leaving the "1×" speed selector where it is.  
**Scope:** `web/src/styles.css`.  
**Change:** `.pl .tr` centers its buttons, the in-row spacer is hidden, and `#spd` is pinned to the right edge, vertically centered.  
**Verification:** `npm run build` passed; the served CSS contains the rules. Visual check pending (browser tools denied). Known narrow-width edge: below about 260px of player content width the centered buttons and the speed selector could overlap.  
**PO acceptance:** Pending.

### D-005 — Player scrubbing and Loop on-state: implemented

**Approval:** Product Owner in-app comments on 5 December 2026.  
**Scope:** `web/index.html`; `web/src/dictation.ts`; `web/src/styles.css`.  
**Change:** the progress track is now draggable/clickable with pointer capture; seeking follows the drag continuously and a timestamp tooltip shows the target time. The Loop button switches to a black background with a light icon when active.  
**Verification:** `npm run build` passed; the served HTML/JS/CSS contain the track id, tooltip, scrub handlers and loop rule. Interactive behaviour was not exercised (browser tools denied).  
**PO acceptance:** Pending.

### D-006 — Play/pause double-click fix: implemented

**Approval:** Product Owner in-app comment on 5 December 2026.  
**Scope:** `web/src/media.ts`.  
**Cause:** `toggle()` used a cached `playing` flag updated asynchronously; resuming at the segment end could be paused again by the 300ms ticker before the restart seek landed; YouTube buffering (state 3) counted as not playing.  
**Fix:** toggling reads the real player state (`getPlayerState()` or `el.paused`, with buffering counted as playing); restarting from the segment end suppresses the ticker's end-pause for 1.5s; element `play()` rejections clear the flag.  
**Verification:** `npm run build` passed; the served bundle contains the state check. The live two-click symptom was not exercised (browser tools denied).  
**PO acceptance:** Pending.

### D-007 — Auto-pause dictation cycle: implemented

**Approval:** Product Owner chose Option A with the defaults, 5 December 2026.  
**Scope:** `web/index.html`; `web/src/dictation.ts`; `web/src/i18n.ts`; `web/src/styles.css`.  
**Behaviour:** per-exercise Auto-pause toggle with "Listen for" (5–30 s, default 10) and "Type for" (5–60 s, default 15). The player plays a chunk, pauses with a countdown (text plus a bar in the player pill) for typing, then resumes automatically and repeats. It stops at the segment End and wraps only when Loop is on (including when no End is set). Manual Play/Pause suspends or restarts the cycle; scrub, ±5 s and restart re-anchor the chunk; source or Start/End changes reset it to idle.  
**Verification:** frontend build passed; the served HTML/JS/CSS contain the toggle, the two settings, the countdown pill and the cycle state machine. Runtime timing and YouTube seek behaviour were not exercised (browser tools denied).  
**Known limitations:** YouTube seek latency versus the 1.2 s anchor window; background-tab timer throttling; the countdown label re-localises on the next tick after a UI language change.  
**PO acceptance:** Pending.

### D-008 — Dictation defaults and settings page: implemented

**Approval:** Product Owner instruction on 5 December 2026: defaults 7 s listening / 30 s typing; add a Dictation settings page; add a settings button next to the exercise bar.  
**Scope:** `web/src/dictationDefaults.ts` (new); `web/src/dictation.ts`; `web/src/settings.ts`; `web/src/main.ts`; `web/index.html`; `web/src/i18n.ts`.  
**Behaviour:** persisted defaults in localStorage (7 s / 30 s, clamped 5–30 and 5–60) seed every new and initial exercise. The Settings dialog has a Dictation page with the two defaults and a reset; OK persists, Cancel discards; the gear beside the exercise bar opens that page directly. The first exercise's panel inputs now sync to the stored defaults at startup.  
**Verification:** frontend build passed; the served HTML/JS contain the gear, the settings page, the localStorage keys, the 7/30 defaults and the routing. Runtime localStorage round-trip and visual checks were not exercised (browser tools denied).  
**Known limitation:** changing the defaults does not retroactively change an existing exercise's per-exercise values; it applies to new and initial exercises.  
**PO acceptance:** Pending.

### D-009 — Media time-bar indicators: implemented

**Approval:** Product Owner in-app comment on 5 December 2026.  
**Scope:** `web/index.html`; `web/src/dictation.ts`; `web/src/styles.css`.  
**Change:** the start marker is now a blue `[`, the end marker a red `]`, and the playhead a distinct gold vertical line with a light outline. All markers are non-interactive so scrubbing still works; positions follow Start, End and the current time.  
**Verification:** frontend build passed; the served HTML/CSS/JS contain the bracket markup, palette, rules and playhead wiring. Visual check pending (browser tools denied).  
**PO acceptance:** Pending.

### D-010 — Player icon, Enter range apply, Settings placement: implemented

**Approval:** Product Owner in-app comments on 5 December 2026.  
**Scope:** `web/index.html`; `web/src/media.ts`; `web/src/dictation.ts`.  
**Change:** the Auto-pause icon now uses equal-height play and pause glyphs; pressing Enter in Start/End applies the range immediately (`setRange` now emits), so the time-bar brackets move without playback; the Corrector Settings gear moved next to the Issues-panel toggle.  
**Verification:** frontend build passed; the served HTML/JS contain the icon path, the moved button and the Enter wiring. Visual and interaction checks are pending (browser tools denied).  
**PO acceptance:** Pending.

### D-011 — Dictation fullscreen reveal, max-score removal, label colours: implemented

**Approval:** Product Owner in-app comments on 5 December 2026.  
**Scope:** `web/src/shell.ts`; `web/index.html`; `web/src/dictation.ts`; `web/src/styles.css`.  
**Change:** in full screen, moving the pointer to the top now reveals the Dictation exercise bar and toolbar (including the exit icon) and hides them again on leave. The Maximum score field is removed from the UI; scoring remains out of 100. The Start and End labels now use the same blue and red as the time-bar markers.  
**Verification:** frontend build passed; the served HTML/CSS/JS contain the selectors, the removed field and the label colours. Visual check pending (browser tools denied).  
**Known cleanup:** the "Maximum score" i18n entry is now unused.  
**PO acceptance:** Pending.

### D-012 — Target modal clears for new exercises: implemented

**Approval:** Product Owner instruction on 5 December 2026: delete the target text when a new exercise is created.  
**Scope:** `web/src/dictation.ts`.  
**Cause/fix:** a new exercise already had an empty target, but the modal kept its previous content because `openTarget()` never loaded the active exercise's target. It now sets `#tg` from `current().target` before opening, so a new exercise opens empty and switching exercises shows the correct target; Cancel still restores the confirmed target.  
**Verification:** frontend build passed; source read-back. Runtime UI check pending (browser tools denied).  
**PO acceptance:** Pending.

### D-013 — YouTube transcripts via TranscriptAPI: superseded by D-014

**Approval:** Product Owner chose Option A and supplied candidate services, 5 December 2026.  
**Service choice:** TranscriptAPI.com (documented REST API; 100 free credits; language priority `language=fr,asr-fr,en,asr`; timed segments). TranscriptMagic's API has no language selection, TranscriptX has no public API, and direct YouTube caption fetching and the free web tools are blocked (empty timedtext, Cloudflare 403).  
**Scope:** server `contract.rs`, `lib.rs`, `store.rs`, `state.rs`, `routes.rs`; frontend `index.html`, `dictation.ts`, `settings.ts`, `api.ts`, `types.ts`, `i18n.ts`, `styles.css`; `README.md` privacy note.  
**Behaviour:** `POST /api/transcript` proxies a user-triggered fetch, filters timed segments by Start/End and returns joined text. The key is stored server-side in the local settings JSON; only `transcript_configured` is exposed. Settings → Dictation has a key field and save button; the Target modal has a caption-language selector (defaults to the writing language), Fetch transcript, loading/error states, and fills the modal unconfirmed for review. Nothing is fetched automatically.  
**Verification:** 141 Rust tests pass; release build and frontend build pass; `GET /api/settings` exposes `transcript_configured: false`; `POST /api/transcript` without a key returns 400 with the settings hint. Live TranscriptAPI fetch awaits the Product Owner's key.  
**Known limitations:** the provider is hard-coded to TranscriptAPI; 429 is surfaced as 503; fetched text must be reviewed and confirmed.  
**Superseded:** by D-014 on 8 December 2026 — manual retrieval through youtubetotranscript.com; the server endpoint and key storage remain unused.  
**PO acceptance:** Pending.

### D-014 — Manual YouTube transcript retrieval: implemented

**Approval:** Product Owner decision on 8 December 2026: replace the in-app transcript fetch with a shortcut to https://youtubetotranscript.com/; the user copies the transcript there and pastes it into the target box. The modal note becomes "YouTube captions (manual retrieval) – copy the transcript and paste it here".  
**Scope:** `web/index.html`; `web/src/dictation.ts`; `web/src/settings.ts`; `web/src/api.ts`; `web/src/types.ts`; `web/src/i18n.ts`.  
**Behaviour:** the Fetch transcript button opens the site in a new tab with `noopener,noreferrer`. The in-app caption-language selector, fetch status, programmatic TranscriptAPI call and Settings transcript-key UI were removed; nothing is sent automatically.  
**Verification:** frontend build passed; the served page shows the new note and the single Fetch button, with no key field or language selector; the bundle contains the external URL and no `/api/transcript` call. The tab opening and copy-paste flow were not exercised live (browser tools denied).  
**Known dead code:** cleared on 8 December 2026 — the server `/api/transcript` endpoint, transcript key storage and schema types were removed; 136 Rust tests and the release build pass, `/api/settings` no longer exposes `transcript_configured`, and `/api/transcript` is no longer handled.  
**Supersedes:** D-013.  
**PO acceptance:** Pending.

### D-015 — Exercise panel redesign: implemented

**Approval:** Product Owner style guide, 8 December 2026.  
**Scope:** `web/index.html`; `web/src/styles.css`; `web/src/dictation.ts`; `web/src/dropdown.ts`; `web/src/shell.ts`; `web/src/i18n.ts`.  
**Design:** four cards (Content, Media source, Timing & range, Advanced) on a cool-gray canvas with white elevated cards, colored section icons and micro-labels; indigo primary accent for focus, the active exercise chip and the target row; blue and rose tinted Start/End fields with inline clock icons; row-style dropdowns with leading icons and carets; listen/type steppers (−/+ around bold values); a green dot for Lenient; a calm full-width Remove exercise action; and View → Exercise panel. Behaviour (sources, target modal, save/load, player, auto-cycle) unchanged.  
**Verification:** frontend build passed; the served page contains 4 cards, the steppers, the strictness dot, the remove button and the menu item; the served CSS contains the indigo/canvas/card/stepper rules. Visual layout pending (browser tools denied).  
**PO acceptance:** Pending.

### D-016 — Exercise panel refinements: implemented

**Approval:** Product Owner in-app comments, 9 December 2026.  
**Scope:** `web/index.html`; `web/src/styles.css`; `web/src/dictation.ts`; `web/src/dropdown.ts`; `web/src/i18n.ts`.  
**Change:** the Source/Strictness popups (`#dm`) now use the card styling (white/dark card, rounded rows, indigo hover/selected, check mark); the Advanced card and its Remove exercise action were removed (exercise chips still close exercises); the Listen/Type durations are directly editable number inputs inside the steppers, clamped on change with the previous/default fallback; the panel widened from 250 px to 280 px.  
**Verification:** frontend build passed; the served page shows 3 cards, two editable step inputs, the 280 px rule and the `#dm` styles. Visual and interaction checks pending (browser tools denied).  
**PO acceptance:** Pending.

### D-017 — Player row, card title, duo durations: implemented

**Approval:** Product Owner in-app comments, 9 December 2026.  
**Scope:** `web/index.html`; `web/src/styles.css`; `web/src/i18n.ts`.  
**Change:** the Dictation transport row now centers its buttons and the 1× speed selector together (no fixed right pin); the first Exercise card is titled "Target text" and its duplicate inner field label is removed; Listen and Type now sit side by side in one row, separated by a divider, with compact steppers sized to fit the 280 px panel.  
**Verification:** frontend build passed; the served page shows the retitled card, the two-cell duo row and the centered speed selector. Visual check pending (browser tools denied).  
**PO acceptance:** Pending.

### D-018 — Duo row centered: implemented

**Approval:** Product Owner in-app comment, 9 December 2026.  
**Scope:** `web/src/styles.css`.  
**Change:** `.duocell` now uses `text-align: center` and the duo row's steppers use `justify-content: center`, so "Listen for" / "Type for" and their controls are centered in each cell; the divider and compact sizing are unchanged.  
**Verification:** frontend build passed; the served CSS contains both rules. Visual check pending (browser tools denied).  
**PO acceptance:** Pending.

### D-019 — Pane background and Loop order: implemented

**Approval:** Product Owner in-app comments, 9 December 2026.  
**Scope:** `web/index.html`; `web/src/styles.css`.  
**Change:** the Exercise pane background is now transparent, matching the Dictation typing area's view background (cards remain white; padding and right border intact); the Loop button is now the first icon in the player transport row.  
**Verification:** frontend build passed; the served page/CSS show the Loop-first order and the transparent pane. Visual check pending (browser tools denied).  
**PO acceptance:** Pending.

### D-020 — Architecture review batches A/B/C: implemented

**Approval:** Product Owner instruction, 10 December 2026: "Proceed with batches A1-A7, B1-B3, C (Except 2)."  
**Batch A (cleanup):** removed the dead dictation-explanation path (server route/handler/context/stream helpers/schema types and unused frontend types); removed the misleading `#srcin` sample value; dropped the unused "Maximum score" i18n key; removed the unused `Language` import; removed the unused `tower-http` trace feature; corrected the keystore persistence comment; merged duplicate `.xc.on` rules and replaced hardcoded panel grays with theme variables (also covering the excluded C2 concern).  
**Batch B (tests/refactors):** added Vitest 2.1.9 (`npm test`, Vite 5 compatible) and 52 tests; extracted pure modules `dictation/{marks,step,cycle,exercise,results}.ts`; split `routes.rs` into `routes/{mod,meta,settings,check,dictation}.rs`; extracted `corrector/history.ts` with tests.  
**Batch C (UX):** C1 focus trap/restore for the target, settings and shortcuts dialogs, `aria-pressed` on the Issues/Exercise/Loop/Auto toggles, dropdown listbox ARIA; C3 listening countdown in the player pill; C4 Ctrl+Enter Submit with a visible hint and shortcuts row; C5 Settings OK now commits staged AI key/base/model plus defaults and Cancel discards pending edits (opening no longer persists the model). C2 was excluded by instruction.  
**Verification:** 136 Rust tests; warning-free release build; 52 frontend tests; frontend build; server rebuilt/restarted; `/api/health` OK, `/api/settings` unchanged, dictation scoring works, `/api/dictation/explain` no longer handled. Visual/interactive checks pending.  
**Notes:** B1's `finishTyping` now clamps an out-of-range End to the media duration (invalid input only; previously it could attempt to resume past the duration). B2 added `reset()` to the history module to preserve Clear. C1's trap/ARIA and C5's failure path are source-verified only.  
**PO acceptance:** Pending.

### D-021 — File menu: Check text and Copy corrected text: implemented

**Approval:** Product Owner instruction, 10 December 2026: implement only items #2 and #7.  
**Scope:** `web/src/shell.ts`; `web/src/main.ts`; `web/src/i18n.ts`; `web/index.html`.  
**Change:** the File menu is now New text / Check text (Ctrl+Enter) / Copy corrected text. Check text activates the Corrector if needed and runs a check; Ctrl/Cmd+Enter runs it only when the Corrector is active and no dialog is open. Copy writes the serialized corrected editor text to the clipboard with Copied / Copy failed / Nothing to copy status. A companion guard stops Ctrl+Enter from inserting a newline in the editor, and the shortcuts dialog lists the new shortcut.  
**Verification:** 52 frontend tests pass; frontend build passes; menu/action/shortcut wiring read back. Clipboard and menu behaviour were not exercised in a browser.  
**PO acceptance:** Pending.

### D-022 — Tauri desktop scaffold + GitHub Actions build: implemented; CI build verified

**Approval:** Product Owner plan approval and instruction "Implement the scaffold", 11 December 2026.  
**Scope:** new `src-tauri/` crate (`Cargo.toml`, `Cargo.lock`, `build.rs`, `tauri.conf.json`, `capabilities/default.json`, `src/main.rs`, `icons/`), `art/verba-icon.png`, `.github/workflows/build-desktop.yml`, extended `docs/desktop.md` (it already existed; nothing was replaced), root `Cargo.toml` `exclude = ["src-tauri"]`, `.gitignore` additions. No changes to `crates/` or `web/src`.  
**Behaviour:** the shell spawns `verba-server.exe` hidden (`CREATE_NO_WINDOW`) with `VERBA_BIND=127.0.0.1:0`, reads the printed loopback address from stderr, opens a WebView2 window on it, stores settings in `%APPDATA%\com.noble.verba\config.local.json`, and kills the server on exit. CI builds the MSVC server sidecar and Tauri MSI/NSIS installers.  
**Verification:** 136 Rust tests, 52 frontend tests and both builds pass; `src-tauri` lockfile resolves (415 packages); both JSON configs parse; all referenced icons exist; `rustfmt` clean. The Tauri shell and bundling are **not compiled locally** (GNU-only machine); compile and bundling proof comes from CI only.
**CI build (12 December 2026):** run #3 on `windows-latest` (commit `d9e4534`, "Update main.rs") **succeeded** and uploaded artifact `verba-windows` (8,549,876 bytes, expires 12 March 2027), containing `msi/Verba_0.1.0_x64_en-US.msi` and `nsis/Verba_0.1.0_x64-setup.exe`. Artifacts are workflow artifacts; the workflow does not create a GitHub Release, so nothing appears on the Releases page.
**Bring-up fixes required before that run:**
1. `beforeBuildCommand` in `src-tauri/tauri.conf.json` changed from `npm --prefix ../web run build` to `npm --prefix web run build` — Tauri executes the hook from the repository root, so `../web` escaped the checkout to `D:\a\Verba\web`.
2. `stop_server` in `src-tauri/src/main.rs` now removes the child from the mutex before handling it (`let child = state.0.lock().unwrap().take(); if let Some(mut child) = child { … }`), fixing compile error E0597 where the temporary guard outlived the borrowed `state`.
A failed attempt was also re-run on the original commit before the config fix reached a run; "re-run jobs" replays the original `head_sha` and cannot pick up later commits.
**Still unverified:** installing the MSI/EXE on Windows, native window behaviour, hidden sidecar, AppData store, YouTube/clipboard inside WebView2, and clean exit kill. Installers are unsigned (SmartScreen) and use the placeholder icon.
**PO acceptance:** Pending.

### D-023 — Target text button green: implemented

**Approval:** Product Owner in-app comment, 11 December 2026 ("Make this green").  
**Scope:** `web/src/styles.css`.  
**Change:** the Exercise panel's Target text button uses the existing semantic `--ok` green for its border and tinted background, with a contrast-mixed green label; layout and the status-icon colours are unchanged.  
**Verification:** 52 frontend tests pass; frontend build passes; the served CSS contains the new rules. Visual/contrast check pending (browser tools denied).  
**PO acceptance:** Pending.

### D-024 — Strictness dot removed; source text softened: implemented

**Approval:** Product Owner in-app comments, 11 December 2026.  
**Scope:** `web/index.html`; `web/src/dictation.ts`; `web/src/styles.css`.  
**Change:** removed the Lenient strictness dot together with its update function, listener and CSS; the source URL input (`#srcin`) now uses slightly transparent text (65% ink over transparent), leaving the placeholder unchanged.  
**Verification:** 52 frontend tests pass; frontend build passes; the served page has no dot and the served CSS contains the softened text rule. Visual check pending.  
**PO acceptance:** Pending.

### D-025 — Decorative window title bar removed: implemented

**Approval:** Product Owner in-app comment, 12 December 2026: "Remove this. It's not necessary." Scope confirmed as the whole bar ("Remove the whole bar"), 12 December 2026.  
**Scope:** `web/index.html`; `web/src/styles.css`. No TypeScript, config or docs.  
**Change:** deleted the `div.title` block (pen icon, `Verba` wordmark, three non-functional min/max/close glyphs) so `.win` now begins with `.menubar`; removed the dead `.title`, `.title b`, `.wc`, `.wc span`, `.wc span:hover` rules and dropped `.title` from the `body.fs` hide-list. No compensating top padding was added, per the Product Owner's choice.  
**Verification:** 52 frontend tests pass; `npm run build` passes (`tsc --noEmit` clean); post-build `dist/index.html` has `.menubar` as the first child of `.win` and no `title`/`wc` class; built CSS has no `.title`/`.wc` selectors. Live layout, clipping and console cleanliness were not exercised (no browser access); the `id="wc"` element in the status bar is unrelated and untouched.  
**PO acceptance:** **Accepted 12 December 2026** — Product Owner confirmed the changes were visible once the page was hard-reloaded.

### D-026 — Dictation fullscreen: bar gap and panel outline: implemented

**Approval:** Product Owner in-app comments, 12 December 2026 (spacing above the Submit bar; black outline around the Exercise strip's curves plus the white outline above it).  
**Scope:** `web/src/styles.css` only; two declarations.  
**Change:** (1) the fullscreen reset already applied to `#c.view.on` is extended to `#d.view.on` (`margin: 0; border: 0; border-radius: 0; box-shadow: none`), so the 32px top radius, 1px border and shadow no longer draw an arc over the Exercise strip; `background` and `backdrop-filter` are unchanged. (2) `body.fs #d .bar` moves from `top: 52px` to `top: 44px`, matching `.exw`'s 12px top padding plus 32px controls, so the Submit bar sits flush under it; `padding-top: 10px` and `border-bottom` are retained.  
**Verification:** 52 frontend tests pass; `npm run build` passes. The two lines were read back after the edit. No browser/visual verification was possible. The 44px offset is tied to `.exw`'s current height and would need revisiting if its padding or control height changes.  
**PO acceptance:** **Accepted 12 December 2026** — Product Owner confirmed after a hard reload.

### D-027 — Picture-in-Picture for local video files: implemented

**Approval:** Product Owner decision, 12 December 2026: asked whether the video could float in a draggable mini window like browsers do, the Product Owner answered "Let's make this for local videos only."  
**Scope:** `web/index.html`; `web/src/media.ts`; `web/src/dictation.ts`; `web/src/i18n.ts`; `web/src/styles.css`.  
**Change:** added an icon-only `#pip` transport button (hidden by default) after Auto-pause and an `ic-pip` symbol. `MediaController` gained `canPictureInPicture()`, `isPictureInPicture()` and `togglePictureInPicture()`, `pip` in `MediaState`, enter/leave listeners on video elements, and a safe PiP exit in `destroyPlayer()`. The button is shown only when the source is a local file (`sourceKind === "file"` with `sourceIsVideo`), the element is an `HTMLVideoElement` and `document.pictureInPictureEnabled` is true; `aria-pressed`/`.on`/`.t` follow the real state. French title is "Image dans l'image".  
**Verification:** 52 frontend tests pass; `npm run build` passes with clean `tsc --noEmit`; markup, wiring, i18n key and the `#pip[hidden]` rule were read back. Actual floating-window behaviour, visibility across sources and exit-on-switch were not exercised in a browser; WebView2 PiP support is unknown and the guarded path hides the button if unavailable.  
**Known limitations:** PiP availability is browser/OS dependent; the extra button's fit at narrow widths is unverified; no automated DOM test was added (no new dependencies authorized).  
**PO acceptance:** **Accepted 12 December 2026** — the Product Owner used PiP during verification and accepted the feature after the hard-reload confirmation.

### D-028 — Media area keeps its height during PiP: superseded by D-029

**Approval:** Product Owner report, 12 December 2026: in PiP "the height of the black rectangle is totally minimized and the text typed now occupies that space", returning to normal size when PiP is exited. Interpreted as: keep the area stable; no placeholder text or button requested.  
**Scope:** `web/src/styles.css` only; one declaration.  
**Change:** `.mediahost:has(> video, > iframe)` gains `min-height: min(38vh, 340px)` — the same expression the video and iframe already use — so the black area survives the browser dropping the video's rendering in PiP. Audio (`> audio`) and the empty state are not matched.  
**Verification:** 52 frontend tests pass; `npm run build` passes with clean `tsc --noEmit`; the edited line was read back. Layout behaviour in and out of PiP was not exercised in a browser.  
**Known limitations:** the floor is fixed at the current video height (`min(38vh, 340px)`); the area is intentionally empty while the video floats.  
**Superseded:** the Product Owner rejected the retained black rectangle and chose "Nothing — text takes the space" (12 December 2026); D-029 removed the `min-height`.  
**PO acceptance:** Superseded.

### D-029 — Revert the PiP height floor: implemented

**Approval:** Product Owner decision, 12 December 2026: "Nothing — text takes the space."  
**Scope:** `web/src/styles.css` only; one declaration removed.  
**Change:** removed `min-height: min(38vh, 340px)` from `.mediahost:has(> video, > iframe)`. While a local video floats in PiP the media row now collapses and the dictation textarea takes the space; exiting PiP restores the black area and the video. Audio, YouTube iframes and the empty state are unaffected.  
**Verification:** 52 frontend tests pass; `npm run build` passes with clean `tsc --noEmit`; the reverted line was read back. Visual behaviour was not exercised in a browser.  
**Known limitation:** `.mediahost video` still declares `height: min(38vh, 340px)`, so in browsers that keep the PiP element's layout box the row may not fully collapse; if the Product Owner still sees a gap, a dedicated PiP state would be the next step.  
**PO acceptance:** **Accepted 12 December 2026** — the collapse is now handled by D-031; the Product Owner accepted the result.

### D-030 — Playback speed pinned to the right edge: superseded by D-032

**Approval:** Product Owner in-app comment, 12 December 2026, on the "1×" speed control: "Move this to the far right of the box."  
**Scope:** `web/src/styles.css` only; one declaration.  
**Change:** `.pl .tr #spd` is now `position: absolute; right: 0; top: 50%; transform: translateY(-50%);`, so the speed selector leaves the flex flow and sits at the row's right content edge, vertically centred. Transport buttons remain centred by the unchanged `justify-content: center`.  
**Verification:** 52 frontend tests pass; `npm run build` passes with clean `tsc --noEmit`; the edited line was read back. The rendered position was not exercised in a browser.  
**Notes:** "right: 0" is the row's content edge (inside the player's 16px padding), not the outer border. Removing the selector from the flow also moves the centred button cluster about 40px right of its previous pixels; that follows from keeping the buttons centred. No-overlap at the 620px player width is reasoned from CSS (≈256px of buttons vs 76px selector), not rendered.  
**Superseded:** the rule targeted `#spd`, which `dropdown.ts` hides (`display: none`); the visible control is an inserted `button.in.dd` with no id, so nothing moved. D-032 targets the real button.  
**PO acceptance:** Superseded.

### D-031 — PiP collapses the media row via a host state: implemented

**Approval:** Product Owner report, 12 December 2026, that D-028/D-029 had no visible effect ("Nothing's changed in both cases").  
**Scope:** `web/src/styles.css`; `web/src/dictation.ts`.  
**Cause:** browsers keep the `<video>` element's layout box while the picture floats in PiP, so no `min-height` change on `.mediahost` could collapse the row.  
**Change:** added `.mediahost.is-pip { height: 0; min-height: 0; overflow: hidden; }` — `height: 0` rather than `display: none`, so the video stays rendered and keeps playing — and `syncPipButton()` now toggles `is-pip` on `work.mediahost` from `MediaState.pip`, with removal in the non-local-video and fresh-load reset paths.  
**Verification:** 52 frontend tests pass; `npm run build` passes; the built CSS `index-BgLPEO04.css` contains both the class rule and the corrected speed selector, and the running server serves that bundle. Browser rendering was not exercised.  
**Known gaps:** the empty-source branch (`media.destroy()` with no URL) does not explicitly remove `is-pip`; the host is empty there, so nothing is visible, and the next load clears it.  
**PO feedback (12 December 2026):** confirmed visible after a hard reload; the Product Owner accepted the result.  
**PO acceptance:** **Accepted 12 December 2026.**

### D-032 — Speed control actually pinned: implemented

**Approval:** Product Owner report, 12 December 2026 ("Nothing's changed in both cases").  
**Scope:** `web/src/styles.css` only; one selector.  
**Change:** `.pl .tr #spd { … }` → `.pl .tr #spd + .dd { position: absolute; right: 0; top: 50%; transform: translateY(-50%); }`, targeting the enhanced button that `dropdown.ts::enhanceSelect()` inserts after the hidden select. Scoped to the player row, so no other dropdown is affected.  
**Verification:** 52 frontend tests pass; build passes; the built CSS contains `.pl .tr #spd+.dd{position:absolute;right:0;top:50%;transform:translateY(-50%)}` and the server serves that bundle.  
**PO feedback (12 December 2026):** confirmed visible after a hard reload; the Product Owner accepted the result.  
**PO acceptance:** **Accepted 12 December 2026.**

### D-033 — Open dropdown follows the selected row: implemented

**Approval:** Product Owner in-app comment, 12 December 2026, on the model listbox (`#dm`): with a long list, arrow keys changed the pill text but the list's highlight and scroll position stayed behind.  
**Scope:** `web/src/dropdown.ts` only.  
**Change:** added `syncOpenMenu()` (re-applies `.on`, `aria-selected` and the `✓` to the selected row and scrolls it into view inside the menu) and `scrollRowIntoView()` (sets `menu.scrollTop` only, never the page). `pick()` calls the sync when that button's menu is open; opening a menu scrolls the current selection into view. Hover, wheel, Enter/Escape/outside-click and the closed-menu arrow behaviour are unchanged.  
**Verification:** 52 frontend tests pass; `npm run build` passes with clean `tsc --noEmit`; the new helpers and call sites were read back. Real menu geometry and keyboard/mouse behaviour were not exercised in a browser; no automated test covers `dropdown.ts`.  
**Known limitation:** the selected row is centred in the menu rather than minimally scrolled, so each arrow step shifts the list by one row once scrolling starts; if the Product Owner prefers minimal scrolling, that is a small follow-up.  
**PO acceptance:** Pending.

### D-034 — About text rewritten for Corrector + Dictation: implemented

**Approval:** Product Owner instruction, 12 December 2026, with the English approved in principle and the French supplied verbatim: the About must show that Verba helps English and French learners improve their writing (Corrector) and practise listening and writing (Dictation). Supersedes the wording clause of D-012; the Author line stays.  
**Scope:** `web/index.html` (`#pg-about`, three paragraphs); `web/src/i18n.ts` (three About keys and French values).  
**English shown in the About tab (Product Owner's final text, 12 December 2026):** (1) "Verba helps English and French learners improve their writing and listening." (2) "The Corrector helps learners improve their writing. Just type or paste your text and choose how much help you want: fix my grammar, make it read better, or make it sound native. Verba highlights each correction with a short, simple explanation, so you can accept only the changes that feel right and understand why they were suggested." (3) "Dictation helps learners practice listening and writing. Listen to a passage in English or French, type what you hear, and submit it to get a score with corrections."  
**French:** the Product Owner's three sentences, reproduced verbatim, including `saisis` in paragraph 3.  
**Verification:** a backreference check confirms all three `data-i18n` attributes match their element text character-for-character; no old About sentence or French fragment remains in `web/` or `dist`; 52 frontend tests pass; `npm run build` passes with clean `tsc --noEmit`. Browser rendering and the live EN/FR switch were not exercised.  
**Typo correction (Product Owner approved, same day):** French paragraph 3 now reads "… saisit ce qu'il entend …" (was `saisis`); the rebuilt bundle `index-Dc4iCBVT.js` contains `saisit` and no `saisis`.  
**PO acceptance:** Pending.

### D-035 — French guillemets accepted as quote delimiters: implemented, live-verified

**Approval:** Product Owner request, 16 December 2026, to fix the observed "model changed the number of quotation marks" rejection on the 577-word French passage.  
**Scope:** `crates/verba-server/src/ai/rewrite.rs` only (logic and unit tests). No prompt change; `PROMPT_VERSION` stays 11.  
**Cause:** the quote guard counted only straight and curly double quotes. A model rewrite that converted the passage's straight quotes to French guillemets `«…»` produced a different count and failed the whole paragraph.  
**Change:** `«` and `»` are now treated as double-quote delimiters alongside `"`, `“`, `”` via shared helpers `is_quote_char` / `is_guillemet`. `normalize_quote_style` maps them back to the author's exact quote characters (including between straight, curly and guillemet styles); adjacent French spacing (regular space, U+00A0, U+202F) introduced with a converted guillemet is dropped. Count mismatches — added or removed quotes — still reject. Single quotes and apostrophes are still ignored.  
**Tests:** 4 new unit tests cover straight/curly/guillemet round-trips, guillemet spacing, author guillemets from straight quotes, and rejection of added/removed/unbalanced guillemets. `cargo test -p verba-server` passes: 41 schema + 4 acceptance + 95 server = **140 tests**. Release build passed.  
**Live verification:** server rebuilt and restarted (health OK); one Correct-mode (Correct, French) check on the Product Owner's 577-word passage now completes with **77 suggestions** and no paragraph error (`openai/gpt-oss-20b` via Groq). Original text unchanged.  
**PO acceptance:** Pending.

### D-036 — YouTube player readiness guard: implemented

**Approval:** Product Owner selection of YouTube reliability work, 17 December 2026.  
**Scope:** `web/src/media.ts` only.  
**Change:** readiness flag set on `onReady`; ready-player helper used by ticker/play/pause/seek/speed/time/duration/isPlaying; generation counter ignores stale API callbacks; destroy resets readiness and generation.  
**Verification:** 52 frontend tests + build; live new-tab YouTube load, play/pause and zero console errors.  
**PO acceptance:** Pending.

### D-037 — Accessibility labels and Settings tabs: implemented

**Approval:** Product Owner selection of accessibility work, 17 December 2026.  
**Scope:** `web/index.html`; `web/src/dropdown.ts`; `web/src/settings.ts`; `web/src/i18n.ts`.  
**Change:** accessible names for Dictation/Settings inputs and highlights color/underline/checkbox controls; select labels/titles copied to enhanced buttons; Settings nav uses tablist/tab/tabpanel semantics with `aria-selected`, roving tabindex, arrow/Home/End keys.  
**Verification:** 52 frontend tests + build; live accessibility names, ARIA attributes and keyboard tab switching verified.  
**PO acceptance:** Pending.

### D-038 — Static cache headers: implemented

**Approval:** Product Owner selection of fresh-reload work, 17 December 2026.  
**Scope:** `crates/verba-server/src/routes/mod.rs` only.  
**Change:** middleware adds `Cache-Control: no-cache` to successful HTML/SPA responses and `public, max-age=31536000, immutable` to `/assets/*`; skips API.  
**Verification:** 140 Rust tests, release build, server restart; live headers verified for root, CSS/JS assets, SPA fallback and `/api/health`.  
**PO acceptance:** Pending.

### D-039 — Language selector icons: implemented

**Approval:** Product Owner in-app comment, 17 December 2026.  
**Scope:** `web/index.html`; `web/src/shell.ts`; `web/src/styles.css`.  
**Change:** globe icon on UI-language control and text-lines icon on writing-language control; shell updates label spans instead of replacing the control contents.  
**Verification:** 52 frontend tests + build; live DOM verified both icons and labels.  
**PO acceptance:** Pending.

### D-040 — Fetch transcript in desktop build: implemented

**Approval:** Product Owner report, 18 December 2026: Fetch transcript works in the browser build but does nothing in the compiled desktop app.  
**Scope:** `web/src/dictation.ts`; `src-tauri/src/main.rs`; `src-tauri/Cargo.toml`.  
**Change:** desktop shell appends `?desktop=1` and intercepts navigation to youtubetotranscript.com via `on_navigation`, opening the default browser with `ShellExecuteW`; frontend uses `window.location.assign` in desktop mode and keeps `window.open` in browsers. Enabled `Win32_UI_Shell` feature.  
**Verification:** 52 frontend tests + build; rustfmt clean; `/?desktop=1` serves the SPA. Desktop binary not rebuilt locally; Windows CI workflow must rebuild.  
**PO acceptance:** Pending.

### D-041 — On-demand detailed correction explanations: implemented

**Approval:** Product Owner approved the exact task and file scope, 18 December 2026.  
**Scope:** `web/index.html`; `web/src/main.ts`; `web/src/api.ts`; `web/src/types.ts`; `web/src/i18n.ts`; `web/src/styles.css`; `crates/verba-server/src/routes/mod.rs`; `crates/verba-server/src/routes/check.rs`; `crates/verba-server/src/ai/mod.rs`; `crates/verba-server/src/ai/openai.rs`; `crates/verba-server/src/ai/prompt.rs`.  
**Change:** on-demand `POST /api/explain` endpoint and provider method returning `{rule, why}`; expanded anchored popover with `?`/Explain more control, loading/error/retry and per-hunk cache; cache cleared on text/results/accept/dismiss/undo/clear/UI-language changes; stale responses ignored; UI/API types and EN/FR strings added.  
**Verification:** 52 frontend tests + build; 145 Rust tests + release build; live one-request/rule-why/cache/invalidation checks and zero console errors. Independent review not performed.  
**PO acceptance:** Pending.

### D-042 — Colored correction pair and explanation accuracy test: implemented

**Approval:** Product Owner request, 18 December 2026.  
**Scope:** `web/src/styles.css` for the red/green underline styling; live accuracy test across EN/FR UI and writing languages.  
**Change:** popover original rendered bright red underlined; replacement bright green underlined; dark-theme tokens included.  
**Verification:** frontend tests/build pass; computed styles and both languages verified live. Accuracy report: English explanations accurate in both UIs for tested English text; French UI produced two inaccuracies for the French spelling hunk (wrong "accent grave" claim; wrong "auxiliaire être" terminology + leaked ⟦⟧ markers). Prompt follow-up not yet implemented.  
**PO acceptance:** Pending.

### D-043 — Explanation coverage and prompt accuracy hardening: implemented

**Approval:** Product Owner instruction to implement the explanation accuracy plan, 18 December 2026.  
**Scope:** `crates/verba-server/src/routes/check.rs`; `crates/verba-server/src/ai/prompt.rs`; `fixtures/explanation_accuracy_cases.json`; project memory.  
**Change:** explanation batches capped at 20 hunks with one bounded retry for failed/empty/partial batches; sanitized coverage/attempt logs; short and detailed explanation prompts tightened for multi-part exact-difference coverage, accurate terminology, rules vs conventions, no vague replacements, no context markers. Added anonymized fixtures and 6 new tests (batch cap/preservation, failed retry, partial/empty retry, complete no-retry/exhausted partial, prompt requirements, fixture wiring).  
**Verification:** 148 Rust tests + release build + restart. Live French-UI check: 80/80 explanations (previously 0/80); live English-UI check: 80/80 (previously 51/80). Residual accuracy issues observed: French "tréma" for cedilla; list-item deletion in #16 remains a Corrector-quality defect for separate follow-up.  
**PO acceptance:** Pending.

### D-044 — Color comparison in expanded explanation only: implemented

**Approval:** Product Owner instruction, 18 December 2026.  
**Scope:** `web/src/styles.css`; `web/src/main.ts`.  
**Change:** reverted simple popover heading color/underline styling; expanded `#pd` now starts with red-underlined original → green-underlined replacement pair before rule/why sections.  
**Verification:** 52 frontend tests + build; live computed styles verified in simple and expanded states.  
**PO acceptance:** Pending.

### V-001 — Prevent asynchronous Corrector results from acting on changed text

**Task status:** **Accepted by Product Owner on 23 November 2026** after delegated Architect/builder verification.  
**Approval:** Product Owner approved implementation as specified on 22 November 2026  
**Implementation:** `web/src/main.ts` only  
**Review route:** Developer + independent Reviewer (required). A free `opencode/deepseek-v4.1-flash-free#high` reviewer was used for this task after the OpenCode Go five-hour limit; no project configuration default was changed.  
**Build:** `npm run build` passed after the final correction (`tsc --noEmit` clean; Vite 12 modules; output `web/dist/assets/index-BNmYA_0h.js`). Generated `web/dist` artifacts were refreshed by the build.  
**Independent review:** Three targeted rounds. Final result: core pending-result protection passes; no V-001 blocker remains. The completed-check Clear/popover issue below is outside V-001 and remains a separate proposal.  
**Runtime verification by Architect:** Delayed-response browser test passed. Start Check on `Yesteday`, replace editor with `Today is a good day`, wait: zero suggestions, current text unchanged, status `Edited — press Check`. A normal untouched check (`I has a apple.`) completed with `has a → have an`, status Suggestions ready.  
**PO acceptance:** **Accepted, 23 November 2026** by delegated verification.

**Confirmed root cause:** A new Check increments `runToken` only when another Check begins. Editing, clearing, undo/redo or changing correction context does not invalidate the in-flight response. Its `done` event can therefore install `pendingIssues` captured for the old state.

**Proposed implementation:**

1. At Check start, capture an immutable context snapshot: editor text, mode, mode options, writing language, UI language and selected model.
2. Add one internal cancellation helper that:
   - increments the run generation;
   - aborts the active request controller;
   - clears `currentRequest`, pending highlights and pending explanations;
   - closes the popover;
   - refreshes without painting old results;
   - shows `Edited — press Check` when the editor text changed, otherwise `Ready`.
3. Invoke it when editor content changes while `finished === false`, and from Clear/New, Undo and Redo.
4. At the start of every stream-event callback, compare the live context to the captured snapshot. If it differs, cancel/ignore the response. This is defense-in-depth for settings changes that do not currently notify `main.ts`.
5. Leave completed results alone: after a check finishes, typing still keeps existing live highlights as per the current product design.

**Expected behavior:**

- Starting Check on one text, then immediately replacing it, prevents the old response from ever appearing.
- Accepting old suggestions after editing cannot occur because no stale suggestion remains.
- Clearing or undo/redo during Check stops the pending UI state.
- A check on unchanged text behaves exactly as it does today.
- Provider processing may still continue remotely after browser cancellation, but no late result can mutate the current editor UI.

**Requested file scope:** `web/src/main.ts` only.

**Verification plan:**

- Frontend type/build check.
- Controlled browser race: intercept `/api/check`, introduce a delay, start Check, change text/context, and assert no issues appear and the editor remains unchanged.
- Clear/New, Undo/Redo, and stable-text regressions.
- Reviewer inspection of async token, abort, popover state, history interaction and event guards.

**Review route:** Developer + Reviewer.

If this path requires touching `api.ts`, `shell.ts`, `settings.ts` or any other file, the Developer must stop and return a scope-expansion report.

---

### V-006 — Clear/New stale completed-popover safety: accepted

**Task status:** Accepted by Product Owner on 22 November 2026 after direct testing (“quite alright”).  
**Authorization:** Product Owner instruction to proceed with remaining fixes, 22 November 2026.  
**Implementation:** `web/src/main.ts` only. `closePopover()` now deletes the stored issue; Clear/New and empty-check close the popover unconditionally; Accept refuses an issue no longer present in the current results.  
**Build:** `npm run build` passed (`tsc --noEmit` clean; Vite 12 modules).  
**Runtime verification:** Opened a completed Better suggestion, used Edit → Clear text, confirmed popover closed, suggestions cleared and editor empty; forced the hidden Accept afterward and confirmed new text remained unchanged. A separate normal check and Accept still worked (`I has a apple.` → `I have an apple.`).  
**Review route:** Architect review + runtime test; independent Reviewer not used for this small isolated change.  
**PO acceptance:** **Accepted, 22 November 2026.**

### V-008 — Explanation coverage: accepted

**Task status:** Accepted by Product Owner on 22 November 2026 after direct testing (“Everything is fine”).  
**Approval:** Product Owner approved V-008 then V-007 as scoped on 22 November 2026.  
**Implementation:** `crates/verba-server/src/routes.rs` only. Missing hunk IDs trigger at most one follow-up `explain_hunks` call; results are filtered to known IDs, deduplicated, merged first-wins, and followed by the existing fallback when still incomplete. A failed first call does not trigger retry.  
**Review:** Independent source reviews passed; the initial total-failure retry was corrected and rechecked. No source blocker remains.  
**Tests:** `cargo test` passed with 30 server unit tests, including decision-boundary tests; later integration state has 35 server tests after V-007.  
**Live verification:** Rebuilt server; the five-suggestion Better sample returned all five explanations in five consecutive runs (5/5 each). The full passage returned complete explanation coverage for every suggestion in all three modes.  
**Runtime limitation:** No fake-provider route test; exact retry count is source-inspected rather than directly observed.  
**PO acceptance:** **Accepted, 22 November 2026.**

### V-007 — Passage-level Corrector coverage: implemented v9, live acceptance NOT met

**Approval:** Product Owner approved V-008 then V-007 as scoped on 22 November 2026.  
**Implementation:** `crates/verba-server/src/ai/prompt.rs` only; all-mode English learner guidance, Better/Polished false-friend/collocation guidance, contrast-preservation guardrail, quote-character preservation guidance, and `PROMPT_VERSION = 9`.  
**Review:** Multiple targeted independent source reviews passed; live behavior exposed issues that source review could not detect.  
**Tests:** `cargo test` passed with 35 server unit tests after the v9 prompt changes.

**Live v9 full-passage result:** Correct 13 suggestions, Better 20, Polished 16. Improvements: ordinary quoted `I am agree` corrected by Correct/Better; first quoted age error corrected while the explicit correct alternative was preserved in the full run; `Actually`/big confusion/live adventure handled by Polished; quote style stayed straight in the full runs; overall punctuation noise decreased in Correct.

**Live regressions/failures:**

- Better produced malformed hunk `had not the → dn't have the` in the full passage.
- In a focused retest, Better changed straight quotes to curly quotes and modified the first side of the age contrast, despite the guardrail.
- In another focused retest, Polished produced malformed `had not the → idn't have the`, changed quote style, and did not reliably correct ordinary quoted reported speech.
- Polished failed to correct the ordinary quoted `I am agree` in the full run.
- Results vary by mode/context; prompt-only guidance cannot guarantee quote/contrast or malformed-diff correctness.

**Decision:** Stop further prompt iteration. V-007 is **not accepted** and requires an architecture/options decision before more work. The v9 changes remain present but must not be declared satisfactory from prompt tests.

**Review route:** Developer + Reviewer.

**PO acceptance:** Pending; changes requested through further planning.

### V-007 options after failed live acceptance — decision required

1. **Deterministic quote/contrast protection (recommended direction):** before applying a rewrite, preserve quoted example spans in explicit contrast constructions and preserve the author's quote characters; combine with a separate investigation of malformed contracted-word hunks. This likely requires a new bounded task and files outside `prompt.rs`.
2. **Model evaluation:** test the same fixture with a stronger configured Verba provider model. This changes runtime model behavior and requires separate approval.
3. **Roll back v9 prompt changes** while retaining V-008, returning to the pre-V-007 prompt and leaving the quality issue open. Requires approval because v9 has some useful improvements.

No option is authorized. V-007 remains not accepted.

### V-010 — Malformed contraction validation: accepted

**Task status:** Accepted by Product Owner on 22 November 2026 after direct testing (“Everything is fine”).  
**Approval:** Product Owner approved on 22 November 2026.  
**Implementation:** `crates/verba-server/src/ai/rewrite.rs` only. Added newly-introduced malformed negative-contraction validation; uses existing one-retry/paragraph-error path.  
**Review:** Two independent rounds. First review found single-quote/hyphen/double-contraction false positives; corrected and targeted recheck passed. No source blocker remains.  
**Tests:** `cargo test` passed with 25 schema, 4 acceptance and 48 server unit tests (**77 total**), including validation and false-positive coverage.  
**Build:** release build passed; server restarted with validation active.  
**Runtime regression:** Better-mode clean sample completed normally with no paragraph error; one suggestion received one explanation.  
**Accepted limitations:** malformed forms without literal `n't` (e.g. `does'nt`), exotic apostrophes, and remove-and-reintroduce at equal counts are not detected. Rare `'ve` contractions beyond the allowlist may be flagged. No live malformed model output was forced for end-to-end testing.  
**PO acceptance:** **Accepted, 22 November 2026.**

**Root cause evidence:** A temporary probe against the real `diff_to_hunks` function showed:
- `I didn't have…` and `I didn’t have…` produce correct `had not the → didn't/didn’t have the` hunks.
- A raw rewrite containing `I dn't have…` produces exactly `had not the → dn't have the`.
- Debug capture of live rewrites confirmed the model itself can also reverse the quoted age contrast.
Therefore V-010 is a rewrite-validation failure, not a word-boundary/diff defect. No source file was changed by the investigation; the temporary probe was removed.

**Objective:** Prevent a model rewrite containing a malformed newly introduced negative contraction from producing an applicable malformed hunk.

**Proposed implementation in `crates/verba-server/src/ai/rewrite.rs` only:**

1. Add a pure validator that detects a newly introduced malformed English negative contraction in the rewrite.
   - Normalize straight/curly apostrophes for comparison.
   - Recognize standard valid negative contractions (`don't`, `doesn't`, `didn't`, `isn't`, `wasn't`, `weren't`, `haven't`, `hasn't`, `hadn't`, `won't`, `wouldn't`, `can't`, `couldn't`, `shouldn't`, `mustn't`, `needn't`, `aren't`, `ain't`) and allow them.
   - Reject newly introduced fragments such as `dn't`, `idn't`, `n't`, or `did n't` that do not form a valid contraction.
   - Only reject a malformed contraction that was not already present in the original, so a verbatim original is not falsely rejected.
2. Integrate the check into `validate_rewrite` after existing structural checks and before acceptance.
3. Use the existing single retry path: the rejection reason becomes the retry hint; if the second rewrite is still malformed, return the existing paragraph error and never apply a partial/malformed correction.
4. Do not change diff logic, prompts, providers, frontend, or model choice.

**Expected behavior:**
- Properly spelled contractions remain accepted.
- A malformed contraction introduced by the model rejects that rewrite and triggers the existing one retry.
- If retry succeeds, normal hunks appear.
- If retry fails, the paragraph reports “couldn’t check” rather than showing a malformed suggestion.
- Original malformed text preserved verbatim is not mistaken for newly introduced corruption.

**Tests:** `verba-server` unit tests for valid/newly-malformed/original-malformed/curly-apostrophe and spaced contraction cases; full `cargo test`. Reviewer checks false-positive scope and retry/fallback behavior. Live reproduction is opportunistic because the malformed rewrite is model-dependent.

**Review route:** Developer + Reviewer.

### V-011 — Deterministic quote/contrast protection: accepted

**Task status:** Accepted by Product Owner on 22 November 2026 after direct testing (“quite alright”).  
**Approval:** Product Owner approved V-011 and the non-destructive refinement on 22 November 2026.  
**Implementation:** `crates/verba-server/src/ai/rewrite.rs` and `crates/verba-server/src/routes.rs`. Quote-style drift is normalized back to the author's ordered double-quote characters; quote additions/removals reject safely through retry/paragraph error. Hunks overlapping explicit `"wrong" instead of "correct"` spans are filtered, while other corrections remain.  
**Review:** Independent reviews passed after fixing mixed-quote ordering and refining whole-paragraph rejection into non-destructive filtering. No source blocker remains.  
**Tests:** `cargo test` passed with 25 schema, 4 acceptance and 72 server unit tests (**101 total**).  
**Build:** release build passed; server restarted with the refined V-011 active.  
**Live result:** London passage completed normally in all modes: Correct 11 suggestions, Better 18, Polished 16. No paragraph errors, no quote-style suggestions, protected age examples remained unchanged, and ordinary reported quotes remained eligible. Polished still missed the ordinary quoted `"I am agree"`, so V-007 coverage remains open.  
**Accepted limitations:** explicit contrast detection requires adjacent quoted spans separated by English `instead of`; unbalanced/unpaired quotes skip protection; adding/removing quote characters rejects the whole paragraph; V-009 punctuation policy remains separate.  
**PO acceptance:** **Accepted, 22 November 2026.**

### V-011 original approved plan

**Confirmed live problem:** Prompt v9 preserved quote style in full passage runs but still converted straight quotes to curly and altered an explicit wrong/correct age contrast in focused runs. Prompt-only compliance is not reliable enough for text-touching choices.

**Recommended product behavior:** preserve quotation-mark characters exactly and preserve both sides of an explicit quoted example contrast (`“wrong” instead of “correct”`). Ordinary quoted reported speech may still be corrected; only content explicitly presented as an example pair is protected.

**Proposed implementation in `crates/verba-server/src/ai/rewrite.rs` only:**

1. Add rewrite validation for quotation characters:
   - compare straight and curly double-quote counts in original and rewrite;
   - reject any rewrite that converts quote style or adds/removes quote characters.
2. Detect adjacent quoted spans separated by text containing `instead of`; require both quoted contents to remain present and unchanged in the rewrite. This protects explicit wrong/correct examples without freezing all quoted speech.
3. Reuse the existing one-retry/paragraph-error path. Never apply a rewrite that violates these protections.
4. Do not change prompts, diff logic, model selection, frontend or V-009 semicolon/style policy.

**Tests:** Unit tests for straight/curly preservation, quote add/remove, explicit contrast pairs, ordinary quoted reported speech still eligible for correction, and original quote styles. Full cargo test. Reviewer checks the parser false-positive scope.

**Tradeoff:** If the model repeatedly changes a protected quote, the paragraph will fail safely instead of receiving its other corrections. This is deliberate protection of the user's examples.

**Scope:** `rewrite.rs` only; no UI changes.

**Review route:** Developer + Reviewer.

### V-013 — Whole-token hunk alignment: accepted

**Task status:** **Accepted by Product Owner on 23 November 2026** after delegated Architect/builder verification.  
**Authorization:** Product Owner approved the word-alignment fix and model choice on 23 November 2026.  
**Implementation:** `crates/verba-schema/src/diff.rs` only. Replaced character-level Myers diff with token-level diffing over maximal word/non-word runs; added explicit token-to-char/byte mapping, whole-token insertion anchoring, typographic apostrophe word chars, and a final empty/misaligned-range guard.  
**Model/agents:** Developer `opencode-go/deepseek-v4.1-flash#high`; Reviewer `opencode-go/minimax-m3.1-flash#medium`.  
**Review:** Independent review found zero-width insertion regression and apostrophe tokenization gaps; corrected and targeted recheck passed with no blockers.  
**Tests:** 111 passed (35 schema, 4 acceptance, 72 server); release build passed.  
**Live verification:** Scotland passage now shows `deceived → disappointed` as a full word in all modes with no partial/`intended` fragment. Missing-word case shows visible `dog → a dog` and Accept yields `I saw a dog.`. Protected-example paragraph yields only `do → does`, with no suggestion inside quoted examples.  
**Known limitations:** insertions into an empty/whitespace-only original are dropped; token anchoring uses aligned token-index arithmetic (review found no failing construction); vocabulary quality remains separate (V-003/V-012).  
**PO acceptance:** **Accepted, 23 November 2026** by delegated verification.

### V-014 — Model-independent correction policy pack: implemented, awaiting Product Owner verification

**Task status:** Implemented, independently reviewed and live-verified under prompt version 10 — Awaiting Product Owner verification.  
**Scope:** `crates/verba-server/src/ai/prompt.rs` and `crates/verba-server/src/ai/rewrite.rs` only. No external engine or dependency.  
**Implementation:** Dedicated correction contract in every mode; English false-friend guidance; French guidance without contradictory mappings; narrow exact bad-mapping guards for `deceived → intended` and `affaires → affairs` with useful retry reasons. Broad loanword and punctuation guards were removed after review because they rejected valid prose. Prompt version 10.  
**Tests:** 125 tests passed (35 schema, 4 acceptance, 86 server). Release build passed.  
**Live verification:** Restaurant passage changed `affaires → belongings` in all modes; Scotland produced `deceived → disappointed` and `sympathetic → friendly`, no “intended”; London completed without paragraph errors. A punctuation-only whitespace suggestion remains under V-009.  
**Known limitations:** guards cover two exact bad mappings; loanword preservation and comma/semicolon policy are prompt-only; French false-friend coverage is thinner; paragraph-global target counting has a narrow false-positive case (M4).  
**PO acceptance:** Pending.

### V-015 — Check-button loading animation: implemented, awaiting Product Owner verification

**Scope:** `web/index.html`, `web/src/styles.css`, `web/src/shell.ts`, `web/src/main.ts` only.  
**Implementation:** Added `ic-spin`; Check button now swaps between `chk-idle` and `chk-load` while the new `checking` status state is active. The spinner uses a 0.9s rotation; reduced-motion users see the loader without animation. Edited/busy states do not show the spinner.  
**Build:** `npm run build` passed (`tsc --noEmit` clean; Vite 12 modules).  
**Runtime verification:** Spinner appeared immediately during a delayed check (`#chk.checking`, idle hidden, load visible), returned to the check icon on completion, and cleared on edit-cancellation with status `Edited — press Check`. Screenshot confirmed alignment and visual state.  
**Known limitation:** Reduced-motion behavior verified statically; no dedicated visual regression test.  
**PO acceptance:** Pending.

### V-016 — Unpaired-backtick guard misfire: implemented, live-verified

**Task status:** Implemented and live-verified — Awaiting Product Owner verification.  
**Approval:** Product Owner instruction "Fix it and test the corrector out with the same two paragraphs", 24 November 2026.  
**Approved scope:** `crates/verba-server/src/ai/rewrite.rs`; `web/src/main.ts`.  
**Root cause (confirmed by live reproduction):** the second paragraph contained an unpaired backtick character inside the misspelled word for "s'appelle". `validate_rewrite` compared raw backtick counts, so every correct repair to "s'appelle" removed the backtick and was rejected twice as "the model changed code formatting".  
**Implementation:** removed the raw backtick-count guard; the existing `inline_code` equality guard still rejects added, removed or altered balanced inline code. The UI now shows the server's `paragraph_error` reason in the status bar, including after completion, instead of only the generic sentence.  
**Verification:** 128 Rust tests pass (3 new: unpaired-backtick repair accepted, balanced code removal rejected, balanced code addition rejected); frontend build passes. Live check of the Product Owner's two paragraphs: no paragraph errors, 50 suggestions on paragraph 1 and 37 on paragraph 2. Focused check: the backtick repair to "s'appelle" was accepted with a French explanation; the server log shows no rejection.  
**Known gaps:** the status-bar reason display is type-checked and built but was not exercised in a browser by the Architect; the reason text is English.  
**PO acceptance:** Pending.

### V-017 — Number preservation in the prompt: implemented, live-verified

**Task status:** Implemented and live-verified — Awaiting Product Owner verification.  
**Approval:** Product Owner chose fix 1 ("Let's go for fix 1 for now"), 27 November 2026.  
**Approved scope:** `crates/verba-server/src/ai/prompt.rs`; `crates/verba-server/src/ai/rewrite.rs`.  
**Cause:** the number guard rejects any rewrite whose digit sequence differs, and the model occasionally converts digits to words (100 -> cent), so the paragraph was skipped.  
**Implementation:** prompt rule now requires preserving every number exactly — digits stay digits, words stay words, in every mode; `PROMPT_VERSION` 10 -> 11 invalidates older cached rewrites; the number-guard reason now doubles as the retry hint "keep every number exactly as written (100 stays 100, never cent)". Guard logic and `number_digits` unchanged.  
**Verification:** 128 Rust tests pass; release build passes. Live Correct-mode check of the island passage: no paragraph errors, 8 suggestions, no digit changes (100 preserved).  
**Known gaps:** digit<->word conversion is prevented by instruction, not enforced by code; a model that disobeys twice still yields a paragraph error, now with an instructive reason.  
**PO acceptance:** Pending.

### V-018 — Grounded explanations and quote retry hint: implemented, live-verified

**Task status:** Implemented and live-verified — Awaiting Product Owner verification.  
**Approval:** Product Owner instruction to refine French punctuation justifications and the reported quote-count failure, 27 November 2026.  
**Approved scope:** `crates/verba-server/src/ai/prompt.rs`; `crates/verba-server/src/ai/rewrite.rs`.  
**Implementation:** the explanation system prompt now requires grounding every explanation in the paragraph or the correction (no invented elements) and naming the exact punctuation mark plus the neighbouring word; the per-hunk context marks the changed span with ⟦ ⟧; the quote-count rejection message now instructs the retry to keep every quotation mark exactly as typed. Rewrite guard logic is unchanged; `PROMPT_VERSION` stays 11 because only the explanation prompt changed (it is not part of the rewrite cache key).  
**Verification:** 130 Rust tests pass; release build passes. Live Correct-mode check of the New York passage: no paragraph errors, 51 suggestions; the bare comma hunk now explains "Insérer une virgule après le mot « retourner »" instead of a generic sentence.  
**Known gaps:** the model still quoted the corrected spelling ("retourner" instead of the author's "rétourner") and one ", peut-être," fragment; punctuation-only hunks remain whitespace-anchored and ambiguous to locate. Follow-up implemented as V-019.  
**PO acceptance:** Pending.

### V-019 — Punctuation hunks include their word: implemented, live-verified, reviewed

**Task status:** Implemented, live-verified and independently reviewed — Awaiting Product Owner verification.  
**Approval:** Product Owner approved the proposed follow-up ("Go ahead"), 27 November 2026.  
**Approved scope:** `crates/verba-schema/src/diff.rs`; `crates/verba-server/src/ai/prompt.rs`.  
**Implementation:** punctuation-only raws are expanded to include an adjacent whole word token (preceding word preferred when the same text exists on both sides, following word as fallback) before sorting and merging; the explanation prompt now quotes words exactly as written and names the mark separately. Hunk invariants (token boundaries, no empty ranges, merge/policy/noise guards) are unchanged.  
**Verification:** 136 Rust tests pass (six new diff tests covering comma insertion and deletion, a changed preceding word, multi-byte words and adjacent changes, with exact assertions); release build passes. Live Correct-mode New York check: no paragraph errors, 52 suggestions; the comma hunk reads "soirs " -> "soirs, " with "Une virgule doit être ajoutée après le mot « soirs »".  
**Review:** Independent review passed with no blocker; findings M1/M2 (exact and edge-case tests) and L3/L5 (prompt dedup, doc comments) were addressed. Remaining low items: the suggestion list shows the context word with its trailing space (cosmetic), and a model explanation may still append an illustrative punctuation fragment.  
**PO acceptance:** Pending.

### W-004 — Corrector phases 1–5: incremental results, privacy, punctuation policy and regression

**Task status:** Implemented, reviewed and live-tested — Awaiting Product Owner verification.  
**Phase 1 — incremental highlights:** `web/src/main.ts` only. Each `highlights` SSE snapshot paints immediately; explanations remain buffered until `done`; Accept disabled while `checkActive`; `done` refreshes open popovers; partial results are discarded on edit-cancel, SSE error and transport failure. Build passed. Live two-paragraph check: suggestions appeared at ~0.7s while checking, Accept disabled, open popover showed “Explaining…”, then explanation and enabled Accept at completion.  
**Phase 2 — privacy logging:** `routes.rs`, `ai/openai.rs`, `ai/rewrite.rs`, `README.md`. Removed raw rewrites, dropped-hunk text, paragraph failure reasons and explanation prefixes from logs; only generic metadata remains. 125 Rust tests/build passed. Live check left no test text in server logs. README now lists actual metadata: paragraph indices, attempt numbers, dropped-hunk counts and model finish reasons.  
**Phase 3 — regression pass:** Normal check, progressive display, open-popover explanation update, Accept gating, edit-cancel, spinner and protected examples tested. No automated frontend suite; frontend build and live browser checks used.  
**Phase 4 — punctuation policy:** Product Owner chose option 1: Correct preserves author punctuation style and fixes actual errors only; Better/Polished may adjust for clarity/rhythm. Current prompt v10 already encodes this; no additional code change.  
**Known limitations:** no live test of forced SSE/transport failure; no frontend assertion suite; a punctuation-only whitespace suggestion remains under V-009; V-014/V-015 still await acceptance.  
**PO acceptance:** Pending.

### W-003 — Developer model availability

**Status:** Region blocker resolved; runtime quota limitation observed  
**Region:** Product Owner enabled the required Global privacy setting before the retry. The approved DeepSeek Developer model then ran.  
**Quota:** The OpenCode Go five-hour usage limit later blocked the default Reviewer launch. That review task used free `opencode/deepseek-v4.1-flash-free#high` without changing the configured reviewer default, and the resulting review was recorded.  
**Source impact:** None from the model-availability issue itself.

## Task template for future product work

Copy this structure for a new task; do not treat the template as authorization.

```text
Task ID and short title
Observation / reason
Decision basis: confirmed decision IDs or “proposal awaiting decision”
Task status: Proposed
Approved acceptance criteria: exact measurable behavior
Approved file scope: exact existing/new files, including tests
Exclusions and relevant confirmed decisions
Backup snapshot: required/verified; location and date
Agent route: Developer only / Developer + Reviewer, with reason
Model: approved default / separately approved premium escalation
Implementation: Not started
Actual files changed
Automated checks actually run and results
Independent review: findings and resolution, if required
Known limitations / untested areas / unresolved questions
Product Owner testing guide
Product Owner feedback and acceptance decision
Changelog link/date
```

### Scope-expansion rule

Developer stops before any additional file or changed acceptance criterion. Architect presents an addendum containing the reason, minimum additional scope and current partial-work state. Work resumes only after the Product Owner approves the addendum. A Reviewer finding does not change this rule.

### Completion rule

Implementation, checks and review never constitute final completion. Only an explicit Product Owner acceptance moves a task to **Accepted**. Later regressions create new feedback/task records without deleting accepted history.
