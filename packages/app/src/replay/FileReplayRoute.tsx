// A replay opened from a file, in the same viewer as every other replay, with the app's card names. A card the game no
// longer has shows its id. It needs no account and no Full Game (docs/architecture.md, "The free and paid limits").
import { realTimers } from "../online/timers.ts";
import type { VsAiGame } from "../vsAi/VsAiScreen.tsx";
import { watchPlay } from "../watchRoute.tsx";
import type { ReplayRecording } from "./recording.ts";
import { ReplayScreen } from "./ReplayScreen.tsx";

export function FileReplayRoute({
  game,
  clock,
  recording,
  onClose,
}: Readonly<{
  game: VsAiGame | undefined;
  clock: () => number;
  recording: ReplayRecording;
  onClose: () => void;
}>) {
  const { label, question, rules, affiliation } = watchPlay(game, clock, realTimers);
  return (
    <ReplayScreen
      recording={recording}
      label={label}
      question={question}
      rules={rules}
      affiliation={affiliation}
      onClose={onClose}
      fromFile
    />
  );
}
