// The real-geography map's artwork (L3, #479), drawn under the markers: the Blue Marble picture, each region's
// countries tinted in its tone (greyed when the region is closed), the land borders over them, and a leader line
// with a dot at the true place for each marker that sits away from its country. Nothing here for a layout without
// art, such as autoLayout's test maps.
import type { GameMap, RegionId } from "@terminal-dusk/engine";
import { leaderLines } from "./layout.ts";
import { SharpTiles } from "./SharpTiles.tsx";
import type { MapLayout, WorldArt } from "./layout.ts";

/** How many region tints mapTheme.css has; regions take them in the map's order, as the region areas do. */
export const TONES = 6;

/** How far the stronger edge of a region's wash reaches inside it, in layout units (about 3 px on a phone's whole map). */
const EDGE = 7;

/**
 * Gives the picture its file when its chunk arrives (#1149), straight on the element and not through React state: the
 * first script no longer carries the picture, so it comes after the first frame, and a render for it would redraw the
 * map. Until then the image has no `src` and is hidden (drawnMap.css), so the map's background shows; if it never
 * comes (offline before it arrived), nothing changes.
 */
function fill(art: WorldArt): (img: HTMLImageElement | null) => void {
  return (img) => {
    if (img === null || art.picture !== undefined || img.hasAttribute("src")) return;
    art.pictureLoading?.then(
      (url) => {
        if (img.isConnected) img.src = url;
      },
      () => {},
    );
  };
}

/**
 * The picture, at the drawing's size: hidden from readers, and never dragged as an image. `sharp`: the zoomable map's,
 * which adds the sharper tiles (#878); the home screen's backdrop has no zoom and sizes the picture by CSS, so none.
 */
export function WorldPicture({
  art,
  layout,
  sharp = false,
}: Readonly<{ art: WorldArt; layout: MapLayout; sharp?: boolean }>) {
  return (
    <>
      <img
        className="dm-picture"
        ref={fill(art)}
        src={art.picture}
        alt=""
        draggable={false}
        width={layout.size.w}
        height={layout.size.h}
      />
      {sharp && art.tiles !== undefined && <SharpTiles tiles={art.tiles} size={layout.size} />}
    </>
  );
}

/** One tint per region, its countries' shapes in one path, then the borders over them all. */
export function Tints({ art, map, closed }: Readonly<{ art: WorldArt; map: GameMap; closed: readonly RegionId[] }>) {
  return (
    <>
      {/* One filter for every region (#880): its fill kept at about a quarter, merged with the band just inside its
          outline at full strength, so a region reads as a soft wash that is stronger along its outer edge. */}
      <defs>
        <filter id="dm-wash-edge" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation={EDGE} result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="out" result="ring" />
          <feComponentTransfer in="ring" result="edge">
            <feFuncA type="linear" slope="2.4" />
          </feComponentTransfer>
          <feComponentTransfer in="SourceGraphic" result="wash">
            <feFuncA type="linear" slope="0.24" />
          </feComponentTransfer>
          <feMerge>
            <feMergeNode in="wash" />
            <feMergeNode in="edge" />
          </feMerge>
        </filter>
      </defs>
      {map.regions.map((region, i) => (
        <path
          key={region.id}
          className="dm-tint"
          data-region={region.id}
          data-closed={closed.includes(region.id) ? "true" : undefined}
          data-tone={i % TONES}
          d={map.countries
            .filter((c) => c.region === region.id)
            .map((c) => art.shapes[c.id] ?? "")
            .join("")}
        />
      ))}
      <path className="dm-borders" d={art.borders} />
    </>
  );
}

/** A line from each offset marker to its country's true place, with a dot at the place. */
export function Leaders({ layout }: Readonly<{ layout: MapLayout }>) {
  return leaderLines(layout).map(({ country, from, to }) => (
    <g key={country}>
      <line className="dm-leader" data-country={country} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
      <circle className="dm-place" data-country={country} cx={to.x} cy={to.y} r={5} />
    </g>
  ));
}
