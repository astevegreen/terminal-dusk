// The screen's one scale (#879, typeScale.css --ui-px) as a number, for the few sizes the map works out in code.

/** A CSS length setting of `element` in px (`--ui-px` is 1.35px at 1920x1080), or undefined where it is not known (a test). */
export function cssLength(element: Element, name: string): number | undefined {
  try {
    const value = Number.parseFloat(getComputedStyle(element).getPropertyValue(name));
    return Number.isFinite(value) && value > 0 ? value : undefined;
  } catch {
    return undefined;
  }
}
