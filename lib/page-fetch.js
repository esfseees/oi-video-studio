// Read the text of a problem page with Electron's Chromium (replaces Playwright).
const { BrowserWindow, session } = require('electron');

const BLOCKED_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '0.0.0.0']);

function isLoopback(url) {
  try { return BLOCKED_HOSTS.has(new URL(url).hostname); } catch (e) { return false; }
}

async function fetchPageText(url, opts = {}) {
  const { timeoutMs = 30000, settleMs = 8000, minChars = 120, maxChars = 12000, allowLoopback = false } = opts;
  if (!/^https?:\/\//i.test(String(url || ''))) throw new Error('题目链接必须以 http:// 或 https:// 开头');
  if (!allowLoopback && isLoopback(url)) throw new Error('题目链接不能指向本机地址');

  const part = 'oivs-fetch-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  const ses = session.fromPartition(part, { cache: false });
  ses.setPermissionRequestHandler((_wc, _permission, cb) => cb(false));

  const win = new BrowserWindow({
    show: false, width: 1280, height: 900, skipTaskbar: true,
    webPreferences: {
      session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false,
      backgroundThrottling: false, images: true, javascript: true, spellcheck: false,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, next) => {
    if (!allowLoopback && isLoopback(next)) e.preventDefault();
  });

  let timer = null;
  try {
    await Promise.race([
      win.loadURL(url),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          try { win.webContents.stop(); } catch (e) { /* ignore */ }
          reject(Object.assign(new Error('TIMEOUT'), { code: 'TIMEOUT' }));
        }, timeoutMs);
      }),
    ]);
    clearTimeout(timer);
    timer = null;

    const deadline = Date.now() + settleMs;
    let text = '';
    while (Date.now() < deadline) {
      try {
        text = await win.webContents.executeJavaScript(
          '(document.title || "") + "\\n" + (document.body ? document.body.innerText : "")'
        );
      } catch (e) { /* page still navigating */ }
      text = String(text || '').replace(/\n{3,}/g, '\n\n').trim();
      if (text.length >= minChars) break;
      await new Promise(r => setTimeout(r, 500));
    }
    if (text.length < minChars) throw Object.assign(new Error('EMPTY'), { code: 'EMPTY' });
    return text.slice(0, maxChars);
  } catch (e) {
    if (e.code === 'TIMEOUT') throw new Error('打开题目链接超时，请检查网络后重试，或改用粘贴文字 / 上传截图。');
    if (e.code === 'EMPTY') throw new Error('这个链接没有读到题目内容（可能需要登录）。请改用粘贴文字或上传截图。');
    throw new Error('打开题目链接失败：' + String((e && e.message) || e).split('\n')[0]);
  } finally {
    if (timer) clearTimeout(timer);
    try { win.destroy(); } catch (e) { /* ignore */ }
    try { await ses.clearStorageData(); } catch (e) { /* ignore */ }
  }
}

module.exports = { fetchPageText };
