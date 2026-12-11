// The home menu's Settings screen (owner's design, 10 Dec 2026; docs/design/screen-layout.md "Home menu screens"):
// the move speed, the sound volume and the AI's default difficulty, each kept between games by its own setting, and,
// only while signed in, the account items: Sign out and Delete my account (the same controls as the online lobby).
// The home panel keeps its mute toggle. Words are the existing screens'.
import { useContext, useId, useSyncExternalStore } from "react";
import { VolumeControl } from "../audio/soundControls.tsx";
import { SCREEN_THEME } from "../game/themes/eraTheme.ts";
import { MOVE_SPEEDS, SPEED_NAME } from "../game/movePlayer/moveSpeed.ts";
import type { SpeedSettings } from "../game/movePlayer/moveSpeed.ts";
import { MoveSpeedContext } from "../game/movePlayer/SpeedControl.tsx";
import { DeleteAccount } from "../online/DeleteAccount.tsx";
import type { OnlineSetup } from "../online/OnlineScreen.tsx";
import type { SignIn } from "../online/signIn.ts";
import type { AiTier } from "../vsAi/aiOpponent.ts";
import { DifficultyPicker } from "../vsAi/difficulty.tsx";
import "../game/typeScale.css";
import "./settings.css";

const TAP = { minHeight: 44, minWidth: 44 } as const;
const noSignIn: SignIn["subscribe"] = () => () => undefined;

function SpeedChoices({ settings }: Readonly<{ settings: SpeedSettings }>) {
  const chosen = useSyncExternalStore(settings.subscribe, settings.get, settings.get);
  const name = useId();
  return (
    <fieldset className="settings-group">
      <legend>Move speed</legend>
      <div className="settings-row">
        {MOVE_SPEEDS.map((speed) => (
          <label key={speed} style={TAP}>
            <input
              type="radio"
              name={name}
              value={speed}
              checked={chosen === speed}
              onChange={() => settings.set(speed)}
            />
            {SPEED_NAME[speed]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function MoveSpeedSetting() {
  const settings = useContext(MoveSpeedContext);
  return settings === null ? null : <SpeedChoices settings={settings} />;
}

/** The account items, the lobby's own controls; drawn only for a player who is signed in. */
function AccountItems({ online, signIn }: Readonly<{ online: OnlineSetup; signIn: SignIn }>) {
  return (
    <section className="settings-group" aria-label="Account">
      <button type="button" style={TAP} onClick={() => void signIn.signOut()}>
        Sign out
      </button>
      <DeleteAccount
        endpoint={online.auth}
        accessToken={() => signIn.accessToken()}
        onDeleted={() => void signIn.signOut()}
      />
    </section>
  );
}

export type SettingsScreenProps = {
  tier: AiTier;
  onTier: (tier: AiTier) => void;
  /** Online play and the app's sign-in; left out, there are no account items. */
  online?: OnlineSetup | undefined;
  signIn?: SignIn | undefined;
  onBack: () => void;
};

export function SettingsScreen({ tier, onTier, online, signIn, onBack }: Readonly<SettingsScreenProps>) {
  const kind = useSyncExternalStore(
    signIn?.subscribe ?? noSignIn,
    () => signIn?.getSnapshot().kind,
    () => signIn?.getSnapshot().kind,
  );
  return (
    <main className="screen settings" data-theme={SCREEN_THEME}>
      <button type="button" style={TAP} onClick={onBack}>
        Back
      </button>
      <h1>Settings</h1>
      <div className="settings-body">
        <MoveSpeedSetting />
        <div className="settings-group">
          <VolumeControl />
        </div>
        <DifficultyPicker tier={tier} onTier={onTier} />
        {online && signIn && kind === "signedIn" && <AccountItems online={online} signIn={signIn} />}
      </div>
    </main>
  );
}
