// Fetches only the lazy screens a test opens, so its checks stay synchronous without loading every screen (#1184).
export async function preloadOnly(...screens: Array<{ preload: () => Promise<unknown> }>): Promise<void> {
  await Promise.all(screens.map((screen) => screen.preload()));
}
