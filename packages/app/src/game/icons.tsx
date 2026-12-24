// The screen's small icons, drawn as SVG in the text's colour and size (#778; docs/design/screen-layout.md): no text
// character stands in for an icon. Each is decorative (hidden from a screen reader): the button or line it sits in
// carries the name. A card's marks (#1106) have a name of their own too, shown on hover.
type Direction = "left" | "right";

const PATHS: Record<Direction, string> = { left: "M15 5l-7 7 7 7", right: "M9 5l7 7-7 7" };

/** An arrow head pointing `direction`: the region header's arrows and the newest log line's mark. */
export function Chevron({ direction, size = 22 }: Readonly<{ direction: Direction; size?: number }>) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width={size} height={size} className="icon-chevron">
      <path
        d={PATHS[direction]}
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

/** The battleground mark after a country's name; it takes the plaque's text size. */
export function Diamond() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 6 8" width="0.55em" height="0.73em" className="icon-diamond">
      <path d="M3 0L6 4L3 8L0 4Z" fill="currentColor" />
    </svg>
  );
}

/** A card mark's frame: an image with a name, which its tooltip shows. */
function Mark({ name, d }: Readonly<{ name: string; d: string }>) {
  return (
    <svg role="img" aria-label={name} focusable="false" viewBox="0 0 16 16">
      <title>{name}</title>
      <path d={d} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

/** A warning triangle: the card's event raises Escalation. */
export function EscalationMark() {
  return <Mark name="Raises Escalation" d="M8 2L15 14H1ZM8 6.5v3M8 11.8v.2" />;
}

/** A ring round a "1": the card leaves the game after its event. */
export function OnceMark() {
  return <Mark name="Once only" d="M8 1.5a6.5 6.5 0 1 0 .01 0ZM6.5 6L8.5 4.8V11.2" />;
}
