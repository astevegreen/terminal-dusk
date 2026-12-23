// What a tester's page may load: the app's own server, online also its server stack, and data: and blob: addresses
// (the AI's worker, pictures drawn in the page). Anything else is a leak or a bug, and is blocked and logged.

/** Whether the page may load `url` when it may reach only the servers `from` (addresses: scheme, host and port). */
export function allowedRequest(url: string, from: readonly string[]): boolean {
  if (url.startsWith("data:") || url.startsWith("blob:")) return true;
  try {
    const { origin } = new URL(url);
    return from.some((server) => new URL(server).origin === origin);
  } catch {
    return false;
  }
}
