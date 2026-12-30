// Catches a recording the viewer can't draw. A buyer's kept replay or a replay file can be from a much older version of
// the game, and a file can be damaged in ways its check doesn't see (replayFile.ts); without this the whole app would
// go blank. It says so, with Back.
import { Component } from "react";
import type { ReactNode } from "react";
import { SCREEN_THEME } from "../game/themes/eraTheme.ts";

export const REPLAY_UNREADABLE = "This replay can't be shown. It may be damaged, or from another version of the game.";

type Props = Readonly<{ onClose: () => void; children: ReactNode }>;

export class ReplayGuard extends Component<Props, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="screen" data-theme={SCREEN_THEME}>
        <h1>Replay</h1>
        <p role="alert">{REPLAY_UNREADABLE}</p>
        <button type="button" style={{ minHeight: 44, minWidth: 44 }} onClick={this.props.onClose}>
          Back
        </button>
      </main>
    );
  }
}
