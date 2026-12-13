"""Unified trajectory parsers for Codex, Claude Code, Antigravity, and generic agent JSONL logs."""

from __future__ import annotations

import datetime as _dt
import json
import os
import re
import subprocess
from typing import Any

MAX_TEXT_PREVIEW = 120
MAX_CONTENT_CHARS = 80_000


def _truncate_str(text: str, limit: int = MAX_CONTENT_CHARS) -> tuple[str, bool]:
    if len(text) <= limit:
        return text, False
    return text[:limit] + f"\n\n... [truncated {len(text) - limit:,} chars]", True


def _sanitize_raw(obj: Any) -> Any:
    """Keep raw event inspectable without multi-KB encrypted ciphertexts."""
    if isinstance(obj, dict):
        out: dict[str, Any] = {}
        for k, v in obj.items():
            if k == "encrypted_content" and isinstance(v, str) and len(v) > 64:
                out[k] = f"<encrypted:{len(v)} chars>"
            elif isinstance(v, str) and len(v) > 20_000:
                out[k] = v[:20_000] + f"... [+{len(v) - 20_000} chars]"
            else:
                out[k] = _sanitize_raw(v)
        return out
    if isinstance(obj, list):
        return [_sanitize_raw(x) for x in obj[:200]]
    return obj


def _parse_iso_ms(ts: Any) -> int | None:
    if ts is None:
        return None
    if isinstance(ts, (int, float)):
        # Heuristic: seconds vs milliseconds
        return int(ts * 1000) if ts < 1e12 else int(ts)
    if not isinstance(ts, str) or not ts.strip():
        return None
    s = ts.strip()
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
    try:
        dt = _dt.datetime.fromisoformat(s)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=_dt.timezone.utc)
        return int(dt.timestamp() * 1000)
    except ValueError:
        return None


def _ms_to_iso(ms: int | None) -> str | None:
    if ms is None:
        return None
    return _dt.datetime.fromtimestamp(ms / 1000.0, tz=_dt.timezone.utc).isoformat().replace("+00:00", "Z")


_BOILERPLATE_TAG_RE = re.compile(
    r"<(environment_context|permissions instructions|INSTRUCTIONS|skills_instructions|collaboration_mode|"
    r"permission_profile|ADDITIONAL_METADATA|USER_SETTINGS_CHANGE|system-reminder|app-context|"
    r"external_codex_apps_open_page|codex_apps_client_time_context|codex_apps_open_page_instructions)>"
    r"[\s\S]*?</\1>",
    re.IGNORECASE,
)


def _clean_preview(text: str, limit: int = MAX_TEXT_PREVIEW) -> str:
    if not text:
        return ""
    single = re.sub(r"\s+", " ", text).strip()
    if len(single) <= limit:
        return single
    return single[: limit - 1] + "…"


def _extract_prompt_summary(text: str, limit: int = MAX_TEXT_PREVIEW) -> str:
    if not text:
        return ""
    m_req = re.search(r"<USER_REQUEST>\s*([\s\S]*?)\s*</USER_REQUEST>", text)
    if m_req:
        cleaned = m_req.group(1)
    else:
        cleaned = _BOILERPLATE_TAG_RE.sub(" ", text)
        stripped = re.sub(r"^\s*#\s*AGENTS\.md instructions\s*", "", cleaned).strip()
        if stripped:
            cleaned = stripped
        m_cmd = re.search(r"<command-name>\s*([^<]+?)\s*</command-name>", cleaned)
        if m_cmd:
            cleaned = m_cmd.group(1)
    cleaned = re.sub(r"@\[(?:plugin|skill|mcp|file):([^\]]+)\]", r"@\1", cleaned)
    cleaned = re.sub(r"</?[A-Za-z][A-Za-z0-9_:-]*>", " ", cleaned)
    res = _clean_preview(cleaned, limit)
    if res:
        return res
    tags = re.findall(r"<([A-Za-z][A-Za-z0-9_:-]*(?:\s+instructions)?)>", text)
    if tags:
        uniq = list(dict.fromkeys(tags))[:4]
        return _clean_preview("[" + ", ".join(uniq) + "]", limit)
    return _clean_preview(text, limit)


def _is_boilerplate_user_msg(text: str) -> bool:
    s = (text or "").lstrip()
    if s.startswith("<environment_context>") or s.startswith("<permissions"):
        return True
    stripped = _BOILERPLATE_TAG_RE.sub(" ", s)
    stripped = re.sub(r"^\s*#\s*AGENTS\.md instructions\s*", "", stripped).strip()
    return not bool(stripped)


def _extract_codex_text(content: Any) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, dict):
                t = item.get("text") or item.get("content") or item.get("output_text")
                if isinstance(t, str) and t:
                    parts.append(t)
            elif isinstance(item, str):
                parts.append(item)
        return "\n".join(parts)
    if isinstance(content, dict):
        return json.dumps(content, ensure_ascii=False, indent=2)
    return str(content or "")


def _extract_claude_text(content: Any) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, dict):
                if item.get("type") == "text" and isinstance(item.get("text"), str):
                    parts.append(item["text"])
                elif isinstance(item.get("content"), str):
                    parts.append(item["content"])
                elif isinstance(item.get("text"), str):
                    parts.append(item["text"])
            elif isinstance(item, str):
                parts.append(item)
        return "\n".join(parts)
    if isinstance(content, dict):
        return json.dumps(content, ensure_ascii=False, indent=2)
    return str(content or "")


def _maybe_parse_json(val: Any) -> Any:
    if isinstance(val, str):
        s = val.strip()
        if (s.startswith("{") and s.endswith("}")) or (s.startswith("[") and s.endswith("]")):
            try:
                return json.loads(s)
            except Exception:
                return val
    return val


def _summarize_tool_input(name: str, inp: Any) -> str:
    parsed = _maybe_parse_json(inp)
    if isinstance(parsed, dict):
        for key in ("cmd", "command", "file_path", "path", "TargetFile", "Path", "pattern", "query", "url", "CommandLine", "Description", "description"):
            val = parsed.get(key)
            if isinstance(val, str) and val.strip():
                return _clean_preview(val, 90)
        if "search_query" in parsed and isinstance(parsed["search_query"], list) and parsed["search_query"]:
            first = parsed["search_query"][0]
            if isinstance(first, dict) and first.get("q"):
                return _clean_preview(str(first["q"]), 90)
        # Fallback: first scalar value
        for k, v in parsed.items():
            if isinstance(v, (str, int, float)) and str(v).strip():
                return _clean_preview(f"{k}: {v}", 90)
    if isinstance(parsed, str):
        first_line = parsed.strip().splitlines()[0] if parsed.strip() else ""
        return _clean_preview(first_line, 90)
    return _clean_preview(str(name), 90)


def _detect_diff(name: str, inp: Any, out: Any) -> str | None:
    lname = (name or "").lower()
    if isinstance(inp, str) and ("*** Begin Patch" in inp or ("@@" in inp and ("--- " in inp or "+++ " in inp))):
        return inp
    if isinstance(inp, dict):
        if "old_string" in inp and "new_string" in inp:
            old_lines = str(inp.get("old_string", "")).splitlines()
            new_lines = str(inp.get("new_string", "")).splitlines()
            path = inp.get("file_path") or inp.get("path") or "file"
            diff_lines = [f"--- a/{path}", f"+++ b/{path}", "@@ edit @@"]
            diff_lines.extend(f"-{l}" for l in old_lines)
            diff_lines.extend(f"+{l}" for l in new_lines)
            return "\n".join(diff_lines)
        if "Replacement" in inp and "Target" in inp:
            path = inp.get("Path") or "file"
            diff_lines = [f"--- a/{path}", f"+++ b/{path}", "@@ edit @@"]
            diff_lines.extend(f"-{l}" for l in str(inp["Target"]).splitlines())
            diff_lines.extend(f"+{l}" for l in str(inp["Replacement"]).splitlines())
            return "\n".join(diff_lines)
        if "patch" in inp and isinstance(inp["patch"], str):
            return inp["patch"]
    if "patch" in lname and isinstance(inp, str):
        return inp
    return None


def _is_error_output(out: Any, explicit_err: bool = False) -> bool:
    if explicit_err:
        return True
    if isinstance(out, dict):
        if out.get("is_error") or out.get("error"):
            return True
        exit_code = out.get("exit_code")
        if isinstance(exit_code, int) and exit_code != 0:
            return True
    if isinstance(out, str):
        low = out[:500].lower()
        if low.startswith("error:") or "exit code: 1" in low or "command exited with code 1" in low:
            return True
        if '"exit_code":' in low:
            m = re.search(r'"exit_code"\s*:\s*(-?\d+)', low)
            if m and int(m.group(1)) != 0:
                return True
    return False


def read_jsonl_lines(file_path: str) -> list[tuple[int, dict[str, Any]]]:
    """Read .jsonl or .jsonl.zst into (1-based line_no, parsed dict) tuples."""
    if file_path.endswith(".zst"):
        zstd_bin = "/opt/homebrew/bin/zstd" if os.path.exists("/opt/homebrew/bin/zstd") else "zstd"
        raw = subprocess.check_output([zstd_bin, "-dc", file_path]).decode("utf-8", errors="replace")
        lines = raw.splitlines()
    else:
        with open(file_path, "r", encoding="utf-8", errors="replace") as f:
            lines = f.read().splitlines()
    return parse_jsonl_text(lines)


def parse_jsonl_text(lines: list[str]) -> list[tuple[int, dict[str, Any]]]:
    records: list[tuple[int, dict[str, Any]]] = []
    for idx, line in enumerate(lines, start=1):
        s = line.strip()
        if not s:
            continue
        try:
            obj = json.loads(s)
            if isinstance(obj, dict):
                records.append((idx, obj))
        except json.JSONDecodeError:
            continue
    return records


def detect_agent_format(records: list[tuple[int, dict[str, Any]]]) -> str:
    for _, obj in records[:30]:
        t = obj.get("type")
        if t in ("session_meta", "response_item", "turn_context", "event_msg", "token_usage_record"):
            return "codex"
        if t in ("USER_INPUT", "PLANNER_RESPONSE", "GENERIC") and "step_index" in obj:
            return "antigravity"
        if t in ("user", "assistant", "system", "attachment", "cost-state", "permission-mode", "file-history-snapshot"):
            return "claude"
    return "generic"


def _empty_tokens() -> dict[str, int]:
    return {"input": 0, "cached": 0, "cacheCreation": 0, "output": 0, "reasoning": 0, "total": 0}


def _finalize_trajectory(
    traj_id: str,
    agent: str,
    title: str,
    file_path: str,
    file_size: int,
    meta: dict[str, Any],
    turns: list[dict[str, Any]],
    cost_usd: float | None = None,
    context_window: int | None = None,
) -> dict[str, Any]:
    tool_counts: dict[str, dict[str, int]] = {}
    event_types: dict[str, int] = {}
    total_tokens = _empty_tokens()
    total_steps = 0
    total_tools = 0
    total_errors = 0
    total_subagent = 0
    total_thinking = 0
    models: list[str] = []
    seen_models: set[str] = set()
    agent_stats: dict[str, dict[str, Any]] = {}

    def _bump_agent(name: str, direction: str) -> None:
        if not name:
            return
        if name not in agent_stats:
            agent_stats[name] = {"id": name, "label": name.split("/")[-1] or name, "sent": 0, "received": 0}
        agent_stats[name][direction] += 1

    all_ts: list[int] = []

    for t_idx, turn in enumerate(turns):
        turn["index"] = t_idx
        turn["id"] = f"turn-{t_idx}"
        turn_tokens = turn.get("tokens") or _empty_tokens()
        # Accumulate turn tokens if not already rolled up at trajectory level
        for k in total_tokens:
            total_tokens[k] += int(turn_tokens.get(k, 0) or 0)

        m = turn.get("model")
        if m and m not in seen_models:
            seen_models.add(m)
            models.append(m)

        turn_ts: list[int] = []
        s_ms = _parse_iso_ms(turn.get("startedAt"))
        e_ms = _parse_iso_ms(turn.get("endedAt"))
        if s_ms is not None:
            turn_ts.append(s_ms)
        if e_ms is not None:
            turn_ts.append(e_ms)

        for s_idx, step in enumerate(turn.get("steps", [])):
            step["turnIndex"] = t_idx
            step["index"] = total_steps
            step["id"] = f"step-{total_steps}"
            total_steps += 1

            kind = step.get("kind", "system")
            event_types[kind] = event_types.get(kind, 0) + 1

            ts_ms = _parse_iso_ms(step.get("timestamp"))
            if ts_ms is not None:
                turn_ts.append(ts_ms)
                all_ts.append(ts_ms)

            if kind == "thinking":
                total_thinking += 1
            elif kind == "subagent":
                total_subagent += 1
                _bump_agent(step.get("actor", ""), "sent")
                _bump_agent(step.get("recipient", ""), "received")
            elif kind == "tool" and step.get("tool"):
                total_tools += 1
                tname = step["tool"].get("name") or "unknown"
                entry = tool_counts.setdefault(tname, {"name": tname, "count": 0, "errors": 0})
                entry["count"] += 1
                if step.get("isError"):
                    entry["errors"] += 1

            if step.get("isError"):
                total_errors += 1

        if turn_ts:
            if not turn.get("startedAt"):
                turn["startedAt"] = _ms_to_iso(min(turn_ts))
            if not turn.get("endedAt"):
                turn["endedAt"] = _ms_to_iso(max(turn_ts))
            if turn.get("durationMs") is None:
                turn["durationMs"] = max(0, max(turn_ts) - min(turn_ts))
            all_ts.extend(turn_ts)

        if not turn.get("title"):
            user_steps = [st for st in turn.get("steps", []) if st.get("kind") == "user" and st.get("content")]
            chosen = next((st for st in user_steps if not _is_boilerplate_user_msg(st["content"])), user_steps[0] if user_steps else None)
            if chosen:
                turn["title"] = _extract_prompt_summary(chosen["content"], 80)
            if not turn.get("title"):
                turn["title"] = f"Turn {t_idx + 1}"

        if context_window and turn_tokens.get("input"):
            ctx_used = turn_tokens.get("input", 0) + turn_tokens.get("cached", 0) + turn_tokens.get("cacheCreation", 0)
            turn["contextUtilization"] = round(min(1.0, ctx_used / context_window), 4)

    if meta.get("model") and meta["model"] not in seen_models:
        models.insert(0, meta["model"])

    # If total tokens computed from thread_token_usage override exists, prefer explicit thread total if larger
    if meta.get("overrideTotalTokens"):
        ov = meta["overrideTotalTokens"]
        if ov.get("total", 0) >= total_tokens.get("total", 0):
            total_tokens = ov

    started_at = meta.get("startedAt") or (_ms_to_iso(min(all_ts)) if all_ts else None)
    ended_at = _ms_to_iso(max(all_ts)) if all_ts else started_at
    s_ms = _parse_iso_ms(started_at)
    e_ms = _parse_iso_ms(ended_at)
    duration_ms = max(0, e_ms - s_ms) if (s_ms is not None and e_ms is not None) else None

    tool_breakdown = sorted(tool_counts.values(), key=lambda x: (-x["count"], x["name"]))

    return {
        "id": traj_id,
        "agent": agent,
        "title": title or meta.get("title") or "Untitled Session",
        "filePath": file_path,
        "fileSize": file_size,
        "sessionId": meta.get("sessionId"),
        "model": meta.get("model") or (models[0] if models else None),
        "models": models,
        "cwd": meta.get("cwd"),
        "gitBranch": meta.get("gitBranch"),
        "cliVersion": meta.get("cliVersion"),
        "startedAt": started_at,
        "endedAt": ended_at,
        "durationMs": duration_ms,
        "summary": {
            "turnCount": len(turns),
            "stepCount": total_steps,
            "toolCallCount": total_tools,
            "errorCount": total_errors,
            "subagentMessageCount": total_subagent,
            "thinkingCount": total_thinking,
            "totalTokens": total_tokens,
            "contextWindow": context_window,
            "costUSD": cost_usd,
            "toolBreakdown": tool_breakdown,
            "eventTypes": event_types,
        },
        "turns": turns,
        "agents": sorted(agent_stats.values(), key=lambda a: -(a["sent"] + a["received"])),
    }


def parse_codex_records(
    records: list[tuple[int, dict[str, Any]]],
    traj_id: str,
    file_path: str,
    file_size: int,
    index_title: str | None = None,
) -> dict[str, Any]:
    meta: dict[str, Any] = {}
    turns: list[dict[str, Any]] = []
    current_turn: dict[str, Any] | None = None
    pending_calls: dict[str, dict[str, Any]] = {}
    context_window: int | None = None
    latest_thread_tokens: dict[str, int] | None = None
    seen_first_user_title: str | None = None

    def ensure_turn(ts: str | None = None, turn_id: str | None = None) -> dict[str, Any]:
        nonlocal current_turn
        if current_turn is None:
            current_turn = {
                "turnId": turn_id,
                "startedAt": ts,
                "endedAt": ts,
                "model": meta.get("model"),
                "tokens": _empty_tokens(),
                "steps": [],
            }
            turns.append(current_turn)
        return current_turn

    for line_no, obj in records:
        rec_type = obj.get("type")
        ts = obj.get("timestamp")
        payload = obj.get("payload") if isinstance(obj.get("payload"), dict) else {}

        if rec_type == "session_meta":
            meta["sessionId"] = payload.get("session_id") or payload.get("id")
            meta["cwd"] = payload.get("cwd")
            meta["cliVersion"] = payload.get("cli_version")
            meta["startedAt"] = payload.get("timestamp") or ts
            if isinstance(payload.get("git"), dict):
                meta["gitBranch"] = payload["git"].get("branch")
            cw = payload.get("context_window")
            if isinstance(cw, (int, float)):
                context_window = int(cw)
            elif isinstance(cw, dict) and isinstance(cw.get("max_tokens"), (int, float)):
                context_window = int(cw["max_tokens"])
            continue

        if rec_type == "turn_context":
            turn = ensure_turn(ts, payload.get("turn_id"))
            if payload.get("model"):
                turn["model"] = payload["model"]
                if not meta.get("model"):
                    meta["model"] = payload["model"]
            if payload.get("effort"):
                turn["effort"] = payload["effort"]
            if payload.get("cwd") and not meta.get("cwd"):
                meta["cwd"] = payload["cwd"]
            continue

        if rec_type == "token_usage_record":
            turn_tok = payload.get("turn_token_usage")
            if isinstance(turn_tok, dict) and current_turn is not None:
                current_turn["tokens"] = {
                    "input": int(turn_tok.get("input_tokens", 0) or 0),
                    "cached": int(turn_tok.get("cached_input_tokens", 0) or 0),
                    "cacheCreation": int(turn_tok.get("cache_write_input_tokens", 0) or 0),
                    "output": int(turn_tok.get("output_tokens", 0) or 0),
                    "reasoning": int(turn_tok.get("reasoning_output_tokens", 0) or 0),
                    "total": int(turn_tok.get("total_tokens", 0) or 0),
                }
            thread_tok = payload.get("thread_token_usage")
            if isinstance(thread_tok, dict):
                latest_thread_tokens = {
                    "input": int(thread_tok.get("input_tokens", 0) or 0),
                    "cached": int(thread_tok.get("cached_input_tokens", 0) or 0),
                    "cacheCreation": int(thread_tok.get("cache_write_input_tokens", 0) or 0),
                    "output": int(thread_tok.get("output_tokens", 0) or 0),
                    "reasoning": int(thread_tok.get("reasoning_output_tokens", 0) or 0),
                    "total": int(thread_tok.get("total_tokens", 0) or 0),
                }
            continue

        if rec_type == "event_msg":
            ptype = payload.get("type")
            if ptype == "task_started":
                mcw = payload.get("model_context_window")
                if isinstance(mcw, (int, float)):
                    context_window = int(mcw)
                # Start a fresh turn if current turn already has steps
                if current_turn is None or current_turn["steps"]:
                    current_turn = {
                        "turnId": payload.get("turn_id"),
                        "startedAt": ts,
                        "endedAt": None,
                        "model": meta.get("model"),
                        "tokens": _empty_tokens(),
                        "steps": [],
                    }
                    turns.append(current_turn)
                else:
                    current_turn["turnId"] = payload.get("turn_id")
                    current_turn["startedAt"] = current_turn["startedAt"] or ts
            elif ptype == "task_complete":
                turn = ensure_turn(ts, payload.get("turn_id"))
                turn["endedAt"] = ts
                if payload.get("duration_ms") is not None:
                    turn["durationMs"] = payload["duration_ms"]
                if payload.get("time_to_first_token_ms") is not None:
                    turn["ttftMs"] = payload["time_to_first_token_ms"]
            elif ptype == "turn_aborted":
                turn = ensure_turn(ts, payload.get("turn_id"))
                reason = payload.get("reason") or "aborted"
                turn["steps"].append({
                    "line": line_no,
                    "lines": [line_no],
                    "timestamp": ts,
                    "kind": "aborted",
                    "actor": "system",
                    "title": f"Turn Aborted ({reason})",
                    "summary": str(reason),
                    "content": f"Turn aborted: {reason}",
                    "isError": True,
                    "raw": [_sanitize_raw(obj)],
                })
            elif ptype == "token_count":
                info = payload.get("info") if isinstance(payload.get("info"), dict) else {}
                mcw = info.get("model_context_window")
                if isinstance(mcw, (int, float)):
                    context_window = int(mcw)
                tot = info.get("total_token_usage")
                if isinstance(tot, dict) and latest_thread_tokens is None:
                    latest_thread_tokens = {
                        "input": int(tot.get("input_tokens", 0) or 0),
                        "cached": int(tot.get("cached_input_tokens", 0) or 0),
                        "cacheCreation": int(tot.get("cache_write_input_tokens", 0) or 0),
                        "output": int(tot.get("output_tokens", 0) or 0),
                        "reasoning": int(tot.get("reasoning_output_tokens", 0) or 0),
                        "total": int(tot.get("total_tokens", 0) or 0),
                    }
            continue

        if rec_type == "response_item":
            ptype = payload.get("type")
            turn = ensure_turn(ts)

            if ptype == "message":
                role = payload.get("role") or "assistant"
                text = _extract_codex_text(payload.get("content"))
                trimmed, _ = _truncate_str(text)
                if role == "developer":
                    kind = "system"
                    title = "Developer / System Context"
                elif role == "user":
                    kind = "user"
                    title = "User Prompt"
                    # Ignore injected system environment XML blocks if purely boilerplate when picking session title
                    if not seen_first_user_title and not _is_boilerplate_user_msg(text):
                        seen_first_user_title = _extract_prompt_summary(text, 80)
                    # If a new real user prompt arrives inside an already-populated turn without task_started
                    if turn["steps"] and any(s["kind"] == "assistant" for s in turn["steps"]) and not text.lstrip().startswith("<"):
                        current_turn = {
                            "turnId": None,
                            "startedAt": ts,
                            "endedAt": None,
                            "model": turn.get("model") or meta.get("model"),
                            "tokens": _empty_tokens(),
                            "steps": [],
                        }
                        turns.append(current_turn)
                        turn = current_turn
                else:
                    kind = "assistant"
                    title = "Assistant Response"

                turn["steps"].append({
                    "line": line_no,
                    "lines": [line_no],
                    "timestamp": ts,
                    "kind": kind,
                    "actor": role,
                    "title": title,
                    "summary": _extract_prompt_summary(trimmed) if kind in ("user", "system") else _clean_preview(trimmed),
                    "content": trimmed,
                    "isError": False,
                    "raw": [_sanitize_raw(obj)],
                })

            elif ptype == "reasoning":
                summary_items = payload.get("summary") or []
                texts = [s.get("text", "") for s in summary_items if isinstance(s, dict) and s.get("text")]
                text = "\n\n".join(texts)
                encrypted = bool(payload.get("encrypted_content")) and not text
                display = text if text else "(Encrypted reasoning trace — no public summary emitted)"
                turn["steps"].append({
                    "line": line_no,
                    "lines": [line_no],
                    "timestamp": ts,
                    "kind": "thinking",
                    "actor": "assistant",
                    "title": "Reasoning" if text else "Encrypted Reasoning",
                    "summary": _clean_preview(display),
                    "content": display,
                    "encrypted": encrypted,
                    "isError": False,
                    "raw": [_sanitize_raw(obj)],
                })

            elif ptype in ("function_call", "custom_tool_call"):
                call_id = payload.get("call_id") or payload.get("id") or f"line-{line_no}"
                tname = payload.get("name") or "tool"
                ns = payload.get("namespace")
                raw_input = payload.get("arguments") if ptype == "function_call" else payload.get("input")
                parsed_input = _maybe_parse_json(raw_input)
                diff = _detect_diff(tname, parsed_input, None)
                step = {
                    "line": line_no,
                    "lines": [line_no],
                    "timestamp": ts,
                    "kind": "tool",
                    "actor": "assistant",
                    "title": f"{ns}.{tname}" if ns else tname,
                    "summary": _summarize_tool_input(tname, parsed_input),
                    "content": "",
                    "isError": False,
                    "tool": {
                        "callId": call_id,
                        "name": tname,
                        "namespace": ns,
                        "status": payload.get("status") or "pending",
                        "input": parsed_input if isinstance(parsed_input, (dict, list)) else str(raw_input or ""),
                        "output": None,
                        "diff": diff,
                    },
                    "raw": [_sanitize_raw(obj)],
                }
                pending_calls[call_id] = step
                turn["steps"].append(step)

            elif ptype in ("function_call_output", "custom_tool_call_output"):
                call_id = payload.get("call_id") or payload.get("id")
                raw_out = payload.get("output")
                parsed_out = _maybe_parse_json(raw_out)
                is_err = _is_error_output(parsed_out)
                if isinstance(parsed_out, str):
                    out_val, _ = _truncate_str(parsed_out)
                elif isinstance(parsed_out, (dict, list)):
                    s_out = json.dumps(parsed_out, ensure_ascii=False, indent=2)
                    if len(s_out) > MAX_CONTENT_CHARS:
                        out_val = s_out[:MAX_CONTENT_CHARS] + "\n... [truncated]"
                    else:
                        out_val = parsed_out
                else:
                    out_val = str(parsed_out or "")

                if call_id and call_id in pending_calls:
                    step = pending_calls[call_id]
                    step["lines"].append(line_no)
                    step["raw"].append(_sanitize_raw(obj))
                    step["tool"]["output"] = out_val
                    step["tool"]["status"] = "error" if is_err else "completed"
                    step["isError"] = is_err
                    start_ms = _parse_iso_ms(step.get("timestamp"))
                    end_ms = _parse_iso_ms(ts)
                    if start_ms is not None and end_ms is not None:
                        step["durationMs"] = max(0, end_ms - start_ms)
                else:
                    turn["steps"].append({
                        "line": line_no,
                        "lines": [line_no],
                        "timestamp": ts,
                        "kind": "tool",
                        "actor": "tool",
                        "title": f"Orphan Tool Output ({call_id or 'unknown'})",
                        "summary": _clean_preview(str(out_val)),
                        "content": "",
                        "isError": is_err,
                        "tool": {
                            "callId": call_id,
                            "name": "tool_output",
                            "status": "error" if is_err else "completed",
                            "input": None,
                            "output": out_val,
                            "diff": None,
                        },
                        "raw": [_sanitize_raw(obj)],
                    })

            elif ptype == "agent_message":
                author = payload.get("author") or "agent"
                recipient = payload.get("recipient") or "agent"
                text = _extract_codex_text(payload.get("content"))
                trimmed, _ = _truncate_str(text)
                turn["steps"].append({
                    "line": line_no,
                    "lines": [line_no],
                    "timestamp": ts,
                    "kind": "subagent",
                    "actor": author,
                    "recipient": recipient,
                    "title": f"{author} → {recipient}",
                    "summary": _clean_preview(trimmed),
                    "content": trimmed,
                    "isError": False,
                    "isSidechain": True,
                    "raw": [_sanitize_raw(obj)],
                })

    if latest_thread_tokens is not None:
        meta["overrideTotalTokens"] = latest_thread_tokens

    # Filter out empty pre-initialized turns
    turns = [t for t in turns if t["steps"]]
    final_title = index_title or seen_first_user_title or os.path.basename(file_path)
    return _finalize_trajectory(
        traj_id=traj_id,
        agent="codex",
        title=final_title,
        file_path=file_path,
        file_size=file_size,
        meta=meta,
        turns=turns,
        context_window=context_window,
    )


def parse_claude_records(
    records: list[tuple[int, dict[str, Any]]],
    traj_id: str,
    file_path: str,
    file_size: int,
) -> dict[str, Any]:
    meta: dict[str, Any] = {}
    turns: list[dict[str, Any]] = []
    current_turn: dict[str, Any] | None = None
    pending_calls: dict[str, dict[str, Any]] = {}
    counted_usage_by_msg_id: dict[str, tuple[dict[str, Any], dict[str, int]]] = {}
    cost_usd: float | None = None
    seen_title: str | None = None

    def start_turn(ts: str | None, model: str | None = None) -> dict[str, Any]:
        nonlocal current_turn
        current_turn = {
            "turnId": None,
            "startedAt": ts,
            "endedAt": ts,
            "model": model or meta.get("model"),
            "tokens": _empty_tokens(),
            "steps": [],
        }
        turns.append(current_turn)
        return current_turn

    def ensure_turn(ts: str | None = None) -> dict[str, Any]:
        if current_turn is None:
            return start_turn(ts)
        return current_turn

    for line_no, obj in records:
        rtype = obj.get("type")
        ts = obj.get("timestamp")

        if obj.get("sessionId") and not meta.get("sessionId"):
            meta["sessionId"] = obj["sessionId"]
        if obj.get("cwd") and not meta.get("cwd"):
            meta["cwd"] = obj["cwd"]
        if obj.get("gitBranch") and not meta.get("gitBranch"):
            meta["gitBranch"] = obj["gitBranch"]
        if obj.get("version") and not meta.get("cliVersion"):
            meta["cliVersion"] = obj["version"]

        if rtype == "cost-state":
            if obj.get("totalCostUSD") is not None:
                cost_usd = float(obj["totalCostUSD"])
            continue

        if rtype in ("last-prompt", "mode", "permission-mode", "atis-latch", "file-history-snapshot", "file-history-delta", "queue-operation"):
            continue

        if rtype == "attachment":
            att = obj.get("attachment")
            # Only surface meaningful non-noise attachments if desired; keep concise
            continue

        if rtype == "system":
            text = _extract_claude_text(obj.get("content") or obj.get("subtype") or "")
            if not text.strip():
                continue
            turn = ensure_turn(ts)
            trimmed, _ = _truncate_str(text)
            turn["steps"].append({
                "line": line_no,
                "lines": [line_no],
                "timestamp": ts,
                "kind": "system",
                "actor": "system",
                "title": f"System ({obj.get('subtype') or obj.get('level') or 'info'})",
                "summary": _clean_preview(trimmed),
                "content": trimmed,
                "isError": obj.get("level") == "error",
                "isSidechain": bool(obj.get("isSidechain")),
                "raw": [_sanitize_raw(obj)],
            })
            continue

        if rtype == "user":
            msg = obj.get("message") if isinstance(obj.get("message"), dict) else {}
            content = msg.get("content")
            is_sidechain = bool(obj.get("isSidechain"))

            # Determine if this is pure tool_result(s) or a real user prompt
            has_tool_result = isinstance(content, list) and any(
                isinstance(b, dict) and b.get("type") == "tool_result" for b in content
            )
            text_blocks = []
            if isinstance(content, str):
                text_blocks.append(content)
            elif isinstance(content, list):
                for b in content:
                    if isinstance(b, dict) and b.get("type") == "text" and isinstance(b.get("text"), str):
                        text_blocks.append(b["text"])
                    elif isinstance(b, str):
                        text_blocks.append(b)

            joined_text = "\n".join(text_blocks).strip()
            if joined_text and not has_tool_result and not is_sidechain:
                if current_turn is None or current_turn["steps"]:
                    start_turn(ts)
                if not seen_title:
                    seen_title = _extract_prompt_summary(joined_text, 80)

            turn = ensure_turn(ts)

            if joined_text:
                trimmed, _ = _truncate_str(joined_text)
                turn["steps"].append({
                    "line": line_no,
                    "lines": [line_no],
                    "timestamp": ts,
                    "kind": "subagent" if is_sidechain else "user",
                    "actor": "subagent-user" if is_sidechain else "user",
                    "title": "Subagent Input" if is_sidechain else "User Prompt",
                    "summary": _extract_prompt_summary(trimmed),
                    "content": trimmed,
                    "isError": False,
                    "isSidechain": is_sidechain,
                    "raw": [_sanitize_raw(obj)],
                })

            if isinstance(content, list):
                for block in content:
                    if not isinstance(block, dict) or block.get("type") != "tool_result":
                        continue
                    call_id = block.get("tool_use_id")
                    raw_out = block.get("content")
                    out_text = _extract_claude_text(raw_out) if isinstance(raw_out, list) else raw_out
                    parsed_out = _maybe_parse_json(out_text)
                    is_err = _is_error_output(parsed_out, bool(block.get("is_error")))
                    if isinstance(parsed_out, str):
                        out_val, _ = _truncate_str(parsed_out)
                    else:
                        out_val = parsed_out

                    if call_id and call_id in pending_calls:
                        step = pending_calls[call_id]
                        step["lines"].append(line_no)
                        step["raw"].append(_sanitize_raw(obj))
                        step["tool"]["output"] = out_val
                        step["tool"]["status"] = "error" if is_err else "completed"
                        step["isError"] = is_err
                        s_ms = _parse_iso_ms(step.get("timestamp"))
                        e_ms = _parse_iso_ms(ts)
                        if s_ms is not None and e_ms is not None:
                            step["durationMs"] = max(0, e_ms - s_ms)
                    else:
                        turn["steps"].append({
                            "line": line_no,
                            "lines": [line_no],
                            "timestamp": ts,
                            "kind": "tool",
                            "actor": "tool",
                            "title": f"Tool Result ({call_id or 'unknown'})",
                            "summary": _clean_preview(str(out_val)),
                            "content": "",
                            "isError": is_err,
                            "isSidechain": is_sidechain,
                            "tool": {
                                "callId": call_id,
                                "name": "tool_result",
                                "status": "error" if is_err else "completed",
                                "input": None,
                                "output": out_val,
                                "diff": None,
                            },
                            "raw": [_sanitize_raw(obj)],
                        })
            continue

        if rtype == "assistant":
            msg = obj.get("message") if isinstance(obj.get("message"), dict) else {}
            model = msg.get("model")
            is_sidechain = bool(obj.get("isSidechain"))
            turn = ensure_turn(ts)
            if model:
                if not meta.get("model"):
                    meta["model"] = model
                if not turn.get("model"):
                    turn["model"] = model

            usage = msg.get("usage") if isinstance(msg.get("usage"), dict) else None
            msg_id = msg.get("id") if isinstance(msg.get("id"), str) and msg.get("id") else None
            step_tokens = None
            if usage:
                inp = int(usage.get("input_tokens", 0) or 0)
                cc = int(usage.get("cache_creation_input_tokens", 0) or 0)
                cr = int(usage.get("cache_read_input_tokens", 0) or 0)
                out = int(usage.get("output_tokens", 0) or 0)
                reason = int((usage.get("output_tokens_details") or {}).get("thinking_tokens", 0) or 0)
                parsed_tokens = {
                    "input": inp,
                    "cached": cr,
                    "cacheCreation": cc,
                    "output": out,
                    "reasoning": reason,
                    "total": inp + cc + cr + out,
                }
                if msg_id and msg_id in counted_usage_by_msg_id:
                    prev_turn, prev_tokens = counted_usage_by_msg_id[msg_id]
                    for k, v in parsed_tokens.items():
                        prev_turn["tokens"][k] += v - prev_tokens[k]
                    prev_tokens.update(parsed_tokens)
                    step_tokens = None
                else:
                    step_tokens = parsed_tokens
                    for k, v in step_tokens.items():
                        turn["tokens"][k] += v
                    if msg_id:
                        counted_usage_by_msg_id[msg_id] = (turn, step_tokens)

            blocks = msg.get("content")
            if isinstance(blocks, str):
                blocks = [{"type": "text", "text": blocks}]
            if not isinstance(blocks, list):
                continue

            for idx_b, block in enumerate(blocks):
                if not isinstance(block, dict):
                    continue
                btype = block.get("type")
                if btype == "thinking":
                    ttext = block.get("thinking") or block.get("text") or ""
                    trimmed, _ = _truncate_str(str(ttext))
                    turn["steps"].append({
                        "line": line_no,
                        "lines": [line_no],
                        "timestamp": ts,
                        "kind": "thinking",
                        "actor": "subagent" if is_sidechain else "assistant",
                        "title": "Thinking",
                        "summary": _clean_preview(trimmed or "(Thinking block)"),
                        "content": trimmed or "(Empty thinking block)",
                        "isError": False,
                        "isSidechain": is_sidechain,
                        "tokens": step_tokens if idx_b == 0 else None,
                        "raw": [_sanitize_raw(obj)],
                    })
                elif btype == "text":
                    ttext = block.get("text") or ""
                    if not ttext.strip():
                        continue
                    trimmed, _ = _truncate_str(str(ttext))
                    turn["steps"].append({
                        "line": line_no,
                        "lines": [line_no],
                        "timestamp": ts,
                        "kind": "subagent" if is_sidechain else "assistant",
                        "actor": "subagent" if is_sidechain else "assistant",
                        "title": "Subagent Message" if is_sidechain else "Assistant Response",
                        "summary": _clean_preview(trimmed),
                        "content": trimmed,
                        "isError": False,
                        "isSidechain": is_sidechain,
                        "tokens": step_tokens if idx_b == 0 else None,
                        "raw": [_sanitize_raw(obj)],
                    })
                elif btype == "tool_use":
                    call_id = block.get("id") or f"line-{line_no}-{idx_b}"
                    tname = block.get("name") or "tool"
                    inp = block.get("input")
                    diff = _detect_diff(tname, inp, None)
                    step = {
                        "line": line_no,
                        "lines": [line_no],
                        "timestamp": ts,
                        "kind": "tool",
                        "actor": "subagent" if is_sidechain else "assistant",
                        "title": tname,
                        "summary": _summarize_tool_input(tname, inp),
                        "content": "",
                        "isError": False,
                        "isSidechain": is_sidechain,
                        "tokens": step_tokens if idx_b == 0 else None,
                        "tool": {
                            "callId": call_id,
                            "name": tname,
                            "namespace": None,
                            "status": "pending",
                            "input": inp,
                            "output": None,
                            "diff": diff,
                        },
                        "raw": [_sanitize_raw(obj)],
                    }
                    pending_calls[call_id] = step
                    turn["steps"].append(step)

    turns = [t for t in turns if t["steps"]]
    return _finalize_trajectory(
        traj_id=traj_id,
        agent="claude",
        title=seen_title or os.path.basename(file_path),
        file_path=file_path,
        file_size=file_size,
        meta=meta,
        turns=turns,
        cost_usd=cost_usd,
        context_window=200_000,
    )


def parse_antigravity_records(
    records: list[tuple[int, dict[str, Any]]],
    traj_id: str,
    file_path: str,
    file_size: int,
) -> dict[str, Any]:
    meta: dict[str, Any] = {}
    turns: list[dict[str, Any]] = []
    current_turn: dict[str, Any] | None = None
    seen_title: str | None = None

    def start_turn(ts: str | None) -> dict[str, Any]:
        nonlocal current_turn
        current_turn = {
            "turnId": None,
            "startedAt": ts,
            "endedAt": ts,
            "model": meta.get("model"),
            "tokens": _empty_tokens(),
            "steps": [],
        }
        turns.append(current_turn)
        return current_turn

    def ensure_turn(ts: str | None) -> dict[str, Any]:
        return current_turn if current_turn is not None else start_turn(ts)

    for line_no, obj in records:
        rtype = obj.get("type")
        ts = obj.get("created_at")

        if rtype == "USER_INPUT":
            text = str(obj.get("content") or "")
            if not seen_title:
                seen_title = _extract_prompt_summary(text, 80)
            turn = start_turn(ts)
            trimmed, _ = _truncate_str(text)
            turn["steps"].append({
                "line": line_no,
                "lines": [line_no],
                "timestamp": ts,
                "kind": "user",
                "actor": "user",
                "title": "User Input",
                "summary": _extract_prompt_summary(trimmed),
                "content": trimmed,
                "isError": False,
                "raw": [_sanitize_raw(obj)],
            })
        elif rtype == "PLANNER_RESPONSE":
            turn = ensure_turn(ts)
            model = obj.get("model")
            if model:
                if not meta.get("model"):
                    meta["model"] = model
                turn["model"] = model
            inp = int(obj.get("input_tokens", 0) or 0)
            cached = int(obj.get("cache_read_tokens", 0) or 0)
            out = int(obj.get("output_tokens", 0) or 0)
            tok = {"input": inp, "cached": cached, "cacheCreation": 0, "output": out, "reasoning": 0, "total": inp + cached + out}
            for k, v in tok.items():
                turn["tokens"][k] += v

            if obj.get("thinking"):
                trimmed, _ = _truncate_str(str(obj["thinking"]))
                turn["steps"].append({
                    "line": line_no,
                    "lines": [line_no],
                    "timestamp": ts,
                    "kind": "thinking",
                    "actor": "assistant",
                    "title": "Planner Thinking",
                    "summary": _clean_preview(trimmed),
                    "content": trimmed,
                    "isError": False,
                    "tokens": tok,
                    "raw": [_sanitize_raw(obj)],
                })

            for tc in obj.get("tool_calls") or []:
                if not isinstance(tc, dict):
                    continue
                tname = tc.get("name") or tc.get("tool_name") or "tool"
                args = tc.get("arguments") or tc.get("args") or tc.get("input")
                parsed_args = _maybe_parse_json(args)
                diff = _detect_diff(tname, parsed_args, None)
                turn["steps"].append({
                    "line": line_no,
                    "lines": [line_no],
                    "timestamp": ts,
                    "kind": "tool",
                    "actor": "assistant",
                    "title": tname,
                    "summary": _summarize_tool_input(tname, parsed_args),
                    "content": "",
                    "isError": obj.get("status") == "ERROR",
                    "tool": {
                        "callId": tc.get("id") or f"ag-{line_no}",
                        "name": tname,
                        "status": "completed",
                        "input": parsed_args,
                        "output": None,
                        "diff": diff,
                    },
                    "raw": [_sanitize_raw(obj)],
                })

            if obj.get("content") or obj.get("response"):
                resp = str(obj.get("content") or obj.get("response") or "")
                trimmed, _ = _truncate_str(resp)
                turn["steps"].append({
                    "line": line_no,
                    "lines": [line_no],
                    "timestamp": ts,
                    "kind": "assistant",
                    "actor": "assistant",
                    "title": "Planner Response",
                    "summary": _clean_preview(trimmed),
                    "content": trimmed,
                    "isError": False,
                    "raw": [_sanitize_raw(obj)],
                })
        else:
            turn = ensure_turn(ts)
            content = str(obj.get("content") or "")
            trimmed, _ = _truncate_str(content)
            # Pair with previous tool call if this looks like tool output
            if turn["steps"] and turn["steps"][-1]["kind"] == "tool" and turn["steps"][-1]["tool"]["output"] is None:
                prev = turn["steps"][-1]
                prev["lines"].append(line_no)
                prev["raw"].append(_sanitize_raw(obj))
                prev["tool"]["output"] = trimmed
                is_err = _is_error_output(trimmed)
                prev["isError"] = is_err
                prev["tool"]["status"] = "error" if is_err else "completed"
            elif trimmed.strip():
                turn["steps"].append({
                    "line": line_no,
                    "lines": [line_no],
                    "timestamp": ts,
                    "kind": "system",
                    "actor": obj.get("source") or "system",
                    "title": rtype or "Event",
                    "summary": _clean_preview(trimmed),
                    "content": trimmed,
                    "isError": obj.get("status") == "ERROR",
                    "raw": [_sanitize_raw(obj)],
                })

    turns = [t for t in turns if t["steps"]]
    return _finalize_trajectory(
        traj_id=traj_id,
        agent="antigravity",
        title=seen_title or os.path.basename(file_path),
        file_path=file_path,
        file_size=file_size,
        meta=meta,
        turns=turns,
    )


def parse_generic_records(
    records: list[tuple[int, dict[str, Any]]],
    traj_id: str,
    file_path: str,
    file_size: int,
) -> dict[str, Any]:
    meta: dict[str, Any] = {}
    turns: list[dict[str, Any]] = []
    current_turn: dict[str, Any] | None = None
    pending_calls: dict[str, dict[str, Any]] = {}
    seen_title: str | None = None

    def start_turn(ts: str | None) -> dict[str, Any]:
        nonlocal current_turn
        current_turn = {
            "turnId": None,
            "startedAt": ts,
            "endedAt": ts,
            "model": meta.get("model"),
            "tokens": _empty_tokens(),
            "steps": [],
        }
        turns.append(current_turn)
        return current_turn

    def ensure_turn(ts: str | None) -> dict[str, Any]:
        return current_turn if current_turn is not None else start_turn(ts)

    for line_no, obj in records:
        if obj.get("model") and not meta.get("model"):
            meta["model"] = obj["model"]
        if obj.get("cwd") and not meta.get("cwd"):
            meta["cwd"] = obj["cwd"]
        if (obj.get("sessionId") or obj.get("session_id")) and not meta.get("sessionId"):
            meta["sessionId"] = obj.get("sessionId") or obj.get("session_id")

        role = str(obj.get("role") or obj.get("type") or obj.get("source") or "event").lower()
        ts = obj.get("timestamp") or obj.get("created_at")

        # Handle OpenAI/LiteLLM tool output role
        if role in ("tool", "tool_result"):
            turn = ensure_turn(ts)
            call_id = obj.get("tool_call_id") or obj.get("call_id") or obj.get("id")
            raw_out = obj.get("content") if obj.get("content") is not None else obj.get("output")
            parsed_out = _maybe_parse_json(raw_out)
            is_err = _is_error_output(parsed_out, bool(obj.get("is_error")))
            out_val = _truncate_str(parsed_out)[0] if isinstance(parsed_out, str) else parsed_out
            if call_id and call_id in pending_calls:
                step = pending_calls[call_id]
                step["lines"].append(line_no)
                step["raw"].append(_sanitize_raw(obj))
                step["tool"]["output"] = out_val
                step["tool"]["status"] = "error" if is_err else "completed"
                step["isError"] = is_err
            else:
                turn["steps"].append({
                    "line": line_no,
                    "lines": [line_no],
                    "timestamp": ts,
                    "kind": "tool",
                    "actor": "tool",
                    "title": str(obj.get("name") or "tool_output"),
                    "summary": _clean_preview(str(out_val)),
                    "content": "",
                    "isError": is_err,
                    "tool": {"callId": call_id, "name": str(obj.get("name") or "tool"), "status": "error" if is_err else "completed", "input": None, "output": out_val, "diff": None},
                    "raw": [_sanitize_raw(obj)],
                })
            continue

        if role == "user":
            turn = start_turn(ts)
        else:
            turn = ensure_turn(ts)

        usage = obj.get("usage") if isinstance(obj.get("usage"), dict) else None
        if usage:
            inp = int(usage.get("prompt_tokens") or usage.get("input_tokens") or 0)
            out = int(usage.get("completion_tokens") or usage.get("output_tokens") or 0)
            turn["tokens"]["input"] += inp
            turn["tokens"]["output"] += out
            turn["tokens"]["total"] += int(usage.get("total_tokens") or (inp + out))

        reasoning = obj.get("reasoning_content") or obj.get("reasoning") or obj.get("thinking")
        if isinstance(reasoning, str) and reasoning.strip():
            trimmed_r, _ = _truncate_str(reasoning)
            turn["steps"].append({
                "line": line_no,
                "lines": [line_no],
                "timestamp": ts,
                "kind": "thinking",
                "actor": "assistant",
                "title": "Reasoning",
                "summary": _clean_preview(trimmed_r),
                "content": trimmed_r,
                "isError": False,
                "raw": [_sanitize_raw(obj)],
            })

        content = obj.get("content") if obj.get("content") is not None else (obj.get("message") or obj.get("text"))
        if content is not None and content != "":
            text = _extract_claude_text(content) if isinstance(content, list) else (content if isinstance(content, str) else json.dumps(content, ensure_ascii=False, indent=2))
            if text.strip():
                trimmed, _ = _truncate_str(text)
                kind = "user" if role == "user" else ("assistant" if role == "assistant" else "system")
                if kind == "user" and not seen_title:
                    seen_title = _extract_prompt_summary(trimmed, 80)
                turn["steps"].append({
                    "line": line_no,
                    "lines": [line_no],
                    "timestamp": ts,
                    "kind": kind,
                    "actor": str(role),
                    "title": "User Prompt" if kind == "user" else ("Assistant Response" if kind == "assistant" else str(role).title()),
                    "summary": _extract_prompt_summary(trimmed) if kind == "user" else _clean_preview(trimmed),
                    "content": trimmed,
                    "isError": False,
                    "raw": [_sanitize_raw(obj)],
                })

        for idx_tc, tc in enumerate(obj.get("tool_calls") or []):
            if not isinstance(tc, dict):
                continue
            fn = tc.get("function") if isinstance(tc.get("function"), dict) else {}
            tname = fn.get("name") or tc.get("name") or "tool"
            raw_args = fn.get("arguments") if "arguments" in fn else (tc.get("arguments") or tc.get("input"))
            parsed_args = _maybe_parse_json(raw_args)
            call_id = tc.get("id") or f"gen-{line_no}-{idx_tc}"
            step = {
                "line": line_no,
                "lines": [line_no],
                "timestamp": ts,
                "kind": "tool",
                "actor": "assistant",
                "title": str(tname),
                "summary": _summarize_tool_input(str(tname), parsed_args),
                "content": "",
                "isError": False,
                "tool": {
                    "callId": call_id,
                    "name": str(tname),
                    "status": "pending",
                    "input": parsed_args,
                    "output": None,
                    "diff": _detect_diff(str(tname), parsed_args, None),
                },
                "raw": [_sanitize_raw(obj)],
            }
            pending_calls[call_id] = step
            turn["steps"].append(step)

        if content is None and not reasoning and not obj.get("tool_calls"):
            trimmed, _ = _truncate_str(json.dumps(obj, ensure_ascii=False, indent=2))
            turn["steps"].append({
                "line": line_no,
                "lines": [line_no],
                "timestamp": ts,
                "kind": "system",
                "actor": str(role),
                "title": str(role).title(),
                "summary": _clean_preview(trimmed),
                "content": trimmed,
                "isError": False,
                "raw": [_sanitize_raw(obj)],
            })

    turns = [t for t in turns if t["steps"]]
    return _finalize_trajectory(
        traj_id=traj_id,
        agent="generic",
        title=seen_title or os.path.basename(file_path),
        file_path=file_path,
        file_size=file_size,
        meta=meta,
        turns=turns,
    )


def parse_trajectory_file(file_path: str, traj_id: str, index_title: str | None = None) -> dict[str, Any]:
    file_size = os.path.getsize(file_path)
    records = read_jsonl_lines(file_path)
    return parse_records(records, traj_id, file_path, file_size, index_title=index_title)


def parse_records(
    records: list[tuple[int, dict[str, Any]]],
    traj_id: str,
    file_path: str,
    file_size: int,
    index_title: str | None = None,
) -> dict[str, Any]:
    fmt = detect_agent_format(records)
    if fmt == "codex":
        return parse_codex_records(records, traj_id, file_path, file_size, index_title=index_title)
    if fmt == "claude":
        return parse_claude_records(records, traj_id, file_path, file_size)
    if fmt == "antigravity":
        return parse_antigravity_records(records, traj_id, file_path, file_size)
    return parse_generic_records(records, traj_id, file_path, file_size)


def unwrap_json_object(obj: Any) -> list[tuple[int, dict[str, Any]]]:
    """Extract an event list from a wrapped JSON object payload."""
    if not isinstance(obj, dict):
        return []
    for key in ("messages", "steps", "events", "trajectory", "history", "turns"):
        val = obj.get(key)
        if isinstance(val, list) and val and isinstance(val[0], dict):
            return [(i + 1, item) for i, item in enumerate(val) if isinstance(item, dict)]
    return [(1, obj)]


def parse_text_payload(filename: str, text: str, raw_size: int, traj_id: str) -> dict[str, Any]:
    """Parse raw JSON or JSONL trajectory text into a normalized trajectory object."""
    safe_name = os.path.basename(filename or "uploaded.jsonl")
    stripped = text.strip()
    if stripped.startswith("["):
        arr = json.loads(stripped)
        records = [(i + 1, item) for i, item in enumerate(arr) if isinstance(item, dict)]
    elif stripped.startswith("{") and "\n" not in stripped:
        obj = json.loads(stripped)
        records = unwrap_json_object(obj)
    elif stripped.startswith("{"):
        try:
            obj = json.loads(stripped)
            records = unwrap_json_object(obj)
        except json.JSONDecodeError:
            records = parse_jsonl_text(text.splitlines())
    else:
        records = parse_jsonl_text(text.splitlines())

    traj = parse_records(records, traj_id, f"upload://{safe_name}", raw_size)
    if not traj.get("title") or traj["title"] == "Untitled Session":
        traj["title"] = safe_name
    return traj


def trajectory_to_session_meta(
    traj: dict[str, Any],
    *,
    is_demo: bool = False,
    is_uploaded: bool = False,
    mtime_ms: int = 0,
) -> dict[str, Any]:
    """Build sidebar session metadata from a parsed trajectory dict."""
    default_project = "Demo" if is_demo else "Uploaded"
    default_name = "demo.jsonl" if is_demo else "upload.jsonl"
    return {
        "id": traj["id"],
        "agent": traj["agent"],
        "title": traj["title"],
        "project": os.path.basename((traj.get("cwd") or "").rstrip("/")) or default_project,
        "cwd": traj.get("cwd"),
        "gitBranch": traj.get("gitBranch"),
        "model": traj.get("model"),
        "sessionId": traj.get("sessionId"),
        "fileName": os.path.basename(traj.get("filePath") or default_name),
        "filePath": traj.get("filePath"),
        "fileSize": traj.get("fileSize", 0),
        "mtimeMs": mtime_ms,
        "startedAt": traj.get("startedAt"),
        "isDemo": is_demo,
        "isUploaded": is_uploaded,
    }
