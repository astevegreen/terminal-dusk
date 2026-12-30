// The mouse wheel over a lasting chip that lies on the map (lastingChips.tsx): the chips stand beside the drawn map in
// the page, not in it, so the map never hears a wheel over them. It is handed on to the map's area, which zooms round
// the pointer as anywhere else. The list "+N more" opens scrolls by the wheel itself, and on a phone the chips have a
// row of their own above the map: neither moves the map.

/** Hands a wheel over the chips to `area` while the pointer is within it; returns how to stop. */
export function watchChipWheel(area: HTMLElement): () => void {
  const game = area.closest<HTMLElement>(".game");
  const onWheel = (event: WheelEvent): void => {
    const on = event.target;
    if (!(on instanceof Element) || on.closest(".lasting-dock") === null || on.closest(".lasting-list") !== null)
      return;
    const { left, right, top, bottom } = area.getBoundingClientRect();
    const { clientX, clientY, deltaY, deltaMode, ctrlKey } = event;
    if (clientX < left || clientX > right || clientY < top || clientY > bottom) return;
    // The page itself neither scrolls nor (with Ctrl) zooms, as over the map.
    event.preventDefault();
    area.dispatchEvent(new WheelEvent("wheel", { clientX, clientY, deltaY, deltaMode, ctrlKey, cancelable: true }));
  };
  game?.addEventListener("wheel", onWheel, { passive: false });
  return () => game?.removeEventListener("wheel", onWheel);
}
