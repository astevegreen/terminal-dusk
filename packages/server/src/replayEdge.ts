// The glue between the runtime's fetch-style requests and `handleReplay` (#811), kept here, not in the Deno entry,
// so it is tested.
import { serveFetch } from "./edge.ts";
import type { FetchRequest, MakeResponse } from "./edge.ts";
import { handleReplay } from "./replayHandler.ts";
import type { ReplayHandlerDeps } from "./replayHandler.ts";

/** A fetch-style handler around `handleReplay`. An unreadable body counts as an empty one (a 400 for POST). */
export function replayFetchHandler<R>(
  deps: ReplayHandlerDeps,
  respond: MakeResponse<R>,
): (request: FetchRequest) => Promise<R> {
  return serveFetch((request) => handleReplay(deps, request), respond);
}
