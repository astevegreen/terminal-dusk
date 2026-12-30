// The key the Edge Functions open the database with. A newer Supabase project gives its functions
// SUPABASE_SECRET_KEYS, a JSON object of its secret keys by name; an older one, and the local stack, give
// SUPABASE_SERVICE_ROLE_KEY. No error here ever shows a value, since a function's errors reach its log.

/** The part of `Deno.env` the functions use. */
export type FunctionEnv = { get(name: string): string | undefined };

/** The value of `name`; throws, naming only the variable, when it is unset or empty. */
export function requiredEnv(env: FunctionEnv, name: string): string {
  const value = env.get(name);
  if (!value) throw new Error(`The ${name} environment variable is not set.`);
  return value;
}

/**
 * The server's database key: the `default` key in SUPABASE_SECRET_KEYS, else SUPABASE_SERVICE_ROLE_KEY. A set but
 * unusable SUPABASE_SECRET_KEYS throws rather than falling back, so a broken setting is seen at once.
 */
export function serverKey(env: FunctionEnv): string {
  const keys = env.get("SUPABASE_SECRET_KEYS");
  if (!keys) return requiredEnv(env, "SUPABASE_SERVICE_ROLE_KEY");
  const key = defaultKey(keys);
  if (key === null) throw new Error("The SUPABASE_SECRET_KEYS environment variable holds no usable `default` key.");
  return key;
}

function defaultKey(json: string): string | null {
  let keys: unknown;
  try {
    keys = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof keys !== "object" || keys === null || !Object.hasOwn(keys, "default")) return null;
  const key = (keys as { default: unknown }).default;
  return typeof key === "string" && key.trim() !== "" ? key : null;
}
