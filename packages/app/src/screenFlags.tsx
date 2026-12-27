// Two facts about the game screen that parts far apart need to share (#1091, #1093): whether the map area shows the
// List instead of the drawn map (the prompt's hint names the list's buttons then), and whether the lead cards panel
// is open (the card in play stays out of its way). Local UI state, so the screen stays hook-free: the provider is
// memo-wrapped, like GamePanels, and the test walkers step over it into its children. The game page has a provider too, so
// what it draws beside the game (the tutorial's coach) reads the same flags: the game's own provider then hands its
// children on to that one. Outside a provider both are false, which is how a prompt drawn alone reads.
import { createContext, memo, useCallback, useContext, useLayoutEffect, useState } from "react";
import type { ReactNode } from "react";

export type ScreenFlag = "list" | "opening";
type Flags = Readonly<Record<ScreenFlag, boolean>>;

const NONE: Flags = { list: false, opening: false };
const FlagsContext = createContext<Flags>(NONE);
const ReportContext = createContext<((flag: ScreenFlag, on: boolean) => void) | null>(null);

function ScreenFlagsInner({ children }: Readonly<{ children: ReactNode }>) {
  const outer = useContext(ReportContext);
  const [flags, setFlags] = useState<Flags>(NONE);
  const report = useCallback((flag: ScreenFlag, on: boolean): void => {
    setFlags((now) => (now[flag] === on ? now : { ...now, [flag]: on }));
  }, []);
  if (outer !== null) return children;
  return (
    <ReportContext.Provider value={report}>
      <FlagsContext.Provider value={flags}>{children}</FlagsContext.Provider>
    </ReportContext.Provider>
  );
}

export const ScreenFlags = memo(ScreenFlagsInner);

/** The flags now; all false outside a ScreenFlags. */
export const useScreenFlags = (): Flags => useContext(FlagsContext);

/** Says whether `flag` holds for as long as the calling part is on the screen; a part outside a provider says nothing. */
export function useReportFlag(flag: ScreenFlag, on: boolean): void {
  const report = useContext(ReportContext);
  useLayoutEffect(() => {
    if (report === null) return undefined;
    report(flag, on);
    return () => report(flag, false);
  }, [report, flag, on]);
}
