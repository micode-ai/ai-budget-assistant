/** Smallest touch area of an icon-only button, in dp (Android's accessibility minimum). */
export const ICON_BUTTON_TOUCH = 48;

/** Invisible margin on each side of a visible circle of `size` inside the touch area. */
export function iconButtonOverhang(size: number): number {
  return Math.max(0, (ICON_BUTTON_TOUCH - size) / 2);
}
