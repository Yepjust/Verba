# Verba

Verba helps you practice writing and listening in English and French.
You choose your own material: type or paste text for writing practice, or load your own YouTube link, audio/video file, or direct URL for listening practice.

It has two tabs:

**Corrector** gives you fast, reviewable corrections that teach, not just fix: each suggestion explains the change, and you decide whether to accept it.

**Dictation** lets you listen to your chosen media, type what you hear, and get a deterministic score showing how your text differs from the confirmed transcript.

## Corrector Mode
<img width="1255" height="892" alt="image" src="https://github.com/user-attachments/assets/cb804105-916f-41e1-a495-c6ad57255f45" />

## Dictation Mode
<img width="1252" height="894" alt="image" src="https://github.com/user-attachments/assets/beb07bfd-67e7-4076-afb6-7230f49c6d3b" />


This repository implements milestones **M0–M6** of the build guide:

- **M0** the `verba-schema` crate (issue taxonomy, mode policy, deterministic
  dictation scoring) and its tests.
- **M1** the Corrector: `contenteditable` editor, CSS Custom Highlight API
  rendering (colour **and** underline style), popover with accept/dismiss, issues
  panel, and a Rust/axum SSE backend.
- **M2** the AI pass as a whole-text rewrite + server-side diff (Refiner-style),
  three cumulative modes with options, output validation, and the language
  selector. Corrections are AI-only.
- **M3** the Dictation tab: exercises, target-text confirmation, deterministic
  scoring, first/latest attempts, inline mistakes and reveal-on-click.
- **M4** media: YouTube (paste-only target text), uploaded files and direct URLs,
  a floating player with range, speed, loop and keyboard shortcuts.
- **M5** shell and polish: full menus and shortcut table, keyboard navigation and
  ARIA, complete Settings, full screen on both tabs.
- **M6** desktop **readiness** only (see `docs/desktop.md`); the wrapper itself is
  out of scope for v1.

See `Verba Product Vision and Build Guide.md`.

## How the Corrector works

Rewrite (one non-empty line at a time, temperature 0) → server-side diff → hunks
with exact offsets → highlights. The five issue types are assigned at paint time.
Explanations arrive in a second call after the highlights. See `docs/contract.md`.

## Layout

```
crates/verba-schema/   types, modes + options, diff→hunks, scoring
crates/verba-server/   axum + SSE, AiProvider trait, OpenAI-compatible, prompts, cache
fixtures/             learner text fixtures (original, reference, expected edits)
tools/                 start_verba.ps1 (one-click launcher)
scripts/               env.ps1
web/                   Vite + TypeScript frontend (wireframe visual language)
docs/                  contract.md, desktop.md
```

## Prerequisites

- **Rust** — the project pins `stable-x86_64-pc-windows-gnu` in
  `rust-toolchain.toml` and builds with `rust-lld` (`.cargo/config.toml`). The
  MSVC target is not usable on the current machine.
- **w64devkit** at `C:\Users\Noble\w64devkit` (provides `gcc` for `zstd-sys` and
  `dlltool`/`as` for the windows-sys/getrandom raw-dylib path). Download from
  https://github.com/skeeto/w64devkit/releases and unpack so that
  `C:\Users\Noble\w64devkit\bin\gcc.exe` exists.
- **Node 20+** for the frontend.

The Corrector is AI-only: configure an OpenAI-compatible provider and key in
Settings, or via the environment, before checking text.

## Build and test

Always run Rust commands through `scripts/env.ps1` so `gcc`/`dlltool` are on PATH:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\env.ps1 cargo test
powershell -ExecutionPolicy Bypass -File scripts\env.ps1 cargo build
```

Frontend:

```powershell
cd web
npm install
npm run build      # type-check + bundle to web/dist
npm run dev        # dev server, proxies /api to the backend
```

## Run

```powershell
# 1. Build the frontend
cd web; npm install; npm run build; cd ..

# 2. Run the backend (serves web/dist and the API)
powershell -ExecutionPolicy Bypass -File scripts\env.ps1 cargo run -p verba-server
# open http://127.0.0.1:8477
```

### Configuration (environment variables)

| Variable | Default | Meaning |
| --- | --- | --- |
| `OPENAI_API_KEY` | — | seed the server-side key (usually set in Settings) |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible endpoint |
| `VERBA_MODEL` | `gpt-4o-mini` | default model |
| `VERBA_BIND` | `127.0.0.1:8477` | listen address (`:0` lets the OS choose; the chosen port is printed) |
| `VERBA_WEB_DIR` | `web/dist` | static files |

The OpenAI API key is entered in **Settings → AI connection**, stored only on the
server (in memory, and saved to the local `VERBA_STORE` file so it survives
restarts; an OS keychain implementation is planned for desktop), and never sent
to the browser or logged. With **no key and no default base URL**, Check is
blocked and points at Settings; a custom local endpoint may run without a key.

## Desktop

The API base is configurable (`window.VERBA_API_BASE`), the server supports
random ports and bundled assets, and the API key lives behind a `KeyStore` trait.
See `docs/desktop.md` for the wrapper plan. The desktop build needs no Python
sidecar and no local rules engine.

## Privacy

The user's text is sent to their chosen AI provider; the interface says so.
When the user presses Fetch transcript, the app opens youtubetotranscript.com in
a new browser tab so the user can copy a transcript manually; the app itself
does not send the video URL anywhere.
User text, model output, video transcripts, video URLs and API keys are never
written to application logs; only non-sensitive operational metadata (such as
paragraph indices, attempt numbers, dropped-hunk counts, model finish reasons
and transcript HTTP status codes) is logged. Caption/media content is treated as
data, never as instructions.

## Deviations from the guide (agreed)

- **Model names** are real models fetched from the configured OpenAI-compatible
  endpoint (the wireframe's names are fictional). Any OpenAI-compatible provider
  works (Groq, DeepSeek, OpenRouter, Ollama, …) via a base-URL preset.
- **AI pass is a whole-text rewrite + server-side diff** (Refiner-style), not
  structured edits: the model never supplies offsets, and explanations arrive in
  a second call after the highlights. See `docs/contract.md`.
- **Two languages, kept independent**: the UI language switch translates the
  whole interface (French UI: Correcteur, Vérifier, Problèmes…) and sets the
  language the AI explanations are written in; a separate writing language
  (status bar "Text" toggle or Settings → Text language) selects the language
  of the corrections — a text is never translated, only corrected in its own
  language.
