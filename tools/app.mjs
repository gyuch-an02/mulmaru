// Builds the Windows app: npm run app -> release/Mulmaru-win32-x64/Mulmaru.exe, with the server inside.
import { packager } from '@electron/packager';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

const { version } = JSON.parse(readFileSync('package.json', 'utf8')), dir = 'dist-app', electron = JSON.parse(readFileSync('node_modules/electron/package.json', 'utf8')).version;
await build(); mkdirSync(dir, { recursive: true });
await build({ configFile: false, publicDir: false, ssr: { noExternal: true, external: ['electron'] }, build: { ssr: 'src/desktop/main.ts', outDir: dir, emptyOutDir: true, target: 'node22', rolldownOptions: { external: ['electron', 'bufferutil', 'utf-8-validate'], output: { format: 'cjs', entryFileNames: 'main.cjs' } } } });
cpSync('src/desktop/preload.cjs', `${dir}/preload.cjs`); cpSync('dist', `${dir}/dist`, { recursive: true }); writeFileSync(`${dir}/package.json`, JSON.stringify({ name: 'mulmaru', productName: '물마루', version, main: 'main.cjs' }));
const [out] = await packager({ dir, out: 'release', name: 'Mulmaru', platform: 'win32', arch: 'x64', electronVersion: electron, overwrite: true, asar: true, prune: false, icon: 'assets/icon.ico', win32metadata: { FileDescription: '물마루', ProductName: '물마루', CompanyName: '' } });
console.log(`made ${out}`);
