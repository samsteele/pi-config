import { readFile } from "node:fs/promises";
import type { SessionEntry } from "@earendil-works/pi-coding-agent";

export const SPLIT_MARKER = "return-split-point";

type SplitData = { sessionId: string; parentSession: string; splitId: string };

/** Find this session's own marker, not a marker inherited from an ancestor. */
export function findSplitMarker(entries: SessionEntry[], sessionId: string, parentSession: string): string | undefined {
  for (const entry of entries) {
    if (entry.type !== "custom" || entry.customType !== SPLIT_MARKER) continue;
    const data = entry.data as Partial<SplitData> | undefined;
    if (data?.sessionId === sessionId && data.parentSession === parentSession && typeof data.splitId === "string") {
      return data.splitId;
    }
  }
  return undefined;
}

/** Compatibility for clones made before the marker was installed. */
export async function inferSplitId(branch: SessionEntry[], parentSession: string): Promise<string | undefined> {
  const lines = (await readFile(parentSession, "utf8")).split("\n");
  const parentIds = new Set<string>();
  for (const line of lines) {
    if (!line.trim()) continue;
    const entry = JSON.parse(line) as { type?: string; id?: unknown };
    if (entry.type !== "session" && entry.type !== "label" && typeof entry.id === "string") parentIds.add(entry.id);
  }
  let splitId: string | undefined;
  for (const entry of branch) {
    // Labels are regenerated when Pi clones a session, so their IDs are not shared.
    if (entry.type === "label") continue;
    if (!parentIds.has(entry.id)) break;
    splitId = entry.id;
  }
  return splitId;
}

function contentText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((block) => {
    if (!block || typeof block !== "object") return "";
    if (block.type === "text" && typeof block.text === "string") return block.text;
    if (block.type === "toolCall") return `Tool call: ${block.name} ${JSON.stringify(block.arguments ?? {})}`;
    if (block.type === "image") return "[image omitted]";
    return "";
  }).filter(Boolean).join("\n");
}

/** Use raw post-split entries, not compaction summaries that can contain pre-split history. */
export function buildPostSplitTranscript(branch: SessionEntry[], splitId: string): string {
  const splitIndex = branch.findIndex((entry) => entry.id === splitId);
  if (splitIndex < 0) throw new Error("The active branch no longer contains the clone's split point. Navigate back to the clone branch before returning.");
  const sections: string[] = [];
  for (const entry of branch.slice(splitIndex + 1)) {
    if (entry.type === "message") {
      const message = entry.message;
      if (message.role !== "user" && message.role !== "assistant" && message.role !== "toolResult") continue;
      const text = contentText(message.content).trim();
      if (text) sections.push(`${message.role}${message.role === "toolResult" ? ` (${message.toolName}${message.isError ? ", error" : ""})` : ""}:\n${text}`);
    } else if (entry.type === "custom_message") {
      const text = contentText(entry.content).trim();
      if (text) sections.push(`Extension message:\n${text}`);
    }
  }
  return sections.join("\n\n");
}
