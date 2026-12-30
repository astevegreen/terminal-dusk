// Checks the online settings a build is given (vite.config.ts). Everything in a build is public, so a server's secret
// key must never get into one; and with only one of the two settings the app would say online play is not set up, so a
// slip in the settings would pass unnoticed. No message shows a value.

/** Throws when a build must not be made with these settings. Neither set is fine: the app then has no online play. */
export function checkOnlineSettings(url: string | undefined, key: string | undefined): void {
  // The address too: a key put there by mistake would otherwise be printed as "not a URL" (securityHeaders.ts).
  for (const [name, value] of [
    ["VITE_SUPABASE_URL", url],
    ["VITE_SUPABASE_ANON_KEY", key],
  ]) {
    if (value && isSecretKey(value)) {
      throw new Error(
        `${name} holds a secret key. Use the publishable key, and make a new secret key: this one may have been seen.`,
      );
    }
  }
  if (Boolean(url) !== Boolean(key)) {
    const missing = url ? "VITE_SUPABASE_ANON_KEY" : "VITE_SUPABASE_URL";
    throw new Error(`Only one of the two online settings is set: ${missing} is missing. Set both, or neither.`);
  }
}

/** A new secret key, or an old-style one: a token whose role is not the public one, `anon`. */
function isSecretKey(key: string): boolean {
  const text = key.trim();
  // Anywhere in the text: a key may be pasted with quotes or its name around it.
  if (text.includes("sb_secret_")) return true;
  const claims = text.split(".")[1];
  if (claims === undefined) return false;
  try {
    const { role } = JSON.parse(atob(claims.replaceAll("-", "+").replaceAll("_", "/"))) as { role?: unknown };
    return role !== "anon";
  } catch {
    return false;
  }
}
