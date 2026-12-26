// @vitest-environment happy-dom
// No dead or blank screens on a bad connection or blocked storage: a screen or the games file that cannot be fetched says
// so and offers Try again, and storage that throws on every access still lets the app open with its defaults.
import { Suspense, act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GAMES_FAILED, GAMES_RETRY } from "./Games.tsx";
import { lazyScreen, SCREEN_FAILED } from "./lazyScreen.tsx";
import type { OnlineSetup } from "./online/OnlineScreen.tsx";
import { acted, settle, testScreen } from "./test/screen.ts";

const offline = vi.hoisted(() => ({ games: false, mounted: [] as (OnlineSetup | undefined)[] }));
// The games file is fetched by a dynamic import in appRoot.tsx; the test turns that fetch off and on.
vi.mock("./appGames.ts", async (importOriginal) => {
  if (offline.games) throw new Error("offline");
  return importOriginal();
});

const { screen, render, press } = testScreen();

describe("a screen whose file cannot be fetched", () => {
  it("shows Try again, not a blank page, and the screen once a retry succeeds", async () => {
    let asked = 0;
    const Offline = lazyScreen<object>(() => {
      asked += 1;
      return asked === 1 ? Promise.reject(new Error("offline")) : Promise.resolve(() => <b>back</b>);
    });
    await render(
      <Suspense fallback={<i>blank</i>}>
        <Offline />
      </Suspense>,
    );
    await settle();
    expect(screen.textContent).toContain(SCREEN_FAILED);
    expect(screen.querySelector("button")?.style.minHeight).toBe("44px");
    await press("Try again");
    expect(screen.textContent).toBe("back");
    expect(asked).toBe(2);
  });
});

let closeApp = (): void => {};

/** Mounts the real app (appRoot.tsx) into a #root of its own and waits for what it draws. */
async function openApp(): Promise<HTMLElement> {
  const { mountApp } = await import("./appRoot.tsx");
  const root = document.createElement("div");
  root.id = "root";
  document.body.appendChild(root);
  closeApp = mountApp({ sounds: [] }, undefined);
  await settle();
  return root;
}

/**
 * Closes the app openApp mounted. Left open, it draws again when a file it fetches in the background arrives, and once
 * the page is torn down that fails the whole run with "window is not defined".
 */
async function shutApp(): Promise<void> {
  await acted(closeApp);
  closeApp = () => {};
  document.getElementById("root")?.remove();
}

const blockStorage = (): void => {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get: () => {
      throw new DOMException("blocked", "SecurityError");
    },
  });
};

describe("the app with the games file that cannot be fetched", () => {
  beforeEach(() => {
    offline.games = true;
  });
  afterEach(async () => {
    offline.games = false;
    await shutApp();
  });

  it("opens with a notice and Try again, and the games load once a retry succeeds", async () => {
    const root = await openApp();
    await vi.waitFor(() => expect(root.textContent).toContain(GAMES_FAILED));
    const retry = [...root.querySelectorAll("button")].find((b) => b.textContent === GAMES_RETRY);
    expect(retry).toBeDefined();
    expect(retry!.style.minHeight).toBe("44px");
    expect(root.querySelector("main")).not.toBeNull();
    offline.games = false;
    await act(async () => retry!.click());
    await vi.waitFor(() => expect(root.textContent).not.toContain(GAMES_FAILED));
    expect([...root.querySelectorAll("button")].some((b) => b.textContent === GAMES_RETRY)).toBe(false);
    expect(root.querySelector("main")).not.toBeNull();
  });
});

describe("storage that throws on every access", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  afterEach(async () => {
    await shutApp();
    vi.doUnmock("./appRoot.tsx");
    vi.unstubAllEnvs();
    vi.resetModules();
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else Reflect.deleteProperty(globalThis, "localStorage");
  });

  it("still lets the app open, with its defaults", async () => {
    blockStorage();
    const root = await openApp();
    expect(root.querySelector("main")).not.toBeNull();
    expect(root.textContent).not.toBe("");
  });

  it("still gives online play a store that works in memory (main.tsx)", async () => {
    blockStorage();
    vi.resetModules();
    vi.doMock("./appRoot.tsx", () => ({
      mountApp: (_sounds: unknown, online?: OnlineSetup) => void offline.mounted.push(online),
    }));
    vi.stubEnv("VITE_SUPABASE_URL", "https://fake.supabase.test");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "fake-anon-key");
    await import("./main.tsx");
    const store = offline.mounted.at(-1)!.store;
    expect(await store.get("online-a")).toBeNull();
    await store.set("online-a", "1");
    expect(await store.get("online-a")).toBe("1");
  });
});
