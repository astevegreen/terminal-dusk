// Vite settings for `pnpm dev`, `vite build` and the app's Vitest run.
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import type { Plugin } from "vite";
import manifest from "./public/sounds/manifest.json" with { type: "json" };
import { checkOnlineSettings } from "./onlineSettings.ts";
import { headerRules, headersFile, headersFor, supabaseOrigin } from "./securityHeaders.ts";
import type { HeaderRule } from "./securityHeaders.ts";

/**
 * The sound manifest as the module `virtual:sound-manifest`, built into the app. It lives in public/ beside the files
 * it lists, and Vite does not let source import from there; this file may. The type is declared in
 * src/soundManifest.d.ts.
 */
const soundManifest: Plugin = {
  name: "sound-manifest",
  resolveId: (id) => (id === "virtual:sound-manifest" ? "\0virtual:sound-manifest" : null),
  load: (id) => (id === "\0virtual:sound-manifest" ? `export default ${JSON.stringify(manifest)};` : null),
};

/**
 * The security headers (securityHeaders.ts): written into the build as Cloudflare's `_headers` file, for the
 * Supabase project the build is for, and sent by `vite preview` path by path, so the built-app e2e suites run under
 * them. The dev server sends none: its React refresh needs an inline script.
 */
const rulesFor = (mode: string): HeaderRule[] =>
  headerRules(supabaseOrigin(loadEnv(mode, import.meta.dirname).VITE_SUPABASE_URL));

/** Stops a build that was given a secret key or only one of the two online settings (onlineSettings.ts). */
const onlineSettings: Plugin = {
  name: "online-settings",
  apply: "build",
  configResolved(config) {
    const env = loadEnv(config.mode, import.meta.dirname);
    checkOnlineSettings(env["VITE_SUPABASE_URL"], env["VITE_SUPABASE_ANON_KEY"]);
  },
};

let buildMode = "production";
const securityHeaders: Plugin = {
  name: "security-headers",
  configResolved(config) {
    buildMode = config.mode;
  },
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "_headers", source: headersFile(rulesFor(buildMode)) });
  },
  configurePreviewServer(server) {
    const rules = rulesFor(server.config.mode);
    server.middlewares.use((request, response, next) => {
      const path = new URL(request.url ?? "/", "http://localhost").pathname;
      for (const [name, value] of Object.entries(headersFor(rules, path))) response.setHeader(name, value);
      next();
    });
  },
};

export default defineConfig({
  plugins: [react(), soundManifest, onlineSettings, securityHeaders],
  // Two pages: the app, and the web checkout's pay page (#685), which the server's checkout address points at.
  build: {
    rolldownOptions: {
      input: { main: `${import.meta.dirname}/index.html`, pay: `${import.meta.dirname}/pay/index.html` },
    },
  },
});
