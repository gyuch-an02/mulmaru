// The ways to the graphics card are tried one after another, and the one that works is kept.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { nextWay, wayIn, WAYS } from '../../src/desktop/graphics.ts';
let dir = '', file = ''; beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'mm-way-')); file = join(dir, 'graphics'); }); afterEach(() => rmSync(dir, { recursive: true }));
it('test_each_way_is_tried_once_and_then_the_usual_one_again', () => { const seen = [wayIn(file)]; while (nextWay(file, seen.at(-1)!)) seen.push(wayIn(file)); expect(seen).toEqual(WAYS.map((_, i) => i)); expect(wayIn(file)).toBe(0); });
it('test_a_spoiled_note_means_the_usual_way', () => { for (const t of ['', 'x', '-1', '99', '1.5']) { writeFileSync(file, t); expect(wayIn(file), t).toBe(0); } });
