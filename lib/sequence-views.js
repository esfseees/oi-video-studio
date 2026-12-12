const examples = [
  { view: 'twoPointers', values: [1, 3, 5, 9], target: 8, say: '和太大就移右端，太小就移左端。' },
  { view: 'prefix', values: [5, -3, 2], left: 2, right: 3, say: '前三项的和减去第一项。' },
  { view: 'recursion', n: 4, say: '先算到一，再逐层加回来。' },
  { view: 'dp', n: 5, say: '最后一步可以走一阶或两阶。' },
];
const views = examples.map(example => example.view);
const prompt = `数组元素均为 -99~99 的整数，位置从 1 开始；只填输入，不填轨迹和答案。
twoPointers：有序两数和，values 为 2~8 个非降序数，target 为 -198~198 的整数。${JSON.stringify(examples[0])}
prefix：区间和，values 为 1~8 个数，闭区间整数下标 1≤left≤right≤数组长度。${JSON.stringify(examples[1])}
recursion：递归求 1 到 n 的和并逐层返回，n 为 1~8 的整数。${JSON.stringify(examples[2])}
dp：爬 n 阶，每次走 1 或 2 阶，求走法数，n 为 1~8 的整数。${JSON.stringify(examples[3])}`;

const integer = (value, low, high) => Number.isSafeInteger(value) && value >= low && value <= high;

function twoPointers(values, target) {
  const trace = [];
  let left = 1, right = values.length;
  while (left < right) {
    const sum = values[left-1] + values[right-1];
    trace.push({ left, right, sum });
    if (sum === target) return { values, target, trace, answer: [left, right] };
    if (sum < target) left++;
    else right--;
  }
  return { values, target, trace, answer: null };
}

function recursion(n) {
  const trace = [];
  function sum(level) {
    trace.push({ level });
    const value = level === 1 ? 1 : level + sum(level-1);
    trace.push({ level, value });
    return value;
  }
  const answer = sum(n);
  return { n, trace, answer };
}

function normalize(raw, requireField) {
  requireField(views.includes(raw?.view), '未知的数组或递推 view');
  const { view, n, target, left, right } = raw;
  if (view === 'recursion' || view === 'dp') {
    requireField(integer(n, 1, 8), 'n 应为 1~8 的整数');
    if (view === 'recursion') return recursion(n);
    const ways = [1, 1];
    for (let index = 2; index <= n; index++) ways.push(ways[index-1] + ways[index-2]);
    return { n, ways, answer: ways[n] };
  }

  const minimum = view === 'twoPointers' ? 2 : 1;
  requireField(Array.isArray(raw.values) && integer(raw.values.length, minimum, 8),
    `values 需有 ${minimum}~8 项`);
  const values = [...raw.values];
  requireField(values.every(value => integer(value, -99, 99)), 'values 每项应为 -99~99 的整数');
  if (view === 'twoPointers') {
    requireField(values.every((value, index) => !index || values[index-1] <= value), 'values 必须非降序');
    requireField(integer(target, -198, 198), 'target 应为 -198~198 的整数');
    return twoPointers(values, target);
  }
  requireField(integer(left, 1, values.length) && integer(right, left, values.length),
    '闭区间下标须满足 1≤left≤right≤数组长度');
  const sums = [0];
  for (const value of values) sums.push(sums.at(-1) + value);
  return { values, left, right, sums, answer: sums[right] - sums[left-1] };
}

module.exports = { views, prompt, normalize, examples };
