// The coach's words beside the tutorial game (#641; owner, 24 Dec 2026): the box's title and its place among the
// lesson's ("3 of 9"), what the coach says now, and the fuller words once "Why?" is open. A coach step and a hint look
// different (their class); TutorialCoach.tsx places it on the tutorial screen.
export type CoachingPanelProps = Readonly<{
  text: string | null;
  /** The chapter's title, or "Tip" for a tip. */
  title: string | null;
  /** Which of the lesson's boxes this is, or null for a tip and the end line. */
  box?: { number: number; of: number } | null;
  style: "coach" | "hint" | null;
  /** The name of the piece of the screen the words explain, said to a screen reader, which cannot see the ring. */
  about?: string | null;
  /** The fuller words, once the player opens them; a blank line starts a new paragraph. */
  why?: string | null;
}>;

/** Nothing when there is neither a title nor words; else a status region the screen reader announces. */
export function CoachingPanel({ text, title, box = null, style, about = null, why = null }: CoachingPanelProps) {
  if (text === null && title === null) return null;
  return (
    <section
      role="status"
      aria-label="Coach"
      className={style === "hint" ? "coaching coaching-hint" : "coaching coaching-coach"}
    >
      {title !== null && (
        <h2 className="coaching-chapter">
          <span className="coaching-title">{title}</span>
          {box !== null && <span className="coaching-box">{` ${box.number} of ${box.of}`}</span>}
        </h2>
      )}
      {about !== null && <p className="sr-only">{`About: ${about}.`}</p>}
      {text !== null && <p className="coaching-text">{text}</p>}
      {why !== null && (
        <div className="coaching-why">
          {why.split("\n\n").map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      )}
    </section>
  );
}
