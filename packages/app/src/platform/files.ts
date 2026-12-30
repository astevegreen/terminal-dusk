// The `files` part of the Platform interface (docs/architecture.md, Decision 7): putting a file on the player's own
// device. Opening one needs no Platform call: a file field works the same in every shell. A platform that can't save
// leaves this part out, and nothing offers to save there.

export type PlatformFiles = {
  /** Saves `file` as `name` where the device keeps its downloads. Throws when the device refuses at once. */
  save(name: string, file: Blob): void;
};

/** How long the download's temporary address lives: some browsers start the download after the click returns. */
const ADDRESS_MS = 60_000;

/** The browser's download, which Electron has too. */
export function webFiles(): PlatformFiles {
  return {
    save(name, file) {
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), ADDRESS_MS);
    },
  };
}
