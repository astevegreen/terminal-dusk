// Test helper: the GameScreen element a screen's element tree hands its board to, so a test reads the props it was
// given without rendering. A live watched game hands it to LiveWatch, which passes these props on to the board.
import { isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";
import { GameScreen } from "../GameScreen.tsx";
import type { GameScreenProps } from "../GameScreen.tsx";
import { LiveWatch } from "../../online/watch/LiveWatch.tsx";

export function gameScreenIn(node: ReactNode): ReactElement<GameScreenProps> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = gameScreenIn(child);
      if (found) return found;
    }
    return null;
  }
  if (!isValidElement(node)) return null;
  if (node.type === GameScreen || node.type === LiveWatch) return node as ReactElement<GameScreenProps>;
  return gameScreenIn((node.props as { children?: ReactNode }).children);
}
