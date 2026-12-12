const Classroom = (() => {
  const ink = '#203149', cream = '#FFFDF6', mint = '#9AE6CE', green = '#006B60', red = '#AE3339';
  const peach = '#FF9770', sand = '#F7E5B7', pink = '#FFD7C9', sun = '#FFD264', blue = '#CBEAF9', slate = '#475970';
  const font = '"Hiragino Sans GB","PingFang SC","Microsoft YaHei",sans-serif';
  const sprites = {};
  let cues = [];

  async function load() {
    cues = SB.scenes.flatMap((scene, index) => scene.steps.map(step => ({ scene, index, step })));
    if (cues.length !== TL.steps.length) throw new Error('卡通分镜和配音句数不一致');
    if (CHAR.id !== 'chef') return;
    await Promise.all(['talk','blink','joy'].map(async face => {
      const image = new Image();
      image.src = `../builtin/chef-${face}.png`;
      await image.decode();
      sprites[face] = image;
    }));
  }

  function words(message, left, top, width, size = 46, color = ink, face = font) {
    fitTxt(message, left, top, width, { size, color, font: face });
  }
  function dot(left, top, radius, fill, edge, thickness = 4) {
    ctx.beginPath(); ctx.arc(left, top, radius, 0, Math.PI*2);
    ctx.fillStyle = fill; ctx.fill();
    if (edge) { ctx.lineWidth = thickness; ctx.strokeStyle = edge; ctx.stroke(); }
  }
  function star(left, top, radius, fill) {
    ctx.save(); ctx.translate(left, top);
    const scale = 1 + .13*Math.sin(t*4 + left);
    ctx.scale(scale*.82, scale); ctx.beginPath();
    for (let index=0; index<8; index++) {
      const angle = index*Math.PI/4, length = radius*(index%2 ? .36 : 1);
      ctx.lineTo(length*Math.cos(angle), length*Math.sin(angle));
    }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
  function chip(message, left, top, width, height, fill, size = 44, color = ink) {
    box(left-width/2, top-height/2, width, height, Math.min(26, height*.38), fill, ink, 5);
    words(message, left, top, width-32, size, color);
  }
  function cookie(left, top, radius, cocoa, seed) {
    ctx.save(); ctx.translate(left,top); ctx.rotate(seed*.68); ctx.scale(radius/30, radius/30);
    dot(0,0,28,cocoa ? '#8D4633' : '#E39B4C',cocoa ? '#4E2E2F' : '#763E2B', 3.6);
    dot(-1,-2,23,cocoa ? '#BA6846' : '#FFCF73');
    for (const [offset, elevation] of [[-12,-8],[6,-14],[14,3],[-4,3],[-10,14],[6,15]]) {
      dot(offset,elevation,3.8,cocoa ? '#5A302B' : '#824632');
    }
    ctx.restore();
  }
  function presenter(left, top, height, happy = false) {
    if (CHAR.id === 'auto' && SB.hero) return Cast.draw(SB.hero,left,top,height,t,mouthLevel()>.27,happy);
    if (CHAR.id !== 'chef') return drawChar(left, top, height/240, { wave: happy });
    const blink = (t+1)%3.25 < .12;
    const image = blink ? sprites.blink : mouthLevel()>.27 ? sprites.talk : happy ? sprites.joy : CHAR_IMG;
    if (!image) return;
    ctx.save(); ctx.translate(left, top+height*.012*Math.sin(t*3));
    ctx.rotate(.025*Math.sin(t*2.7)); ctx.drawImage(image,-height*3/7,-height/2,height*6/7,height); ctx.restore();
  }
  function background({ scene,index }) {
    box(0,0,W,H,0,'#FFFAE9');
    ctx.fillStyle = '#719E871B';
    for (let left=4; left<W; left+=56) ctx.fillRect(left,0,2,H);
    for (let top=28; top<H; top+=56) ctx.fillRect(0,top,W,2);
    for (let index=0; index<16; index++) {
      box(index*120,-108,120,158,42,index%2 ? '#F2BE7E' : '#D67A5E');
      box(index*120,-116,120,158,42,index%2 ? '#FFE8B1' : peach);
    }
    box(0,1024,W,56,0,mint,ink,4);
    ctx.fillStyle='#FFFFFF50';
    for (let left=0; left<W; left+=92) ctx.fillRect(left,1026,46,55);
    ctx.fillRect(0,1046,W,23);
    for (let left=108; left<1800; left+=28) box(left,239,13,4,1,'#D7BF92');
    box(105,99,183,101,46,ink);
    words(`${String(index+1).padStart(2,'0')} / ${String(SB.scenes.length).padStart(2,'0')}`,196,150,155,34,cream,MONO);
    const titleWidth = Math.min(1060,tw(scene.title,{size:72,font}));
    box(325,181,titleWidth,17,6,sun);
    fitTxt(scene.title,324,146,1080,{ size:72, color:ink, font, align:'left' });
    if (CHAR.id === 'auto' && SB.hero) Cast.draw(SB.hero,1478,149,151,t,mouthLevel()>.27,false);
    else cookie(1490,150,39,false,index);
    words(`${CHAR.name || '小 Q'} 课堂`,1680,149,274,42);
  }
  function subtitleLine(message) {
    const width = 1430, size = 46;
    const lines = [message];
    if (tw(message,{size,font}) > width) {
      const chars = Array.from(message);
      let cut = Math.ceil(chars.length/2);
      for (let offset=0; offset<=5; offset++) {
        const split = [cut-offset,cut+offset].find(pos => '，。；？！、：'.includes(chars[pos-1]));
        if (split) { cut = split; break; }
      }
      lines.splice(0,1,chars.slice(0,cut).join(''),chars.slice(cut).join(''));
    }
    box(152,856,1616,130,44,ink);
    star(211,920,20,sun); star(1709,920,20,sun);
    lines.forEach((line,index) => words(line,960,919+(index-(lines.length-1)/2)*53,width,size,cream));
  }
  function underline(message, left, top, maxWidth, size, phase, color=ink) {
    const width = Math.min(maxWidth,tw(message,{size,font}));
    box(left-width/2,top+size*.33,width*eo(clamp(phase*3)),18,8,sun);
    words(message,left,top,maxWidth,size,color);
  }
  function card(value, left, top, side, fill=cream, edge=ink) {
    box(left-side/2+4,top-side/2+10,side,side,side*.15,'#CFBC95');
    box(left-side/2,top-side/2,side,side,side*.15,fill,edge,5);
    words(value,left,top-3,side-17,side*.57,edge,typeof value === 'number' ? MONO : font);
  }
  function ask(step,phase) {
    presenter(422,544,590);
    star(635,318,28,sun); star(683,358,16,mint);
    const message = step.label || step.say;
    box(739,348,1055,355,58,'#DECBA5');
    box(731,337,1055,355,58,cream,ink,7);
    chip(/[?？]/.test(message) ? '想一想' : '小提示',970,341,295,93,mint,49);
    if (tw(message,{ size: 55, font }) <= 930) underline(message,1257,527,938,71,phase);
    else {
      const chars = Array.from(message), middle = Math.ceil(chars.length/2);
      const half = chars.findIndex((char,index) => index>=middle-4 && index<=middle+3 && '，；：。'.includes(char))+1 || middle;
      words(chars.slice(0,half).join(''),1257,470,939,56);
      underline(chars.slice(half).join(''),1257,579,939,56,phase);
    }
    star(1653,688,37,sun);
  }
  function group(step,phase) {
    const totalRows = step.values.length, capacity = step.unit;
    const center = totalRows === 1 ? 571 : 456;
    const maxCount = capacity ? Math.ceil(Math.max(...step.values)/capacity) : 1;
    const even = capacity && totalRows === 2 && step.values.every(value => value%capacity === 0);
    const trayRows = Math.ceil(Math.max(...step.values)/8);
    if (!capacity) presenter(354,567,539);
    underline(step.label || (capacity ? `每组 ${capacity} 个` : '数一数'),960,307,1570,52,phase);
    step.values.forEach((total,row) => {
      const top = center+row*233;
      chip(`${total} 块`,capacity ? 229 : 803,top,229,100,row ? pink : sun,54);
      const count = capacity ? Math.ceil(total/capacity) : 1;
      const slots = capacity || total, cols = Math.min(slots,capacity ? Math.ceil(Math.sqrt(slots)) : 8);
      const rows = Math.ceil(slots/cols);
      const span = capacity ? 1040 : 1384;
      const pitch = Math.min(80,(span/maxCount-4)/(cols+.36),167/(capacity ? rows : trayRows));
      const stride = (cols+.36)*pitch+4;
      const middle = capacity ? 393+span/2 - (maxCount-count)*stride/2 : 1366;
      for (let batch=0; batch<count; batch++) {
        const left = middle+(batch-(count-1)/2)*stride;
        const last = Math.min(slots,total-batch*slots);
        const width = (cols+.25)*pitch, height = rows*pitch+19;
        const loose = last<slots;
        const extra = even && batch*capacity>=Math.min(...step.values);
        const progress = clamp((phase-.34*batch/count-.06*row)*3.2);
        const ypos = top+12*(1-eo(progress));
        box(left-width/2,ypos-height/2,width,height,16,loose ? pink : extra ? mint : cream,loose ? red : ink,3);
        for (let index=0; index<last; index++) {
          const xpos = left+(index%cols-(cols-1)/2)*pitch;
          const elevation = ypos+(Math.floor(index/cols)-(rows-1)/2)*pitch;
          const bump = .91+.09*Math.sin(Math.PI*clamp((phase-.40*index/last)*3));
          cookie(xpos,elevation,pitch*bump*.49,row,batch+index);
        }
      }
      if (capacity) {
        const [full,rest] = step.groups[row];
        fade(clamp((phase-.33-row*.13)*4),() => {
          words(`${full} 袋`,1636,top-37,295,60,green);
          words(rest ? `还剩 ${rest} 块` : '正好分完',1636,top+41,308,42,rest ? red : green);
        });
      }
    });
    if (capacity) words(`每袋 ${capacity} 块`,960,813,860,36,slate);
  }
  function pairs(step,phase) {
    const count = step.pairs.length, columns = Math.ceil(count/3), rows = Math.ceil(count/columns);
    const spacing = Math.min(202,490/rows), side = Math.min(134,spacing*.75);
    underline(step.label || `${step.number} 的因数对`,960,313,1420,54,phase);
    step.pairs.forEach(([first,second],index) => {
      const left = 960+(Math.floor(index/rows)-(columns-1)/2)*838;
      const top = 602+((index%rows)-(rows-1)/2)*spacing;
      const progress = clamp((phase-.55*index/count)*4);
      pop(left-225,top,progress,() => card(first,0,0,side,mint));
      words('×',left-84,top,78,63);
      pop(left+57,top,clamp((phase-.55*index/count-.09)*4),() => card(second,0,0,side,sun));
      fade(progress,()=>words(`= ${step.number}`,left+254,top,210,57,ink,MONO));
    });
  }
  function sort(step,phase) {
    const count = step.values.length, stride = Math.min(248,1340/count);
    const position = index => 1070+(index-(count-1)/2)*stride;
    const progress = clamp((phase-.04)/.78)*count;
    const active = Math.min(Math.floor(progress),count-1);
    underline(step.label || '从小到大排好',960,296,1570,49,phase);
    words('原顺序',228,436,209,43,slate);
    words('排好后',228,699,209,43,green);
    step.values.forEach((value,index) => {
      const moving = step.order[active] === index && progress<count;
      const left = position(index);
      card(value,left,428,132,moving ? sun : cream);
      words(`${index+1} 号`,left,536,stride-10,32,slate);
    });
    step.order.forEach((source,index) => {
      const left = position(index), amount = clamp(progress-index);
      box(left-66,628,132,132,19,'#F7EBD1','#D8C28E',3);
      if (amount<=0) return;
      if (index===active && progress<count) arrow(position(source),562,left,616,green,7);
      fade(eo(amount),() => {
        card(step.values[source],left,694-18*(1-amount),132,[pink,blue,sun,mint][source%4]);
        words(`${source+1} 号`,left,803,stride-10,32,green);
      });
    });
  }
  function cards(step,phase) {
    const count = step.values.length;
    const stride = Math.min(305,1630/count), side = Math.min(193,stride*.77);
    underline(step.label || '观察这些数据',960,306,1640,53,phase);
    step.values.forEach((value,index) => {
      const focus = step.focus?.includes(index);
      const wave = Math.sin(Math.PI*clamp((phase-.48*index/count)*2.5));
      const left = 960+(index-(count-1)/2)*stride, top = 551-24*wave;
      card(value,left,top,side,focus ? mint : cream,focus ? green : ink);
      if (focus) arrow(left,top+side/2+87+7*Math.cos(t*5),left,top+side/2+23,green,9);
    });
  }
  function range(step,phase) {
    const {values,low,high,after,answer,probes} = step;
    const stride = Math.min(265,1380/(values.length+1)), side = Math.min(166,stride*.75);
    const place = index => 1128+(index-values.length/2)*stride;
    const marks = [...probes,after];
    const progress = clamp(phase/.43)*(marks.length-1), probe = Math.floor(progress);
    const position = lerp(marks[probe],marks[Math.min(probe+1,marks.length-1)],eio(progress-probe));
    const retreat = after ? eio(clamp((phase-.49)/.18)) : 0;
    const cursor = place(position-retreat);
    const candidate = values[after-1], valid = after>0 && candidate>=low;
    words('查询区间',258,357,287,45,slate);
    chip(`[${low}, ${high}]`,258,473,317,102,sun,50);
    if (phase>.76) chip(`输出  ${answer}`,258,639,317,104,valid ? mint : pink,48,valid ? green : red);
    else words('?',258,641,180,83,red,MONO);
    const top = 535;
    values.forEach((value,index) => {
      const picked = index===after-1 && phase>=.66;
      const outside = (index>=after && phase>.4) || (value<low && phase>.76);
      const fill = outside ? pink : picked ? mint : position===index && phase<.42 ? sun : cream;
      card(value,place(index),top,side,fill);
    });
    for (let vertical=460; vertical<620; vertical+=22) box(place(values.length),vertical,5,12,2,slate);
    words('表尾',place(values.length),673,154,36,slate);
    const note = phase<.43 ? '二分查找' : !after ? '无前项' : phase<.49 ? '右界' : phase<.67 ? '退一格' : '候选';
    words(note,cursor,321,231,43,green);
    arrow(cursor,364+6*Math.sin(5*t),cursor,425,green,10);
    let message = `找第一个大于 ${high} 的位置`;
    if (phase>.39) message = after===values.length ? `没有数大于 ${high}，先到表尾` : `第一个大于 ${high} 的数是 ${values[after]}`;
    if (phase>.56) message = after ? `退一格，得到 ${candidate}` : '第一个数就超过右端，不能再退';
    if (phase>.76) message = valid ? `${low} ≤ ${candidate} ≤ ${high}，符合区间` : after ? `${candidate} < ${low}，前面的数也不行` : '所有数都超过右端，无解';
    underline(message,960,772,1560,52,phase,!valid && phase>.76 ? red : ink);
  }
  function grid(step,phase) {
    const cols = Array.from(step.rows[0]).length;
    const size = Math.min(121,493/step.rows.length,1190/cols);
    const cell = ([row,col]) => [960+(col-(cols+1)/2)*size,597+(row-(step.rows.length+1)/2)*size];
    underline(step.label || '沿格子走一走',960,302,1480,48,phase);
    const index = clamp(phase/.82)*(step.path.length-1), current = Math.floor(index);
    const visited = new Set(step.path.slice(0,current+1).map(point=>point.join(',')));
    step.rows.forEach((row,vertical) => Array.from(row).forEach((value,horizontal) => {
      const point = [vertical+1,horizontal+1], [left,top] = cell(point);
      const fill = value==='#' ? ink : visited.has(point.join(',')) ? mint : cream;
      box(left-size*.46,top-size*.46,size*.92,size*.92,14,fill,ink,4);
      if (!['#','.'].includes(value)) words(value,left,top,size*.7,43);
    }));
    const start = cell(step.path[current]), end = cell(step.path[Math.min(current+1,step.path.length-1)]);
    const center = start.map((coord,axis)=>lerp(coord,end[axis],eio(index-current)));
    const [row,col] = step.path[current];
    const plain = Array.from(step.rows[row-1])[col-1] === '.';
    cookie(center[0]+(plain ? 0 : size*.31),center[1]-(plain ? 0 : size*.31),size*(plain ? .33 : .15),false,0);
  }
  function code(step,phase) {
    const [first,last] = step.lines;
    const rows = CODE.slice(first-1,last);
    const indent = Math.min(...rows.filter(line=>line.trim()).map(line=>line.search(/\S/)));
    const height = rows.length*87+114, top = 582-height/2;
    underline(step.label || '对照原代码',960,314,1540,50,phase);
    box(131,top,1658,height,35,ink);
    [peach,sun,mint].forEach((color,index) => dot(186+index*37,top+40,10,color));
    words(SB.lang==='python' ? 'Python' : 'C++',1660,top+40,165,30,cream,MONO);
    rows.forEach((value,index) => {
      const line = value.slice(indent), ypos = top+121+87*index;
      const active = Math.min(rows.length-1,Math.floor(phase*rows.length)) === index;
      if (active) box(156,ypos-36,1608,73,14,'#354F68');
      words(first+index,224,ypos,91,33,active ? sun : blue,MONO);
      fitTxt(line,309,ypos,1409,{ size:46,align:'left',font:MONO,color:active ? '#FFE28E' : cream });
    });
  }
  function recap(step,phase) {
    presenter(410,559,530,true);
    star(612,357,27,sun);
    step.points.forEach((message,index) => {
      const top = 559+(index-(step.points.length-1)/2)*166;
      const progress = clamp((phase-.5*index/step.points.length)*4);
      dot(778,top,49,progress>.12 ? mint : cream,ink,5);
      words(index+1,778,top,75,49,ink,MONO);
      const width = Math.min(875,tw(message,{size:51,font}));
      box(879,top+18,width*eo(progress),20,7,sun);
      fitTxt(message,878,top,883,{size:51,align:'left',font,color:ink});
    });
  }
  const kit = { words,chip,card,dot,underline,ink,cream,mint,green,red,peach,pink,sun,blue,slate,font };
  const painters = { ask, group, pairs, cards, sort, range, grid, code, recap, ...SequenceViews, ...GraphViews };
  function draw() {
    const index = stepAt(), cue = cues[index], clock = TL.steps[index];
    const phase = clamp((t-clock.s)/Math.max(.05,clock.e-clock.s));
    background(cue);
    painters[cue.step.view](cue.step,phase,kit);
    subtitleLine(clock.text);
  }
  return { load, draw };
})();
