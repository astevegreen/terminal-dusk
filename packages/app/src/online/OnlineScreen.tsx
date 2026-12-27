// The online screen (docs/architecture.md, Decision 7, "Guest mode": sign-in only when going online). It
// takes the app's sign-in session, or makes one, reads the stored session on start and draws SignInView; once signed
// in it makes a lobby session for that player and draws LobbyView, or the online game screen for the game opened from
// My games or just joined. With no `online` setup (a build without the Supabase settings) it shows the email step
// with Send code off.
import { useEffect, useState, useSyncExternalStore } from "react";
import type { ReactElement } from "react";
import type { CardId } from "@terminal-dusk/engine";
import type { Platform } from "@terminal-dusk/host";
import type { CardAffiliation, CardQuestion } from "../decisionPrompts.tsx";
import { pointsOf } from "../displayText.ts";
import type { CardPoints, CardRules } from "../displayText.ts";
import { cardAffiliation as fixtureAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import type { AuthEndpoint } from "../transport/emailAuth.ts";
import type { Connection } from "../platform/connection.ts";
import type { KeyValueStore } from "../platform/storage.ts";
import type { PurchasesFactory } from "../platform/purchases.ts";
import { AccountPurchases } from "../purchases/PurchaseControls.tsx";
import { createLobbySession } from "./lobbySession.ts";
import type { LobbyOptions, LobbySession } from "./lobbySession.ts";
import { createRankedSession } from "./rankedSession.ts";
import type { RankedSession } from "./rankedSession.ts";
import { RankedScreen } from "./RankedScreen.tsx";
import { ProfileScreen } from "./ProfileScreen.tsx";
import { OnlineGameFlow } from "./OnlineGameScreen.tsx";
import type { PlaySetup } from "./OnlineGameScreen.tsx";
import { replayLoader } from "./replayHttp.ts";
import type { LoadReplay } from "./replayHttp.ts";
import type { Timers } from "./timers.ts";
import { LobbyView } from "./LobbyView.tsx";
import type { LobbyActions } from "./LobbyView.tsx";
import { createSignIn } from "./signIn.ts";
import type { SignIn, SignInSnapshot } from "./signIn.ts";
import { SignInView } from "./SignInView.tsx";

/**
 * Where Supabase is (its Auth, Edge Functions and tables share the one project URL), where the session is kept,
 * the platform games are created on (and entitlements checked against), how text reaches the clipboard and how the
 * Full Game is bought; built in main.tsx.
 */
export type OnlineSetup = {
  auth: AuthEndpoint;
  store: KeyValueStore;
  platform: Platform;
  copy: (text: string) => Promise<void> | void;
  /** The Platform's purchases (#685); left out where the app sells nothing. */
  purchases?: PurchasesFactory;
  /** The Platform's connection (#1167), for the lost connection notice; left out, only failing polls show it. */
  connection?: Connection;
};

const NOT_SET_UP_SNAPSHOT: SignInSnapshot = { kind: "email", busy: false, refusal: null };

/**
 * The lobby's actions, with joining changed so that a successful join opens its game at once: after Join (or
 * the side pick) finishes, a newly joined game is opened.
 */
export function openingActions(lobby: LobbySession, onOpen: (matchId: string) => void): LobbyActions {
  const thenOpen = async (joining: Promise<void>): Promise<void> => {
    const before = lobby.getSnapshot().join.joined;
    await joining;
    const after = lobby.getSnapshot().join.joined;
    if (after !== null && after !== before) onOpen(after.matchId);
  };
  return {
    chooseSides: (sides) => lobby.chooseSides(sides),
    chooseDays: (days) => lobby.chooseDays(days),
    chooseRule: (rule) => lobby.chooseRule(rule),
    create: () => lobby.create(),
    copyCode: () => lobby.copyCode(),
    copyInvite: (code) => lobby.copyInvite(code),
    cancelInvite: (code) => lobby.cancelInvite(code),
    refreshInvites: () => lobby.refreshInvites(),
    join: (code) => thenOpen(lobby.join(code)),
    pickSide: (side) => thenOpen(lobby.pickSide(side)),
    codeChanged: () => lobby.codeChanged(),
    refresh: () => lobby.refresh(),
  };
}

/** Back from a game: the lobby shows again and reads My games and the open invites again. */
export function backToLobby(lobby: LobbySession, show: (matchId: string | null) => void): void {
  show(null);
  void lobby.refresh();
}

type LobbyScreenProps = {
  lobby: LobbySession;
  signIn: SignIn;
  onBack: () => void;
  onOpen: (matchId: string) => void;
  onFindRanked?: (() => void) | undefined;
  onOpenProfile?: (() => void) | undefined;
};

function LobbyScreen({ lobby, signIn, onBack, onOpen, onFindRanked, onOpenProfile }: Readonly<LobbyScreenProps>) {
  const snapshot = useSyncExternalStore(lobby.subscribe, lobby.getSnapshot, lobby.getSnapshot);
  // start() does nothing once it has begun, so React's development double effect reads My games once.
  useEffect(() => void lobby.start(), [lobby]);
  const [actions] = useState(() => openingActions(lobby, onOpen));
  return (
    <LobbyView
      snapshot={snapshot}
      actions={actions}
      onSignOut={() => void signIn.signOut()}
      onBack={onBack}
      onOpen={onOpen}
      {...(onFindRanked ? { onFindRanked } : {})}
      {...(onOpenProfile ? { onOpenProfile } : {})}
      account={<AccountPurchases />}
    />
  );
}

/** What the lobby session for `playerId` is built from: the setup's endpoint, platform and copy, and the sign-in's token. */
export function lobbyOptions(online: OnlineSetup, signIn: SignIn, playerId: string): LobbyOptions {
  return {
    endpoint: online.auth,
    playerId,
    accessToken: () => signIn.accessToken(),
    platform: online.platform,
    copy: online.copy,
  };
}

type FlowProps = {
  online: OnlineSetup;
  signIn: SignIn;
  play: PlaySetup;
  onBack: () => void;
  /** Goes to the game against the AI, for "Play the AI while you wait" (#682). */
  onPlayAi?: (() => void) | undefined;
  /** The match id of a game to open at once, in place of the lobby (Continue game); leaving it goes to the lobby. */
  openMatch?: string | undefined;
};
type PlayerProps = FlowProps & { playerId: string };

type LobbyStepProps = PlayerProps & {
  lobby: LobbySession;
  /** The match id of the open game, or null for the lobby. */
  open: string | null;
  show: (matchId: string | null) => void;
  /** Opens "Find a ranked game"; the lobby has no such button when this is left out. */
  onFindRanked?: (() => void) | undefined;
  /** Opens "My profile"; the lobby has no such button when this is left out. */
  onOpenProfile?: (() => void) | undefined;
  /** Loads a finished game's replay for See the replay (#811), made once per screen; left out, there is none. */
  loadReplay?: LoadReplay | undefined;
};

/** What a signed-in player sees: the open game, keyed by its match id, or else the lobby. */
export function lobbyStep({
  online,
  signIn,
  play,
  onBack,
  playerId,
  lobby,
  open,
  show,
  onFindRanked,
  onOpenProfile,
  loadReplay,
}: LobbyStepProps): ReactElement {
  if (open !== null)
    return (
      <OnlineGameFlow
        key={open}
        auth={online.auth}
        signIn={signIn}
        playerId={playerId}
        matchId={open}
        play={play}
        loadReplay={loadReplay}
        connection={online.connection}
        onBack={() => backToLobby(lobby, show)}
      />
    );
  return (
    <LobbyScreen
      lobby={lobby}
      signIn={signIn}
      onBack={onBack}
      onOpen={show}
      onFindRanked={onFindRanked}
      onOpenProfile={onOpenProfile}
    />
  );
}

export function LobbyFlow(props: Readonly<PlayerProps>) {
  const { online, signIn, playerId, play, onPlayAi } = props;
  const [lobby] = useState(() => createLobbySession(lobbyOptions(online, signIn, playerId)));
  const [open, setOpen] = useState<string | null>(props.openMatch ?? null);
  const [ranked, setRanked] = useState<RankedSession | null>(null);
  const [profile, setProfile] = useState(false);
  const [accessToken] = useState(() => () => signIn.accessToken());
  // Made once per screen, so a redraw does not ask for the replay again (#811).
  const [loadReplay] = useState(() => replayLoader(online.auth, accessToken));
  const findRanked = (): void => {
    setRanked(
      createRankedSession({
        endpoint: online.auth,
        playerId,
        accessToken: () => signIn.accessToken(),
        platform: online.platform,
      }),
    );
  };
  // Opening the game that started returns to the lobby when the game is left, as for a game from My games.
  const openGame = (matchId: string | null): void => {
    setRanked(null);
    setOpen(matchId);
  };
  if (ranked !== null && open === null) {
    return (
      <RankedScreen
        session={ranked}
        timers={play.timers}
        onOpen={openGame}
        onPlayAi={onPlayAi ?? (() => setRanked(null))}
        onFullGame={() => setRanked(null)}
        onBack={() => setRanked(null)}
      />
    );
  }
  if (profile && open === null) {
    return (
      <ProfileScreen
        endpoint={online.auth}
        accessToken={accessToken}
        playerId={playerId}
        onBack={() => setProfile(false)}
        onDeleted={() => void signIn.signOut()}
      />
    );
  }
  return lobbyStep({
    ...props,
    lobby,
    open,
    show: openGame,
    onFindRanked: findRanked,
    onOpenProfile: () => setProfile(true),
    loadReplay,
  });
}

/** What the online screen draws for one sign-in snapshot: the lobby once signed in, else the sign-in steps. */
export function onlineStep(snapshot: SignInSnapshot, props: Readonly<FlowProps>): ReactElement {
  const { online, signIn, play, onBack, onPlayAi, openMatch } = props;
  if (snapshot.kind === "signedIn")
    // Keyed by the player, so a different player signing in gets a fresh lobby.
    return (
      <LobbyFlow
        key={snapshot.userId}
        online={online}
        signIn={signIn}
        play={play}
        playerId={snapshot.userId}
        onBack={onBack}
        onPlayAi={onPlayAi}
        openMatch={openMatch}
      />
    );
  return <SignInView snapshot={snapshot} actions={signIn} onBack={onBack} />;
}

export function SignInFlow(props: Readonly<FlowProps>) {
  const { signIn } = props;
  const snapshot = useSyncExternalStore(signIn.subscribe, signIn.getSnapshot, signIn.getSnapshot);
  // start() does nothing once it has begun, so React's development double effect reads the store once.
  useEffect(() => void signIn.start(), [signIn]);
  return onlineStep(snapshot, props);
}

type SetUpProps = PlaySetup & {
  online: OnlineSetup;
  signIn?: SignIn | undefined;
  onBack: () => void;
  onPlayAi?: (() => void) | undefined;
  openMatch?: string | undefined;
};

function SetUpFlow({ online, signIn: given, onBack, onPlayAi, openMatch, ...setup }: Readonly<SetUpProps>) {
  // Made once, so the sign-in, the lobby and each game below keep the same setup across renders.
  const [play] = useState<PlaySetup>(() => setup);
  const [signIn] = useState(() => given ?? createSignIn({ auth: online.auth, store: online.store, now: play.clock }));
  return (
    <SignInFlow online={online} signIn={signIn} play={play} onBack={onBack} onPlayAi={onPlayAi} openMatch={openMatch} />
  );
}

export type OnlineScreenProps = {
  /** Left out when this build has no online play set up. */
  online?: OnlineSetup | undefined;
  /** The app's sign-in session, so signing in or out here is seen by the whole app (#686); left out, one is made. */
  signIn?: SignIn | undefined;
  clock: () => number;
  /** The timers an online game polls with: the real ones from appRoot.tsx, fake ones in tests. */
  timers: Timers;
  /** How cards are named and asked about; the developer fixture's when left out, as for the game against the AI. */
  label?: ((id: CardId) => string) | undefined;
  question?: CardQuestion | undefined;
  /** A card's rules text for the hand; left out, the hand shows names only. */
  rules?: CardRules | undefined;
  /** A card's points for its chip in the hand strip; the developer fixture's when left out. */
  points?: CardPoints | undefined;
  affiliation?: CardAffiliation | undefined;
  /** Returns to the home screen. */
  onBack: () => void;
  /** Opens the game against the AI, for "Play the AI while you wait" on the ranked screen; left out, that link returns to the lobby. */
  onPlayAi?: (() => void) | undefined;
  /** A game to open at once, from Continue game; left out, the lobby opens. */
  openMatch?: string | undefined;
};

export function OnlineScreen({
  online,
  signIn,
  clock,
  timers,
  label = cardName,
  question = cardQuestion,
  rules,
  points = pointsOf(fixtureRuleset),
  affiliation = fixtureAffiliation,
  onBack,
  onPlayAi,
  openMatch,
}: Readonly<OnlineScreenProps>) {
  if (!online) return <SignInView snapshot={NOT_SET_UP_SNAPSHOT} actions={null} onBack={onBack} />;
  return (
    <SetUpFlow
      online={online}
      signIn={signIn}
      clock={clock}
      timers={timers}
      label={label}
      question={question}
      rules={rules}
      points={points}
      affiliation={affiliation}
      onBack={onBack}
      onHome={onBack}
      onPlayAi={onPlayAi}
      openMatch={openMatch}
    />
  );
}
