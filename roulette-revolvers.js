// Локальная ось X направлена вдоль ствола. Детали отрисованы от дальнего края к ближнему.
function drawGun(canvas, risk, recoil, rotation, loaded, angle, sway) {
  const c = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  c.clearRect(0,0,w,h);
  c.save();
  c.translate(w * (risk ? .38 : .62), h * .855 + sway * w/340);
  c.scale((risk ? -1 : 1)*w/340,w/340);
  c.rotate(-angle - recoil * (risk ? .22 : .12));
  c.translate(-recoil * (risk ? 23 : 15), 0);
  const gold = risk ? '#ffba47' : '#6de9ff';
  const bevel = risk ? '#a77132' : '#578aa6';
  const edge = '#0a0814';
  const tilt = .49 + recoil*.23;
  const project = ([x,y,z]) => {
    const k = 500 / (500 + x * .7 - z * .71);
    return [(x*.71 + .7*z)*k, (y + tilt*(z - x*.5))*k];
  };
  function face(points, paint, outline = edge, line = 1.3) {
    c.beginPath();
    for (const point of points) c.lineTo(...project(point));
    c.closePath();
    c.fillStyle = paint;
    c.fill();
    if (outline) { c.strokeStyle = outline; c.lineWidth = line; c.stroke(); }
  }
  function finish(y, height, colors) {
    const grad = c.createLinearGradient(0,y,0,y+height);
    colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));
    return grad;
  }
  const steel = finish(-58,72,risk
    ? ['#fff2b7','#d69744','#613424','#351e25','#e1a553','#714223','#1e1222']
    : ['#dcfcff','#819fbf','#343751','#171532','#8195ac','#444159','#1a1827']);
  // Боковая и верхняя фаски объёмных деталей.
  function part(path, depth, paint, top = '#bbc1d4', rim = '#292237') {
    const layer = z => path.map(([x,y])=>[x,y,z]);
    const front = layer(depth), back = layer(-depth);
    for (let i=0;i<path.length;i++) {
      const j = (i+1)%path.length;
      const dx = path[j][0]-path[i][0], dy = path[j][1]-path[i][1];
      if (dx*tilt > dy*.57) face([back[i],back[j],front[j],front[i]],dx>0 ? top : rim,edge,1);
    }
    face(front,paint,edge,2);
  }
  function rect(x,y,width,height,z,color) {
    face([[x,y,z],[x+width,y,z],[x+width,y+height,z],[x,y+height,z]],color,null);
  }
  function pin(x,y,z,r,color) {
    c.beginPath(); c.arc(...project([x,y,z]),r,0,Math.PI*2); c.fillStyle=color; c.fill();
    c.lineWidth = 1.6; c.strokeStyle = edge; c.stroke();
  }
  // Спуск, скоба, курок и фигурная рукоять с накладкой.
  c.beginPath();
  c.ellipse(20,19,33,23,0,0,Math.PI*2);
  c.strokeStyle=edge; c.lineWidth=10; c.stroke(); c.strokeStyle=bevel;c.lineWidth=5;c.stroke();
  part([[16,4],[30,4],[22,22],[31,29],[17,25],[13,21]],4,gold);
  part([[-46,-22],[-65,-49],[-58,-52],[-31,-34],[-22,-7]],7,steel);
  part([[-43,-10],[3,3],[-13,39],[-14,87],[-6,98],[-12,109],[-71,102],[-74,94],[-61,76],[-53,23]],16,steel);
  part([[-40,9],[-6,16],[-20,43],[-19,96],[-66,91],[-58,75],[-49,29]],18,
    finish(0,100,risk ? ['#49141c','#b44b25','#542022','#802f1e'] : ['#102535','#346580','#152b40','#213c51']));
  for(let i=0;i<9;i++) rect(-46-i*1.35,37+i*6,24+i*1.45,2,18.3,'#140d1e99');
  pin(-33,25,19,5,gold);
  pin(-41,84,19,4,gold);
  // Гранёный ствол, прицельная планка и подствольный экстрактор.
  const length = risk ? 257 : 231;
  part([[58,-43],[length,-43],[length,-16],[length-13,-8],[82,-8],[68,1]],14,steel);
  part([[69,-54],[length-23,-54],[length-15,-65],[length-8,-65],[length-8,-54],[length,-54],[length,-42],[69,-42]],8,bevel,'#fff5cd');
  rect(95,-48,length-104,3,14.2,gold);
  rect(99,-20,length-117,4,14.2,'#0e0a1a');
  part([[length-10,-50],[length+2,-50],[length+2,-12],[length-10,-12]],16,steel);
  for (let i=0;i<5;i++) rect(105+i*17,-36,12,8,14.3,edge);
  part([[-48,-35],[-29,-49],[77,-49],[96,-18],[82,15],[9,21],[-48,3]],20,steel);
  rect(-22,9,92,3,21,gold);
  pin(-33,-17,21,6,bevel);
  // Освещение граней цилиндра зависит от угла барабана.
  const radius = risk ? 32 : 29;
  const ring = (x,a,r) => [x,-18 + Math.sin(a)*r,Math.cos(a)*r];
  function drum(x,len,r,ribbed) {
    for(let i=0;i<36;i++) {
      const a=i*Math.PI/18-Math.PI/2, b=a+Math.PI/18;
      const flute = ribbed && Math.cos(6*(a+rotation)) > .2;
      const light = Math.max(0,Math.cos(a+1.04));
      const level = Math.round(30 + light*(flute?17:90) + Math.pow(light,19)*(flute?0:96));
      const color = risk ? 'rgb('+level+','+level*.81+','+(level*.7+12)+')' : 'rgb('+level*.8+','+level+','+Math.min(255,level+22)+')';
      face([ring(x,a,r),ring(x+len,a,r),ring(x+len,b,r),ring(x,b,r)],ribbed ? color : steel,null);
    }
  }
  drum(-15,92,radius+1,false);
  drum(-6,73,radius,true);
  for (const x of [-11,68]) {
    const strip = Array.from({length:16}, (_,i)=>i*Math.PI/16-Math.PI/2);
    face([...strip.map(a=>ring(x,a,radius+2)), ...strip.reverse().map(a=>ring(x+3,a,radius+2))], gold, edge, .8);
  }
  for (let i=0;i<6;i++) {
    const a=rotation + i*Math.PI/3;
    if (Math.cos(a) < .22) continue;
    const slot = [[11,-.14],[50,-.14],[57,0],[50,.14],[11,.14],[6,0]];
    face(slot.map(([x,offset])=>ring(x,a+offset,radius+.4)), '#100e20',bevel,1.3);
    pin(62, -18+Math.sin(a)*radius,Math.cos(a)*radius,2,gold);
  }
  // Задний торец и донца шести патронов видны со стороны игрока.
  const circle = (y,z,r,paint) => face(Array.from({length:24},(_,i)=>{
    const a=i*Math.PI/12;return [-16,-18+y+r*Math.sin(a),z+r*Math.cos(a)];
  }),paint,edge);
  const pixel = xyz => c.getTransform().transformPoint(new DOMPoint(...project(xyz)));
  const holes = [];
  circle(0,0,radius,steel);
  for(let i=0;i<6;i++) {
    const a=rotation + i*Math.PI/3;
    const y=Math.sin(a)*radius*.67, z=Math.cos(a)*radius*.67;
    holes.push(pixel([-16,-18+y,z]));
    circle(y,z,radius*.246, i < loaded ? bevel : edge);
    if (i < loaded) circle(y,z,radius*.137,gold);
  }
  circle(0,0,6,edge);
  circle(0,0,3,gold);
  part([[-53,-35],[-47,-43],[-24,-37],[-20,-2],[-29,13],[-50,3]],16,steel);
  pin(-35,-16,17,5,gold);
  const muzzle = pixel([length,-34,0]);
  const breech = pixel([25,-18,0]);
  c.restore();
  return { muzzle, breech, holes };
}

export function mountRevolvers(el, reducedMotion, change) {
  const guns = {};
  const rack = el('div', {class:'rr-rack'});
  document.body.append(rack);
  const cylinder = el('div', {class:'rr-cylinder', role:'group', 'aria-label':'Барабан правого револьвера', hidden:true});
  rack.append(cylinder);
  const field = document.querySelector('.board-wrap');
  const align = () => {
    const rect = field.getBoundingClientRect();
    rack.style.left = rect.left + rect.width / 2 + 'px';
    rack.style.setProperty('--rr-width', Math.round(rect.width * .93) + 'px');
    field.style.setProperty('--rr-top', Math.round(rect.top + window.scrollY) + 'px');
    for (const gun of Object.values(guns)) {
      const box = gun.button.getBoundingClientRect();
      gun.cx = box.left + box.width * (gun.risk ? .38 : .62);
      gun.cy = box.top + box.height * .855;
    }
  };
  const observer = new ResizeObserver(align);
  observer.observe(rack);
  observer.observe(field);
  observer.observe(document.querySelector('.layout'));
  observer.observe(document.querySelector('.topbar'));
  const rest = .79;
  let frame, lastFrame = 0, active = false;
  function aimAt(gun, x, y) {
    const {cx, cy} = gun;
    const dx = (x - cx) * (gun.risk ? -1 : 1);
    // В проекции модели ствол уже наклонён примерно на полрадиана.
    const bearing = Math.atan2(Math.max(1,cy - y), dx);
    gun.goal = Math.max(.3, Math.min(1.33, bearing - .49));
  }
  function follow(e) {
    if (!active || reducedMotion()) return;
    for (const gun of Object.values(guns)) aimAt(gun,e.clientX,e.clientY);
  }
  function relax() {
    for (const gun of Object.values(guns)) gun.goal = rest;
  }
  const scope = new AbortController();
  window.addEventListener('pointermove', follow, {signal:scope.signal});
  window.addEventListener('blur', relax, {signal:scope.signal});
  document.documentElement.addEventListener('pointerleave', relax, {signal:scope.signal});
  function makeGun(side) {
    const risk = side === 'right';
    const canvas = el('canvas',{width:680,height:710,class:'rr-body','aria-hidden':'true'});
    const button = el('button',{class:'rr-gun '+(risk?'rr-boss':'rr-queue'),type:'button',
      title:risk?'Револьвер рулетки':'Обычные выстрелы из очереди', onclick:()=>change(risk)},
      el('b'),canvas);
    rack.append(button);
    const gun = {canvas,button,risk,angle:rest,goal:rest,spin:0,start:-Infinity,loaded:risk ? 0 : 6};
    guns[side] = gun;
    return button;
  }
  const normal = makeGun('left'), risk = makeGun('right');
  align();
  function draw(now) {
    const idle = active && !reducedMotion() && !normal.disabled;
    const dt = Math.max(0, now - lastFrame);
    let repeat = idle;
    lastFrame = now;
    for(const gun of Object.values(guns)){
      const elapsed = now-gun.start;
      // Короткий двойной толчок у очереди, тяжёлая отдача с медленным возвратом у рулетки.
      const length = gun.risk ? 490 : 315;
      const t = Math.min(1,elapsed/length);
      const kick = gun.turn > Math.PI ? 0 : gun.risk
        ? Math.sin(Math.min(1,t*3.4)*Math.PI)*.9 + .2*Math.sin(t*Math.PI)
        : Math.exp(-6*t)*Math.sin(t*13);
      const spin = gun.spin - Math.pow(1-t,3)*(gun.turn ?? Math.PI/3);
      // При зарядке держим патронник неподвижно, чтобы патроны попали в гнёзда.
      const phase = now * (gun.risk ? .00225 : .0027) + (gun.risk ? 1.5 : 0);
      const sway = idle ? Math.sin(phase) * 3.2 : 0;
      const tilt = idle ? Math.sin(phase * .73) * .017 : 0;
      gun.angle += (gun.goal - gun.angle) * (1 - Math.exp(-dt / 85));
      // Наведение и дыхание двигают готовый холст. Геометрия меняется при зарядке и отдаче.
      const moving = t < 1;
      if (moving || gun.wasMoving || !gun.points || gun.painted !== gun.loaded) {
        gun.points = drawGun(gun.canvas,gun.risk,kick,spin,gun.loaded,
          moving ? gun.angle + tilt : rest, moving ? sway : 0);
        gun.painted = gun.loaded;
        gun.wasMoving = moving;
      }
      const rotation = (gun.angle + tilt - rest) * (gun.risk ? 1 : -1);
      gun.canvas.style.transform = moving || !idle ? ''
        : `translateY(${sway * 100 / 355}%) rotate(${rotation}rad)`;
      if (moving) repeat = true;
    }
    frame = repeat ? requestAnimationFrame(draw) : null;
  }
  function screenPoint(gun, point) {
    const box = gun.canvas.getBoundingClientRect();
    return {x:box.left + point.x * box.width / gun.canvas.width, y:box.top + point.y * box.height / gun.canvas.height};
  }
  function redraw() {
    cancelAnimationFrame(frame);
    draw(performance.now());
  }
  function fire(side,target) {
    const gun = guns[side];
    const rect = target.getBoundingClientRect();
    aimAt(gun, rect.x + rect.width/2, rect.y + rect.height/2);
    gun.angle = gun.goal;
    gun.start=performance.now();
    gun.turn = Math.PI/3;
    gun.spin += gun.turn;
    if (frame) cancelAnimationFrame(frame);
    draw(gun.start);
    const muzzle = screenPoint(gun,gun.points.muzzle);
    const breech = screenPoint(gun,gun.points.breech);
    return {...muzzle, breechX:breech.x, breechY:breech.y};
  }
  redraw();
  return {
    normal, risk, fire, cylinder,
    ready() {
      active = true;
      redraw();
    },
    chambers() { return guns.right.points.holes.map(point => screenPoint(guns.right,point)); },
    seat(n) {
      guns.right.loaded = n;
      redraw();
    },
    turn() {
      if (reducedMotion()) return;
      guns.right.turn = Math.PI * 2;
      guns.right.spin += guns.right.turn;
      guns.right.start = performance.now();
      redraw();
    },
    remove() {
      scope.abort();
      observer.disconnect();
      field.style.removeProperty('--rr-top');
      cancelAnimationFrame(frame);
      rack.remove();
    },
  };
}
