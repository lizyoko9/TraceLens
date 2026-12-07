/**
 * Dual-mode runtime for TraceLens:
 * - Server mode: delegates to local `server.py` HTTP endpoints (`/api/*`).
 * - Browser mode: runs `parsers.py` + `samples.py` inside a Pyodide Web Worker
 *   for static hosting on GitHub Pages / Cloudflare Pages without blocking UI,
 *   and persists uploaded trajectories locally in IndexedDB.
 */

const IDB_NAME = "tracelens_browser_v1";
const IDB_STORE = "uploads";
const MAX_SAVED_UPLOADS = 10;

let runtimeMode = null; // "server" | "browser"
let browserInitialized = false;
let workerInstance = null;
let workerReqSeq = 0;
let uploadSeq = 0;
const pendingWorkerReqs = new Map();

const browserTrajectories = new Map();
let browserUploadedMetas = [];
let browserDemoMetas = [];

function getAllBrowserSessions() {
  return [...browserUploadedMetas, ...browserDemoMetas];
}

function isJsonResponse(res) {
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  return ct.includes("application/json");
}

function openUploadDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB"));
  });
}

async function idbLoadUploads() {
  try {
    const db = await openUploadDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? req.result : [];
        rows.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return [];
  }
}

async function idbSaveUpload(record) {
  try {
    const db = await openUploadDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      store.put(record);
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const rows = Array.isArray(getAllReq.result) ? getAllReq.result : [];
        if (rows.length > MAX_SAVED_UPLOADS) {
          rows.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
          for (const stale of rows.slice(MAX_SAVED_UPLOADS)) {
            store.delete(stale.id);
          }
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Storage quota or private browsing: keep in memory only
  }
}

async function idbDeleteUpload(id) {
  try {
    const db = await openUploadDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore storage errors
  }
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

  const savedRows = await idbLoadUploads();
  browserUploadedMetas = [];
  for (const row of savedRows) {
    if (row?.id && row?.trajectory && row?.meta) {
      browserTrajectories.set(row.id, row.trajectory);
      browserUploadedMetas.push(row.meta);
    }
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
    if (browserUploadedMetas.length > MAX_SAVED_UPLOADS) {
      const evicted = browserUploadedMetas.splice(MAX_SAVED_UPLOADS);
      for (const old of evicted) {
        browserTrajectories.delete(old.id);
      }
    }
    await idbSaveUpload({
      id: result.trajectory.id,
      meta: result.meta,
      trajectory: result.trajectory,
      savedAt: Date.now(),
    });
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

export async function deleteUploadedSessionCompat(id) {
  if (runtimeMode !== "browser") return false;
  browserTrajectories.delete(id);
  browserUploadedMetas = browserUploadedMetas.filter((m) => m.id !== id);
  await idbDeleteUpload(id);
  return true;
}

export function getRuntimeMode() {
  return runtimeMode;
}
