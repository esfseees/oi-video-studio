const assert = require('node:assert/strict');
const storyboard = require('../lib/storyboard');
const oldDemo = require('../builtin/demo_storyboard.json');
const settings = { lang: 'cpp', codeLines: 24 };
const normalize = scenes => storyboard.normalize({ title: '试讲', theme: 'classroom', scenes }, settings);
const scene = (view, fields = {}, speech = '看一看，为什么这样分？') => ({
  title: '动手试一试', steps: [{ say: speech, view, ...fields }],
});
const exercise = (...stages) => normalize([
  scene('ask', { label: '怎样分？' }), ...stages, scene('recap', { points: ['解决问题', '检查答案'] }),
]);
const result = exercise(scene('group', { values: [16, 24], unit: 4 }), scene('pairs', { number: 36 }),
  scene('range', { values: [1, 2, 4, 8], low: 5, high: 7 }));
assert.equal(result.sb.theme, 'classroom');
assert.equal(result.sentences, 5);
assert.deepEqual(result.sb.scenes[1].steps[0].groups, [[4, 0], [6, 0]]);
assert.deepEqual(result.sb.scenes[2].steps[0].pairs, [[1, 36], [2, 18], [3, 12], [4, 9], [6, 6]]);
assert.equal(result.sb.scenes[3].steps[0].answer, -1);
assert.deepEqual(storyboard.normalize(result.sb, settings).sb, result.sb);
const table = [1, 2, 4, 8];
for (const [low, high, index, answer] of [[2, 6, 3, 4], [3, 10, 4, 8], [5, 7, 3, -1], [4, 4, 3, 4], [0, 0, 0, -1]]) {
  const step = exercise(scene('range', { values: table, low, high, answer: 777 })).sb.scenes[1].steps[0];
  assert.equal(step.after, index);
  assert.equal(step.answer, answer);
}
assert.deepEqual(exercise(scene('sort', { values: [3, 1, 1, 2] })).sb.scenes[1].steps[0].order, [1, 2, 3, 0]);
assert.deepEqual(exercise(scene('group', { values: [7, 2], unit: 3 })).sb.scenes[1].steps[0].groups, [[2, 1], [0, 2]]);
assert.equal(exercise(scene('code', { lines: [4, 5] }), scene('cards', { values: [1, 3] })).sb.scenes[1].steps[0].lines[1], 5);
assert.deepEqual(exercise(scene('grid', { rows: ['.#','..'], path: [[1,1],[2,1],[2,2]] })).sb.scenes[1].steps[0].path, [[1,1],[2,1],[2,2]]);
assert.throws(() => exercise(scene('grid', { rows: ['.#','..'], path: [[1,2]] })), /path/);
assert.throws(() => exercise(scene('grid', { rows: ['.#.'], path: [[1,1],[1,3]] })), /path/);
assert.throws(() => exercise(scene('grid', { rows: ['..','..'], path: [[1,1],[2,2]] })), /path/);
assert.throws(() => exercise(scene('code', { lines: [0, 3] })), /行/);
assert.throws(() => exercise(scene('group', { values: [4], unit: 0 })), /unit/);
assert.throws(() => exercise(scene('range', { values: [3, 1], low: 1, high: 2 })), /升序/);
assert.throws(() => exercise(scene('range', { values: [1, 2], low: 6, high: 4 })), /区间/);
assert.throws(() => exercise(scene('draw', { js: 'anything' })), /view/);
assert.throws(() => exercise(scene('cards', { values: [Number.MAX_SAFE_INTEGER + 1] })), /values/);
assert.throws(() => exercise(scene('cards', { values: [], focus: [8] })), /values/);
assert.throws(() => exercise(scene('cards', { values: [1], focus: [2] })), /focus/);
assert.throws(() => exercise(scene('pairs', { number: 1e18 })), /number/);
assert.throws(() => exercise(scene('ask')), /动作/);
assert.throws(() => exercise(scene('sort', { values: [4, 1] }, '')), /say/);
assert.throws(() => normalize([scene('ask')]), /场景|旁白/);
assert.equal(exercise(scene('code', { lines: [9, 12] }), scene('cards', { values: [1] })).sb.scenes[1].steps[0].lines[1], 12);
assert.throws(() => exercise(scene('code', { lines: [20, 25] })), /行/);
const compact = normalize([scene('ask'),scene('pairs',{ number: 1 }),scene('recap',{ points: ['先做一张表'] })]);
assert.deepEqual(compact.sb.scenes[2].steps[0].points, ['先做一张表']);
assert.deepEqual(compact.sb.scenes[1].steps[0].pairs, [[1,1]]);
const alternate = exercise(scene('cards', { values: [9], tts: '变量 sum' }, '变量サム'));
assert.equal(alternate.sb.scenes[1].steps[0].say, '变量 sum');
assert.equal(alternate.warnings.length, 1);
assert.equal(require('../lib/pipeline').VOICES[0].id, 'kid');
assert.equal(require('../lib/pipeline').listChars().find(item => item.id === 'chef').builtin, true);
assert.equal(storyboard.normalize(oldDemo, settings).sentences, oldDemo.scenes.flatMap(item => item.steps).length);
assert.equal(storyboard.normalize(oldDemo, settings).sb.theme, oldDemo.theme);
const lesson = require('../builtin/classroom_storyboard.json');
const lessonOptions = { lang:'cpp', codeLines:31 };
const checked = storyboard.normalize(lesson, lessonOptions);
const withoutTheme = structuredClone(lesson);
delete withoutTheme.theme;
assert.deepEqual(storyboard.normalize(withoutTheme, lessonOptions).sb, checked.sb);
assert.throws(() => storyboard.normalize({ ...lesson, theme:'night' }, lessonOptions), /classroom/);
assert.deepEqual(checked.sb.scenes.flatMap(item => item.steps.map(step => step.label)),
  lesson.scenes.flatMap(item => item.steps.map(step => step.label)));
assert.deepEqual(checked.sb.scenes.flatMap(item => item.steps.filter(step => step.view === 'range').map(step => step.answer)), [4,8,-1]);
assert.throws(() => exercise(scene('cards', { values:[1], label:'过长的板书'.repeat(20) })), /label/);
const algorithms = [require('../lib/sequence-views'), require('../lib/graph-views')];
for (const family of algorithms) {
  for (const example of family.examples) {
    const result = exercise({ title: '动画示范', steps: [example] });
    const shot = result.sb.scenes[1].steps[0];
    assert.equal(shot.view, example.view);
    assert.ok(shot.trace?.length || shot.sums?.length || shot.ways?.length);
    assert.deepEqual(storyboard.normalize(JSON.parse(JSON.stringify(result.sb)), settings).sb, result.sb);
    assert.ok(require('../lib/classroom').SYSTEM.includes(example.view));
  }
}
assert.throws(() => exercise(scene('prefix', { values:[1,2],left:0,right:1 })), /第 2 场第 1 句/);
console.log('CLASSROOM_CONTRACT_OK');
