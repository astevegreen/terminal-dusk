// The `connection` part of the Platform (docs/architecture.md, Decision 7): whether the device says it is online,
// and a call when that changes. The browser's online and offline events are used here and nowhere else (#1167).

export type Connection = {
  /** True while the device says it has a network. */
  isOnline(): boolean;
  /** Calls `listener` each time the device goes offline or comes back; the returned function stops it. */
  subscribe(listener: (online: boolean) => void): () => void;
};

/** The parts of the browser window the web connection uses. */
export type ConnectionWindow = {
  navigator: { onLine: boolean };
  addEventListener(type: "online" | "offline", listener: () => void): void;
  removeEventListener(type: "online" | "offline", listener: () => void): void;
};

export function webConnection(win: ConnectionWindow): Connection {
  return {
    isOnline: () => win.navigator.onLine,
    subscribe(listener) {
      const up = (): void => listener(true);
      const down = (): void => listener(false);
      win.addEventListener("online", up);
      win.addEventListener("offline", down);
      return () => {
        win.removeEventListener("online", up);
        win.removeEventListener("offline", down);
      };
    },
  };
}

/** A connection a test turns on and off by hand. */
export function fakeConnection(online = true): Connection & { set(online: boolean): void } {
  let current = online;
  const listeners = new Set<(online: boolean) => void>();
  return {
    isOnline: () => current,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set(next) {
      current = next;
      for (const listener of [...listeners]) listener(next);
    },
  };
}
