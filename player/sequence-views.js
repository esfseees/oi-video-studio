const SequenceViews = (() => {
  function moment(phase, count, end = .82) {
    const position = Math.min(1, Math.max(0, phase/end)) * count;
    const index = Math.min(count-1, Math.floor(position));
    const fraction = position-index;
    const travel = Math.max(0, (fraction-.6)/.4);
    return { index, fraction, slide: travel*travel*(3-2*travel) };
  }

  function line(count, center = 960, width = 1616) {
    const stride = Math.min(270, width/count);
    return index => center + (index-(count-1)/2)*stride;
  }

  function explain(kit, formula, note, fill, color = kit.ink) {
    kit.chip(formula, 960, 688, 960, 90, fill, 51);
    kit.words(note, 960, 783, 1600, 45, color);
  }

  const term = value => value < 0 ? `(${value})` : value;

  function twoPointers(step, phase, kit) {
    const { values, target, trace, answer } = step;
    const { words, chip, card, sun, blue, cream, mint, green, ink, slate, pink, red } = kit;
    const { index, slide, fraction } = moment(phase, trace.length);
    const { left, right, sum } = trace[index];
    const small = sum < target, hit = sum === target;
    const found = hit && (index > 0 || fraction >= .35);
    const exhausted = !answer && phase >= .82;
    const place = line(values.length);
    const shift = hit ? 0 : slide;
    const meet = small ? right : left;
    words(`从小到大排列，找两个不同位置的数，使和为 ${target}`, 960, 313, 1610, 48);
    values.forEach((value, offset) => {
      const pos = offset+1, center = place(offset);
      const outside = exhausted ? pos !== meet : pos < left || pos > right;
      const fill = outside ? cream : exhausted ? pink : pos === left ? sun : pos === right ? blue : cream;
      card(value, center, 510, 124, fill, outside ? slate : found && (pos === left || pos === right) ? green : ink);
      words(outside ? '排除' : `第 ${pos} 项`, center, 610, 148, 31, slate);
    });
    if (!answer && index === trace.length-1 && shift >= .48) {
      chip('相遇', place(meet-1), 399, 136, 62, pink, 36, red);
    } else {
      chip('左', place(left-1 + (small ? shift : 0)), 399, 98, 62, sun, 39);
      chip('右', place(right-1 - (small ? 0 : shift)), 399, 98, 62, blue, 39);
    }
    const pair = `${values[left-1]} + ${term(values[right-1])} = ${sum}`;
    const formula = hit ? pair : `${pair} ${small ? '<' : '>'} ${target}`;
    let note = small ? '配最大值仍太小，排除左端，左指针右移 →' : '配最小值仍太大，排除右端，右指针左移 ←';
    if (hit) note = found ? `找到答案：第 ${left} 项和第 ${right} 项` : '比较两端之和与目标值';
    if (exhausted) note = '两指针相遇，不能重复使用同一项，无解';
    explain(kit, formula, note, exhausted ? pink : found ? mint : cream, exhausted ? red : found ? green : ink);
  }

  function prefix(step, phase, kit) {
    const { values, sums, left, right, answer } = step;
    const { words, chip, green, slate, cream, mint, sun, pink, ink } = kit;
    const { index, fraction } = moment(phase, values.length, .62);
    const active = index+1, query = phase >= .62;
    const place = line(sums.length, 1050, 1450);
    words(`闭区间 [${left}, ${right}] 的和     S[i] 表示前 i 项的和`, 960, 315, 1600, 48);
    words('位置', 210, 387, 158, 34, slate);
    words('原数组', 210, 464, 174, 38);
    words('前缀和', 210, 574, 174, 38, green);
    sums.forEach((sum, pos) => {
      const center = place(pos);
      words(pos, center, 387, 120, 34, slate);
      const inside = left <= pos && pos <= right;
      if (pos) chip(values[pos-1], center, 464, 142, 78, inside ? mint : query && pos < left ? pink : cream, 44);
      const show = pos < active || (pos === active && fraction >= .32);
      const focus = query ? pos === right : pos === active;
      const remove = query && pos === left-1;
      const lift = focus && !query ? 9*Math.sin(Math.PI*fraction) : 0;
      chip(show ? sum : '·', center, 574-lift, 142, 80, focus ? sun : remove ? pink : cream, 43);
    });
    if (!query) {
      const add = `${sums[index]} + ${term(values[index])}`;
      explain(kit, `S[${active}] = ${add} = ${sums[active]}`, '从 S[0] = 0 开始，每次加上当前项', cream);
      return;
    }
    const formula = `S[${right}] − S[${left-1}] = ${sums[right]} − ${term(sums[left-1])}`;
    const done = phase >= .77;
    explain(kit, done ? `${formula} = ${answer}` : formula,
      left === 1 ? '区间从第一项开始，减去 S[0] 就是减去 0' : `前 ${right} 项去掉前 ${left-1} 项，正好留下绿色区间`,
      done ? mint : cream, done ? green : ink);
  }

  function recursion(step, phase, kit) {
    const { n, trace, answer } = step;
    const { words, chip, card, mint, green, blue, cream, sun, slate, ink } = kit;
    const { index, fraction } = moment(phase, trace.length);
    const { level, value } = trace[index];
    const returning = value !== undefined;
    const place = line(n);
    words(`求 1 到 ${n} 的和     F(k) = k + F(k−1)  （k > 1）`, 960, 314, 1600, 49);
    for (let pos = 0; pos < n; pos++) {
      const current = n-pos, center = place(pos);
      const active = current === level;
      const called = returning || current > level || active;
      const ready = returning && current <= level;
      const lift = active ? 12*Math.sin(Math.PI*fraction) : 0;
      chip(`F(${current})`, center, 422-lift, 142, 72, active ? sun : called ? blue : cream, 41, called ? ink : slate);
      if (called) card(ready ? trace[n+current-1].value : '?', center, 551, 116, ready ? mint : cream, ready ? green : slate);
      if (pos > 0 && called) {
        const back = returning && current <= level;
        words(back ? '←' : '→', (center+place(pos-1))/2, 422, 55, 46, back ? green : ink);
      }
    }
    let formula = level === 1 ? 'F(1) = 1' : `F(${level}) = ${level} + F(${level-1})`;
    if (returning && level > 1) formula = `F(${level}) = ${level} + ${trace[index-1].value} = ${value}`;
    let note = level === 1 ? '到达最小问题，不再往下调用' : `先调用 F(${level-1})，等它算完再加 ${level}`;
    if (returning) note = level === n ? `逐层返回完毕，1 到 ${n} 的和是 ${answer}` : `把 ${value} 返回给 F(${level+1})`;
    explain(kit, formula, note, returning ? mint : blue, returning ? green : ink);
  }

  function dp(step, phase, kit) {
    const { n, ways, answer } = step;
    const { words, card, sun, blue, mint, cream, ink, green, slate } = kit;
    const { index, fraction } = moment(phase, n);
    const active = index+1, show = fraction >= .4, done = phase >= .82;
    const place = line(ways.length);
    words(`爬 ${n} 阶，每次走 1 或 2 阶     D[i] 是到第 i 阶的走法数`, 960, 314, 1610, 47);
    ways.forEach((value, pos) => {
      const center = place(pos), top = 516-pos*64/n;
      const distance = active-pos;
      const source = active > 1 && (distance === 1 || distance === 2);
      const ready = pos < active || (pos === active && show);
      const fill = pos === active ? (show ? mint : sun) : source ? (distance === 1 ? blue : sun) : cream;
      const lift = pos === active ? 12*Math.sin(Math.PI*fraction) : 0;
      card(ready ? value : '?', center, top-lift, 112, fill, pos === active && show ? green : ink);
      words(`${pos} 阶`, center, top+95, 140, 35, slate);
      if (source) words(`走 ${distance} 阶`, center, top-86, 155, 33, green);
    });
    const formula = active === 1 ? 'D[0] = 1，D[1] = 1'
      : `D[${active}] = ${ways[active-1]} + ${ways[active-2]} = ${show ? ways[active] : '?'}`;
    const note = active === 1 ? '留在原地算一种，走到第一阶也只有一种' : `最后一步从第 ${active-1} 阶或第 ${active-2} 阶出发，两类相加`;
    explain(kit, formula, done ? `到第 ${n} 阶共有 ${answer} 种走法` : note, done ? mint : cream, done ? green : ink);
  }

  return { twoPointers, prefix, recursion, dp };
})();
