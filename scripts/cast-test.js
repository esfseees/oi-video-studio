const assert = require('node:assert/strict');
const { test } = require('node:test');
const { normalize } = require('../lib/storyboard');
const classroom = require('../lib/classroom');
const demo = require('../builtin/classroom_storyboard.json');
const settings = { lang: 'cpp', codeLines: 60 };

test('按题创作的外形、配色和自定义配件在分镜重绘时不变', () => {
  const hero = { name: '星港站长', role: '星际调度员', kind: 'robot', hat: 'visor', prop: 'badge',
    color: '#265D94', accent: '#FFD20A', badge: '星',
    art: [{ shape: 'polygon', fill: '#FA8044', points: [[0,-40],[40,35],[-40,35]] }] };
  const result = normalize({ ...demo, hero },settings);
  assert.equal(result.sb.hero.name, hero.name);
  assert.equal(result.sb.hero.kind, hero.kind);
  assert.equal(result.sb.hero.prop, hero.prop);
  assert.equal(result.sb.hero.color, hero.color);
  assert.deepEqual(result.sb.hero.art, hero.art);
  assert.deepEqual(normalize(result.sb,settings).sb, result.sb);
});

test('无模型角色时按题面补齐，题目改变时人物随之变化', () => {
  const board = { ...demo, hero: null, title: '任务', algorithm: '' };
  const from = problemText => normalize(board, { ...settings,problemText }).sb.hero;
  const space = from('太空站的星际航线');
  const garden = from('果园里采摘苹果');
  assert.equal(space.hat, 'helmet');
  assert.equal(garden.prop, 'apple');
  assert.notDeepEqual(space, garden);
  assert.deepEqual(space, from('太空站的星际航线'));
  assert.notDeepEqual(from('磁带工厂'), from('送信日记'));
  assert.equal(normalize(require('../builtin/demo_storyboard.json'),settings).sb.hero, undefined);
});

test('角色只保留有限画笔指令，不允许网络、脚本或任意路径', () => {
  const hero = { role: '旅客', name: '甲', file: '/private/key', src: 'http://localhost',
    kind: '__proto__', color: 'url(external)', prop: 'constructor',
    art: [{shape:'script'}, {shape:'circle',x:9999,y:0,r:1,fill:'#123456'},
      {shape:'polygon',points:[[0,1]],fill:'#654321'}] };
  const result = normalize({ ...demo, hero }, settings).sb.hero;
  assert.equal(result.src,undefined);
  assert.equal(result.file,undefined);
  assert.equal(result.art.length,0);
  assert.match(result.color,/^#[0-9A-Fa-f]{6}$/);
  assert.notEqual(result.prop, 'constructor');
  assert.notEqual(result.kind, '__proto__');
  assert.match(classroom.SYSTEM, /hero/);
});
