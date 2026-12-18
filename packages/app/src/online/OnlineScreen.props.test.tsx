// What OnlineScreen hands on from its parent: the card helpers, the clock, the timers, the sign-in and the game to
// open come through as given, and the fixture's helpers stand in for the ones left out (the default path).
import { isValidElement } from "react";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import type { CardId } from "@terminal-dusk/engine";
import { memoryStore } from "../platform/storage.ts";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { fakeTimers } from "../transport/test/remoteGame.ts";
import { OnlineScreen } from "./OnlineScreen.tsx";
import type { OnlineSetup } from "./OnlineScreen.tsx";
import { createFakeLobby } from "./test/fakeLobby.ts";
import { STORED, rigWith } from "./test/signInRig.ts";

const online = (): OnlineSetup => ({
  auth: createFakeLobby().endpoint,
  store: memoryStore(),
  platform: "web",
  copy: () => {},
});

type Handed = Record<string, unknown>;
/** The props OnlineScreen gives the flow it draws. */
function handed(element: unknown): Handed {
  expect(isValidElement(element)).toBe(true);
  return (element as ReactElement<Handed>).props;
}
const card = "e1-lio-001" as CardId;

describe("OnlineScreen's props from its parent", () => {
  it("hands on the helpers, clock, timers, sign-in and game it was given, unchanged", async () => {
    const given = {
      clock: () => 99,
      timers: fakeTimers(),
      label: (id: CardId) => `name of ${id}`,
      question: () => "a question",
      rules: () => "some rules",
      points: () => 7,
      affiliation: cardAffiliation,
      onBack: () => {},
      onPlayAi: () => {},
    };
    const signIn = (await rigWith(STORED)).signIn;
    const props = handed(OnlineScreen({ online: online(), signIn, openMatch: "m-3", ...given }));
    expect(props).toMatchObject({ ...given, signIn, openMatch: "m-3" });
    expect(props.onHome).toBe(given.onBack);
    expect((props.label as (id: CardId) => string)(card)).toBe(`name of ${card}`);
  });

  it("stands in the fixture's names, questions and affiliations for the helpers it was not given", () => {
    const props = handed(OnlineScreen({ online: online(), clock: () => 0, timers: fakeTimers(), onBack: () => {} }));
    expect(props.label).toBe(cardName);
    expect(props.question).toBe(cardQuestion);
    expect(props.affiliation).toBe(cardAffiliation);
    expect(props.rules).toBeUndefined();
    expect(props.signIn).toBeUndefined();
    expect(props.openMatch).toBeUndefined();
    expect(typeof props.points).toBe("function");
  });

  it("with no online setup draws the sign-in step, not the flow, whatever else it was given", () => {
    const element = OnlineScreen({ clock: () => 0, timers: fakeTimers(), onBack: () => {}, label: cardName });
    expect(handed(element)).not.toHaveProperty("clock");
    expect(handed(element)).toHaveProperty("snapshot");
  });
});
