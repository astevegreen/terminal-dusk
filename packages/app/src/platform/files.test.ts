// @vitest-environment happy-dom
// Saving a file from the web app: the browser downloads it under the name given, and its temporary address is let go.
import { afterEach, expect, it, vi } from "vitest";
import { webFiles } from "./files.ts";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("downloads the file under its name, leaves nothing on the page, and lets the address go later", () => {
  vi.useFakeTimers();
  const clicked: { name: string; href: string }[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    clicked.push({ name: this.download, href: this.href });
  });
  const made = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:test/1");
  const gone = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  const file = new Blob(["x"]);
  webFiles().save("game.tdreplay", file);
  expect(made).toHaveBeenCalledWith(file);
  expect(clicked).toEqual([{ name: "game.tdreplay", href: "blob:test/1" }]);
  expect(document.body.children).toHaveLength(0);
  // Not at once: some browsers start the download after the click returns.
  expect(gone).not.toHaveBeenCalled();
  vi.runAllTimers();
  expect(gone).toHaveBeenCalledWith("blob:test/1");
});
