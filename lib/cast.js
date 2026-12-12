const { createHash } = require('node:crypto');

const kinds = ['human','robot','fox','cat','rabbit','bear','owl','custom'];
const hats = ['none','cap','visor','helmet','chef','leaf','explorer','crown','graduate'];
const props = ['badge','apple','book','compass','wand','spoon','bottle','leaf','star','ball','pencil','box'];
const prompt = `在分镜顶层提供 hero，按这道题的故事创造原创讲解角色，题面没有人物时把题中物品或算法拟人化。全片同一造型，避免照搬示例、已有动画人物或真人。不要把形象描述念出来。
hero 示例：{"name":"果果","role":"苹果园管理员","kind":"rabbit","hat":"leaf","prop":"apple","color":"#287A60","accent":"#FFC04D","badge":"果"}。
name 是不超过 6 字的名字，role 是不超过 12 字的身份，color 和 accent 均为 #RRGGBB。kind 可选 ${kinds.join('/')}；hat 可选 ${hats.join('/')}；prop 可选 ${props.join('/')}。badge 是衣服上一字标记。
想创造其他物种、物品或造型时，用 kind:"custom" 和 art 画出头部轮廓和花纹，眼睛与嘴巴由程序叠加。其他 kind 的 art 用于标志，prop:"badge" 可展示专属道具。art 可选，至多 16 个纯图形，局部坐标 -50 到 50，例：[{"shape":"circle","x":0,"y":0,"r":40,"fill":"#75CDDD"},{"shape":"polygon","points":[[-30,-24],[0,-48],[30,-24]],"fill":"#FFDA4D"}]。不要提供地址、代码或文件。`;

const themes = [
  [/星空|飞船|星际|太空|星球|宇宙|火箭|航天/, '星仔','星际领航员','robot','helmet','star'],
  [/饼干|烘焙|蛋糕|餐厅|面包|厨房|做饭/, '麦麦','烘焙师','bear','chef','spoon'],
  [/果园|苹果|水果|桃子|采摘/, '果果','果园管理员','rabbit','leaf','apple'],
  [/森林|植树|花园|种子|浇花|果树/, '芽芽','护林员','fox','explorer','leaf'],
  [/接水|水桶|排队|水杯/, '滴答','接水队长','cat','cap','bottle'],
  [/快递|包裹|货物|仓库|搬运|送信/, '达达','配送员','fox','cap','box'],
  [/足球|篮球|球队|运动会|体育/, '小跃','运动员','rabbit','visor','ball'],
  [/迷宫|探险|寻宝|宝藏|地图|路线|路径|通道/, '路路','探险家','fox','explorer','compass'],
  [/图书|借书|书架|读书|书店/, '小墨','图书管理员','owl','graduate','book'],
  [/魔法|王国|城堡|国王/, '小棱','王国向导','cat','crown','wand'],
  [/机器人|机械|电路|编程|工厂/, '方方','小工程师','robot','visor','badge'],
  [/二叉树|前序|中序|后序/, '梢梢','树上观察员','owl','leaf','book'],
  [/并查集|连通|好友|同学/, '小桥','联络员','bear','cap','badge'],
  [/阶梯|台阶|楼梯|跳跃/, '蹦蹦','登阶能手','rabbit','visor','star'],
  [/前缀和|统计|区间和|记账|金币/, '珠珠','小会计','cat','graduate','pencil'],
];
const palette = ['#197B70','#306BC4','#8A51B0','#D2514E','#257B98','#AC486C','#32674F','#C66225'];
const accents = ['#FFD05E','#A4F2CE','#FFAE91','#B9D9FF','#FFDC94'];
const isColor = value => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
const within = value => Number.isFinite(value) && Math.abs(value) <= 50;
const label = (value, max) => typeof value === 'string' && /^[\p{L}\p{N} ·-]+$/u.test(value)
  ? Array.from(value.trim()).slice(0,max).join('') : '';

function artwork(raw) {
  if (!Array.isArray(raw)) return [];
  const shapes = [];
  for (const item of raw.slice(0,16)) {
    if (!item || !isColor(item.fill)) continue;
    const { shape, fill, x, y, r, points } = item;
    if (shape === 'circle' && within(x) && within(y) && within(r) && r > 0) shapes.push({shape,fill,x,y,r});
    if (shape === 'polygon' && Array.isArray(points) && points.length >= 3 && points.length <= 20 &&
      points.every(point => Array.isArray(point) && point.length === 2 && point.every(within))) {
      shapes.push({shape,fill,points});
    }
  }
  return shapes;
}

function design(raw, topic) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const subject = `${label(source.role,12)} ${String(topic || '').slice(0,1800)}`;
  const seed = createHash('sha256').update(subject).digest();
  const fallback = themes.find(([pattern]) => pattern.test(subject));
  const [,name,role,kind,hat,prop] = fallback || [null,
    ['点点','阿奇','小岚','小舟','墨墨','小洛'][seed[0]%6], '解题向导',
    kinds[seed[1]%(kinds.length-1)], ['cap','graduate','explorer','visor'][seed[2]%4], ['book','pencil','compass','star'][seed[3]%4]];
  const art = artwork(source.art);
  const form = kinds.includes(source.kind) && (source.kind !== 'custom' || art.length) ? source.kind : kind;
  return {
    name: label(source.name,6) || name, role: label(source.role,12) || role,
    kind: form, hat: hats.includes(source.hat) ? source.hat : form === 'custom' ? 'none' : hat,
    prop: props.includes(source.prop) ? source.prop : prop,
    color: isColor(source.color) ? source.color : palette[seed[4]%palette.length],
    accent: isColor(source.accent) ? source.accent : accents[seed[5]%accents.length],
    badge: label(source.badge,1) || Array.from(label(source.name,6) || name)[0],
    art,
  };
}

module.exports = { design, prompt };
