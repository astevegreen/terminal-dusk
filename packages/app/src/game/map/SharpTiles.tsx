// The sharper picture for a zoomed-in map (#878): the tiles of the Blue Marble picture (world/sharp/), each drawn over
// its cell of the first picture, which stays under them. A tile gets its `src` only when it is on the screen, the map
// is shown larger than the first picture's own pixels, and there is a network; a tile once loaded stays. Nothing here
// touches the zoom: it reads the transform mapControl.ts already writes on the world's wrapper (a MutationObserver
// on its `style`, once per frame), and which tiles are on the screen from an IntersectionObserver. A tile's file is
// set on its element, never through React state, so panning and zooming never render React (countryForms.e2e.ts counts
// every commit); and only once the view has settled (mapControl.ts takes will-change off), so no file starts loading
// in the middle of a pinch or a wheel.
import { createContext, memo, useContext, useEffect, useRef } from "react";
import type { Size } from "./layout.ts";
import { densityOf, needsSharp, RETRY_DELAYS_MS, tileRects, tilesToHold } from "./sharpTiles.ts";

const NONE: ReadonlySet<number> = new Set();

/**
 * False inside the tutorial: it plays with no network at all (#642, #647; tutorial.e2e.ts counts every request), and a
 * browser's idea of being offline is not reliable enough to trust, so its map keeps the first picture.
 */
export const SharpTilesWanted = createContext(true);

/**
 * The tiles, in the order of `tileRects`; `size` is the drawing's size in layout units. It has hooks, and DrawnMap's tests
 * walk its tree by calling components (screenTree.ts), so it is a `memo`: not a function, so the walk passes it by.
 */
export const SharpTiles = memo(function SharpTiles({
  tiles,
  size,
}: Readonly<{ tiles: readonly string[]; size: Size }>) {
  const rects = tileRects(size);
  const refs = useRef<(HTMLImageElement | null)[]>([]);
  const held = useRef<ReadonlySet<number>>(NONE);
  const wanted = useContext(SharpTilesWanted);

  useEffect(() => {
    const world = refs.current[0]?.parentElement;
    if (!world || !wanted) return;
    const visible = new Set<number>();
    let zoomedIn = false;
    let frame = 0;
    // A tile whose file failed is tried again after a growing wait, a few times; one that still fails rests (`spent`)
    // until the next change of the view (`update`), which gives it a fresh set of tries.
    const tries = new Map<number, number>();
    const timers = new Map<number, ReturnType<typeof setTimeout>>();
    const spent = new Set<number>();
    const retry = (i: number): void => {
      const img = refs.current[i];
      if (!img || "shown" in img.dataset || timers.has(i)) return;
      const n = tries.get(i) ?? 0;
      const wait = RETRY_DELAYS_MS[n];
      if (wait === undefined) {
        spent.add(i);
        return;
      }
      tries.set(i, n + 1);
      timers.set(
        i,
        setTimeout(() => {
          timers.delete(i);
          if (!navigator.onLine) {
            // Gone offline while it waited: rests like a tile out of tries, and starts over when the network is back.
            spent.add(i);
            return;
          }
          img.removeAttribute("src");
          img.src = tiles[i]!;
        }, wait),
      );
    };
    const failed = (e: Event): void => retry(refs.current.indexOf(e.target as HTMLImageElement));
    const show = (): void => {
      for (const i of held.current) {
        const img = refs.current[i];
        if (img?.getAttribute("src") === null) img.src = tiles[i]!;
      }
    };
    const update = (): void => {
      if (world.style.getPropertyValue("will-change") !== "") return;
      held.current = tilesToHold(held.current, visible, zoomedIn, navigator.onLine);
      for (const i of spent) {
        if (!visible.has(i) || !zoomedIn || !navigator.onLine) continue;
        spent.delete(i);
        tries.delete(i);
        refs.current[i]?.removeAttribute("src");
      }
      show();
    };
    const measure = (): void => {
      frame = 0;
      zoomedIn = needsSharp(densityOf(world.getBoundingClientRect().width, size.w, window.devicePixelRatio), size.w);
      update();
    };
    const soon = (): void => {
      if (frame === 0) frame = requestAnimationFrame(measure);
    };
    const look = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const i = refs.current.indexOf(e.target as HTMLImageElement);
          if (e.isIntersecting) visible.add(i);
          else visible.delete(i);
        }
        update();
      },
      { rootMargin: "25%" },
    );
    for (const img of refs.current) {
      if (!img) continue;
      look.observe(img);
      img.addEventListener("error", failed);
    }
    const watch = new MutationObserver(soon);
    watch.observe(world, { attributes: true, attributeFilter: ["style"] });
    window.addEventListener("online", update);
    show();
    soon();
    return () => {
      cancelAnimationFrame(frame);
      look.disconnect();
      watch.disconnect();
      window.removeEventListener("online", update);
      for (const timer of timers.values()) clearTimeout(timer);
      for (const img of refs.current) img?.removeEventListener("error", failed);
    };
  }, [size.w, wanted, tiles]);

  // Each tile is a `dm-picture` too, so it gets the picture's filter and no pointer events (drawnMap.css); only its
  // place and size are its own. It is drawn only once its file has loaded (`data-shown`, set on the element, not by a
  // render): an empty tile, or one whose file failed, is a missing picture's outline on some screens, which drew lines
  // across the map at the tiles' edges (the owner's PC, 5 Dec 2026).
  return rects.map((r) => (
    <img
      key={r.index}
      ref={(el) => {
        refs.current[r.index] = el;
      }}
      className="dm-picture dm-sharp"
      alt=""
      draggable={false}
      decoding="async"
      onLoad={(e) => {
        e.currentTarget.dataset["shown"] = "";
      }}
      style={{ left: r.x, top: r.y, width: r.w, height: r.h }}
    />
  ));
});
