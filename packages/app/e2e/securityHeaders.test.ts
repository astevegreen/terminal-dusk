// The security headers the web build sends (securityHeaders.ts): every page gets a content security policy that
// loads only the app's own files and its Supabase project, the pay page alone may load Paddle, and nothing may frame
// either page. The build writes them as Cloudflare's `_headers` file.
import { describe, expect, it } from "vitest";
import { appPolicy, headerRules, headersFile, headersFor, payPolicy, supabaseOrigin } from "../securityHeaders.ts";

const SUPABASE = "https://abc.supabase.co";
const CSP = "Content-Security-Policy";

/** A policy as directive name to its sources. */
const directives = (policy: string): Map<string, string[]> =>
  new Map(
    policy.split(";").map((part) => {
      const [name = "", ...sources] = part.trim().split(/\s+/);
      return [name, sources];
    }),
  );

describe("the app's content security policy", () => {
  const app = directives(appPolicy(SUPABASE));

  it("runs only the app's own scripts: no inline script, no eval, no other site", () => {
    expect(app.get("script-src")).toEqual(["'self'"]);
    expect(app.get("default-src")).toEqual(["'self'"]);
    expect(appPolicy(SUPABASE)).not.toMatch(/unsafe-eval|paddle|\*/);
  });

  it("talks only to itself and the Supabase project it was built for", () => {
    expect(app.get("connect-src")).toEqual(["'self'", SUPABASE]);
    expect(directives(appPolicy(null)).get("connect-src")).toEqual(["'self'"]);
  });

  it("allows the inline AI worker and inline images, and no plugins, frames or base change", () => {
    expect(app.get("worker-src")).toEqual(["'self'", "blob:"]);
    expect(app.get("img-src")).toEqual(["'self'", "data:", "blob:"]);
    expect(app.get("object-src")).toEqual(["'none'"]);
    expect(app.get("frame-src")).toEqual(["'none'"]);
    expect(app.get("base-uri")).toEqual(["'none'"]);
    expect(app.get("frame-ancestors")).toEqual(["'none'"]);
  });
});

describe("the pay page's content security policy", () => {
  const pay = directives(payPolicy());

  it("adds Paddle's script and checkout frames, and nothing else from outside", () => {
    expect(pay.get("script-src")).toEqual(["'self'", "https://cdn.paddle.com"]);
    expect(pay.get("frame-src")).toEqual(["https://*.paddle.com"]);
    expect(pay.get("connect-src")).toEqual(["'self'", "https://*.paddle.com"]);
    expect(pay.get("frame-ancestors")).toEqual(["'none'"]);
    expect(payPolicy()).not.toMatch(/unsafe-eval|supabase/);
  });
});

describe("the headers by path, as Cloudflare applies the rules", () => {
  const rules = headerRules(SUPABASE);

  it("gives the app's pages the app's policy and the other headers", () => {
    for (const path of ["/", "/index.html", "/assets/index-abc.js"]) {
      const headers = headersFor(rules, path);
      expect(headers[CSP]).toBe(appPolicy(SUPABASE));
      expect(headers["X-Content-Type-Options"]).toBe("nosniff");
      expect(headers["X-Frame-Options"]).toBe("DENY");
      expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
      expect(headers["Permissions-Policy"]).toBe("camera=(), microphone=(), geolocation=()");
    }
  });

  it("gives the pay page only the pay policy, with the other headers kept", () => {
    for (const path of ["/pay", "/pay/", "/pay/index.html"]) {
      const headers = headersFor(rules, path);
      expect(headers[CSP]).toBe(payPolicy());
      expect(headers["X-Frame-Options"]).toBe("DENY");
    }
    expect(headersFor(rules, "/payment")[CSP]).toBe(appPolicy(SUPABASE));
  });

  it("writes the file with the pay rules taking the app's policy off before setting their own", () => {
    const file = headersFile(rules);
    expect(file.startsWith("/*\n")).toBe(true);
    expect(file).toContain(`/pay/*\n  ! ${CSP}\n  ${CSP}: ${payPolicy()}\n`);
    expect(file).toContain(`/pay\n  ! ${CSP}\n`);
    // Cloudflare reads one header per line, so no value may break a line.
    for (const line of file.split("\n")) expect(line).not.toMatch(/\r/);
  });
});

describe("the Supabase origin from the build's settings", () => {
  it("keeps only the origin, and is none when unset", () => {
    expect(supabaseOrigin("https://abc.supabase.co/rest/v1/")).toBe(SUPABASE);
    expect(supabaseOrigin("http://127.0.0.1:44321")).toBe("http://127.0.0.1:44321");
    expect(supabaseOrigin(undefined)).toBeNull();
    expect(supabaseOrigin("")).toBeNull();
  });

  it("stops the build on an address that is not http(s)", () => {
    expect(() => supabaseOrigin("not a url")).toThrow(/not a URL/);
    expect(() => supabaseOrigin("javascript:alert(1)")).toThrow(/not http/);
  });
});
