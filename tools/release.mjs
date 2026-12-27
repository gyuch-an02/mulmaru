// Puts the built Windows app on GitHub Releases, where every copy of the game looks for updates.
// 1. raise "version" in package.json  2. npm run app  3. npm run app:release -- --publish
// Without --publish it only makes the files in release/upload. The app's folder may be named: npm run app:release -- release/next
import { extractFile } from '@electron/asar';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const { version, releases } = JSON.parse(readFileSync('package.json', 'utf8')), args = process.argv.slice(2), publish = args.includes('--publish'), from = args.find((a) => !a.startsWith('--')) ?? 'release', name = 'Mulmaru-win32-x64', to = 'release/upload';
const run = (cmd, a) => { const r = spawnSync(cmd, a, { stdio: 'inherit' }); if (r.error || r.status) { console.error(`${cmd} failed`, r.error ?? r.status); process.exit(1); } };
const game = readFileSync(join(from, name, 'resources/app.asar')), electron = readFileSync(join(from, name, 'version'), 'utf8').trim(), made = JSON.parse(extractFile(join(from, name, 'resources/app.asar'), 'package.json').toString()).version;
if (made !== version) { console.error(`the app in ${from} is ${made}, not ${version}: run npm run app first`); process.exit(1); }
mkdirSync(to, { recursive: true }); copyFileSync(join(from, name, 'resources/app.asar'), `${to}/app.asar`); writeFileSync(`${to}/latest.json`, JSON.stringify({ version, electron, sha256: createHash('sha256').update(game).digest('hex'), size: game.length }));
run(join(process.env.SystemRoot, 'System32/tar.exe'), ['-a', '-cf', `${to}/${name}.zip`, '-C', from, name]); console.log(`made ${to} for ${version}`);
if (publish) { if (!releases) { console.error('package.json "releases" must name the repository, as owner/name'); process.exit(1); } run('gh', ['release', 'create', `v${version}`, `${to}/${name}.zip`, `${to}/app.asar`, `${to}/latest.json`, '--repo', releases, '--title', `물마루 ${version}`, '--notes', '처음이면 Mulmaru-win32-x64.zip만 받아 압축을 풀고 Mulmaru.exe를 켜세요. 이미 쓰고 있다면 저절로 바뀌어요.', '--latest']); }
