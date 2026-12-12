# Verba HTTP / SSE contract

Status: v2 (AI-only rewrite + diff). The Corrector uses a whole-text rewrite:
the model returns corrected text and a server-side diff decides what changed.
There is no local rules engine and no rule/AI reconciler.

## `POST /api/check`

Request body: `verba_schema::CheckRequest`.

```json
{
  "text": "Yesterday I goed to the market.",
  "mode": "correct",
  "options": {
    "correct_strictness": "minimal",
    "better_strength": "medium",
    "polished_shorten": "light",
    "polished_register": "neutral"
  },
  "language": "english",
  "ui_language": "english",
  "anchor": "p0"
}
```

`mode` is one of `correct`, `better`, `polished`. Only the options relevant to
the selected mode affect the prompt; omitted options use their defaults.

Response: `text/event-stream`. Each SSE `data:` payload is one `ClientEvent`.

| `event` | Payload | Meaning |
| --- | --- | --- |
| `started` | `request_id`, `mode`, `language`, `ai` | Stream opened. |
| `highlights` | `request_id`, `issues` | The full current highlight set. Sent once empty, then after each paragraph's rewrite. |
| `explanation` | `id`, `kind?`, `explanation` | An explanation attaching to a highlight, after every highlight is in place. `kind` is a finer kind used only as a sub-label. |
| `paragraph_error` | `request_id`, `paragraph`, `message` | A paragraph whose rewrite could not be applied reliably. |
| `done` | `request_id` | Stream finished. |
| `error` | `message` | Transport / model failure, or no provider configured. |

## How the Corrector works

1. **Rewrite** (per non-empty line, temperature 0): the model returns the whole
   corrected text. The prompt opens with the selected mode's instruction, adds
   the mode options and closes with guardrails
   (`crates/verba-server/src/ai/prompt.rs`). Fenced code blocks are not sent.
2. **Diff**: a character-level diff with word-boundary cleanup turns the rewrite
   into hunks with exact byte ranges (`verba-schema/src/diff.rs`).
3. **Kind at paint time**: case-only changes are `spelling`, punctuation-only
   changes are `punctuation`; otherwise the mode default applies (`grammar` in
   `correct`, `word_choice` in `better`, `style` in `polished`). The painted kind
   never changes.
4. **Explanations**: a second call returns one explanation and a finer kind per
   hunk. The browser shows the finer kind as a sub-label (for example
   "Grammar · Missing word") and never recolours the highlight. Unknown kinds are
   ignored.
5. **Two languages, independent throughout**:
   - `language` is the text's **writing language**: it is named in the rewrite
     prompt and remains the language of the corrections.
   - `ui_language` is the app's **UI language**: it drives interface strings and
     the language the explanations are written in.

## Failure handling

- No provider configured: the server sends an `error` event and no rewrite runs.
  The browser blocks Check first and points at Settings.
- A paragraph whose rewrite fails or is rejected twice emits `paragraph_error`;
  other paragraphs still stream normally.
- HTTP 429 is retried up to three times with exponential backoff, respecting a
  numeric `Retry-After` header (capped at 30 seconds).
- A verbatim rewrite produces zero hunks; the browser shows "No issues found".

## Rules that never bend

1. The API key never reaches the browser.
2. No offsets come from the model; every hunk is produced by the diff.
3. Determinism: temperature 0, one fixed prompt per mode, a deterministic seed
   where the provider supports it, and a rewrite cache keyed by (paragraph,
   mode, mode options, writing language, model, prompt version). UI language
   is excluded because it does not affect corrections.
4. A rejected rewrite is never applied, and never partially applied.
5. The AI never computes a score; dictation scoring stays deterministic.

## Other endpoints

- `GET /api/health` - `ok`, `ai`, `backend`, `provider`, `base_url`.
- `GET /api/models` - model list from the configured OpenAI-compatible endpoint.
- `GET/POST /api/settings` - API key (server-side), base URL, model.
- `POST /api/dictation/score` - deterministic scoring (`Attempt`).
- `POST /api/dictation/explain` - per-mismatch explanations, written in the app's
  selected language (`language` field).
