const views = ['dfs','bfs','binaryTree','unionFind'];
const prompt = `图与树只给输入，轨迹与答案由程序计算。图和并查集的点编号为 1~n，点对写 [u,v]。
dfs、bfs：n 为 1~7，edges 为 0~8 条无向边，不含自环或重边；start 默认 1。只搜起点可达点，邻点按编号升序，起点第 0 层。
{"view":"dfs","n":3,"edges":[[1,2],[1,3]],"say":"走到二，退回一再去三。"}
{"view":"bfs","n":3,"edges":[[1,2],[1,3]],"say":"二和三在同一层。"}
binaryTree：nodes 为 1~7 个层序槽位，节点用互异整数 1~99，空位用 null，根和非空节点的父亲不可空；第 i 槽的左右孩子在 2i、2i+1 槽（从 1 数）。order 选 pre 前序（默认）、in 中序、post 后序。
{"view":"binaryTree","nodes":[2,1,3],"order":"in","say":"左、根、右，依次读出一二三。"}
unionFind：n 为 2~7，unions 为 1~6 对不同点，依次按集合大小合并，等大时保留第一个点的根；query 为最后查询连通性的一个点对。
{"view":"unionFind","n":3,"unions":[[1,2]],"query":[1,3],"say":"一和三还不连通。"}`;

const examples = [
  { view: 'dfs', n: 4, edges: [[1,2],[1,3],[2,4]], start: 1, say: '从一走到二再到四，退回一，才轮到三。' },
  { view: 'bfs', n: 5, edges: [[1,2],[1,3],[2,4],[3,5]], start: 1, say: '二和三先排队，四和五要等到下一层。' },
  { view: 'binaryTree', nodes: [4,2,5,1,3], order: 'in', say: '中序先读左子树，再读根，最后读右子树。' },
  { view: 'unionFind', n: 5, unions: [[1,2],[3,4],[2,3]], query: [1,4], say: '把二和三所在的集合合并，一和四就连通了。' },
];

const integer = (value, max) => Number.isSafeInteger(value) && value >= 1 && value <= max;

function search(view, n, edges, start) {
  const neighbors = Array.from({ length: n+1 }, () => []);
  for (const [left,right] of edges) {
    neighbors[left].push(right);
    neighbors[right].push(left);
  }
  for (const row of neighbors) row.sort((left,right) => left-right);
  const trace = [], visited = [];
  if (view === 'dfs') {
    const stack = [];
    function visit(node) {
      visited.push(node);
      stack.push(node);
      trace.push({ action: 'visit', node, stack: [...stack], visited: [...visited] });
      for (const next of neighbors[node]) {
        if (!visited.includes(next)) visit(next);
      }
      stack.pop();
      trace.push({ action: 'back', node, stack: [...stack], visited: [...visited] });
    }
    visit(start);
  } else {
    const queue = [], levels = Array(n).fill(null);
    function record(action, node, from) {
      trace.push({ action, node, from, queue: [...queue], levels: [...levels], visited: [...visited] });
    }
    function enqueue(node, from) {
      levels[node-1] = from === null ? 0 : levels[from-1]+1;
      queue.push(node);
      visited.push(node);
      record('enqueue',node,from);
    }
    enqueue(start,null);
    while (queue.length) {
      const node = queue.shift();
      record('dequeue',node,null);
      for (const next of neighbors[node]) {
        if (levels[next-1] === null) enqueue(next,node);
      }
    }
  }
  return trace;
}

function traverse(nodes, order) {
  const trace = [], visited = [], stack = [];
  function walk(index) {
    const node = nodes[index];
    if (node == null) return;
    function visit() {
      visited.push(node);
      trace.push({ action: 'visit', node, stack: [...stack], visited: [...visited] });
    }
    stack.push(node);
    if (order === 'pre') visit();
    walk(2*index+1);
    if (order === 'in') visit();
    walk(2*index+2);
    if (order === 'post') visit();
    stack.pop();
  }
  walk(0);
  return trace;
}

function combine(n, unions, query) {
  const parent = Array.from({ length: n }, (_, index) => index+1);
  const size = Array(n).fill(1), trace = [];
  function find(node) {
    while (parent[node-1] !== node) node = parent[node-1];
    return node;
  }
  function record(action, pair) {
    trace.push({ action, pair, parent: [...parent], roots: parent.map(find) });
  }
  record('init',[]);
  for (const pair of unions) {
    let [winner,child] = pair.map(find);
    if (winner === child) {
      record('skip',pair);
      continue;
    }
    if (size[winner-1] < size[child-1]) [winner,child] = [child,winner];
    parent[child-1] = winner;
    size[winner-1] += size[child-1];
    record('merge',pair);
  }
  record('query',query);
  return { trace, connected: find(query[0]) === find(query[1]) };
}

function normalize(raw, requireField) {
  requireField(views.includes(raw?.view), 'view 不是图与树镜头');
  const { view, n, nodes, order = 'pre', start = 1 } = raw;
  if (view === 'binaryTree') {
    requireField(Array.isArray(nodes) && integer(nodes.length,7) && integer(nodes[0],99),
      'nodes 需有 1~7 个槽位，根为 1~99 的整数');
    const seen = new Set();
    for (const [index,node] of nodes.entries()) {
      if (node === null) continue;
      requireField(integer(node,99) && !seen.has(node), 'nodes 非空值须为互异的 1~99 整数');
      requireField(!index || nodes[Math.floor((index-1)/2)] !== null, 'nodes 非空节点不能缺少父节点');
      seen.add(node);
    }
    requireField(['pre','in','post'].includes(order), 'order 只支持 pre、in、post');
    return { nodes: [...nodes], order, trace: traverse(nodes,order) };
  }

  const union = view === 'unionFind';
  requireField(integer(n,7) && (!union || n >= 2), `n 必须是 ${union ? 2 : 1}~7 的整数`);
  function pairOf(pair, name) {
    requireField(Array.isArray(pair) && pair.length === 2 && integer(pair[0],n) && integer(pair[1],n),
      `${name} 点对需为 [u,v]，编号为 1~n 的整数`);
    requireField(name === 'query' || pair[0] !== pair[1], `${name} 两端不能相同`);
    return [pair[0],pair[1]];
  }
  if (union) {
    requireField(Array.isArray(raw.unions) && integer(raw.unions.length,6), 'unions 需有 1~6 对点');
    const unions = Array.from(raw.unions, pair => pairOf(pair,'unions'));
    const query = pairOf(raw.query,'query');
    return { n, unions, query, ...combine(n,unions,query) };
  }
  requireField(integer(start,n), 'start 必须是 1~n 的整数');
  requireField(Array.isArray(raw.edges) && raw.edges.length <= 8, 'edges 应为 0~8 条无向边');
  const edges = Array.from(raw.edges, pair => pairOf(pair,'edges'));
  const keys = edges.map(([left,right]) => `${Math.min(left,right)}:${Math.max(left,right)}`);
  requireField(new Set(keys).size === edges.length, 'edges 中不能有重复的无向边');
  return { n, edges, start, trace: search(view,n,edges,start) };
}

module.exports = { views, prompt, normalize, examples };
