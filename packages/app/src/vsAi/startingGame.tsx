// What a game against the AI shows until its first frame (B21, #1041): an empty page that holds the keyboard, both
// before the session is made and after, while its first frame is slow.

/** Keeps the keyboard on the page while the game starts: the side picker's button is gone, and the first frame, which
 *  moves focus onto the first question, can take a second on a slow device. Not tabbable (-1). */
const NO_RING = { outline: "none" } as const;
const focusStarting = (main: HTMLElement | null): void => main?.focus();

/** What the screen is between the side pick and the first frame: empty, and holding the keyboard. */
export function StartingGame() {
  return <main aria-label="Starting the game" aria-busy="true" tabIndex={-1} ref={focusStarting} style={NO_RING} />;
}
