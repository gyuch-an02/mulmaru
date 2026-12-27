// Self-check for play.mjs: node --test tools/play.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PAGE = `<!doctype html><body style="margin:0;background:#123"><input id="name" style="position:absolute;top:300px">
<script type="module">
  window.log = []; window.held = new Set();
  addEventListener('keydown', (e) => { held.add(e.code); log.push(e.code + ':' + e.key); });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('mousedown', (e) => log.push('m' + e.button + '@' + e.clientX + ',' + e.clientY));
  addEventListener('wheel', (e) => log.push('w' + e.deltaY));
  if (location.search === '?bad') { console.error('boom'); fetch('/missing.json'); setTimeout(() => nope(), 0); }
</script>`;

const dir = mkdtempSync(join(tmpdir(), 'play-test-'));
writeFileSync(join(dir, 'index.html'), PAGE);
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const play = (...args) => {
  const r = spawnSync(process.execPath, [join(import.meta.dirname, 'play.mjs'), ...args, '--out', dir], { encoding: 'utf8', timeout: 60000 });
  return { code: r.status, out: r.stdout + r.stderr };
};

test('keys, mouse, text and pictures reach the page', () => {
  const r = play(dir, 'hold:KeyW+ShiftLeft:100', 'down:KeyD', 'eval:[...held].join()', 'up:KeyD', 'eval:held.size', 'tap:Space',
    'click:40,50', 'right:60,70', 'wheel:10,10,120', 'click:20,310', 'type:hello', "eval:document.getElementById('name').value",
    'wait:200', 'eval:log.join()', 'fps:300', 'shot:a', '--size', '800x450');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /eval +"KeyD"/);
  assert.match(r.out, /eval +0/);
  assert.match(r.out, /eval +"hello"/);
  assert.match(r.out, /KeyW:w,ShiftLeft:Shift,KeyD:d,Space: ,m0@40,50,m2@60,70,w120/);
  assert.match(r.out, /fps +\d/);
  const png = readFileSync(join(dir, 'a.png'));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [800, 450]);
});

test('page errors fail the run', () => {
  const r = play(`${join(dir, 'index.html')}?bad`, 'wait:300');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /ERROR +boom/);
  assert.match(r.out, /FAILED +404 .*missing\.json/);
  assert.match(r.out, /UNCAUGHT +ReferenceError: nope/);
});

test('bad steps and unmet waits are reported, not ignored', () => {
  assert.equal(play(dir, 'tap:W').code, 2);
  assert.equal(play(dir, 'jump:1').code, 2);
  assert.equal(play('http://127.0.0.1:9', 'wait:1').code, 3);
  assert.equal(play(dir, 'wait:60000', '--timeout', '3').code, 3);
});
