// Where a card's picture comes from (#775; note 1 of docs/design/screen-layout.md): the file in src/assets/art named
// after the card's art name ("art/e1-lio-001" is e1-lio-001.webp, .png or .jpg). No pictures exist yet, so every card
// shows the placeholder in its side's colour until its file is added; nothing else changes then. Decision (architect)
// on #775: the art names come from the first deck through the host, as the rules text does.
import type { CardId } from "@terminal-dusk/engine";
import { firstDeckCardArt } from "@terminal-dusk/host/first-deck";
import type { CardArt } from "./cardFace.tsx";

/** A picture's URL by its art name ("art/e1-lio-001"), or undefined when no file has that name. */
export type ArtUrl = (art: string | undefined) => string | undefined;

/**
 * Looks art names up in `files`, a map from each picture's path (ending "/art/<name>.<ext>") to its URL, as Vite's
 * `import.meta.glob` gives it.
 */
export function artLookup(files: Readonly<Record<string, string>>): ArtUrl {
  const byName = new Map<string, string>();
  for (const [path, url] of Object.entries(files)) {
    const match = /\/art\/([^/]+)\.(?:webp|png|jpg)$/.exec(path);
    if (match?.[1] !== undefined && !byName.has(match[1])) byName.set(match[1], url);
  }
  return (art) => (art?.startsWith("art/") ? byName.get(art.slice("art/".length)) : undefined);
}

/** The pictures the app ships, by art name. */
export const artUrl: ArtUrl = artLookup(
  import.meta.glob<string>("../assets/art/*.{webp,png,jpg}", { eager: true, query: "?url", import: "default" }),
);

/** A first-deck card's picture, when its file exists: the game screen's default (GameScreen.tsx). */
export const firstDeckArt: CardArt = (card: CardId) => artUrl(firstDeckCardArt(card));
