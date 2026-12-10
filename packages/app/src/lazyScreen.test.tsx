import { Suspense } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { App } from "./App.tsx";
import { lazyScreen, preloadScreens } from "./lazyScreen.tsx";

const props = { clock: () => 0, newSeed: () => "s", newAiSeed: () => 1 };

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

describe("a screen whose file cannot be fetched (#1031)", () => {
  it("is blank, not retried in a loop, and asked for again when it is next opened", async () => {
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
    expect(renderToString(page)).toContain("blank");
    await preloadScreens().catch(() => {});
    expect(renderToString(page)).not.toContain("blank");
    expect(asked).toBe(1);
    expect(renderToString(page)).toContain("blank");
    expect(asked).toBe(2);
    await preloadScreens();
    expect(renderToString(page)).toContain("back");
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
