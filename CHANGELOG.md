# Verba changelog

This log records significant changes and their evidence separately. "Implemented," "tested," "reviewed" and "accepted" are not interchangeable.

## 18 December 2026 — D-044: Color comparison moved to expanded explanation only

**Implemented:** restored the simple popover heading to original styling (muted strikethrough original, plain bold replacement). Added a red underline/green underline before/after pair at the top of the expanded `Explain more` panel.

**Tested:** 52 frontend tests + build; live browser check confirmed simple heading original colors/decorations and expanded pair using red `rgb(220, 38, 38)` / green `rgb(22, 163, 74)` with 2px underline.

**Product Owner acceptance:** Pending.

## 18 December 2026 — D-043: Explanation coverage batching, retry, stronger prompts and fixtures

**Implemented:** standard explanation requests are capped at 20 hunks per batch; each batch has at most two attempts, retrying only missing/empty/failed hunks. Added sanitized coverage/attempt logging (counts only; no user text). Strengthened short and detailed explanation prompts to require coverage of every meaningful part of multi-part hunks, base claims only on the exact before/after difference, use accurate plain terminology, avoid vague replacements, distinguish rules from conventions, and omit context markers. Added anonymized `fixtures/explanation_accuracy_cases.json` and prompt/provider tests including batch coverage, retry, partial results and fixture prompt wiring.

**Tested:** 148 Rust tests pass (103 server + 4 acceptance + 41 schema); release build and server restart pass. Live on the 80-suggestion French passage: French UI returns **80/80** explanations (was 0/80); English UI returns **80/80** (was 51/80). First 20 observations: most explanations are now accurate/specific; residual issues remain — French explanation calls the cedilla a “tréma” (`garçons`), and the `rouge-à-lèvres, d'argents → l'argent` rewrite still deletes a list item while the explanation says “removing unnecessary items”. The latter is tracked as a separate Corrector-quality defect (not fixed by prompt changes).

**Product Owner acceptance:** Pending.

## 18 December 2026 — D-042: Red/green underlined correction pair; explanation accuracy test

**Implemented:** popover heading now shows the original in bright red underline (`--bad`, `#dc2626`; dark `#f87171`) and the replacement in bright green underline (`--good`, `#16a34a`; dark `#4ade80`).

**Tested:** 52 frontend tests + build; live browser checks confirmed computed colors (`rgb(220, 38, 38)` / `rgb(22, 163, 74)`), 2px underline, and both UI languages.

**Accuracy findings (4 live checks):**
- French text + English UI: short "m'apelle → m'appelle with a double l" and "va → vais subject agreement" accurate; detail for m'apelle accurate.
- French text + French UI: short said m'appelle needs an "accent grave sur le e" (incorrect; the change is a second l); detail said s'appeler uses "l'auxiliaire être" (incorrect wording) and leaked `⟦m'apelle⟧` markers.
- English text + French UI: short and detail for go → goes accurate; am → empty explained accurately as superfluous.
- English text + English UI: short and detail for go → goes accurate; am → empty accurate.
- Switching writing/UI languages restored to the original stored state (English UI, French writing). Follow-up prompt tightening is proposed, not implemented.

**Product Owner acceptance:** Pending.

## 18 December 2026 — D-041: On-demand detailed correction explanations

**Implemented:** the correction popover now has an accessible `?` / Explain more button. Clicking it sends one `POST /api/explain` request for that hunk only, with the paragraph, before/after text, correction mode, writing language and UI language, plus local UTF-16 offsets for context. The expanded popover shows **Rule or convention** and **Why this applies here** from a new detailed-explanation prompt/provider call; responses are parsed as one JSON object. Detailed results are cached per hunk during the current check, in-flight requests are aborted/ignored on text, result, undo/clear, dismiss/accept or UI-language changes, and failures show a retry state without blocking Accept/Dismiss.

**Tested:** 52 frontend tests and frontend build pass; 145 Rust tests pass (5 new prompt/parser tests); release server build and restart passed. Live browser check: no `/api/explain` request before clicking; one 200 response produced rule/why text in a 520px expanded popover; collapse/expand reused cache with no extra request; editing text cleared the detail; zero console errors.

**Not independently reviewed.** Desktop shell unchanged.

**Product Owner acceptance:** Pending.

## 18 December 2026 — D-040: Fetch transcript opens external browser in desktop build

**Implemented:** the desktop shell loads Verba with a `desktop=1` query marker. Clicking Fetch transcript navigates to youtubetotranscript.com in desktop mode; the shell's navigation guard intercepts that host, launches the URL in the system browser through `ShellExecuteW`, and cancels the in-app navigation. Browser builds keep using `window.open(..., "_blank", "noopener,noreferrer")`. Added `Win32_UI_Shell` to the desktop crate's windows-sys features.

**Tested:** 52 frontend tests and frontend build pass; `rustfmt --check` accepts `src-tauri/src/main.rs`; the local server serves `/?desktop=1` with `Cache-Control: no-cache`. Desktop executable not rebuilt locally (GNU-only machine); a new Windows Actions build is required.

**Product Owner acceptance:** Pending.

## 17 December 2026 — D-036: YouTube player readiness guard

**Implemented:** `MediaController` only exposes the YouTube player once `onReady` fires; ticker, play/pause, seek, speed, time and duration calls use the ready player. Stale load callbacks are ignored by generation, and destroying the player resets readiness.

**Tested:** 52 frontend tests and the frontend build pass. Live fresh tab: a YouTube Shorts link loaded, Play advanced playback from 00:00 to 00:04, Pause worked, and the console logged zero errors.

**Reviewed:** Not independently reviewed.

**Product Owner acceptance:** Pending.

## 17 December 2026 — D-037: accessibility labels and Settings tabs

**Implemented:** labeled Dictation Start/End, Source, Strictness, Playback speed, target-text, and Settings inputs; generated labels for Highlights colour, underline and checkbox controls; propagated select labels/titles to enhanced dropdown buttons; Settings navigation is now a proper tablist with `aria-selected`, `aria-controls`, `tabpanel`/`aria-labelledby`, roving focus and arrow/Home/End navigation.

**Tested:** 52 frontend tests and build pass; live accessibility tree reports the new names and tab states, and ArrowRight switches the selected tab and panel.

**Product Owner acceptance:** Pending.

## 17 December 2026 — D-038: HTML revalidation and immutable asset caching

**Implemented:** static responses now carry `Cache-Control: no-cache` for HTML/SPA routes and `public, max-age=31536000, immutable` for `/assets/*`; API responses are untouched.

**Tested:** 140 Rust tests and release build pass; live headers verified for `/`, `/assets/*.css|js`, an SPA route and `/api/health`.

**Product Owner acceptance:** Pending.

## 17 December 2026 — D-039: status language selector icons

**Implemented:** added a globe icon to the interface-language control and a distinct text-lines icon to the writing-language control; shell updates now target the label spans so icons remain.

**Tested:** frontend tests and build pass; live DOM shows both SVG icons and labels.

**Product Owner acceptance:** Pending.

## 16 December 2026 — D-035: French guillemets accepted as quote delimiters

**Implemented:** the rewrite validator now recognizes `«` and `»` alongside straight and curly double quotes. A model rewrite that converts the author's quotes to guillemets is mapped back to the author's exact quote characters instead of being rejected as a quote-count change; French no-break spacing introduced around converted guillemets is dropped. Added or removed quote characters still reject, and single quotes/apostrophes are untouched.

**Tested:** 4 new unit tests; 140 Rust tests pass; release build passes. Live Correct-mode check on the Product Owner's 577-word French passage returns **77 suggestions** with no paragraph error.

**Reviewed:** Not independently reviewed (narrow guard normalization).

**Known gaps:** plain non-breaking-space handling for guillemets authored with spacing elsewhere in the text is unchanged.

**Product Owner acceptance:** Pending.

## 12 December 2026 — D-034: About text rewritten for the Corrector and Dictation

**Implemented:** replaced the three About paragraphs and their French translations. The English is the Product Owner's final text: Verba helps English and French learners improve their writing and listening; the Corrector paragraph explains typing/pasting, the three help levels and the short per-change explanation, so only the changes that feel right are accepted and the reason is understood; the Dictation paragraph explains listening to a passage in English or French, typing what is heard and submitting for a score with corrections. The French values are the Product Owner's sentences, with `saisis` corrected to `saisit` on their approval. The Author line is unchanged.

**Tested:** a backreference check confirms the three `data-i18n` keys match their rendered English text exactly; no old About wording or French fragment remains in `web/` or `dist`; 52 frontend tests and the frontend build pass.

**Reviewed:** Not independently reviewed (copy change).

**Follow-up:** the Product Owner approved correcting `saisis` to `saisit` in French paragraph 3; the rebuilt bundle (`index-Dc4iCBVT.js`) contains `saisit` and no `saisis`.

**Known gaps:** browser rendering and the live EN/FR toggle were not exercised.

**Product Owner acceptance:** Pending.

## 12 December 2026 — D-033: open dropdown follows the selected row

**Implemented:** the shared enhanced dropdown now keeps its open menu in step with the selection. `syncOpenMenu()` re-applies the `.on` highlight, `aria-selected` and the `✓` to the selected row and scrolls it into view inside the menu; `pick()` calls it while the menu is open; opening a menu scrolls the current selection into view. Only the menu scrolls — the page does not move — and hover, wheel, Enter/Escape/outside-click behaviour is unchanged.

**Tested:** 52 frontend tests and the frontend build pass (clean `tsc --noEmit`); the helpers and call sites were read back.

**Reviewed:** Not independently reviewed (shared UI helper).

**Known gaps:** not rendered in a browser and no automated test covers `dropdown.ts`; the row is centred rather than minimally scrolled.

**Product Owner acceptance:** Pending.

## 12 December 2026 — D-031 / D-032: PiP collapse via host state; speed control actually moved

**Implemented:** the PiP row collapse now uses an explicit state — `.mediahost.is-pip { height: 0; min-height: 0; overflow: hidden; }`, toggled from `MediaState.pip` in `syncPipButton()` and cleared on source changes — because browsers keep the video's layout box while it floats, so no `min-height` change could work. The speed rule now targets `#spd + .dd`, the custom button `dropdown.ts` inserts after the hidden select, so the visible "1×" pill really moves to the row's right edge.

**Tested:** 52 frontend tests and the frontend build pass; the built CSS (`index-BgLPEO04.css`) contains both rules and the running server serves that bundle.

**Reviewed:** Not independently reviewed (one CSS rule, one class toggle, two resets).

**Known gaps:** browser rendering not exercised; the empty-source branch does not explicitly clear `is-pip` (the host is empty there).

**Product Owner acceptance:** **Accepted 12 December 2026** — visible after a hard reload.

## 12 December 2026 — D-030: playback speed pinned to the right edge

**Superseded by D-032:** the rule targeted the hidden `#spd` select instead of the visible enhanced button, so it had no visible effect.


**Tested:** 52 frontend tests and the frontend build pass (clean `tsc --noEmit`); the edited declaration was read back.

**Reviewed:** Not independently reviewed (one CSS declaration).

**Known gaps:** not rendered in a browser; `right: 0` aligns to the row's content edge inside the player's 16px padding, and the centred button cluster shifts slightly right because the selector no longer takes part in the flex flow.

**Product Owner acceptance:** Superseded by D-032.

## 12 December 2026 — D-029: PiP height floor reverted; text reclaims the space

**Implemented:** removed the `min-height: min(38vh, 340px)` that D-028 added to `.mediahost:has(> video, > iframe)`. With a local video floating in PiP the media row collapses and the "Your dictation" textarea uses the space; exiting PiP restores the black area and the video.

**Tested:** 52 frontend tests and the frontend build pass (clean `tsc --noEmit`); the reverted declaration was read back.

**Reviewed:** Not independently reviewed (single CSS declaration revert).

**Known gaps:** not rendered in a browser; browsers that keep the PiP element's layout box may leave some gap because `.mediahost video` still declares its own height.

**Product Owner acceptance:** **Accepted 12 December 2026** — the collapse is now completed by D-031.

## 12 December 2026 — D-028: media area keeps its height during Picture-in-Picture

**Superseded by D-029** on the Product Owner's decision that the text should take the space instead.


**Implemented:** `.mediahost:has(> video, > iframe)` now carries `min-height: min(38vh, 340px)`, matching the video's own height. While a local video floats in PiP and the browser stops rendering the element, the black area keeps its size and the dictation textarea no longer jumps up; exiting PiP restores the video into the same area.

**Tested:** 52 frontend tests and the frontend build pass; the edited declaration was read back.

**Reviewed:** Not independently reviewed (single CSS declaration).

**Known gaps:** layout in and out of PiP was not rendered in a browser; the area stays intentionally empty while the video floats.

**Product Owner acceptance:** Superseded by D-029.

## 12 December 2026 — D-027: Picture-in-Picture for local video files

**Implemented:** a PiP control for Dictation, limited to local video files. New icon-only `#pip` button after Auto-pause, shown only when the source is a local file marked as video, the browser element is an `HTMLVideoElement`, and `document.pictureInPictureEnabled` is true. `MediaController` now exposes `canPictureInPicture()`, `isPictureInPicture()` and `togglePictureInPicture()`, reports `pip` in `MediaState`, listens for enter/leave events, and exits PiP safely when the player is destroyed. Local audio, YouTube iframes and direct URLs never show the control. French title: "Image dans l'image".

**Tested:** 52 frontend tests and the frontend build pass (`tsc --noEmit` clean); button markup, event wiring, i18n key and the `#pip[hidden]` rule were read back.

**Reviewed:** Not independently reviewed (small feature; Developer-only route agreed for low-risk UI work).

**Known gaps:** the floating window, cross-source visibility and exit-on-switch were not exercised in a browser; PiP support in the Tauri/WebView2 build is unknown, and the guarded code simply hides the button where unsupported.

**Product Owner acceptance:** **Accepted 12 December 2026.**



## 12 December 2026 — D-026: Dictation fullscreen bars joined; panel outline removed

**Implemented:** the fullscreen reset (`margin`, `border`, `border-radius`, `box-shadow`) that the Corrector panel already received now also applies to `#d.view.on`, removing the rounded border and shadow arc over the Exercise strip; `body.fs #d .bar` moved from `top: 52px` to `top: 44px` so the Submit bar sits flush beneath `.exw`. Background, blur, padding and the bar's bottom divider are unchanged.

**Tested:** 52 frontend tests and the frontend build pass; both edited declarations were read back.

**Reviewed:** Not independently reviewed (two CSS declarations).

**Known gaps:** no rendered/visual check; the 44px offset assumes `.exw`'s current 12px padding plus 32px controls.

**Product Owner acceptance:** **Accepted 12 December 2026.**



## 12 December 2026 — D-025: decorative window title bar removed

**Implemented:** deleted the fake window chrome above the menubar — pen icon, "Verba" wordmark and the three non-functional min/max/close glyphs (`div.title`) — and removed its dead CSS (`.title`, `.title b`, `.wc`, `.wc span`, `.wc span:hover`); `.title` no longer appears in the fullscreen hide-list. `.win` now begins with `.menubar`; no top padding was added.

**Tested:** 52 frontend tests and the frontend build pass; post-build `dist/index.html` has `.menubar` as the first child of `.win` with no `title`/`wc` class, and the built CSS contains no `.title`/`.wc` selectors.

**Reviewed:** Not independently reviewed (markup/CSS removal; no TypeScript references).

**Known gaps:** live layout, clipping and console cleanliness were not exercised in a browser.

**Product Owner acceptance:** **Accepted 12 December 2026.**



## 12 December 2026 — D-022: Windows installers produced by GitHub Actions

**Implemented (already recorded 11 December):** Tauri v2 desktop shell and the Windows workflow. Two bring-up fixes were needed to make CI compile and bundle:
- `src-tauri/tauri.conf.json`: `beforeBuildCommand` is now `npm --prefix web run build` (was `../web`; Tauri runs the hook from the repository root, so the old path escaped the checkout).
- `src-tauri/src/main.rs`: `stop_server` takes the child out of the mutex before handling it, fixing E0597 where the temporary `MutexGuard` outlived the borrowed `state`.

**Tested:** workflow run #3 on `windows-latest` (commit `d9e4534`) succeeded and uploaded `verba-windows` (8.5 MB, expires 12 March 2027) with `msi/Verba_0.1.0_x64_en-US.msi` and `nsis/Verba_0.1.0_x64-setup.exe`. An earlier attempt only appeared to fail again because "re-run jobs" replays the original commit (`66362ea`), not the fixed `main`.

**Reviewed:** Not independently reviewed (build bring-up).

**Known gaps:** installers are unsigned (SmartScreen) and use the placeholder icon; installation, native window, hidden sidecar, AppData store, YouTube/clipboard in WebView2 and exit-kill are unverified. The workflow uploads artifacts only — no GitHub Release is created.

**Product Owner acceptance:** Pending.

## 11 December 2026 — D-024: Strictness dot removed, source text softened

**Implemented:** removed the Lenient strictness dot and its logic/CSS; the source URL input text is slightly transparent (65% ink).

**Tested:** 52 frontend tests and the frontend build pass; the served page/CSS verified.

**Reviewed:** Not independently reviewed (small UI removal).

**Product Owner acceptance:** Pending.

## 11 December 2026 — D-023: Target text button green

**Implemented:** the Exercise panel's Target text button now uses the semantic green accent for its border, tinted background and label.

**Tested:** 52 frontend tests and the frontend build pass; the served CSS verified. Visual contrast is pending the Product Owner.

**Reviewed:** Not independently reviewed (one-rule styling change).

**Product Owner acceptance:** Pending.

## 11 December 2026 — D-022: Tauri desktop scaffold and GitHub Actions build

**Implemented:** a Tauri v2 shell in `src-tauri` (excluded from the Rust workspace) that spawns the server as a hidden sidecar on a loopback port, reads the printed address, opens a WebView2 window, persists settings in AppData and kills the server on exit; a Windows Actions workflow that builds the MSVC server sidecar and MSI/NSIS installers; placeholder icons and desktop docs.

**Tested:** 136 Rust tests, 52 frontend tests and both builds pass; the `src-tauri` lockfile resolves (415 packages); JSON configs and icons verified. The Tauri shell itself is not compiled locally (GNU-only) and is CI-unverified until the workflow runs.

**Reviewed:** Not independently reviewed (scaffold; CI will compile it).

**Known risks:** first CI run may need small fixes; unsigned installers; placeholder icon.

**Product Owner acceptance:** Pending.

## 10 December 2026 — D-021: Check text and Copy corrected text menu items

**Implemented:** File → Check text (Ctrl+Enter, switches to Corrector and runs a check; scoped to the Corrector view with no dialog open) and File → Copy corrected text (clipboard, with Copied/Copy failed/Nothing to copy status). The editor no longer inserts a newline on Ctrl+Enter; the shortcuts dialog lists the new shortcut.

**Tested:** 52 frontend tests and the frontend build pass; wiring was read back. Clipboard and menu interaction are pending the Product Owner.

**Reviewed:** Not independently reviewed (small menu/keyboard wiring).

**Product Owner acceptance:** Pending.

## 10 December 2026 — D-020: architecture review batch A/B/C

**Implemented:** Batch A dead-code removal and quick wins (dictation-explain path, sample source value, unused key/import/dependency feature, keystore comment, CSS dedupe/theme variables). Batch B: Vitest harness with 52 tests, pure modules for marks/step/cycle/exercise/results, route module split, Corrector history module. Batch C: focus traps and ARIA, listening countdown, Ctrl+Enter Submit, Settings OK/Cancel semantics.

**Tested:** 136 Rust tests with a warning-free build; 52 frontend tests; frontend and release builds; server restarted; health/settings/dictation score verified and the dead explain route confirmed gone.

**Reviewed:** Not independently reviewed (large mechanical batch; existing tests and builds cover it).

**Known limitations:** dialog focus/ARIA and the Settings failure path are source-verified only; B1 clamps an invalid out-of-range End in `finishTyping`.

**Product Owner acceptance:** Pending.

## 9 December 2026 — D-019: Pane background and Loop order

**Implemented:** The Exercise pane now shares the Dictation typing area's background (transparent over the view); Loop is now the first icon in the player transport row.

**Tested:** Frontend build passed; served page/CSS verified. Visual verification is pending the Product Owner.

**Reviewed:** Not independently reviewed (UI tweak).

**Product Owner acceptance:** Pending.

## 9 December 2026 — D-018: Duo row centered

**Implemented:** Centered the Listen/Type labels and steppers within their duo-row cells (`.duocell` text alignment and stepper justification), leaving the divider and sizing unchanged.

**Tested:** Frontend build passed; the served CSS contains both rules. Visual verification is pending the Product Owner.

**Reviewed:** Not independently reviewed (cosmetic CSS).

**Product Owner acceptance:** Pending.

## 9 December 2026 — D-017: Player row, card title, duo durations

**Implemented:** Centered the transport row's buttons and speed selector as one group; retitled the first card "Target text" and removed its duplicate field label; placed Listen and Type side by side in one row with compact steppers.

**Tested:** Frontend build passed; the served page shows the retitled card, the two-cell row and the centered speed selector. Visual verification is pending the Product Owner.

**Reviewed:** Not independently reviewed (UI layout).

**Product Owner acceptance:** Pending.

## 9 December 2026 — D-016: Exercise panel refinements

**Implemented:** Styled the Source/Strictness popups like the panel cards; removed the Advanced card and its Remove exercise action (chips still close exercises); made the Listen/Type durations directly editable within the steppers; widened the panel from 250 to 280 px.

**Tested:** Frontend build passed; the served page shows 3 cards, editable step inputs, the 280 px rule and the `#dm` styles. Visual/interaction verification is pending the Product Owner.

**Reviewed:** Not independently reviewed (UI refinement).

**Product Owner acceptance:** Pending.

## 8 December 2026 — D-015: Exercise panel redesign

**Implemented:** Rebuilt the Dictation Exercise panel as four white cards (Content, Media source, Timing & range, Advanced) on a cool-gray canvas, with indigo primary accents, semantic Start/End tints, row dropdowns, listen/type steppers, a Lenient dot, and a calm Remove exercise action. Added View → Exercise panel.

**Tested:** Frontend build passed; the served page contains the four cards, steppers, strictness dot, remove button and menu item, and the served CSS contains the new rules. Visual verification is pending the Product Owner.

**Reviewed:** Not independently reviewed (visual/UI change).

**Product Owner acceptance:** Pending.

## 8 December 2026 — Transcript server cleanup

**Implemented:** Removed the unused `/api/transcript` endpoint, transcript key storage/status and schema types left over from the superseded TranscriptAPI integration. AI, corrections and dictation behaviour are unchanged.

**Tested:** 136 Rust tests pass (the 5 transcript tests are gone); release build succeeds; `/api/settings` no longer exposes `transcript_configured`; `/api/transcript` is no longer handled (unknown POST paths return the static fallback's 405; GET returns the app shell).

**Reviewed:** Not independently reviewed (dead-code removal).

**Product Owner acceptance:** Pending.

## 8 December 2026 — D-014: Manual YouTube transcript retrieval

**Implemented:** The Target modal's Fetch transcript button now opens youtubetotranscript.com in a new tab; the user copies the transcript and pastes it into the target box. Removed the in-app caption language selector, fetch status, programmatic TranscriptAPI call and Settings transcript-key UI; the modal note now says "YouTube captions (manual retrieval) – copy the transcript and paste it here".

**Tested:** Frontend build passed; the served page and bundle were verified. The tab opening and copy-paste flow are pending Product Owner verification.

**Reviewed:** Not independently reviewed (UI simplification).

**Supersedes:** D-013 in-app fetch. The server endpoint/key code remains unused.

**Product Owner acceptance:** Pending.

## 5 December 2026 — D-013: YouTube transcript fetch (TranscriptAPI)

**Implemented:** Server-side `POST /api/transcript` proxy to TranscriptAPI.com with language priority and Start/End segment slicing; transcript key stored locally and settable in Settings → Dictation; Target modal Fetch transcript button with language selector, loading/error states and review-before-confirm. Direct YouTube caption fetching and the free web tools were tested and are blocked.

**Tested:** 141 Rust tests, release build and frontend build pass; the no-key endpoint returns the expected 400. Live fetch awaits the Product Owner's free API key.

**Reviewed:** Not independently reviewed (new external integration).

**Known limitations:** provider hard-coded; live auth/404/429 untested until the key is added.

**Product Owner acceptance:** Pending.

## 5 December 2026 — D-012: Target modal clears for new exercises

**Implemented:** `openTarget()` now loads the active exercise's target into the modal, so a new exercise opens empty and switching exercises shows the correct target.

**Tested:** Frontend build passed; source read-back. Runtime UI verification is pending the Product Owner.

**Reviewed:** Not independently reviewed (single function fix).

**Product Owner acceptance:** Pending.

## 5 December 2026 — D-011: Dictation fullscreen reveal, max-score removal, label colours

**Implemented:** Full-screen top hover now reveals the Dictation bars and exit icon; the Maximum score field is removed (scores stay out of 100); Start/End labels match the blue/red time-bar markers.

**Tested:** Frontend build passed; served HTML/CSS/JS contain the changes. Visual verification is pending the Product Owner.

**Reviewed:** Not independently reviewed (UI wiring/CSS).

**Known cleanup:** the "Maximum score" i18n entry is now unused.

**Product Owner acceptance:** Pending.

## 5 December 2026 — D-010: Player icon, Enter range apply, Settings placement

**Implemented:** Balanced the Auto-pause play/pause glyph heights; Enter in Start/End now applies the range immediately so the time-bar markers move without playback; the Corrector Settings button moved beside the Issues-panel toggle.

**Tested:** Frontend build passed; served HTML/JS contain the icon path, moved button and Enter wiring. Visual/interaction verification is pending the Product Owner.

**Reviewed:** Not independently reviewed (UI wiring).

**Product Owner acceptance:** Pending.

## 5 December 2026 — D-009: Media time-bar indicators

**Implemented:** Start marker is a blue `[`, end marker a red `]`, and a distinct gold playhead line; all non-interactive so scrubbing still works.

**Tested:** Frontend build passed; served HTML/CSS/JS contain the markers, palette and playhead wiring. Visual verification is pending the Product Owner.

**Reviewed:** Not independently reviewed (markup/CSS).

**Product Owner acceptance:** Pending.

## 5 December 2026 — D-008: Dictation defaults and settings page

**Implemented:** Persisted Dictation defaults of 7 s listening / 30 s typing (localStorage, clamped); a new Settings → Dictation page with the two defaults and a reset; a gear beside the exercise bar opens that page. New and initial exercises use the stored defaults.

**Tested:** Frontend build passed; served HTML/JS contain the gear, page, defaults, storage keys and routing. Runtime persistence and visual checks are pending Product Owner verification.

**Reviewed:** Not independently reviewed (settings/UI wiring).

**Known limitation:** changing defaults affects new and initial exercises, not existing per-exercise values.

**Product Owner acceptance:** Pending.

## 5 December 2026 — D-007: Auto-pause dictation cycle

**Implemented:** Per-exercise Auto-pause toggle with Listen/Type durations (defaults 10 s / 15 s); the player plays a chunk, pauses with a countdown for typing, then auto-resumes and repeats. Wraps only with Loop; manual playback and seeking re-anchor or reset the cycle.

**Tested:** Frontend build passed; served HTML/JS/CSS contain the toggle, settings, countdown and state machine. Runtime timing is pending Product Owner verification.

**Reviewed:** Not independently reviewed (new client-side interaction).

**Known limitations:** YouTube seek latency versus the 1.2 s anchor window; background-tab timer throttling.

**Product Owner acceptance:** Pending.

## 5 December 2026 — D-006: Play/pause double-click fix

**Implemented:** The dictation play/pause button now toggles from the real player state (YouTube state or element `paused`, buffering counted as playing); resuming from the segment end suppresses the ticker's end-pause for 1.5s; element play rejections reset the flag.

**Tested:** Frontend build passed; the served bundle contains the state check. The live double-click symptom is pending Product Owner verification.

**Reviewed:** Not independently reviewed (player state logic).

**Product Owner acceptance:** Pending.

## 5 December 2026 — D-005: Dictation player scrubbing and Loop on-state

**Implemented:** Dragging or clicking the progress bar seeks the media and shows a live timestamp tooltip; the Loop button uses a black background with a light icon when active.

**Tested:** Frontend build passed; the served HTML/JS/CSS verify the track id, tooltip, scrub handlers and loop rule. Interactive verification is pending the Product Owner.

**Reviewed:** Not independently reviewed (player interaction/CSS).

**Product Owner acceptance:** Pending.

## 5 December 2026 — D-004: Dictation transport row centered

**Implemented:** Centered the dictation player's transport buttons; the "1×" playback-speed selector stays pinned to the right edge, vertically centered.

**Tested:** Frontend build passed; the served CSS contains the rules. Visual verification is pending the Product Owner.

**Reviewed:** Not independently reviewed (single CSS change).

**Product Owner acceptance:** Pending.

## 1 December 2026 — D-003: Dictation layout and icons

**Implemented:** Reserved 168px for the floating player so the dictation textarea is fully visible; centered and height-capped the video stage (`min(38vh, 340px)`); replaced the Upload text and the target confirmation text with icons, preserving accessible labels.

**Tested:** Frontend build passed; the served HTML, CSS and bundle contain the new markup and rules. Visual placement and icon spacing are pending Product Owner verification.

**Reviewed:** Not independently reviewed (CSS/markup only).

**Product Owner acceptance:** Pending.

## 30 November 2026 — D-001/D-002: Dictation Shorts links and results contrast

**Implemented:** Added `/shorts/` support to the Dictation YouTube parser. Removed the Dictation AI explanation call and detail line; results now show the typed text and the target text, with missed words highlighted in red.

**Tested:** Frontend build passed; the parser was verified against the provided Short and its URL variants; the served bundle contains the new pattern and no explanation call. Playback and the new visual layout were not exercised (browser tools denied to the Architect).

**Reviewed:** Not independently reviewed (small frontend change).

**Known gaps:** the backend `/api/dictation/explain` endpoint is now unused by the frontend; visual verification is pending the Product Owner.

**Product Owner acceptance:** Pending.

## 22 November 2026 — W-000: development workflow established

**Implemented:** Created the ten approved workflow/configuration files:

- `opencode.jsonc`
- `AGENTS.md`
- `.opencode/agents/architect.md`
- `.opencode/agents/developer.md`
- `.opencode/agents/reviewer.md`
- `PROJECT.md`
- `ROADMAP.md`
- `TASKS.md`
- `CHANGELOG.md`
- `USER_FEEDBACK.md`

**Configuration:** Architect uses Qwen3.8 Flash; Developer uses DeepSeek V4.1 Flash; Reviewer uses MiniMax M3.1 Flash. Kimi K3.1 Pro is escalation-only. Exact IDs and permission rules are recorded in `PROJECT.md` and the agent files.

**Tested:** OpenCode Go reported all four exact base models active with the requested variants immediately before creation. Direct read-only inspection confirmed the ten paths, root JSON/frontmatter rule shapes and permission ordering; a missing Developer `action: edit` entry for `scripts/**` was corrected during setup. No live agent/model completion, client-side permission probe or application build/test was run. Detailed evidence remains tracked in W-000.

**Reviewed:** No independent Reviewer was launched, per the Product Owner's setup instruction.

**Application impact:** No application source, existing product specification, runtime configuration or repository settings were intentionally changed. No application implementation was begun.

**Backup/Git:** No backup or restore was performed. No Git command or repository initialization was performed.

**Product Owner acceptance:** Pending verification of W-000. Backup setup is deferred by the Product Owner; no backup was created.

## 22 November 2026 — W-002: Corrector runtime investigation

**Implemented:** None. This entry records a product investigation only.

**Tested:** Started the existing release server on `http://127.0.0.1:8477/` and used a fresh Corrector session. Tested the three modes in English and French writing modes, including sample provider requests, issue panel, popover activation, Accept, Undo, Redo and mode switching.

**Test result:** Reproduced a stale asynchronous Check race capable of corrupting newly edited text. Reproduced translation of an intentional foreign word. Correct mode missed two apparent grammar/calque errors on another sample. A suspected Escape-popover gap was corrected: Escape closed the popover successfully. No application source was changed.

**Reviewed:** No Reviewer was launched because this was an Architect/Product-Owner investigation.

**Product Owner acceptance:** Pending.

## 22 November 2026 — W-003: Developer model availability blocked

**Implemented:** None.

**Tested:** A Developer attempt was launched with the approved `opencode-go/deepseek-v4.1-flash#high` model. OpenCode Go returned a provider-region restriction before implementation. No application source was changed.

**Decision needed:** Enable Global for OpenCode Go, or separately approve changing the Developer default to another economical model.

**Product Owner acceptance:** Pending. The region blocker was resolved by enabling Global; the approved Developer model then ran. A later OpenCode Go five-hour limit blocked the default Reviewer, so the independent V-001 review used a free model for that round without changing project defaults.

## 22 November 2026 — V-001: stale Corrector check protection

**Implemented:** `web/src/main.ts` only. Pending checks now capture text/mode/options/languages/model context; edits, Clear/New, Undo/Redo and context changes invalidate the pending request; stream events are guarded against stale context; startup model resolution has a guarded adoption path. `web/dist` was regenerated by the build.

**Tested:** `npm run build` passed (`index-BNmYA_0h.js`). Architect browser race test with a delayed `/api/check`: starting on `Yesteday`, replacing with `Today is a good day` produced zero stale suggestions and status `Edited — press Check`; text remained unchanged. Normal unchanged check completed with `has a → have an`. A separate completed-check Clear/popover path was identified as V-006 and not modified.

**Reviewed:** Three targeted independent review rounds. Final result confirms no V-001 blocker and preserves the pending stale-result protections. No Product Owner acceptance yet.

**Known limitations:** Startup model resolution has a narrow residual false-cancellation path that fails safe. Completed-check no-issues status vs UI-language refresh wording remains a pre-existing inconsistency. Separate V-006 completed-popover issue remains open.

**Product Owner acceptance:** Pending. No direct V-001 acceptance was recorded.

## 22 November 2026 — V-008: explanation coverage retry

**Implemented:** `crates/verba-server/src/routes.rs` only. A successful partial explanation response triggers at most one follow-up for missing hunk IDs; unknown/duplicate IDs are filtered; complete first responses do not retry; failed first calls do not retry; fallback remains for still-missing explanations.

**Tested:** `cargo test` passed (25 schema, 4 acceptance, 30 server at V-008 stage; later 35 server after prompt tests). Rebuilt release server. Five consecutive Better checks on the five-suggestion sample returned 5/5 explanations each. Full passage produced complete explanation coverage in all modes.

**Reviewed:** Independent source review passed after correcting retry-after-total-failure behavior. No source blocker remains; live exact retry count was not directly instrumented.

**Product Owner acceptance:** Accepted 22 November 2026 after direct testing.

## 22 November 2026 — V-007: prompt coverage attempt v9

**Implemented:** `crates/verba-server/src/ai/prompt.rs` only. Added all-mode English grammar/quoted-dialogue guidance, generalized age handling, contextual false-friend/collocation guidance, explicit quoted-example contrast protection, quote-character preservation, and bumped `PROMPT_VERSION` 7→8→9 after live evidence.

**Tested:** `cargo test` passed with 25 schema, 4 acceptance and 35 server unit tests. Rebuilt release server and ran the London UF-008 passage in all three modes.

**Result:** Some objectives improved: ordinary quoted `I am agree` corrected by Correct/Better, first age quote corrected while the correct alternative remained in the full run, Polished handled `Actually`/`a big confusion`/`live this adventure`, and Correct’s punctuation noise decreased. Acceptance was not met: Better produced malformed `had not the → dn't have the`; focused runs showed quote-style conversion and age-contrast mishandling; Polished missed ordinary quoted reported speech in the full run and produced malformed `idn't have the` in a focused run. Prompt-only iteration stopped.

**Reviewed:** Multiple source reviews passed; live behavior exposed issues not detectable statically. No product acceptance.

**Product Owner acceptance:** Pending; V-007 requires an architecture/options decision.

## 22 November 2026 — V-010: malformed contraction validation

**Implemented:** `crates/verba-server/src/ai/rewrite.rs` only. Rewrites newly introducing malformed English negative contractions (`dn't`, `idn't`, standalone `n't`, spaced `did n't`) are rejected through existing validation. Normalizes apostrophe variants, compares malformed-token counts against the original, and allows standard/rare/double contractions. Follow-up correction handled edge quotation marks, hyphens and additional valid forms.

**Tested:** `cargo test` passed with 25 schema, 4 acceptance and 48 server tests (**77 total**). Release build passed; validation active in the running server. Normal Better regression completed without paragraph error. No forced live malformed rewrite was available for end-to-end testing.

**Reviewed:** Independent review found false-positive cases with single-quoted dialogue and valid compounds; corrected and targeted recheck passed. Remaining limitations: malformed forms without literal `n't`, exotic apostrophes, relocation at equal counts, and rare non-allowlisted `'ve` forms.

**Product Owner acceptance:** Accepted 22 November 2026 after direct testing.

## 22 November 2026 — V-006: stale completed-popover safety

**Implemented:** `web/src/main.ts` only. Closing a popover now invalidates its stored issue; Clear/New and empty-text Check close the popover unconditionally; Accept rejects an issue absent from current results.

**Tested:** `npm run build` passed. Runtime test opened a completed suggestion, cleared via Edit → Clear text, confirmed closed popover/empty editor, forced hidden Accept and saw no text change. Normal Accept still worked with `I has a apple.` → `I have an apple.`

**Reviewed:** Architect source review and browser verification; no independent Reviewer for this small change.

**Product Owner acceptance:** Accepted 22 November 2026 after direct testing.

## 22 November 2026 — V-011: deterministic quote/contrast protection

**Implemented:** `crates/verba-server/src/ai/rewrite.rs` only. Adds ordered quote-character sequence preservation and explicit `"wrong" instead of "correct"` content protection; violations reject through existing retry/paragraph-error behavior.

**Tested:** 93 Rust tests passed (25 schema, 4 acceptance, 64 server). Release build succeeded. Live London passage: Correct and Better both failed entire paragraphs after repeated model quote changes; Polished completed with 16 suggestions and no quote-style corruption.

**Reviewed:** Two independent review rounds; mixed-quote sequence gap corrected. No source blocker. Product behavior not accepted because whole-paragraph failure is too disruptive for ordinary quote drift.

**Proposed next refinement:** normalize quote-style-only drift back to the author's quote characters, while retaining protection for explicit contrast examples. Requires separate approval.

**Product Owner acceptance:** Superseded by the non-destructive refinement below; the final V-011 behavior was accepted on 22 November 2026.

## 22 November 2026 — V-011 refinement: non-destructive quote protection

**Implemented:** `crates/verba-server/src/ai/rewrite.rs` and `routes.rs`. Quote-style drift is normalized to the author's ordered quote characters; quote count changes reject safely. Hunks overlapping explicit `"wrong" instead of "correct"` spans are removed, keeping other corrections.

**Tested:** 101 Rust tests passed (25 schema, 4 acceptance, 72 server). Release build passed. Live London passage completed all modes without paragraph errors; no quote-style suggestions; protected age examples unchanged. Counts: Correct 11, Better 18, Polished 16. Polished still missed ordinary quoted `I am agree`, leaving V-007 coverage open.

**Reviewed:** Independent review passed for normalization, hunk filtering, offsets, cache path and false positives.

**Product Owner acceptance:** Accepted 22 November 2026 after direct testing.

## 23 November 2026 — V-013: whole-token diff alignment

**Implemented:** `crates/verba-schema/src/diff.rs` only. Character-level Myers diff replaced by token-level diffing over maximal word/non-word runs, with explicit token boundary maps, whole-token anchoring for insertion-only suggestions, typographic apostrophes included in words, and guard drops for empty/misaligned ranges.

**Tested:** 111 tests passed (35 schema, 4 acceptance, 72 server); release build passed. Live Scotland passage produced full-word `deceived → disappointed` in all modes with no partial/`intended` fragment; `dog → a dog` was visible and applied to `I saw a dog.`; protected quoted example produced only the unrelated `do → does` suggestion.

**Reviewed:** Independent review found zero-width insertion and apostrophe tokenization defects; corrected and targeted recheck passed with no blockers.

**Remaining limitations:** insertions into empty/whitespace-only original dropped; token-index anchoring arithmetic remains a latent risk; vocabulary quality separate.

**Product Owner acceptance:** Accepted 23 November 2026 by delegated verification.

## 23 November 2026 — V-014: correction policy pack

**Implemented:** `crates/verba-server/src/ai/prompt.rs` and `rewrite.rs`. Prompt version 10; correction contract, English false-friend guidance, French guidance without contradictory mappings, exact bad-mapping guards for `deceived → intended` and `affaires → affairs`. Broad loanword/punctuation guards removed after review to avoid rejecting valid prose.

**Tested:** 125 tests passed; release build passed. Live restaurant passage changed `affaires → belongings` in all modes; Scotland produced `deceived → disappointed`/`sympathetic → friendly`; London completed without paragraph errors. A punctuation-only whitespace suggestion remains under V-009.

**Reviewed:** Multiple independent reviews; false-positive blockers corrected; no source blocker remains after narrowing.

**Product Owner acceptance:** Pending.

## 24 November 2026 — W-004: incremental highlights, privacy logs and punctuation policy

**Implemented:** `web/src/main.ts` progressive painting and Accept gating; server log redaction in `routes.rs`, `ai/openai.rs`, `ai/rewrite.rs`; README privacy metadata corrected. Punctuation policy option 1 recorded; prompt v10 already implemented it.

**Tested:** Frontend build passed. Rust 125 tests/build passed. Live two-paragraph check showed suggestions at ~0.7s while checking, Accept disabled, popover “Explaining…” then explanation/enabled Accept after done; edit-cancel cleared partial results. Server logs contained no test text. Failure paths source-reviewed only.

**Reviewed:** Independent review found failed-stream partial-state and README wording issues; corrected and targeted recheck passed.

**Known limitations:** no frontend assertion suite; forced SSE/transport failure not exercised live; V-009 whitespace punctuation suggestion remains.

**Product Owner acceptance:** Pending.

## 24 November 2026 — V-016: unpaired-backtick guard fix and failure-reason display

**Implemented:** Removed the raw backtick-count guard in `crates/verba-server/src/ai/rewrite.rs`; balanced inline code remains protected by the `inline_code` equality guard. `web/src/main.ts` now shows the server-provided paragraph failure reason in the status bar instead of only the generic sentence.

**Tested:** 128 Rust tests (3 new) and the frontend build pass. Live full check of the two-paragraph French passage: no paragraph errors, 50 + 37 suggestions. Focused check repaired the backtick misspelling to "s'appelle" with an explanation; the server log shows no rejection.

**Reviewed:** Not independently reviewed; the Product Owner requested implementation and testing only for this small, test-covered guard change.

**Known gaps:** the UI reason display was not exercised in a browser; the reason text is English.

**Product Owner acceptance:** Pending.

## 27 November 2026 — V-017: number preservation (prompt v11)

**Implemented:** Prompt v11 now requires preserving every number exactly — digits stay digits and words stay words in every mode; `PROMPT_VERSION` 10 → 11; the number-guard reason now doubles as an explicit retry hint. Guard logic unchanged.

**Tested:** 128 Rust tests and the release build pass. Live Correct-mode check of the island passage: no paragraph errors, 8 suggestions, `100` preserved.

**Reviewed:** Not independently reviewed (prompt and reason text only; guard logic unchanged).

**Known gaps:** digit↔word conversion is prevented by instruction, not enforced by code; repeated model disobedience still fails the paragraph, now with a clearer reason.

**Product Owner acceptance:** Pending.

## 27 November 2026 — V-018: grounded explanations and quote retry hint

**Implemented:** The explanation prompt now forbids invented elements and requires naming the punctuation mark and neighbouring word; explanation context marks the changed span with ⟦ ⟧; the quote-count rejection now doubles as an explicit retry instruction. Guard logic and `PROMPT_VERSION` unchanged.

**Tested:** 130 Rust tests and the release build pass. Live Correct-mode check of the New York passage: no paragraph errors, 51 suggestions; a bare comma explanation now names a real word.

**Reviewed:** Not independently reviewed (prompt and reason text only).

**Known gaps:** a quoted corrected spelling and one punctuation fragment remain; whitespace-only punctuation hunks are still ambiguous to locate (follow-up proposed).

**Product Owner acceptance:** Pending.

## 27 November 2026 — V-019: punctuation hunks include their word

**Implemented:** `diff.rs` expands punctuation-only hunks to include an adjacent whole word token (preceding word preferred, following word fallback) before sorting/merging; the explanation prompt quotes words exactly as written and names the mark separately.

**Tested:** 136 Rust tests (six new diff tests: comma insertion/deletion, changed preceding word, multi-byte words, adjacent changes; exact assertions) and the release build pass. Live Correct-mode New York check: no paragraph errors, 52 suggestions; the comma hunk reads "soirs " -> "soirs, " explained "Une virgule doit être ajoutée après le mot « soirs »".

**Reviewed:** Independent review passed with no blocker; the test-hardening and prompt/doc findings were addressed.

**Known gaps:** the suggestion list shows the context word plus its trailing space (cosmetic); a model explanation may still append an illustrative punctuation fragment.

**Product Owner acceptance:** Pending.

## 23 November 2026 — V-015: Check-button loading animation

**Implemented:** `web/index.html`, `styles.css`, `shell.ts`, `main.ts`. Added a spinner icon and `checking` status state; the Check button swaps between check and loader during pending checks. Reduced-motion disables rotation.

**Tested:** `npm run build` passed. Live delayed-check test showed spinner visible and check icon restored afterward; edit-cancellation cleared it. Screenshot confirmed visual alignment.

**Reviewed:** Developer implementation + Architect runtime verification; no independent Reviewer for this small UI-only change.

**Product Owner acceptance:** Pending.

## 22 November 2026 — W-003: Developer/Reviewer model availability

**Region:** Resolved by Product Owner enabling Global; approved DeepSeek Developer model ran.

**Quota:** OpenCode Go five-hour limit blocked the Reviewer model. The review used free `opencode/deepseek-v4.1-flash-free#high` for that task only; no configured default was changed.

**Product Owner acceptance:** Not applicable; operational record.

## Historical application work

Earlier application changes are summarized in `PROJECT.md` and represented in current source. They are not retroactively marked accepted here without an explicit Product Owner acceptance record. The previous session recorded successful Rust/frontend checks and focused Dictation player browser verification, but those results were not rerun during W-000.
