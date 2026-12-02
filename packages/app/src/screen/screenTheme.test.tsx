// The screens around a game wear an era theme through `data-theme`, set by the app (#784): every screen outside a game
// wears Era 1's, and the page drawn around a game (the tutorial's coach, the Full Game offer, the replay's root) wears
// the theme of the era the game shows, changing when a new era starts. Stylesheets are empty in Vitest, so the look
// itself is checked in a browser (e2e/screenThemes.e2e.ts); here the attribute is.
import type { Frame } from "@terminal-dusk/host";
import type { ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { Home } from "../home/HomeScreen.tsx";
import { LobbyView } from "../online/LobbyView.tsx";
import { LOADING_SNAPSHOT } from "../online/OnlineGameScreen.tsx";
import { ProfileView } from "../online/ProfileView.tsx";
import { RankedView } from "../online/RankedView.tsx";
import { SignInView } from "../online/SignInView.tsx";
import { WatchView } from "../online/watch/WatchView.tsx";
import { startedRig } from "../online/test/lobbyRig.ts";
import { page as onlinePage, started } from "../online/test/onlineGameViewKit.tsx";
import { ReplayView } from "../replay/ReplayScreen.tsx";
import type { ReplayRecording } from "../replay/recording.ts";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { TestModeView } from "../testMode/TestModeScreen.tsx";
import { createTestSession } from "../testMode/session.ts";
import { createVsAiSession } from "../vsAi/session.ts";
import { playOut } from "../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";
import { SidePicker, VsAiView } from "../vsAi/VsAiScreen.tsx";
import { FullGameOffer } from "../tutorial/FullGameOffer.tsx";

/** The theme the page's own root (the first <main>) carries, or undefined when it carries none. */
const rootTheme = (html: string): string | undefined => /^<main[^>]*\sdata-theme="([^"]+)"/.exec(html)?.[1];
const inEra = (frame: Frame, era: string): Frame => {
  const pub = { ...frame.view.public, era };
  return { ...frame, view: { ...frame.view, public: pub } };
};
const eraEvent = (era: string) => ({ kind: "eraStarted", visibility: "public", era, cardsAdded: 3 }) as const;
const ERAS = [
  ["era-1", "terminal"],
  ["era-2", "newsDesk"],
  ["era-3", "dashboard"],
] as const;
const none = (): void => {};
const watch = (snapshot: Parameters<typeof WatchView>[0]["snapshot"]): string =>
  renderToString(
    <WatchView
      snapshot={snapshot}
      replay={null}
      label={cardName}
      question={cardQuestion}
      affiliation={cardAffiliation}
      onBack={none}
    />,
  );
const replayAt = (recording: ReplayRecording, index: number): string =>
  renderToString(
    <ReplayView
      recording={recording}
      label={cardName}
      question={cardQuestion}
      affiliation={cardAffiliation}
      onClose={none}
      index={index}
      onGo={none}
    />,
  );

describe("every screen outside a game wears Era 1's theme", () => {
  it("the home menu, the side picker, and each Play online step", async () => {
    const rig = await startedRig();
    const form = { phase: "form", preset: "normal", side: null, busy: false, refusal: null, started: null } as const;
    const actions = {
      choosePreset: none,
      chooseSide: none,
      search: async () => {},
      cancel: async () => {},
      again: none,
    };
    const email = { kind: "email", busy: false, refusal: null } as const;
    const screens: [string, ReactElement][] = [
      ["home", <Home key="h" onPick={none} />],
      ["side picker", <SidePicker key="s" onPick={none} onBack={none} />],
      ["sign-in email", <SignInView key="e" snapshot={email} actions={null} onBack={none} />],
      [
        "sign-in loading",
        <SignInView key="l" snapshot={{ kind: "loading", busy: false, refusal: null }} actions={null} onBack={none} />,
      ],
      [
        "lobby",
        <LobbyView
          key="b"
          snapshot={rig.lobby.getSnapshot()}
          actions={rig.lobby}
          onSignOut={none}
          onBack={none}
          onOpen={none}
        />,
      ],
      [
        "ranked",
        <RankedView
          key="r"
          snapshot={form}
          actions={actions}
          onOpen={none}
          onPlayAi={none}
          onFullGame={none}
          onBack={none}
        />,
      ],
      ["profile", <ProfileView key="p" name="Pat" rating={null} onBack={none} />],
    ];
    for (const [name, element] of screens) expect(rootTheme(renderToString(element)), name).toBe("terminal");
  });

  it("the watch screen before its game loads, and the empty replay's alert", () => {
    expect(rootTheme(watch(LOADING_SNAPSHOT))).toBe("terminal");
    const empty = { matchId: "m", frames: [] } as unknown as ReplayRecording;
    const replay = replayAt(empty, 0);
    expect(rootTheme(replay)).toBe("terminal");
    expect(replay).toContain("This replay has no frames.");
  });
});

describe("the page around a game follows the game's era", () => {
  it("against the AI, and the tutorial's coach and the Full Game offer drawn after the game", async () => {
    const standIn = standInAi();
    const session = createVsAiSession({
      human: "lio",
      gameSeed: "page-theme",
      aiSeed: 5,
      clock: () => 1_700_000_000_000,
      makeAi: standIn.makeAi,
    });
    const snapshot = session.getSnapshot();
    for (const [era, theme] of ERAS) {
      const moved = { ...snapshot, era, frame: inEra(snapshot.frame!, era) };
      const draw = (extra?: object): string =>
        renderToString(<VsAiView snapshot={moved} session={session} onNewGame={none} {...extra} />);
      expect(rootTheme(draw()), `AI ${era}`).toBe(theme);
      // The coach is drawn inside the page's root, so it inherits the theme from it.
      const coached = draw({ coach: <aside className="tutorial-coach">Coach</aside> });
      expect(rootTheme(coached), `tutorial ${era}`).toBe(theme);
      expect(coached.indexOf('class="tutorial-coach"')).toBeGreaterThan(coached.indexOf("<main"));
    }
    await playOut(session, standIn);
    const ended = renderToString(
      <VsAiView snapshot={session.getSnapshot()} session={session} onNewGame={none} ending={<FullGameOffer />} />,
    );
    expect(rootTheme(ended)).toBe("terminal");
    expect(ended.indexOf('class="full-game-offer"')).toBeGreaterThan(ended.indexOf("<main"));
  });

  it("online, including the loading line before the first frame", async () => {
    const r = await started();
    const snapshot = r.game.getSnapshot();
    for (const [era, theme] of ERAS)
      expect(rootTheme(onlinePage({ ...snapshot, era, frame: inEra(snapshot.frame!, era) })), era).toBe(theme);
    expect(rootTheme(onlinePage({ ...snapshot, frame: null, turn: "loading" }))).toBe("terminal");
  });

  it("watching", async () => {
    const r = await started();
    const snapshot = r.game.getSnapshot();
    for (const [era, theme] of ERAS)
      expect(rootTheme(watch({ ...snapshot, era, frame: inEra(snapshot.frame!, era) })), era).toBe(theme);
  });

  it("in test mode", () => {
    const session = createTestSession(() => 0);
    session.setViewer("lio");
    const snapshot = session.getSnapshot();
    for (const [era, theme] of ERAS) {
      const moved = { ...snapshot, era, frame: inEra(snapshot.frame!, era) };
      expect(rootTheme(renderToString(<TestModeView snapshot={moved} session={session} />)), era).toBe(theme);
    }
  });

  describe("in a replay", () => {
    let recording: ReplayRecording;
    beforeAll(async () => {
      const standIn = standInAi();
      const session = createVsAiSession({
        human: "lio",
        gameSeed: "page-theme-replay",
        aiSeed: 7,
        clock: () => 1_700_000_000_000,
        makeAi: standIn.makeAi,
      });
      await playOut(session, standIn);
      recording = session.replay()!;
    });
    it("changes at the step where a new era starts", () => {
      const withEras: ReplayRecording = {
        ...recording,
        frames: recording.frames.map((f, i) =>
          i === 2 || i === 4 ? { ...f, events: [...f.events, eraEvent(i === 2 ? "era-2" : "era-3")] } : f,
        ),
      };
      expect([0, 1].map((i) => rootTheme(replayAt(withEras, i)))).toEqual(["terminal", "terminal"]);
      expect([2, 3].map((i) => rootTheme(replayAt(withEras, i)))).toEqual(["newsDesk", "newsDesk"]);
      expect(rootTheme(replayAt(withEras, 4))).toBe("dashboard");
    });
  });
});
