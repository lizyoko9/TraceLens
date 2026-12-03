/**
 * Dual-mode runtime for TraceLens:
 * - Server mode: delegates to local `server.py` HTTP endpoints (`/api/*`).
 * - Browser mode: runs `parsers.py` + `samples.py` inside a Pyodide Web Worker
 *   for static hosting on GitHub Pages / Cloudflare Pages without blocking UI.
 */

let runtimeMode = null; // "server" | "browser"
let browserInitialized = false;
let workerInstance = null;
let workerReqSeq = 0;
let uploadSeq = 0;
const pendingWorkerReqs = new Map();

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

function resetWorker(err) {
  if (workerInstance) {
    workerInstance.terminate();
    workerInstance = null;
  }
  for (const [, pending] of pendingWorkerReqs) {
    pending.reject(err || new Error("Parser worker terminated"));
  }
  pendingWorkerReqs.clear();
}

function getWorker() {
  if (!workerInstance) {
    workerInstance = new Worker("./pyodide-worker.js?v=6", { type: "module" });
    workerInstance.addEventListener("message", (event) => {
      const { id, type, message, jsonText, error } = event.data || {};
      const pending = pendingWorkerReqs.get(id);
      if (!pending) return;

      if (type === "status") {
        pending.onStatus?.(message);
        return;
      }
      pendingWorkerReqs.delete(id);
      if (type === "error") {
        pending.reject(new Error(error || "Browser parser failed"));
        return;
      }
      if (type === "result") {
        try {
          pending.resolve(JSON.parse(jsonText));
        } catch (parseErr) {
          pending.reject(parseErr);
        }
      }
    });
    workerInstance.addEventListener("error", (event) => {
      resetWorker(new Error(event?.message || "Browser parser worker error"));
    });
  }
  return workerInstance;
}

function callWorker(payload, onStatus, transferList = []) {
  return new Promise((resolve, reject) => {
    const id = ++workerReqSeq;
    pendingWorkerReqs.set(id, { resolve, reject, onStatus });
    try {
      getWorker().postMessage({ id, ...payload }, transferList);
    } catch (err) {
      pendingWorkerReqs.delete(id);
      reject(err);
    }
  });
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
    // No prebuilt demos.json: compute demos via Pyodide worker
  }

  const payload = await callWorker({ type: "builtinDemos" }, onStatus);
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

  if (runtimeMode === "browser") {
    uploadSeq += 1;
    const uid = `upload:local-${Date.now().toString(36)}-${uploadSeq}`;
    const result = await callWorker(
      { type: "parseUpload", filename: file.name, buffer: buf, uid },
      onStatus,
      [buf]
    );
    browserTrajectories.set(result.trajectory.id, result.trajectory);
    browserUploadedMetas.unshift(result.meta);
    return { id: result.trajectory.id, trajectory: result.trajectory };
  }

  const bytes = new Uint8Array(buf);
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
