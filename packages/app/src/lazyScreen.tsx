// Screens the first page load does not need are fetched when first opened (#1031). Vite splits each `import()` into its
// own file. A screen already fetched renders at once, so a test that calls preloadScreens() first keeps its checks
// synchronous. While one is fetched, React shows the nearest Suspense fallback, which has no words (App.tsx).
import { useReducer } from "react";
import type { ComponentType, ReactElement } from "react";

export const SCREEN_FAILED = "Couldn't load this screen.";
export const SCREEN_RETRY = "Try again";

const preloads: Array<() => Promise<unknown>> = [];

/** A screen that is fetched the first time it is shown. `load` imports its module and picks the component. */
export function lazyScreen<P extends object>(load: () => Promise<ComponentType<P>>) {
  let loaded: ComponentType<P> | undefined;
  let pending: Promise<unknown> | undefined;
  let failed = false;
  const preload = (): Promise<unknown> => {
    pending ??= load().then(
      (screen) => {
        loaded = screen;
      },
      (error: unknown) => {
        // Forgotten, so the next time the screen is opened its file is asked for again.
        pending = undefined;
        throw error;
      },
    );
    return pending;
  };
  preloads.push(preload);
  function LazyScreen(props: Readonly<P>): ReactElement {
    const [, again] = useReducer((n: number) => n + 1, 0);
    if (!loaded) {
      // A fetch that failed while this screen was being opened says so, with a button that asks again. One that
      // failed in the background (preloadScreens) is simply asked for again here.
      if (failed) {
        const retry = () => {
          failed = false;
          again();
        };
        return (
          <div role="alert">
            <p>{SCREEN_FAILED}</p>
            <button type="button" style={{ minHeight: 44, minWidth: 44 }} onClick={retry}>
              {SCREEN_RETRY}
            </button>
          </div>
        );
      }
      throw preload().catch(() => {
        failed = true;
      });
    }
    const Screen = loaded;
    return <Screen {...(props as P)} />;
  }
  // `preload` fetches just this screen, for a test that opens one screen and checks it at once.
  return Object.assign(LazyScreen, { preload });
}

/** Fetches every lazy screen now: for tests that open one and check it at once, and for a shell that wants them cached. */
export async function preloadScreens(): Promise<void> {
  await Promise.all(preloads.map((preload) => preload()));
}
