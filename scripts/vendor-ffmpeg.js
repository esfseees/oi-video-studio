// Copy the platform ffmpeg binaries into vendor/ffmpeg/ before packaging.
//   OIVS_FFMPEG_MAC=... OIVS_FFMPEG_WIN=... npm run vendor
const fs = require('fs'), path = require('path');
const { execSync } = require('child_process');

const root = path.join(__dirname, '..');
const macDir = path.join(root, 'vendor', 'ffmpeg', 'mac');
const winDir = path.join(root, 'vendor', 'ffmpeg', 'win');
fs.mkdirSync(macDir, { recursive: true });
fs.mkdirSync(winDir, { recursive: true });

function which(cmd) {
  try { return execSync(`command -v ${cmd}`, { encoding: 'utf8' }).trim(); } catch (e) { return ''; }
}
const macSrc = process.env.OIVS_FFMPEG_MAC || which('ffmpeg');
const winSrc = process.env.OIVS_FFMPEG_WIN || '/Users/tt/Documents/Codex/2026-11-15/ba/work/win_deps/ffmpeg.exe';

if (!macSrc || !fs.existsSync(macSrc)) throw new Error('找不到 macOS ffmpeg，请设置 OIVS_FFMPEG_MAC');
if (!winSrc || !fs.existsSync(winSrc)) throw new Error('找不到 Windows ffmpeg.exe，请设置 OIVS_FFMPEG_WIN');

const macOut = path.join(macDir, 'ffmpeg'), winOut = path.join(winDir, 'ffmpeg.exe');
fs.copyFileSync(macSrc, macOut);
fs.copyFileSync(winSrc, winOut);
fs.chmodSync(macOut, 0o755);
console.log(`mac ffmpeg: ${macSrc} -> ${macOut} (${(fs.statSync(macOut).size / 1048576).toFixed(1)} MB)`);
console.log(`win ffmpeg: ${winSrc} -> ${winOut} (${(fs.statSync(winOut).size / 1048576).toFixed(1)} MB)`);
