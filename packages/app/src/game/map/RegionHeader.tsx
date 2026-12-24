// The region header (#773; docs/design/screen-layout.md, Furniture): while the drawn map is zoomed in past the whole
// map (regionHeader.css), it names the region on screen, says both sides' standing there in words and whether
// Escalation has closed it, and has arrows to step through the regions (regionCycle.ts). Every region's words are
// drawn at once and one is marked current: the map's controller names the region as the view settles and
// showInHeader marks it, with no React render (Decision 6). Public information only, through the engine's pure
// helpers by way of the host.
import type { PublicState, RegionId, RegionStanding } from "@terminal-dusk/engine";
import { closedRegions } from "@terminal-dusk/host/first-deck";
import type { Ref } from "react";
import type { MapLayout } from "./layout.ts";
import { standingWords, standingsOf } from "./RegionLabel.tsx";
import { regionCycle } from "./regionCycle.ts";
import { TONES } from "./artLayer.tsx";
import { Chevron } from "../icons.tsx";
import { askOpen } from "../openOne.ts";
import "./regionHeader.css";

/** A region's line in the header: each side's standing where the map scores, and "closed"; none when neither. */
function headLine(standing: RegionStanding | undefined, closed: boolean): string {
  const parts = standing === undefined ? [] : [standingWords("lio", standing.lio), standingWords("sae", standing.sae)];
  return [...parts, ...(closed ? ["closed"] : [])].join(" · ");
}

export function RegionHeader({
  pub,
  layout,
  onStep,
  headerRef,
}: Readonly<{
  pub: PublicState;
  layout: MapLayout;
  onStep: (by: 1 | -1) => void;
  headerRef?: Ref<HTMLElement> | undefined;
}>) {
  const map = pub.map;
  if (map === undefined) return null;
  const shut = closedRegions(pub);
  const standings = standingsOf(pub);
  return (
    <nav className="dm-header" aria-label="Region shown" ref={headerRef}>
      <button type="button" className="dm-step" aria-label="Previous region" onClick={() => onStep(-1)}>
        <Chevron direction="left" />
      </button>
      <div className="dm-head">
        {regionCycle(layout, map).map((id: RegionId) => {
          const tone = map.regions.findIndex((r) => r.id === id) % TONES;
          const closed = shut.includes(id);
          const line = headLine(standings.get(id), closed);
          return (
            <p
              key={id}
              className="dm-head-region"
              data-region={id}
              data-tone={tone}
              data-closed={closed ? "true" : undefined}
            >
              <strong>{map.regions.find((r) => r.id === id)!.name}</strong>
              {line !== "" && <span>{line}</span>}
              {closed && (
                <button
                  type="button"
                  className="dm-head-why"
                  aria-label="Why is this region closed?"
                  aria-haspopup="dialog"
                  onClick={() => askOpen(document, "escalation")}
                />
              )}
            </p>
          );
        })}
      </div>
      {/* What a screen reader reads when the region changes: showInHeader writes the shown words here, because
          flipping which words are visible is not announced. */}
      <p className="dm-head-live" aria-live="polite" />
      <button type="button" className="dm-step" aria-label="Next region" onClick={() => onStep(1)}>
        <Chevron direction="right" />
      </button>
    </nav>
  );
}

/** The space the map keeps under the header and its arrows, in CSS px. */
const UNDER = 2;

/** Whether the move's notes stand off the map, as on a phone (lastingChips.css): in the strip at its left, under the map
 *  tools, or in the chips' row above it. Above is measured from the whole map: on a large screen the map area starts
 *  below the tools' row, which the notes share. */
function offMap(notes: HTMLElement, area: HTMLElement): boolean {
  const n = notes.getBoundingClientRect();
  return (
    n.right <= area.getBoundingClientRect().left + 1 ||
    n.top < (area.closest(".dm") ?? area).getBoundingClientRect().top
  );
}

/**
 * How much of the top of the map area `area` the header and its arrows cover, with a little space, in CSS px: 0 where
 * they sit above it, as beside the map tools' row on a large screen.
 */
export function headerRoom(header: HTMLElement | null, area: HTMLElement, withNotes = true): number {
  // The tools' block beside the map rather than above it: the move's notes stand under it then (lastingChips.css).
  const left = area.closest(".dm")?.getBoundingClientRect().left;
  if (left !== undefined)
    area.closest(".game")?.toggleAttribute("data-tools-beside", area.getBoundingClientRect().left > left + 1);
  if (header === null) return 0;
  const parts = [header, ...header.querySelectorAll("button")];
  const bottom = Math.max(...parts.map((p) => p.getBoundingClientRect().bottom));
  const areaTop = area.getBoundingClientRect().top;
  const cover = bottom - areaTop > 0 ? bottom - areaTop + UNDER : 0;
  const game = area.closest<HTMLElement>(".game");
  const notes = game?.querySelector<HTMLElement>(":scope > .move-notes") ?? null;
  if (!withNotes || game === null || notes?.offsetParent == null || offMap(notes, area)) return cover;
  // The move's notes (#972) stand below the header when zoomed in: the stylesheet moves them down by `--map-view-head`,
  // from the top of their own row, and the room the zoom keeps clear reaches their bottom, so no country is drawn
  // under them.
  const style = getComputedStyle(notes);
  const margin = Number.parseFloat(style.marginBottom) || 0;
  const rowTop = notes.getBoundingClientRect().top - (Number.parseFloat(style.marginTop) || 0);
  const down = Math.max(0, bottom - rowTop);
  game.style.setProperty("--map-view-head", `${down}px`);
  return Math.max(cover, rowTop + down + 2 * margin + notes.offsetHeight - areaTop);
}

/**
 * How much of the map area `area`'s width, from its right edge, the move's notes stand over, in CSS px (0 with none
 * shown). Where the room under them is too little to zoom in, a zoom keeps what it shows to the left of them (#972).
 */
export function notesWidth(area: HTMLElement): number {
  const notes = area.closest(".game")?.querySelector<HTMLElement>(":scope > .move-notes") ?? null;
  if (notes?.offsetParent == null || offMap(notes, area)) return 0;
  return Math.max(0, area.getBoundingClientRect().right - notes.getBoundingClientRect().left);
}

/** Marks `region`'s words as the ones the header shows, and no other's, and says them in the header's hidden live line
 *  so a screen reader reads them out; nothing before the header is on screen. */
export function showInHeader(header: HTMLElement | null, region: RegionId): void {
  if (header === null) return;
  let words = "";
  header.querySelectorAll<HTMLElement>("[data-region]").forEach((el) => {
    const current = el.dataset["region"] === region;
    el.toggleAttribute("data-current", current);
    if (current)
      words = [...el.children]
        .map((part) => part.textContent ?? "")
        .filter((t) => t !== "")
        .join(". ");
  });
  const live = header.querySelector(".dm-head-live");
  if (live !== null && live.textContent !== words) live.textContent = words;
}
