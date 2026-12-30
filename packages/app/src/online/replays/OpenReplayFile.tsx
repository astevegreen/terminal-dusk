// "Open a replay file" on the home menu's Replays screen, free for everyone, signed in or not. The field takes any file
// name, since a phone's picker may not know the ending; openReplayFile says when a file is not a replay.
import { useEffect, useRef, useState } from "react";
import type { ReplayRecording } from "../../replay/recording.ts";
import { openReplayFile } from "../../replay/replayFile.ts";
import type { OpenRefusal } from "../../replay/replayFile.ts";

export const OPEN_FILE = "Open a replay file";
/** One plain message per refusal. */
export const OPEN_FAILED: Record<OpenRefusal, string> = {
  notReplay: "That file is not a Terminal Dusk replay.",
  newer: "That replay was saved by a newer version of the game. Update the game to open it.",
  tooLarge: "That file is too large to be a replay.",
  damaged: "That replay file is damaged and can't be opened.",
};

export function OpenReplayFile({ onOpen }: Readonly<{ onOpen: (recording: ReplayRecording) => void }>) {
  const field = useRef<HTMLInputElement>(null);
  // Which file was chosen last, so one still opening when another is chosen, or after Back, opens nothing.
  const latest = useRef(0);
  const [state, setState] = useState<{ busy: boolean; refusal: OpenRefusal | null }>({ busy: false, refusal: null });
  useEffect(
    () => () => {
      latest.current += 1;
    },
    [],
  );
  const open = async (file: File): Promise<void> => {
    latest.current += 1;
    const turn = latest.current;
    setState({ busy: true, refusal: null });
    const opened = await openReplayFile(file);
    if (turn !== latest.current) return;
    setState({ busy: false, refusal: opened.ok ? null : opened.why });
    if (opened.ok) onOpen(opened.recording);
  };
  return (
    <div>
      <button
        type="button"
        style={{ minHeight: 44, minWidth: 44 }}
        disabled={state.busy}
        onClick={() => field.current?.click()}
      >
        {OPEN_FILE}
      </button>
      <input
        ref={field}
        type="file"
        hidden
        aria-label={OPEN_FILE}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          // Emptied, so choosing the same file again is a change too.
          event.currentTarget.value = "";
          if (file) void open(file);
        }}
      />
      {state.refusal !== null && <p role="alert">{OPEN_FAILED[state.refusal]}</p>}
    </div>
  );
}
