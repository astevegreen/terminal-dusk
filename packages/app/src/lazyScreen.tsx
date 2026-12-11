// Screens the first page load does not need are fetched when first opened (#1031). Vite splits each `import()` into its
// own file. A screen already fetched renders at once, so a test that calls preloadScreens() first keeps its checks
// synchronous. While one is fetched, React shows the nearest Suspense fallback, which has no words (App.tsx).
import type { ComponentType, ReactElement } from "react";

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
        failed = true;
        throw error;
      },
    );
    return pending;
  };
  preloads.push(preload);
  return function LazyScreen(props: Readonly<P>): ReactElement {
    if (!loaded) {
      // The fetch just failed (no connection): a blank page now, and no retry until the player opens it again, so
      // React does not ask for the file in a loop.
      if (failed) {
        failed = false;
        return <></>;
      }
      throw preload();
    }
    const Screen = loaded;
    return <Screen {...(props as P)} />;
  };
}

/** Fetches every lazy screen now: for tests that open one and check it at once, and for a shell that wants them cached. */
export async function preloadScreens(): Promise<void> {
  await Promise.all(preloads.map((preload) => preload()));
}
