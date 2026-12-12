const GraphViews = (() => {
  const center = 545, panel = 1400;

  function frame(step, phase) {
    const count = step.trace.length;
    const time = Math.max(0,Math.min(1,phase/.84))*count;
    const index = Math.min(count-1,Math.floor(time));
    const progress = time-index;
    return { event: step.trace[index], previous: step.trace[index-1],
      progress, pulse: Math.sin(Math.PI*progress), done: time === count };
  }

  function heading(kit, title, action, fill) {
    kit.words(title,center,316,822,45);
    kit.chip(action,panel,318,714,76,fill,42);
  }

  function row(kit, title, top, values, fill, highlight, pulse = 0) {
    kit.words(title,panel,top-84,740,36,kit.slate);
    if (!values.length) kit.words('空',panel,top,152,42,kit.slate);
    values.forEach((value,index) => {
      const active = index === highlight;
      const left = panel+(index-(values.length-1)/2)*108;
      kit.card(value,left,top-(active ? pulse*8 : 0),84,active ? kit.sun : fill);
    });
  }

  function link(first, second, color, width) {
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.moveTo(first.left,first.top);
    ctx.lineTo(second.left,second.top);
    ctx.stroke();
    ctx.restore();
  }

  function pointer(first, second, color, progress, kit) {
    const horizontal = second.left-first.left, vertical = second.top-first.top;
    const length = Math.hypot(horizontal,vertical);
    const inset = 47/length;
    arrow(first.left+horizontal*inset,first.top+vertical*inset,
      second.left-horizontal*inset,second.top-vertical*inset,color,7);
    const position = inset+(1-2*inset)*Math.min(1,progress*1.5);
    if (progress < .67) {
      kit.dot(first.left+horizontal*position,first.top+vertical*position,10,kit.sun,color,4);
    }
  }

  function vertex(kit, point, value, fill, active, pulse) {
    const radius = active ? 41+4*pulse : 38;
    kit.dot(point.left+2,point.top+6,radius,kit.slate);
    kit.dot(point.left,point.top,radius,fill,kit.ink,5);
    kit.words(value,point.left,point.top,65,40);
  }

  function highlightPath(points, stack, color) {
    for (let index=1; index<stack.length; index++) {
      link(points[stack[index-1]],points[stack[index]],color,10);
    }
  }

  function graphPoints(step, breadth) {
    const order = [];
    if (breadth) {
      const place = node => {
        order.push(node);
        for (const event of step.trace) {
          if (event.from === node) place(event.node);
        }
      };
      place(step.start);
    } else {
      order.push(...step.trace.at(-1).visited);
    }
    for (let node=1; node<=step.n; node++) {
      if (!order.includes(node)) order.push(node);
    }
    const points = {};
    order.forEach((node,index) => {
      const angle = index*2*Math.PI/step.n;
      points[node] = step.n <= 2 ? { left: center+(index-(step.n-1)/2)*450, top: 588 } :
        { left: center+355*Math.sin(angle), top: 586-166*Math.cos(angle) };
    });
    return points;
  }

  function search(step,phase,kit,breadth) {
    const { event, progress, pulse, done } = frame(step,phase);
    const { node, stack, visited, queue, levels, action } = event;
    const back = action === 'back';
    const active = back ? stack.at(-1) : node;
    const points = graphPoints(step,breadth);
    const title = breadth ? '广度优先 · 先到先出' : '深度优先 · 走到底再退';
    let caption;
    if (breadth) {
      caption = `${node} ${action === 'enqueue' ? '入队' : '出队'} · 第 ${levels[node-1]} 层`;
    } else if (back) {
      caption = active ? `回溯：${node} → ${active}` : `退出起点 ${node}`;
    } else {
      caption = `访问 ${node}，压入栈顶`;
    }
    heading(kit,step.label || title,done ? `搜索结束 · 访问了 ${visited.length} 个点` : caption,
      done ? kit.mint : back || action === 'dequeue' ? kit.pink : kit.sun);
    for (const [first,second] of step.edges) link(points[first],points[second],kit.slate,5);
    if (!breadth) highlightPath(points,stack,kit.green);
    const from = breadth ? event.from : back ? node : stack.at(-2);
    if (from && active) pointer(points[from],points[active],back ? kit.red : kit.green,progress,kit);
    for (let value=1; value<=step.n; value++) {
      const current = !done && value === active;
      let fill = visited.includes(value) ? kit.mint : kit.cream;
      if (breadth && queue.includes(value)) fill = kit.blue;
      if (back && node === value && !done) fill = kit.pink;
      vertex(kit,points[value],value,current ? kit.sun : fill,current,pulse);
    }
    if (breadth) {
      row(kit,'队列 · 左出右进',492,queue,kit.blue,action === 'enqueue' ? queue.length-1 : -1,pulse);
      row(kit,'发现顺序与层次',685,visited,kit.mint,done ? -1 : visited.indexOf(node),pulse);
      visited.forEach((value,index) => {
        const left = panel+(index-(visited.length-1)/2)*108;
        kit.words(`${levels[value-1]} 层`,left,779,98,31,kit.green);
      });
    } else {
      row(kit,'递归栈 · 右边是栈顶',492,stack,kit.blue,stack.length-1,pulse);
      row(kit,'首次访问顺序',685,visited,kit.mint,back ? -1 : visited.length-1,pulse);
      kit.words(done ? '栈已清空' : back ? '弹出栈顶，保留访问记录' : '遇到未访问的邻点就深入',
        panel,782,742,34,back && !done ? kit.red : kit.green);
    }
  }

  function binaryTree(step,phase,kit) {
    const { event, pulse, done } = frame(step,phase);
    const { node, stack, visited } = event;
    const [name,rule] = { pre: ['前序','根 → 左 → 右'], in: ['中序','左 → 根 → 右'],
      post: ['后序','左 → 右 → 根'] }[step.order];
    heading(kit,step.label || `${name}遍历 · ${rule}`,done ? `${name}遍历完成` : `${name} · 访问 ${node}`,
      done ? kit.mint : kit.sun);
    const points = {};
    step.nodes.forEach((value,index) => {
      if (value === null) return;
      const depth = Math.floor(Math.log2(index+1));
      const columns = 2**depth;
      points[value] = { left: center+((index+1.5)/columns-1.5)*832, top: 420+depth*166 };
      if (index) link(points[step.nodes[Math.floor((index-1)/2)]],points[value],kit.slate,6);
    });
    if (!done) highlightPath(points,stack,kit.green);
    for (const value of step.nodes) {
      if (value === null) continue;
      const current = !done && node === value;
      const fill = visited.includes(value) ? kit.mint : kit.cream;
      vertex(kit,points[value],value,current ? kit.sun : fill,current,pulse);
    }
    row(kit,'从根出发的路径',492,done ? [] : stack,kit.blue,stack.length-1,pulse);
    row(kit,`${name}访问顺序`,685,visited,kit.mint,done ? -1 : visited.length-1,pulse);
    kit.words(`每棵子树都按 ${rule}`,panel,782,742,34,kit.green);
  }

  function forest(parent) {
    const children = Array.from({ length: parent.length+1 }, () => []);
    parent.forEach((boss,index) => children[boss === index+1 ? 0 : boss].push(index+1));
    const points = {};
    let leaves = 0;
    function place(node,depth) {
      const first = leaves;
      if (!children[node].length) leaves++;
      for (const child of children[node]) place(child,depth+1);
      points[node] = { left: (first+leaves-1)/2, top: 420+depth*166 };
    }
    for (const root of children[0]) place(root,0);
    for (const point of Object.values(points)) {
      point.left = center+(point.left-(leaves-1)/2)*Math.min(254,840/leaves);
    }
    return points;
  }

  function unionFind(step,phase,kit) {
    const { event, previous, progress, pulse } = frame(step,phase);
    const { parent, roots, pair, action } = event;
    const members = parent.map((_,index) => index+1);
    const changed = previous ? parent.findIndex((boss,index) => previous.parent[index] !== boss) : -1;
    const points = forest(parent);
    const [first,second] = pair;
    let caption = '每个点自成一个集合', note = '根的父节点就是自己';
    let color = kit.blue;
    if (action === 'merge') {
      caption = `合并 ${first} 和 ${second} 所在的集合`;
      note = `把根 ${changed+1} 接到根 ${parent[changed]} 下`;
      color = kit.sun;
    } else if (action === 'skip') {
      caption = `${first} 和 ${second} 已同根，不用合并`;
      note = '父节点保持不变';
    } else if (action === 'query') {
      caption = `${first} 和 ${second} ${step.connected ? '连通' : '不连通'}`;
      note = `${first} 的根是 ${roots[first-1]}，${second} 的根是 ${roots[second-1]}`;
      color = step.connected ? kit.mint : kit.pink;
    }
    heading(kit,step.label || `并查集 · 当前 ${new Set(roots).size} 个集合`,caption,color);
    for (const node of members) {
      const boss = parent[node-1];
      if (boss === node) continue;
      if (node === changed+1) pointer(points[node],points[boss],kit.green,progress,kit);
      else link(points[node],points[boss],kit.slate,6);
    }
    for (const node of members) {
      const active = pair.includes(node);
      const fill = roots[node-1] === node ? kit.mint : kit.cream;
      vertex(kit,points[node],node,active ? kit.sun : fill,active,pulse);
    }
    row(kit,'节点编号',492,members,kit.blue,-1);
    row(kit,'父节点',685,parent,kit.mint,changed,pulse);
    kit.words(note,panel,782,742,35,color === kit.pink ? kit.red : kit.green);
  }

  return {
    dfs(step,phase,kit) { search(step,phase,kit,false); },
    bfs(step,phase,kit) { search(step,phase,kit,true); },
    binaryTree, unionFind,
  };
})();
