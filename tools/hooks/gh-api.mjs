// bash-guard's reading of gh api calls: whether one only reads, and whether one needs the owner by day (a delete, a
// settings endpoint, a GraphQL mutation on a repository, another host).

// gh api flags that take a value: short ones may be bundled (-iXPOST) or joined (-Ftitle=x).
const API_SHORT_VALUE = "HXfFqtp";
const API_LONG_VALUE = new Set(["--header", "--method", "--field", "--raw-field", "--input", "--jq", "--template", "--preview", "--hostname", "--cache"]);
const API_METHOD = new Set(["-X", "--method"]);
const API_BODY = new Set(["-f", "-F", "--field", "--raw-field", "--input"]);

// A gh api call only reads when its method is GET or HEAD and it sends nothing from this PC elsewhere.
// Fields without a method mean POST, GraphQL can hold a mutation, `-F key=@file` and --input send a
// local file, --hostname or a full URL reach another host, and a $ or backtick could expand into anything.
export function apiReads(args) {
  if (args.some((a) => /[$`]/.test(a))) return false;
  const { flags, endpoints } = apiWords(args);
  const methods = flags.filter(([flag]) => API_METHOD.has(flag)).map(([, v]) => v.toUpperCase());
  const body = flags.some(([flag]) => API_BODY.has(flag));
  const sends = flags.some(([flag, v]) => ["--input", "--hostname"].includes(flag) || (["-F", "--field"].includes(flag) && /^[^=]*=@/.test(v)));
  if (sends || endpoints.some((e) => e === "graphql" || e.includes("://"))) return false;
  if (body && !methods.length) return false;
  return methods.every((m) => m === "GET" || m === "HEAD");
}

// A gh api call's words: the flags that take a value, each with its value (no leading `=`), and the other bare words.
function apiWords(args) {
  const flags = [];
  const endpoints = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const option = a.startsWith("-") && a.length > 1 ? valueOption(a) : undefined;
    if (option === undefined) endpoints.push(a);
    else if (option) flags.push([option.flag, String(option.value ?? args[++i] ?? "").replace(/^=/, "")]);
  }
  return { flags, endpoints };
}

// The flag in an option word that takes a value, with the value when the word holds it (`--jq=x`, `-iXPOST`), or null.
function valueOption(word) {
  if (word.startsWith("--")) {
    const eq = word.indexOf("=");
    const flag = eq < 0 ? word : word.slice(0, eq);
    if (!API_LONG_VALUE.has(flag)) return null;
    return { flag, value: eq < 0 ? undefined : word.slice(eq + 1) };
  }
  let j = 1;
  while (j < word.length && !API_SHORT_VALUE.includes(word[j])) j++;
  if (j === word.length) return null;
  return { flag: `-${word[j]}`, value: j + 1 < word.length ? word.slice(j + 1) : undefined };
}

// gh api calls that still ask the owner by day: a DELETE, an endpoint that holds the settings of a repository, an
// organisation or the account, a GraphQL mutation on a repository or its protection or one that deletes or transfers,
// and a call to another host. Each word is checked with its quotes and backslashes taken out, so quoting can't hide one.
export const unquote = (w) => String(w ?? "").replace(/["'\\]/g, "");
const API_METHOD_WORD = /^(-[a-z]*X|--method)$/i;
const API_DELETE = /^(-[a-z]*X|--method)[=\s]?delete$/i;
const ACCOUNT_AREAS = new Set(["orgs", "user", "admin", "enterprises"]);
const REPO_SETTINGS = new Set([
  "rulesets", "collaborators", "invitations", "hooks", "keys", "environments", "pages", "transfer", "topics",
  "vulnerability-alerts", "automated-security-fixes",
]);
// An endpoint that holds settings: an organisation, the account or the server (orgs/…, user, admin, enterprises), a
// repository itself (repos/<owner>/<repo>), or one of its settings: the areas above, <any>/secrets or /variables,
// actions/permissions, and a branch's protection or rename (the branch name may hold slashes). Read a path part at a
// time, with one leading and one trailing slash and the query left out.
function settingsEndpoint(word) {
  const parts = word.split("?")[0].replace(/^\//, "").replace(/\/$/, "").toLowerCase().split("/");
  const [area, owner, repo, setting, next] = parts;
  if (ACCOUNT_AREAS.has(area)) return true;
  if (area !== "repos" || !owner || !repo) return false;
  if (setting === undefined || REPO_SETTINGS.has(setting)) return true;
  if (/^[\w-]+$/.test(setting) && (next === "secrets" || next === "variables")) return true;
  if (setting === "actions") return next === "permissions";
  return setting === "branches" && parts.slice(5).some((p) => p === "protection" || p === "rename");
}
// Checked only in a GraphQL mutation, so a comment body that says "delete (…)" doesn't ask. Read queries spell
// `repository(` with a small r.
const GRAPHQL_OWNER = /\b(delete|transfer)\w*\s*\(|\b\w*(Repository|BranchProtectionRule|Ruleset)\w*\s*\(/;
// A field (`key=value`, `-fkey=value`, `--field=key=value`) may hold a link; only a bare word is an endpoint URL.
// The key's characters take in a leading -f or --field=, so the key alone is matched.
const FIELD = /^[\w.[\]-]+=/;
const otherHost = (w) => /^--hostname(=|$)/.test(w) || /^GH_(HOST|ENTERPRISE_TOKEN)=/i.test(w) || (w.includes("://") && !FIELD.test(w));

export function apiNeedsOwner(words) {
  const ws = words.map(unquote);
  const mutation = ws.some((w) => /^\/?graphql([/?#]|$)/i.test(w)) && ws.some((w) => /\bmutation\b/i.test(w));
  return ws.some((w, i) => API_DELETE.test(w) || (API_METHOD_WORD.test(w) && /^delete$/i.test(ws[i + 1] ?? ""))
    || settingsEndpoint(w) || (mutation && GRAPHQL_OWNER.test(w)) || otherHost(w));
}
