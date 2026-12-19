import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildPostSplitTranscript, findSplitMarker, inferSplitId, SPLIT_MARKER } from "./return-summary.ts";

const entry = (id: string, type: string, rest: object = {}) => ({ id, type, parentId: null, timestamp: "2026-01-01T00:00:00Z", ...rest }) as any;
const message = (id: string, role: string, content: unknown, rest: object = {}) => entry(id, "message", { message: { role, content, ...rest } });

test("summarises only post-split messages and tool results, not compaction history", () => {
  const branch = [message("a", "user", "secret old history"), message("b", "assistant", "old answer"),
    entry("marker", "custom"), message("c", "user", "new task"),
    message("d", "assistant", [{ type: "toolCall", name: "edit", arguments: { path: "test.ts" } }]),
    message("e", "toolResult", [{ type: "text", text: "failed" }], { toolName: "edit", isError: true }),
    entry("f", "compaction", { summary: "secret old history" })];
  const text = buildPostSplitTranscript(branch, "b");
  assert.match(text, /new task/);
  assert.match(text, /Tool call: edit/);
  assert.match(text, /toolResult \(edit, error\)/);
  assert.doesNotMatch(text, /secret old history|old answer/);
  assert.throws(() => buildPostSplitTranscript(branch, "missing"), /split point/);
});

test("markers are session-specific even after nested clones", () => {
  const marker = (id: string, sessionId: string, parentSession: string, splitId: string) => entry(id, "custom", { customType: SPLIT_MARKER, data: { sessionId, parentSession, splitId } });
  const entries = [marker("m1", "clone1", "/parent", "a"), marker("m2", "clone2", "/clone1", "b")];
  assert.equal(findSplitMarker(entries, "clone2", "/clone1"), "b");
  assert.equal(findSplitMarker(entries, "clone2", "/parent"), undefined);
});

test("legacy clones infer copied prefix from all parent entries, ignoring recreated labels", async () => {
  const dir = await mkdtemp(join(tmpdir(), "pi-return-test-"));
  try {
    const path = join(dir, "parent.jsonl");
    await writeFile(path, [JSON.stringify({ type: "session", id: "parent" }), ...[entry("a", "message"), entry("b", "message"), entry("parent-later", "message")].map((e) => JSON.stringify(e))].join("\n"));
    assert.equal(await inferSplitId([entry("a", "message"), entry("b", "message"), entry("new-label", "label"), entry("c", "message")], path), "b");
    assert.equal(await inferSplitId([entry("unrelated", "message")], path), undefined);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
