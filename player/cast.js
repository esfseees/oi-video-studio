const Cast = (() => {
  const navy = '#203149', paper = '#FFFEF4', gold = '#FFD264', peach = '#FF997D';
  function line(points, color = navy, width = 7) {
    ctx.beginPath();
    for (const point of points) ctx.lineTo(...point);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  }
  function polygon(points, color, width = 6) {
    ctx.beginPath();
    for (const point of points) ctx.lineTo(...point);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    if (width) { ctx.strokeStyle = navy; ctx.lineWidth = width; ctx.stroke(); }
  }
  function oval(left, top, wide, high, color, width = 6) {
    ctx.beginPath(); ctx.ellipse(left,top,wide,high,0,0,Math.PI*2);
    ctx.fillStyle = color; ctx.fill();
    if (width) { ctx.strokeStyle = navy; ctx.lineWidth = width; ctx.stroke(); }
  }
  function badge(hero, left, top, radius) {
    oval(left,top,radius,radius,paper,4);
    fitTxt(hero.badge,left,top+1,radius*1.48,{font:PLAIN, size:radius*1.18, color:navy});
  }
  function art(shapes, radius) {
    ctx.save();
    ctx.scale(radius/50,radius/50);
    ctx.beginPath(); ctx.rect(-50,-50,100,100); ctx.clip();
    for (const mark of shapes) {
      if (mark.shape === 'circle') oval(mark.x,mark.y,mark.r,mark.r,mark.fill,1.7);
      else polygon(mark.points,mark.fill,1.7);
    }
    ctx.restore();
  }
  function leaf() {
    ctx.beginPath(); ctx.moveTo(-27,20); ctx.quadraticCurveTo(-39,-22,30,-32);
    ctx.quadraticCurveTo(38,22,-27,20); ctx.fillStyle='#73D38D'; ctx.fill();
    ctx.lineWidth=5; ctx.strokeStyle=navy; ctx.stroke();
    line([[-30,26],[12,-13]],navy,4);
  }
  function prop(hero) {
    const { prop, art:shapes, color, accent } = hero;
    if (prop === 'badge' && shapes.length) return art(shapes,52);
    if (prop === 'apple') {
      oval(0,2,40,37,'#FA6857');
      line([[0,-27],[-4,-48]],navy,7);
      oval(12,-44,15,8,'#85D385',4); oval(-15,-9,6,10,paper,0);
    } else if (prop === 'leaf') {
      leaf();
    } else if (prop === 'compass') {
      oval(0,-40,10,11,gold,5);
      oval(0,0,41,41,gold); oval(0,0,31,31,paper,4);
      polygon([[-16,22],[-10,-5],[15,-23],[9,7]],peach,4);
      oval(0,0,5,5,navy,0);
    } else if (prop === 'star' || prop === 'wand') {
      if (prop === 'wand') line([[0,72],[0,18]],navy,10);
      polygon(Array.from({length:10},(_,index) => {
        const radius = index%2 ? 22 : 46, angle = (index-2.5)*Math.PI/5;
        return [Math.cos(angle)*radius,Math.sin(angle)*radius];
      }), gold,5);
    } else if (prop === 'spoon') {
      line([[0,-6],[0,88]],navy,18); line([[0,-6],[0,88]],'#DB884A',8);
      oval(0,-16,26,39,'#DB884A'); oval(-2,-19,15,24,'#FFC484',0);
    } else if (prop === 'bottle') {
      box(-17,-52,34,20,6,color,navy,5); box(-30,-33,60,83,16,paper,navy,6);
      box(-23,-2,46,44,10,'#60C6F2'); box(-15,4,8,25,4,paper);
    } else if (prop === 'ball') {
      oval(0,0,39,39,'#FF9D54');
      line([[-36,0],[36,0]],navy,4); line([[0,-36],[0,36]],navy,4);
      for (const sign of [-1,1]) line([[sign*22,-31],[sign*13,0],[sign*22,31]],navy,4);
    } else if (prop === 'book') {
      box(-35,-44,70,88,9,color,navy,6); box(-32,24,64,13,5,paper,navy,3);
      line([[-19,-42],[-19,20]],navy,4); box(-8,-25,34,18,4,accent);
    } else if (prop === 'pencil') {
      box(-14,-32,28,112,6,gold,navy,5);
      polygon([[-14,-31],[0,-66],[14,-31]],'#FFE0BD',5);
      box(-14,56,28,23,4,peach,navy,4);
    } else if (prop === 'box') {
      box(-42,-31,84,73,7,'#EBC187',navy,6);
      box(-11,-31,22,31,1,'#FFE8AE',navy,3);
      line([[-29,25],[-10,25]],navy,4);
    } else badge(hero,0,0,37);
  }
  function hat(hero) {
    const { hat, color, accent } = hero;
    if (hat === 'chef') {
      for (const [left,top] of [[-55,-75],[55,-75],[0,-91]]) oval(left,top,44,40,paper);
      box(-73,-81,146,54,17,paper); box(-90,-62,180,32,13,paper,navy,6);
    } else if (hat === 'helmet') {
      for (const side of [-1,1]) box(side*121-18,-18,36,63,16,accent,navy,6);
      box(-78,-91,156,38,18,paper,navy,6);
      box(-44,-82,88,17,8,color);
    } else if (hat === 'crown') {
      polygon([[-66,-52],[-82,-112],[-35,-84],[0,-129],[35,-84],[82,-112],[66,-52]],gold);
      oval(0,-78,10,11,peach,3);
    } else if (hat === 'leaf') {
      ctx.save(); ctx.translate(22,-106); ctx.scale(1.3,1.3); leaf(); ctx.restore();
    } else if (hat === 'graduate') {
      polygon([[-117,-82],[0,-123],[117,-82],[0,-43]],color);
      line([[82,-73],[89,-28]],gold,7); oval(89,-26,9,12,gold,4);
    } else if (hat === 'cap' || hat === 'explorer' || hat === 'visor') {
      const explorer = hat === 'explorer';
      if (hat !== 'visor') {
        box(-86,-107,172,67,32,explorer ? '#E9BE77' : color,navy,6);
        oval(0,-107,12,7,accent,4);
      }
      box(explorer ? -125 : -95,-66,explorer ? 250 : 217,29,13,explorer ? '#FFDF96' : accent,navy,6);
      badge(hero,0,-59,21);
    }
  }
  function head(hero, blink, talking, happy) {
    const { kind, color, accent } = hero;
    const robot = kind === 'robot', human = kind === 'human', custom = kind === 'custom';
    const fur = {fox:'#F79951',cat:'#FFC880',bear:'#D8915F',rabbit:'#FFF8E4',owl:'#BF8D76'}[kind] || accent;
    for (const side of [-1,1]) {
      ctx.save(); ctx.scale(side,1);
      if (kind === 'rabbit') {
        ctx.save(); ctx.translate(61,-86); ctx.rotate(.23);
        oval(0,0,28,66,paper); oval(0,-10,12,41,'#FFBEBA',0); ctx.restore();
      } else if (kind==='bear') {
        oval(88,-63,37,37,fur); oval(88,-63,22,22,'#FFCC9A',0);
      } else if (['cat','fox','owl'].includes(kind)) {
        polygon([[40,-56],[110,-111],[112,3]],fur,7);
        polygon([[65,-48],[98,-85],[98,-31]],peach,0);
      } else if (human) oval(108,23,24,27,'#FFCE9B',6);
      ctx.restore();
    }
    if (robot && hero.hat!=='helmet') {
      line([[0,-63],[0,-114]],navy,8); oval(0,-118,14,14,accent,5);
    }
    if (hero.hat==='helmet') oval(0,6,131,110,'#AFE2F0',7);
    if (custom) {
      art(hero.art,119);
      oval(0,19,84,54,'#FFF8E1',5);
    } else if (robot) {
      box(-114,-75,228,177,59,paper,navy,7); box(-96,-45,192,119,43,navy);
      box(-79,-31,72,7,4,'#4A637D');
    } else if (human) {
      oval(0,-3,116,105,'#51392F',7); oval(0,14,105,88,'#FFD0A1',5);
      polygon([[-99,-22],[-77,-74],[-5,-92],[78,-66],[99,-16],[51,-43],[20,-20],[26,-47],[-45,-16],[-32,-47]],'#51392F',4);
    } else {
      oval(0,5,115,97,fur,7);
      if (kind==='fox' || kind==='bear') oval(0,48,67,43,'#FFF3D5',0);
      if (kind==='owl') for (const sign of [-1,1]) oval(44*sign,9,47,50,'#FFF5CD',4);
      if (kind==='cat') for (const sign of [-1,1]) {
        line([[sign*77,37],[sign*128,27]],navy,5);
        line([[sign*78,47],[sign*125,54]],navy,5);
      }
    }
    hat(hero);
    const faceInk = robot ? '#9AFAF2' : navy;
    for (const side of [-1,1]) {
      const left = side*43;
      if (blink || (happy && !talking)) {
        ctx.beginPath(); ctx.moveTo(left-13,15); ctx.quadraticCurveTo(left,-5,left+13,15);
        ctx.strokeStyle=faceInk; ctx.lineWidth=7; ctx.stroke();
      } else {
        oval(left,10,13,18,faceInk,0); oval(left+4,3,4.4,5,robot ? navy : paper,0);
      }
      oval(side*(custom ? 59 : 66),37,12,7,'#F58C78',0);
    }
    if (talking) {
      oval(0,46,16,12,robot ? faceInk : '#9C3A46',robot ? 0 : 4);
      if (!robot) oval(0,50,9,4,peach,0);
    } else {
      ctx.beginPath(); ctx.moveTo(-15,42); ctx.quadraticCurveTo(0,57,15,42);
      ctx.strokeStyle=faceInk; ctx.lineWidth=5; ctx.stroke();
    }
  }
  function draw(hero, left, top, height, time, speaking, happy) {
    ctx.save(); ctx.translate(left,top+height*.009*Math.sin(3.3*time)); ctx.scale(height/448,height/448);
    ctx.lineJoin='round'; ctx.lineCap='round';
    oval(0,192,115,12,'#59483224',0);
    for (const side of [-1,1]) {
      box(42*side-21,134,42,58,18,navy);
      box(45*side-34,158,68,34,15,hero.accent,navy,6);
    }
    const swing = 7*Math.sin(time*3.4);
    for (const [side,end] of [[-1,104],[1,68+swing]]) {
      const arm = [[side*57,72],[side*94,105],[side*116,end]];
      line(arm,navy,43); line(arm,hero.color,31);
    }
    box(-77,29,154,124,43,hero.color,navy,7);
    polygon([[-66,45],[0,83],[66,45]],hero.accent,5);
    if (hero.art.length && hero.kind!=='custom' && hero.prop!=='badge') {
      ctx.save(); ctx.translate(0,110); art(hero.art,31); ctx.restore();
    } else badge(hero,0,110,27);
    oval(-116,101,23,22,paper);
    ctx.save(); ctx.translate(145,39+swing); ctx.rotate(.14+.07*Math.sin(time*2.4)); prop(hero); ctx.restore();
    oval(115,70+swing,22,21,paper);
    ctx.save(); ctx.translate(0,-55); ctx.rotate(.028*Math.sin(time*2.1));
    head(hero,(time+.42)%3.1<.115,speaking,happy);
    ctx.restore(); ctx.restore();
  }
  return {draw};
})();
