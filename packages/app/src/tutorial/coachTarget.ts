// The piece of the game screen a tutorial step explains (#781; Decision (architect) on #781): where to find it on the
// page, and what to call it for a screen reader. The coach reads the game screen's own markup, so no game or map
// component changes for it. A region or a country is looked for on the drawn map first, then in the List.
import type { TutorialPiece } from "@terminal-dusk/host";
import type { PublicState } from "@terminal-dusk/engine";

function selectors(piece: TutorialPiece): readonly string[] {
  if (typeof piece === "string") {
    return [
      {
        hand: '[data-testid="hand"]',
        status: '[data-testid="status-bar"]',
        banner: '[data-testid="prompt"]',
        log: ".game-log-button",
      }[piece],
    ];
  }
  if ("region" in piece) {
    const id = JSON.stringify(piece.region);
    return [`.dm-region[data-region=${id}]`, `.dm-area[data-region=${id}]`, `.map-region[data-region=${id}]`];
  }
  const id = JSON.stringify(piece.country);
  return [`.dm-marker[data-country=${id}]`, `.map-region [data-country=${id}]`];
}

/** The first element of `piece` inside `page` that takes room on screen, or null. */
export function findPiece(page: ParentNode, piece: TutorialPiece): Element | null {
  for (const selector of selectors(piece)) {
    for (const element of page.querySelectorAll(selector)) {
      const { width, height } = element.getBoundingClientRect();
      if (width > 0 && height > 0) return element;
    }
  }
  return null;
}

const NAMES = {
  hand: "your hand",
  status: "the status strip",
  banner: "the question banner",
  log: "the Log button",
} as const;

/** What the panel calls the piece, for a screen reader; a place takes its name from the frame's public map. */
export function pieceName(piece: TutorialPiece, map: PublicState["map"]): string {
  if (typeof piece === "string") return NAMES[piece];
  const [list, id] = "region" in piece ? [map?.regions, piece.region] : [map?.countries, piece.country];
  return list?.find((place) => place.id === id)?.name ?? id;
}
