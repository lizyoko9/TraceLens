/**
 * Dual-mode runtime for TraceLens:
 * - Server mode: delegates to local `server.py` HTTP endpoints (`/api/*`).
 * - Browser mode: runs `parsers.py` + `samples.py` directly inside Pyodide (WASM)
 *   for static hosting on GitHub Pages / Cloudflare Pages.
 */

const PYODIDE_BASE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";
const FZSTD_URL = "https://cdn.jsdelivr.net/npm/fzstd@0.1.1/esm/index.mjs";

let runtimeMode = null; // "server" | "browser"
let browserInitialized = false;
let pyodidePromise = null;
let pyodideApi = null;
let fzstdPromise = null;
let uploadSeq = 0;

const browserTrajectories = new Map();
const browserUploadedMetas = [];
let browserDemoMetas = [];

function getAllBrowserSessions() {
  return [...browserUploadedMetas, ...browserDemoMetas];
}

function isJsonResponse(res) {
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  return ct.includes("application/json");
}

async function ensureFzstd() {
  if (!fzstdPromise) {
    fzstdPromise = import(FZSTD_URL);
  }
  return fzstdPromise;
}

async function ensurePyodide(onStatus) {
  if (pyodideApi) return pyodideApi;
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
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

      pyodideApi = {
        builtinDemosJson: pyodide.globals.get("_tl_builtin_demos_json"),
        parseUploadJson: pyodide.globals.get("_tl_parse_upload_json"),
      };
      return pyodideApi;
    })().catch((err) => {
      pyodidePromise = null;
      throw err;
    });
  }
  return pyodidePromise;
}

function populateDemos(payload) {
  const demos = payload?.demos || {};
  for (const [id, traj] of Object.entries(demos)) {
    browserTrajectories.set(id, traj);
  }
  browserDemoMetas = Array.isArray(payload?.sessions) ? payload.sessions : [];
  browserInitialized = true;
}

export async function fetchSessionsCompat(onStatus) {
  if (runtimeMode !== "browser") {
    try {
      const res = await fetch("./api/sessions", { cache: "no-store" });
      if (res.ok && isJsonResponse(res)) {
        const data = await res.json();
        if (Array.isArray(data.sessions)) {
          runtimeMode = "server";
          return { sessions: data.sessions, mode: "server" };
        }
      }
    } catch {
      // Static hosting or offline: fall back to browser mode
    }
    runtimeMode = "browser";
  }

  if (browserInitialized) {
    return { sessions: getAllBrowserSessions(), mode: "browser" };
  }

  try {
    const res = await fetch("./demos.json", { cache: "no-store" });
    if (res.ok && isJsonResponse(res)) {
      const payload = await res.json();
      populateDemos(payload);
      return { sessions: getAllBrowserSessions(), mode: "browser" };
    }
  } catch {
    // No prebuilt demos.json: compute demos via Pyodide
  }

  const api = await ensurePyodide(onStatus);
  const payload = JSON.parse(api.builtinDemosJson());
  populateDemos(payload);
  return { sessions: getAllBrowserSessions(), mode: "browser" };
}

export async function fetchTrajectoryCompat(id) {
  if (runtimeMode === "browser") {
    const traj = browserTrajectories.get(id);
    if (!traj) {
      throw new Error("Trajectory not found");
    }
    return traj;
  }

  const res = await fetch(`./api/trajectory?id=${encodeURIComponent(id)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json();
}

export async function uploadFileCompat(file, onStatus) {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);

  if (runtimeMode === "browser") {
    let textBytes = bytes;
    if (file.name.toLowerCase().endsWith(".zst")) {
      onStatus?.("Decompressing .zst…");
      const { decompress } = await ensureFzstd();
      textBytes = decompress(bytes);
    }

    const text = new TextDecoder("utf-8").decode(textBytes);
    const api = await ensurePyodide(onStatus);
    onStatus?.("Parsing trajectory…");

    uploadSeq += 1;
    const uid = `upload:local-${Date.now().toString(36)}-${uploadSeq}`;
    const result = JSON.parse(api.parseUploadJson(file.name, text, bytes.length, uid));
    browserTrajectories.set(result.trajectory.id, result.trajectory);
    browserUploadedMetas.unshift(result.meta);
    return { id: result.trajectory.id, trajectory: result.trajectory };
  }

  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const b64 = btoa(binary);

  const res = await fetch("./api/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: file.name, contentBase64: b64 }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json();
}

export function getRuntimeMode() {
  return runtimeMode;
}
