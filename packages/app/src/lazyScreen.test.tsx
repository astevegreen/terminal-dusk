import { Suspense } from "react";
import { renderToString } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { App } from "./App.tsx";
import { lazyScreen, preloadScreens } from "./lazyScreen.tsx";
import * as appScreens from "./lazyScreens.tsx";
import { preloadOnly } from "./test/preloadOnly.ts";

const props = { clock: () => 0, newSeed: () => "s", newAiSeed: () => 1 };

// preloadScreens fetches every screen, the app's real ones too, so the first test that called it also paid for
// importing all of them: over Vitest's 5 s under a busy gate. The app's screens are fetched once here first, with a
// time to match; each test's own preloadScreens then fetches only the stand-in screens it makes.
const IMPORT_EVERY_SCREEN_MS = 60_000;
beforeAll(() => preloadOnly(...Object.values(appScreens)), IMPORT_EVERY_SCREEN_MS);

describe("a screen fetched when first opened (#1031)", () => {
  const Hello = lazyScreen<{ name: string }>(() => Promise.resolve(({ name }) => <p>Hello {name}</p>));
  const page = (
    <Suspense fallback={<i>blank</i>}>
      <Hello name="Lio" />
    </Suspense>
  );

  it("shows the fallback until its file has arrived, then the screen at once, with the props it is given", async () => {
    expect(renderToString(page)).toContain("blank");
    await preloadScreens();
    const shown = renderToString(page);
    expect(shown).toContain("Hello");
    expect(shown).toContain("Lio");
    expect(shown).not.toContain("blank");
  });

  it("fetches the file once, however many times it is shown or preloaded", async () => {
    let fetched = 0;
    const Once = lazyScreen<object>(() => {
      fetched += 1;
      return Promise.resolve(() => <b>once</b>);
    });
    await preloadScreens();
    await preloadScreens();
    renderToString(<Once />);
    expect(fetched).toBe(1);
  });
});

describe("the home screen while the games are still being fetched (#1031)", () => {
  it("shows the home screen at once, with no words added", () => {
    const out = renderToString(<App {...props} gamesPending />);
    expect(out).toContain("Play against the AI");
    expect(out).not.toMatch(/loading/i);
  });

  it("shows a blank page, not a game of the wrong kind, for a watch link until they arrive", () => {
    const online = {
      auth: { url: "http://x.test", anonKey: "k", fetch: () => Promise.reject(new Error("offline")) },
    } as never;
    expect(renderToString(<App {...props} online={online} watch="match-1" gamesPending />)).not.toContain("Watching");
  });
});

describe("a screen whose background fetch failed (#1137)", () => {
  it("is not fetched in a loop, is fetched once more when opened, and then shows", async () => {
    let asked = 0;
    const Offline = lazyScreen<object>(() => {
      asked += 1;
      return asked === 1 ? Promise.reject(new Error("offline")) : Promise.resolve(() => <b>back</b>);
    });
    const page = (
      <Suspense fallback={<i>blank</i>}>
        <Offline />
      </Suspense>
    );
    await preloadScreens().catch(() => {});
    expect(asked).toBe(1);
    expect(renderToString(page)).toContain("blank");
    expect(asked).toBe(2);
    await preloadScreens();
    expect(asked).toBe(2);
    expect(renderToString(page)).toContain("back");
  });
});

describe("one screen preloaded on its own (#1184)", () => {
  it("fetches only that screen: another one still waits for its own file", async () => {
    let fetchedA = 0;
    let fetchedB = 0;
    const A = lazyScreen<object>(() => {
      fetchedA += 1;
      return Promise.resolve(() => <b>a</b>);
    });
    const B = lazyScreen<object>(() => {
      fetchedB += 1;
      return Promise.resolve(() => <b>b</b>);
    });
    await A.preload();
    expect([fetchedA, fetchedB]).toEqual([1, 0]);
    expect(
      renderToString(
        <Suspense fallback={<i>blank</i>}>
          <A />
        </Suspense>,
      ),
    ).toContain("a");
    expect(
      renderToString(
        <Suspense fallback={<i>blank</i>}>
          <B />
        </Suspense>,
      ),
    ).toContain("blank");
  });
});
