// Automated self test for the Electron client: ffmpeg, API, frame rendering, page fetching.
// Run with: npm run selftest:app   (electron . --self-test)
const fs = require('fs'), path = require('path'), http = require('http');
const { spawnSync } = require('child_process');
const SBD = require('../lib/storyboard');
const { renderFrames, jpegSize } = require('../lib/render-electron');

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', d => { body += d; });
      res.on('end', () => { try { resolve(JSON.parse(body)); } catch (e) { reject(new Error('bad JSON from ' + url)); } });
    }).on('error', reject);
  });
}

function serveOnce(text) {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><title>自检题目</title><body><h1>自检题目</h1><p>' + text + '</p></body>');
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

async function run({ port, dataDir }) {
  const out = { ok: false, platform: process.platform, arch: process.arch, electron: process.versions.electron, checks: {} };
  try {
    console.log('[selftest] checking ffmpeg, api, render, fetch');
    const ff = process.env.OIVS_FFMPEG || 'ffmpeg';
    const v = spawnSync(ff, ['-version'], { encoding: 'utf8' });
    if (v.status !== 0) throw new Error('ffmpeg 不可用：' + String(v.stderr || v.error || '').slice(0, 200));
    out.checks.ffmpeg = String(v.stdout || '').split('\n')[0];

    console.log('[selftest] ffmpeg ok');
    const state = await httpGetJson(`http://127.0.0.1:${port}/api/state`);
    if (!Array.isArray(state.voices) || !state.voices.length || !Array.isArray(state.characters)) throw new Error('/api/state 内容异常');
    out.checks.api = { voices: state.voices.length, characters: state.characters.length };

    // Build a deterministic job from the built-in demo storyboard.
    const root = path.join(__dirname, '..');
    const jobDir = path.join(dataDir, 'selftest-job');
    fs.mkdirSync(jobDir, { recursive: true });
    const raw = JSON.parse(fs.readFileSync(path.join(root, 'builtin', 'demo_storyboard.json'), 'utf8'));
    const code = fs.readFileSync(path.join(root, 'builtin', 'demo_code.cpp'), 'utf8');
    const nz = SBD.normalize(raw, { lang: 'cpp', codeLines: code.replace(/\s+$/, '').split('\n').length });
    const steps = [];
    nz.sb.scenes.forEach((sc, si) => (sc.steps || []).forEach(st => steps.push({ text: st.say, scene: si })));
    const fps = 25, frames = steps.length * fps;
    const timeline = {
      fps, frames,
      steps: steps.map((st, k) => ({ s: k, e: k + 0.9, n: k + 1, text: st.text, scene: st.scene })),
      mouth: new Array(frames).fill(0),
    };
    fs.writeFileSync(path.join(jobDir, 'storyboard.json'), JSON.stringify(nz.sb));
    fs.writeFileSync(path.join(jobDir, 'timeline.json'), JSON.stringify(timeline));
    fs.writeFileSync(path.join(jobDir, 'code.txt'), code);
    const ch = state.characters[0];
    const charFile = path.join(root, 'builtin', 'xiaotuling.png');
    fs.writeFileSync(path.join(jobDir, 'character.json'), JSON.stringify({ name: ch.name, file: charFile, mouth: { x: 204.5, y: 177.5, r: 10.5, bg: 'rgb(2,125,255)', color: '#C4F8FF' } }));

    console.log('[selftest] api ok, job steps=' + steps.length);
    const limit = Math.min(10, frames);
    const t0 = Date.now();
    const res = await renderFrames({ jobDir, from: 0, to: limit, workers: 2 });
    console.log('[selftest] render done');
    const files = fs.readdirSync(path.join(jobDir, 'frames')).sort();
    if (files.length !== limit) throw new Error(`只渲染出 ${files.length}/${limit} 帧`);
    const first = fs.readFileSync(path.join(jobDir, 'frames', files[0]));
    if (first.length < 3000) throw new Error('渲染出的帧异常小：' + first.length + ' 字节');
    const size = jpegSize(first);
    if (size.width !== 1920 || size.height !== 1080) throw new Error(`帧尺寸是 ${size.width}x${size.height}，应为 1920x1080`);
    out.checks.render = { frames: files.length, size: size.width + 'x' + size.height, ms: Date.now() - t0, warnings: res.warnings };

    const lesson = structuredClone(require('../builtin/classroom_storyboard.json'));
    const examples = [...require('../lib/sequence-views').examples, ...require('../lib/graph-views').examples];
    lesson.scenes.splice(-1,0,{ title: '算法镜头', steps: examples });
    const source = fs.readFileSync(path.join(root, 'builtin', 'classroom_code.cpp'), 'utf8');
    const { sb } = SBD.normalize(lesson, { lang: 'cpp', codeLines: source.trimEnd().split('\n').length });
    const shots = sb.scenes.flatMap((scene, index) => scene.steps.map(step => ({ text: step.say, scene: index })));
    const times = shots.map((shot, index) => ({ ...shot, s: index, e: index + .95, n: index + 1 }));
    fs.writeFileSync(path.join(jobDir, 'storyboard.json'), JSON.stringify(sb));
    fs.writeFileSync(path.join(jobDir, 'code.txt'), source);
    fs.writeFileSync(path.join(jobDir, 'character.json'), JSON.stringify({ id:'auto', name:sb.hero.name }));
    const count = shots.length*3;
    fs.writeFileSync(path.join(jobDir, 'timeline.json'), JSON.stringify({ steps: times, frames: count, fps: 3, mouth: Array.from({length:count}, (_, index) => index%2) }));
    const cartoon = await renderFrames({ jobDir, workers: 2 });
    if (cartoon.warnings.length) throw new Error(cartoon.warnings.join('；'));
    const final = fs.readFileSync(path.join(jobDir, 'frames', String(count-1).padStart(5, '0') + '.jpg'));
    if (jpegSize(final).width !== 1920 || final.equals(first)) throw new Error('卡通课堂绘制异常');
    out.checks.classroom = { shots: shots.length, frames:count, algorithms:examples.length, actor:sb.hero.role, warnings: cartoon.warnings };

    // Page fetching against a local page.
    const web = await serveOnce('这是一段用于自检的题目文字。'.repeat(20));
    try {
      const text = await require('../lib/page-fetch').fetchPageText(`http://127.0.0.1:${web.port}/`, { allowLoopback: true, settleMs: 3000 });
      if (!text.includes('自检题目') || text.length < 120) throw new Error('抓取到的网页文字不完整');
      out.checks.fetch = { chars: text.length };
    } finally { web.srv.close(); }

    fs.rmSync(jobDir, { recursive: true, force: true });
    out.ok = true;
    console.log('SELFTEST_OK ' + JSON.stringify(out));
    await new Promise(r => setTimeout(r, 200));
    return 0;
  } catch (e) {
    out.error = String((e && e.stack) || e);
    console.error('SELFTEST_FAILED ' + JSON.stringify(out));
    return 1;
  }
}

module.exports = { run };
