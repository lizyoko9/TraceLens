import base64
import http.client
import json
import os
import subprocess
import sys
import threading
import unittest
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from parsers import detect_agent_format, parse_jsonl_text, parse_records, parse_text_payload, parse_trajectory_file, trajectory_to_session_meta
from samples import SAMPLE_CLAUDE_LINES, SAMPLE_CODEX_LINES
from scripts.build_static import build_static
from server import (
    _is_request_host_origin_allowed,
    discover_sessions,
    get_trajectory_by_id,
    handle_upload_payload,
    TrajectoryHandler,
)
from http.server import ThreadingHTTPServer
import tempfile


class TestTrajectoryParsers(unittest.TestCase):
    def test_codex_sample_parsing(self):
        recs = parse_jsonl_text(SAMPLE_CODEX_LINES)
        self.assertEqual(detect_agent_format(recs), "codex")
        traj = parse_records(recs, "test:codex", "demo.jsonl", 1024, index_title="Fix Race")
        self.assertEqual(traj["agent"], "codex")
        self.assertEqual(traj["title"], "Fix Race")
        self.assertEqual(traj["summary"]["turnCount"], 1)
        self.assertEqual(traj["summary"]["toolCallCount"], 4)
        self.assertEqual(traj["summary"]["errorCount"], 1)
        self.assertEqual(traj["summary"]["subagentMessageCount"], 2)
        self.assertEqual(traj["summary"]["totalTokens"]["total"], 15690)
        # Verify tool call pairing and diff extraction
        tool_steps = [s for s in traj["turns"][0]["steps"] if s["kind"] == "tool"]
        patch_step = [s for s in tool_steps if s["tool"]["name"] == "apply_patch"][0]
        self.assertIsNotNone(patch_step["tool"]["diff"])
        self.assertIn("withLock", patch_step["tool"]["diff"])
        self.assertEqual(patch_step["tool"]["status"], "completed")
        err_step = [s for s in tool_steps if s["isError"]][0]
        self.assertEqual(err_step["tool"]["status"], "error")

    def test_claude_sample_parsing(self):
        recs = parse_jsonl_text(SAMPLE_CLAUDE_LINES)
        self.assertEqual(detect_agent_format(recs), "claude")
        traj = parse_records(recs, "test:claude", "claude.jsonl", 512)
        self.assertEqual(traj["agent"], "claude")
        self.assertEqual(traj["model"], "claude-sonnet-4-6")
        self.assertAlmostEqual(traj["summary"]["costUSD"], 0.0842)
        self.assertEqual(traj["summary"]["toolCallCount"], 2)
        edit_step = [s for s in traj["turns"][0]["steps"] if s["kind"] == "tool" and s["tool"]["name"] == "Edit"][0]
        self.assertIsNotNone(edit_step["tool"]["diff"])
        self.assertIn("torch.no_grad", edit_step["tool"]["diff"])

    def test_antigravity_parsing(self):
        lines = [
            json.dumps({"step_index": 0, "type": "USER_INPUT", "created_at": "2026-12-02T09:00:00Z", "content": "Build viewer"}),
            json.dumps({
                "step_index": 1,
                "type": "PLANNER_RESPONSE",
                "created_at": "2026-12-02T09:00:02Z",
                "model": "gemini-4",
                "input_tokens": 1000,
                "cache_read_tokens": 200,
                "output_tokens": 150,
                "thinking": "Plan architecture",
                "tool_calls": [{"id": "tc1", "name": "run_command", "arguments": {"CommandLine": "ls -la"}}],
            }),
            json.dumps({"step_index": 2, "type": "GENERIC", "created_at": "2026-12-02T09:00:03Z", "content": "total 8"}),
        ]
        recs = parse_jsonl_text(lines)
        self.assertEqual(detect_agent_format(recs), "antigravity")
        traj = parse_records(recs, "test:ag", "transcript.jsonl", 300)
        self.assertEqual(traj["agent"], "antigravity")
        self.assertEqual(traj["summary"]["toolCallCount"], 1)
        tool_step = [s for s in traj["turns"][0]["steps"] if s["kind"] == "tool"][0]
        self.assertEqual(tool_step["tool"]["output"], "total 8")

    def test_clean_title_extraction(self):
        lines = [
            json.dumps({
                "step_index": 0,
                "type": "USER_INPUT",
                "created_at": "2026-12-02T09:00:00Z",
                "content": "<USER_REQUEST>\n@[plugin:chrome-devtools-plugin] Build me a web app\n</USER_REQUEST>\n<ADDITIONAL_METADATA>\nTime: now\n</ADDITIONAL_METADATA>",
            }),
        ]
        traj = parse_records(parse_jsonl_text(lines), "test:ag-title", "transcript.jsonl", 200)
        self.assertEqual(traj["title"], "@chrome-devtools-plugin Build me a web app")
        self.assertEqual(traj["turns"][0]["title"], "@chrome-devtools-plugin Build me a web app")

    def test_generic_agent_parsing_and_wrapped_json(self):
        wrapped = json.dumps({
            "messages": [
                {"role": "user", "content": "Run pytest on tests/", "timestamp": "2026-12-02T10:00:00Z"},
                {
                    "role": "assistant",
                    "model": "qwen-coder",
                    "reasoning_content": "Let's invoke shell tool.",
                    "tool_calls": [{"id": "tc_1", "function": {"name": "shell", "arguments": "{\"cmd\": \"pytest\"}"}}],
                    "usage": {"prompt_tokens": 120, "completion_tokens": 30},
                },
                {"role": "tool", "tool_call_id": "tc_1", "content": "3 passed in 0.2s"},
                {"role": "assistant", "content": "All 3 tests passed."},
            ]
        }).encode("utf-8")
        traj = handle_upload_payload("other-agent.json", wrapped)
        self.assertEqual(traj["agent"], "generic")
        self.assertEqual(traj["title"], "Run pytest on tests/")
        self.assertEqual(traj["summary"]["toolCallCount"], 1)
        self.assertEqual(traj["summary"]["thinkingCount"], 1)
        self.assertEqual(traj["summary"]["totalTokens"]["total"], 150)
        tool_step = [s for s in traj["turns"][0]["steps"] if s["kind"] == "tool"][0]
        self.assertEqual(tool_step["tool"]["output"], "3 passed in 0.2s")

    def test_parse_text_payload_and_static_bundle(self):
        traj = parse_text_payload("sample.jsonl", "\n".join(SAMPLE_CODEX_LINES), 123, "upload:test1")
        meta = trajectory_to_session_meta(traj, is_uploaded=True, mtime_ms=42)
        self.assertEqual(meta["id"], "upload:test1")
        self.assertTrue(meta["isUploaded"])
        self.assertEqual(meta["mtimeMs"], 42)

        with tempfile.TemporaryDirectory() as tmpdir:
            build_static(tmpdir)
            for fname in ("index.html", "styles.css", "app.js", "browser-runtime.js", "pyodide-worker.js", "parsers.py", "samples.py", "demos.json", ".nojekyll"):
                self.assertTrue(os.path.isfile(os.path.join(tmpdir, fname)), f"Missing {fname}")
            with open(os.path.join(tmpdir, "demos.json"), "r", encoding="utf-8") as f:
                demos_payload = json.load(f)
            self.assertGreaterEqual(len(demos_payload["sessions"]), 2)
            with open(os.path.join(tmpdir, "index.html"), "r", encoding="utf-8") as f:
                html = f.read()
            self.assertIn("./styles.css", html)
            self.assertIn("./app.js", html)

    def test_claude_deduplicates_usage_per_message_id(self):
        repeated_usage = {
            "input_tokens": 100,
            "cache_creation_input_tokens": 500,
            "cache_read_input_tokens": 2000,
            "output_tokens": 50,
        }
        final_usage = {
            "input_tokens": 100,
            "cache_creation_input_tokens": 500,
            "cache_read_input_tokens": 2000,
            "output_tokens": 140,
        }
        lines = [
            json.dumps({
                "type": "user",
                "sessionId": "s-dedup",
                "timestamp": "2026-12-12T10:00:00Z",
                "message": {"role": "user", "content": "Check files"},
            }),
            json.dumps({
                "type": "assistant",
                "sessionId": "s-dedup",
                "timestamp": "2026-12-12T10:00:01Z",
                "message": {
                    "id": "msg_01",
                    "model": "claude-sonnet-4-6",
                    "role": "assistant",
                    "usage": repeated_usage,
                    "content": [{"type": "thinking", "thinking": "Inspect two files."}],
                },
            }),
            json.dumps({
                "type": "assistant",
                "sessionId": "s-dedup",
                "timestamp": "2026-12-12T10:00:01Z",
                "message": {
                    "id": "msg_01",
                    "model": "claude-sonnet-4-6",
                    "role": "assistant",
                    "usage": repeated_usage,
                    "content": [{"type": "text", "text": "Reading both files now."}],
                },
            }),
            json.dumps({
                "type": "assistant",
                "sessionId": "s-dedup",
                "timestamp": "2026-12-12T10:00:02Z",
                "message": {
                    "id": "msg_01",
                    "model": "claude-sonnet-4-6",
                    "role": "assistant",
                    "usage": repeated_usage,
                    "content": [{"type": "tool_use", "id": "tu_1", "name": "Read", "input": {"file_path": "a.py"}}],
                },
            }),
            json.dumps({
                "type": "assistant",
                "sessionId": "s-dedup",
                "timestamp": "2026-12-12T10:00:02Z",
                "message": {
                    "id": "msg_01",
                    "model": "claude-sonnet-4-6",
                    "role": "assistant",
                    "usage": final_usage,
                    "content": [{"type": "tool_use", "id": "tu_2", "name": "Read", "input": {"file_path": "b.py"}}],
                },
            }),
            json.dumps({
                "type": "assistant",
                "sessionId": "s-dedup",
                "timestamp": "2026-12-12T10:00:04Z",
                "message": {
                    "id": "msg_02",
                    "model": "claude-sonnet-4-6",
                    "role": "assistant",
                    "usage": {"input_tokens": 20, "cache_creation_input_tokens": 0, "cache_read_input_tokens": 2700, "output_tokens": 60},
                    "content": [{"type": "text", "text": "Done."}],
                },
            }),
        ]
        traj = parse_records(parse_jsonl_text(lines), "test:claude-dedup", "claude.jsonl", 1024)
        totals = traj["summary"]["totalTokens"]
        # msg_01 counted once with final_usage (100+500+2000+140=2740) + msg_02 (20+0+2700+60=2780)
        self.assertEqual(totals["input"], 120)
        self.assertEqual(totals["cacheCreation"], 500)
        self.assertEqual(totals["cached"], 4700)
        self.assertEqual(totals["output"], 200)
        self.assertEqual(totals["total"], 5520)

    def test_host_origin_validation_helper(self):
        self.assertTrue(_is_request_host_origin_allowed("127.0.0.1:8765", None, "127.0.0.1", 8765))
        self.assertTrue(_is_request_host_origin_allowed("localhost:8765", "http://localhost:8765", "127.0.0.1", 8765))
        self.assertTrue(_is_request_host_origin_allowed("[::1]:8765", "http://[::1]:8765", "127.0.0.1", 8765))
        # SSH port-forwarding case where Host and Origin share forwarded port
        self.assertTrue(_is_request_host_origin_allowed("127.0.0.1:9999", "http://127.0.0.1:9999", "127.0.0.1", 8765))
        # DNS rebinding and cross-origin attacks blocked on loopback
        self.assertFalse(_is_request_host_origin_allowed("evil.example:8765", None, "127.0.0.1", 8765))
        self.assertFalse(_is_request_host_origin_allowed("127.0.0.1.evil.example:8765", None, "127.0.0.1", 8765))
        self.assertFalse(_is_request_host_origin_allowed("", None, "127.0.0.1", 8765))
        self.assertFalse(_is_request_host_origin_allowed("127.0.0.1:8765", "https://evil.example", "127.0.0.1", 8765))
        self.assertFalse(_is_request_host_origin_allowed("127.0.0.1:8765", "null", "127.0.0.1", 8765))
        self.assertFalse(_is_request_host_origin_allowed("127.0.0.1:8765", "http://localhost:3000", "127.0.0.1", 8765))
        # Explicit non-loopback bind allows external Host
        self.assertTrue(_is_request_host_origin_allowed("tracelens.example.com", None, "0.0.0.0", 8765))

    def test_local_real_sessions_discovery_and_parse(self):
        sessions = discover_sessions()
        self.assertGreaterEqual(len(sessions), 2)
        # If local codex / claude files exist, verify we can parse the first real one of each
        for agent in ("codex", "claude"):
            match = next((s for s in sessions if s["agent"] == agent and not s["isDemo"]), None)
            if match:
                traj = get_trajectory_by_id(match["id"])
                self.assertIsNotNone(traj)
                self.assertEqual(traj["agent"], agent)
                self.assertGreaterEqual(traj["summary"]["stepCount"], 1)


class TestHTTPServer(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), TrajectoryHandler)
        cls.port = cls.httpd.server_address[1]
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()

    def test_endpoints_and_zst_upload(self):
        base = f"http://127.0.0.1:{self.port}"
        with urllib.request.urlopen(f"{base}/api/health") as r:
            self.assertEqual(json.loads(r.read())["ok"], True)

        with urllib.request.urlopen(f"{base}/api/sessions") as r:
            data = json.loads(r.read())
            self.assertGreaterEqual(data["count"], 2)

        with urllib.request.urlopen(f"{base}/api/trajectory?id=demo%3Acodex-idempotency") as r:
            traj = json.loads(r.read())
            self.assertEqual(traj["agent"], "codex")

        # Test zstd compressed upload
        zstd_bin = "/opt/homebrew/bin/zstd" if os.path.exists("/opt/homebrew/bin/zstd") else "zstd"
        raw_text = "\n".join(SAMPLE_CLAUDE_LINES).encode("utf-8")
        zst_bytes = subprocess.check_output([zstd_bin, "-c"], input=raw_text)
        req = urllib.request.Request(
            f"{base}/api/upload",
            data=json.dumps({"filename": "uploaded.jsonl.zst", "contentBase64": base64.b64encode(zst_bytes).decode()}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req) as r:
            up = json.loads(r.read())
            self.assertTrue(up["id"].startswith("upload:"))
            self.assertEqual(up["trajectory"]["agent"], "claude")

    def test_dns_rebinding_and_origin_protection(self):
        # Malicious Host header (DNS rebinding) rejected on GET
        conn = http.client.HTTPConnection("127.0.0.1", self.port)
        conn.request("GET", "/api/sessions", headers={"Host": f"evil.example:{self.port}"})
        resp = conn.getresponse()
        resp.read()
        self.assertEqual(resp.status, 403)
        conn.close()

        # Malicious Host header rejected on POST
        conn = http.client.HTTPConnection("127.0.0.1", self.port)
        body = json.dumps({"filename": "x.jsonl", "content": "{}"}).encode("utf-8")
        conn.request(
            "POST",
            "/api/upload",
            body=body,
            headers={"Host": f"evil.example:{self.port}", "Content-Type": "application/json"},
        )
        resp = conn.getresponse()
        resp.read()
        self.assertEqual(resp.status, 403)
        conn.close()

        # Cross-origin / wrong-port Origin rejected on GET
        conn = http.client.HTTPConnection("127.0.0.1", self.port)
        conn.request(
            "GET",
            "/api/sessions",
            headers={"Host": f"127.0.0.1:{self.port}", "Origin": "https://evil.example"},
        )
        resp = conn.getresponse()
        resp.read()
        self.assertEqual(resp.status, 403)
        conn.close()

        # Valid localhost Host + same-port Origin allowed
        conn = http.client.HTTPConnection("127.0.0.1", self.port)
        conn.request(
            "GET",
            "/api/health",
            headers={"Host": f"localhost:{self.port}", "Origin": f"http://localhost:{self.port}"},
        )
        resp = conn.getresponse()
        payload = json.loads(resp.read())
        self.assertEqual(resp.status, 200)
        self.assertTrue(payload["ok"])
        conn.close()


if __name__ == "__main__":
    unittest.main(verbosity=2)
