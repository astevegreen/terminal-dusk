// Stand-in elements for the drawn map's wiring tests (mapControl.ts): just enough of an element for controlMap, with
// a way to fire events at it, and the view a transform string writes, read back. Test code only.
import type { View } from "../game/map/fitTransform.ts";

type Listener = (event: FakeEvent) => void;
type FakeEvent = Record<string, unknown> & { prevented: boolean; stopped: boolean };

/** Just enough of an element for mapControl: listeners, a size, a place on the page, pointer capture, a style. */
export class FakeElement {
  readonly listeners: { type: string; fn: Listener; options: unknown }[] = [];
  readonly vars = new Map<string, string>();
  readonly style = {
    transform: "",
    setProperty: (name: string, value: string) => {
      this.vars.set(name, value);
    },
  };
  readonly dataset: Record<string, string> = {};
  readonly captured = new Set<number>();
  clientWidth: number;
  clientHeight: number;
  constructor(clientWidth = 500, clientHeight = 400) {
    this.clientWidth = clientWidth;
    this.clientHeight = clientHeight;
  }
  addEventListener(type: string, fn: Listener, options?: unknown) {
    this.listeners.push({ type, fn, options });
  }
  removeEventListener(type: string, fn: Listener) {
    const at = this.listeners.findIndex((l) => l.type === type && l.fn === fn);
    if (at >= 0) this.listeners.splice(at, 1);
  }
  getBoundingClientRect() {
    return { left: 10, top: 20 };
  }
  setPointerCapture(id: number) {
    this.captured.add(id);
  }
  hasPointerCapture(id: number) {
    return this.captured.has(id);
  }
  fire(type: string, init: Record<string, unknown> = {}): FakeEvent {
    const event: FakeEvent = {
      prevented: false,
      stopped: false,
      ...init,
      preventDefault() {
        event.prevented = true;
      },
      stopPropagation() {
        event.stopped = true;
      },
    };
    for (const l of this.listeners.filter((l) => l.type === type)) l.fn(event);
    return event;
  }
}

/** The view a transform string writes, read back. */
export function viewOf(transform: string): View {
  const m = /^translate\((-?[\d.e-]+)px, (-?[\d.e-]+)px\) scale\(([\d.e-]+)\)$/.exec(transform);
  if (!m) throw new Error(`not a map transform: ${transform}`);
  return { x: Number(m[1]), y: Number(m[2]), scale: Number(m[3]) };
}
