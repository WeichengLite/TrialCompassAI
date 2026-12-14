import type { EvaluateEvent } from "./schemas";

/** Splits an NDJSON stream into events as chunks arrive. A malformed line becomes an error event. */
export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<EvaluateEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const parse = (line: string): EvaluateEvent => {
    try {
      return JSON.parse(line) as EvaluateEvent;
    } catch {
      return { type: "error", code: "bad-stream", message: "The server sent an unreadable progress event." };
    }
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let i: number;
    while ((i = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, i).trim();
      buffer = buffer.slice(i + 1);
      if (line) yield parse(line);
    }
  }
  if (buffer.trim()) yield parse(buffer.trim());
}
