import { expect, it, vi } from 'vitest';
import { bars, WEIGHED } from '../../src/client/book.ts';
import { drawn } from '../../src/client/icons.ts';
// The brush walks along a path of the page; here any line will do.
vi.stubGlobal('document', { createElementNS: () => ({ setAttribute() {}, getTotalLength: () => 10, getPointAtLength: (x: number) => ({ x, y: x }) }) });
import { GAUGES } from '../../src/client/sitepage.ts';

// The numbers of a thing stand under drawings without a word, so the drawings have to do.
it('test_each_number_on_a_page_has_a_drawing_of_its_own', () => { for (const [k, l] of [...Object.entries(WEIGHED), ...Object.entries(GAUGES)]) { const ics = l.map(([ic]) => ic); for (const ic of ics) expect(drawn(ic), ic).toBe(true); expect(new Set(ics).size, `${k}: ${ics}`).toBe(ics.length); } });
it('test_the_name_is_only_in_the_sign_at_the_pointer', () => { const s = bars([['edge', '세기', 14, 18, '18']]); expect(s).toContain('data-name="세기" class="up"'); expect(s.replace(/data-name="[^"]*"/g, '')).not.toContain('세기'); });
it('test_what_nobody_has_made_shows_question_marks', () => { const s = bars([['edge', '세기', 14, 18, '18']], false); expect(s).toContain('<b>?</b>'); expect(s).not.toContain('18</b>'); expect(s).not.toContain('class="up"'); });
it('test_less_weight_is_better', () => { expect(bars([['heavy', '무게', 1.2, 1, '1.0kg', true]])).toContain('class="up"'); });
