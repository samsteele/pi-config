import { createReadStream } from "node:fs";

export async function readSessionParent(sessionFile: string): Promise<string | undefined> {
  const stream = createReadStream(sessionFile, { encoding: "utf8" });
  let header = "";

  try {
    for await (const chunk of stream) {
      const newline = chunk.indexOf("\n");
      header += newline === -1 ? chunk : chunk.slice(0, newline);
      if (newline !== -1) break;
    }
  } finally {
    stream.destroy();
  }

  try {
    const parentSession: unknown = (JSON.parse(header) as { parentSession?: unknown }).parentSession;
    return typeof parentSession === "string" && parentSession.length > 0 ? parentSession : undefined;
  } catch {
    return undefined;
  }
}
