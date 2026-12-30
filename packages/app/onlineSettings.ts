// Checks the online settings a build is given (vite.config.ts). Everything in a build is public, so a server's secret
// key must never get into one; and with only one of the two settings the app would say online play is not set up, so a
// slip in the settings would pass unnoticed. No message shows a value.

/** Throws when a build must not be made with these settings. Neither set is fine: the app then has no online play. */
export function checkOnlineSettings(url: string | undefined, key: string | undefined): void {
  if (key && isSecretKey(key)) {
    throw new Error("VITE_SUPABASE_ANON_KEY holds a secret key. Use the publishable key, and replace the secret one.");
  }
  if (Boolean(url) !== Boolean(key)) {
    const missing = url ? "VITE_SUPABASE_ANON_KEY" : "VITE_SUPABASE_URL";
    throw new Error(`Only one of the two online settings is set: ${missing} is missing. Set both, or neither.`);
  }
}

/** A new secret key, or an old-style one: a token whose role is not the public one, `anon`. */
function isSecretKey(key: string): boolean {
  const text = key.trim();
  if (text.startsWith("sb_")) return !text.startsWith("sb_publishable_");
  const claims = text.split(".")[1];
  if (claims === undefined) return false;
  try {
    const { role } = JSON.parse(atob(claims.replaceAll("-", "+").replaceAll("_", "/"))) as { role?: unknown };
    return role !== "anon";
  } catch {
    return false;
  }
}
