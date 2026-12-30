import { STATE } from './engine.js?v=c555465288';
import { mountRevolvers } from './roulette-revolvers.js?v=c555465288';

// До зарядки показываем состав. Порядок патронов выбирает движок при выстреле.
const glyph = (gun, n) => n ? (gun.id === 'card' ? '×' : '+') + n : '☠';
const instruction = { card: 'по челу', house: 'по домику', combo: 'по комбо', ball: 'по любому шару' };

export function createRouletteTable(el, reducedMotion, onChange) {
  let current, dialog, panel, selected, charging, busy, signature;
  let rig;
  const targets = new Set();
  function reset() {
    rig?.remove();
    rig = null;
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
      if (!reducedMotion()) {
        const holes = rig.chambers();
        const flights = bullets.map((bullet, i) => {
          const start = bullet.firstChild.getBoundingClientRect();
          const dx = holes[i].x - start.x - start.width / 2;
          const dy = holes[i].y - start.y - start.height / 2;
          return bullet.animate([{ transform:'translate(0,0)' }, { transform:'translate(' + dx + 'px,' + dy + 'px) scale(.38)', opacity:0 }],
            { duration:380, delay:i*100, easing:'ease-in', fill:'forwards' }).finished.then(() => {
              if (dialog === overlay) rig.seat(i + 1);
            });
        });
        overlay.classList.add('loading');
        await Promise.allSettled(flights);
        if (dialog !== overlay) return;
        rig.turn();
        await new Promise(done=>setTimeout(done,380));
      } else rig.seat(bullets.length);
      if (dialog !== overlay) return;
      overlay.remove();
      dialog = null;
      charging = null;
      panel.classList.add('ready');
      rig.cylinder.hidden = false;
      rig.ready();
      onChange();
    } }, 'Продолжить');
    dialog = el('dialog', { class:'rr-intro', 'aria-label':'Зарядка револьвера', oncancel:e=>e.preventDefault() },
      el('strong', {}, 'РУССКАЯ РУЛЕТКА'), el('h2', {}, gun.legend), tray,
      el('p', {}, 'Порядок случайный. Можно пропустить выстрел.'), button);
    document.body.append(dialog);
    dialog.showModal();
  }
  // Раскрываем только результаты состоявшихся выстрелов, по часовой стрелке.
  function showChambers(gun) {
    const drum = rig.cylinder;
    if (drum.dataset.shots === String(gun.spent.length)) return;
    drum.dataset.shots = gun.spent.length;
    drum.replaceChildren(...Array.from({ length: gun.capacity }, (_, i) => {
      const shot = gun.spent[i];
      const used = shot !== undefined;
      const effect = !used ? 'Неизвестен' : shot ? gun.benefit(shot) : gun.risk;
      const title = 'Патрон ' + (i + 1) + ' · ' + effect;
      return el('span', { class:'rr-chamber' + (used ? ' spent' : ''), style:'--angle:' + i*360/gun.capacity + 'deg',
        title, role:'img', 'aria-label':title }, el('b', {}, used ? glyph(gun,shot) : '?'));
    }));
    if (gun.spent.length && !reducedMotion()) {
      drum.children[gun.spent.length-1].firstChild.animate(
        [{scale:1.35,filter:'brightness(2)'},{scale:1,filter:'brightness(1)'}], {duration:230});
    }
  }
  function table(game, gun, launch, queueCard, portrait) {
    if (gun !== current) {
      reset();
      charging = current = gun;
      panel = el('section', { class:'rr-table' },
        el('div', { class:'rr-hint' }), el('div', { class:'rr-cards' }),
        el('div', { class:'rr-result', role:'status' }),
        el('div', { class:'rr-controls' }));
    }
    const key = [gun.result,gun.ammo.length,game.bullets,game.nextItem?.uid,game.allowedToRun,selected === gun].join('|');
    if (!rig) rig = mountRevolvers(el, reducedMotion, risk => {
      selected = risk && selected !== gun ? gun : null;
      onChange();
    });
    const cards = panel.querySelector('.rr-cards');
    queueCard.classList.add('rr-next');
    cards.replaceChildren(queueCard);
    const controls = panel.querySelector('.rr-controls');
    if (key !== signature) {
      signature = key;
      const left = gun.ammo.length;
      const tag = gun.bad ? ' bad' : '';
      showChambers(gun);
      const {normal, risk} = rig;
      normal.querySelector('b').textContent = 'ЛКМ · ' + game.bullets;
      if (game.nextItem) normal.querySelector('b').prepend(portrait(game.nextItem));
      risk.disabled = !left;
      risk.setAttribute('aria-pressed',String(selected===gun));
      risk.querySelector('b').textContent = left ? 'ПКМ · ' + gun.title : 'Пусто';
      controls.replaceChildren(launch);
      panel.querySelector('.rr-hint').textContent = 'Крутка ' + game.runnersDeck[0].bossSlot + '/3  ·  ' +
        (left ? (selected===gun ? 'Нажми ' : 'ПКМ ') + instruction[gun.id] : 'Барабан пуст');
      panel.querySelector('.rr-result').className = 'rr-result' + tag;
      const message = panel.querySelector('.rr-result');
      if (gun.result) message.textContent = gun.result;
      else message.replaceChildren(gun.legend, el('span',{class:'rr-bad'}, ' / ' + gun.risk));
    }
    return panel;
  }
  function sync(game,gun,cells) {
    if (!gun && current && game.rouletteBoss?.gun === current && game.state === STATE.Running) {
      // На время движения шара руки опускаются, стрелять и подсвечивать цели уже нельзя.
      if (!rig.normal.classList.contains('lowered')) {
        for (const tile of targets) tile.classList.remove('rr-mark');
        targets.clear();
        selected = null;
        rig.cylinder.hidden = true;
        for (const button of [rig.normal,rig.risk]) {
          button.classList.add('lowered');
          button.disabled = true;
        }
      }
      return;
    }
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
        for (const tile of document.querySelectorAll('.balls .rr-ball:not(.off)')) next.add(tile);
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
    if (!rig) return;
    const {x,y,breechX,breechY} = rig.fire(side,target);
    const to = target.getBoundingClientRect();
    const dx = to.left + to.width / 2 - x, dy = to.top + to.height / 2 - y;
    const angle = Math.atan2(dy,dx);
    const kick = side==='left' ? -1 : 1;
    const flash = el('div',{class:'rr-flash'});
    const line = el('div',{class:'rr-tracer'});
    const shell = el('div',{class:'rr-shell'});
    for (const obj of [flash,line,shell]) {
      obj.style.left = x+'px'; obj.style.top = y+'px';
      document.body.append(obj);
    }
    shell.style.left = breechX + 'px';
    shell.style.top = breechY + 'px';
    line.style.width = Math.hypot(dx,dy)+'px';
    line.style.rotate = angle+'rad';
    const animate = (obj,frames,duration,delay=90) => obj.animate(frames,{duration,delay,fill:'both'}).finished.finally(()=>obj.remove());
    animate(flash,[{transform:'scale(.1)'},{transform:'scale(1.3)',offset:.26},{transform:'scale(.6)',opacity:0}],160);
    animate(line,[{transform:'scaleX(0)'},{transform:'scaleX(1)',offset:.55},{opacity:0}],165);
    animate(shell,[{transform:'translate(0,0)'},{transform:'translate('+kick*27+'px,-42px) rotate(150deg)',offset:.38},
      {transform:'translate('+kick*55+'px,65px) rotate(470deg)',opacity:0}],480);
    target.animate([{filter:'brightness(3)'},{filter:'brightness(1)'}],{duration:300,delay:175});
    if (side === 'left') return {left:x-17,top:y-17,width:34,height:34};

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
    const dest = gun.aim ? [...game.roulette.cells.values()].find(c => cells.get(c.coord)?.el === tile) : gun.id;
    const ball = tile.dataset.ballSlot
      ? game.runnersDeck.find(run => run.bossSlot === Number(tile.dataset.ballSlot))
      : game.runnersDeck[0];
    if (!ball) return true;
    const rect = tile.getBoundingClientRect();
    busy = gun;
    selected = null;
    blast('right',tile);
    setTimeout(()=>{
      if (current !== gun) return;
      if (game.fireRoulette(dest, ball) && !reducedMotion()) {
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

