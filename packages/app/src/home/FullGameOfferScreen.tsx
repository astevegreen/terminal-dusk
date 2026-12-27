// What the home menu's "The Full Game" entry opens (#1103): the Full Game offer with its buy button, and Back to the
// home menu. It sits on the home screen's map and panel.
import type { ReactNode } from "react";
import { SCREEN_THEME } from "../game/themes/eraTheme.ts";
import { FullGameOffer } from "./FullGameOffer.tsx";
import { HomeMap } from "./HomeMap.tsx";
import "../game/typeScale.css";
import "./home.css";

const TAP = { minHeight: 44, minWidth: 44 } as const;

/** `onBack` returns to the home menu. */
export function FullGameOfferScreen({ onBack, notice }: Readonly<{ onBack: () => void; notice?: ReactNode }>) {
  return (
    <main className="home" data-theme={SCREEN_THEME}>
      <HomeMap />
      <div className="home-panel">
        <h1>Terminal Dusk</h1>
        {notice && <div className="home-notice">{notice}</div>}
        <FullGameOffer />
        <button type="button" style={TAP} onClick={onBack}>
          Back
        </button>
      </div>
    </main>
  );
}
