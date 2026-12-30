// The home menu's Replays screen (docs/design/screen-layout.md, "Home menu screens"): with the app's sign-in session,
// or one of its own, it reads the stored session; signed out it shows the email sign-in steps as Play online does,
// and signed in it asks myReplays once for the list and draws ReplaysView. Choosing a game hands its match id to
// `onOpen`, which opens the replay viewer as a watch link does. Open a replay file is there in every state.
import { useEffect, useState, useSyncExternalStore } from "react";
import type { ReplayRecording } from "../../replay/recording.ts";
import type { LobbyResult } from "../lobbyHttp.ts";
import type { MyGame } from "../myGames.ts";
import { myReplays } from "../myReplays.ts";
import type { OnlineSetup } from "../OnlineScreen.tsx";
import { createSignIn } from "../signIn.ts";
import type { SignIn } from "../signIn.ts";
import { SignInView } from "../SignInView.tsx";
import { OpenReplayFile } from "./OpenReplayFile.tsx";
import { ReplaysView } from "./ReplaysView.tsx";

export const SIGN_IN_NOTE = "Sign in to see the replays of your online games.";

export type ReplaysScreenProps = {
  /** Supabase and the stored session; left out when this build has no online play, and the screen says so. */
  online?: OnlineSetup | undefined;
  /** The app's sign-in session; left out, the screen makes its own from `online`. */
  signIn?: SignIn | undefined;
  clock: () => number;
  /** The player owns the Full Game, on any platform: the server then keeps their last 5 replays. */
  owns?: boolean;
  /** True until it is known whether they own it: the list waits, so an owner never sees a short one. */
  checking?: boolean;
  /** Opens the replay of the game with this match id. */
  onOpen: (matchId: string) => void;
  /** Opens the replay read from a file. */
  onOpenFile: (recording: ReplayRecording) => void;
  onBack: () => void;
};

/** The list for a signed-in player: asked for on mount and on Try again; a late answer after unmount is dropped. */
function SignedIn({
  online,
  signIn,
  playerId,
  clock,
  owns = false,
  checking = false,
  onOpen,
  onOpenFile,
  onBack,
}: Readonly<
  Omit<ReplaysScreenProps, "signIn" | "online"> & { online: OnlineSetup; signIn: SignIn; playerId: string }
>) {
  const [replays, setReplays] = useState<LobbyResult<MyGame[]> | null>(null);
  const [now, setNow] = useState(clock);
  const [asks, setAsks] = useState(0);
  useEffect(() => {
    if (checking) return undefined;
    let current = true;
    const at = clock();
    void (async () => {
      const token = await signIn.accessToken().catch(() => null);
      const found = await myReplays(online.auth, token, playerId, at, owns);
      if (!current) return;
      setNow(at);
      setReplays(found);
    })();
    return () => {
      current = false;
    };
  }, [online, signIn, playerId, clock, asks, owns, checking]);
  const retry = (): void => {
    setReplays(null);
    setAsks((n) => n + 1);
  };
  return (
    <ReplaysView
      replays={checking ? null : replays}
      owns={owns}
      now={now}
      onOpen={onOpen}
      onRetry={retry}
      onBack={onBack}
      more={<OpenReplayFile onOpen={onOpenFile} />}
    />
  );
}

/** The Replays screen. With no online play in this build, the email step with Send code off, as Play online shows. */
export function ReplaysScreen(props: Readonly<ReplaysScreenProps>) {
  const { online, onBack, onOpenFile } = props;
  if (online === undefined) {
    const snapshot = { kind: "email", busy: false, refusal: null } as const;
    return (
      <SignInView
        snapshot={snapshot}
        actions={null}
        onBack={onBack}
        title="Replays"
        note={SIGN_IN_NOTE}
        more={<OpenReplayFile onOpen={onOpenFile} />}
      />
    );
  }
  return <ReplaysFlow {...props} online={online} />;
}

/** The screen with online play set up: the sign-in steps until signed in, then the list. */
function ReplaysFlow(props: Readonly<ReplaysScreenProps & { online: OnlineSetup }>) {
  const { online, signIn: given, clock, onBack, onOpenFile } = props;
  const [signIn] = useState(() => given ?? createSignIn({ auth: online.auth, store: online.store, now: clock }));
  const snapshot = useSyncExternalStore(signIn.subscribe, signIn.getSnapshot, signIn.getSnapshot);
  useEffect(() => void signIn.start(), [signIn]);
  if (snapshot.kind === "signedIn") return <SignedIn {...props} signIn={signIn} playerId={snapshot.userId} />;
  return (
    <SignInView
      snapshot={snapshot}
      actions={signIn}
      onBack={onBack}
      title="Replays"
      note={SIGN_IN_NOTE}
      more={<OpenReplayFile onOpen={onOpenFile} />}
    />
  );
}
