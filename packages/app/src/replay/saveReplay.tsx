// "Save replay" in the replay viewer's menu: saving a replay to a file is part of the Full Game (docs/architecture.md,
// "The free and paid limits"), so App gives the context only to an owner on a device that can save files. With no
// context there is no button; the Full Game offer says what it unlocks.
import { useContext, useState } from "react";
import type { ReplayRecording } from "./recording.ts";
import { packReplay, replayFileName } from "./replayFile.ts";
import { SaveReplayContext } from "./saveContext.ts";

export const SAVE_REPLAY = "Save replay";
export const SAVE_FAILED = "Couldn't save the replay. Try again.";
/** The browser never says where a download went, or that it finished, so this says only where to look. */
export const savedAs = (name: string): string => `Look for ${name} in your downloads.`;

const TAP = { minHeight: 44, minWidth: 44 } as const;

export function SaveReplay({ recording }: Readonly<{ recording: ReplayRecording }>) {
  const saver = useContext(SaveReplayContext);
  const [state, setState] = useState<{ busy: boolean; said: string | null }>({ busy: false, said: null });
  if (saver === null) return null;
  const save = async (): Promise<void> => {
    setState({ busy: true, said: null });
    let said = SAVE_FAILED;
    try {
      const name = replayFileName(recording.seedHash, saver.clock());
      saver.files.save(name, await packReplay(recording));
      said = savedAs(name);
    } catch {
      // Said below: the device or its zipping refused.
    }
    setState({ busy: false, said });
  };
  return (
    <>
      <button type="button" style={TAP} disabled={state.busy} onClick={() => void save()}>
        {SAVE_REPLAY}
      </button>
      <output style={{ overflowWrap: "anywhere" }}>{state.said}</output>
    </>
  );
}
