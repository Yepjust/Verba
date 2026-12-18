# Verba Product Owner feedback

Owner: Architect  
Purpose: preserve Product Owner observations separately from agent interpretation, implementation claims and verification evidence.

## Recording convention

Each entry should include the date, application location/context, Product Owner observation, linked task, Architect interpretation (clearly labeled), resulting decision and eventual acceptance/feedback. Do not convert a proposed interpretation into a confirmed product decision.

## UF-001 — Cost-efficient development workflow

**Date:** 22 November 2026  
**Product Owner observation (faithful summary):** OpenCode Go usage from premium models such as Kimi K3.1 Pro is too high for routine development. Use economical Flash models where appropriate, reserve premium models for genuinely difficult work, avoid unnecessary agents, and minimize repeated context.  
**Architect interpretation:** Use three economical role defaults, optional risk-based review and a narrow separately approved premium escalation path. This affects the development workflow, not the language model selected inside Verba itself.  
**Product Owner decision:** General cost-efficient direction approved, subject to later final adjustments.  
**Linked task:** W-000.  
**Acceptance of created files:** Pending.

## UF-002 — Knowledge, scope, recovery and verification safeguards

**Date:** 22 November 2026  
**Product Owner observation (faithful summary):** Clearly distinguish decisions/proposals/implementation/testing/acceptance/open questions; limit approval to the presented task and file scope; investigate backup/recovery without Git mutations; provide concise Product Owner testing guides and record feedback.  
**Architect interpretation:** Add explicit knowledge states, scope-expansion stop points, a pre-implementation backup gate and a standard testing/feedback handoff.  
**Product Owner decision:** Incorporated into the final planned workflow for approval; did not authorize backups or Git mutations at that stage.  
**Linked task:** W-000; future backup gate W-001.  
**Acceptance of created files:** Pending.

## UF-003 — Final setup adjustments

**Date:** 22 November 2026  
**Product Owner observation (faithful summary):** Creation of the ten files is approved only with genuinely read-only Reviewer restrictions, similarly precise Architect/Developer permissions, and fresh verification of all four actual OpenCode Go model identifiers. Do not modify source, initialize/mutate Git, create/restore backups, launch Developer or silently resolve product decisions. Stop before backup setup.  
**Architect interpretation:** Reviewer must default-deny all actions and then allow only local read/glob/grep. Architect must have no shell or application-edit capability. Developer requires restricted paths, controlled shell and no child agents. Model IDs must be queried again immediately before writing.  
**Product Owner decision:** W-000 file creation approved with those limits. Backup creation is not approved.  
**Linked task:** W-000.  
**Implementation result:** Ten files created; exact verification and limitations are recorded in W-000.  
**PO acceptance:** Pending.

## UF-004 — Defer backup and investigate Corrector improvements

**Date:** 22 November 2026  
**Product Owner observation:** “Backup is not necessary for now. Let's proceed to run Verba and check if there are improvements to make to the corrector mode.”  
**Interpretation, not an app defect:** The backup gate is deferred; the requested work is to run the current application and evaluate Corrector behavior, without implementation authorization.  
**Action taken:** Started the existing release server, tested a fresh Corrector session across Correct/Better/Polished in English and French writing mode, and recorded reproducible findings. No application files, backups or Git state were changed.  
**Product Owner decision:** No explicit acceptance or correction-task approval yet.  
**Linked records:** W-001 deferred; candidates V-001 through V-005 in `TASKS.md`; evidence in `PROJECT.md`.

## UF-005 — Corrector testing feedback

**Date:** 22 November 2026  
**Observation context:** Fresh Verba browser tab, English UI, Qwen provider, mode menu and status-bar Writing Language controls.  
**Product Owner observation:** Requested investigation only; no personal test observations yet.  
**Agent observations recorded separately:** stale accepted text, translation of intentional French word, missed apparent grammar in Correct mode, Escape not closing popover.  
**Interpretation:** These are evidence-backed candidates; root causes still require focused investigation and Reviewer verification.  
**Decision needed:** Which task to approve first and whether incremental highlighting remains a required product behavior.  
**PO acceptance:** Pending.

## UF-006 — V-001 blocked by Developer model region

**Date:** 22 November 2026  
**Observation:** The Developer model was catalog-active but rejected by OpenCode Go due hosting outside Europe/United States. No code change occurred.  
**Impact:** The V-001 plan remains approved for implementation, but the default Developer model cannot run under current organization settings.  
**Options presented:** Enable Global, or approve changing Developer to another economical model. No substitution was made silently.  
**Product Owner decision:** Pending.

## UF-007 — V-001 implementation and independent review

**Date:** 22 November 2026  
**Action:** The Product Owner approved V-001. Developer implementation stayed within `web/src/main.ts`; independent review found two regressions, which were corrected and rechecked. The final review found no V-001 blocker.  
**Verification:** Delayed-request browser test passed; normal check remains functional; build passed.  
**Operational note:** OpenCode Go’s five-hour limit affected the Reviewer; a free model was used for that task only, without changing configured defaults.  
**Open finding:** V-006 completed-popover Clear/New path is static-review only, unapproved.  
**Product Owner acceptance:** Pending. The Architect must provide the testing guide and record the Product Owner decision.

## UF-008 — London learner passage for Corrector evaluation

**Date:** 22 November 2026  
**Product Owner instruction:** Test the Corrector with the following passage, identify what to fix/improve, and add it to the list.  
**Test passage (verbatim):**

> I am living in London since two years and I want to share my experience. At the beginning, it was very difficult because I had not the habit to speak english every day. I was very embarrassed when people asked me something, because I was not sure to understand. For example, one day a colleague said me "Are you ok?" and I answered "I am fine, thanks, and you?" but he wanted to know if I was available for a meeting! It was a big confusion.
>
> Now it is better. I assist to many meetings and I can express myself more easily. But I still make some mistakes. Last week I said "I am agree with you" and everybody laughed a little. I also said "I have 25 years" instead of "I am 25 years old". My boss is very nice, he explains me the expressions. Actually, I progress slowly but surely. I think the most important is to not be afraid to speak, even if we do faults. English is not easy but it is a beautiful language, and I am happy to live this adventure.

**Test setup:** English UI, English writing mode, Correct then Better then Polished, Qwen/Qwen3.8-27b, unchanged passage for each run.  
**Observed counts:** Correct 17 suggestions; Better 23; Polished 27.  
**Product Owner decision:** Findings requested to be added to the fix list. No fix authorized yet.  
**Linked candidates:** V-003 (expanded), V-007, V-008, V-009.  
**V-008 reproduction:** Three identical Better checks on the short five-suggestion sample returned 5, 1 and 5 explanations respectively.  
**Acceptance of correction work:** Pending for V-007; **V-008 accepted on 22 November 2026** after direct testing. V-007 prompt v9 improved several targets but failed live acceptance.  
**Later updates:** V-010 was separately implemented and also accepted on 22 November 2026.

## UF-009 — V-010 origin investigation

**Date:** 22 November 2026  
**Task:** Investigate malformed `dn't`/`idn't` hunks.  
**Finding:** Correctly spelled contraction rewrites produce correct hunks; malformed hunks reproduce from malformed raw rewrites. A temporary direct diff probe confirmed the model-output origin. Debug mode was used only with the test passage/short isolated samples, then disabled; the temporary probe was removed.  
**Product Owner decision:** Investigation plan approved; implementation subsequently completed and accepted on 22 November 2026.  
**Source changes:** None from the investigation itself.

## UF-010 — V-010 implementation awaiting verification

**Date:** 22 November 2026  
**Work:** Malformed-contraction validation implemented in `crates/verba-server/src/ai/rewrite.rs`; false-positive review findings corrected; 77 tests pass; release server rebuilt and running.  
**Testing needed:** malformed output should be retried or produce “couldn't check,” never a malformed suggestion; valid contractions and ordinary text must remain accepted.  
**Product Owner acceptance:** **Accepted 22 November 2026 after direct testing.**

## UF-011 — V-008 and V-010 accepted; proceed with remaining fixes

**Date:** 22 November 2026  
**Product Owner observation:** “I just tested V-010 and V-008. Everything is fine. You can proceed with the remaining fixes.”  
**Decision:** V-008 and V-010 are Accepted. Do not infer acceptance for V-001, V-007 or any other open item.  
**Next:** Architect must prioritize remaining proposed work, present bounded scope and acceptance criteria, and not treat “remaining fixes” as blanket approval for an unspecified change.  
**Product Owner acceptance record:** V-008 and V-010 accepted; V-001/V-007 pending.

## UF-012 — V-006 stale-popover fix and current V-002/V-003 state

**Date:** 22 November 2026  
**Work:** Implemented the Clear/New stale-popover safety fix in `web/src/main.ts`; runtime verified that clearing closes/invalidate the popover and forced stale Accept leaves new text untouched; normal Accept still works.  
**v9 incidental retest:** Correct preserved `amie` and fixed `I have 20 years` / `I am very like`, but missed `two kilo → two kilos` in the same sample.  
**Product Owner acceptance:** V-006 pending. V-002 likely fixed but needs PO verification; V-003 remains partly open.

## UF-013 — V-011 live safety versus usability

**Date:** 22 November 2026  
**Work:** Deterministic quote/contrast validation added in `rewrite.rs`; source-reviewed and rebuilt.  
**Live result:** Correct and Better showed “A paragraph could not be checked” on the London passage because the model changed quote characters/examples on both attempts. Polished completed with 16 suggestions and preserved quote style.  
**Interpretation:** Safety works, but rejecting the whole paragraph for ordinary quote-style drift is too disruptive.  
**Recommended next:** normalize quote-style-only drift back to the author's characters, keep explicit contrast protection; requires PO approval.  
**Acceptance:** Superseded by non-destructive refinement below; final V-011 accepted 22 November 2026.

## UF-014 — V-011 refinement live verification

**Date:** 22 November 2026  
**Result:** Non-destructive quote protection completed the London passage in Correct/Better/Polished without paragraph failures. No quote-style suggestions or explicit age-contrast changes appeared; ordinary reported quotes remained eligible in Correct/Better. Polished still missed `"I am agree"`, so V-007 coverage remains open.  
**Acceptance:** **V-011 accepted 22 November 2026.**

## UF-015 — V-006 and V-011 accepted

**Date:** 22 November 2026  
**Product Owner observation:** “The results are quite alright for both.”  
**Decision:** V-006 and V-011 are Accepted.  
**Still open:** V-001 awaits separate acceptance; V-002 likely fixed but needs verification; V-003/V-007 coverage decisions remain; V-005/V-009 product decisions remain.

## UF-016 — Restaurant passage test with many mistakes

**Date:** 22 November 2026  
**Product Owner request:** Test another text full of mistakes.  
**Test passage (verbatim):**

> Last weekend, I go to an italian restaurant with my parents. It was very crowded and we wait one hour for a table. When the waiter asked me what I want, I said "I am agree with my father". We eat a delicious meal and after we payed the bill. In the metro, I realized I forget my umbrella, so I returned back to the restaurant. Unhopefully, they didn't found it. I was very boring and I decided to go home. I have 30 years but I never lose my umbrella before! Next time, I will take care about my affaires.

**Results:** Correct 14 suggestions, Better 18, Polished 18. All completed normally with no quote corruption or malformed contractions. Final Better/Polished text after accepting all suggestions was coherent; Correct left `never lose` ungrammatical and `returned back` redundant. All modes produced `my affairs` instead of contextually appropriate `my belongings`/`my things`.  
**Linked candidates:** V-003 (extended), V-012.  
**Product Owner acceptance:** **Accepted 23 November 2026** by delegated verification.

## UF-017 — Partial-word highlight diagnosis and V-013 fix

**Date:** 23 November 2026  
**Product Owner observation:** In the Scotland passage, `deceived` was not fully highlighted and suggested “intended.” Asked why some words are not fully highlighted.  
**Diagnosis:** Character-level diff aligned shared interior letters across a clause rewrite; `expand_word` stopped mid-word when boundary characters differed, yielding partial ranges and meaningless fragments.  
**Fix:** V-013 token-level diff, insertion anchoring and boundary guard in `crates/verba-schema/src/diff.rs` only.  
**Verification:** 111 tests passed; release build; live Scotland passage shows full-word `deceived → disappointed` in all modes; `dog → a dog` visible/applies; protected examples filter correctly.  
**Product Owner acceptance:** Pending.

## UF-018 — V-001/V-013 accepted; V-014 live policy verification

**Date:** 23 November 2026  
**Decision:** V-001 and V-013 accepted by delegated Architect/builder verification.  
**V-014 result:** Prompt v10 and narrow guards live-tested. Restaurant `affaires → belongings`; Scotland `deceived → disappointed`/`sympathetic → friendly`; no “intended”; London completed without paragraph errors. One punctuation-only whitespace suggestion remains under V-009.  
**V-014 acceptance:** Pending.

## UF-019 — Check-button loading indicator

**Date:** 23 November 2026  
**Request:** Add animation to Check icon or loading icon while checking.  
**Result:** Spinner added; visible during pending checks, clears on completion and edit-cancellation. Frontend build and live screenshot verified.  
**Product Owner acceptance:** Pending.

## UF-020 — Phases 1, 2 and option 1 for phase 4 approved

**Date:** 24 November 2026  
**Decision:** Phase 1 (incremental highlights), Phase 2 (privacy logging) and Phase 4 option 1 (preserve punctuation style in Correct, allow clarity/rhythm in Better/Polished) approved. Phase 3 was already implemented as reported; Phase 5 follows.  
**Result:** Progressive highlights and Accept gating live-tested; privacy logs verified free of test text; policy recorded. Full report in TASKS/CHANGELOG.  
**Acceptance:** W-004 awaiting Product Owner verification; V-014/V-015 still await separate acceptance.

## UF-021 — "A paragraph was not checked" on the two-paragraph French passage

**Date:** 24 November 2026  
**Product Owner observation:** The second of two French paragraphs was never checked; the app reported that a paragraph could not be checked on every run, while the first paragraph was corrected normally.  
**Architect interpretation (confirmed by live reproduction):** the second paragraph contained an unpaired backtick character inside the misspelled word for "s'appelle". Every correct AI repair replaced it with an apostrophe, and the raw backtick-count guard rejected both attempts as a code-formatting change.  
**Product Owner decision:** "Fix it and test the corrector out with the same two paragraphs."  
**Result:** unpaired backticks no longer block a correction, while balanced inline code remains protected; the failure reason is now shown in the status bar. Live check: no paragraph errors, 50 + 37 suggestions; the focused repair to "s'appelle" was accepted.  
**Linked task:** V-016.  
**Acceptance:** Pending.

## UF-022 — Number guard failure in Correct mode; fix 1 chosen

**Date:** 27 November 2026  
**Product Owner observation:** Correct mode reported "Couldn't check this paragraph reliably. (the model changed a number)" on a French passage containing "100 hommes". The Product Owner was in Correct mode.  
**Architect interpretation:** the number guard rejects any rewrite whose digit sequence differs; the model occasionally spells digits out (100 → cent), so the paragraph is skipped. A fresh run of the same text passed, consistent with model variance.  
**Product Owner decision:** "Let's go for fix 1 for now" — strengthen the prompt and retry hint so numbers stay exactly as typed, instead of relaxing the guard.  
**Result:** prompt v11 forbids digit↔word conversion in every mode; the failure reason now instructs the retry. Live check: no paragraph errors, 8 suggestions, `100` preserved.  
**Linked task:** V-017.  
**Acceptance:** Pending.

## UF-023 — Quote-count failure and punctuation explanation quality

**Date:** 27 November 2026  
**Product Owner observation:** Correct mode reported "the model changed the number of quotation marks" on the New York travel text. Punctuation-addition justifications were sometimes meaningless and mentioned elements not present in the text.  
**Architect interpretation:** the New York text has four balanced double quotes; the model variably converts or drops one, which V-011 rejects. The explanation prompt allowed ungrounded wording and did not mark the changed span, so bare punctuation hunks produced vague or invented explanations.  
**Product Owner decision:** refine the French punctuation justifications and the failure handling.  
**Result:** explanations must be grounded and name the mark plus neighbouring word; context marks the changed span; the quote rejection instructs the retry. Live check: no paragraph errors, 51 suggestions; comma explanation now names a word.  
**Linked task:** V-018.  
**Acceptance:** Pending.

## UF-024 — Punctuation hunk expansion approved and verified

**Date:** 27 November 2026  
**Product Owner observation (prior):** punctuation-addition justifications were vague or mentioned elements absent from the text.  
**Product Owner decision:** "Go ahead" on the proposed follow-up: expand punctuation-only hunks to include the adjacent word and require quoting words exactly.  
**Result:** suggestions now read "soirs " -> "soirs, " with explanations such as "Une virgule doit être ajoutée après le mot « soirs »"; 136 tests pass; independent review passed.  
**Linked task:** V-019.  
**Acceptance:** Pending.

## UF-025 — Dictation test phase with a YouTube Short

**Date:** 30 November 2026  
**Product Owner request:** test the Dictation tool with `https://youtube.com/shorts/IwpI1V04k3E`.  
**Test evidence:** link valid (oEmbed: "ChatGPT crashing out #skit #comedy #gpt", Jaden Williams). The exact player parser returns no id for the Shorts URL but accepts watch/youtu.be/embed/bare-id. Deterministic scoring verified across 13 cases (exact 100; French accents+punctuation 42.86 strict / 71.43 lenient; missing/extra/wrong; case 50/100; punctuation 0/50 on a two-word target; max_score 20 → 10; empty typed → 0; apostrophe and NBSP normalisation). `POST /api/dictation/explain` returned `done, total: N` with zero explanation events in three runs; the explanation prompt and parser expect different JSON shapes and stream errors are swallowed.  
**Architect interpretation:** two defects (D-001 Shorts parsing, D-002 explanation contract); playback and UI interactions could not be exercised because browser tools are denied to this agent.  
**Product Owner decision:** pending (fixes proposed as D-001/D-002 in TASKS).  
**Linked tasks:** D-001, D-002.  
**Acceptance:** Pending.

## UF-026 — Dictation: Shorts link fixed; no explanations by design

**Date:** 30 November 2026  
**Product Owner decision:** Fix 1 approved. For fix 2, Dictation is not supposed to have explanations — only a contrast between the target transcript and the typed text, with missed words highlighted in red.  
**Result:** `/shorts/` links now parse; the explanation call, detail line and dead frontend types were removed; results render "Your dictation" (typed, marked) and "Target text" (missed words red). Frontend build passed.  
**Linked tasks:** D-001, D-002.  
**Acceptance:** Pending.

## UF-027 — Dictation UI comments: visibility, video stage, icons

**Date:** 1 December 2026  
**Product Owner observation:** the dictation textarea's lower part was hidden; the video player positioning needed rethinking; "Upload" and "Not confirmed" should be icons.  
**Architect interpretation:** the floating player (~142px plus 16px offset) overlaid the textarea because only 110px was reserved; the video was a full-width 220px strip.  
**Result:** 168px reserved; video centered and capped at `min(38vh, 340px)`; upload and confirmation states now use icons with accessible labels.  
**Linked task:** D-003.  
**Acceptance:** Pending.

## UF-028 — Dictation transport row centering

**Date:** 5 December 2026  
**Product Owner observation:** center the elements of the player transport row, leaving the "1×" and its drop-down arrow where they are.  
**Result:** the five transport buttons are centered; the speed selector stays at the right edge, vertically centered. Frontend build passed; served CSS verified.  
**Linked task:** D-004.  
**Acceptance:** Pending.

## UF-029 — Player scrubbing and Loop on-state

**Date:** 5 December 2026  
**Product Owner observation:** make the progress bar draggable so playback can start at any moment, with a timestamp shown while dragging; when Loop is on, use a black background with a grey-white icon.  
**Result:** pointer drag/click on the track seeks continuously with a floating `mm:ss` tooltip; the Loop button turns black with a light icon when active. Frontend build passed; served files verified.  
**Linked task:** D-005.  
**Acceptance:** Pending.

## UF-030 — Play/pause needs two clicks

**Date:** 5 December 2026  
**Product Owner observation:** the play/pause button sometimes needs to be clicked twice to function.  
**Architect interpretation:** toggling used a cached flag updated asynchronously; at the segment end the 300ms ticker could pause the resumed playback before the restart seek landed; YouTube buffering counted as not playing.  
**Result:** toggle now reads the actual player state, the end-restart is guarded for 1.5s, and failed element playback resets the flag. Frontend build passed.  
**Linked task:** D-006.  
**Acceptance:** Pending.

## UF-031 — Auto-pause dictation approved (Option A, defaults)

**Date:** 5 December 2026  
**Product Owner decision:** "Let's go with option A and the defaults."  
**Design implemented:** per-exercise Auto-pause toggle; Listen for 10 s / Type for 15 s by default; plays a chunk, pauses with a countdown for typing, auto-resumes; stops at the segment End, wraps only with Loop; manual Play/Pause suspends/restarts; seeking re-anchors the chunk.  
**Result:** frontend build passed; served files verified. Runtime timing and YouTube behaviour pending the Product Owner.  
**Linked task:** D-007.  
**Acceptance:** Pending.

## UF-032 — Dictation defaults 7/30 and a settings page

**Date:** 5 December 2026  
**Product Owner instruction:** default listening 7 s, default typing 30 s; add a Dictation settings page for those defaults; add a settings button next to the exercise bar.  
**Result:** persisted defaults (localStorage, clamped) seed new and initial exercises; Settings → Dictation offers the two defaults and a reset; the gear beside the exercise bar opens the page directly. Frontend build passed.  
**Linked task:** D-008.  
**Acceptance:** Pending.

## UF-033 — Media time-bar indicators

**Date:** 5 December 2026  
**Product Owner observation:** use clear indicators on the media time bar to tell the start, end and play positions apart; suggested a blue square bracket for start and a red one for end.  
**Result:** start is a blue `[`, end a red `]`, and the playhead is a distinct gold line; scrubbing still works because the markers ignore pointer events. Frontend build passed.  
**Linked task:** D-009.  
**Acceptance:** Pending.

## UF-034 — Auto icon, Enter on Start/End, Settings placement

**Date:** 5 December 2026  
**Product Owner observations:** the autoplay icon's play glyph is smaller than the pause glyph; entering a Start/End time should update the time-bar indicator on Enter without pressing Play; move the Settings button beside the collapse button.  
**Result:** equal-height play/pause glyphs; Enter applies the range immediately (`setRange` emits) so the brackets move; the Settings gear sits next to the Issues-panel toggle. Frontend build passed.  
**Linked task:** D-010.  
**Acceptance:** Pending.

## UF-035 — Dictation fullscreen hover, Maximum score removal, label colours

**Date:** 5 December 2026  
**Product Owner observations:** in Dictation full screen, hovering the top should show the exit/full-screen icon and clicking it should return to normal; remove the Maximum score field; colour the Start and End labels like their time-bar markers.  
**Result:** full-screen top hover reveals the Dictation bars and exit icon; the Maximum score field is gone (scores remain out of 100); Start is blue and End is red, matching the `[`/`]` markers. Frontend build passed.  
**Linked task:** D-011.  
**Acceptance:** Pending.

## UF-036 — Clear target text on a new exercise

**Date:** 5 December 2026  
**Product Owner instruction:** delete the target text when a new exercise is created.  
**Result:** the target modal now loads the active exercise's target; a new exercise opens empty, and switching back shows the confirmed target. Frontend build passed.  
**Linked task:** D-012.  
**Acceptance:** Pending.

## UF-037 — YouTube transcripts via a service (Option A)

**Date:** 5 December 2026  
**Product Owner decision:** "Let's go for A", with candidate services and test video `https://youtu.be/r-nbPvr8t7U`.  
**Architect interpretation:** TranscriptAPI.com is the viable API (language priority, timed segments, 100 free credits); TranscriptMagic lacks language choice, TranscriptX has no API, and scraping the free web tools is blocked (Cloudflare 403).  
**Result:** server proxy, transcript key setting and Fetch transcript UI implemented; 141 Rust tests and frontend build pass; live fetch awaits the Product Owner's key.  
**Linked task:** D-013.  
**Acceptance:** Pending.

## UF-038 — Manual YouTube transcript retrieval

**Date:** 8 December 2026  
**Product Owner decision:** redirect users to https://youtubetotranscript.com/ to copy transcripts manually; the Fetch transcript button opens the site; the note becomes "YouTube captions (manual retrieval) – copy the transcript and paste it here".  
**Result:** implemented; the in-app TranscriptAPI key and fetch UI were removed and nothing is sent automatically. Frontend build passed; served page and bundle verified. The leftover server endpoint, key storage and schema types were also removed (136 Rust tests pass).  
**Linked task:** D-014 (supersedes D-013).  
**Acceptance:** Pending.

## UF-039 — Exercise panel redesign

**Date:** 8 December 2026  
**Product Owner instruction:** redesign the Exercise panel with a card layout (Content, Media source, Timing & range, Advanced), cool-gray canvas + indigo accent, micro-labels with bold values, stepper durations, row dropdowns, tinted Start/End fields, a Lenient dot, a calm Remove exercise action, and add "Exercise panel" to the View menu.  
**Result:** all applied; frontend build passed; served page/CSS verified. Visual details pending the Product Owner's inspection.  
**Linked task:** D-015.  
**Acceptance:** Pending.

## UF-040 — Exercise panel refinements

**Date:** 9 December 2026  
**Product Owner observations:** style the select popups like the panel, remove the Advanced card, make the duration values manually editable, and widen the panel slightly.  
**Result:** `#dm` uses the card styling; the Advanced card is removed (chip × still closes exercises); Listen/Type are editable number inputs clamped on change; panel width 280 px. Frontend build passed; served page/CSS verified.  
**Linked task:** D-016.  
**Acceptance:** Pending.

## UF-041 — Player row centering, Target text card, duo durations

**Date:** 9 December 2026  
**Product Owner observations:** center the player transport row's elements; retitle the first card "Target text" and empty its inner label; place Listen and Type side by side in one box.  
**Result:** the transport row centers buttons and the 1× selector together; the first card is titled "Target text" with the duplicate label removed; Listen/Type share one divided row with compact steppers. Frontend build passed; served page verified.  
**Linked task:** D-017.  
**Acceptance:** Pending.

## UF-042 — Center the Listen/Type labels

**Date:** 9 December 2026  
**Product Owner observation:** center "LISTEN FOR" and "TYPE FOR" (and their controls) in the duo row.  
**Result:** the cells and steppers are centered; the divider and compact sizing are unchanged. Frontend build passed; served CSS verified.  
**Linked task:** D-018.  
**Acceptance:** Pending.

## UF-043 — Panel background and Loop position

**Date:** 9 December 2026  
**Product Owner observations:** use the same background for the Exercise panel as the main typing screen; place Loop as the first player icon.  
**Result:** the pane is transparent over the Dictation view background; Loop now leads the transport row. Frontend build passed; served page/CSS verified.  
**Linked task:** D-019.  
**Acceptance:** Pending.

## UF-044 — Architecture review batches A–C approved

**Date:** 10 December 2026  
**Product Owner decision:** proceed with A1–A7, B1–B3, and C except C2; explain D3 and D5.  
**Result:** all batches implemented and verified (136 Rust + 52 frontend tests, builds, server restart). D3/D5 explained: OS-keychain hardening, and the open Corrector punctuation/coverage decisions.  
**Linked task:** D-020.  
**Acceptance:** Pending.

## UF-045 — Menu items #2 and #7 only

**Date:** 10 December 2026  
**Product Owner instruction:** implement only items #2 (Check text, Ctrl+Enter) and #7 (Copy corrected text).  
**Result:** both added to File; Check switches to the Corrector and is scoped to it with no dialog open; Copy uses the clipboard with status feedback. Ctrl+Enter no longer inserts a newline. Frontend tests/build pass.  
**Linked task:** D-021.  
**Acceptance:** Pending.

## UF-046 — Tauri scaffold implemented

**Date:** 11 December 2026  
**Product Owner instruction:** implement the Tauri scaffold after confirming the local MSVC toolchain is unavailable.  
**Result:** `src-tauri` shell with sidecar loopback startup, AppData settings, icons, docs and a GitHub Actions MSI/NSIS workflow; local Rust (136) and frontend (52) tests unchanged; Tauri build is CI-unverified until the first workflow run.  
**Linked task:** D-022.  
**Acceptance:** Pending.

## UF-047 — Green Target text button

**Date:** 11 December 2026  
**Product Owner observation:** make the Target text button green.  
**Result:** the button now uses the semantic green accent for its border, background tint and label; layout unchanged. Frontend tests/build pass.  
**Linked task:** D-023.  
**Acceptance:** Pending.

## UF-048 — Remove strictness dot; soften source text

**Date:** 11 December 2026  
**Product Owner observations:** remove the strictness dot; make the source URL text a bit more transparent.  
**Result:** the dot and its logic/CSS are gone; `#srcin` text uses 65% ink; placeholder unchanged. Frontend tests/build pass.  
**Linked task:** D-024.  
**Acceptance:** Pending.

## UF-049 — Decorative title bar removed

**Date:** 12 December 2026  
**Product Owner observation:** in-app comment on `div.title` (text "Verba") at http://127.0.0.1:8477/: "Remove this. It's not necessary." Asked to clarify, the Product Owner chose to remove the whole bar rather than only the wordmark, and not to add compensating top spacing.  
**Result:** the fake window chrome (pen icon, wordmark, non-functional min/max/close glyphs) and its CSS are gone; the menubar is now the first element in the window. 52 frontend tests and the build pass; visual layout pending the Product Owner.  
**Linked task:** D-025.  
**Acceptance:** Pending.

## UF-050 — Windows installers built by GitHub Actions

**Date:** 12 December 2026  
**Product Owner request:** build Verba as a Windows executable through GitHub Actions, after confirming Tauri cannot compile on the GNU-only local machine.  
**Two blockers found and fixed:** the Tauri `beforeBuildCommand` used `../web` while the hook runs from the repository root (fixed to `npm --prefix web run build`); and `stop_server` failed to compile with E0597 (child is now removed from the mutex first). A repeat failure was a re-run of the original commit, not the fixed branch.  
**Result:** run #3 succeeded and produced the `verba-windows` artifact with an MSI and an NSIS EXE. The workflow creates artifacts, not GitHub Releases. Installers are unsigned and untested on a real install.  
**Linked task:** D-022.  
**Acceptance:** Pending.

## UF-051 — Dictation fullscreen: bar spacing and panel outline

**Date:** 12 December 2026  
**Product Owner observations (fullscreen Dictation, top bars revealed):** a strip of space above the Submit/New exercise bar that should connect to the "Exercise" strip; a black outline around the Exercise strip's curves, plus a white outline above it, to be removed or blended into the background.  
**Result:** the Corrector's fullscreen panel reset now also applies to Dictation (no border, radius or shadow), and the Submit bar's top offset went from 52px to 44px so it sits flush under the Exercise strip. 52 frontend tests and the build pass; visual result pending.  
**Linked task:** D-026.  
**Acceptance:** Pending.

## UF-052 — Picture-in-Picture for videos

**Date:** 12 December 2026  
**Product Owner observation:** on `#mediahost`, asked whether the video could be "incrusted like browsers do — open and play in a minimal window the user can drag around"; then limited the scope: "Let's make this for local videos only."  
**Result:** a PiP button now appears in the Dictation transport row only for local video files, where the browser supports the API; it toggles the floating window and mirrors the real state. Audio files, YouTube links and direct URLs show no button. 52 frontend tests and the build pass; live behaviour pending the Product Owner.  
**Linked task:** D-027.  
**Acceptance:** Pending.

## UF-053 — Media area collapsed in Picture-in-Picture

**Date:** 12 December 2026  
**Product Owner observation:** on `#mediahost`, "The height of the black rectangle is totally minimized and the text typed now occupies that space. However, after clicking the PiP button again, the black rectangle reappears at its original size and the media normally plays inside it."  
**Result:** the media host now has a height floor equal to the video's height, so the black area stays in place while the video floats and the textarea no longer moves. No placeholder text or button was added, per the report. 52 frontend tests and the build pass; layout pending the Product Owner.  
**Linked task:** D-028 (follow-up to D-027).  
**Acceptance:** Pending.

## UF-054 — PiP area: text should take the space

**Date:** 12 December 2026  
**Product Owner observation:** after D-028 kept the black rectangle, the Product Owner replied "Nope, the black box is still there", then chose the option "Nothing — text takes the space."  
**Result:** D-028's height floor was removed; the media row now collapses while the local video floats in PiP and the dictation textarea grows into that space, restoring on exit. 52 frontend tests and the build pass; layout pending the Product Owner.  
**Linked task:** D-029 (supersedes D-028).  
**Acceptance:** Pending.

## UF-055 — Speed selector to the far right

**Date:** 12 December 2026  
**Product Owner observation:** on the "1×" speed control in the player transport row: "Move this to the far right of the box."  
**Result:** the speed selector is now absolutely positioned at the row's right content edge and vertically centred; the transport buttons remain centred as a group. 52 frontend tests and the build pass; visual result pending the Product Owner.  
**Linked task:** D-030.  
**Acceptance:** Pending.

## UF-056 — Both changes had no visible effect

**Date:** 12 December 2026  
**Product Owner observation:** "Nothing's changed in both cases. Are you sure you made the changes necessary?" (PiP area collapse and the 1× position).  
**Diagnosis:** the speed rule targeted `#spd`, a `<select>` that `dropdown.ts` hides and replaces with an unlabelled `button.in.dd`, so the visible control was never selected; and the PiP row could not collapse because browsers keep the floating video's layout box, making any `min-height` change a no-op. Stale browser caching of `index.html` (no `Cache-Control` header) was also a likely contributor.  
**Result:** PiP now uses a real `.mediahost.is-pip` state (height 0, overflow hidden), and the speed rule targets `#spd + .dd`. 52 frontend tests and the build pass; the served bundle contains both rules.  
**Linked tasks:** D-031, D-032 (D-030 superseded).  
**Acceptance:** **Accepted 12 December 2026.**

## UF-057 — Acceptance after hard reload

**Date:** 12 December 2026  
**Product Owner decision:** "The hard reload actually worked… so let's go for acceptance."  
**Interpretation recorded:** the earlier "nothing changed" reports were caused by the browser serving a cached `index.html` (the server sends no `Cache-Control`), not by missing code. On that basis the Product Owner accepted the recent UI items: D-025 (title bar), D-026 (fullscreen bars), D-027 (PiP), D-029 (height-floor revert), D-031 (PiP collapse state) and D-032 (speed control). D-028 and D-030 remain recorded as superseded.  
**Not accepted by this decision:** D-001–D-024 and V-series items, which retain their previous status; the `Cache-Control` improvement for HTML is proposed but not approved.


## UF-058 — Model dropdown did not follow keyboard selection

**Date:** 12 December 2026  
**Product Owner observation:** on the model listbox `#dm`: "When the user uses a mouse or direction keys, scroll down each model selected, in the direction they are scrolling… the names would change in the text box, but not in list, nor would the blue highlight shine over the model selected while scrolling."  
**Result:** the shared dropdown now re-applies the highlight, `✓` and `aria-selected` to the selected row and scrolls that row into view inside the open menu; reopening the menu also brings the current selection into view. 52 frontend tests and the build pass; live menu behaviour pending.  
**Linked task:** D-033.  
**Acceptance:** Pending.

## UF-059 — About rewritten for Corrector and Dictation

**Date:** 12 December 2026  
**Product Owner instruction:** the old About predates Dictation. Rewrite it so it highlights that Verba helps English and French learners improve their writing (Corrector) and practise listening and writing (Dictation). The English was approved after an adjustment request: "The English version is great. But rewrite it to adjust to the French version below", followed by the exact French text with the instruction to follow it.  
**Result:** three new English paragraphs and the Product Owner's three French sentences (verbatim, including `saisis` in paragraph 3) replaced the old About copy; the Author line is unchanged. 52 frontend tests and the build pass; live rendering and language switching pending.  
**Follow-up 1:** the Product Owner approved the typo correction ("Oh yes, please correct the typo. My bad."); French paragraph 3 now reads `saisit`, verified in the rebuilt bundle.  
**Follow-up 2:** the Product Owner supplied the final English wording (three paragraphs starting "Verba helps English and French learners improve their writing and listening."); it replaced the earlier draft and was verified in the rebuilt bundle (`index-D01C_rrk.js`). The French was not changed.  
**Linked task:** D-034 (supersedes D-012's wording clause).  
**Acceptance:** Pending.

## UF-060 — French passage rejected over quotation-mark count

**Date:** 16 December 2026  
**Product Owner observation:** the 577-word French Dictation/Corrector passage failed with "the model changed the number of quotation marks". Product Owner asked whether this is our problem and if it can be fixed.  
**Diagnosis:** the guard counted only straight/curly double quotes; converting the passage's quotes to French guillemets changed the counted quote sequence and rejected the whole paragraph.  
**Result:** guillemets are now accepted and normalized back to the author's quote characters, with added/removed quotes still rejected. 140 Rust tests and live verification: the same passage now returns **77 suggestions** with no paragraph error.  
**Linked task:** D-035.  
**Acceptance:** Pending.

## UF-061 — 17 December reliability, accessibility, caching and language icons

**Date:** 17 December 2026  
**Product Owner instruction:** proceed with YouTube reliability, accessibility labels/tabs and cache revalidation; add distinct icons to the UI-language and writing-language selectors.  
**Result:** YouTube startup errors eliminated by readiness guard/generation handling; accessible names and tab semantics added; HTML now revalidates with `no-cache` while hashed assets are immutable; globe and text icons added to status language controls.  
**Verification:** 52 frontend tests + build, 140 Rust tests + release build; live browser playback and accessibility/DOM checks, live cache headers.  
**Linked tasks:** D-036–D-039.  
**Acceptance:** Pending.

## UF-062 — Fetch transcript does nothing in compiled desktop app

**Date:** 18 December 2026  
**Product Owner observation:** after compiling the app, clicking Fetch transcript does nothing; in the browser version it opens the transcription website.  
**Cause:** Tauri WebView2 on a localhost page ignores `window.open(..., "_blank")` and has no Tauri IPC access for this remote page.  
**Result:** desktop mode now navigates to the transcript site and the shell's `on_navigation` guard opens it in the system browser via `ShellExecuteW`; browser builds keep `window.open`. 52 frontend tests + build and rustfmt pass; desktop executable still needs a GitHub Actions rebuild.  
**Linked task:** D-040.  
**Acceptance:** Pending.

## UF-063 — More detailed explanations on demand

**Date:** 18 December 2026  
**Product Owner request:** make the LLM more aware of context/rules and add a question-mark control in the correction popup that requests a bigger explanation of the rule/convention and why the specific change is needed; keep it on demand, not automatic. Approved the bounded task as written.  
**Result:** correction popover has `?` / Explain more; one `POST /api/explain` request per selected correction when clicked; expanded panel shows Rule or convention and Why this applies here in the UI language; cached per hunk for the current check and cleared on text/results changes; Accept/Dismiss unaffected by failure.  
**Verification:** 52 frontend tests + build, 145 Rust tests + release build; live browser check confirmed one request only after click, rule/why response, cache reuse and clearing on edit, zero console errors.  
**Linked task:** D-041.  
**Acceptance:** Pending.

## UF-064 — Underline wrong/corrected versions; test explanation accuracy

**Date:** 18 December 2026  
**Product Owner request:** test explanation accuracy in English and French; underline wrong versions in bright red and corrected versions in bright green.  
**Result:** popover now shows original bright red underlined and replacement bright green underlined. Live tests across both UI/writing languages: English explanations accurate for tested cases; French UI showed wrong "accent grave" explanation and wrong "auxiliaire être" terminology/fragment markers for French m'apelle → m'appelle.  
**Linked task:** D-042.  
**Acceptance:** Pending; prompt tightening proposed.

## UF-065 — Explanation accuracy plan implemented and verified

**Date:** 18 December 2026  
**Product Owner instruction:** implement the proposed plan after testing short explanations on the 80-suggestion French passage.  
**Result:** added bounded 20-hunk explanation batches with single retry, sanitized coverage logging, tightened short/detailed prompt contracts, and anonymized accuracy fixtures/tests. Live checks: French UI now returns 80/80 explanations (was 0/80); English UI 80/80 (was 51/80). Most first-20 explanations improved; French UI still mislabels cedilla as “tréma” on garçons, and suggestion #16 (`rouge-à-lèvres, d'argents → l'argent`) still deletes a list item, tracked as a separate Corrector-quality defect.  
**Linked task:** D-043.  
**Acceptance:** Pending.

## UF-066 — Color comparison belongs in expanded explanation only

**Date:** 18 December 2026  
**Product Owner instruction:** revert the simple popover highlighting color change; apply red/green coloring only in the expanded explanation.  
**Result:** simple popover heading restored to original (muted struck-through original, plain bold replacement); expanded `#pd` begins with red-underlined before → green-underlined after pair. 52 frontend tests + build pass; live computed styles verified.  
**Linked task:** D-044.  
**Acceptance:** Pending.

## Historical Dictation player feedback

**Source:** Prior-session summary and quoted element comments supplied in the conversation checkpoint. This is not a new acceptance decision.

**Observation:** Improve the audio player UI; preserve playback after defining End; remove the Dictation Language field and assistance notice; display only a shortened file name.  
**Confirmed product decisions:** Recorded as D-008 through D-010 in `PROJECT.md`.  
**Implementation state:** Relevant behavior and removals are present in source. Prior automated/browser checks were recorded, but no fresh test was run during W-000.  
**Product Owner acceptance:** No explicit final acceptance of these application results was found in the available record; do not infer it from prior test success.

## Open feedback/questions

Application feedback remains open where no explicit Product Owner acceptance is recorded. Current product/documentation questions are indexed in `PROJECT.md` (`U-001` through `U-010`) and must not be resolved silently by agents.

## Template for the next entry

```text
ID / date / task link
Interface location and reproduction context
Product Owner observation (quote or clearly labeled summary)
Architect interpretation / suspected cause (not a confirmed fact)
Questions requiring Product Owner input
Decision and approved task/addendum
Verification feedback
Accepted / Changes requested / Rejected, with date
```
