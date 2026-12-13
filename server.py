#!/usr/bin/env python3
"""Local HTTP server for TraceLens — Agent Trajectory Viewer."""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import mimetypes
import os
import re
import subprocess
import time
import urllib.parse
from collections import OrderedDict
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

from parsers import (
    _clean_preview,
    _extract_claude_text,
    _extract_codex_text,
    _extract_prompt_summary,
    _is_boilerplate_user_msg,
    parse_text_payload,
    parse_trajectory_file,
    trajectory_to_session_meta,
)
from samples import get_builtin_demos

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")
LOOPBACK_HOSTS = frozenset({"127.0.0.1", "localhost", "::1"})

HOME = os.path.expanduser("~")
CODEX_ROOTS = [
    os.path.join(HOME, ".codex", "sessions"),
    os.path.join(HOME, ".codex", "archived_sessions"),
]
CODEX_INDEX_PATH = os.path.join(HOME, ".codex", "session_index.jsonl")
CLAUDE_ROOT = os.path.join(HOME, ".claude", "projects")
ANTIGRAVITY_ROOT = os.path.join(HOME, ".gemini", "antigravity", "brain")

# Caches
_META_CACHE: dict[str, tuple[int, int, dict[str, Any]]] = {}
_TRAJ_CACHE: OrderedDict[str, tuple[int, int, dict[str, Any]]] = OrderedDict()
_MAX_TRAJ_CACHE = 24
_UPLOADED: dict[str, dict[str, Any]] = {}
_DEMOS: dict[str, dict[str, Any]] = get_builtin_demos()
_SESSION_PATH_MAP: dict[str, tuple[str, str | None]] = {}  # id -> (real_path, index_title)


def _session_id_for_path(real_path: str) -> str:
    return "file:" + hashlib.sha1(real_path.encode("utf-8")).hexdigest()[:16]


def _load_codex_index() -> dict[str, str]:
    titles: dict[str, str] = {}
    if not os.path.isfile(CODEX_INDEX_PATH):
        return titles
    try:
        with open(CODEX_INDEX_PATH, "r", encoding="utf-8", errors="replace") as f:
            for line in f:
                s = line.strip()
                if not s:
                    continue
                try:
                    obj = json.loads(s)
                    sid = obj.get("id")
                    name = obj.get("thread_name")
                    if sid and name:
                        titles[str(sid)] = str(name)
                except Exception:
                    continue
    except OSError:
        pass
    return titles


def _peek_lines(file_path: str, max_lines: int = 35) -> list[str]:
    if file_path.endswith(".zst"):
        zstd_bin = "/opt/homebrew/bin/zstd" if os.path.exists("/opt/homebrew/bin/zstd") else "zstd"
        proc = subprocess.Popen(
            [zstd_bin, "-dc", file_path],
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
        )
        lines: list[str] = []
        assert proc.stdout is not None
        try:
            for _ in range(max_lines):
                raw = proc.stdout.readline()
                if not raw:
                    break
                lines.append(raw.decode("utf-8", errors="replace"))
        finally:
            proc.stdout.close()
            proc.terminate()
            proc.wait(timeout=2)
        return lines
    lines = []
    with open(file_path, "r", encoding="utf-8", errors="replace") as f:
        for _ in range(max_lines):
            line = f.readline()
            if not line:
                break
            lines.append(line)
    return lines


def _extract_session_meta(file_path: str, agent: str, codex_titles: dict[str, str]) -> dict[str, Any] | None:
    try:
        st = os.stat(file_path)
    except OSError:
        return None
    if st.st_size == 0:
        return None

    cached = _META_CACHE.get(file_path)
    if cached and cached[0] == st.st_mtime_ns and cached[1] == st.st_size:
        return cached[2]

    sid = _session_id_for_path(file_path)
    bname = os.path.basename(file_path)
    title = bname
    cwd = None
    model = None
    started_at = None
    session_uuid = None
    git_branch = None

    # Extract UUID from codex rollout filename if present
    m_uuid = re.search(r"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})", bname)
    if m_uuid:
        session_uuid = m_uuid.group(1)

    try:
        lines = _peek_lines(file_path, max_lines=40)
    except Exception:
        lines = []

    first_user_text = None
    for line in lines:
        s = line.strip()
        if not s:
            continue
        try:
            obj = json.loads(s)
        except Exception:
            continue
        if not isinstance(obj, dict):
            continue

        if not started_at:
            started_at = obj.get("timestamp") or obj.get("created_at")

        if agent == "codex":
            t = obj.get("type")
            p = obj.get("payload") if isinstance(obj.get("payload"), dict) else {}
            if t == "session_meta":
                session_uuid = p.get("session_id") or p.get("id") or session_uuid
                cwd = p.get("cwd") or cwd
                started_at = p.get("timestamp") or started_at
                if isinstance(p.get("git"), dict):
                    git_branch = p["git"].get("branch")
            elif t == "turn_context":
                model = p.get("model") or model
                cwd = p.get("cwd") or cwd
            elif t == "response_item" and p.get("type") == "message" and p.get("role") == "user" and not first_user_text:
                txt = _extract_codex_text(p.get("content"))
                if txt and not _is_boilerplate_user_msg(txt):
                    first_user_text = _extract_prompt_summary(txt, 90)
        elif agent == "claude":
            t = obj.get("type")
            session_uuid = obj.get("sessionId") or session_uuid
            cwd = obj.get("cwd") or cwd
            git_branch = obj.get("gitBranch") or git_branch
            if t == "user" and not first_user_text:
                msg = obj.get("message") if isinstance(obj.get("message"), dict) else {}
                txt = _extract_claude_text(msg.get("content"))
                if txt.strip():
                    first_user_text = _extract_prompt_summary(txt, 90)
            elif t == "assistant" and not model:
                msg = obj.get("message") if isinstance(obj.get("message"), dict) else {}
                model = msg.get("model") or model
        elif agent == "antigravity":
            t = obj.get("type")
            if t == "USER_INPUT" and not first_user_text:
                first_user_text = _extract_prompt_summary(str(obj.get("content") or ""), 90)
            elif t == "PLANNER_RESPONSE" and not model:
                model = obj.get("model") or model

    index_title = codex_titles.get(session_uuid or "") if agent == "codex" else None
    if index_title:
        title = index_title
    elif first_user_text:
        title = first_user_text
    elif agent == "claude":
        parent = os.path.basename(os.path.dirname(file_path))
        title = parent or bname

    # Derive project label from cwd or parent folder
    project = os.path.basename(cwd.rstrip("/")) if cwd else None
    if not project and agent == "claude":
        parent = os.path.basename(os.path.dirname(file_path))
        if parent.startswith("-"):
            project = parent.split("-")[-1] or parent

    meta = {
        "id": sid,
        "agent": agent,
        "title": title,
        "indexTitle": index_title,
        "project": project,
        "cwd": cwd,
        "gitBranch": git_branch,
        "model": model,
        "sessionId": session_uuid,
        "fileName": bname,
        "filePath": file_path,
        "fileSize": st.st_size,
        "mtimeMs": int(st.st_mtime * 1000),
        "startedAt": started_at,
        "isDemo": False,
        "isUploaded": False,
    }
    _META_CACHE[file_path] = (st.st_mtime_ns, st.st_size, meta)
    return meta


def discover_sessions() -> list[dict[str, Any]]:
    _SESSION_PATH_MAP.clear()
    codex_titles = _load_codex_index()
    items: list[dict[str, Any]] = []

    # 1. Codex sessions
    for root in CODEX_ROOTS:
        if not os.path.isdir(root):
            continue
        for dirpath, _, filenames in os.walk(root):
            for fn in filenames:
                if fn.endswith(".jsonl") or fn.endswith(".jsonl.zst"):
                    fpath = os.path.realpath(os.path.join(dirpath, fn))
                    meta = _extract_session_meta(fpath, "codex", codex_titles)
                    if meta:
                        _SESSION_PATH_MAP[meta["id"]] = (fpath, meta.get("indexTitle"))
                        items.append(meta)

    # 2. Claude Code sessions
    if os.path.isdir(CLAUDE_ROOT):
        for dirpath, _, filenames in os.walk(CLAUDE_ROOT):
            for fn in filenames:
                if fn.endswith(".jsonl"):
                    fpath = os.path.realpath(os.path.join(dirpath, fn))
                    meta = _extract_session_meta(fpath, "claude", codex_titles)
                    if meta:
                        _SESSION_PATH_MAP[meta["id"]] = (fpath, None)
                        items.append(meta)

    # 3. Antigravity transcripts (skip unreadable directories gracefully)
    if os.path.isdir(ANTIGRAVITY_ROOT):
        try:
            entries = os.listdir(ANTIGRAVITY_ROOT)
        except OSError:
            entries = []
        for entry in entries:
            cand = os.path.join(ANTIGRAVITY_ROOT, entry, ".system_generated", "logs", "transcript.jsonl")
            try:
                if os.path.isfile(cand):
                    fpath = os.path.realpath(cand)
                    meta = _extract_session_meta(fpath, "antigravity", codex_titles)
                    if meta:
                        meta["project"] = meta.get("project") or f"conv-{entry[:8]}"
                        _SESSION_PATH_MAP[meta["id"]] = (fpath, None)
                        items.append(meta)
            except OSError:
                continue

    # Sort local sessions newest first
    items.sort(key=lambda x: x.get("mtimeMs", 0), reverse=True)

    # Append uploaded & built-in demos
    now_ms = int(time.time() * 1000)
    uploaded_items = [
        trajectory_to_session_meta(traj, is_uploaded=True, mtime_ms=now_ms)
        for traj in _UPLOADED.values()
    ]
    demo_items = [
        trajectory_to_session_meta(traj, is_demo=True, mtime_ms=0)
        for traj in _DEMOS.values()
    ]

    return uploaded_items + items + demo_items


def get_trajectory_by_id(traj_id: str) -> dict[str, Any] | None:
    if traj_id in _DEMOS:
        return _DEMOS[traj_id]
    if traj_id in _UPLOADED:
        return _UPLOADED[traj_id]
    if traj_id not in _SESSION_PATH_MAP:
        discover_sessions()
    entry = _SESSION_PATH_MAP.get(traj_id)
    if not entry:
        return None
    fpath, index_title = entry
    try:
        st = os.stat(fpath)
    except OSError:
        return None

    cached = _TRAJ_CACHE.get(traj_id)
    if cached and cached[0] == st.st_mtime_ns and cached[1] == st.st_size:
        _TRAJ_CACHE.move_to_end(traj_id)
        return cached[2]

    traj = parse_trajectory_file(fpath, traj_id, index_title=index_title)
    _TRAJ_CACHE[traj_id] = (st.st_mtime_ns, st.st_size, traj)
    if len(_TRAJ_CACHE) > _MAX_TRAJ_CACHE:
        _TRAJ_CACHE.popitem(last=False)
    return traj


def handle_upload_payload(filename: str, raw_bytes: bytes) -> dict[str, Any]:
    safe_name = os.path.basename(filename or "uploaded.jsonl")
    if safe_name.endswith(".zst"):
        zstd_bin = "/opt/homebrew/bin/zstd" if os.path.exists("/opt/homebrew/bin/zstd") else "zstd"
        text = subprocess.check_output([zstd_bin, "-dc"], input=raw_bytes).decode("utf-8", errors="replace")
    else:
        text = raw_bytes.decode("utf-8", errors="replace")

    uid = "upload:" + hashlib.sha1(f"{safe_name}:{time.time_ns()}".encode()).hexdigest()[:12]
    traj = parse_text_payload(safe_name, text, len(raw_bytes), uid)
    _UPLOADED[uid] = traj
    return traj


def _parse_host_header(host_header: str) -> tuple[str | None, int | None]:
    raw = (host_header or "").strip()
    if not raw or any(ch in raw for ch in (" ", "\t", "\r", "\n", "/", "\\", "@", "?", "#")):
        return None, None
    try:
        parsed = urllib.parse.urlsplit(f"http://{raw}")
        if parsed.username is not None or parsed.password is not None:
            return None, None
        if parsed.path or parsed.query or parsed.fragment:
            return None, None
        port = parsed.port
    except ValueError:
        return None, None
    return (parsed.hostname.lower() if parsed.hostname else None), port


def _is_loopback_bind(bind_host: str) -> bool:
    return (bind_host or "").strip().lower() in LOOPBACK_HOSTS


def _is_request_host_origin_allowed(
    host_header: str | None,
    origin_header: str | None,
    bind_host: str,
    server_port: int,
) -> bool:
    """Block DNS rebinding and cross-origin requests when bound to loopback."""
    if not _is_loopback_bind(bind_host):
        return True

    hostname, host_port = _parse_host_header(host_header or "")
    if hostname not in LOOPBACK_HOSTS:
        return False

    if origin_header is not None:
        raw_origin = origin_header.strip()
        if not raw_origin or raw_origin.lower() == "null":
            return False
        try:
            parsed = urllib.parse.urlsplit(raw_origin)
            if parsed.scheme not in ("http", "https"):
                return False
            origin_host = parsed.hostname.lower() if parsed.hostname else None
            if origin_host not in LOOPBACK_HOSTS:
                return False
            origin_port = parsed.port
            if origin_port is None:
                origin_port = 443 if parsed.scheme == "https" else 80
            expected_port = host_port if host_port is not None else server_port
            if origin_port != expected_port:
                return False
        except ValueError:
            return False

    return True


class TrajectoryHandler(BaseHTTPRequestHandler):
    server_version = "TraceLens/1.0"

    def log_message(self, format: str, *args: Any) -> None:
        # Quiet clean access logging
        pass

    def _send_json(self, data: Any, status: int = 200) -> None:
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _send_error_json(self, status: int, msg: str) -> None:
        self._send_json({"error": msg}, status=status)

    def _check_local_access(self) -> bool:
        addr = getattr(self.server, "server_address", ("127.0.0.1", 8765))
        bind_host = str(addr[0]) if len(addr) >= 1 else "127.0.0.1"
        server_port = int(addr[1]) if len(addr) >= 2 else 8765
        ok = _is_request_host_origin_allowed(
            self.headers.get("Host"),
            self.headers.get("Origin"),
            bind_host,
            server_port,
        )
        if not ok:
            self._send_error_json(HTTPStatus.FORBIDDEN, "Forbidden: invalid Host or Origin header")
        return ok

    def do_GET(self) -> None:
        if not self._check_local_access():
            return
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        if path == "/api/health":
            self._send_json({"ok": True})
            return

        if path == "/api/sessions":
            sessions = discover_sessions()
            self._send_json({"sessions": sessions, "count": len(sessions)})
            return

        if path == "/api/trajectory":
            tid = (qs.get("id") or [""])[0]
            if not tid:
                self._send_error_json(400, "Missing id query parameter")
                return
            try:
                traj = get_trajectory_by_id(tid)
            except Exception as exc:
                self._send_error_json(500, f"Failed to parse trajectory: {exc}")
                return
            if traj is None:
                self._send_error_json(404, "Trajectory not found")
                return
            self._send_json(traj)
            return

        # Serve static frontend
        rel = "index.html" if path == "/" else path.lstrip("/")
        target = os.path.realpath(os.path.join(STATIC_DIR, rel))
        if not target.startswith(os.path.realpath(STATIC_DIR) + os.sep) and target != os.path.realpath(STATIC_DIR):
            self.send_error(HTTPStatus.FORBIDDEN)
            return
        if not os.path.isfile(target):
            self.send_error(HTTPStatus.NOT_FOUND)
            return

        ctype, _ = mimetypes.guess_type(target)
        with open(target, "rb") as f:
            data = f.read()
        self.send_response(200)
        self.send_header("Content-Type", (ctype or "application/octet-stream") + ("; charset=utf-8" if (ctype or "").startswith("text/") or ctype == "application/javascript" else ""))
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self) -> None:
        if not self._check_local_access():
            return
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path != "/api/upload":
            self._send_error_json(404, "Unknown endpoint")
            return
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > 64 * 1024 * 1024:
            self._send_error_json(400, "Invalid upload size (max 64MB)")
            return
        raw_body = self.rfile.read(length)
        try:
            payload = json.loads(raw_body.decode("utf-8"))
            filename = str(payload.get("filename") or "uploaded.jsonl")
            if "contentBase64" in payload:
                file_bytes = base64.b64decode(payload["contentBase64"])
            else:
                file_bytes = str(payload.get("content") or "").encode("utf-8")
            traj = handle_upload_payload(filename, file_bytes)
            self._send_json({"id": traj["id"], "trajectory": traj})
        except Exception as exc:
            self._send_error_json(400, f"Upload parse error: {exc}")


def main() -> None:
    parser = argparse.ArgumentParser(description="TraceLens — Agent Trajectory Viewer")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8765")))
    args = parser.parse_args()

    httpd = ThreadingHTTPServer((args.host, args.port), TrajectoryHandler)
    print(f"TraceLens listening at http://{args.host}:{args.port}", flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
