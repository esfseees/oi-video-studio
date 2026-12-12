const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

const sequence = () => require('../lib/sequence-views');
const normalize = raw => sequence().normalize(raw, (ok, why) => {
  if (!ok) throw new Error(`镜头：${why}`);
});
const pointers = { view: 'twoPointers', values: [1, 3, 5, 9], target: 8 };
const prefix = { view: 'prefix', values: [5, -3, 2, 7], left: 2, right: 3 };
const recursion = { view: 'recursion', n: 3 };
const stairs = { view: 'dp', n: 5 };

test('模型示例可解析，每类恰好一个；JSON 重载丢弃外部字段并重算所有派生值', () => {
  const { views, examples, prompt } = sequence();
  assert.deepEqual(views, ['twoPointers', 'prefix', 'recursion', 'dp']);
  assert.deepEqual(examples.map(raw => raw.view), views);
  const snippets = prompt.match(/\{[^{}]*\}/g).map(text => JSON.parse(text));
  assert.deepEqual(snippets.map(raw => raw.view), views);
  for (const raw of [...examples, ...snippets]) {
    assert.ok(raw.say.trim() && Array.from(raw.say).length <= 42);
    const clean = normalize(raw);
    const saved = JSON.parse(JSON.stringify({ ...raw, ...clean, label: '板书', tts: '读法', extra: 7 }));
    for (const key of Object.keys(clean)) {
      assert.ok(!['say', 'view', 'label', 'tts', 'extra'].includes(key));
      if (!Object.hasOwn(raw, key)) saved[key] = '伪造';
    }
    assert.deepEqual(normalize(saved), clean);
  }
});

test('双指针只移动可排除的一端，允许相等元素，不重复用同一位置', () => {
  const result = normalize(pointers);
  assert.deepEqual(result.trace, [
    { left: 1, right: 4, sum: 10 },
    { left: 1, right: 3, sum: 6 },
    { left: 2, right: 3, sum: 8 },
  ]);
  assert.deepEqual(result.answer, [2, 3]);
  assert.deepEqual(normalize({ ...pointers, values: [4, 4] }).answer, [1, 2]);
  assert.equal(normalize({ ...pointers, values: [1, 4, 9] }).answer, null);
});

test('闭区间前缀和包含零号哨兵，覆盖负数、首项和单点', () => {
  assert.deepEqual(normalize(prefix).sums, [0, 5, 2, 4, 11]);
  assert.equal(normalize(prefix).answer, -1);
  assert.equal(normalize({ ...prefix, left: 1, right: 4 }).answer, 11);
  assert.equal(normalize({ ...prefix, right: 2 }).answer, -3);
});

test('求和先调用到 1，再把中间值逐层返回', () => {
  assert.deepEqual(normalize(recursion).trace, [
    { level: 3 }, { level: 2 }, { level: 1 },
    { level: 1, value: 1 }, { level: 2, value: 3 }, { level: 3, value: 6 },
  ]);
  assert.equal(normalize({ ...recursion, n: 1 }).answer, 1);
  assert.equal(normalize({ ...recursion, n: 8 }).answer, 36);
});

test('爬楼梯从原地的一种走法开始，逐阶合并两种来源', () => {
  assert.deepEqual(normalize({ ...stairs, n: 1 }).ways, [1, 1]);
  assert.deepEqual(normalize(stairs).ways, [1, 1, 2, 3, 5, 8]);
  assert.equal(normalize({ ...stairs, n: 8 }).answer, 34);
});

test('错误经 requireField 报出：未知镜头、越界、非整数、无序、过长或稀疏数组', () => {
  const invalid = [null, { view: 'other' }, { ...pointers, values: [3, 2] },
    { ...pointers, values: [4] }, { ...prefix, values: [] },
    { ...prefix, left: 0 }, { ...prefix, right: 5 }, { ...prefix, right: 1 },
    { ...prefix, left: 1.5 }, { ...prefix, right: '3' }];
  for (const values of [null, [1, , 2], [1, 2.5], [1, '2'], [-100, 2], [1, 100], Array(9).fill(1)]) {
    invalid.push({ ...prefix, values }, { ...pointers, values });
  }
  for (const target of [undefined, -199, 199, 2.5, '8']) invalid.push({ ...pointers, target });
  for (const n of [undefined, 0, -1, 9, 2.5, '3', Infinity]) invalid.push({ ...recursion, n }, { ...stairs, n });
  for (const raw of invalid) assert.throws(() => normalize(raw), /^Error: 镜头：.+/);
});

function loadPainters() {
  const source = readFileSync(require.resolve('../player/sequence-views.js'), 'utf8');
  return vm.runInNewContext(`${source}\nSequenceViews`);
}

function draw(painter, step, phase) {
  const commands = [];
  const bounds = [];
  const kit = {};
  for (const color of ['ink', 'cream', 'mint', 'green', 'red', 'peach', 'pink', 'sun', 'blue', 'slate']) kit[color] = color;
  for (const method of ['words', 'chip', 'card', 'underline']) {
    kit[method] = (text, left, top, width, height, ...style) => {
      const card = method === 'card';
      const halfHeight = card ? width / 2 : (height ?? 46) / 2;
      const pad = card ? 10 : 3;
      assert.ok(width > 0 && left - width / 2 - pad >= 108 && left + width / 2 + pad <= 1812);
      assert.ok(halfHeight > 0 && top - halfHeight - pad >= 270 && top + halfHeight + pad <= 830);
      assert.doesNotMatch(String(text), /undefined|NaN|Infinity/);
      const box = { text, left: left-width/2, right: left+width/2, top: top-halfHeight, bottom: top+halfHeight };
      const overlap = bounds.find(other => box.left < other.right && box.right > other.left &&
        box.top < other.bottom && box.bottom > other.top);
      assert.ok(!overlap, `${step.view} @ ${phase}: ${text} 与 ${overlap?.text} 重叠`);
      bounds.push(box);
      commands.push([method, text, left, top, width, height, ...style]);
    };
  }
  painter(step, phase, kit);
  return commands;
}

test('经典脚本逐帧可重放，极值不越界，最后 15% 绘制完全相同', () => {
  const painters = loadPainters();
  assert.deepEqual(Object.keys(painters).sort(), [...sequence().views].sort());
  const values = Array(8).fill(-99);
  for (const raw of [pointers, prefix, recursion, stairs, { ...pointers, values, target: -198 },
    { ...pointers, values, target: 198 }, { ...prefix, values, left: 1, right: 8 },
    { ...prefix, values: [99], left: 1, right: 1 }, { ...recursion, n: 1 }, { ...stairs, n: 1 },
    { ...recursion, n: 8 }, { ...stairs, n: 8 }]) {
    const step = { ...raw, ...normalize(raw) };
    const before = JSON.stringify(step);
    const frame = phase => draw(painters[raw.view], step, phase);
    const final = frame(1);
    const middle = frame(.42);
    assert.notDeepEqual(frame(0), final);
    for (let tick = 0; tick <= 100; tick++) {
      const commands = frame(tick / 100);
      if (tick >= 85) assert.deepEqual(commands, final);
    }
    assert.deepEqual(frame(.42), middle);
    assert.equal(JSON.stringify(step), before);
  }
});

test('画面包含比较方向、无解、前缀相减、递归返回及 DP 合并算式', () => {
  const painters = loadPainters();
  function captions(raw, phase = 1) {
    return draw(painters[raw.view], normalize(raw), phase).map(command => command[1]).join(' ');
  }
  assert.match(captions(pointers, 0), /10 > 8/);
  assert.match(captions(pointers, .35), /6 < 8/);
  assert.match(captions(pointers), /3 \+ 5 = 8/);
  assert.match(captions({ ...pointers, target: 20 }), /无解/);
  assert.match(captions(prefix), /4 − 5 = -1/);
  assert.match(captions(recursion), /3 \+ 3 = 6/);
  assert.match(captions(stairs), /5 \+ 3 = 8/);
});
