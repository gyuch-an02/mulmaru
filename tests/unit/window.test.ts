import { describe, expect, it } from 'vitest';
import { fits, leftAt } from '../../src/desktop/window.ts';

const full = { x: 0, y: 0, width: 1920, height: 1040 }, names = (s: ReturnType<typeof fits>) => s.map((q) => q[0]);
describe('window sizes', () => {
  it('test_fits_full_hd_screen_leaves_out_what_the_taskbar_would_cover', () => { expect(names(fits(full, 1))).toEqual([1280, 1366, 1600]); });
  it('test_fits_enlarged_laptop_counts_real_pixels', () => { expect(names(fits({ width: 1280, height: 672 }, 1.5))).toEqual([1600]); });
  it('test_fits_4k_offers_the_largest', () => { expect(names(fits({ width: 2560, height: 1400 }, 1.5))).toEqual([1600, 1920, 2560]); });
});
describe('where the window was left', () => {
  const box = { x: 100, y: 80, width: 1296, height: 759 }, text = (b: object, max = false) => JSON.stringify({ box: b, max });
  it('test_left_on_screen_comes_back', () => { expect(leftAt(text(box, true), [full])).toEqual({ box, max: true }); });
  it('test_left_on_an_unplugged_screen_is_forgotten', () => { expect(leftAt(text({ ...box, x: 2400 }), [full])).toBeNull(); expect(leftAt(text({ ...box, x: 2400 }), [full, { ...full, x: 1920 }])).not.toBeNull(); });
  it('test_left_broken_file_is_forgotten', () => { for (const t of ['', '{}', 'null', text({ ...box, width: 'a' })]) expect(leftAt(t, [full])).toBeNull(); });
});
