// The screens the home screen does not need to paint, each fetched when first opened (#1031; lazyScreen.tsx). Keep
// this the only place that imports them as values: e2e/firstLoad.test.ts checks that nothing on the first path does.
import { lazyScreen } from "./lazyScreen.tsx";

export const CodexScreen = lazyScreen(() => import("./codex/CodexScreen.tsx").then((m) => m.CodexScreen));
export const FileReplayRoute = lazyScreen(() => import("./replay/FileReplayRoute.tsx").then((m) => m.FileReplayRoute));
export const OnlineScreen = lazyScreen(() => import("./online/OnlineScreen.tsx").then((m) => m.OnlineScreen));
export const ReplaysScreen = lazyScreen(() =>
  import("./online/replays/ReplaysScreen.tsx").then((m) => m.ReplaysScreen),
);
export const WatchRoute = lazyScreen(() => import("./watchRoute.tsx").then((m) => m.WatchRoute));
export const SettingsScreen = lazyScreen(() => import("./settings/SettingsScreen.tsx").then((m) => m.SettingsScreen));
export const SignInToBuy = lazyScreen(() => import("./purchases/SignInToBuy.tsx").then((m) => m.SignInToBuy));
export const TestModeScreen = lazyScreen(() => import("./testMode/TestModeScreen.tsx").then((m) => m.TestModeScreen));
export const TutorialScreen = lazyScreen(() => import("./tutorial/TutorialScreen.tsx").then((m) => m.TutorialScreen));
export const VsAiScreen = lazyScreen(() => import("./vsAi/VsAiScreen.tsx").then((m) => m.VsAiScreen));
