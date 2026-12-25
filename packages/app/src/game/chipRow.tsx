// The one row of lasting chips and its "+N more" (#1106; the owner, 25 Dec 2026): what fits is measured on the screen, and
// the chips that don't fit stay in the list but out of the row, unseen and out of the keyboard's and a screen reader's
// way, so that their widths can be read at any time. While any is out, "+N more" stands at the row's end and says how
// many; it opens a list of every change in force. The list closes on a second tap, Close, Escape, a tap outside, when
// anything else opens (popoverDismiss.ts), on a new decision, and when everything fits again.
import type { Decision } from "@terminal-dusk/engine";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, RefObject } from "react";
import { markerName } from "../displayText.ts";
import type { Label } from "../displayText.ts";
import { outOfRow } from "./chipFit.ts";
import type { Chip } from "./lastingChips.ts";
import { askOpenCard } from "./openCard.ts";
import { useDismiss } from "./popoverDismiss.ts";
import "./chipRow.css";

/** Out of the row but still measured. Written here, not in the stylesheet, so no style can bring one back unsaid. */
const OUT: CSSProperties = { position: "absolute", top: 0, left: 0, visibility: "hidden" };

const chipKey = (chip: Chip): string => (chip.marker === undefined ? (chip.card ?? "") : `marker ${chip.marker}`);

/** A chip's name: its card's, or its lasting marker's (#920). */
const nameOf = ({ card, marker }: Chip, label: Label): string =>
  marker === undefined ? label(card ?? "") : markerName(marker);

/** The last chip standing in the row that can take the keyboard (a marker that no known card sets cannot). */
const lastChip = (list: HTMLElement | null): HTMLElement | undefined =>
  [...(list?.querySelectorAll<HTMLElement>("li:not([data-out]) > button.lasting-chip") ?? [])].at(-1);

/** Puts the keyboard on `wanted`, or, once that is gone or out of the row, on "+N more" or the row's last chip. */
function focusInRow(list: HTMLElement | null, wanted: HTMLElement | null): void {
  const more = list?.querySelector<HTMLElement>("li:not([data-out]) > .lasting-more");
  const there = wanted?.isConnected === true && wanted.closest("[data-out]") === null;
  ((there ? wanted : (more ?? lastChip(list))) ?? document.body).focus();
}

/** A chip's face and what it says: a card's name, or a lasting marker's name and the card that set it (#920). */
function ChipButton({
  chip,
  label,
  list,
}: Readonly<{ chip: Chip; label: Label; list: RefObject<HTMLElement | null> }>) {
  const { card, marker, beat } = chip;
  const name = nameOf(chip, label);
  // A marker that no known card sets (a test ruleset) is named only: there is no card to open.
  if (card === undefined) {
    return (
      <span className="lasting-chip" data-marker={marker} data-beat={beat ?? undefined}>
        <span className="lasting-chip-face">{name}</span>
      </span>
    );
  }
  const said = marker === undefined ? `${name}: still in force` : `${name}: lasting, from ${label(card)}`;
  return (
    <button
      type="button"
      className="lasting-chip"
      data-card={card}
      data-marker={marker}
      data-beat={beat ?? undefined}
      aria-label={`${said}. Open the card`}
      aria-haspopup="dialog"
      onClick={(event) => {
        const button = event.currentTarget;
        askOpenCard(document, card, () => focusInRow(list.current, button));
      }}
    >
      <span className="lasting-chip-face">{name}</span>
    </button>
  );
}

/** One change in the open list: its name and, for a lasting marker, the card that set it. A tap opens the card. */
function Entry({ chip, label, open }: Readonly<{ chip: Chip; label: Label; open: (card: string) => void }>) {
  const { card, marker } = chip;
  const name = nameOf(chip, label);
  if (card === undefined)
    return (
      <span className="lasting-entry">
        <span>{name}</span>
      </span>
    );
  return (
    <button type="button" className="lasting-entry" aria-haspopup="dialog" onClick={() => open(card)}>
      <span>{name}</span>
      {marker !== undefined && <span className="lasting-entry-from">{` from ${label(card)}`}</span>}
    </button>
  );
}

type RowProps = {
  chips: readonly Chip[];
  /** The chips' indices, the one to keep in the row first at the front (chipFit.ts). */
  order: readonly number[];
  /** The beat playing now, by number: a chip it moves is drawn again. */
  beatId: number;
  label: Label;
  /** The decision waiting: another one closes the list, as it does the drawers (panels.tsx). */
  waitingId: Decision["id"] | null;
};

/**
 * Which chips are out of the row, by key, measured before the browser draws and again whenever the row's room or a
 * chip's size changes. The keyboard goes with what leaves: from a chip to "+N more", from "+N more" to the last chip.
 */
function useOutOfRow(
  chips: readonly Chip[],
  order: readonly number[],
  beatId: number,
  list: RefObject<HTMLUListElement | null>,
): readonly string[] {
  const [out, setOut] = useState<readonly string[]>([]);
  const refocus = useRef(false);
  const measure = (): void => {
    const row = list.current;
    const dock = row?.parentElement;
    if (row == null || dock == null) return;
    const width = (el: Element | undefined): number => el?.getBoundingClientRect().width ?? 0;
    const items = [...row.children];
    const next = outOfRow(
      chips.map((_, i) => width(items[i])),
      order,
      {
        room: width(dock),
        gap: Number.parseFloat(getComputedStyle(row).columnGap) || 0,
        more: width(items[chips.length]),
      },
    ).map((i) => chipKey(chips[i]!));
    if (next.join("\n") === out.join("\n")) return;
    const at = items.findIndex((item) => item.contains(document.activeElement));
    const leaves = at === chips.length ? next.length === 0 : at >= 0 && next.includes(chipKey(chips[at]!));
    if (leaves) refocus.current = true;
    setOut(next);
  };
  useLayoutEffect(() => {
    if (refocus.current) focusInRow(list.current, null);
    refocus.current = false;
    measure();
  });
  const latest = useRef(measure);
  latest.current = measure;
  const drawn = `${beatId} ${chips.map(chipKey).join("\n")}`;
  useEffect(() => {
    const row = list.current;
    if (row?.parentElement == null || typeof ResizeObserver === "undefined") return;
    const sizes = new ResizeObserver(() => latest.current());
    for (const el of [row.parentElement, ...row.children]) sizes.observe(el);
    return () => sizes.disconnect();
  }, [drawn]);
  return out;
}

export function ChipRow({ chips, order, beatId, label, waitingId }: Readonly<RowProps>) {
  const list = useRef<HTMLUListElement | null>(null);
  const button = useRef<HTMLButtonElement | null>(null);
  const item = useRef<HTMLLIElement | null>(null);
  const listId = useId();
  const [opened, setOpened] = useState<{ forId: Decision["id"] | null } | null>(null);
  const out = useOutOfRow(chips, order, beatId, list);
  const open = opened !== null && opened.forId === waitingId && out.length > 0;
  // A list that closed by itself is forgotten, so it does not open again later.
  if (opened !== null && !open) setOpened(null);
  const close = (): void => setOpened(null);
  const back = (): void => focusInRow(list.current, button.current);
  useDismiss("lasting", open, close, back, item);
  const hidden = chips.filter((chip) => out.includes(chipKey(chip))).length;
  return (
    <ul ref={list} className="lasting-chips" aria-label="Lasting changes" data-testid="lasting-chips">
      {chips.map((chip) => {
        const key = chipKey(chip);
        const isOut = out.includes(key);
        return (
          <li
            key={chip.beat === null ? key : `${key} ${beatId}`}
            data-out={isOut ? "true" : undefined}
            style={isOut ? OUT : undefined}
          >
            <ChipButton chip={chip} label={label} list={list} />
          </li>
        );
      })}
      {chips.length > 0 && (
        <li
          ref={item}
          key="more"
          data-out={out.length === 0 ? "true" : undefined}
          style={out.length === 0 ? OUT : undefined}
        >
          <button
            ref={button}
            type="button"
            className="lasting-more"
            data-testid="lasting-more"
            aria-label={`+${hidden} more lasting changes out of sight. ${open ? "Close the list" : "Show them all"}`}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpened(open ? null : { forId: waitingId })}
          >
            <span className="lasting-chip-face" data-widest={`+${chips.length} more`}>{`+${hidden} more`}</span>
          </button>
          {open && (
            <dialog open id={listId} aria-label="Lasting changes" className="lasting-list">
              <div className="lasting-list-head">
                <p>{`${chips.length} lasting changes`}</p>
                <button
                  type="button"
                  className="lasting-list-close"
                  onClick={() => {
                    close();
                    back();
                  }}
                >
                  Close
                </button>
              </div>
              <ul>
                {chips.map((chip) => (
                  <li key={chipKey(chip)}>
                    <Entry chip={chip} label={label} open={(card) => askOpenCard(document, card, back)} />
                  </li>
                ))}
              </ul>
            </dialog>
          )}
        </li>
      )}
    </ul>
  );
}
