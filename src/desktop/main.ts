// The Windows app: a window on the game and the co-op server behind it.
import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron';
import { join } from 'node:path';
import { startHost, type Host } from './host.ts';

const env = process.env; if (env.MULMARU_DATA) app.setPath('userData', env.MULMARU_DATA);
let win: BrowserWindow | null = null, host: Host | null = null, leaving = false;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win?.isMinimized()) win.restore(); win?.focus(); }); app.on('window-all-closed', () => app.quit());
  // Rooms are written down before the app goes.
  app.on('before-quit', (e) => { if (leaving || !host) return; e.preventDefault(); leaving = true; const stop = host.close(); void Promise.race([stop, new Promise((r) => setTimeout(r, 3000))]).finally(() => app.quit()); });
  void app.whenReady().then(open).catch((e: unknown) => { dialog.showErrorBox('물마루를 열지 못했어요', `다른 프로그램이 같은 통로를 쓰고 있을 수 있어요. 컴퓨터를 다시 켠 뒤 열어 봐요.\n\n${String(e)}`); app.exit(1); });
}
async function open() {
  host = await startHost({ pages: join(__dirname, 'dist'), saves: join(app.getPath('userData'), 'saves'), port: Number(env.MULMARU_PORT) || 47321, lanPort: Number(env.MULMARU_LAN) || 47322, bind: env.MULMARU_BIND });
  const { url } = host, mine = (e: Electron.IpcMainInvokeEvent) => e.senderFrame?.url.startsWith(url) ?? false;
  ipcMain.handle('open', (e) => (mine(e) ? host!.openLan() : [])); ipcMain.handle('find', (e, code: unknown) => (mine(e) ? host!.find(String(code)) : null)); ipcMain.handle('quit', (e) => { if (mine(e)) app.quit(); });
  Menu.setApplicationMenu(null); win = new BrowserWindow({ width: 1280, height: 760, minWidth: 960, minHeight: 600, show: false, backgroundColor: '#14100d', title: '물마루', webPreferences: { preload: join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: !env.MULMARU_HIDDEN } });
  win.webContents.setWindowOpenHandler(({ url: to }) => { if (to.startsWith('https://')) void shell.openExternal(to); return { action: 'deny' }; }); win.webContents.on('will-navigate', (e, to) => { if (!to.startsWith(url)) e.preventDefault(); }); win.webContents.session.setPermissionRequestHandler((_, __, ok) => ok(false));
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) { win!.setFullScreen(!win!.isFullScreen()); e.preventDefault(); } });
  if (!env.MULMARU_HIDDEN) win.once('ready-to-show', () => { win!.maximize(); win!.show(); }); await win.loadURL(url + (env.MULMARU_QUERY ?? ''));
}
