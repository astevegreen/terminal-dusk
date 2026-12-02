// The screen's small icons, drawn as SVG in the text's colour and size (#778; docs/design/screen-layout.md): no text
// character stands in for an icon. Each is decorative (hidden from a screen reader): the button or line it sits in
// carries the name.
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
    <svg aria-hidden="true" focusable="false" viewBox="0 0 10 10" width="0.8em" height="0.8em" className="icon-diamond">
      <path d="M5 0.5L9.5 5L5 9.5L0.5 5Z" fill="currentColor" />
    </svg>
  );
}
