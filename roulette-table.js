// Состав заряда виден всегда. Место очередного патрона выбирает движок при выстреле.
const glyph = (gun, n) => n ? (gun.id === 'card' ? '×' : '+') + n : '☠';
const instruction = { card: 'по челу', house: 'по домику', combo: 'по комбо', ball: 'по шару' };

function revolver(key) {
  const metal = 'url(#steel-' + key + ')';
  const trim = key === 'left' ? '#78eaff' : '#ffc661';
  return `<svg viewBox="0 0 210 128" aria-hidden="true">
    <defs>
      <linearGradient id="steel-${key}" x2="0" y2="1">
        <stop stop-color="#f6efff"/><stop offset=".18" stop-color="#a9adc6"/><stop offset=".42" stop-color="#575871"/>
        <stop offset=".55" stop-color="#252136"/><stop offset="1" stop-color="#747387"/>
      </linearGradient>
      <linearGradient id="wood-${key}" x2="1" y2=".3">
        <stop stop-color="#311724"/><stop offset=".5" stop-color="#ac5341"/><stop offset="1" stop-color="#472133"/>
      </linearGradient>
    </defs>
    <g stroke="#100c1e" stroke-width="4" stroke-linejoin="round" fill="${metal}">
      <path d="M37 45Q14 32 19 13L36 24 48 25 85 17 177 17 182 8 191 8 192 17 204 17 204 43 112 43 92 66 64 66 48 59 42 79 25 64Z"/>
      <path d="M52 56H93C98 95 39 85 52 56Z" fill="none" stroke="#afa7b0" stroke-width="6"/>
      <path d="M70 53Q63 70 80 74Q57 76 59 53Z" fill="${trim}" stroke-width="2"/>
      <path d="M28 42Q3 64 7 110L3 118Q12 126 43 122L48 108Q42 91 61 63L49 46Z"/>
      <path fill="url(#wood-${key})" d="M28 52Q14 66 13 111L37 114Q37 84 54 62Z"/>
      <path d="M48 20H100V55H48Z" rx="6" fill="${metal}"/>
      <path d="M56 31H92M56 44H92" stroke-linecap="round" stroke-width="7"/>
      <path d="M106 27H204M118 39H192" stroke-width="3"/>
      <path d="M44 21L104 16 107 21H44Z" fill="${trim}" stroke="none"/>
      <circle cx="32" cy="82" r="8" fill="${trim}"/><circle cx="32" cy="82" r="3" fill="#302030"/>
      <path d="M112 20H173" stroke="${trim}" stroke-width="3"/>
    </g></svg>`;
}

export function createRouletteTable(el, reducedMotion, onChange) {
  let current, dialog, panel, selected, charging, busy, signature;
  const targets = new Set();
  function reset() {
    dialog?.remove();
    dialog = panel = current = selected = charging = busy = null;
    signature = '';
    for (const tile of targets) tile.classList.remove('rr-mark');
    targets.clear();
  }
  function load(gun) {
    const bullets = gun.ammo.map(value => el('div', { class: 'rr-round' + (value ? '' : ' fatal') },
      el('i', {}, el('b', {}, glyph(gun, value))), el('span', {}, value ? gun.benefit(value) : gun.risk)));
    const tray = el('div', { class: 'rr-tray' }, bullets);
    const button = el('button', { type:'button', class:'btn primary', onclick: async () => {
      button.disabled = true;
      const overlay = dialog;
      const holes = panel.querySelectorAll('.rr-hole');
      if (!reducedMotion()) {
        const flights = bullets.map((bullet, i) => {
          const start = bullet.firstChild.getBoundingClientRect();
          const end = holes[i].getBoundingClientRect();
          const dx = end.x + end.width / 2 - start.x - start.width / 2;
          const dy = end.y + end.height / 2 - start.y - start.height / 2;
          return bullet.animate([{ transform:'translate(0,0)' }, { transform:'translate(' + dx + 'px,' + dy + 'px) scale(.38)', opacity:0 }],
            { duration:380, delay:i*100, easing:'ease-in', fill:'forwards' }).finished;
        });
        overlay.classList.add('loading');
        holes.forEach((hole,i)=>hole.style.animationDelay = (320 + i*100) + 'ms');
        panel.classList.add('charging');
        await Promise.allSettled(flights);
        if (dialog !== overlay) return;
        panel.querySelector('.rr-cylinder').animate([{transform:'rotate(0deg)'},{transform:'rotate(720deg)'}], {duration:540,easing:'ease-out'});
        await new Promise(done=>setTimeout(done,540));
      }
      if (dialog !== overlay) return;
      overlay.remove();
      dialog = null;
      charging = null;
      panel.classList.remove('charging','empty');
      panel.classList.add('ready');
      onChange();
    } }, 'Продолжить');
    dialog = el('dialog', { class:'rr-intro', 'aria-label':'Зарядка револьвера', oncancel:e=>e.preventDefault() },
      el('strong', {}, 'РУССКАЯ РУЛЕТКА'), el('h2', {}, gun.legend), tray,
      el('p', {}, 'Порядок случайный. Можно пропустить выстрел.'), button);
    document.body.append(dialog);
    dialog.showModal();
  }
  function table(game, gun, launch, portrait) {
    if (gun !== current) {
      reset();
      charging = current = gun;
      panel = el('section', { class:'rr-table empty' },
        el('div', { class:'rr-hint' }), el('div', { class:'rr-cylinder' }),
        el('div', { class:'rr-result', role:'status' }),
        el('div', { class:'rr-controls' }));
    }
    const key = [gun.result,gun.ammo.length,game.bullets,game.nextItem?.uid,game.allowedToRun,selected === gun].join('|');
    const controls = panel.querySelector('.rr-controls');
    if (key !== signature) {
      signature = key;
      const left = gun.ammo.length;
      const tag = gun.bad ? ' bad' : '';
      const normal = el('button',{class:'rr-gun left',title:'Обычные выстрелы из очереди',onclick:()=>{ selected=null;onChange(); }},
        el('b',{}, 'ЛКМ · ' + game.bullets),el('span',{class:'rr-body',html:revolver('left')}),
        game.nextItem ? portrait(game.nextItem) : null);
      const risk = el('button',{class:'rr-gun rr-boss',disabled:!left,title:'Выбрать револьвер рулетки',onclick:()=>{
        selected = selected === gun ? null : gun;
        onChange();
      },'aria-pressed':String(selected===gun)},el('b',{}, 'ПКМ · ' + left + ' / 6'),el('span',{class:'rr-body',html:revolver('right')}));
      controls.replaceChildren(normal, launch, risk);
      panel.querySelector('.rr-hint').textContent = 'Крутка ' + (game.ballsTotal-game.runnersDeck.length+1) + '/3  ·  ' +
        (left ? (selected===gun ? 'Нажми ' : 'ПКМ ') + instruction[gun.id] : 'Барабан пуст');
      panel.querySelector('.rr-result').className = 'rr-result' + tag;
      const message = panel.querySelector('.rr-result');
      if (gun.result) message.textContent = gun.result;
      else message.replaceChildren(gun.legend, el('span',{class:'rr-bad'}, ' / ' + gun.risk));
      const inventory = [...gun.ammo].sort((a,b)=>b-a);
      panel.querySelector('.rr-cylinder').replaceChildren(
        ...Array.from({length:6},(_,i)=>{
          const value = inventory[i];
          const title = value == null ? 'Пусто' : value ? gun.benefit(value) : gun.risk;
          return el('span', {class:'rr-hole',style:'--a:'+i*60+'deg',title},
            value == null ? null : el('b',{class:value?'':'fatal'},glyph(gun,value)));
        }));
    }
    return panel;
  }
  function sync(game,gun,cells) {
    if (!gun) {
      if (current) reset();
      return;
    }
    if (!panel?.isConnected || gun !== current) return;
    if (charging && !dialog) load(gun);
    const next = new Set();
    if (!charging && !busy && gun.ammo.length) {
      if (gun.id === 'combo') next.add(document.querySelector('.v26-combo'));
      else if (gun.id === 'ball') {
        next.add(document.querySelector('.balls .ballico:not(.off)'));
        for (const id of ['ball','ballGhost']) {
          const node = document.getElementById(id);
          if (!node.hidden) next.add(node);
        }
      } else {
        for (const cell of game.roulette.cells.values()) {
          if (game.rouletteTarget(cell)) next.add(cells.get(cell.coord)?.el);
        }
      }
    }
    next.delete(null);
    next.delete(undefined);
    for (const tile of targets) if (!next.has(tile)) { tile.classList.remove('rr-mark'); targets.delete(tile); }
    for (const tile of next) if (!targets.has(tile)) { tile.classList.add('rr-mark'); targets.add(tile); }
  }
  function blast(side, target) {
    if (reducedMotion()) return;
    const pistol = panel?.querySelector((side === 'right' ? '.rr-boss' : '.rr-gun.left') + ' .rr-body');
    if (!pistol) return;
    const box = pistol.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const cx = box.left + box.width / 2, cy = box.top + box.height * .25;
    const bearing = Math.atan2(to.top + to.height/2 - cy, to.left + to.width/2 - cx);
    const x = cx + box.width * .47 * Math.cos(bearing);
    const y = cy + box.width * .47 * Math.sin(bearing);
    const dx = to.left + to.width / 2 - x, dy = to.top + to.height / 2 - y;
    const angle = bearing;
    const turn = angle*180/Math.PI + (side === 'right' ? (angle < 0 ? 180 : -180) : 0);
    const kick = side==='left' ? -1 : 1;
    pistol.animate([{rotate:'0deg'}, {rotate:turn+'deg',offset:.27},{rotate:(turn+kick*14)+'deg',translate: kick*9+'px 4px',offset:.38},{rotate:'0deg'}],{duration:380});
    const flash = el('div',{class:'rr-flash'});
    const line = el('div',{class:'rr-tracer'});
    const shell = el('div',{class:'rr-shell'});
    for (const obj of [flash,line,shell]) {
      obj.style.left = x+'px'; obj.style.top = y+'px';
      document.body.append(obj);
    }
    line.style.width = Math.hypot(dx,dy)+'px';
    line.style.rotate = angle+'rad';
    const animate = (obj,frames,duration,delay=90) => obj.animate(frames,{duration,delay,fill:'both'}).finished.finally(()=>obj.remove());
    animate(flash,[{transform:'scale(.1)'},{transform:'scale(1.3)',offset:.26},{transform:'scale(.6)',opacity:0}],160);
    animate(line,[{transform:'scaleX(0)'},{transform:'scaleX(1)',offset:.55},{opacity:0}],165);
    animate(shell,[{transform:'translate(0,0)'},{transform:'translate('+kick*27+'px,-42px) rotate(150deg)',offset:.38},
      {transform:'translate('+kick*55+'px,65px) rotate(470deg)',opacity:0}],480);
    target.animate([{filter:'brightness(3)'},{filter:'brightness(1)'}],{duration:300,delay:175});
    panel.querySelector('.rr-cylinder').animate([{transform:'rotate(-60deg)'},{transform:'rotate(0deg)'}],{duration:310,easing:'ease-out'});
  }
  function shoot(game,e,cells) {
    if (!current || game.rouletteBoss?.gun !== current || (!selected && e.type !== 'contextmenu')) return false;
    const tile = e.target.closest('.rr-mark');
    if (!tile && e.type !== 'contextmenu') return false;
    if (!tile && !e.target.closest('.board-wrap,.v26-combo,.balls')) return false;
    e.preventDefault();
    e.stopPropagation();
    if (!tile || busy || charging || !targets.has(tile)) return true;
    const gun = current;
    const dest = gun.aim ? [...game.roulette.cells.values()].find(c=>cells.get(c.coord)?.el===tile) : gun.id;
    const rect = tile.getBoundingClientRect();
    busy = gun;
    selected = null;
    blast('right',tile);
    setTimeout(()=>{
      if (current !== gun) return;
      if (game.fireRoulette(dest) && !reducedMotion()) {
        const label = el('div', {class:'rr-impact' + (gun.bad ? ' bad' : '')}, gun.result.split(' · ').at(-1));
        label.style.left = Math.max(90,Math.min(innerWidth - 90,rect.left + rect.width/2)) + 'px';
        label.style.top = Math.max(65,rect.top) + 'px';
        document.body.append(label);
        label.animate([{transform:'translate(-50%,0) scale(.5)'},{transform:'translate(-50%,-20px) scale(1.1)',offset:.18},
          {transform:'translate(-50%,-24px)',offset:.78},{transform:'translate(-50%,-45px)',opacity:0}],{duration:940}).finished.finally(()=>label.remove());
      }
      busy = null;
      onChange();
    },reducedMotion()?0:165);
    return true;
  }
  return {table,sync,reset,shoot,blast, get aiming(){return !!selected;},get blocked(){return !!(charging || busy);}};
}

