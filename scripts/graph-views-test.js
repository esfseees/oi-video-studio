const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const names = ['dfs', 'bfs', 'binaryTree', 'unionFind'];
const graph = { n: 6, edges: [[3,1],[2,1],[4,2],[4,3],[5,2]], start: 1 };
const tree = { view: 'binaryTree', nodes: [8,4,9,null,6] };
const sets = { view: 'unionFind', n: 5, unions: [[1,2],[3,4],[2,4],[1,4]], query: [4,2] };
const library = () => require('../lib/graph-views');
const normalize = raw => library().normalize(raw, (ok, why) => {
  if (!ok) throw new Error(`字段错误：${why}`);
});

test('四个模型示例和四个原始镜头都可以直接校验', () => {
  const { views, prompt, examples } = library();
  assert.deepEqual(views, names);
  const snippets = prompt.match(/\{[^{}]+\}/g).map(JSON.parse);
  for (const collection of [examples, snippets]) {
    assert.deepEqual(collection.map(raw => raw.view), names);
    for (const raw of collection) {
      assert.ok(raw.say?.trim() && raw.say.length <= 42);
      assert.ok(normalize(raw).trace.length > 1);
    }
  }
});

test('DFS 在环上只入栈一次，按邻点升序访问并逐层回溯', () => {
  const { trace } = normalize({ view: 'dfs', ...graph });
  assert.deepEqual(trace.map(event => [event.action, event.node, event.stack]), [
    ['visit',1,[1]], ['visit',2,[1,2]], ['visit',4,[1,2,4]], ['visit',3,[1,2,4,3]],
    ['back',3,[1,2,4]], ['back',4,[1,2]], ['visit',5,[1,2,5]], ['back',5,[1,2]],
    ['back',2,[1]], ['back',1,[]],
  ]);
  assert.deepEqual(trace.at(-1).visited, [1,2,4,3,5]);
});

test('BFS 在入队时标记，交叉边不重复入队，层次取最短距离', () => {
  const { trace } = normalize({ view: 'bfs', ...graph });
  assert.deepEqual(trace.map(event => [event.action, event.node, event.queue]), [
    ['enqueue',1,[1]], ['dequeue',1,[]], ['enqueue',2,[2]], ['enqueue',3,[2,3]],
    ['dequeue',2,[3]], ['enqueue',4,[3,4]], ['enqueue',5,[3,4,5]],
    ['dequeue',3,[4,5]], ['dequeue',4,[5]], ['dequeue',5,[]],
  ]);
  assert.deepEqual(trace[3].levels, [0,1,1,null,null,null]);
  assert.deepEqual(trace.at(-1).levels, [0,1,1,2,2,null]);
  assert.deepEqual(trace.at(-1).visited, [1,2,3,4,5]);
});

test('搜索从指定点出发，不跨越不连通的分量', () => {
  for (const view of ['dfs','bfs']) {
    assert.deepEqual(normalize({ view, ...graph, start: 6 }).trace.at(-1).visited, [6]);
    assert.deepEqual(normalize({ view, n: 3, edges: [[2,3]], start: 3 }).trace.at(-1).visited, [3,2]);
    assert.equal(normalize({ view, n: 1, edges: [] }).start, 1);
  }
});

test('三种遍历都保留缺失的左孩子，路径从根到当前节点', () => {
  for (const [order, expected] of [['pre',[8,4,6,9]], ['in',[4,6,8,9]], ['post',[6,4,9,8]]]) {
    const { trace } = normalize({ ...tree, order });
    assert.deepEqual(trace.map(event => event.node), expected);
    assert.deepEqual(trace.find(event => event.node === 6).stack, [8,4,6]);
    assert.deepEqual(trace.at(-1).visited, expected);
  }
  assert.equal(normalize(tree).order, 'pre');
});

test('合并代表元而非端点，重复连通时不改父指针，查询可真可假', () => {
  const { trace, connected } = normalize(sets);
  assert.deepEqual(trace.map(event => event.parent), [
    [1,2,3,4,5], [1,1,3,4,5], [1,1,3,3,5], [1,1,1,3,5], [1,1,1,3,5], [1,1,1,3,5],
  ]);
  assert.deepEqual(trace.at(-1).roots, [1,1,1,1,5]);
  assert.equal(trace.at(-2).action, 'skip');
  assert.equal(trace.at(-1).action, 'query');
  assert.equal(connected, true);
  assert.equal(normalize({ ...sets, query: [4,5] }).connected, false);
  assert.equal(normalize({ ...sets, query: [5,5] }).connected, true);
  assert.deepEqual(normalize({ ...sets, unions: [[2,3],[1,3]] }).trace.at(-1).parent, [2,2,2,4,5]);
});

test('JSON 重载只取本镜头白名单，丢弃外部字段并重算被篡改的轨迹和结论', () => {
  for (const raw of [{ view: 'dfs', ...graph }, { view: 'bfs', ...graph }, tree, sets]) {
    const step = normalize(raw);
    const inputs = raw.view === 'binaryTree' ? ['nodes','order'] :
      raw.view === 'unionFind' ? ['n','unions','query','connected'] : ['n','edges','start'];
    assert.deepEqual(Object.keys(step).sort(), [...inputs,'trace'].sort());
    const loaded = JSON.parse(JSON.stringify({ ...sets, ...tree, ...graph, ...raw, ...step,
      say: '旁白', label: '板书', tts: '读法', extra: true, trace: [{}], connected: false }));
    assert.deepEqual(normalize(loaded), step);
  }
});

test('拒绝畸形、自环、重边、越界和过多输入，错误由调用方抛出', () => {
  const reject = (raw, field) => assert.throws(() => normalize(raw), new RegExp(`^Error: 字段错误：.*${field}`));
  reject({ view: 'other' }, 'view');
  for (const view of ['dfs','bfs']) {
    for (const n of [0,8,2.5,'3']) reject({ view, ...graph, n }, 'n');
    for (const start of [0,7,null,1.5]) reject({ view, ...graph, start }, 'start');
    for (const edges of [null, [null], [[1]], [[1,2,3]], [[1,1]], [[1,2],[2,1]], [[0,2]],
      [[1,7]], [['1',2]], [[1,2.1]], Array(2), [...graph.edges,[1,4],[1,5],[1,6],[2,3]]]) {
      reject({ view, ...graph, edges }, 'edges');
    }
  }
  for (const nodes of [[], [null], [2,2], [1,null,2,3], [1,'2'], [100], [0], [1,2,3,4,5,6,7,8]]) {
    reject({ ...tree, nodes }, 'nodes');
  }
  reject({ ...tree, order: 'level' }, 'order');
  for (const unions of [[], [[1,1]], [[1,6]], [[1]], [null], Array(7).fill([1,2])]) {
    reject({ ...sets, unions }, 'unions');
  }
  for (const query of [[0,3], [1,6], [1], ['1',2], null]) reject({ ...sets, query }, 'query');
  reject({ ...sets, n: 8 }, 'n');
});

function loadPlayer() {
  const calls = [];
  function bounds(left, top, halfWidth = 0, halfHeight = 0) {
    assert.ok(left-halfWidth >= 108 && left+halfWidth <= 1812 &&
      top-halfHeight >= 270 && top+halfHeight <= 830, `超出画区：${left},${top} ± ${halfWidth},${halfHeight}`);
  }
  const kit = {};
  for (const color of ['ink','cream','mint','green','red','peach','pink','sun','blue','slate']) kit[color] = color;
  for (const type of ['chip','card','words','dot']) {
    kit[type] = (...args) => {
      calls.push([type,...args]);
      const [value,left,top,width,height] = args;
      if (type === 'dot') return bounds(value,left,top+3,top+3);
      assert.ok(value != null);
      if (type === 'card') return bounds(left+2,top+4,width/2+5,width/2+7);
      if (type === 'chip') return bounds(left,top,width/2+3,height/2+3);
      bounds(left,top,width/2,(height || 46)*.6);
    };
  }
  const ctx = { beginPath() {}, stroke() {}, save() {}, restore() {},
    moveTo(left,top) { bounds(left,top); calls.push(['move',left,top]); },
    lineTo(left,top) { bounds(left,top); calls.push(['line',left,top,this.strokeStyle]); } };
  function arrow(left,top,endLeft,endTop,color) {
    bounds(left,top); bounds(endLeft,endTop);
    calls.push(['arrow',left,top,endLeft,endTop,color]);
  }
  const source = fs.readFileSync(path.join(__dirname,'../player/graph-views.js'),'utf8');
  const painters = vm.runInNewContext(`${source}\nGraphViews`, { ctx, arrow });
  assert.deepEqual(Object.keys(painters).sort(), [...names].sort());
  return (step, phase) => {
    calls.length = 0;
    painters[step.view](step,phase,kit);
    return calls.slice();
  };
}

test('经典脚本按语音进度可逆绘制，大图和单点均不越界，最后 15% 完全静止', () => {
  const draw = loadPlayer();
  const chain = [[1,2],[2,3],[3,4],[4,5],[5,6],[6,7]];
  const star = [[1,2],[1,3],[1,4],[1,5],[1,6],[1,7],[2,3],[3,4]];
  for (const raw of [...library().examples, { view: 'dfs', n: 7, edges: chain },
    { view: 'bfs', n: 7, edges: star }, { ...tree, nodes: [11,22,33,44,55,66,99], order: 'post' },
    { ...sets, n: 7, unions: chain }, { ...sets, query: [4,5] }, { ...tree, nodes: [7] },
    { view: 'dfs', n: 1, edges: [] }, { view: 'bfs', n: 1, edges: [] }]) {
    const step = { view: raw.view, ...normalize(raw) };
    const before = JSON.stringify(step);
    const frames = Array.from({ length: 101 }, (_, index) => draw(step,index/100));
    assert.ok(frames[0].length > 0);
    assert.notDeepEqual(frames[0], frames[50]);
    assert.deepEqual(draw(step,.37), frames[37]);
    for (const frame of frames.slice(85)) assert.deepEqual(frame, frames[100]);
    assert.equal(JSON.stringify(step), before);
  }
});

test('中间帧展示回溯、出入队和层数、遍历、合并，查询显示真实结论', () => {
  const draw = loadPlayer();
  function captions(raw) {
    const step = { view: raw.view, ...normalize(raw) };
    return Array.from({ length: 51 }, (_, index) => draw(step,index/50)
      .filter(([type]) => ['words','chip'].includes(type)).map(call => call[1]).join(' '));
  }
  assert.ok(captions({ view: 'dfs', ...graph }).some(text => /回溯/.test(text)));
  const breadth = captions({ view: 'bfs', ...graph });
  assert.ok(breadth.some(text => /入队/.test(text) && /层/.test(text)));
  assert.ok(breadth.some(text => /出队/.test(text)));
  assert.match(captions({ ...tree, order: 'in' }).at(-1), /中序/);
  assert.ok(captions(sets).some(text => /合并/.test(text)));
  assert.match(captions(sets).at(-1), /连通/);
  assert.match(captions({ ...sets, query: [4,5] }).at(-1), /不连通/);
});
