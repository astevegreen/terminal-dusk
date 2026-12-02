// The coach's words beside the tutorial game (#641): the chapter being taught and what the coach says now. A coach
// step and a hint look different (their class); TutorialCoach.tsx places it on the tutorial screen.
export type CoachingPanelProps = Readonly<{
  text: string | null;
  chapter: string | null;
  style: "coach" | "hint" | null;
  /** The name of the piece of the screen the words explain, said to a screen reader, which cannot see the ring. */
  about?: string | null;
  /** A lesson aside (#832): its own line after the step's words, in the same status region. */
  aside?: string | null;
}>;

/** Nothing when there is no chapter, words or aside; else a status region the screen reader announces. */
export function CoachingPanel({ text, chapter, style, about = null, aside = null }: CoachingPanelProps) {
  if (text === null && chapter === null && aside === null) return null;
  return (
    <section
      role="status"
      aria-label="Coach"
      className={style === "hint" ? "coaching coaching-hint" : "coaching coaching-coach"}
    >
      {chapter !== null && <h2 className="coaching-chapter">{chapter}</h2>}
      {about !== null && <p className="sr-only">{`About: ${about}.`}</p>}
      {text !== null && <p className="coaching-text">{text}</p>}
      {aside !== null && <p className="coaching-aside">{aside}</p>}
    </section>
  );
}
