// The security headers the web build sends (Tier 4, client and shells; Decision (architect) in the pull request).
// One list of rules, keyed by path as Cloudflare's static-assets `_headers` file keys them, feeds both that file (the
// build writes it into dist/) and `vite preview`, so the built-app e2e suites run under the policy players get.
// Build-time only: no Node imports, nothing from src/.
//
// The app loads only its own files, plus the Supabase project it was built for (fetch only, no websockets). The AI's
// worker is built inline, so it starts from a blob: address. The pay page alone may load Paddle's script and frames.
// The Electron and Capacitor shells never read `_headers`: they need their own policy (docs/follow-ups.md).

/** One `_headers` rule: a path pattern, headers it takes off what earlier rules set, and headers it sets. */
export type HeaderRule = Readonly<{
  path: string;
  detach: readonly string[];
  headers: Readonly<Record<string, string>>;
}>;

const CSP = "Content-Security-Policy";

const policy = (directives: Readonly<Record<string, readonly string[]>>): string =>
  Object.entries(directives)
    .map(([name, sources]) => [name, ...sources].join(" "))
    .join("; ");

/** The directives both pages share; each page adds the sources it needs. */
const BASE = {
  "default-src": ["'self'"],
  "object-src": ["'none'"],
  "base-uri": ["'none'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'none'"],
} as const;

const PADDLE = "https://*.paddle.com";
const PADDLE_SCRIPT = "https://cdn.paddle.com";

/** The Supabase project's origin from the build's VITE_SUPABASE_URL; none when it is unset. Throws on a bad URL. */
export function supabaseOrigin(url: string | undefined): string | null {
  if (url === undefined || url === "") return null;
  if (!URL.canParse(url)) throw new Error(`VITE_SUPABASE_URL is not a URL: ${url}`);
  const { origin, protocol } = new URL(url);
  if (protocol !== "https:" && protocol !== "http:") throw new Error(`VITE_SUPABASE_URL is not http(s): ${url}`);
  return origin;
}

/** The app's policy: its own files, the inline AI worker, inline images, and the Supabase project when there is one. */
export function appPolicy(supabase: string | null): string {
  return policy({
    ...BASE,
    "script-src": ["'self'"],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "media-src": ["'self'"],
    "font-src": ["'self'"],
    "worker-src": ["'self'", "blob:"],
    "connect-src": supabase === null ? ["'self'"] : ["'self'", supabase],
    "frame-src": ["'none'"],
  });
}

/** The pay page's policy: its own files and Paddle's checkout (script, frames, requests, images). */
export function payPolicy(): string {
  return policy({
    ...BASE,
    "script-src": ["'self'", PADDLE_SCRIPT],
    "style-src": ["'self'", "'unsafe-inline'", PADDLE_SCRIPT],
    "img-src": ["'self'", "data:", PADDLE],
    "font-src": ["'self'"],
    "connect-src": ["'self'", PADDLE],
    "frame-src": [PADDLE],
  });
}

/** Sent with every file: no sniffing, no framing, the origin only to other sites, no camera, microphone or location. */
const EVERY_FILE = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
} as const;

/** The rules, in order: every path gets the app's policy, and the pay page swaps it for its own. */
export function headerRules(supabase: string | null): HeaderRule[] {
  const pay = { detach: [CSP], headers: { [CSP]: payPolicy() } };
  return [
    { path: "/*", detach: [], headers: { ...EVERY_FILE, [CSP]: appPolicy(supabase) } },
    { path: "/pay", ...pay },
    { path: "/pay/*", ...pay },
  ];
}

/** The rules as Cloudflare's `_headers` file. */
export function headersFile(rules: readonly HeaderRule[]): string {
  const block = (rule: HeaderRule): string =>
    [
      rule.path,
      ...rule.detach.map((name) => `  ! ${name}`),
      ...Object.entries(rule.headers).map(([name, value]) => `  ${name}: ${value}`),
    ].join("\n");
  return `${rules.map(block).join("\n\n")}\n`;
}

/** True when `pattern` (a `_headers` path, where `*` matches anything, even nothing) matches `path`. */
export function pathMatches(pattern: string, path: string): boolean {
  if (!pattern.includes("*")) return pattern === path;
  const prefix = pattern.slice(0, pattern.indexOf("*"));
  return pattern.endsWith("*") && pattern.indexOf("*") === pattern.length - 1 && path.startsWith(prefix);
}

/** The headers a request for `path` gets: each matching rule in order takes off its detached headers, then sets its own. */
export function headersFor(rules: readonly HeaderRule[], path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rule of rules) {
    if (!pathMatches(rule.path, path)) continue;
    for (const name of rule.detach) delete out[name];
    Object.assign(out, rule.headers);
  }
  return out;
}
