// The three rock isles, one reason to row to each: a stranded ship to search, a beach where seals lie, and ground full of nests.
// Rules in design/gdd/outer-isles.md.
import type { Isle, Stand } from './data.ts';
import type { Ground } from './shapes.ts';

/** How high the ground is where the stranded ship lies, and how it is turned to the shore there, as the first wreck of the main island is. */
const SHIP = { low: 0.35, turn: -0.9 };
/** Strands a ship on the side of the isle that looks to the main island, so that it is seen from a canoe coming over. */
export function strandShip(g: Ground, o: Isle): void {
  const a = Math.atan2(-o.z, -o.x), c = Math.cos(a), s = Math.sin(a); let r = o.r * 1.6; while (r > 10 && g.at(o.x + c * r, o.z + s * r) < SHIP.low) r -= 1;
  const x = o.x + c * r, z = o.z + s * r; g.places.push({ id: 'stranded', kind: 'wreck', name: '좌초한 배', x, z, y: g.at(x, z), ry: Math.PI / 2 - a + SHIP.turn });
}
/** What grows on the isle of the nests; rows for STANDS. */
export const CRAG_STANDS: Stand[] = [
  { from: 4, in: 'crag', spot: 'nests', upTo: 9, woods: 0, size: 1, props: { nest: 0.6, boulder: 0.1, stones: 0.05, reed: 0.08, herb: 0.03 } },
];
