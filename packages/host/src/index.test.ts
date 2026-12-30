import { describe, expect, it } from "vitest";
import * as entry from "./index.ts";
import { byCodeUnit } from "./test/order.ts";

describe("@terminal-dusk/host entry point", () => {
  it("exports the five host calls, voiding a match for account deletion or a rules change (hostVoid, isVoided, VOID_REASON, RULES_CHANGED_REASON), how long a replay is kept (REPLAY_KEEP_MS, and OWNER_KEPT_REPLAYS for a buyer), the legal answers for one side (hostLegalAnswers), how many online games a player may have at once (onlineGameLimit, FREE_ONLINE_GAMES, FULL_ONLINE_GAMES, isEntitlement, isPlatform, PLATFORMS), the ranked-join rule (joinRankedRefusal), whether a player owns the Full Game (ownsFullGame), the Glicko-2 calculator and its constants (updateRating, displayRating, isGlicko2Rating, isProvisional, START_RATING, DEVIATION_FLOOR, DEVIATION_CEILING, TAU, PROVISIONAL_GAMES), the tutorial runner and its game (startTutorial, stepTutorial, okTutorial, skipTutorial, tutorialConfig, rivalLeadAnswer) with its never-stuck rule (neverStuck), the bundled lessons for the app (TUTORIAL_LESSONS), why a choice cannot be sent (unavailableIn, closedChoices, outOfReachChoices, #916), what a glowing country's choice costs or needs (choiceNotesIn), the points a card in the hand gives now (handPointsIn, #914), what a spend from an event is worth now (eventSpendNow), what each tech race step gives (techStepPowersIn), and nothing else at run time (everything else it exports is a type)", () => {
    expect(Object.keys(entry).sort(byCodeUnit)).toEqual([
      "DEVIATION_CEILING",
      "DEVIATION_FLOOR",
      "FREE_ONLINE_GAMES",
      "FULL_ONLINE_GAMES",
      "OWNER_KEPT_REPLAYS",
      "PLATFORMS",
      "PROVISIONAL_GAMES",
      "REPLAY_KEEP_MS",
      "RULES_CHANGED_REASON",
      "START_RATING",
      "TAU",
      "TUTORIAL_LESSONS",
      "VOID_REASON",
      "choiceNotesIn",
      "closedChoices",
      "displayRating",
      "eventSpendNow",
      "handPointsIn",
      "hostArchive",
      "hostCreate",
      "hostDeadline",
      "hostLegalAnswers",
      "hostSubmit",
      "hostTimeout",
      "hostVoid",
      "isEntitlement",
      "isGlicko2Rating",
      "isPlatform",
      "isProvisional",
      "isVoided",
      "joinRankedRefusal",
      "neverStuck",
      "okTutorial",
      "onlineGameLimit",
      "outOfReachChoices",
      "ownsFullGame",
      "rivalLeadAnswer",
      "skipTutorial",
      "startTutorial",
      "stepTutorial",
      "techStepPowersIn",
      "tutorialConfig",
      "unavailableIn",
      "updateRating",
    ]);
  });
});
