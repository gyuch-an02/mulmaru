// The Windows app: a window on the game and the co-op server behind it.
import { app, BrowserWindow, dialog, ipcMain, Menu, net, shell } from 'electron';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startHost, type Host } from './host.ts';
import { look, settled, type Fresh } from './update.ts';

const env = process.env; if (env.MULMARU_DATA) app.setPath('userData', env.MULMARU_DATA);
let win: BrowserWindow | null = null, host: Host | null = null, leaving = false;
// An update runs inside the installed app, so its own version is the one written beside it. A check may stand in for GitHub, on this computer only.
const me = JSON.parse(readFileSync(join(__dirname, 'package.json'), 'utf8')) as { version: string; releases?: string }, updates = () => join(app.getPath('userData'), 'updates'), test = env.MULMARU_UPDATES?.startsWith('http://127.0.0.1:') ? env.MULMARU_UPDATES : '', base = test || (me.releases && !env.MULMARU_HIDDEN ? `https://github.com/${me.releases}/releases` : '');
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win?.isMinimized()) win.restore(); win?.focus(); }); app.on('window-all-closed', () => app.quit());
  // Rooms are written down before the app goes.
  app.on('before-quit', (e) => { if (leaving || !host) return; e.preventDefault(); leaving = true; const stop = host.close(); void Promise.race([stop, new Promise((r) => setTimeout(r, 3000))]).finally(() => app.quit()); });
  void app.whenReady().then(open).catch((e: unknown) => { if ((e as { code?: string }).code === 'EADDRINUSE') settled(updates(), me.version); dialog.showErrorBox('물마루를 실행하지 못했습니다', `다른 프로그램이 같은 통로를 쓰고 있을 수 있습니다. 컴퓨터를 다시 켠 뒤 실행해 주십시오.\n\n${String(e)}`); app.exit(1); });
}
async function open() {
  host = await startHost({ pages: join(__dirname, 'dist'), saves: join(app.getPath('userData'), 'saves'), port: Number(env.MULMARU_PORT) || 47321, lanPort: Number(env.MULMARU_LAN) || 47322, bind: env.MULMARU_BIND });
  const { url } = host, mine = (e: Electron.IpcMainInvokeEvent) => e.senderFrame?.url.startsWith(url) ?? false;
  ipcMain.handle('open', (e) => (mine(e) ? host!.openLan() : [])); ipcMain.handle('find', (e, code: unknown) => (mine(e) ? host!.find(String(code)) : null)); ipcMain.handle('rooms', (e, key: unknown) => (mine(e) ? host!.rooms(String(key)) : [])); ipcMain.handle('drop', (e, code: unknown) => (mine(e) ? host!.drop(String(code)) : false)); ipcMain.handle('full', (e) => { if (mine(e)) win!.setFullScreen(!win!.isFullScreen()); }); ipcMain.handle('quit', (e) => { if (mine(e)) app.quit(); });
  const fresh: Promise<Fresh | null> = base ? look({ base, dir: updates(), version: me.version, electron: process.versions.electron, get: (to, init) => net.fetch(to, init) }).catch((e: unknown) => { console.warn('no update', e); return null; }) : Promise.resolve(null);
  ipcMain.handle('fresh', (e) => (mine(e) ? fresh : null)); ipcMain.handle('renew', async (e) => { const f = mine(e) && (await fresh); if (!f) return; if (f.ready) { app.relaunch(); app.quit(); } else await shell.openExternal(`${base}/latest`); });
  /* a file beside the saves remembers a filled screen */ const filled = join(app.getPath('userData'), 'fullscreen'); Menu.setApplicationMenu(null); win = new BrowserWindow({ width: 1280, height: 760, minWidth: 960, minHeight: 600, show: false, backgroundColor: '#14100d', title: '물마루', webPreferences: { preload: join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: !env.MULMARU_HIDDEN } });
  win.webContents.setWindowOpenHandler(({ url: to }) => { if (to.startsWith('https://')) void shell.openExternal(to); return { action: 'deny' }; }); win.webContents.on('will-navigate', (e, to) => { if (!to.startsWith(url)) e.preventDefault(); }); win.webContents.session.setPermissionRequestHandler((_, __, ok) => ok(false));
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) { win!.setFullScreen(!win!.isFullScreen()); e.preventDefault(); } });
  win.on('enter-full-screen', () => writeFileSync(filled, '')); win.on('leave-full-screen', () => rmSync(filled, { force: true }));
  if (!env.MULMARU_HIDDEN) win.once('ready-to-show', () => { win!.maximize(); win!.show(); if (existsSync(filled)) win!.setFullScreen(true); }); await win.loadURL(url + (env.MULMARU_QUERY ?? '')); settled(updates(), me.version);
}
