/** A CSS length variable of `element` in px, or undefined where there is no stylesheet (a test). */
export function cssPx(element: HTMLElement, name: string): number | undefined {
  try {
    const value = Number.parseFloat(getComputedStyle(element).getPropertyValue(name));
    return Number.isFinite(value) && value > 0 ? value : undefined;
  } catch {
    return undefined;
  }
}
