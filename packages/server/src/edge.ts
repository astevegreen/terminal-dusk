// The glue every Edge Function shares: turning the runtime's fetch-style requests into the plain-data
// requests the handlers take and back, and the Supabase sign-in check. Kept here, not in the Deno entries, so
// it is tested; the server's tsconfig has no DOM types, so the request and response are described by the few
// members used.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PlayerId } from "@terminal-dusk/host";
import { refusal } from "./http.ts";
import { utf8 } from "./webhookSignature.ts";
import type { HttpReply, HttpRequest } from "./http.ts";

/** The parts of a fetch `Request` the functions read. */
export type FetchRequest = { method: string; headers: { get(name: string): string | null }; text(): Promise<string> };
/** Makes the runtime's `Response`. A null body is required for 204. */
export type MakeResponse<R> = (body: string | null, init: { status: number; headers: Record<string, string> }) => R;

/** The most body a function reads, in bytes: every request the app sends is far smaller. */
export const MAX_BODY_BYTES = 64 * 1024;

/** The reply to a body over the limit. */
export const tooLarge = (): HttpReply => refusal(413, "tooLarge", "The request is too large.");

/**
 * The request's body text, or null when it is over `max` bytes: a declared length over it is refused before the
 * body is read. An unreadable body counts as an empty one.
 */
export async function readBody(request: FetchRequest, max = MAX_BODY_BYTES): Promise<string | null> {
  try {
    // A declared length that is not a number is ignored: the length of the body read still decides.
    const declared = Number(request.headers.get("content-length") ?? "0");
    if (declared > max) return null;
    const body = await request.text();
    return utf8Length(body) > max ? null : body;
  } catch {
    return "";
  }
}

/** The UTF-8 length of `text` in bytes. */
const utf8Length = (text: string): number => utf8(text).length;

/** One header's value; null when it is missing or the headers can't be read. */
function header(request: FetchRequest, name: string): string | null {
  try {
    return request.headers.get(name);
  } catch {
    return null;
  }
}

/** A fetch-style handler around a plain-data one. An unreadable body counts as an empty one (a 400 for POST). */
export function serveFetch<R>(
  handle: (request: HttpRequest) => Promise<HttpReply>,
  respond: MakeResponse<R>,
): (request: FetchRequest) => Promise<R> {
  return async (request) => {
    const authorization = header(request, "authorization");
    const sweepSecret = header(request, "x-sweep-secret");
    const body = await readBody(request);
    const reply =
      body === null ? tooLarge() : await handle({ method: request.method, authorization, sweepSecret, body });
    return respond(reply.status === 204 ? null : reply.body, { status: reply.status, headers: reply.headers });
  };
}

/** Signs a caller in by their access token with a service-role client: their user id, or null. */
export const supabaseAuthenticate =
  (db: SupabaseClient) =>
  async (token: string): Promise<PlayerId | null> => {
    const { data, error } = await db.auth.getUser(token);
    return error || !data.user ? null : data.user.id;
  };
