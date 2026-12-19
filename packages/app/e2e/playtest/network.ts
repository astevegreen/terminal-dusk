// What the playtest's page may load: the app's own server, and data: and blob: addresses (the AI's worker, pictures
// drawn in the page). Anything else is a leak or a bug, and is blocked and logged.

/** Whether the page may load `url` when the app is served from `origin` (scheme, host and port). */
export function allowedRequest(url: string, origin: string): boolean {
  if (url.startsWith("data:") || url.startsWith("blob:")) return true;
  try {
    return new URL(url).origin === new URL(origin).origin;
  } catch {
    return false;
  }
}
