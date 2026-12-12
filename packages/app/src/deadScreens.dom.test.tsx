// @vitest-environment happy-dom
// No dead or blank screens on a bad connection or blocked storage: a screen or the games file that cannot be fetched says
// so and offers Try again, and storage that throws on every access still lets the app open with its defaults.
import { Suspense } from "react";
import { describe, expect, it, vi } from "vitest";
import { Games, GAMES_FAILED } from "./Games.tsx";
import { lazyScreen, SCREEN_FAILED } from "./lazyScreen.tsx";
import { browserStore } from "./platform/storage.ts";
import { settle, testScreen } from "./test/screen.ts";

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

describe("the games file that cannot be fetched", () => {
  it("says so with Try again, and shows the games after a retry", async () => {
    const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error("offline")).mockResolvedValue("games");
    await render(<Games load={load}>{(g) => <p>{g ?? "waiting"}</p>}</Games>);
    await settle();
    expect(screen.textContent).toContain(GAMES_FAILED);
    expect(screen.querySelector("button")?.style.minHeight).toBe("44px");
    expect(screen.textContent).toContain("waiting");
    await press("Try again");
    expect(screen.textContent).toBe("games");
  });
});

describe("storage that throws on every access", () => {
  it("still gives a store that works in memory", async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get: () => {
        throw new DOMException("blocked", "SecurityError");
      },
    });
    try {
      const store = browserStore();
      expect(await store.get("a")).toBeNull();
      await store.set("a", "1");
      expect(await store.get("a")).toBe("1");
    } finally {
      if (original) Object.defineProperty(globalThis, "localStorage", original);
    }
  });
});
