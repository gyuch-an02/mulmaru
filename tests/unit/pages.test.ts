// The sheets that open beside a thing: each must be drawn whole from whatever is in the pack.
import { expect, it, vi } from 'vitest';
import { make } from '../../src/sim/bag.ts';
import { DOG, ITEMS } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { World } from '../../src/sim/sim.ts';
import { dogPage, SCENTS } from '../../src/client/book.ts';

/* pictures are painted on a canvas, which is not here */
vi.mock('../../src/client/icons.ts', async (real) => ({ ...(await real<object>()), icon: (k: string) => k, thing: (k: string) => k, brushed: (k: string) => k }));

const camp = () => { const w = new World(7, 'normal', rng(3)), p = w.join('a', '하나'); p.bag.fill(null); Object.assign(w.dog, { friend: p.id, full: 20 }); return { w, p }; };
it('the_sheet_of_the_dog_opens_with_an_empty_pack_and_offers_each_smell_she_can_be_sent_after', () => { const { w, p } = camp(), html = dogPage(w.view(p.id)); for (const k of Object.keys(SCENTS)) expect(html.includes(`data-seek="${k}"`), k).toBe(!!DOG.scents[k]); });
it('every_smell_she_can_be_sent_after_has_a_name', () => { for (const k of Object.keys(DOG.scents)) expect(SCENTS[k], k).toBeTruthy(); });
it('the_sheet_of_the_dog_opens_with_any_food', () => { const { w, p } = camp(); for (const k of Object.keys(DOG.likes)) { p.bag[0] = make(k, 1, 0); expect(dogPage(w.view(p.id)), ITEMS[k]!.name).toContain(`data-feed="${k}"`); } });
