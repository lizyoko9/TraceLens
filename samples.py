"""Built-in realistic sample trajectories for immediate exploration."""

from __future__ import annotations

import json
from typing import Any

from parsers import parse_jsonl_text, parse_records

SAMPLE_CODEX_LINES = [
    json.dumps({
        "timestamp": "2026-12-01T10:00:00.000Z",
        "type": "session_meta",
        "payload": {
            "session_id": "demo-codex-01",
            "cwd": "/workspace/payments-service",
            "cli_version": "0.52.0",
            "git": {"branch": "fix/idempotency-race"},
            "context_window": 200000,
        },
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:00.100Z",
        "type": "event_msg",
        "payload": {"type": "task_started", "turn_id": "turn-a1", "model_context_window": 200000},
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:00.120Z",
        "type": "turn_context",
        "payload": {"turn_id": "turn-a1", "model": "gpt-5.3-codex", "effort": "high"},
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:00.200Z",
        "type": "response_item",
        "payload": {
            "type": "message",
            "role": "user",
            "content": [{"type": "input_text", "text": "Investigate intermittent duplicate charge errors in checkout/idempotency.ts and patch the race condition."}],
        },
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:01.100Z",
        "type": "response_item",
        "payload": {
            "type": "reasoning",
            "summary": [{"type": "summary_text", "text": "Need to check how idempotency keys are acquired and committed in checkout/idempotency.ts, and verify whether concurrent requests bypass the check-then-insert pattern."}],
            "encrypted_content": "gAAAAABdemoencrypted",
        },
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:01.400Z",
        "type": "response_item",
        "payload": {
            "type": "function_call",
            "call_id": "call_read_1",
            "name": "exec_command",
            "arguments": json.dumps({"cmd": "nl -ba src/checkout/idempotency.ts | sed -n '1,45p'"}),
        },
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:01.620Z",
        "type": "response_item",
        "payload": {
            "type": "function_call_output",
            "call_id": "call_read_1",
            "output": "  12  const existing = await store.get(key);\n  13  if (existing) return existing;\n  14  const charge = await gateway.charge(req);\n  15  await store.set(key, charge);",
        },
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:02.000Z",
        "type": "response_item",
        "payload": {
            "type": "agent_message",
            "author": "/root",
            "recipient": "/root/test_reviewer",
            "content": [{"type": "input_text", "text": "Please check existing concurrency tests in tests/idempotency.test.ts while I draft the atomic lock patch."}],
        },
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:02.800Z",
        "type": "response_item",
        "payload": {
            "type": "agent_message",
            "author": "/root/test_reviewer",
            "recipient": "/root",
            "content": [{"type": "input_text", "text": "Found tests/idempotency.test.ts — currently only tests sequential calls, no Promise.all race test."}],
        },
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:03.200Z",
        "type": "response_item",
        "payload": {
            "type": "custom_tool_call",
            "call_id": "call_patch_1",
            "name": "apply_patch",
            "input": "*** Begin Patch\n*** Update File: src/checkout/idempotency.ts\n@@\n-  const existing = await store.get(key);\n-  if (existing) return existing;\n-  const charge = await gateway.charge(req);\n-  await store.set(key, charge);\n+  return await store.withLock(key, async () => {\n+    const existing = await store.get(key);\n+    if (existing) return existing;\n+    const charge = await gateway.charge(req);\n+    await store.set(key, charge);\n+    return charge;\n+  });\n*** End Patch",
        },
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:03.350Z",
        "type": "response_item",
        "payload": {
            "type": "custom_tool_call_output",
            "call_id": "call_patch_1",
            "output": "Success. Updated 1 file: src/checkout/idempotency.ts",
        },
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:03.500Z",
        "type": "response_item",
        "payload": {
            "type": "function_call",
            "call_id": "call_test_1",
            "name": "exec_command",
            "arguments": json.dumps({"cmd": "npm test -- tests/idempotency.test.ts"}),
        },
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:04.900Z",
        "type": "response_item",
        "payload": {
            "type": "function_call_output",
            "call_id": "call_test_1",
            "output": json.dumps({"exit_code": 1, "stderr": "TypeError: store.withLock is not a function in MockStore"}),
        },
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:05.300Z",
        "type": "response_item",
        "payload": {
            "type": "function_call",
            "call_id": "call_test_2",
            "name": "exec_command",
            "arguments": json.dumps({"cmd": "npm test -- tests/idempotency.test.ts --update-mock"}),
        },
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:06.400Z",
        "type": "response_item",
        "payload": {
            "type": "function_call_output",
            "call_id": "call_test_2",
            "output": "PASS tests/idempotency.test.ts (6 passed, 0 failed)",
        },
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:06.900Z",
        "type": "response_item",
        "payload": {
            "type": "message",
            "role": "assistant",
            "content": [{"type": "output_text", "text": "Fixed the TOCTOU race condition in `src/checkout/idempotency.ts` by wrapping lookup + charge + persist inside `store.withLock(key, ...)`, updated `MockStore`, and verified all 6 tests pass."}],
        },
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:07.000Z",
        "type": "token_usage_record",
        "payload": {
            "turn_id": "turn-a1",
            "turn_token_usage": {"input_tokens": 14800, "cached_input_tokens": 9200, "cache_write_input_tokens": 0, "output_tokens": 890, "reasoning_output_tokens": 410, "total_tokens": 15690},
            "thread_token_usage": {"input_tokens": 14800, "cached_input_tokens": 9200, "cache_write_input_tokens": 0, "output_tokens": 890, "reasoning_output_tokens": 410, "total_tokens": 15690},
        },
    }),
    json.dumps({
        "timestamp": "2026-12-01T10:00:07.050Z",
        "type": "event_msg",
        "payload": {"type": "task_complete", "turn_id": "turn-a1", "duration_ms": 6950, "time_to_first_token_ms": 620},
    }),
]

SAMPLE_CLAUDE_LINES = [
    json.dumps({
        "type": "user",
        "sessionId": "demo-claude-01",
        "cwd": "/workspace/ml-pipeline",
        "gitBranch": "main",
        "version": "2.1.14",
        "timestamp": "2026-12-01T11:10:00.000Z",
        "message": {"role": "user", "content": "Why is the dataloader OOMing on validation batches?"},
    }),
    json.dumps({
        "type": "assistant",
        "sessionId": "demo-claude-01",
        "timestamp": "2026-12-01T11:10:02.100Z",
        "message": {
            "model": "claude-sonnet-4-6",
            "role": "assistant",
            "usage": {"input_tokens": 420, "cache_creation_input_tokens": 18200, "cache_read_input_tokens": 0, "output_tokens": 310},
            "content": [
                {"type": "thinking", "thinking": "Validation loops often forget torch.no_grad() or retain tensors in a list across batches. Let's inspect eval.py first."},
                {"type": "tool_use", "id": "toolu_01", "name": "Read", "input": {"file_path": "/workspace/ml-pipeline/eval.py", "offset": 1, "limit": 80}},
            ],
        },
    }),
    json.dumps({
        "type": "user",
        "sessionId": "demo-claude-01",
        "timestamp": "2026-12-01T11:10:02.250Z",
        "message": {
            "role": "user",
            "content": [
                {"type": "tool_result", "tool_use_id": "toolu_01", "content": "41: preds = []\n42: for x, y in val_loader:\n43:     out = model(x)\n44:     preds.append(out)  # graph kept alive!"},
            ],
        },
    }),
    json.dumps({
        "type": "assistant",
        "sessionId": "demo-claude-01",
        "timestamp": "2026-12-01T11:10:04.400Z",
        "message": {
            "model": "claude-sonnet-4-6",
            "role": "assistant",
            "usage": {"input_tokens": 110, "cache_creation_input_tokens": 0, "cache_read_input_tokens": 18600, "output_tokens": 240},
            "content": [
                {"type": "tool_use", "id": "toolu_02", "name": "Edit", "input": {
                    "file_path": "/workspace/ml-pipeline/eval.py",
                    "old_string": "for x, y in val_loader:\n    out = model(x)\n    preds.append(out)",
                    "new_string": "with torch.no_grad():\n    for x, y in val_loader:\n        out = model(x)\n        preds.append(out.detach().cpu())",
                }},
            ],
        },
    }),
    json.dumps({
        "type": "user",
        "sessionId": "demo-claude-01",
        "timestamp": "2026-12-01T11:10:04.550Z",
        "message": {
            "role": "user",
            "content": [{"type": "tool_result", "tool_use_id": "toolu_02", "content": "Successfully updated /workspace/ml-pipeline/eval.py"}],
        },
    }),
    json.dumps({
        "type": "assistant",
        "sessionId": "demo-claude-01",
        "timestamp": "2026-12-01T11:10:06.100Z",
        "message": {
            "model": "claude-sonnet-4-6",
            "role": "assistant",
            "usage": {"input_tokens": 45, "cache_creation_input_tokens": 0, "cache_read_input_tokens": 18950, "output_tokens": 185},
            "content": [{"type": "text", "text": "Found the memory leak in `eval.py:42-44`: `model(x)` was executed without `torch.no_grad()` and retained full autograd graphs in `preds`. Added `torch.no_grad()` and `.detach().cpu()`."}],
        },
    }),
    json.dumps({
        "type": "cost-state",
        "sessionId": "demo-claude-01",
        "totalCostUSD": 0.0842,
        "totalDuration": 6100,
    }),
]


def get_builtin_demos() -> dict[str, dict[str, Any]]:
    codex_traj = parse_records(
        parse_jsonl_text(SAMPLE_CODEX_LINES),
        traj_id="demo:codex-idempotency",
        file_path="demo://codex-idempotency.jsonl",
        file_size=sum(len(x) for x in SAMPLE_CODEX_LINES),
        index_title="[Demo] Codex: Fix Checkout Idempotency Race",
    )
    claude_traj = parse_records(
        parse_jsonl_text(SAMPLE_CLAUDE_LINES),
        traj_id="demo:claude-oom-fix",
        file_path="demo://claude-oom-fix.jsonl",
        file_size=sum(len(x) for x in SAMPLE_CLAUDE_LINES),
    )
    claude_traj["title"] = "[Demo] Claude Code: Fix Validation OOM"
    return {
        codex_traj["id"]: codex_traj,
        claude_traj["id"]: claude_traj,
    }
