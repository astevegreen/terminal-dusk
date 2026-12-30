// @vitest-environment happy-dom
// The purchase controls on their own (#685): a signed-out player who presses Restore purchase or redeems a code is
// taken to sign-in, and a button waits while its request runs.
import { act } from "react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { PurchaseError } from "../platform/purchases.ts";
import type { PurchaseArrival, PurchaseResult, Purchases } from "../platform/purchases.ts";
import { settle, testScreen } from "../test/screen.ts";
import { BuyButton, RestoreAndRedeem } from "./PurchaseControls.tsx";
import { PurchaseDeskContext } from "./desk.ts";

const { screen, render, button, press } = testScreen();

async function show(
  purchases: Partial<Purchases>,
  controls: ReactNode,
  giftCode = "",
  arrival: PurchaseArrival = "none",
) {
  const openSignIn = vi.fn();
  const keepGiftCode = vi.fn();
  const desk = {
    purchases: { unlock: vi.fn(), restore: vi.fn(), ...purchases },
    note: "a note",
    owned: false,
    arrival,
    openSignIn,
    giftCode,
    keepGiftCode,
  };
  await render(<PurchaseDeskContext.Provider value={desk}>{controls}</PurchaseDeskContext.Provider>);
  return { openSignIn, keepGiftCode };
}
const refuse = () => Promise.reject(new PurchaseError("notSignedIn"));

describe("the purchase controls (#685)", () => {
  it("takes a signed-out player who presses Restore purchase to sign-in", async () => {
    const { openSignIn } = await show({ restore: refuse }, <RestoreAndRedeem />);
    await press("Restore purchase");
    expect(openSignIn.mock.calls).toEqual([[{ kind: "restore" }]]);
  });

  it("takes a signed-out player who redeems a code to sign-in, with the code", async () => {
    const { openSignIn } = await show({ redeemCode: refuse }, <RestoreAndRedeem />);
    screen.querySelector("input")!.value = "ABCDE";
    await act(async () => screen.querySelector("form")!.requestSubmit());
    await settle();
    expect(openSignIn.mock.calls).toEqual([[{ kind: "redeem", code: "ABCDE" }]]);
  });

  it("fills in the code typed before signing in, and forgets it once it is redeemed", async () => {
    const redeemCode = vi.fn(() => Promise.resolve());
    const { keepGiftCode } = await show({ redeemCode }, <RestoreAndRedeem />, "ABCDE");
    expect(screen.querySelector("input")!.value).toBe("ABCDE");
    await act(async () => screen.querySelector("form")!.requestSubmit());
    await settle();
    expect(redeemCode).toHaveBeenCalledWith("ABCDE");
    expect(keepGiftCode).toHaveBeenCalledWith("");
    expect(screen.querySelector("input")!.value).toBe("");
  });

  it("presses the buy button once by itself for a player who pressed it before signing in", async () => {
    const unlock = vi.fn(() => Promise.resolve<PurchaseResult>({ status: "refused", code: "network" }));
    await show({ unlock }, <BuyButton auto />);
    await settle();
    expect(unlock).toHaveBeenCalledOnce();
    expect(button("Get the Full Game")!.disabled).toBe(false);
  });

  it.each(["waiting", "late"] as const)(
    "can't buy while a purchase just made is %s, by a press or by itself",
    async (arrival) => {
      const unlock = vi.fn(() => Promise.resolve<PurchaseResult>({ status: "opened" }));
      await show({ unlock }, <BuyButton auto />, "", arrival);
      expect(button("Get the Full Game")!.disabled).toBe(true);
      await press("Get the Full Game");
      expect(unlock).not.toHaveBeenCalled();
    },
  );

  it("neither opens sign-in nor calls it a failure when a payment made in another tab is on its way", async () => {
    const unlock = () => Promise.resolve<PurchaseResult>({ status: "arriving" });
    const { openSignIn } = await show({ unlock }, <BuyButton />);
    await press("Get the Full Game");
    expect(openSignIn).not.toHaveBeenCalled();
    expect(screen.querySelector('[role="alert"]')).toBeNull();
  });

  it("takes a player whose sign-in the server refuses at the buy button to sign-in", async () => {
    const unlock = () => Promise.resolve<PurchaseResult>({ status: "refused", code: "notSignedIn" });
    const { openSignIn } = await show({ unlock }, <BuyButton />);
    await press("Get the Full Game");
    expect(openSignIn.mock.calls).toEqual([[{ kind: "buy" }]]);
  });

  it("leaves the gift code field out where the Platform takes no codes", async () => {
    await show({}, <RestoreAndRedeem />);
    expect(button("Restore purchase")).toBeDefined();
    expect(screen.querySelector("input")).toBeNull();
  });

  it("asks once however often the buy button is tapped while the answer is on its way", async () => {
    let answer: (result: PurchaseResult) => void = () => {};
    const unlock = vi.fn(() => new Promise<PurchaseResult>((resolve) => (answer = resolve)));
    await show({ unlock }, <BuyButton />);
    await press("Get the Full Game");
    await press("Get the Full Game");
    expect(unlock).toHaveBeenCalledOnce();
    expect(button("Get the Full Game")!.disabled).toBe(true);
    await act(async () => answer({ status: "refused", code: "network" }));
    expect(button("Get the Full Game")!.disabled).toBe(false);
    expect(screen.querySelector('[role="alert"]')!.textContent).toContain("Couldn't reach the server.");
  });

  it("says words, not an error, when a request fails in an unforeseen way", async () => {
    await show({ restore: () => Promise.reject(new TypeError("boom")) }, <RestoreAndRedeem />);
    await press("Restore purchase");
    expect(screen.textContent).toContain("Couldn't reach the server.");
    expect(screen.textContent).not.toContain("boom");
    expect(button("Restore purchase")!.disabled).toBe(false);
  });
});
