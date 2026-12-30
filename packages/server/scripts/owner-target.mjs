// Which server an owner tool talks to, and with which key, read from the terminal's settings. Used by
// end-old-matches.mjs, tools/gift-codes.mjs, tools/unmatched-receipts.mjs and tools/balance/export-games.mjs.
// The address and the key must come from the same set of names, so that one project's address is never paired with
// another's key. No message here ever shows a value, since it could be a key.

/**
 * The names for a hosted project, and those `supabase status -o env` prints. The first key that is set is used. The
 * `secret` key opens everything and is only for the owner; the `public` one reads what any player may read.
 */
const NAMES = {
  secret: {
    hosted: { url: "SUPABASE_URL", keys: ["SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"] },
    local: { url: "API_URL", keys: ["SERVICE_ROLE_KEY", "SECRET_KEY"] },
  },
  public: {
    hosted: { url: "SUPABASE_URL", keys: ["SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY"] },
    local: { url: "API_URL", keys: ["ANON_KEY", "PUBLISHABLE_KEY"] },
  },
};

const WRONG_KIND = {
  secret: { prefix: "sb_publishable_", message: "holds a public key; this tool needs the secret key." },
  public: { prefix: "sb_secret_", message: "holds a secret key; this tool needs only the public one." },
};

/** { url, host, key } of the server the settings name, or { refusal }: what is wrong with them, in the owner's words. */
export function ownerTarget(env, kind) {
  const { hosted, local } = NAMES[kind];
  const isSet = (name) => Boolean(env[name]);
  const inHosted = [hosted.url, ...hosted.keys].filter(isSet);
  const inLocal = [local.url, ...local.keys].filter(isSet);
  if (inHosted.length > 0 && inLocal.length > 0) {
    return {
      refusal:
        `The settings mix two sets of names (${inHosted.join(", ")} with ${inLocal.join(", ")}), so the address and ` +
        "the key could belong to different servers. Clear one set.",
    };
  }
  const names = inLocal.length > 0 ? local : hosted;
  const address = env[names.url];
  const keyName = names.keys.find(isSet);
  const key = keyName === undefined ? undefined : env[keyName];
  if (!address || keyName === undefined || !key) {
    return { refusal: `Set ${names.url} and ${names.keys[0]} (or ${names.keys[1]}): the ${kind} key.` };
  }
  if (key.startsWith(WRONG_KIND[kind].prefix)) return { refusal: `${keyName} ${WRONG_KIND[kind].message}` };
  if (!/^https?:\/\//i.test(address) || !URL.canParse(address)) {
    return { refusal: `${names.url} is not a web address.` };
  }
  const { origin, host } = new URL(address);
  return { url: origin, host, key };
}

/** A key of the new kind, which is not a sign-in token and so is never sent as one. */
const isNewKey = (key) => key.startsWith("sb_");

/** The headers that open the database with `key`. */
export function keyHeaders(key) {
  return isNewKey(key) ? { apikey: key } : { apikey: key, Authorization: `Bearer ${key}` };
}

/** `send` for the Supabase client, which adds every key as a sign-in token: a new key's copy there is taken out. */
export function keyFetch(key, send) {
  if (!isNewKey(key)) return send;
  return (input, init) => {
    const headers = new Headers(init?.headers);
    if (headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    return send(input, { ...init, headers });
  };
}
