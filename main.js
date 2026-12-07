// Electron main process for OI Video Studio.
// Starts the local API server inside this process, then shows the app window.
//   npm start                 -> normal client
//   npm start -- --self-test  -> automated render/API self test, then exit
const { app, BrowserWindow, Menu, dialog, shell, session, nativeTheme } = require('electron');
const fs = require('fs'), os = require('os'), path = require('path');

const ROOT = __dirname;
const SELFTEST = process.argv.includes('--self-test');
const DEVTOOLS = !app.isPackaged || process.argv.includes('--devtools');

app.setName('OIVideoStudio');
if (process.platform === 'win32') app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
if (process.env.OIVS_DISABLE_GPU === '1') app.disableHardwareAcceleration();

// Data must be resolved before require('./server') because lib/pipeline reads OIVS_DATA_DIR at load time.
function resolvePaths() {
  let dataDir;
  if (SELFTEST) dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oivs-selftest-'));
  else if (!app.isPackaged) dataDir = process.env.OIVS_DATA_DIR || path.join(ROOT, 'data');
  else dataDir = process.env.OIVS_DATA_DIR || path.join(app.getPath('appData'), 'OIVideoStudio');   // same folder as v0.2.x
  fs.mkdirSync(dataDir, { recursive: true });
  app.setPath('userData', dataDir);
  app.setPath('sessionData', path.join(dataDir, '.browser'));
  process.env.OIVS_DATA_DIR = dataDir;
  return dataDir;
}

function resolveFfmpeg() {
  if (process.env.OIVS_FFMPEG && fs.existsSync(process.env.OIVS_FFMPEG)) return;
  if (!app.isPackaged) return;                                          // dev: ffmpeg from PATH
  const exe = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const bundled = path.join(process.resourcesPath, 'ffmpeg', exe);
  if (fs.existsSync(bundled)) { process.env.OIVS_FFMPEG = bundled; return; }
  const beside = path.join(path.dirname(process.execPath), exe);        // unpacked layout fallback
  if (fs.existsSync(beside)) process.env.OIVS_FFMPEG = beside;
}

const DATA_DIR = resolvePaths();
resolveFfmpeg();

let mainWin = null, serverPort = 0, serverRef = null;

function isWin11() {
  if (process.platform !== 'win32') return false;
  const parts = os.release().split('.');
  return Number(parts[2] || 0) >= 22000;
}

function overlayColors() {
  const dark = nativeTheme.shouldUseDarkColors;
  return { color: dark ? '#1c1f27' : '#eef2f8', symbolColor: dark ? '#f2f4f8' : '#1b2430', height: 46 };
}

function glassMode() { return process.platform === 'darwin' || isWin11(); }

function createMainWindow() {
  const mac = process.platform === 'darwin', win11 = isWin11();
  const opts = {
    width: 1240, height: 860, minWidth: 980, minHeight: 640,
    show: false, title: '信奥讲解视频工坊',
    webPreferences: {
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      spellcheck: false, devTools: DEVTOOLS,
    },
  };
  if (mac) {
    Object.assign(opts, {
      vibrancy: 'under-window', visualEffectState: 'active', backgroundColor: '#00000000',
      titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 18, y: 22 },
    });
  } else if (win11) {
    Object.assign(opts, {
      backgroundMaterial: 'acrylic', backgroundColor: '#00000000',
      titleBarStyle: 'hidden', titleBarOverlay: overlayColors(),
    });
  } else {
    Object.assign(opts, { backgroundColor: nativeTheme.shouldUseDarkColors ? '#12151b' : '#eef2f8' });
  }

  const win = new BrowserWindow(opts);
  mainWin = win;
  const base = `http://127.0.0.1:${serverPort}`;
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { if (mainWin === win) mainWin = null; });
  win.loadURL(`${base}/?platform=${process.platform}&glass=${glassMode() ? '1' : '0'}`);
  guardNavigation(win, base);
  if (DEVTOOLS && !app.isPackaged) win.webContents.openDevTools({ mode: 'detach' });
  return win;
}

function openExternal(url) {
  if (/^https?:\/\//i.test(url)) shell.openExternal(url).catch(() => {});
}

function guardNavigation(win, base) {
  let origin = '';
  try { origin = new URL(base).origin; } catch (e) { /* ignore */ }
  win.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => {
    try { if (new URL(url).origin !== origin) { e.preventDefault(); openExternal(url); } }
    catch (err) { e.preventDefault(); }
  });
  win.webContents.on('will-attach-webview', e => e.preventDefault());
}

function setupDownloads() {
  session.defaultSession.on('will-download', (event, item) => {
    const name = path.basename(item.getFilename() || 'download');
    const opts = { title: '保存文件', defaultPath: path.join(app.getPath('downloads'), name), nameFieldLabel: '文件名' };
    const file = mainWin ? dialog.showSaveDialogSync(mainWin, opts) : dialog.showSaveDialogSync(opts);
    if (!file) { item.cancel(); return; }
    item.setSavePath(file);
    item.once('done', (_e, state) => {
      if (state === 'completed') shell.showItemInFolder(file);
      else if (state === 'interrupted') dialog.showErrorBox('保存失败', '文件没有保存成功：' + name);
    });
  });
}

function setupMenu() {
  const mac = process.platform === 'darwin';
  const view = [];
  if (DEVTOOLS) view.push({ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' });
  view.push({ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' });
  const template = [
    ...(mac ? [{ role: 'appMenu' }] : []),
    { label: '编辑', submenu: [
      { role: 'undo' }, { role: 'redo' }, { type: 'separator' },
      { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' },
    ] },
    { label: '查看', submenu: view },
    { role: 'windowMenu' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function applyTheme() {
  if (!mainWin) return;
  try { mainWin.setTitleBarOverlay(overlayColors()); } catch (e) { /* not on mac / old win */ }
  if (process.platform !== 'darwin' && !isWin11()) {
    try { mainWin.setBackgroundColor(nativeTheme.shouldUseDarkColors ? '#12151b' : '#eef2f8'); } catch (e) { /* ignore */ }
  }
}

async function boot() {
  console.log('[boot] data dir: ' + DATA_DIR);
  const server = require('./server');
  serverRef = server.server;
  serverPort = await server.start({ port: 0, host: '127.0.0.1' });
  console.log('[boot] server port: ' + serverPort);

  if (SELFTEST) {
    const code = await require('./scripts/electron-selftest').run({ port: serverPort, dataDir: DATA_DIR });
    await new Promise(r => setTimeout(r, 300));
    app.exit(code);
    return;
  }
  setupMenu();
  setupDownloads();
  const themeArg = process.argv.find(a => a.startsWith('--theme='));
  if (themeArg) nativeTheme.themeSource = themeArg.split('=')[1] || 'system';
  createMainWindow();

  // Dev helper: --screenshot=/tmp/ui.png [--theme=dark] captures the window and exits.
  const shotArg = process.argv.find(a => a.startsWith('--screenshot='));
  if (shotArg) {
    const file = shotArg.slice('--screenshot='.length);
    const themeArg = process.argv.find(a => a.startsWith('--theme='));
    setTimeout(async () => {
      try {
        if (!mainWin) return app.quit();
        const img = await mainWin.webContents.capturePage();
        fs.writeFileSync(file, img.toPNG());
        console.log('[screenshot] ' + file);
      } catch (e) { console.error('[screenshot] ' + e.message); }
      app.quit();
    }, 1500);
  }
  nativeTheme.on('updated', applyTheme);
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createMainWindow(); });
}

const gotLock = SELFTEST || app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWin) return;
    if (mainWin.isMinimized()) mainWin.restore();
    mainWin.show();
    mainWin.focus();
  });
  app.on('window-all-closed', () => { if (!SELFTEST) app.quit(); });
  app.on('before-quit', () => {
    try { require('./lib/pipeline').shutdown(); } catch (e) { /* not loaded */ }
    try { if (serverRef) serverRef.close(); } catch (e) { /* ignore */ }
  });
  app.whenReady().then(boot).catch(err => {
    console.error('START_FAILED ' + (err && err.stack || err));
    if (!SELFTEST) dialog.showErrorBox('信奥讲解视频工坊 - 启动失败', String((err && err.message) || err));
    app.exit(1);
  });
}
