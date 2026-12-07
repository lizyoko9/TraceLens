# TraceLens

A fast, zero-dependency local web viewer for inspecting **Codex**, **Claude Code**, **Antigravity (AGY)**, and generic AI coding-agent trajectories.

Instead of grepping raw `.jsonl` / `.jsonl.zst` files, TraceLens normalizes agent runs into turns, paired tool call/result blocks, colorized diffs, multi-agent message flows, and a two-level zoomable timeline.

**[Live Demo (GitHub Pages)](https://lizyoko9.github.io/TraceLens/)** — explore the built-in samples or drag-and-drop your own `.jsonl` / `.jsonl.zst` / `.json` trajectory directly in your browser (all parsing runs client-side; files never leave your machine).

![TraceLens Stream & Diff Inspector (Dark)](docs/preview-stream.png)

![TraceLens Tools & Multi-Agent View (Light)](docs/preview-tools-light.png)

## Features

- **Native Multi-Agent Support & Auto-Discovery**:
  - **Codex** (`~/.codex/sessions`, `~/.codex/archived_sessions`, `session_index.jsonl`): supports both `.jsonl` and zstd-compressed `.jsonl.zst` logs, `turn_context`, `reasoning`, `function_call` / `custom_tool_call` pairing, `agent_message` multi-agent threads, and `token_usage_record`.
  - **Claude Code** (`~/.claude/projects`): supports `user`, `assistant`, `thinking`, `tool_use` / `tool_result` pairing, `isSidechain` subagents, and `cost-state`.
  - **Antigravity (AGY)** (`~/.gemini/antigravity/brain/*/.system_generated/logs/transcript.jsonl`): supports `USER_INPUT`, `PLANNER_RESPONSE`, thinking, and tool calls.
  - **Universal Fallback & File Upload**: drag-and-drop or open any `.jsonl`, `.jsonl.zst`, or `.json` file (supports OpenAI-style `tool_calls` + `tool` pairing, `reasoning_content`, and wrapped `{ messages / steps / events / trajectory: [...] }` JSON files).
- **2-Level Zoomable Execution Timeline**:
  - **Turn Minimap**: macro overview of all turns (`T1..Tn`) with activity density bars and error/subagent markers; click any turn to preview its steps without losing your place in the stream.
  - **4-Lane Swimlane & Compact Modes**: split steps into `Dialogue`, `Thinking`, `Tools`, and `Subagent` lanes or view in a compact strip, with `1x / 2x / 4x / 8x` zoom, custom draggable viewport scrubber, mouse-wheel panning, and click-to-jump.
- **Smart Prompt Tag Folding**:
  - Automatically collapses boilerplate XML/context envelopes (`<environment_context>`, `<INSTRUCTIONS>`, `<permissions instructions>`, `<ADDITIONAL_METADATA>`, etc.), groups scalar tags into clean key-value tables, and keeps primary payloads (`<USER_REQUEST>`, `<SYSTEM_MESSAGE>`) readable.
- **Three Synchronized Views + Step Inspector**:
  - **Stream**: turn-grouped steps with type filters, full-text search (`/` + `Enter`), and `j` / `k` navigation.
  - **Tools & Agents**: multi-agent actor summary and full tool execution log.
  - **Analytics**: per-turn token breakdown, tool frequency & error bars, and turn latency / context utilization.
  - **Step Inspector**: formatted parameters, outputs, colorized patches/diffs, and raw JSONL events, plus **Dark / Light** and **EN / 中文** toggles.

## Quick Start

### Requirements

- Python 3.9+ (uses standard library only — no `pip install` or `npm install` needed)
- `zstd` CLI (optional, required only for reading/uploading `.jsonl.zst` Codex files; e.g. `brew install zstd` on macOS)

### Run Locally

One-liner with [`uv`](https://docs.astral.sh/uv/) (no clone required):

```bash
uvx --from git+https://github.com/lizyoko9/TraceLens tracelens
```

Or run directly from a local clone:

```bash
python3 server.py --host 127.0.0.1 --port 8765
```

Then open <http://127.0.0.1:8765>.

### Run Tests

```bash
python3 tests/test_parsers_and_server.py
```

### Static Hosting (GitHub Pages / Cloudflare Pages)

TraceLens automatically falls back to a browser-only mode (via prebuilt demos + Pyodide / `fzstd` for local file uploads) when no `server.py` API is present:

- **Build static bundle locally**:
  ```bash
  python3 scripts/build_static.py --out dist
  ```
- **GitHub Pages**: Push to `main` and set **Settings → Pages → Source** to **GitHub Actions** (configured in `.github/workflows/pages.yml`), then open <https://lizyoko9.github.io/TraceLens/>.
- **Cloudflare Pages**: Connect the repository with build command `python3 scripts/build_static.py --out dist` and output directory `dist`.

## Project Structure

```text
.
├── server.py                      # Local HTTP server, session discovery & upload API
├── parsers.py                     # Codex / Claude / Antigravity / generic parsers
├── samples.py                     # Built-in demo trajectories
├── scripts/
│   └── build_static.py            # Static bundle builder for GitHub / Cloudflare Pages
├── .github/workflows/
│   └── pages.yml                  # GitHub Pages deployment workflow
├── static/
│   ├── index.html                 # 3-pane workbench shell
│   ├── styles.css                 # Dark & light themes, timeline & inspector styles
│   ├── browser-runtime.js         # Server / browser Pyodide dual-mode adapter
│   ├── pyodide-worker.js          # Background Web Worker for browser-side parsing
│   └── app.js                     # Timeline, views, XML tag renderer & keyboard nav
├── tests/
│   └── test_parsers_and_server.py # Unit & HTTP integration tests
└── docs/
    ├── preview-stream.png
    └── preview-tools-light.png
```
