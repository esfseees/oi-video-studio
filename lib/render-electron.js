// Frame renderer built on Electron's own Chromium (replaces the Playwright worker).
// Creates hidden 1920x1080 windows, drives player.html frame by frame and saves JPEGs.
const path = require('path'), fs = require('fs'), fsp = fs.promises;
const { pathToFileURL } = require('url');
const { BrowserWindow, nativeImage } = require('electron');

const W = 1920, H = 1080, QUALITY = 93;
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml' };

function loadData(jobDir) {
  const rd = f => fs.readFileSync(path.join(jobDir, f), 'utf8');
  const character = JSON.parse(rd('character.json'));
  if (character.file && fs.existsSync(character.file)) {
    const ext = path.extname(character.file).toLowerCase();
    character.src = `data:${MIME[ext] || 'image/png'};base64,` + fs.readFileSync(character.file).toString('base64');
  }
  return {
    storyboard: JSON.parse(rd('storyboard.json')),
    timeline: JSON.parse(rd('timeline.json')),
    code: rd('code.txt'),
    character,
  };
}

function createRenderWindow(visible) {
  const opts = {
    width: W, height: H, useContentSize: true,
    show: !!visible, frame: false, backgroundColor: '#0B1640', enableLargerThanScreen: true,
    webPreferences: {
      backgroundThrottling: false, paintWhenInitiallyHidden: true,
      nodeIntegration: false, contextIsolation: true, sandbox: true,
      spellcheck: false, devTools: false,
    },
  };
  if (visible) { opts.x = -20000; opts.y = 0; opts.skipTaskbar = true; }
  const win = new BrowserWindow(opts);
  win.webContents.setAudioMuted(true);
  const errors = [];
  win.webContents.on('console-message', event => {
    const lv = event && event.level, msg = String((event && event.message) || '');
    if (msg.includes('Electron Security Warning')) return;   // dev-only Chromium hint
    if (lv === 'error' || lv === 'warning') errors.push(msg.slice(0, 300));
  });
  win.webContents.on('render-process-gone', (_e, details) => {
    errors.push('渲染进程退出：' + ((details && details.reason) || 'unknown'));
  });
  return { win, errors };
}

async function waitPaint(wc) {
  await wc.executeJavaScript('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))', true);
}

async function shot(ctx, t, file) {
  const wc = ctx.win.webContents;
  await wc.executeJavaScript(
    `(() => { window.renderAt(${Number(t)}); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); })()`,
    true
  );
  const img = await wc.capturePage();
  const size = img.getSize();
  const scales = typeof img.getScaleFactors === 'function' ? img.getScaleFactors() : [1];
  const out = (size.width === W && size.height === H && scales.every(s => s === 1))
    ? img
    : img.resize({ width: W, height: H, quality: 'best' });
  const jpeg = out.toJPEG(QUALITY);
  await fsp.writeFile(file, jpeg);
  return jpeg.length;
}

// Render frames [from, to) into <jobDir>/frames/%05d.jpg.
async function renderFrames({ jobDir, from = 0, to, workers = 4, signal, onProgress, visible = process.env.OIVS_RENDER_VISIBLE === '1' }) {
  if (!process.versions.electron || !BrowserWindow) throw new Error('逐帧渲染只能在客户端中运行');
  const data = loadData(jobDir);
  const frames = to == null ? data.timeline.frames : to;
  const count = Math.max(0, frames - from);
  if (!count) return { warnings: [] };

  const dir = path.join(jobDir, 'frames');
  fs.mkdirSync(dir, { recursive: true });
  const LS = String.fromCharCode(0x2028), PS = String.fromCharCode(0x2029), BS = String.fromCharCode(92);
  const dataJson = JSON.stringify(data).split(LS).join(BS + 'u2028').split(PS).join(BS + 'u2029');
  const url = pathToFileURL(path.join(__dirname, '..', 'player', 'player.html')).href;
  const n = Math.max(1, Math.min(workers || 4, count));
  const ctxs = [];
  const warnings = new Set();

  try {
    for (let i = 0; i < n; i++) {
      const ctx = createRenderWindow(visible);
      ctxs.push(ctx);
      await ctx.win.loadURL(url);
      await waitPaint(ctx.win.webContents);
      const info = await ctx.win.webContents.executeJavaScript(`window.init(${dataJson})`, true);
      ((info && info.errors) || []).forEach(x => warnings.add(String(x)));
    }

    let next = from, done = 0, lastTick = 0;
    await Promise.all(ctxs.map(async ctx => {
      for (;;) {
        if (signal && signal.aborted) throw new Error('已取消');
        const f = next++;
        if (f >= frames) return;
        try {
          await shot(ctx, f / data.timeline.fps, path.join(dir, String(f).padStart(5, '0') + '.jpg'));
        } catch (e) {
          throw new Error(`第 ${f} 帧渲染失败：${e.message || e}`);
        }
        done++;
        const now = Date.now();
        if (onProgress && now - lastTick > 800) { lastTick = now; onProgress(done, count); }
      }
    }));
    if (onProgress) onProgress(done, count);

    for (const ctx of ctxs) {
      try {
        const perr = await ctx.win.webContents.executeJavaScript('window.playerErrors()');
        (perr || []).forEach(x => warnings.add(String(x)));
      } catch (e) { /* window already gone */ }
      ctx.errors.forEach(x => warnings.add(x));
    }
  } finally {
    for (const ctx of ctxs) { try { ctx.win.destroy(); } catch (e) { /* ignore */ } }
  }

  const list = [...warnings].map(String).filter(Boolean).slice(0, 12);
  return { warnings: list };
}

// Read the pixel size of a JPEG (used by self-test to catch Retina 2x captures).
function jpegSize(buf) {
  if (buf[0] !== 0xFF || buf[1] !== 0xD8) throw new Error('not a JPEG');
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xFF) { i++; continue; }
    const marker = buf[i + 1];
    if (marker >= 0xC0 && marker <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(marker)) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    const len = buf.readUInt16BE(i + 2);
    i += 2 + len;
  }
  throw new Error('no JPEG SOF marker');
}

module.exports = { renderFrames, loadData, jpegSize, W, H };
