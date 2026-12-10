// The badge form's mid-beat rules (countryFx.css, #887) in a real browser: where a country is drawn as a badge (a
// phone's Whole map, the deepest zoom out), its draw chip sits just right of the badge, not of the wider plaque, and
// the control sweep's bar runs along the badge's top inside its rounded ends. countryBeat.dom.test.tsx covers the
// markup these rules read, but happy-dom applies no CSS, so this reads the computed boxes and styles.
// The page is the real map of the six-region game on the influence page (influence/influence.tsx). A move that
// changes control (the sweep) is not among its frames, so the beat's own attributes and chip are put on a marker in
// one synchronous step, the way Marker.tsx writes them, and measured before React draws again.
import { expect, test } from "@playwright/test";
import { mapForm } from "./mapTaps.ts";

test("on a badge, the draw chip sits just right of it and the sweep bar runs along its top", async ({ page }) => {
  await page.goto("/e2e/influence/index.html");
  await expect(page.getByTestId("map-area")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.getByTestId("map-area").getByRole("button", { name: "Whole map", exact: true }).click();
  // Skipped on a desktop, on purpose: its Whole map draws plaques, so there is no badge to check. A phone must show one.
  test.skip(page.viewportSize()!.width >= 1000, "a desktop's whole map draws plaques");
  expect((await mapForm(page)).form, "a phone's whole map draws badges").toBe("badge");

  const measured = await page.evaluate(() => {
    const world = document.querySelector<HTMLElement>(".dm-world")!;
    const probe = document.createElement("div");
    probe.style.width = "calc(100 * var(--ui-px))";
    // Beside the map, not in it: the world is scaled by the zoom, and the drawn forms counter it.
    world.closest(".dm-view")!.append(probe);
    const ui = probe.getBoundingClientRect().width / 100;
    probe.remove();
    const marker = [...world.querySelectorAll<HTMLElement>(".dm-marker")].find((m) =>
      m.querySelector(".dm-badge")?.checkVisibility({ visibilityProperty: true }),
    )!;
    // What Marker.tsx writes for a country that changed hands from LIO to SAE, with a draw of 4 beside it.
    marker.dataset["sweep"] = "true";
    marker.dataset["from"] = "lio";
    marker.dataset["control"] = "sae";
    const chip = document.createElement("span");
    chip.className = "dm-draw";
    chip.textContent = "Draw 4";
    marker.append(chip);
    const badge = marker.querySelector<HTMLElement>(".dm-badge")!;
    const b = badge.getBoundingClientRect();
    const c = chip.getBoundingClientRect();
    const bar = getComputedStyle(badge, "::before");
    const out = {
      ui,
      badge: { width: b.width, height: b.height, inner: badge.clientWidth },
      gap: c.left - b.right,
      centreOff: c.top + c.height / 2 - (b.top + b.height / 2),
      bar: {
        position: bar.position,
        top: bar.top,
        width: bar.width,
        height: bar.height,
        radiusTopLeft: bar.borderTopLeftRadius,
        radiusBottomLeft: bar.borderBottomLeftRadius,
        animation: bar.animationName,
      },
    };
    chip.remove();
    return out;
  });

  const { ui, bar } = measured;
  expect(ui, "the one scale").toBeGreaterThan(0);
  expect(measured.badge.width).toBeCloseTo(26 * ui, 0);
  expect(measured.badge.height).toBeCloseTo(17 * ui, 0);
  // The chip starts 6 units right of the badge's edge; read from the plaque's edge it would stand 17 units further out.
  expect(measured.gap, "the chip hugs the badge").toBeCloseTo(6 * ui, 0);
  expect(Math.abs(measured.centreOff), "the chip is level with the badge").toBeLessThanOrEqual(1);
  // The bar: along the badge's top, inside it (a plaque's bar sits above its top), as wide as the badge inside its border, with the
  // badge's rounded ends on top only.
  expect(bar.animation).toBe("dm-sweep");
  expect(bar.position).toBe("absolute");
  expect(parseFloat(bar.top), "inside the badge, not above it").toBeCloseTo(0, 0);
  expect(parseFloat(bar.width)).toBeCloseTo(measured.badge.inner, 0);
  expect(parseFloat(bar.height)).toBeCloseTo(4 * ui, 0);
  expect(parseFloat(bar.radiusTopLeft), "the badge's round end").toBeCloseTo(8.5 * ui, 0);
  expect(parseFloat(bar.radiusBottomLeft)).toBe(0);
});
