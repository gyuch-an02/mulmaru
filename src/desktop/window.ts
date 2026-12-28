// How large the app's window may be, and where it opens again.
/** A place on the desktop, in the units Windows lays windows out in. */
export interface Box { x: number; y: number; width: number; height: number }
/** How the window was left. */
export interface Left { box: Box; max: boolean }
/** Picture sizes offered in the menu, in real pixels. */
export const SIZES: readonly (readonly [number, number])[] = [[1280, 720], [1366, 768], [1600, 900], [1920, 1080], [2560, 1440]];
/** The smallest window, and the height of the title bar. */
export const LEAST = { width: 960, height: 600, bar: 32 };

/** The sizes that fit a screen; `scale` is how much Windows enlarges things there. */
export const fits = (area: { width: number; height: number }, scale: number) => SIZES.filter(([w, h]) => w / scale >= LEAST.width && h / scale + LEAST.bar >= LEAST.height && w / scale <= area.width && h / scale + LEAST.bar <= area.height);

/** Reads how the window was left; null if it says nothing sound, or if that place is on no screen any more. */
export function leftAt(text: string, areas: Box[]): Left | null {
  try {
    const { box, max } = JSON.parse(text) as Left; if (![box.x, box.y, box.width, box.height].every(Number.isFinite) || box.width < 1 || box.height < 1) return null;
    // enough of the title bar must be in reach to drag it by
    const seen = areas.some((a) => Math.min(a.x + a.width, box.x + box.width) - Math.max(a.x, box.x) > 200 && box.y >= a.y - 10 && box.y < a.y + a.height - LEAST.bar);
    return seen ? { box, max: max === true } : null;
  } catch { return null; }
}
