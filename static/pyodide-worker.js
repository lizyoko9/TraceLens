/**
 * Background Web Worker for TraceLens browser mode.
 * Handles `.zst` decompression, Pyodide runtime loading, and Python trajectory parsing
 * off the main UI thread so large files never freeze the interface.
 */

const PYODIDE_BASE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";
const FZSTD_URL = "https://cdn.jsdelivr.net/npm/fzstd@0.1.1/esm/index.mjs";

let pyodideApiPromise = null;
let fzstdPromise = null;

function ensureFzstd() {
  if (!fzstdPromise) {
    fzstdPromise = import(FZSTD_URL);
  }
  return fzstdPromise;
}

function ensurePyodide(onStatus) {
  if (!pyodideApiPromise) {
    pyodideApiPromise = (async () => {
      onStatus?.("Loading Python runtime (first run)…");
      const [{ loadPyodide }, parsersRes, samplesRes] = await Promise.all([
        import(`${PYODIDE_BASE}pyodide.mjs`),
        fetch("./parsers.py", { cache: "no-store" }),
        fetch("./samples.py", { cache: "no-store" }),
      ]);
      if (!parsersRes.ok || !samplesRes.ok) {
        throw new Error("Missing parsers.py or samples.py for browser mode");
      }
      const [parsersCode, samplesCode] = await Promise.all([
        parsersRes.text(),
        samplesRes.text(),
      ]);

      const pyodide = await loadPyodide({ indexURL: PYODIDE_BASE });
      pyodide.FS.writeFile("parsers.py", parsersCode);
      pyodide.FS.writeFile("samples.py", samplesCode);

      await pyodide.runPythonAsync(`
import json
import time
from parsers import parse_text_payload, trajectory_to_session_meta
from samples import get_builtin_demos

def _tl_builtin_demos_json():
    demos = get_builtin_demos()
    sessions = [
        trajectory_to_session_meta(traj, is_demo=True, mtime_ms=0)
        for traj in demos.values()
    ]
    return json.dumps({"demos": demos, "sessions": sessions}, ensure_ascii=False)

def _tl_parse_upload_json(filename, text, raw_size, uid):
    traj = parse_text_payload(filename, text, int(raw_size), uid)
    meta = trajectory_to_session_meta(traj, is_uploaded=True, mtime_ms=int(time.time() * 1000))
    return json.dumps({"trajectory": traj, "meta": meta}, ensure_ascii=False)
`);

      return {
        builtinDemosJson: pyodide.globals.get("_tl_builtin_demos_json"),
        parseUploadJson: pyodide.globals.get("_tl_parse_upload_json"),
      };
    })().catch((err) => {
      pyodideApiPromise = null;
      throw err;
    });
  }
  return pyodideApiPromise;
}

self.addEventListener("message", async (event) => {
  const msg = event.data || {};
  const { id, type } = msg;
  const postStatus = (message) => self.postMessage({ id, type: "status", message });

  try {
    if (type === "builtinDemos") {
      const api = await ensurePyodide(postStatus);
      const jsonText = api.builtinDemosJson();
      self.postMessage({ id, type: "result", jsonText });
      return;
    }

    if (type === "parseUpload") {
      const bytes = new Uint8Array(msg.buffer);
      let textBytes = bytes;
      if (String(msg.filename || "").toLowerCase().endsWith(".zst")) {
        postStatus("Decompressing .zst…");
        const { decompress } = await ensureFzstd();
        textBytes = decompress(bytes);
      }

      const text = new TextDecoder("utf-8").decode(textBytes);
      const api = await ensurePyodide(postStatus);
      postStatus("Parsing trajectory…");
      const jsonText = api.parseUploadJson(msg.filename, text, bytes.length, msg.uid);
      self.postMessage({ id, type: "result", jsonText });
      return;
    }

    throw new Error(`Unknown worker request type: ${type}`);
  } catch (err) {
    self.postMessage({
      id,
      type: "error",
      error: err?.message || String(err),
    });
  }
});
