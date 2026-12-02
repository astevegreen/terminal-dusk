// Gzipped JSON with the runtime's built-in CompressionStream and DecompressionStream (Node 24 and Deno), so the
// replay archive needs no new dependency (#811). The server's tsconfig has no DOM types, so the few globals used
// are described here.

type Chunk = Uint8Array;
type Reader = { read(): Promise<{ done: boolean; value?: Chunk }> };
type Writer = { write(chunk: Chunk): Promise<void>; close(): Promise<void> };
type Transform = { readable: { getReader(): Reader }; writable: { getWriter(): Writer } };
type Runtime = {
  CompressionStream: new (format: "gzip") => Transform;
  DecompressionStream: new (format: "gzip") => Transform;
  TextEncoder: new () => { encode(text: string): Chunk };
  TextDecoder: new (label?: string, options?: { fatal?: boolean }) => { decode(bytes: Chunk): string };
};
const runtime = globalThis as unknown as Runtime;

/** `value` as JSON text, gzipped. */
export function gzipJson(value: unknown): Promise<Uint8Array> {
  return through(new runtime.CompressionStream("gzip"), new runtime.TextEncoder().encode(JSON.stringify(value)));
}

/** The JSON value in gzipped `bytes`. It rejects when the bytes are not gzip or not JSON. */
export async function gunzipJson(bytes: Uint8Array): Promise<unknown> {
  const plain = await through(new runtime.DecompressionStream("gzip"), bytes);
  return JSON.parse(new runtime.TextDecoder("utf-8", { fatal: true }).decode(plain)) as unknown;
}

/** Runs `bytes` through a transform stream, reading while it writes so a full stream never stalls. */
async function through(stream: Transform, bytes: Uint8Array): Promise<Uint8Array> {
  const writer = stream.writable.getWriter();
  const written = writer.write(bytes).then(() => writer.close());
  // When the bytes are bad the reader rejects with the same failure; this keeps the writer's from going unhandled.
  written.catch(() => undefined);
  const reader = stream.readable.getReader();
  const chunks: Chunk[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      length += value.length;
    }
  }
  await written;
  const out = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}
