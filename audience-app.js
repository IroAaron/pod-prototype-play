import { AudienceGame, ROAD, BUILD, coord, xy } from './audience-engine.js?v=81d310998f';
import { AUTO_MODES } from './audience-bot.js?v=81d310998f';
import { GptEffects } from './audience-effects.js?v=81d310998f';
import { AudienceGun } from './audience-gun.js?v=81d310998f';
import { createHostVoice } from './audience-host.js?v=81d310998f';
import { MONEY_TIERS } from './audience-money.js?v=81d310998f';
import { readMeta, saveMeta, awardRun, unlockCatalog, DIFFICULTIES } from './audience-meta.js?v=81d310998f';
import { AudienceMetaView } from './audience-meta-view.js?v=81d310998f';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.floor(n).toLocaleString('ru-RU');
const placementWord = n => n % 10 === 1 && n % 100 !== 11 ? 'размещение' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'размещения' : 'размещений';
const cellWord = n => n % 10 === 1 && n % 100 !== 11 ? 'клетка' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'клетки' : 'клеток';
function el(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, ''); else e.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) e.append(c.nodeType ? c : String(c));
  return e;
}
const rarityNames = { common: 'Обычный', rare: 'Необычный', unique: 'Уникальный' };

export async function mountAudience({ data, variantsIndex, prefs, savePrefs }) {
  const css = el('link', { rel: 'stylesheet', href: new URL(`./audience.css${new URL(import.meta.url).search}`, import.meta.url).href });
  document.head.append(css);
  await new Promise(resolve => { css.onload = css.onerror = resolve; });
  document.body.classList.add('audience-mode');
  const content = data.audience;
  const moneyTiers = MONEY_TIERS.map(tier => ({ ...tier }));
  const testMode = new URLSearchParams(location.search).get('fast') === '1';
  let metaStorage; try { if(!testMode)metaStorage=localStorage; } catch {}
  const meta=readMeta(metaStorage,content);
  if(testMode&&new URLSearchParams(location.search).get('profile')==='all')meta.unlocked=unlockCatalog(content).map(x=>x.id);
  let metaView;
  const persistMeta=()=>saveMeta(metaStorage,meta);
  let testRate = testMode ? 20 : 1;
  const requestedStop = Number(new URLSearchParams(location.search).get('until'));
  const testStopAt = testMode && Number.isInteger(requestedStop) && requestedStop >= 2 && requestedStop <= 27 ? requestedStop : 0;
  let testStopReached = false;
  const later = (fn, ms) => window.setTimeout(fn, ms / testRate);
  const animate = (node, frames, options) => node.animate(frames, { ...options, duration: options.duration / testRate, delay: (options.delay || 0) / testRate });
  let game, fx, gun, pendingEvents = [], lastMoney = 0, lastFrame = 0, lastAuto = 0;
  let voice = createHostVoice(), voiceRound = 0;
  const spokenCues = new Set();
  const ui = { selectedSeat: null, selectedHouse: null, bullet: null, shopOpen: false, workshopOpen: false, tools: false, auto: false, autoMode: 'effective', debt: new URLSearchParams(location.search).get('debt') === '1', hover: null, tipPos: [0, 0], pointer: null, lastVersion: -1, shotBusy: false, choiceAfter: 0, started: performance.now(), hostUntil: 0, hostPriority: -1, collectionTab: 'characters', queueSeen: new Set(), arriving: new Set(), run: 0 };
  const cells = new Map(), seats = new Map();
  const moneyHost = el('div', { class: 'aud-money-events' });
  const tip = el('div', { class: 'aud-tooltip', role: 'tooltip', hidden: true });
  const modal = el('div', { class: 'aud-modal', hidden: true });
  const collection = el('div', { class: 'aud-modal aud-collection', hidden: true });
  const workshop = el('div', { class: 'aud-modal aud-workshop', hidden: true });
  document.body.append(tip, workshop, modal, collection, moneyHost);
  const seenKey = 'pod.collection.audience_v1';
  let discovered;
  try { discovered = new Set(testMode ? [] : JSON.parse(localStorage.getItem(seenKey)) || []); } catch { discovered = new Set(); }
  function discover(type, key) { const id = `${type}:${key}`; const fresh = !discovered.has(id); discovered.add(id); try { if (!testMode) localStorage.setItem(seenKey, JSON.stringify([...discovered])); } catch {} return fresh; }
  function sprite(def, house = false) {
    return data.assets[`res://roulette_interface/${house ? 'mini houses' : 'pod-mini characters'}/${def.sprite}`] || `assets/${house ? 'houses' : 'chels'}/${def.sprite}`;
  }
  const art = (def, house = false, cls = '') => `<img class="spr ${cls}" src="${esc(sprite(def, house))}" alt="" draggable="false">`;
  function saveVariant(id) {
    prefs.variant = id; savePrefs(); const u = new URL(location.href); u.searchParams.set('variant', id); location.href = u.href;
  }
  const mainVariants = variantsIndex.variants.filter(v => !v.archived), old = variantsIndex.variants.filter(v => v.archived);
  document.getElementById('variantSeg').replaceChildren(...mainVariants.map(v => el('button', { 'aria-pressed': String(v.id === 'audience_v1'), onclick: () => { if (v.id !== 'audience_v1') saveVariant(v.id); } }, v.title)),
    el('details', { class: 'archive' }, el('summary', {}, 'Архив'), el('div', { class: 'archive-list' }, old.map(v => el('button', { onclick: () => saveVariant(v.id) }, v.title)))));
  const speed = document.getElementById('speedSel'); speed.value = String(prefs.speed);
  speed.onchange = () => { prefs.speed = +speed.value; savePrefs(); };
  const autoButton = document.getElementById('botBtn');
  function setAuto(on) { ui.auto = on; autoButton.setAttribute('aria-pressed', String(on)); autoButton.setAttribute('aria-checked', String(on)); }
  autoButton.onclick = () => setAuto(!ui.auto);
  const autoParam = new URLSearchParams(location.search).get('auto');
  ui.autoMode = AUTO_MODES[autoParam] ? autoParam : 'effective';
  const autoSelect = el('select', { id: 'audAutoMode', 'aria-label': 'Режим автоигры', title: 'Одинаковые правила, разное качество решений', onchange: e => { ui.autoMode = e.target.value; game?.autoBot?.setMode(ui.autoMode); } },
    Object.entries(AUTO_MODES).map(([value, name]) => el('option', { value }, name)));
  autoSelect.value = ui.autoMode; autoButton.before(autoSelect);
  setAuto(autoParam === '1' || !!AUTO_MODES[autoParam]);
  document.getElementById('toolsBtn').onclick = () => { ui.tools = !ui.tools; renderTools(); };
  const colButton = document.getElementById('collectionBtn'); colButton.hidden = false; colButton.title = 'Открытые челики, домики и артефакты'; colButton.onclick = openCollection;
  document.getElementById('restartBtn').onclick = () => { setAuto(false); metaView.menu(); };
  const side = el('aside', { class: 'side aud-side' });
  const wallet = el('section', { class: 'panel aud-wallet', id: 'wallet', 'aria-label': 'Кошелёк' },
    el('div', { class: 'spread' }, el('span', { class: 'label', id: 'audWalletLabel' }, 'Кошелёк'), el('span', { class: 'aud-dollar', 'aria-hidden': 'true' }, '$')),
    el('div', { class: 'bignum aud-balance', id: 'audBalance' }, '0'), el('div', { class: 'aud-wallet-caption', id: 'audBalanceCaption' }));
  const progress = el('section', { class: 'panel aud-progress' });
  const inventory = el('section', { class: 'panel aud-inventory' });
  const helper = el('section', { class: 'panel aud-helper' });
  side.append(wallet, progress, inventory, helper);
  const relicBar = el('div', { class: 'aud-relic-bar', 'aria-label': 'Артефакты' });
  const board = el('div', { class: 'board aud-board' });
  for (const [index, c] of ROAD.entries()) {
    const button = el('button', { class: 'cell road aud-cell', style: `grid-column:${c[0]};grid-row:${c[1]}`, 'aria-label': `Клетка ${index + 1}`, 'data-road': index,
      onclick: e => placePerson(index, e), onpointerenter: e => hoverCell(index, e), onpointermove: e => moveTip(e), onpointerleave: clearHover,
    }, el('div', { class: 'tile' }));
    cells.set(coord(c), { el: button, tile: button.firstChild, sig: '' }); board.append(button);
  }
  for (const c of BUILD) {
    const at = coord(c);
    const button = el('button', { class: 'cell slot aud-house-cell', style: `grid-column:${c[0]};grid-row:${c[1]}`, 'aria-label': 'Место домика', 'data-house-slot': at,
      onclick: () => placeHome(at), onpointerenter: e => hoverHouse(at, e), onpointermove: moveTip, onpointerleave: clearHover,
    }, el('div', { class: 'tile' }));
    cells.set(at, { el: button, tile: button.firstChild, sig: '' }); board.append(button);
  }
  const screen = el('div', { class: 'screen aud-screen' });
  const roundHeading = el('div', { class: 'aud-round-heading' });
  const hostImg = el('img', { src: content.hostBase + 'idle.png', alt: 'Ведущий шоу', class: 'aud-host-image' });
  const hostText = el('span', { class: 'aud-host-bubble', hidden: true });
  const host = el('div', { class: 'aud-host' }, hostImg, hostText);
  const queue = el('div', { class: 'aud-queue' });
  const stageStatus = el('div', { class: 'aud-stage-status' });
  const charges = el('div', { class: 'aud-charges', 'aria-label': 'Накопленные усиления' });
  const runButton = el('button', { class: 'aud-press', onclick: mainAction });
  side.append(host);
  screen.append(roundHeading, queue, stageStatus, charges, runButton); board.append(screen);
  const ball = el('button', { class: 'ball aud-ball', hidden: true, 'aria-label': 'Шар: старт запуска', onclick:e=>{ if(game.phase==='building') placePerson(game.launchPreview.index,e); }, onpointerenter: e => hoverBall(e), onpointermove: moveTip, onpointerleave: clearHover });
  const boardWrap = el('div', { class: 'board-wrap aud-board-wrap' }, board, ball);
  const hall = el('section', { class: 'panel aud-hall', 'aria-label': 'Зрительный зал' });
  const hallHead = el('div', { class: 'aud-hall-heading' }); hall.append(hallHead);
  for (let row = 0; row < 3; row++) {
    const label = el('div', { class: 'aud-row-label' });
    const strip = el('div', { class: 'aud-seats' });
    for (let col = 0; col < 12; col++) {
      const seat = row * 12 + col;
      const button = el('button', { class: 'aud-seat', 'data-seat': seat, onpointerenter: e => hoverSeat(seat, e), onpointermove: moveTip, onpointerleave: clearHover });
      seats.set(seat, { el: button, sig: '' }); strip.append(button);
    }
    hall.append(el('div', { class: 'aud-audience-row', 'data-row': row }, label, strip));
  }
  const scene = el('section', { class: 'scene aud-scene' }, relicBar, boardWrap);
  document.getElementById('layout').replaceChildren(side, scene, hall);
  const drawer = el('aside', { class: 'aud-tools', hidden: true }); document.body.append(drawer);
  gun = new AudienceGun(content.gunModel);
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.addEventListener('pointermove', e => { ui.pointer = { x: e.clientX, y: e.clientY }; gun.aim(e.clientX, e.clientY); syncPointer(); });
  document.addEventListener('pointerleave', () => gun.targeting(false));
  addEventListener('resize', () => {
    clearHover();
    document.documentElement.style.setProperty('--aud-toolbar-height', `${document.querySelector('.topbar').getBoundingClientRect().height}px`);
    gun.aim(gun.target.x, gun.target.y); if (game) renderBall(); syncPointer();
  });
  addEventListener('scroll', () => { gun.aim(gun.target.x, gun.target.y); syncPointer(); }, true);
  document.addEventListener('keydown', e => {
    if(metaView?.open)return;
    if (e.key === 'Escape') { clearHover(); if (!collection.hidden) collection.hidden = true; else if (['cardChoice', 'artifactChoice', 'artifactReward'].includes(game.phase) || ui.shopOpen || ui.workshopOpen) { ui.bullet = null; render(true); } else { ui.bullet = null; ui.selectedHouse = null; render(true); } }
    if (e.code === 'Space' && !['INPUT', 'SELECT', 'BUTTON'].includes(document.activeElement.tagName) && modal.hidden && collection.hidden && workshop.hidden) { e.preventDefault(); mainAction(); }
  });
  function restart(seed = +(new URLSearchParams(location.search).get('seed')) || Math.floor(Math.random() * 1e9), difficulty='standard') {
    const profile=testMode&&new URLSearchParams(location.search).get('profile')==='all'?unlockCatalog(content).map(x=>x.id):meta.unlocked;
    fx?.dispose(); game = new AudienceGame(content, { seed, defeatEnabled: !ui.debt, unlocked:profile, difficulty });
    ui.runId=crypto.randomUUID();ui.usedDebt=ui.debt;ui.awardChecked=false;ui.award=null;
    testStopReached = false;
    voice = createHostVoice(seed); voiceRound = 0; spokenCues.clear();
    fx = new GptEffects({ cell: at => cells.get(at)?.el, wallet: () => wallet, changed: () => updateWallet(), reduced, rate: testRate, moneyTiers });
    pendingEvents = []; lastMoney = 0; ui.lastVersion = -1; ui.selectedSeat = null; ui.selectedHouse = null; ui.bullet = null; ui.shopOpen = false; ui.workshopOpen = false; ui.shotBusy = false; ui.started = performance.now();
    ui.run++; ui.queueSeen.clear(); ui.arriving.clear(); queue.dataset.sig = ''; document.querySelectorAll('.aud-queue-flight,.aud-flying-person,.aud-victim,.aud-echo-beam,.aud-echo-label').forEach(e => e.remove());
    ui.choiceAfter = 0; ui.hostUntil = 0; ui.hostPriority = -1; modal.hidden = true; collection.hidden = true;
    for (const p of game.people.filter(Boolean)) discover('characters', p.key);
    fx.accept(game.round, game.balance, []); render(true);
  }
  function ledgerSettled() { return fx.pending === 0 && fx.accounted === game.balance && !pendingEvents.length && !game.events.some(e => e.t === 'score'); }
  function mainAction() {
    if(metaView?.open)return;
    if (ui.shotBusy || ui.arriving.size) return;
    if (game.phase === 'intermission' && game.preparation === 'field') { ui.bullet = null; game.beginRound(); }
    else if (game.phase === 'building') { ui.selectedHouse = null; clearHover(); game.startLaunch(); sound('launch'); }
    consumeEvents(); render(true);
  }
  function placePerson(index, event) {
    const seat = game.queue.includes(ui.selectedSeat) ? ui.selectedSeat : game.queue[0];
    if (ui.selectedHouse != null || ui.shotBusy || ui.arriving.size || seat == null || game.phase !== 'building') return;
    const from = document.querySelector(`[data-queue-seat="${seat}"] img`)?.getBoundingClientRect();
    const def = game.cards[game.people[seat].key], target = cells.get(coord(ROAD[index])).el;
    const old = game.personAt(index);
    if (!game.place(seat, index)) return;
    ui.placementSeat=seat; clearHover(); gun.fire(); sound('shot'); ui.shotBusy = true; ui.selectedSeat = game.queue[0] ?? null; render(true);
    const to = target.getBoundingClientRect();
    if (old) {
      fx.particles(to.left + to.width / 2, to.top + to.height / 2, true, 12);
      const victim = el('div', { class: 'aud-victim', style: `left:${to.left}px;top:${to.top}px;width:${to.width}px;height:${to.height}px`, html: art(game.cards[old.key]) });
      document.body.append(victim);
      animate(victim, [{ transform: 'translateY(0)', filter: 'sepia(1) saturate(6) hue-rotate(315deg)', opacity: 1 }, { transform: 'translateY(0) rotate(-5deg)', opacity: 1, offset: .25 }, { transform: 'translate(25px,110px) rotate(30deg)', opacity: 0 }], { duration: reduced() ? 20 : 440, fill: 'forwards' }).finished.finally(() => victim.remove());
    }
    target.classList.add('aud-incoming');
    const image = el('img', { class: 'aud-flying-person', src: sprite(def), alt: '' }); document.body.append(image);
    const start = from || to; Object.assign(image.style, { left: `${start.left}px`, top: `${start.top}px`, width: `${start.width}px`, height: `${start.height}px` });
    const dx = to.left + to.width / 2 - start.left - start.width / 2, dy = to.top + to.height / 2 - start.top - start.height / 2;
    const a = animate(image, [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * .5}px,${dy * .5 - 45}px) scale(.9)`, offset: .5 }, { transform: `translate(${dx}px,${dy}px) scale(${to.width / start.width * .85})`, opacity: 1 }], { duration: reduced() ? 20 : 420, delay: old && !reduced() ? 120 : 0, easing: 'cubic-bezier(.3,.6,.25,1)', fill: 'forwards' });
    a.finished.finally(() => { image.remove(); target.classList.remove('aud-incoming'); target.classList.add('aud-landed'); later(() => target.classList.remove('aud-landed'), 500); ui.shotBusy = false; render(true); });
    if (def.key === 'teacher' || def.key === 'student') {
      const p = game.people[seat]; if (game.neighbors(p).some(q => ['teacher', 'student'].includes(q.key) && q.key !== p.key)) speakOnce('neighbors', 'nice', 2);
    }
  }
  function placeHome(at) {
    if (!game.canEditHouses || ui.shotBusy) return;
    const h = game.houses.find(h => h.at === at);
    if (h) {
      const start = cells.get(at).el.getBoundingClientRect();
      if (!game.returnHouse(h.uid)) return;
      ui.selectedHouse = h.uid; gun.fire(); sound('shot'); clearHover(); render(true);
      const destination = inventory.querySelector(`[data-hand-house="${h.uid}"]`);
      if (destination) flySprite(sprite(game.homes[h.key], true), start, destination.getBoundingClientRect());
    } else if (ui.selectedHouse != null && game.placeHouse(ui.selectedHouse, at)) {
      ui.selectedHouse = null; gun.fire(); sound('place'); clearHover(); render(true);
    }
  }
  function shootSeat(seat, target) {
    if (!ui.workshopOpen || !ui.bullet || ui.shotBusy || game.phase !== 'intermission') return;
    const old = game.people[seat]; if (!old) return;
    const bullet = ui.bullet, r = target.getBoundingClientRect();
    if (!game.shootAudience(seat, bullet)) return;
    ui.shotBusy = true; ui.choiceAfter = performance.now() + (reduced() ? 20 : 500) / testRate; gun.fire(); sound('shot');
    const victim = el('div', { class: 'aud-victim', style: `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`, html: art(game.cards[old.key]) });
    document.body.append(victim); fx.particles(r.left + r.width / 2, r.top + r.height / 2, true, 20);
    animate(victim, [{ transform: 'translateY(0) rotate(0)', filter: 'sepia(1) saturate(6) hue-rotate(315deg)', opacity: 1 }, { transform: 'translateY(0) rotate(-5deg)', opacity: 1, offset: .22 }, { transform: 'translate(30px,150px) rotate(35deg)', opacity: 0 }], { duration: reduced() ? 20 : 500, fill: 'forwards' }).finished.finally(() => { victim.remove(); ui.shotBusy = false; render(true); });
    if (!game.ammo[bullet]) ui.bullet = null; clearHover(); render(true);
  }
  function updateWallet() {
    if (!game || !fx) return;
    document.getElementById('audBalance').textContent = `${fmt(fx.displayed)}$`;
    wallet.classList.toggle('aud-debt', fx.displayed < 0);
    const earned = ['summary', 'finished'].includes(game.phase) ? game.roundIncome : game.roundIncome - Math.max(0, game.balance - fx.displayed);
    document.getElementById('audWalletLabel').textContent = `Кошелёк · 🎟 ${game.tickets}`;
    document.getElementById('audBalanceCaption').textContent = `${fx.displayed < 0 ? 'Долг · ' : ''}Раунд ${fmt(earned)} / ${fmt(game.quota)}$`;
    const income = document.getElementById('audRoundIncome'); if (income) income.textContent = `${fmt(earned)}$`;
    const bar = document.getElementById('audQuotaFill'); if (bar) bar.style.width = `${Math.min(100, earned / game.quota * 100)}%`;
    if (['running', 'building', 'settling'].includes(game.phase)) fx.celebrate(game.quota, earned);
  }
  function render(force = false) {
    if (!game) return;
    const selectedHome=game.houses.find(h=>h.uid===ui.selectedHouse);if(selectedHome?.profession&&selectedHome.at!=null&&selectedHome.manualRound!==game.round)ui.selectedHouse=null;
    ui.shopOpen = game.phase === 'intermission' && game.preparation === 'shop';
    ui.workshopOpen = ['intermission', 'cardChoice'].includes(game.phase) && game.preparation === 'audience';
    if (!force && ui.lastVersion === game.version) { renderBall(); renderWorkshop(); renderModal(); return; }
    ui.lastVersion = game.version;
    if (!game.queue.includes(ui.selectedSeat)) ui.selectedSeat = game.queue[0] ?? null;
    for (const [index, c] of game.field.entries()) {
      const d = cells.get(coord(ROAD[index])), p = game.personAt(index), sign = c.sign;
      const value = p ? game.fieldIncome(p) : 0;
      const sig = `${p?.uid}|${value}|${sign ? game.signLabel(sign) : ''}|${p?.key}`;
      if (sig !== d.sig) {
        d.sig = sig;
        d.tile.innerHTML = p ? `${art(game.cards[p.key])}<b class="aud-income">$${fmt(value)}</b>` : sign
          ? `<span class="aud-sign-symbol">${game.isNegativeSign(sign)?'▼':sign.kind==='multiply'?'✦':'$'}</span><strong class="aud-sign-formula">${esc(game.signLabel(sign))}</strong>`
          : '<span class="aud-logo">PRESS<br><i>OR</i> DIE</span>';
      }
      d.el.classList.toggle('aud-sign', !!sign);
      d.el.classList.toggle('aud-negative-sign', !!sign && game.isNegativeSign(sign));
      const canShoot = game.phase === 'building' && !!game.queue.length && game.shotsUsed < game.shotLimit && !sign && ui.selectedHouse == null && !ui.shotBusy && !ui.arriving.size;
      d.el.classList.toggle('aud-can-place', canShoot); d.el.classList.toggle('aud-can-shoot', canShoot);
      d.el.setAttribute('aria-label', p ? `${game.cards[p.key].name}, доход ${value}` : sign ? `Табличка ${game.signLabel(sign)}` : `Пустая клетка ${index + 1}`);
    }
    for (const c of BUILD) {
      const at = coord(c), d = cells.get(at), h = game.houses.find(h => h.at === at);
      const sig = `${h?.uid}|${h?.key}|${h?.profession}|${h?.manualRound}|${ui.selectedHouse === h?.uid}`;
      if (d.sig !== sig) { d.sig = sig; d.tile.innerHTML = h ? art(game.homes[h.key], true) + (h.profession ? '<small class="aud-home-link" aria-hidden="true">↗</small>' : '') : '<span class="aud-house-plus">+</span>'; }
      d.el.classList.toggle('selected', h?.uid === ui.selectedHouse);
      for(const rarity of ['common','rare','unique'])d.el.classList.toggle(`aud-home-${rarity}`,!!h&&game.homes[h.key].rarity===rarity);
      d.el.classList.toggle('aud-can-place', ui.selectedHouse != null && game.canEditHouses);
      d.el.classList.toggle('aud-can-shoot', game.canEditHouses && (ui.selectedHouse != null || !!h));
      d.el.setAttribute('aria-label', h ? `${game.homes[h.key].name}${h.profession?` · ${h.manualRound===game.round?'вручную':'авто'}: ${game.cards[h.profession].name}`:''}: вернуть в руку` : 'Место домика');
    }
    for (let row = 0; row < 3; row++) {
      const rowEl = hall.querySelector(`[data-row="${row}"]`);
      rowEl.classList.toggle('aud-row-inactive', row >= game.act);
      rowEl.querySelector('.aud-row-label').textContent = `${['I', 'II', 'III'][row]} акт${row >= game.act ? ' · позже' : ''}`;
    }
    for (const [seat, d] of seats) {
      const p = game.people[seat], away = p && ['queue', 'field', 'resting'].includes(p.status), inactive = seat >= game.activeSeats;
      const sig = `${p?.uid}|${p?.permanent}|${p?.status}|${inactive}|${ui.bullet}|${game.phase}`;
      if (sig === d.sig) continue; d.sig = sig;
      d.el.innerHTML = !p ? '<span class="aud-empty-chair">∅</span>' : away
        ? `<span class="aud-chair">⌑</span><small>${p.status === 'field' ? 'на поле' : p.status === 'queue' ? 'в очереди' : 'отдыхает'}</small>`
        : `${art(game.cards[p.key])}<b class="aud-seat-income">$${fmt(p.permanent)}</b>`;
      d.el.classList.toggle('aud-seat-empty', !p); d.el.classList.toggle('aud-seat-away', !!away);
      d.el.classList.toggle('aud-professional', !!p && p.key !== 'citizen');
      d.el.setAttribute('aria-label', p ? `Кресло ${seat + 1}: ${game.cards[p.key].name}, доход ${fmt(p.permanent)}${inactive ? ', будущий акт' : ''}` : `Пустое кресло ${seat + 1}`);
    }
    hallHead.replaceChildren(el('strong', {}, 'ЗРИТЕЛЬНЫЙ ЗАЛ'), el('span', { class: 'muted' }, `${game.people.filter(p => p && p.seat < game.activeSeats).length} зрителей в игре`));
    roundHeading.innerHTML = `<span>${esc(DIFFICULTIES[game.difficulty].name)} · АКТ ${game.act} · РАУНД ${game.round}/27</span><strong>${esc(game.special?.title || 'Обычный раунд')}</strong>${game.special ? `<small>${esc(game.special.rule)}</small>` : ''}`;
    renderQueue(); renderSide(); renderRelics(); renderCharges(); renderWorkshop(); renderModal(); renderBall(); renderTools(); updateWallet();
    if(ui.hover)showTip(ui.hover);else renderInfluence();
    gun.mode((game.phase === 'building' && (!!game.queue.length || ui.selectedHouse != null || !!game.placedHouses().length)) || (ui.workshopOpen && game.phase === 'intermission' && !!ui.bullet));
    gun.layer(ui.workshopOpen); syncPointer();
    document.documentElement.style.setProperty('--aud-toolbar-height', `${document.querySelector('.topbar').getBoundingClientRect().height}px`);
  }
  function renderQueue() {
    const sig = `${game.queue.map(s => `${s}:${game.people[s].permanent}`).join()}|${ui.selectedSeat}|${game.phase}`;
    const incoming = game.phase === 'building' ? game.queue.filter(s => !ui.queueSeen.has(`${game.round}:${game.launch}:${game.people[s].uid}`)) : [];
    for (const s of incoming) { ui.queueSeen.add(`${game.round}:${game.launch}:${game.people[s].uid}`); ui.arriving.add(s); }
    if (queue.dataset.sig !== sig) {
      queue.dataset.sig = sig;
      queue.replaceChildren(...game.queue.map(seat => {
        const p = game.people[seat], def = game.cards[p.key];
        return el('button', { class: `aud-queue-card ${seat === ui.selectedSeat ? 'selected' : ''} ${ui.arriving.has(seat) ? 'aud-queue-arriving' : ''}`, 'data-queue-seat': seat,
          'aria-label': `Выбрать: ${def.name}`, onclick: () => { ui.selectedSeat = seat; ui.selectedHouse = null; render(true); },
          onpointerenter: e => showTip({ type: 'person', person: p }, e), onpointermove: moveTip, onpointerleave: clearHover,
          html: `${art(def)}<b>$${fmt(p.permanent)}</b><span>${esc(def.name)}</span>` });
      }));
    }
    queue.hidden = game.phase !== 'building';
    if (incoming.length) requestAnimationFrame(() => animateQueue(incoming, ui.run));
    const left = Math.max(0, game.shotLimit - game.shotsUsed);
    stageStatus.innerHTML = game.phase === 'building' ? `<span class="aud-shot-dots">${Array.from({ length: game.shotLimit }, (_, i) => `<i class="${i < left ? 'on' : ''}"></i>`).join('')}</span><span>${left} ${placementWord(left)} · запуск ${game.launch + 1}/${game.launchCount}</span>`
      : game.phase === 'running' ? `<span class="aud-live-dot"></span> ШАР В ИГРЕ · запуск ${game.launch}/${game.launchCount}`
        : game.phase === 'intermission' ? 'Зал и магазин · подготовка к раунду' : game.phase === 'cardChoice' ? 'Выбираем нового зрителя' : game.phase === 'artifactChoice' ? 'Награда особого раунда' : game.phase === 'finished' ? game.outcome === 'defeat' ? 'Забег окончен' : 'Все 27 раундов пройдены' : 'Подводим итоги';
    if(ui.debt)stageStatus.append(el('small', { class: 'aud-debug-badge' }, 'ДИАГНОСТИКА · ДОЛГ РАЗРЕШЁН'));
    runButton.textContent = game.phase === 'intermission' ? 'К РАУНДУ' : game.phase === 'running' ? 'ШАР В ИГРЕ' : 'PRESS';
    runButton.disabled = !(game.phase === 'building' || game.phase === 'intermission' && game.preparation === 'field') || ui.shotBusy || !!ui.arriving.size;
    runButton.classList.toggle('ready', !runButton.disabled);
  }
  function animateQueue(incoming, run) {
    incoming.forEach((seat, i) => {
      const p = game.people[seat], destination = queue.querySelector(`[data-queue-seat="${seat}"]`), source = seats.get(seat)?.el;
      if (!p || !destination || !source || run !== ui.run) { ui.arriving.delete(seat); return; }
      const a = source.getBoundingClientRect(), b = destination.getBoundingClientRect();
      const image = el('img', { class: 'aud-queue-flight', src: sprite(game.cards[p.key]), alt: '', style: `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px` });
      document.body.append(image); source.classList.add('aud-called');
      const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
      animate(image, [{ transform: 'translate(0,0) scale(1)', opacity: 0 }, { opacity: 1, offset: .12 }, { transform: `translate(${dx * .5}px,${dy * .5 - 60}px) scale(1.3)`, offset: .5 }, { transform: `translate(${dx}px,${dy}px) scale(${Math.min(b.width, b.height) / a.width * .85})`, opacity: 1 }], { duration: reduced() ? 20 : 580, delay: reduced() ? 0 : i * 110, easing: 'cubic-bezier(.3,.5,.25,1)', fill: 'both' }).finished.finally(() => {
        image.remove(); source.classList.remove('aud-called');
        if (run !== ui.run) return;
        ui.arriving.delete(seat); queue.querySelector(`[data-queue-seat="${seat}"]`)?.classList.remove('aud-queue-arriving');
        if (!ui.arriving.size) render(true);
      });
    });
  }
  function flySprite(src, from, to) {
    const image = el('img', { class: 'aud-queue-flight', src, alt: '', style: `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px` });
    document.body.append(image);
    const dx = to.left + to.width / 2 - from.left - from.width / 2, dy = to.top + to.height / 2 - from.top - from.height / 2;
    animate(image, [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * .5}px,${dy * .5 - 40}px) scale(1.1)`, offset: .5 }, { transform: `translate(${dx}px,${dy}px) scale(${to.width / from.width * .85})`, opacity: .3 }], { duration: reduced() ? 20 : 440, easing: 'ease-in-out', fill: 'forwards' }).finished.finally(() => image.remove());
  }
  function returnQueueToHall(returned) {
    for (const seat of returned) {
      const p = game.people[seat], source = queue.querySelector(`[data-queue-seat="${seat}"]`), destination = seats.get(seat)?.el;
      if (p && source && destination) flySprite(sprite(game.cards[p.key]), source.getBoundingClientRect(), destination.getBoundingClientRect());
    }
  }
  function renderSide() {
    helper.hidden = ui.selectedHouse == null;
    const progressSig = `${game.round}|${game.quota}|${game.tickets}`;
    if (progress.dataset.sig !== progressSig) {
      progress.dataset.sig = progressSig;
      progress.innerHTML = `<div class="spread"><span class="label">Стоимость раунда</span><b>${fmt(game.quota)}$</b></div><div class="quota-bar"><i id="audQuotaFill"></i></div><div class="spread"><span class="muted">Заработано</span><b id="audRoundIncome">0$</b></div><div class="aud-ticket-total"><span>🎟</span><b>${game.tickets}</b><small>тикетов</small></div><div class="aud-tier-hint">до квоты: 3 · квота: 5 · ×2: 7</div>`;
    }
    const inventorySig = `${game.houses.map(h => `${h.uid}:${h.at}:${h.profession}:${h.manualRound}`).join()}|${game.people.filter(Boolean).map(p=>p.key).join()}|${game.onField().map(p=>p.at+':'+p.key).join()}|${game.houseLimit}|${ui.selectedHouse}|${game.phase}`;
    if (inventory.dataset.sig !== inventorySig) {
      inventory.dataset.sig = inventorySig;
      const hand = game.houses.filter(h => h.at == null);
      inventory.replaceChildren(el('div', { class: 'spread' }, el('span', { class: 'label' }, 'Домики'), el('span', { class: 'muted' }, `На поле ${game.placedHouses().length}`)),
        el('div', { class: 'aud-house-inventory' }, hand.length ? hand.map(h => el('button', {
          class: `aud-home-in-hand ${game.homes[h.key].rarity} ${ui.selectedHouse === h.uid ? 'selected' : ''}`, disabled: !game.canEditHouses, 'data-hand-house': h.uid,
          onclick: () => { ui.selectedHouse = ui.selectedHouse === h.uid ? null : h.uid; ui.selectedSeat = null; ui.bullet = null; render(true); },
          onpointerenter: e => showTip({ type: 'house', house: h }, e), onpointermove: moveTip, onpointerleave: clearHover, 'aria-label': `Поставить ${game.homes[h.key].name}`, html: art(game.homes[h.key], true),
        })) : el('small', { class: 'muted' }, game.houses.length ? 'Выстрел по домику вернёт его в руку' : 'Подарок после первого раунда')));
    }
    if(game.houses.length && !inventory.querySelector('.aud-home-bindings')) {
      const manager=el('details', { class:'aud-home-bindings', open:ui.houseBindingsOpen, ontoggle:e=>{ui.houseBindingsOpen=e.currentTarget.open;} }, el('summary',{},'Привязки к профессиям'));
      for(const h of game.houses){
        const def=game.homes[h.key],roles=[...new Set([...game.people.filter(Boolean).map(p=>p.key),h.profession].filter(Boolean))].filter(key=>game.canBindHouse(h,key));
        const select=el('select', { 'aria-label':`Привязка: ${def.name}`, 'data-bind-house':h.uid, disabled:!game.canEditHouses, onchange:e=>{if(game.bindHouse(h.uid,e.target.value||null)){if(ui.selectedHouse===h.uid)ui.selectedHouse=null;clearHover();render(true);}} },
          el('option',{value:''},'Вручную'), roles.map(key=>el('option',{value:key},game.cards[key].name)));
        select.value=h.profession||'';
        const status=!h.profession?'Ручное размещение':h.manualRound===game.round?'Вручную до конца раунда':h.at==null?(game.onField().some(p=>p.key===h.profession)?'Нет свободного места рядом':`Ждёт: ${game.cards[h.profession].name}`):`Авто: ${game.cards[h.profession].name}`;
        manager.append(el('div',{class:'aud-home-binding'},el('span',{class:'aud-home-binding-name',html:art(def,true)+`<b>${esc(def.name)}</b>`}),select,
          el('small',{class:'muted'},status),h.profession&&h.manualRound===game.round?el('button',{class:'btn small','data-resume-house':h.uid,disabled:!game.canEditHouses,onclick:()=>{game.bindHouse(h.uid,h.profession);render(true);}},'Возобновить авто'):null));
      }
      inventory.append(manager);
    }
    helper.innerHTML = ui.selectedHouse != null ? '<b>Разместите домик</b><span class="muted">Выберите свободное место вокруг дорожки.</span>'
      : ui.bullet ? `<b>Выберите зрителя</b><span class="muted">${ui.bullet === 'diamond' ? 'Кресло останется пустым навсегда.' : 'Выстрел заменит его. Накопленный рост пропадёт.'}</span>`
        : game.phase === 'building' ? '<b>Соберите свою связку</b><span class="muted">Выберите челика в очереди и место на поле. Затем PRESS.</span>'
          : game.phase === 'intermission' ? '<b>Подготовьте следующий раунд</b><span class="muted">Патроны меняют зрителей, домики помогают полю.</span>' : `<span class="muted">${ui.debt ? 'Тест: продолжаем даже в долг.' : 'После оплаты раунда кошелёк не должен уйти в минус.'}</span>`;
  }
  function renderRelics() {
    const sig = game.artifacts.join('|'); if (relicBar.dataset.sig === sig) return; relicBar.dataset.sig = sig;
    relicBar.replaceChildren(el('span', { class: 'label' }, `Реликвии ${game.artifacts.length}/8`), ...game.artifacts.map(key => el('button', {
      class: 'aud-relic', 'aria-label': game.relics[key].name, onpointerenter: e => showTip({ type: 'artifact', key }, e), onpointermove: moveTip, onpointerleave: clearHover,
    }, el('span', {}, game.relics[key].icon))));
  }
  function renderCharges() {
    const horizon = Math.max(0, ...game.charges.map(c => c.remaining)), chunks = [];
    for (let i = 0; i < horizon; i++) {
      const factor = game.charges.filter(c => c.remaining > i).reduce((n, c) => n * c.factor, 1);
      const last = chunks.at(-1); if (last?.factor === factor) last.n++; else chunks.push({ factor, n: 1 });
    }
    charges.innerHTML = chunks.length ? `<span class="aud-charges-label">Следующие выплаты</span>${chunks.map(c => `<b class="aud-charge ${c.factor < 1 ? 'negative' : ''}">${c.n}: ×${Number(c.factor.toFixed(3))}</b>`).join('')}` : '';
  }
  function renderBall() {
    const preview = ['building', 'intermission'].includes(game.phase), b = preview ? game.launchPreview : game.ball;
    if (!b) { ball.hidden = true; return; }
    const direction = b.rewindRemaining > 0 ? -b.direction : b.direction;
    const a = ROAD[b.index], next = ROAD[(b.index + direction + 28) % 28], moving = game.phase === 'running';
    const at = cells.get(coord(a))?.el.getBoundingClientRect(), to = cells.get(coord(next))?.el.getBoundingClientRect(), wrap = boardWrap.getBoundingClientRect();
    if (!at || !to) return; const t = moving ? b.progress : 0;
    ball.hidden = false; ball.style.left = `${(at.left + at.width / 2) * (1 - t) + (to.left + to.width / 2) * t - wrap.left}px`;
    ball.style.top = `${(at.top + at.height / 2) * (1 - t) + (to.top + to.height / 2) * t - wrap.top}px`;
    ball.classList.toggle('aud-ball-start', preview); ball.classList.toggle('aud-ball-rewind', b.rewindRemaining > 0);
    ball.classList.toggle('aud-can-shoot',game.phase==='building' && !!game.queue.length && ui.selectedHouse==null && !game.field[b.index].sign);
    const stop=game.phase==='building'?b.end:null;
    if(ui.stopAt!==stop){for(const d of cells.values())d.el.classList.remove('aud-stop-preview');if(stop!=null)cells.get(coord(ROAD[stop])).el.classList.add('aud-stop-preview');ui.stopAt=stop;}
    const length = b.travelTotal || b.total;
    ball.setAttribute('aria-label', `Шар: ${preview ? 'старт запуска' : 'запуск'} ${preview ? b.number : game.launch}/${game.launchCount}, длина: ${length} ${cellWord(length)}`);
  }
  function hoverBall(e) {
    const preview = ['building', 'intermission'].includes(game.phase), b = preview ? game.launchPreview : game.ball;
    if (!b) return;
    const extra = (b.travelTotal || b.total) - b.total;
    const length = b.travelTotal || b.total;
    showTip({ title: `Запуск ${preview ? b.number : game.launch}/${game.launchCount}`, placement:game.phase==='building'&&ui.selectedHouse==null&&ui.selectedSeat!=null?game.previewPlacement(ui.selectedSeat,b.index):null, note: `Длина крутки: ${length} ${cellWord(length)}.${extra ? ` Возврат: ${extra} ${cellWord(extra)}.` : ''} ${b.direction === -1 ? 'Против часовой стрелки.' : 'По часовой стрелке.'}${preview ? ' PRESS запускает шар отсюда.' : ''}` }, e);
  }
  function syncPointer() {
    if (!ui.pointer) return;
    const target = document.elementFromPoint(ui.pointer.x, ui.pointer.y);
    const shooting = !!target?.closest('.aud-can-shoot') && !ui.shotBusy && (!ui.arriving.size || !!target.closest('.aud-house-cell')) && modal.hidden && collection.hidden;
    gun.targeting(shooting);
  }
  function openWorkshop() {
    if (ui.shotBusy || !game.nextPreparationStep()) return;
    ui.selectedHouse = null; clearHover(); render(true);
  }
  function closeWorkshop() { if (ui.shotBusy || !game.nextPreparationStep()) return; ui.bullet = null; clearHover(); game.beginRound(); render(true); }
  function renderWorkshop() {
    workshop.hidden = !ui.workshopOpen || !['intermission', 'cardChoice'].includes(game.phase);
    if (workshop.hidden) return;
    const sig = `${ui.bullet}|${game.tickets}|${game.phase}|${JSON.stringify(game.ammo)}|${game.people.map(p => `${p?.uid}:${p?.permanent}`).join()}`;
    if (workshop.dataset.sig === sig) return; workshop.dataset.sig = sig;
    const dialog = el('section', { class: 'aud-dialog aud-workshop-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Замени челика' });
    dialog.append(el('div', { class: 'spread' }, el('div', {}, el('span', { class: 'label' }, `Между раундами · 🎟 ${game.tickets}`), el('h2', {}, 'Замени челика')), el('button', { class: 'btn primary', disabled: game.phase === 'cardChoice' || ui.shotBusy, onclick: closeWorkshop }, 'К полю →')),
      preparationPath('audience'), el('div', { class: 'aud-workshop-step' }, ui.bullet ? `Выберите кресло · ${content.bulletTypes.find(b => b.id === ui.bullet).name} пуля` : 'Выберите патрон из запаса или сохраните его на следующий раз'),
      el('div', { class: 'aud-shop-ammo aud-workshop-tray' }, content.bulletTypes.map(b => el('button', {
        class: `aud-shop-bullet ${b.id} ${ui.bullet === b.id ? 'selected' : ''}`, style: `--metal:${b.color}`, 'data-select-bullet': b.id,
        disabled: game.phase !== 'intermission' || !game.ammo[b.id],
        onpointerenter: e => showTip({ type: 'bullet', def: b }, e), onpointermove: moveTip, onpointerleave: clearHover,
        onclick: () => { if (!game.ammo[b.id]) return; ui.bullet = b.id; sound('choice'); clearHover(); render(true); },
      }, el('i', { class: 'aud-cartridge' }), el('strong', {}, b.name), el('span', {}, `В запасе: ${game.ammo[b.id]}`), el('small', {}, game.ammo[b.id] ? 'Выбрать' : 'Нет патронов')))));
    const audience = el('div', { class: 'aud-workshop-audience' });
    for (let row = 0; row < 3; row++) {
      const strip = el('div', { class: 'aud-seats' });
      for (let col = 0; col < 12; col++) {
        const seat = row * 12 + col, p = game.people[seat], canShoot = !!p && !!ui.bullet && !!game.ammo[ui.bullet] && game.phase === 'intermission';
        strip.append(el('button', { class: `aud-seat ${p?.key !== 'citizen' && p ? 'aud-professional' : ''} ${canShoot ? 'aud-seat-target aud-can-shoot' : ''}`, 'data-edit-seat': seat,
          'aria-label': p ? `Заменить кресло ${seat + 1}: ${game.cards[p.key].name}, доход ${p.permanent}` : `Удалённое кресло ${seat + 1}`,
          onclick: e => shootSeat(seat, e.currentTarget), onpointerenter: e => hoverSeat(seat, e), onpointermove: moveTip, onpointerleave: clearHover,
          html: p ? `${art(game.cards[p.key])}<b class="aud-seat-income">$${fmt(p.permanent)}</b>` : '<span class="aud-empty-chair">∅</span>',
        }));
      }
      audience.append(el('div', { class: 'aud-workshop-row' }, el('span', { class: 'aud-row-label' }, `${['I', 'II', 'III'][row]} акт${row >= game.act ? ' · позже' : ''}`), strip));
    }
    dialog.append(audience); workshop.replaceChildren(dialog);
  }
  function preparationPath(active) {
    return el('nav', { class: 'aud-preparation-path', 'aria-label': 'Между раундами' }, [['reward', 'Награда'], ['shop', 'Магазин'], ['audience', 'Зрительный зал'], ['field', 'Поле']].filter(([key]) => key !== 'reward' || ['artifactChoice', 'artifactReward'].includes(game.phase)).map(([key, label]) => el('span', { class: key === active ? 'current' : '' }, label)));
  }
  function choiceCard(kind, key, take) {
    const def = kind === 'character' ? game.cards[key] : kind === 'house' ? game.homes[key] : game.relics[key];
    return el('button', { class: `aud-choice-card aud-choice-${kind} ${def.rarity || ''}`, 'data-choice': key, onclick: take,
      onpointerenter: e => showTip(kind === 'artifact' ? { type: 'artifact', key } : { type: kind === 'house' ? 'houseDef' : 'cardDef', def }, e), onpointermove: moveTip, onpointerleave: clearHover,
    }, el('span', { class: 'aud-card-rarity' }, def.rarity ? `${rarityNames[def.rarity]}${kind==='house'?' домик':''}${def.minAct > 1 ? ` · ${def.minAct === 2 ? 'II' : 'III'} акт` : ''}` : kind === 'artifact' ? 'Артефакт' : 'Домик'),
      kind === 'artifact' ? el('span', { class: 'aud-artifact-art' }, def.icon) : el('div', { class: 'aud-card-art', html: art(def, kind === 'house') }),
      el('strong', {}, def.name), kind === 'character' ? el('b', { class: 'aud-card-income' }, `$${def.income} за проезд`) : null,
      el('p', {}, kind==='artifact'?game.artifactRule(key):def.rule), el('span', { class: 'aud-card-take' }, kind === 'house' ? `${game.housePrice(key)} 🎟 · Купить` : 'Выбрать'));
  }
  const summaryAction = () => game.defeatEnabled && game.balance < 0 ? 'Итог забега' : game.round === 27 ? 'Результат шоу' : game.round % 3 === 0 ? 'Выбрать реликвию →' : 'К магазину →';
  function renderModal(force = false) {
    const kind = ['cardChoice', 'artifactChoice', 'artifactReward', 'summary', 'finished'].includes(game.phase) ? game.phase : game.phase === 'intermission' && ui.shopOpen ? 'shop' : null;
    if (!kind || (kind === 'cardChoice' && performance.now() < ui.choiceAfter)) { modal.hidden = true; return; }
    const settled = ledgerSettled();
    const sig = `${kind}|${game.round}|${game.tickets}|${game.balance}|${game.shopOffers?.join()}|${game.pendingChoice?.choices.join()}|${kind==='summary'?'':settled}|${game.freeRerolls}|${JSON.stringify(game.ammo)}|${game.reward}`;
    if (!force && modal.dataset.sig === sig) {
      const next=modal.querySelector('[data-summary-continue]');
      if(next){next.disabled=!settled;next.textContent=settled?summaryAction():'Считаем деньги…';}
      modal.hidden = false; return;
    }
    modal.dataset.sig = sig; clearHover();
    const dialog = el('section', { class: 'aud-dialog', role: 'dialog', 'aria-modal': 'true' });
    if (kind === 'cardChoice') {
      const pending = game.pendingChoice;
      dialog.append(el('span', { class: 'label' }, `${rarityNames[content.bulletTypes.find(b => b.id === pending.bullet).rarity]} челик`),
        el('h2', {}, 'Кто займёт место?'), el('p', { class: 'muted' }, 'Выберите одного зрителя'),
        el('div', { class: 'aud-choice-grid' }, pending.choices.map(key => {const card=choiceCard('character', key, () => {
          const fresh = discover('characters', key); const seat = pending.seat;
          if (!game.chooseCharacter(key)) return;
          sound(fresh ? 'discovery' : 'choice'); react(fresh ? 'happy' : 'nice', voice(fresh ? 'fresh' : 'returning', { name: game.cards[key].name }), 3);
          render(true);
          const target = workshop.querySelector(`[data-edit-seat="${seat}"]`) || seats.get(seat).el;
          const r = target.getBoundingClientRect(); fx.particles(r.left + r.width / 2, r.top + r.height / 2, false, fresh ? 55 : 22);
          target.classList.add('aud-landed'); later(() => target.classList.remove('aud-landed'), 500);
        });if(key===pending.recommended)card.append(el('small',{class:'aud-recommended'},'Под ваш зал'));return card;})));
    } else if (kind === 'artifactChoice') {
      dialog.append(preparationPath('reward'), el('span', { class: 'label' }, 'Награда особого раунда'), el('h2', {}, 'Реликвия для вашего билда'),
        el('div', { class: 'aud-choice-grid' }, game.pendingChoice.choices.map(key => choiceCard('artifact', key, () => {
          discover('artifacts', key); if (game.chooseArtifact(key)) { sound('choice'); render(true); }
        }))));
    } else if (kind === 'artifactReward') {
      const relic = game.relics[game.reward];
      dialog.classList.add('aud-reward-receipt');
      dialog.append(preparationPath('reward'), el('span', { class: 'label' }, 'Артефакт получен'), el('span', { class: 'aud-artifact-art' }, relic.icon), el('h2', {}, relic.name), el('p', {}, game.artifactRule(game.reward)), el('button', { class: 'btn primary big', onclick: () => { game.continueReward(); clearHover(); render(true); } }, 'К магазину →'));
    } else if (kind === 'shop') {
      dialog.classList.add('aud-shop-dialog');
      const ammunition = el('div', { class: 'aud-shop-ammo' }, content.bulletTypes.map(b => el('button', {
          class: `aud-shop-bullet ${b.id}`, style: `--metal:${b.color}`, 'data-buy-bullet': b.id, disabled: game.tickets < b.cost,
          onpointerenter: e => showTip({ type: 'bullet', def: b }, e), onpointermove: moveTip, onpointerleave: clearHover,
          onclick: () => { if (game.buyAmmo(b.id)) { sound('choice'); clearHover(); render(true); } },
        }, el('i', { class: 'aud-cartridge' }), el('strong', {}, b.name), el('span', {}, `${b.cost} 🎟 · Купить`), el('small', {}, `В запасе: ${game.ammo[b.id]}`))));
      const homes = el('div', { class: 'aud-choice-grid aud-house-offers' }, game.shopOffers.map((key, i) => {
          if (!key) return el('div', { class: 'aud-sold' }, '✓', el('span', {}, 'Куплено'));
          const card = choiceCard('house', key, () => {
            const h = game.buyHouse(i); if (!h) return; discover('houses', h.key); ui.selectedHouse = h.uid; sound('choice'); render(true);
          }); card.disabled = game.tickets < game.housePrice(key);
          if(key === game.shopRecommended)card.append(el('small', { class: 'aud-recommended' }, 'Под ваш зал'));
          return el('div', { class: 'aud-offer-slot' }, card, game.freeRerolls > 0 ? el('button', { class: 'btn small aud-free-reroll', disabled: !game.shopOfferPool(i).length, onclick: () => { game.refreshOffer(i); render(true); } }, `Обновить бесплатно · ${game.freeRerolls}`) : null);
        }));
      dialog.append(el('div', { class: 'aud-shop-header' }, el('div', { class: 'aud-shop-heading' }, el('h2', {}, 'Магазин'), el('span', { class: 'aud-shop-meta' }, `Раунд ${game.round}`),el('strong',{class:'aud-shop-tickets','aria-label':`Доступно ${game.tickets} билетов`},`🎟 ${game.tickets}`)), el('button', { class: 'btn primary', onclick: openWorkshop }, 'В зрительный зал →')),
        preparationPath('shop'), el('div', { class: 'aud-shop-stock' },
          el('section', {}, el('div', { class: 'aud-shop-title' }, el('h3', {}, 'Патроны')), ammunition),
          el('section', {}, el('div', { class: 'aud-shop-title' }, el('h3', {}, 'Домики'), el('button', { class: 'btn small', disabled: game.tickets < 1, onclick: () => { game.refreshShop(); render(true); } }, 'Обновить · 1 🎟')), homes)));
    } else if (kind === 'summary') {
      const r = game.result;
      const grade = game.defeatEnabled && game.balance < 0 ? 'Банкротство' : ['Раунд завершён', 'Квота выполнена!', 'Суперуспех!'][r.grade];
      dialog.classList.add('aud-summary'); dialog.append(el('span', { class: 'label' }, `Раунд ${r.round}/27`), el('h2', {}, grade),
        el('div', { class: `aud-summary-total${r.net<0?' aud-loss':''}` }, `${r.net >= 0 ? '+' : '−'}${fmt(Math.abs(r.net))}$`),
        el('div', { class: 'aud-summary-breakdown' }, el('span', {}, `Заработано ${fmt(r.income)}$`), el('span', {}, `Стоимость раунда ${fmt(r.fee)}$`)),
        el('div', { class: 'aud-summary-tickets' }, `+${r.tickets} 🎟`), el('p', { class: 'muted' }, game.balance < 0 ? game.defeatEnabled ? 'После оплаты раунда денег не осталось. Забег окончен.' : 'Диагностика: продолжаем в долг.' : 'Подготовимся к следующему раунду.'),
        el('button', { class: 'btn primary big', 'data-summary-continue':'', disabled: !settled, onclick: () => { if (ledgerSettled()) { game.continueRound(); render(true); } } }, settled ? summaryAction() : 'Считаем деньги…'));
    } else {
      setAuto(false);
      if(!ui.awardChecked){
        ui.awardChecked=true;
        ui.award=awardRun(meta,game,ui.runId,{eligible:!ui.usedDebt&&(game.firstDefeatRound===null||game.outcome==='defeat')});
        if(ui.award){persistMeta();metaView.menu(ui.award);}
      }
      dialog.classList.add('aud-summary'); dialog.append(el('span', { class: 'label' }, `Пройдено ${game.outcome === 'defeat' ? game.round - 1 : game.round} из 27 раундов${ui.debt ? ' · Диагностика' : ''}`), el('h2', {}, game.outcome === 'defeat' ? 'Забег окончен' : game.outcome === 'victory' ? 'Победа!' : 'Тест завершён'),
        el('div', { class: `aud-summary-total${game.balance<0?' aud-loss':''}` }, `${fmt(game.balance)}$`), el('p', { class: 'muted' }, `В зале ${game.people.filter(Boolean).length} зрителей · ${game.artifacts.length} реликвий`),
        el('p',{class:'muted'},ui.award?`+${ui.award.earned} рейтинга · наградных паков: ${ui.award.packs}`:'Диагностический забег: рейтинги и открытия не сохраняются.'),
        testMode?el('small',{class:'muted'},'Тестовая мета: до перезагрузки страницы.'):null,
        el('button', { class: 'btn primary big', onclick: () => metaView.menu(ui.award) }, 'Рейтинги и новый забег'));
    }
    modal.replaceChildren(dialog); modal.hidden = false;
    dialog.tabIndex = -1;
    dialog.onkeydown = e => {
      if (e.key !== 'Tab') return;
      const buttons = [...dialog.querySelectorAll('button:not(:disabled)')]; if (!buttons.length) return;
      const next = (buttons.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
      e.preventDefault(); buttons[next].focus();
    };
    if (!metaView?.open && !modal.contains(document.activeElement)) dialog.focus({ preventScroll: true });
  }
  function clearHover() {
    ui.hover = null; tip.hidden = true;
    for (const d of cells.values()) { d.el.classList.remove('aud-preview-up', 'aud-preview-down', 'aud-linked', 'aud-in-range', 'aud-influence-source', 'aud-influence-range', 'aud-influence-buff', 'aud-influence-debuff', 'aud-influence-activation', 'aud-influence-potential'); d.el.querySelector('.aud-delta')?.remove(); }
    if(game?.phase==='building'&&ui.placementSeat!=null)renderInfluence();
  }
  function renderInfluence() {
    for (const d of cells.values()) d.el.classList.remove('aud-influence-source', 'aud-influence-range', 'aud-influence-buff', 'aud-influence-debuff', 'aud-influence-activation', 'aud-influence-potential');
    const placed=game.phase==='building'?game.people[ui.placementSeat]:null;
    const info = ui.hover || (placed?.at!=null?{type:'person',person:placed}:null); if (!info) return;
    let targets = [], source = null;
    if (info.type === 'person' && info.person.at != null) { source = coord(ROAD[info.person.at]); targets = game.characterTargets(info.person); }
    if(info.placement){source=coord(ROAD[info.placement.at]);targets=info.placement.targets;}
    if (info.type === 'house' && info.house.at != null) { source = info.house.at; targets = game.houseTargets(info.house); }
    if (info.type === 'sign') {
      const index = game.field.findIndex(c => c.sign === info.sign); if (index < 0) return;
      source = coord(ROAD[index]);
      targets = game.signCells(index).map(at => {const sign=game.field[at].sign;return { at, kind: (game.signFactor(info.sign)>1) !== (sign&&['cash','penalty'].includes(sign.kind)&&game.isNegativeSign(sign)) ? 'buff' : 'debuff' };});
    }
    if (source != null && ui.hover) cells.get(source)?.el.classList.add('aud-influence-source');
    for (const target of targets) {
      const d = cells.get(coord(ROAD[target.at])); if (!d) continue;
      d.el.classList.add('aud-influence-range');
      const sign=game.field[target.at].sign;
      const character=info.type==='person'||!!info.placement;
      if (!sign || info.type==='sign' || character&&(target.kind==='activation'||['cash','penalty'].includes(sign.kind)) || info.type==='house'&&info.house.key==='radio'&&sign.kind==='multiply') d.el.classList.add(`aud-influence-${target.kind==='activation'&&sign&&game.isNegativeSign(sign)?'debuff':target.kind}`);
    }
  }
  function moveTip(e) {
    if (!e) return;
    ui.tipPos = [e.clientX, e.clientY];
    const r = tip.getBoundingClientRect();
    tip.style.left = `${Math.max(8, Math.min(innerWidth - r.width - 8, e.clientX + 22))}px`;
    tip.style.top = `${Math.max(8, Math.min(innerHeight - r.height - 8, e.clientY + 18))}px`;
  }
  function showTip(info, e) {
    ui.hover = info;
    let body = '';
    if (info.type === 'bullet') {
      const b = info.def;
      body = `<div class="aud-tip-head"><span class="aud-tip-bullet ${b.id}" style="--metal:${b.color}"><i class="aud-cartridge"></i></span><div><small>${b.cost} 🎟 · в запасе ${game.ammo[b.id]}</small><b>${esc(b.name)} пуля</b></div></div><p>${b.id === 'diamond' ? 'Навсегда убирает зрителя и его кресло.' : `Заменяет зрителя. Выберите одного из трёх ${b.rarity === 'common' ? 'обычных' : b.rarity === 'rare' ? 'необычных' : 'уникальных'} челиков.`}</p>${b.id === 'diamond' ? '' : '<small class="aud-tip-note">Накопленный рост заменяемого зрителя пропадёт.</small>'}`;
    } else if (info.type === 'person' || info.type === 'cardDef') {
      const p = info.person, def = info.def || game.cards[p.key], value = p ? p.at != null ? game.fieldIncome(p) : p.permanent : def.income;
      body = `<div class="aud-tip-head">${art(def)}<div><small>${rarityNames[def.rarity]}</small><b>${esc(def.name)}</b><strong>$${fmt(value)} за проезд</strong></div></div><p>${esc(def.rule)}</p>`;
      if (p && p.permanent > def.income) body += `<small class="aud-permanent">Постоянный рост +$${fmt(p.permanent - def.income)}</small>`;
      if (p?.at != null && game.fieldFactor(p.at) !== 1) body += `<small class="aud-tip-note">Зона клетки: ×${Number(game.fieldFactor(p.at).toFixed(2))}</small>`;
      if(p?.at!=null && game.hasRadius(p))body+=`<small class="aud-tip-note">Радиус соседства: ${game.characterRadius(p)} в каждую сторону.</small>`;
      if (p?.key === 'soundman' && p.at != null) body += '<small class="aud-tip-note">Пунктиром — возможные получатели следующих выплат.</small>';
      if (info.replacement) body += `<div class="aud-tip-note">После замены: $${fmt(info.replacement)} за проезд</div>`;
      if (info.note) body += `<div class="aud-tip-note">${esc(info.note)}</div>`;
    } else if (info.type === 'house' || info.type === 'houseDef') {
      const def = info.def || game.homes[info.house.key];
      body = `<div class="aud-tip-head">${art(def, true)}<div><small class="aud-rarity-${def.rarity}">${esc(rarityNames[def.rarity])} домик · ${def.cost} 🎟</small><b>${esc(def.name)}</b></div></div><p>${esc(def.rule)}</p>`;
      if(info.type==='house'&&info.house.profession)body+=`<small class="aud-tip-note">↗ ${esc(game.cards[info.house.profession].name)} · ${info.house.manualRound===game.round?'ручное место до конца раунда':'автоматическое размещение'}</small>`;
      if(def.key==='bookmaker')body+=`<small class="aud-tip-note">Сейчас +${fmt(Math.floor(game.onField().reduce((n,p)=>n+game.income(p),0)*def.value/100))} каждому получателю, до множителей.</small>`;
      if (info.type === 'house' && info.house.at != null && game.canEditHouses) body += '<small class="aud-tip-note">Выстрел вернёт домик в руку. Привязка возобновится в следующем раунде.</small>';
    } else if (info.type === 'artifact') {
      const def = game.relics[info.key]; body = `<div class="aud-tip-head"><span class="aud-tip-relic">${def.icon}</span><b>${esc(def.name)}</b></div><p>${esc(game.artifactRule(info.key))}</p>`;
      if (info.key === 'coupon' && game.artifacts.includes('coupon')) body += `<small>Осталось покупок: ${game.couponUses}</small>`;
    } else if (info.type === 'sign') {
      const s = info.sign;
      const targets = game.signLength(s);
      const rule = ['cash','penalty'].includes(s.kind) ? `${game.isNegativeSign(s)?'Списывает деньги. Прибавки к доходу смягчают штраф.':'Приносит деньги.'} Учитель и Тренер меняют сумму. Зоны и заряды умножают выплату, в том числе штраф. Повторная активация срабатывает ещё раз.` : `${game.signFactor(s) < 1 ? 'Уменьшает' : 'Усиливает'} выплаты следующих ${targets} клеток по направлению запуска, включая повторы и денежные таблички.`;
      body = `<b class="aud-tip-formula">${esc(game.signLabel(s))}</b><p>${rule}</p>${s.temp?`<small class="aud-tip-note">Прибавка до конца запуска: +$${fmt(s.temp)}</small>`:''}`;
    } else body = `<b>${esc(info.title || '')}</b><p>${esc(info.note || '')}</p>`;
    tip.innerHTML = body; tip.hidden = false; moveTip(e || { clientX: ui.tipPos[0], clientY: ui.tipPos[1] }); renderInfluence();
  }
  function hoverCell(index, e) {
    clearHover(); const p = game.personAt(index), s = game.field[index].sign;
    if (s) { showTip({ type: 'sign', sign: s }, e); return; }
    if (game.phase === 'building' && ui.selectedSeat != null && ui.selectedHouse == null) {
      const preview = game.previewPlacement(ui.selectedSeat, index);
      if (preview) {
        for (const change of preview.changes) {
          const d = cells.get(coord(ROAD[change.at]));
          d.el.classList.add(change.delta > 0 ? 'aud-preview-up' : 'aud-preview-down');
          d.el.append(el('span', { class: `aud-delta ${change.delta < 0 ? 'negative' : ''}` }, `${change.delta > 0 ? '+' : '−'}${fmt(Math.abs(change.delta))}$`));
        }
        const incoming = game.people[ui.selectedSeat];
        showTip(p ? { type: 'person', person: p, replacement: preview.ownIncome, placement:preview } : { type: 'person', person: incoming, placement:preview, note: `На этой клетке: $${fmt(preview.ownIncome)} за проезд` }, e);
        return;
      }
    }
    if (p) showTip({ type: 'person', person: p }, e); else showTip({ title: 'Пустое место', note: 'Сюда можно поставить зрителя из очереди.' }, e);
  }
  function hoverHouse(at, e) {
    clearHover(); const h = game.houses.find(h => h.at === at) || game.houses.find(h => h.uid === ui.selectedHouse);
    if (!h) return;
    const radius = ['school', 'gym', 'farm','players_club'].includes(h.key) ? 3 : 1;
    for (const c of ROAD) if (Math.abs(c[0] - xy(at)[0]) + Math.abs(c[1] - xy(at)[1]) <= radius) cells.get(coord(c)).el.classList.add('aud-in-range');
    showTip({ type: 'house', house: h }, e);
  }
  function hoverSeat(seat, e) {
    const p = game.people[seat]; if (!p) { showTip({ title: 'Пустое кресло', note: 'Этот зритель навсегда исключён из колоды.' }, e); return; }
    showTip({ type: 'person', person: p, note: ui.bullet ? ui.bullet === 'diamond' ? 'Удалить зрителя и его кресло навсегда.' : 'Заменить зрителя. Его постоянный рост будет потерян.' : seat >= game.activeSeats ? `Вступит в игру в ${1 + Math.floor(seat / 12)} акте.` : null }, e);
  }
  function react(pose, text, priority = 1, force = false) {
    if (!force && performance.now() < ui.hostUntil && priority <= ui.hostPriority) return;
    ui.hostUntil = performance.now() + Math.max(4200, Math.min(7000, text.length * 60)) / testRate; ui.hostPriority = priority;
    hostImg.src = content.hostBase + `${pose}.png`; hostText.textContent = text; hostText.hidden = false;
    host.classList.remove('reacting'); void host.offsetWidth; host.classList.add('reacting', 'aud-speaking');
  }
  function speakOnce(cue, pose, priority = 1, context = {}) {
    if (spokenCues.has(cue) || performance.now() < ui.hostUntil && priority <= ui.hostPriority) return;
    spokenCues.add(cue); react(pose, voice(cue, context), priority);
  }
  function showEcho(e) {
    const from = cells.get(coord(ROAD[e.from]))?.el.getBoundingClientRect(), to = cells.get(coord(ROAD[e.at]))?.el.getBoundingClientRect();
    if (!from || !to) return;
    const x = from.left + from.width / 2, y = from.top + from.height / 2, tx = to.left + to.width / 2, ty = to.top + to.height / 2;
    const delay = reduced() ? 0 : (e.ordinal - 1) * 90;
    const beam = el('i', { class: 'aud-echo-beam', style: `left:${x}px;top:${y}px;width:${Math.hypot(tx - x, ty - y)}px;transform:rotate(${Math.atan2(ty - y, tx - x)}rad)` });
    const label = el('b', { class: 'aud-echo-label', style: `left:${tx}px;top:${ty}px` }, `ЭХО ×${e.ordinal}`);
    document.body.append(beam, label);
    animate(beam, [{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { duration: reduced() ? 40 : 340, delay, fill: 'both' }).finished.finally(() => beam.remove());
    animate(label, [{ opacity: 0, transform: 'translate(-50%,-10%) rotate(-8deg) scale(.65)' }, { opacity: 1, transform: 'translate(-50%,-70%) rotate(-8deg) scale(1.1)', offset: .3 }, { opacity: 0, transform: 'translate(-50%,-150%) rotate(-8deg) scale(1)' }], { duration: reduced() ? 80 : 650, delay, fill: 'both' }).finished.finally(() => label.remove());
  }
  function renderTools() {
    drawer.hidden = !ui.tools; document.getElementById('toolsBtn').setAttribute('aria-pressed', String(ui.tools));
    if (!ui.tools) return;
    if (drawer.contains(document.activeElement) && document.activeElement.matches('input')) return;
    drawer.innerHTML = `<div class="spread"><b>Инструменты</b><button class="btn small" id="audCloseTools">×</button></div><p class="muted">Seed: ${game.seed} · ${Math.floor((performance.now() - ui.started) / 60000)} мин${testMode ? ` · ТЕСТ ×${testRate}` : ''}</p>${testMode ? `<button class="btn small" id="audTestRate">${testRate > 1 ? 'Обычный темп эффектов' : 'Ускорить тест ×20'}</button>` : ''}<div class="aud-source-totals">${Object.entries(game.sourceTotals).map(([key, n]) => `<div><span>${({ people: 'Зрители', signs: 'Таблички', houses: 'Домики', artifacts: 'Артефакты', fees: 'Раунды' })[key]}</span><b>${fmt(n)}$</b></div>`).join('')}</div><div class="aud-debug-log">${game.log.slice(-40).reverse().map(s => `<div>${esc(s)}</div>`).join('')}</div>`;
    document.getElementById('audCloseTools').onclick = () => { ui.tools = false; renderTools(); };
    if (testMode) document.getElementById('audTestRate').onclick = () => { testRate = testRate > 1 ? 1 : 20; fx.rate = testRate; renderTools(); };
    const moneyControls = el('details', { class: 'aud-money-controls', open: ui.moneyControlsOpen, ontoggle: e => { ui.moneyControlsOpen = e.currentTarget.open; } }, el('summary', {}, 'Денежные эффекты'),
      el('div', { class: 'aud-money-controls-grid' }, ['От', 'Цвет', 'Размер', 'Задержка'].map(t => el('small', {}, t)), moneyTiers.map((tier, i) => [
        el('button', { class: 'btn small', 'aria-label': `Показать ${tier.min}$`, onclick: () => fx.popup(tier.min, coord(ROAD[game.onField()[0]?.at ?? 0])) }, `${tier.min}$`),
        el('input', { type: 'color', value: tier.color, 'aria-label': `Цвет от ${tier.min}$`, oninput: e => { tier.color = e.target.value; } }),
        el('input', { type: 'number', min: 16, max: 96, value: tier.size, 'aria-label': `Размер от ${tier.min}$`, oninput: e => { if (e.target.value !== '') tier.size = Math.max(16, Math.min(96, +e.target.value)); } }),
        el('input', { type: 'number', min: 0, max: 3000, step: 50, value: tier.holdMs, 'aria-label': `Задержка от ${tier.min}$`, oninput: e => { if (e.target.value !== '') tier.holdMs = Math.max(0, Math.min(3000, +e.target.value)); } }),
      ])));
    drawer.append(el('label', { class: 'aud-debt-control' }, el('input', { type: 'checkbox', id: 'audDebtMode', checked: ui.debt, onchange: e => { ui.debt = e.target.checked;if(ui.debt)ui.usedDebt=true; game.defeatEnabled = !ui.debt; game.touch(); render(true); } }), 'Продолжать в долг (диагностика)'), moneyControls);
    if(testMode)drawer.append(el('button',{class:'btn','data-meta-preview':'',onclick:()=>{
      const preview={...game,content,phase:'finished',outcome:'victory',round:27,difficulty:'standard'};
      const award=awardRun(meta,preview,`preview-${crypto.randomUUID()}`);metaView.menu(award);
    }},'Проверить наградной экран'));
  }
  function openCollection() {
    clearHover(); collection.hidden = false;
    const renderCollection = () => {
      const list = content[ui.collectionTab];
      collection.replaceChildren(el('section', { class: 'aud-dialog aud-collection-dialog', role: 'dialog', 'aria-modal': 'true' },
        el('div', { class: 'spread' }, el('h2', {}, 'Коллекция'), el('button', { class: 'btn', onclick: () => { collection.hidden = true; clearHover(); } }, 'Закрыть')),
        el('div', { class: 'aud-collection-tabs' }, [['characters', 'Челики'], ['houses', 'Домики'], ['artifacts', 'Артефакты']].map(([key, title]) => el('button', { class: 'btn', 'aria-pressed': String(ui.collectionTab === key), onclick: () => { ui.collectionTab = key; renderCollection(); } }, title))),
        el('div', { class: 'aud-collection-grid' }, list.map(def => {
          const seen = discovered.has(`${ui.collectionTab}:${def.key}`)||meta.unlocked.includes(`${ui.collectionTab}:${def.key}`);
          const entry = el('button', { class: `aud-collection-item ${seen ? def.rarity||'' : 'unknown'}`, html: seen ? `${ui.collectionTab === 'artifacts' ? `<span>${def.icon}</span>` : art(def, ui.collectionTab === 'houses')}<b>${esc(def.name)}</b>${ui.collectionTab==='houses'?`<small class="aud-rarity-${def.rarity}">${esc(rarityNames[def.rarity])} · ${def.cost} 🎟</small>`:''}` : `<span>${def.unlock?'🔒':'?'}</span><small>${def.unlock?'В наградных паках':'Не найдено'}</small>` });
          if (seen) { entry.onpointerenter = e => showTip(ui.collectionTab === 'artifacts' ? { type: 'artifact', key: def.key } : { type: ui.collectionTab === 'houses' ? 'houseDef' : 'cardDef', def }, e); entry.onpointermove = moveTip; entry.onpointerleave = clearHover; }
          return entry;
        }))));
    };
    renderCollection();
  }
  let audio;
  function sound(kind) {
    if (testMode) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume().catch(() => {});
      const tones = kind === 'discovery' ? [523, 659, 784, 1046] : kind === 'shot' ? [100, 65] : kind === 'launch' ? [220, 440, 660] : [523, 784];
      tones.forEach((hz, i) => { const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime + i * .07; o.type = kind === 'shot' ? 'sawtooth' : 'triangle'; o.frequency.setValueAtTime(hz, t); v.gain.setValueAtTime(.025, t); v.gain.exponentialRampToValueAtTime(.001, t + .16); o.connect(v); v.connect(audio.destination); o.start(t); o.stop(t + .17); });
    } catch { /* audio is optional */ }
  }
  function consumeEvents() {
    if (voiceRound !== game.round) { voiceRound = game.round; spokenCues.clear(); }
    for (const e of game.drainEvents()) {
      if (e.t === 'score') { pendingEvents.push(e); continue; }
      if (e.t === 'growth' && e.at != null) {
        const d = cells.get(coord(ROAD[e.at])); d?.el.classList.add('aud-growth'); later(() => d?.el.classList.remove('aud-growth'), 400);
        if (e.permanent) speakOnce('growth', 'nice', 1);
      }
      if (e.t === 'sign') {
        const d = cells.get(coord(ROAD[e.at])); d?.el.classList.add('aud-sign-hit'); later(() => d?.el.classList.remove('aud-sign-hit'), 450);
        if (game.field[e.at].sign?.kind === 'multiply' && game.field[e.at].sign.value > 1) speakOnce('sign', 'points', 1);
      }
      if (e.t === 'payout') {
        game.note(`${game.cards[game.people[e.seat]?.key]?.name || 'Зритель'}: +${fmt(e.value)}$${e.factor !== 1 ? ` (×${Number(e.factor.toFixed(2))})` : ''}`);
        if (e.factor >= 3) speakOnce('multiplied', 'money_rain', 2);
      }
      if (e.t === 'loop' && game.onField().some(p => ['trucker', 'runner'].includes(p.key))) speakOnce('loop', 'points', 1);
      if (e.t === 'stop') speakOnce('stop', 'nice', 1);
      if (e.t === 'rewind') speakOnce('rewind', 'points', 2);
      if(e.t==='houseFollow'&&e.at!=null){const d=cells.get(e.at);d?.el.classList.add('aud-home-follow');later(()=>d?.el.classList.remove('aud-home-follow'),500);}
      if (e.t === 'echo') { showEcho(e); speakOnce('echo', 'money_rain', 2); }
      if (e.t === 'host') react(e.pose, e.text, e.priority, true);
      if (e.t === 'gift') { discover('houses', e.house); ui.selectedHouse = game.houses.at(-1).uid; react('happy', voice('gift'), 4); }
      if (e.t === 'diamondDrop') { react('happy', voice('diamond'), 4); sound('discovery'); }
      if (e.t === 'purchase') speakOnce(e.kind === 'house' ? 'house' : 'ammo', 'points', 2, { name: game.homes[e.key]?.name });
      if (e.t === 'artifactGained') { discover('artifacts', e.key); react('happy', voice('relic'), 3); }
      if (e.t === 'characterGained') discover('characters', e.key);
      if (e.t === 'queueReturned') returnQueueToHall(e.seats);
      if (e.t === 'roundEnded') react(e.grade === 2 ? 'money_rain' : e.grade === 1 ? 'happy' : 'nice', voice(['below', 'success', 'super'][e.grade]), 4);
    }
  }
  function flushMoney() {
    const grouped = new Map();
    for (const e of pendingEvents) { const key = `${e.coord}:${e.value < 0}`; const prev = grouped.get(key); if (prev) prev.value += e.value; else grouped.set(key, { ...e }); }
    pendingEvents = [];
    if (fx.round !== game.round) wallet.classList.remove('gpt-quota-cleared');
    fx.accept(game.round, game.balance, [...grouped.values()]);
    lastMoney = performance.now();
  }
  function frame(now) {
    const dt = lastFrame ? Math.min(.1, (now - lastFrame) / 1000) : 1 / 60; lastFrame = now;
    if(!metaView?.open)game.step(dt, (+prefs.speed || 1) * testRate); consumeEvents();
    if (fx.round!==game.round || pendingEvents.length && (now - lastMoney > 120 / testRate || game.phase !== 'running')) flushMoney();
    if (game.phase === 'settling' && ledgerSettled()) { game.settleRound(); consumeEvents(); flushMoney(); }
    if (ui.auto && testStopAt && !testStopReached && game.round >= testStopAt && game.phase === 'intermission' && ledgerSettled()) {
      testStopReached = true; setAuto(false);
    }
    const choicePause = ['summary', 'artifactChoice', 'artifactReward', 'cardChoice'].includes(game.phase) ? 800 : 340;
    if (ui.auto && !metaView?.open && collection.hidden && !ui.shotBusy && !ui.arriving.size && now - lastAuto > choicePause / testRate && !['running', 'settling', 'finished'].includes(game.phase)) {
      if (!['summary', 'artifactChoice', 'artifactReward'].includes(game.phase) || ledgerSettled()) { game.autoAction(ui.autoMode); consumeEvents(); lastAuto = now; }
    }
    if (now > ui.hostUntil && ui.hostPriority >= 0) { hostImg.src = content.hostBase + 'idle.png'; hostText.hidden = true; ui.hostPriority = -1; host.classList.remove('aud-speaking'); }
    render();
    if (testMode) for (const animation of document.getAnimations()) if (animation instanceof CSSAnimation || animation instanceof CSSTransition) animation.playbackRate = testRate;
    requestAnimationFrame(frame);
  }
  window.pod = { get game() { return game; }, data, restart, run(seconds = 1) { game.step(seconds, 1); consumeEvents(); flushMoney(); render(true); return game.phase; } };
  metaView=new AudienceMetaView({el,content,meta,save:persistMeta,art,sound,reduced,clearTip:clearHover,moveTip,temporary:testMode,
    tip:(type,def,e)=>showTip(type==='artifacts'?{type:'artifact',key:def.key}:{type:type==='houses'?'houseDef':'cardDef',def},e),
    start:difficulty=>restart(undefined,difficulty)});
  restart(undefined,testMode?new URLSearchParams(location.search).get('difficulty')||'standard':'standard');
  if(!testMode&&!autoParam)metaView.menu();
  requestAnimationFrame(frame);
}
