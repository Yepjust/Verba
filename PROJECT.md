# Verba project knowledge

Last updated: 12 December 2026  
Maintainer: Architect  
Status discipline: see `AGENTS.md`. Source presence, implementation, testing, review and Product Owner acceptance are distinct.

## Product overview

Verba is a French/English writing and listening assistant with two main tabs:

- **Corrector:** AI-only whole-text rewrite followed by a server-side diff, inline highlights, explanations and user-controlled acceptance of individual changes.
- **Dictation:** media playback, a confirmed target transcript, deterministic scoring, attempts and AI explanations of mismatches.

The current product is a local web application intended to remain suitable for a later desktop wrapper. A desktop wrapper is not implemented and remains outside current v1 implementation scope.

## Current architecture

| Area | Implementation and main files |
| --- | --- |
| Frontend | Framework-free TypeScript/Vite, HTML and CSS. Corrector: `web/src/main.ts`, `highlight.ts`; shell: `shell.ts`, `dropdown.ts`; Dictation/media: `dictation.ts`, `media.ts`; Settings/i18n/API: `settings.ts`, `i18n.ts`, `api.ts`. |
| Backend | Rust/Axum binary in `crates/verba-server/`: routes and SSE, OpenAI-compatible provider, prompts, rewrite validation/normalization, cache, settings and local store. |
| Shared domain model | `crates/verba-schema/`: contracts, issue and mode types, UTF-8/UTF-16 conversion, rewrite-to-hunk diffing and deterministic Dictation scoring. |
| Build/runtime | Rust stable Windows GNU target; Node 20+; backend serves `web/dist`, normally at `http://127.0.0.1:8477/`. Launcher: `tools/start_verba.ps1`; Rust environment wrapper: `scripts/env.ps1`. |
| Persistence | Settings are persisted locally. Corrector text, Dictation exercises and attempts are currently in-memory unless code changes prove otherwise. `config.local.json` may contain an API key and must not be read by team agents. |
| Desktop readiness | Injectable frontend API base, OS-selected backend port, static asset serving and a `KeyStore` abstraction. No desktop shell. In-process reuse would require exposing/refactoring server functionality currently organized as a binary. |

### Established build and test commands

```powershell
# Frontend; run from web/
npm run build

# Rust; run from project root
powershell -ExecutionPolicy Bypass -File scripts\env.ps1 cargo test
powershell -ExecutionPolicy Bypass -File scripts\env.ps1 cargo build
```

No build or test command was run during workflow-file creation.

## Implementation register — code present, not acceptance evidence

The following components are present in source as of the 22 November 2026 static assessment:

- Corrector editor, manual checking, five highlight types, issues panel, popovers, Accept/Dismiss and undo/redo state.
- Three cumulative modes (`correct`, `better`, `polished`) with mode options, AI rewrites, server-side diff/hunks and a second explanation call.
- Dictation exercises, target confirmation, strict/lenient deterministic scoring, first/latest scores, inline mistakes and explanations.
- YouTube IFrame playback, local media blob URLs, direct media URLs, selected ranges, seek/restart/loop/speed and keyboard shortcuts.
- Menus, Settings tabs, model/provider settings, French/English strings, shortcuts, full-screen styling and light/dark visual treatment.
- Recent player behavior: unchanged sources use `media.setRange()` for range edits; Play at/past a defined range end seeks to the range start; file/player names are shortened with a full-name tooltip; `#dlang` and `#rn` are absent.

These statements mean only that the structures exist. Browser compatibility, current runtime correctness and Product Owner acceptance are not implied.

## Confirmed product decisions

The source for these entries is the existing build guide, current README and the prior-session decision record supplied in the current conversation. Entries described as prior-session decisions must be preserved; they are not new decisions made by the Architect.

| ID | Confirmed decision | Evidence/status |
| --- | --- | --- |
| D-001 | Corrections are AI-only: whole-text rewrite plus server-side diff; no local rules engine or Python sidecar. | Current guide/README and source; confirmed. |
| D-002 | Modes are `correct`, `better`, `polished`, cumulative; Polished is native-level and should preserve the author's voice/register. | Prior-session decision record and source; confirmed. |
| D-003 | UI language and writing language are independent. UI language controls interface/explanation language; writing language controls corrections. Text is not translated. | Current README/guide and source; confirmed. |
| D-004 | Dictation scoring is deterministic. AI may explain mismatches but never calculates or changes the score. | Product guide and source; confirmed. |
| D-005 | The user controls text changes. A rejected rewrite is never applied and no model-provided offsets are trusted. | Product guide/contract and source; confirmed. |
| D-006 | Polished defaults include matching the text's register and no shortening; approximate 20% length cap and 80-word hunk span. French typography preserves apostrophe style and model-introduced non-breaking spaces are not imposed. | Prior-session decision record and source; confirmed. |
| D-007 | Correction-cache identity includes text, mode/options, writing language, model and prompt version; UI language is excluded. Undo/redo history retains HTML and issues/highlights. | Prior-session decision record and source; confirmed. |
| D-008 | The Dictation **Language** field (`#dlang`) and “Assistance is off during dictation” notice (`#rn`) were deliberately removed and must not be restored merely because old documents include them. | Explicit prior Product Owner requests; confirmed. |
| D-009 | Dictation file/player names should be shortened, with the full name available in a tooltip. | Explicit prior Product Owner request; confirmed. |
| D-010 | Defining an End time must not stop playback through a media reload. Play at/past the range end restarts from the range start. | Prior Product Owner request and current implementation; confirmed behavior requirement, acceptance not separately recorded. |
| D-011 | Tools menu remains removed; Help contains Keyboard shortcuts and About is in Settings. No paragraph Retry or per-mode type toggles should be introduced without a Product Owner decision. | Prior-session decision record; confirmed. |
| D-012 | About must retain the previously approved exact English/French wording, including `fonctionnalitées`, and the current author line **Noble Adounkpe**. The old guide's Ish Marx reference does not govern. **Wording clause superseded by D-034 on 12 December 2026**; the author line requirement still stands. | Prior-session decision record; wording replaced by explicit Product Owner text. |
| D-013 | No translation mode and no new `correct` deletion contract should be introduced without an explicit Product Owner decision. | Prior-session decision record; confirmed. |
| D-014 | Development is cost-sensitive: Flash models and minimal agent routing are preferred; premium Kimi escalation needs separate approval. The Reviewer is local-read-only; application implementation needs an exact task/file scope and a verified backup gate. | Explicit Product Owner approvals in this session; confirmed. |
| D-015 | No task is complete until the Product Owner explicitly accepts the result. The Architect supplies a concise testing guide and records the resulting feedback/decision. | Explicit Product Owner instruction in this session; confirmed. |
| D-016 | Punctuation policy (selected 24 November 2026): Correct mode preserves the author's punctuation style and only fixes actual errors; Better/Polished may adjust punctuation only for clarity or rhythm. Quote style remains protected by V-011. | Explicit Product Owner approval of Phase 4 option 1; confirmed. |

## Technical decisions and implementation facts

- Current prompt version: **11** (V-017 number-preservation rule; the V-014 correction contract and false-friend guidance remain). Punctuation policy is D-016. Explanation prompting is separate and is not part of the rewrite cache key, so it does not bump this version.
- Qwen requests use an 800-token budget; other models use 4096. Groq requests use `seed: 0`; rewrite temperature is zero.
- Rewrite caching is by paragraph/mode/options/writing language/model/prompt version, not UI language.
- Provider exception handling includes Qwen output limits, limited 429 backoff, empty-content diagnostics and tolerant explanation parsing.
- The API key is intended to stay server-side. Current local persistence is ordinary JSON storage, not an OS keychain.
- YouTube transcripts are retrieved manually: the app opens youtubetotranscript.com in a new tab and the user pastes the transcript into the target box (D-014). The temporary TranscriptAPI proxy and key storage were removed on 8 December 2026.
- Server routes live in `routes/{mod,meta,settings,check,dictation}.rs`; Corrector history is `web/src/corrector/history.ts`; Dictation pure logic is in `web/src/dictation/{marks,step,cycle,exercise,results}.ts`. Frontend tests run with Vitest (`npm test`, 52 tests); Rust has 136.
- Desktop: a Tauri v2 shell in `src-tauri` (excluded from the Rust workspace) spawns `verba-server` as a hidden sidecar on a loopback port and loads its URL in WebView2; GitHub Actions (`windows-latest`) builds MSI/NSIS installers. Installers are unsigned and use a placeholder icon.
- The normal runtime provider/model selected inside Verba is unrelated to the OpenCode Go development-team model assignments and was not inspected or changed during setup.

## Verification register

| Item | Current evidence |
| --- | --- |
| Workflow model catalogue | All four configured IDs were queried immediately before file creation on 22 November 2026 and reported active with the configured variants. No completion request was sent. A Developer launch first failed on the OpenCode Go privacy-region setting; after the Product Owner enabled Global, `opencode-go/deepseek-v4.1-flash#high` ran successfully. The OpenCode Go five-hour limit later blocked the default Reviewer launch; V-001 review used `opencode/deepseek-v4.1-flash-free#high` without changing the configured default. See W-003. |
| V-001 implementation | Delayed-response runtime test passed: editing during a check produced zero stale suggestions and left current text unchanged. Normal unchanged check completed with expected suggestion. `npm run build` passed. Independent review found no V-001 blocker. **Accepted 23 November 2026** by delegated verification. |
| V-006 / V-011 | Accepted by Product Owner on 22 November 2026. V-006 protects Clear/New from stale completed popovers; V-011 normalizes quote style and protects explicit quoted-example ranges without whole-paragraph failures. |
| V-013 implementation | Token-level diff replaces character-level Myers alignment, preventing partial-word hunks and nonsensical fragments; insertion-only suggestions are anchored to whole tokens. 111 tests and release build passed. Live Scotland passage shows full-word `deceived → disappointed`; `dog → a dog` is visible/applies; protected example is filtered. **Accepted 23 November 2026.** |
| V-014 implementation | Prompt version 10 correction contract, false-friend guidance, narrow bad-mapping guards, and live passage verification. 125 tests and release build passed. Restaurant `affaires → belongings`, Scotland `deceived → disappointed`/`sympathetic → friendly`, London completed without paragraph errors. Awaiting PO acceptance. |
| V-015 implementation | Check button shows animated spinner during pending checks and returns to check icon afterward; reduced-motion fallback. Frontend build passed; live runtime/screenshot verified. Awaiting PO acceptance. |
| W-004 phases 1–2 | Progressive highlights and Accept gating implemented in `main.ts`; privacy logs redacted in server/README. 125 Rust tests/build passed, frontend build passed. Live progressive check and no-text-log check passed. Awaiting PO verification. |
| W-004 phase 4 | Punctuation policy option 1 selected: Correct preserves author style and fixes actual errors; Better/Polished may adjust clarity/rhythm. Prompt v10 already implements it; no code change. |
| V-016 implementation | Unpaired-backtick guard removed; balanced inline-code protection retained; paragraph failure reason now shown in the status bar. 128 Rust tests + frontend build passed; live two-paragraph check produced 50 + 37 suggestions with no paragraph errors; focused backtick repair accepted. Awaiting PO verification. |
| V-017 implementation | Prompt v11 preserves every number exactly (digits stay digits, words stay words); PROMPT_VERSION 10 → 11; number-guard reason doubles as retry hint. 128 Rust tests + release build passed; live Correct-mode island check produced no paragraph errors and preserved `100`. Awaiting PO verification. |
| V-018 implementation | Explanations grounded in the paragraph/correction; punctuation explanations name the mark and neighbouring word; changed span marked with ⟦ ⟧; quote-count reason doubles as retry hint. 130 Rust tests + release build passed; live New York check produced 51 suggestions with no paragraph errors. Awaiting PO verification. |
| V-019 implementation | Punctuation-only hunks expand to include the adjacent word; explanation prompt quotes words exactly and names the mark separately. 136 Rust tests + release build passed; independent review passed; live New York check produced 52 suggestions, comma hunk "soirs " -> "soirs, ", no paragraph errors. Awaiting PO verification. |
| D-001 | Shorts links accepted by the Dictation player parser; verified against the provided URL, `www`/query variants, watch, youtu.be, embed and bare id. Frontend build passed. Awaiting PO verification. |
| D-002 | Dictation explanations removed (frontend no call, no detail line); results now contrast typed and target text with missed words red. Frontend build passed; served bundle verified. Awaiting PO verification. |
| D-003 | Dictation UI: textarea clears the floating player (168px), video stage centered/capped, upload and target-status icons with accessible labels. Frontend build passed; served files verified. Awaiting PO verification. |
| D-004 | Dictation transport buttons centered; "1×" selector pinned to the right edge. Frontend build passed; served CSS verified. Awaiting PO verification. |
| D-005 | Player progress bar draggable/clickable with a live timestamp tooltip; Loop on-state black with a light icon. Frontend build passed; served files verified. Awaiting PO verification. |
| D-006 | Play/pause toggles from the real player state (buffering counted as playing); segment-end restart guarded for 1.5s; element play rejections reset the flag. Frontend build passed. Awaiting PO verification. |
| D-007 | Auto-pause cycle: per-exercise toggle, 10 s listen / 15 s type defaults, countdown during typing, auto-resume, stop at End unless Loop, manual/seek re-anchoring. Frontend build passed; served files verified. Awaiting PO verification. |
| D-008 | Dictation defaults 7 s / 30 s persisted in localStorage; Settings → Dictation page with reset; gear beside the exercise bar opens it; new/initial exercises use the defaults. Frontend build passed; served files verified. Awaiting PO verification. |
| D-009 | Time bar: blue `[` start, red `]` end, gold playhead; non-interactive so scrubbing works. Frontend build passed; served files verified. Awaiting PO verification. |
| D-010 | Balanced Auto-pause icon; Enter applies Start/End immediately (markers move without playback); Settings gear beside the Issues-panel toggle. Frontend build passed. Awaiting PO verification. |
| D-011 | Fullscreen top-hover reveals Dictation bars/exit icon; Maximum score field removed (scores still /100); Start/End labels match the blue/red markers. Frontend build passed. Awaiting PO verification. |
| D-012 | Target modal loads the active exercise's target, so new exercises open empty; Cancel restores the confirmed target. Frontend build passed. Awaiting PO verification. |
| D-013 | TranscriptAPI.com integration: server proxy (`POST /api/transcript`), transcript key storage/status, Settings → Dictation key field, Target modal Fetch transcript + caption language + Start/End slicing. 141 Rust tests + frontend build passed; endpoint verified without a key (400). **Superseded by D-014**; its server endpoint/key code was removed on 8 December 2026. |
| D-014 | Manual YouTube transcript retrieval: Fetch transcript opens youtubetotranscript.com in a new tab; in-app API key/fetch UI removed; modal note updated; leftover server endpoint/key/schema code removed (136 Rust tests). Frontend build passed; served page verified. Awaiting PO verification. |
| D-015 | Exercise panel redesign: four cards (Content/Media source/Timing & range/Advanced), cool-gray canvas + indigo accent, semantic time tints, row dropdowns, steppers, Lenient dot, calm Remove exercise, View → Exercise panel. Frontend build passed; served page/CSS verified. Awaiting PO verification. |
| D-016 | Panel refinements: card-styled `#dm` popups, Advanced card removed, editable stepper durations, panel widened to 280 px. Frontend build passed; served page/CSS verified. Awaiting PO verification. |
| D-017 | Player row centered as one group (buttons + 1×); first card retitled "Target text" with the inner label removed; Listen/Type side by side in one divided row. Frontend build passed; served page verified. Awaiting PO verification. |
| D-018 | Duo row labels and steppers centered within their cells. Frontend build passed; served CSS verified. Awaiting PO verification. |
| D-019 | Exercise pane background matches the typing area (transparent over the view); Loop is the first player icon. Frontend build passed; served page/CSS verified. Awaiting PO verification. |
| D-020 | Architecture batch A/B/C: dead-code cleanup; Vitest + pure modules; route/history splits; dialog traps/ARIA; listening countdown; Ctrl+Enter Submit; Settings OK/Cancel semantics. 136 Rust + 52 frontend tests; builds/restart verified. Awaiting PO verification. |
| D-021 | File menu: Check text (Ctrl+Enter, Corrector-scoped) and Copy corrected text (clipboard with status feedback); editor no longer inserts a newline on Ctrl+Enter. 52 frontend tests + build. Awaiting PO verification. |
| D-022 | Tauri v2 desktop scaffold (sidecar server, hidden spawn, loopback window, AppData store, icons, docs) + GitHub Actions MSI/NSIS workflow. CI run #3 succeeded (commit `d9e4534`) and uploaded `verba-windows` with MSI + NSIS installers; two bring-up fixes (`beforeBuildCommand` path, `stop_server` E0597). Installing/running the installers is still unverified. Awaiting PO verification. |
| D-023 | Target text button uses the semantic green accent (border/background/label); layout and status icon unchanged. 52 frontend tests + build. Awaiting PO verification. |
| D-024 | Lenient strictness dot removed; source URL text softened to 65% ink. 52 frontend tests + build; served files verified. Awaiting PO verification. |
| D-025 | Decorative window title bar (pen icon, "Verba" wordmark, non-functional window glyphs) and its CSS removed; menubar is now the window's first element. 52 frontend tests + build; post-build markup/CSS verified. **Accepted 12 December 2026.** |
| D-026 | Dictation fullscreen: `#d.view.on` now gets the same border/radius/shadow reset as the Corrector panel, and `body.fs #d .bar` moved to `top: 44px` so the Submit bar meets the Exercise strip. 52 frontend tests + build. **Accepted 12 December 2026.** |
| D-028 | **Superseded by D-029.** Briefly added a `min-height` floor to `.mediahost` to keep the black area during PiP; the Product Owner rejected the retained rectangle. |
| D-029 | Reverted D-028: `.mediahost:has(> video, > iframe)` no longer reserves height, so the media row collapses while the video floats in PiP and the textarea takes the space; exiting restores it. 52 frontend tests + build. **Accepted 12 December 2026**; the collapse itself is completed by D-031. |
| D-030 | **Superseded by D-032.** Positioned `#spd`, which `dropdown.ts` hides, so the visible control never moved. |
| D-031 | PiP collapse uses `.mediahost.is-pip { height: 0; min-height: 0; overflow: hidden; }`, toggled from `MediaState.pip`; needed because browsers keep the floating video's layout box. 52 frontend tests + build; served bundle verified. **Accepted 12 December 2026.** |
| D-032 | Speed control rule retargeted to `#spd + .dd` (the custom button inserted after the hidden select), so "1×" sits at the row's right edge. 52 frontend tests + build; served bundle verified. **Accepted 12 December 2026.** |
| D-033 | Enhanced dropdown keeps its open menu in step with the selection: highlight, `✓` and in-menu scroll follow arrow keys, and the current selection is scrolled into view on open. 52 frontend tests + build; visual check pending. Awaiting PO verification. |
| D-034 | About rewritten for Corrector + Dictation in English and French (French verbatim from the Product Owner; `saisis` corrected to `saisit` with their approval); supersedes D-012's wording clause, author line unchanged. Keys verified to match element text; 52 frontend tests + build. Awaiting PO verification. |
| D-035 | French guillemets accepted as quote delimiters in rewrite guard; normalization restores the author's quote style and removes converted guillemet spacing; count changes still reject. 140 Rust tests + release build; live 77-suggestion check passed. Awaiting PO verification. |
| D-036 | YouTube player only exposes API after `onReady`; ticker and all player calls guarded; stale loads ignored by generation; destroy resets readiness. 52 frontend tests + build; live playback 00:00→00:04 with zero console errors. |
| D-037 | Accessible names added for Dictation/Settings inputs and Highlights controls; enhanced dropdowns inherit labels/titles; Settings nav is a proper tablist with roving focus and arrow keys. 52 frontend tests + build; live a11y tree verified. |
| D-038 | Cache-Control middleware: HTML/SPA `no-cache`, `/assets/*` immutable long cache, API untouched. 140 Rust tests + release build; live headers verified. |
| D-039 | Status language selectors have distinct globe and text-lines icons; label spans update without removing icons. Frontend tests + build; live DOM verified. |
| D-040 | Fetch transcript works in desktop build: desktop query marker, shell navigation intercept opens system browser via ShellExecuteW, browser keeps window.open. Frontend tests + build and rustfmt pass; desktop rebuild pending CI. |
| D-041 | On-demand detailed correction explanations: `?` button in popover requests `POST /api/explain` for one hunk and shows rule/convention + why in expanded panel; per-hunk cache, stale/error handling, EN/FR strings. 52 frontend + 145 Rust tests; live request/cache/invalidation verified. Awaiting PO verification. |
| D-042 | Popover original is bright red underlined, replacement bright green underlined (light/dark tokens); accuracy testing found French-UI inaccuracies on one French spelling explanation (wrong accent claim/auxiliary terminology + context markers leaked). Frontend tests/build pass. Awaiting PO verification/follow-up. |
| D-043 | Explanation coverage/accuracy hardening: 20-hunk batches with one bounded retry, sanitized coverage logs, stronger short/detailed prompts, anonymized fixtures/tests. 148 Rust tests pass; live French and English UI checks now return 80/80 explanations (was 0/80 and 51/80). Residual: French “tréma” terminology error; #16 list-item deletion is a separate Corrector-quality follow-up. Awaiting PO verification. |
| D-044 | Reverted simple popover red/green heading colors; expanded explanation now displays red-underlined original → green-underlined replacement pair. Frontend tests/build pass; live styles verified. Awaiting PO verification. |
| D-027 | Picture-in-Picture for local video files only: hidden-by-default `#pip` transport button, `MediaController` PiP helpers + `pip` in `MediaState`, guarded by `document.pictureInPictureEnabled` and `sourceKind === "file"` + `sourceIsVideo`. 52 frontend tests + build. **Accepted 12 December 2026**; WebView2 support still untested. |
| Workflow configuration | Created during W-000. Static validation is recorded in `TASKS.md`; no subagent launch or destructive permission probe was performed. |
| Rust tests | Source inspection counted 52 declared test functions. A prior session recorded 52 passing tests, but this was not rerun on 22 November 2026 and is not fresh evidence. |
| Frontend build | A prior session recorded a successful `npm run build`; it was not rerun during workflow creation and source/dist parity is unknown. |
| Frontend behavior | No current assertion-based frontend unit/E2E suite is declared. Historical browser checks of the 5-second WAV range/replay behavior and long-name truncation exist in the prior-session record, but are not current Product Owner acceptance. |
| CI | No CI configuration was found, despite historical milestone wording. |
| Product acceptance | No current application change has been presented to or accepted by the Product Owner under this new workflow. |

## Corrector runtime findings — 22 November 2026

Fresh browser testing at `http://127.0.0.1:8477/` used the existing configured provider/model (`qwen/qwen3.8-27b`). Application files were not changed.

1. **Critical, reproduced stale-check race:** Starting Check on “Yesteday,” then replacing the entire editor with “Today is a good day” before completion still installed the old `Yesteday → Yesterday` suggestion. Accepting it changed the new text to `Yesterday is a good day`. Undo restored the prior editor state. This directly violates the user-text invariant while a check is running.
2. **High, reproduced language-guard violation:** In English writing mode, Correct changed the intentional French word `amie` to `friend`, and Better did the same. The contract/guardrail says foreign words used intentionally are not translated.
3. **High, mode-boundary gap:** Correct reported “No issues found” for “I have 20 years. I am very like this movie…”, while Better/Polished found five issues. Those two constructions appear grammatical errors, but their classification may be a model/prompt behavior.
4. **Keyboard popover behavior (initial finding corrected):** An issue-panel item opens its popover with Enter, and Escape closes it. No improvement task is needed for this behavior.
5. **UX/prompt comparison:** Correct appropriately found clear verb/plural errors and reported zero issues for a clean meeting sentence. Better and Polished improved non-native phrasing; on the tested awkward sample, their correction lists were effectively identical except painted kinds. Polished also made conservative changes on the clean sentence.
6. **Incremental results:** The provider completed each tested request in approximately 0.8–2.4 seconds, but the UI showed all suggestions together rather than progressive per-line highlights and explanation transitions described in the original guide.
7. **Basic flow verified:** mode-menu switching, fresh rechecking, Accept, Undo, Redo and live issue counts behaved correctly in the isolated tests performed.

## London learner passage evaluation — 22 November 2026

A Product Owner-supplied passage containing intentional French-to-English learner errors was tested in English writing mode with Qwen/Qwen3.8-27b. The exact passage and feedback are preserved in `USER_FEEDBACK.md` UF-008. No application source was changed for this evaluation.

| Mode | Suggestion count | Runtime |
| --- | ---: | ---: |
| Correct | 17 | ~3.7 s |
| Better | 23 | ~5.2 s |
| Polished | 27 | ~4.7 s |

Confirmed useful corrections included `I am living … since two years → I have been living … for two years`, `had not the habit to speak english → did not have the habit of speaking English`, `said me → said to me`, `I assist to → attend`, `I am agree → agree` when unquoted, `I progress → I am progressing`, `to not be → not to be`, `do faults → make mistakes`, and several capitalisation/quote fixes.

Confirmed quality candidates (not approved fixes):

- **Quoted speech skipped:** all three modes left `"I am agree with you"` and `"I have 25 years"` unchanged in the passage, although Correct resolved the unquoted equivalents.
- **Incomplete age correction under load:** an unquoted multi-error sentence produced `have 25 years → am 25`, yielding ungrammatical `I am 25 years`; in isolation Correct correctly produced split hunks `have → am` and `years → years old`.
- **Context-dependent misses:** Better/Polished caught `a big confusion → very confusing` and `progress → am progressing` in isolation but missed `a big confusion` in the full passage. `Actually` was not treated as the contextual false friend (“currently”) by any mode. `I am happy to live this adventure` was left unchanged.
- **Explanation coverage:** Three identical pre-fix Better checks on the short five-suggestion sample returned **5, 1 and 5 explanations**. After V-008 and a rebuilt server, five consecutive checks returned **5/5 explanations**, and the full passage returned explanations for every suggestion in all three modes. **Accepted 22 November 2026.**
- **Explanation content quality:** one returned explanation mislabeled `am agree` as a base-verb issue rather than the auxiliary `am`; explanation quality also needs evaluation, not only count.
- **Post-V-007 prompt v9 live result:** Correct 13 suggestions, Better 20, Polished 16 on the full passage. Quoted `I am agree` was corrected by Correct/Better; the correct age alternative was preserved in the full run; Polished handled `Actually`, `a big confusion`, and `live this adventure`; full-run quote style stayed straight and Correct punctuation noise decreased. However Better produced malformed `had not the → dn't have the`; focused retests showed Better/Polished can still change quote style and mishandle the age contrast; Polished missed the ordinary quoted `I am agree` in the full run; Polished produced malformed `idn't have the` in a focused run. V-007 is not accepted.
- **Punctuation/style noise:** Correct converted valid straight quotes to curly quotes and changed a comma to a semicolon in the original evaluation. V9 full-run results improved, but quote/contrast behavior remains model-dependent; V-009 remains unresolved.
- **Malformed contraction hunk:** Better produced `had not the → dn't have the` and Polished produced `had not the → idn't have the` in different V-007 runs. Direct probes confirmed `diff_to_hunks` handles properly spelled contractions correctly and reproduces the malformed hunk only when the raw rewrite itself contains `dn't`/`idn't`; the fault is model-output validation. V-010 validation implemented, source-reviewed and **accepted 22 November 2026**.
- **Quote/contrast instability:** V9 preserved the age contrast in the full Better run but modified quoted examples or quote characters in focused retests, and Polished missed ordinary quoted reported speech in the full run. V-011 now normalizes quote style to the author and filters suggestions overlapping explicit quoted examples while preserving other corrections. Refined live run completed all three modes without paragraph errors or quote-style suggestions; awaiting PO acceptance.

These observations reinforce V-003 and add proposed candidates V-007 through V-009. No prompt, model, validation or UI change is authorized from this evaluation.

## Restaurant passage evaluation — 22 November 2026

A second Product Owner-requested test used a new English learner passage with tense, irregular-verb, false-friend, age, collocation, punctuation and French-word errors. The exact passage is stored in `USER_FEEDBACK.md` UF-016. No source was changed.

| Mode | Suggestions | Runtime |
| --- | ---: | ---: |
| Correct | 14 | ~3.5 s |
| Better | 18 | ~4.5 s |
| Polished | 18 | ~4.2 s |

All modes preserved quotation characters, produced no “paragraph could not be checked” errors, and no malformed contraction hunk appeared. Accepting all Polished/Better suggestions produced coherent corrected prose with correct quote placement. Correct repaired basic errors but left `I never lose` ungrammatical and `returned back` redundant. All modes produced contextually weak `my affairs` from `mes affaires`, where `my belongings/things` fits the umbrella context. Better chose `hadn't found` rather than likely intended `didn't find`. These observations extend V-003 and add V-012.

## Whole-token alignment fix — 23 November 2026

The “deceived not fully highlighted / suggests intended” report traced to character-level diff alignment: clause restructurings matched interior letters and left partial-word ranges. V-013 replaced the diff with whole-token alignment and explicit insertion anchoring. Live verification: Scotland passage shows full-word `deceived → disappointed` in all modes; no `intended` fragment; missing-word `dog → a dog` is visible and applies; protected quoted examples still block suggestions. Awaiting Product Owner acceptance.

## Static-review candidates — unresolved and not approved fixes

These are leads for later prioritization, not current bug-fix authorization:

1. **Corrector state integrity:** V-001 protects pending checks from edits/context changes. V-006 implemented in `main.ts` and runtime-verified; awaiting PO acceptance. Normal completed results behave correctly.
2. **Corrector presentation:** backend snapshots are emitted incrementally, while the frontend appears to paint buffered results on `done`.
3. **Dictation exercise isolation and async submission:** shared target textarea state and submission races/error paths need independent reproduction/review.
4. **Privacy:** some diagnostic logging includes original/replacement or model-output text, conflicting with the stated no-text-logging goal.
5. **Provider handling:** model names enter an HTML attribute without complete escaping; provider identity/limits of the rewrite cache deserve review.
6. **Persistence safety:** local API-key saves are not atomic and failures may not reach the UI. This is a hardening question, not an instruction to change storage design.
7. **Accessibility and shell behavior:** dropdown keyboard behavior, dialog focus, Dictation full-screen reveal and status-control keyboard activation require testing.
8. **Settings and i18n:** highlight changes appear to persist immediately even on Cancel; some dynamic strings remain English.
9. **Media lifecycle:** local blob URLs are not consistently revoked; range validation and rejected playback promises need inspection.
10. **Operational bounds:** request sizes, score values, scoring matrix size, cache growth and non-loopback exposure need explicit limits/threat-model decisions.
11. **Test quality:** existing frontend scripts are not an assertion suite; route/provider/cache behavior is lightly tested, and fixture quality assertions are limited.

## Documentation questions and unresolved product decisions

| ID | Unresolved question | Current handling |
| --- | --- | --- |
| U-001 | Should YouTube captions be fetched and sliced to the selected range, as the original guide says, or is paste-only target text the intended product contract, as the README suggests? | No automatic caption implementation. Treat the guide/README/runtime difference as unresolved. |
| U-002 | Should editor text, Dictation exercises, targets, media selections and attempts persist across sessions? | Current session-memory behavior remains; no persistence design selected. |
| U-003 | Should Corrector highlights and explanation phases appear incrementally as the guide describes? | Current frontend buffering is recorded as a gap candidate, not silently called the final intended UX. |
| U-004 | Should Settings Cancel roll back highlight edits already applied/persisted? | No change authorized; current immediate-application behavior remains under review. |
| U-005 | How and when should the original guide/README be reconciled with newer approved decisions without rewriting historical intent? | Preserve current decisions above; propose documentation edits separately. |
| U-006 | What disclosure and retention policy should be used for text sent to AI providers and diagnostic data? | No wording or architecture invented. Existing diagnostic candidates are recorded above. |
| U-007 | Is local plaintext API-key persistence acceptable for the web product, and when should an OS keychain or stronger store handling be introduced? | No security redesign selected. |
| U-008 | Which backup location/method will the Product Owner authorize before application implementation? | Backup gate uncleared; candidate external snapshot location has not been approved. |
| U-009 | Should Git be adopted later for history/diffs/rollback? | Separate decision required. No Git repository or settings were created or changed. |
| U-010 | For a future desktop phase, should integration use a sidecar or an in-process backend? | Deferred; no desktop work authorized. |
| U-011 | Are “I have 20 years” and “I am very like this movie” in-scope grammar corrections for **Correct**, or calque/style corrections reserved for **Better**? | Record as a mode-boundary question; do not change prompts without PO acceptance criteria. |
| U-012 | After a large text replacement, should all existing suggestions immediately disappear or remain visually attached until the next Check? | Current behavior leaves stale panel suggestions after full replacement; product behavior needs confirmation. |

## Backup and recovery gate

**Status: DEFERRED by the Product Owner on 22 November 2026.**  
PO decision: “Backup is not necessary for now.” The previous no-implementation gate does not block the requested Corrector investigation or a separately approved application task, unless the PO later reinstates it. No backup, restore, copy or Git operation has been performed. The earlier inspection found no Git repository, backup script/file or documented recovery procedure; external OS/cloud coverage remains unknown.

## Team configuration summary

| Role | Exact model | Mode |
| --- | --- | --- |
| Architect | `opencode-go/qwen3.8-flash#medium` | primary |
| Developer | `opencode-go/deepseek-v4.1-flash#high` | subagent |
| Reviewer | `opencode-go/minimax-m3.1-flash#medium` | subagent; local read/glob/grep only |
| Escalation override | `opencode-go/kimi-k3.1-pro#high` | same relevant role, separately approved task only |

Current immediate next step: wait for Product Owner authorization of backup investigation/setup. No application implementation task is approved.
