// Where the names on the map go, so that none lies over another or over a picture.
/** A picture on the map: its middle and half its width, in pixels. */
export interface Spot { x: number; y: number; r: number }
/** A name: its size, and the picture it belongs to, or the spot it hangs around. */
export interface Tag { w: number; h: number; of?: Spot; at?: { x: number; y: number } }
/** The middle of each name in turn (earlier ones choose first), or null where there is no room for it on a `side` wide map. */
export function settle(tags: Tag[], spots: Spot[], side: number, gap = 3): ({ x: number; y: number } | null)[] {
  const taken = spots.map((s) => ({ x: s.x, y: s.y, w: s.r * 2, h: s.r * 2 }));
  return tags.map(({ w, h, of, at }) => {
    const tries = of ? [[0, of.r + h / 2], [0, -of.r - h / 2], [of.r + w / 2 + 4, 0], [-of.r - w / 2 - 4, 0]] : [0, -1, 1, -2, 2, -3, 3].flatMap((j) => [0, -0.5, 0.5, -1, 1].map((i) => [i * w * 0.7, j * h * 1.1])).sort((a, b) => Math.hypot(a[0]!, a[1]!) - Math.hypot(b[0]!, b[1]!)), o = of ?? at!;
    for (const [dx, dy] of tries) { const x = o.x + dx!, y = o.y + dy!; if (x < w / 2 + 6 || y < h / 2 + 6 || x > side - w / 2 - 6 || y > side - h / 2 - 6 || taken.some((q) => Math.abs(q.x - x) < (q.w + w) / 2 + (of ? -0.5 : gap) && Math.abs(q.y - y) < (q.h + h) / 2 + (of ? -0.5 : gap))) continue; taken.push({ x, y, w, h }); return { x, y }; }
    return null;
  });
}
