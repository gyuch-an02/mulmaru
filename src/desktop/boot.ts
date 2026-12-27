// The first thing the Windows app runs: opens the newest version it has, the installed one or an update.
import { app } from 'electron';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pick } from './update.ts';

const load = createRequire(__filename), env = process.env; if (env.MULMARU_DATA) app.setPath('userData', env.MULMARU_DATA);
// A second copy must not take the first one's start for a failed one.
if (!app.requestSingleInstanceLock()) app.quit();
else {
  let to: string | null = null; try { to = pick(join(app.getPath('userData'), 'updates'), (JSON.parse(readFileSync(join(__dirname, 'package.json'), 'utf8')) as { version: string }).version); } catch (e) { console.warn('update not opened', e); }
  try { load(join(to ?? __dirname, 'main.cjs')); } catch (e) { if (!to) throw e; console.warn('update not opened', e); load(join(__dirname, 'main.cjs')); }
}
