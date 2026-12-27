// Plays the whole story with real keys in the hidden Chrome: title, opening, every step, the lamp, staying, leaving, and going on from the save.
// Only the walking between places is skipped. Usage: node tests/integration/story.mjs http://localhost:5173
import { spawnSync } from 'node:child_process';

const url = `${process.argv[2] ?? 'http://localhost:5173'}/?seed=7`;
const js = (code) => `eval:(()=>{${code}})()`;
const film = (t) => `eval:(async()=>{for(let i=0;i<900&&!(game.game.film?.t>${t});i++)await new Promise(r=>setTimeout(r,30));return 'film '+${t}+' '+!!game.game.film})()`;
const ready = 'eval:(async()=>{while(!(window.game?.game?.view&&window.game.frames>5))await new Promise(r=>setTimeout(r,100));window.w=game.world;window.p=[...w.players.values()][0];return 0})()';
const click = (sel, n = 0) => js(`document.querySelectorAll('${sel}')[${n}].click();return 0`);
/** Waits up to 30 s: the first start builds every shader, and another game may share the graphics card. */
const shown = (sel) => `eval:(async()=>{for(let i=0;i<300&&!document.querySelector('${sel}');i++)await new Promise(r=>setTimeout(r,100));return 0})()`;
const state = (name) => js(`const t=w.tale;return '${name}: '+t.done.join()+(t.lit?' lit':'')+(game.game.ui.reading?' reading':'')`);
const go = (id) => js(`w.mobs.clear();const o=[...w.objs.values()].find(q=>q.k==='tale'&&q.v==='${id}');p.x=o.x+1;p.z=o.z+.8;p.body={warm:95,food:95,water:95,rest:95,hp:100};return 0`);
const visit = (id) => [go(id), 'wait:1300', 'tap:KeyE', 'wait:2600', state(id), 'tap:Space'];

const steps = [
  shown('[data-to=new]'), click('[data-to=new]'), 'wait:200', click('[data-to=alone]'), 'wait:200', click('[data-diff=normal]'), 'wait:200', click('[data-next]'), 'wait:200', click('[data-start]'), 'wait:2000', js(`return 'opening: '+!!game.game.film`), 'tap:Space', ready,
  'tap:KeyM', 'wait:900', 'shot:story-map-first', 'tap:KeyM',
  js(`p.bag[p.bag.findIndex(q=>!q)]={k:'meat_c',n:2,t:999};w.hour=17.6;p.x=w.dog.x+1.1;p.z=w.dog.z+.6;return 0`), 'wait:1300', 'tap:KeyE', 'wait:3000', 'shot:story-dog', state('dog'), 'hold:KeyS:300',
  ...visit('fisher'), ...visit('hunter'), ...visit('mine'), 'shot:story-lens', ...visit('hut'), ...visit('bones'),
  'tap:KeyM', 'wait:900', 'shot:story-map-last', 'tap:KeyM',
  go('north'), js(`w.hour+=21-w.hour%24;return 0`), 'wait:1300', 'tap:KeyE', film(7.5), 'shot:story-lamp', 'eval:(async()=>{for(let i=0;i<300&&!game.game.ui.reading;i++)await new Promise(r=>setTimeout(r,100));return 0})()', state('north'), 'tap:Space', 'wait:300',
  js(`w.hour=w.tale.ship;return 0`), 'wait:1000', ...[go('ship'), 'wait:1300', 'tap:KeyE', 'wait:500'], click('.sheet button', 1), 'wait:600', js(`return 'stayed: '+Math.round(w.tale.ship-w.hour)`),
  js(`w.hour=w.tale.ship;return 0`), 'wait:1000', ...[go('ship'), 'wait:1300', 'tap:KeyE', 'wait:500'], click('.sheet button', 0), film(9.5), 'shot:story-home',
  click('.go button'), 'wait:4000', shown('[data-to=isles]'), click('[data-to=isles]'), click('[data-isle]'), 'wait:1500', ready, 'wait:800', state('again'), 'shot:story-again',
];
const run = spawnSync(process.execPath, ['tools/play.mjs', url, '--size', '1280x720', '--timeout', '170', ...steps], { encoding: 'utf8' }), out = run.stdout + run.stderr;
const want = ['opening: true', 'dog: dog', 'fisher: dog,fisher reading', 'hunter: dog,fisher,hunter reading', 'mine: dog,fisher,hunter,mine', 'hut: dog,fisher,hunter,mine,hut reading', 'bones: dog,fisher,hunter,mine,hut,bones', 'film 7.5 true', 'north: dog,fisher,hunter,mine,hut,bones,north lit reading', 'stayed: 240', 'film 9.5 true', 'again: dog,fisher,hunter,mine,hut,bones,north lit'];
const missing = want.filter((q) => !out.includes(q));
if (run.status !== 0 || missing.length) { console.error(out.split('\n').filter((l) => !/debug|shot /.test(l)).join('\n')); console.error('MISSING', missing); process.exit(1); }
console.log(`ok, ${want.length} moments of the story`);
