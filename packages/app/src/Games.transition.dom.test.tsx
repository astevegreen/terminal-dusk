// @vitest-environment happy-dom
// The games arriving while a screen's own file is still on its way (B21, #1183): the home menu and the keyboard on its
// entry stay, instead of the page going blank with focus on the body.
import { Suspense, act } from "react";
import { describe, expect, it } from "vitest";
import { Games } from "./Games.tsx";
import { settle, testScreen } from "./test/screen.ts";

const { screen, render } = testScreen();

describe("Games", () => {
  it("keeps what is shown, and its focus, when the games arrive and what they open is not ready yet", async () => {
    let arrive!: (games: string) => void;
    const load = new Promise<string>((resolve) => (arrive = resolve));
    let ready!: () => void;
    let isReady = false;
    const fetched = new Promise<void>((resolve) => (ready = resolve)).then(() => (isReady = true));
    // A screen that suspends until its file is fetched, as a lazy screen does.
    function Screen() {
      if (!isReady) throw fetched;
      return <p>the screen</p>;
    }
    await render(
      <Games load={() => load}>
        {(games) => (
          <Suspense fallback={null}>{games === null ? <button type="button">Entry</button> : <Screen />}</Suspense>
        )}
      </Games>,
    );
    await settle();
    const entry = screen.querySelector("button")!;
    entry.focus();
    await act(async () => arrive("games"));
    // React shows a Suspense fallback only after a throttle of 300 ms, so wait it out.
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 400)));
    // The games are here, the screen's file is not: the entry is still drawn (not hidden) and still focused.
    expect(entry.isConnected).toBe(true);
    expect(entry.style.display).not.toBe("none");
    expect(document.activeElement).toBe(entry);
    await act(async () => ready());
    await settle();
    expect(screen.textContent).toBe("the screen");
  });
});
