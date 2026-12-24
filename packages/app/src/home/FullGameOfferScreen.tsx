// What a free player's tap on a Full Game entry of the home menu opens (#1103): that the entry is part of the Full
// Game, the Full Game offer with its buy button, and Back to the home menu. It sits on the home screen's map and panel.
import type { ReactNode } from "react";
import { SCREEN_THEME } from "../game/themes/eraTheme.ts";
import { FullGameOffer } from "../tutorial/FullGameOffer.tsx";
import { HomeMap } from "./HomeMap.tsx";
import "../game/typeScale.css";
import "./home.css";

const TAP = { minHeight: 44, minWidth: 44 } as const;

/** `name` is what the tapped entry plays, such as "The 1991 to 2027 game"; `onBack` returns to the home menu. */
export function FullGameOfferScreen({
  name,
  onBack,
  notice,
}: Readonly<{ name: string; onBack: () => void; notice?: ReactNode }>) {
  return (
    <main className="home" data-theme={SCREEN_THEME}>
      <HomeMap />
      <div className="home-panel">
        <h1>Terminal Dusk</h1>
        {notice && <div className="home-notice">{notice}</div>}
        <p>{`${name} is part of the Full Game.`}</p>
        <FullGameOffer />
        <button type="button" style={TAP} onClick={onBack}>
          Back
        </button>
      </div>
    </main>
  );
}
