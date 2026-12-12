import { Game, STATE, Item, Runner, BONUS_CELLS } from './engine.js?v=b92b482856';
import { ProfessionBonuses } from './poker-professions.js?v=b92b482856';
import { compatiblePacks, pickBuildItems, shopBuild } from './poker-shop.js?v=b92b482856';

export const POKER_PHASE = Object.freeze({
  Placement: 'placement', Deal: 'deal', Merge: 'merge', Ready: 'ready', Shoot: 'shoot', Hit: 'hit',
  Launch: 'launch', Spin: 'spin', Collect: 'collect', Intermission: 'intermission',
});
const shuffled = (a, rng) => {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) { const j = rng.int(0, i); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};

// Uses v18's mechanics, recipes, shop and ball. Only this slot has a new turn cycle.
export class PokerGame extends Game {
  constructor(data, options = {}) {
    super(data, options);
    this.poker = { stage: 1, moves: 3, phase: POKER_PHASE.Intermission, due: 0, dealt: 0, total: 0, merges: 0, serial: 0 };
    this.professions = new ProfessionBonuses(this);
    this.pokerRate = options.presentationRate ?? 1;
    this.maxBullets = 3; this.minToRunBullets = 0; this.bullets = 3;
    this.allowedToRun = false;
    this.installPokerRules();
  }
  installPokerRules() {
    // Keep the original family links for recipes/collection, but disable ball upgrades.
    const r = this.roulette, check = r.checkReplaceOnTrigger.bind(r);
    const fx = r.fx.bind(r);
    r.fx = event => fx({ ...event,
      ...(event.coord == null && event.item?.parent ? { coord: event.item.parent.coord } : {}),
      ...(event.t === 'swap' && event.combo ? { pokerCombo: this.poker.merges } : {}),
    });
    const emit = r.pushEvent.bind(r);
    r.pushEvent = event => { if (!(this.skipPokerEnd && event.type === 'RoundEnded')) emit(event); };
    r.checkReplaceOnTrigger = (cell, item, trigger, value) => {
      if (trigger !== 'OnBallStop') check(cell, item, trigger, value);
    };
    // Recipe resolution is deliberately paced, and rechecked after every transformation.
    r.replaceUpdate = () => { r.changed.clear(); };
    for (const cell of r.cells.values()) if (cell.onRoad) {
      const setItem = cell.setMainItem.bind(cell);
      cell.setMainItem = it => { if (it) this.professions.apply(it); setItem(it); };
      const entered = cell.runnerEntered.bind(cell), stopped = cell.runnerStopped.bind(cell);
      cell.runnerEntered = runner => { this.slotBonusesAt(cell, 'pass'); entered(runner); };
      cell.runnerStopped = runner => { this.slotBonusesAt(cell, 'stop'); stopped(runner); };
    }
  }

  delay(seconds) { return seconds / this.pokerRate; }
  phase(name, seconds = 0) {
    Object.assign(this.poker, { phase: name, due: this.clock + this.delay(seconds), serial: this.poker.serial + 1 });
    this.allowedToRun = [POKER_PHASE.Ready, POKER_PHASE.Shoot, POKER_PHASE.Launch].includes(name);
  }
  updateNextItem() { this.nextItemsUpdated = true; this.nextItems = []; this.nextItem = null; this.emptyShots = false; }
  returnQueue() { this.updateNextItem(); }
  prepareShotQueue() {
    this.nextItems = Array.from({ length: this.bullets }, () => this.samplePool()).reverse();
    this.nextItem = this.nextItems.pop() || null;
    this.nextItemsUpdated = true;
  }
  shootUpgradeTarget() { return null; }
  canShootCell(cell) {
    return this.state === STATE.Building && this.poker?.phase === POKER_PHASE.Shoot &&
      this.bullets > 0 && !!this.nextItem && cell?.onRoad && !!cell.mainItem;
  }
  canPlay() { return this.state === STATE.Building && [POKER_PHASE.Ready, POKER_PHASE.Shoot, POKER_PHASE.Launch].includes(this.poker.phase); }
  fillSilhouettes() {
    const settings = this.data.items.c_start_chel_1;
    for (const coord of this.roulette.field.road) {
      const cell = this.roulette.cells.get(coord);
      if (!cell.mainItem) cell.setMainItem(new Item(this, settings));
    }
  }
  newRound() {
    super.newRound();
    if (!this.poker || this.state === STATE.Victory) return;
    this.poker.stage = 1;
    this.poker.moves = this.roundRules().includes('Marathon') ? 1 : 3;
    // Marathon keeps its original ×3 distance rule and uses only one ball.
    const first = this.runnersDeck[0];
    if (first) this.runnersDeck = Array.from({ length: this.poker.moves }, (_, i) => {
      if (i < this.runnersDeck.length) return this.runnersDeck[i];
      const run = new Runner(this, first.settings);
      this.initializeTagColored(run); run.initializeMainValue(this.rng); return run;
    });
    this.runnersDeck = this.runnersDeck.slice(0, this.poker.moves);
    this.ballsTotal = this.poker.moves;
    this.phase(POKER_PHASE.Intermission);
  }

  refillField() {
    if (!this.poker || this.state !== STATE.Building) return;
    if (this.poker.stage === 1) this.collectField(false);
    if (this.bonusRound !== this.roundNumber) this.placeBonusCells();
    this.poker.dealt = 0;
    this.poker.merges = 0;
    this.mergeSeen = new Set();
    this.poker.armed = false;
    this.poker.total = 0;
    this.updateNextItem();
    this.fillSilhouettes();
    this.bullets = 3;
    if (this.poker.stage === 1) this.phase(POKER_PHASE.Placement);
    else this.beginDeal();
  }
  placeSpectators() {
    if (this.state !== STATE.Building || this.poker.phase !== POKER_PHASE.Placement) return false;
    this.beginDeal(); return true;
  }
  beginDeal() {
    this.dealOrder = shuffled(this.roulette.field.road.map(k => this.roulette.cells.get(k)).filter(c => this.freeSeat(c)), this.rng);
    this.poker.total = Math.min(this.data.meta.engine.poker.spectators, this.dealOrder.length);
    this.dealCards = Array.from({ length: this.poker.total }, () => this.samplePool());
    this.phase(POKER_PHASE.Deal, .15);
  }
  freeSeat(cell) { return !cell.mainItem || this.isSilhouette(cell.mainItem.id); }
  spectatorPools() { return [this.deckPacks, this.tempDeckPacks].filter(deck => deck?.total()); }
  samplePool() {
    const pools = this.spectatorPools();
    let n = this.rng.int(1, Math.max(1, pools.reduce((sum, deck) => sum + deck.total(), 0)));
    let deck = null;
    for (const pool of pools) {
      if (n <= pool.total()) { deck = pool; break; }
      n -= pool.total();
    }
    const source = deck?.items.find(it => (n -= deck.itemCount(it)) <= 0);
    if (!source) return new Item(this, this.data.items.c_start_chel_1);
    this.professions.apply(source);
    const card = source.duplicate();
    card.pokerProfessionApplied = { ...source.pokerProfessionApplied };
    card.pokerProfessionMoney = source.pokerProfessionMoney || 0;
    if (deck === this.tempDeckPacks) card.roundChel = true;
    if (this.roundRules().includes('Monochrome')) this.initializeTagColored(card);
    return card;
  }
  dealOne() {
    if (this.poker.dealt >= this.poker.total) {
      this.mergeAfter = POKER_PHASE.Ready;
      this.phase(POKER_PHASE.Merge, .35); return;
    }
    // Placement effects may fill another reserved seat; never replace its spectator.
    let cell;
    while (this.dealOrder.length && !cell) {
      const next = this.dealOrder.shift();
      if (this.freeSeat(next)) cell = next;
    }
    if (!cell) { this.poker.total = this.poker.dealt; this.dealOne(); return; }
    const card = this.dealCards[this.poker.dealt++];
    cell.setMainItem(card);
    this.roulette.fx({ t: 'pokerDeal', coord: cell.coord, key: card.settings.key || card.id, index: this.poker.dealt });
    this.roulette.pushEvent({ type: 'ItemPlaced', item: card });
    this.poker.due = this.clock + this.delay(.105);
    this.flush();
  }
  collectField(animate = true) {
    const r = this.roulette;
    for (const cell of r.cells.values()) if (cell.onRoad && cell.mainItem) {
      const it = cell.mainItem;
      // Field spectators are copies; their changes never overwrite the draw pool.
      cell.durations = cell.durations.filter(d => !d.mainItem);
      if (!this.isSilhouette(it.id) && !it.roundChel && !it.specialChel) {
        if (animate) r.fx({ t: 'pokerReturn', coord: cell.coord, key: it.settings.key || it.id });
      }
      cell.setMainItem(null);
    }
    this.fillSilhouettes();
    this.flush();
  }
  applyProfessionHouseEffect(house, m, effect) { return this.professions?.grant(house, m, effect) || false; }
  professionBonusMoney(item) { return item.pokerProfessionMoney || 0; }
  refillShop() {
    this.pokerShopSelection = true;
    this.pokerHouseBuildPending = true;
    this.pokerGuaranteedPackSlot = this.rng.int(0, 2);
    const counts = this.shopPackHouses.fillCount;
    this.shopPackHouses.fillCount = [...counts];
    // Three base house offers; keep the existing rarity mix on average.
    while (this.shopPackHouses.fillCount.reduce((a, n) => a + n, 0) > 3) {
      const slots = this.shopPackHouses.fillCount.map((n, i) => n > 0 ? i : -1).filter(i => i >= 0);
      this.shopPackHouses.fillCount[this.rng.pick(slots)]--;
    }
    try {
      const result = super.refillShop();
      this.pokerGuaranteedPack = this.shopPacks[this.pokerGuaranteedPackSlot];
      return result;
    } finally {
      this.shopPackHouses.fillCount = counts;
      this.pokerShopSelection = false; this.pokerHouseBuildPending = false;
    }
  }
  deckPick(src, count, weights, duplicates) {
    const shopping = this.pokerShopSelection || this.state === STATE.Shopping;
    const sources = [...(this.shopPackHouses?.fillSources || []), ...(this.shopPacksSettings || []).flatMap(p => p.fillSources)];
    if (shopping && this.deckPacks && count >= 0 && sources.includes(src.id)) {
      const useful = shopBuild(this).useful;
      const house = this.shopPackHouses.fillSources.includes(src.id);
      const guaranteed = house ? this.pokerHouseBuildPending :
        (this.pokerOpeningPack ?? (this.pokerShopSelection && this.shopPacks.length === this.pokerGuaranteedPackSlot));
      const choices = pickBuildItems(this, src, count, weights, duplicates, useful, guaranteed);
      if (house && choices.some(useful)) this.pokerHouseBuildPending = false;
      return choices;
    }
    return super.deckPick(src, count, weights, duplicates);
  }
  tierPickPack(packs, cfg) {
    const rolled = super.tierPickPack(packs, cfg);
    if (!this.pokerShopSelection || this.shopPacks.length !== this.pokerGuaranteedPackSlot) return rolled;
    return this.rng.pick(compatiblePacks(this, packs, this.packTier(rolled))) || rolled;
  }
  buyPack(pack) {
    this.pokerOpeningPack = pack === this.pokerGuaranteedPack;
    try {
      const ok = super.buyPack(pack);
      if (ok) for (const it of this.shopPack.items) this.professions.apply(it);
      return ok;
    } finally { this.pokerOpeningPack = null; }
  }
  takeFromPack(item) {
    // The card preview already includes profession upgrades; keep that ledger on its copy.
    const applied = item.pokerProfessionApplied;
    const professionMoney = item.pokerProfessionMoney || 0;
    const known = this.deckPacks.items.find(it => it.id === item.id);
    const ok = super.takeFromPack(item);
    if (ok && !known) {
      const added = this.deckPacks.items.find(it => it.id === item.id);
      if (applied) added.pokerProfessionApplied = { ...applied };
      added.pokerProfessionMoney = professionMoney;
      this.professions.apply(added);
    }
    return ok;
  }
  returnHouses() {
    for (const cell of this.roulette.cells.values()) if (!cell.onRoad && cell.mainItem?.type === 'House') {
      const house = cell.mainItem;
      this.roulette.fx({ t: 'pokerReturn', coord: cell.coord, key: house.settings.key || house.id, house: true });
      cell.durations = cell.durations.filter(d => !d.mainItem);
      cell.setMainItem(null); house.ownRoulette = null; house.heat = 0;
      this.handDeck.append(house, 1, false);
    }
  }
  mergeCandidate() {
    const r = this.roulette;
    for (const cell of r.cells.values()) {
      if (!cell.mainItem) continue;
      const rule = this.data.replaceItems.find(rule => rule.itemToReplace === cell.mainItem.id &&
        rule.replacementItem !== cell.mainItem.id && r.replaceRuleFulfilled(rule, cell.coord));
      if (rule) return { cell, rule };
    }
    return null;
  }
  resolveOneMerge() {
    const next = this.mergeCandidate();
    if (next) {
      const signature = [...this.roulette.cells.values()].map(c => c.mainItem?.id || '').join('|');
      if (this.mergeSeen.has(signature)) throw new Error('Цикл рецептов в «Покер v1»');
      this.mergeSeen.add(signature);
      this.poker.merges++;
      this.roulette.replaceCellItem(next.cell, next.rule.replacementItem, false);
      this.flush();
      this.poker.due = this.clock + this.delay(.34);
      return;
    }
    if (this.mergeAfter === POKER_PHASE.Ready && !this.nextItem) this.prepareShotQueue();
    this.phase(this.mergeAfter, .15);
  }
  startShooting() {
    if (this.state !== STATE.Building || this.poker.phase !== POKER_PHASE.Ready) return false;
    this.poker.armed = true;
    this.phase(POKER_PHASE.Shoot); return true;
  }
  replacementPool() {
    return [...new Set(this.spectatorPools().flatMap(deck => deck.items.map(it => it.settings.key || it.id)))];
  }
  shootField(cell) {
    if (this.state === STATE.Building && ['ready', 'shoot', 'launch'].includes(this.poker.phase) && cell?.mainItem?.type === 'House') {
      const house = cell.mainItem;
      this.roulette.pushEvent({ type: 'ItemRemoved', item: house });
      cell.setMainItem(null); this.handDeck.append(house, 1, false);
      this.flush(); return true;
    }
    if (!this.canShootCell(cell)) return false;
    const victim = cell.mainItem, card = this.nextItem, id = card.settings.key || card.id;
    this.bullets--;
    this.pendingShot = { cell, victim, card, id, step: 'hit' };
    this.phase(POKER_PHASE.Hit, .43);
    this.roulette.fx({ t: 'pokerShot', coord: cell.coord, key: victim?.settings.key || victim?.id });
    this.roulette.log(victim ? `Выстрел: «${this.name(victim.id)}»` : 'Выстрел: новый персонаж на пустое поле', 'kill');
    return true;
  }
  finishShot() {
    const shot = this.pendingShot, r = this.roulette;
    if (shot.step === 'hit') {
      // The victim stays visible through the red impact/fall; arrival then runs recipes.
      if (shot.victim && shot.cell.mainItem === shot.victim) {
        this.noteKill(shot.victim);
        r.pushEvent({ type: 'ItemRemoved', item: shot.victim });
        shot.cell.setMainItem(null);
      }
      this.flush();
      shot.step = 'arrival';
      r.fx({ t: 'pokerIncoming', coord: shot.cell.coord, key: shot.id, queueUid: shot.card.uid });
      this.poker.due = this.clock + this.delay(.35);
    } else {
      const card = shot.card;
      shot.cell.setMainItem(card);
      this.nextItem = this.nextItems.pop() || null;
      r.pushEvent({ type: 'ItemPlaced', item: card });
      r.fx({ t: 'place', coord: shot.cell.coord });
      this.pendingShot = null;
      this.flush();
      this.mergeAfter = this.bullets ? POKER_PHASE.Shoot : POKER_PHASE.Launch;
      this.poker.merges = 0;
      this.mergeSeen = new Set();
      this.phase(POKER_PHASE.Merge, .15);
    }
  }
  stateBuildingToRunning() {
    if (!this.canPlay()) return false;
    this.allowedToRun = true;
    const ok = super.stateBuildingToRunning();
    if (ok) { this.bullets = 0; this.poker.armed = false; this.phase(POKER_PHASE.Spin); }
    return ok;
  }
  afterBall() {
    if (this.poker.phase !== POKER_PHASE.Spin) return;
    const r = this.roulette;
    this.roundEndBonusActivate(); r.pushEvent({ type: 'RoundEnded' }); this.flush();
    if (this.poker.stage < this.poker.moves) {
      this.curRoundStat().balls.push({ score: r.moneyScore });
      this.ballUsed++;
    }
    this.phase(POKER_PHASE.Collect, .55);
  }
  roundEndBonusActivate() { if (!this.skipPokerEnd) super.roundEndBonusActivate(); }
  finishLastMove() {
    // Common payouts/events already settled before collecting, and must not run twice.
    this.skipPokerEnd = true;
    try { super.afterBall(); } finally { this.skipPokerEnd = false; }
    this.flush(); this.collectField(); this.returnHouses(); this.phase(POKER_PHASE.Intermission, .6);
  }
  step(delta, scale = 1) {
    if (!this.poker) return super.step(delta, scale);
    const p = this.poker;
    if (this.state === STATE.Running && p.phase === POKER_PHASE.Collect) {
      this.clock += delta;
      for (const timer of [...this.timers]) if (timer.at <= this.clock) { this.timers.splice(this.timers.indexOf(timer), 1); timer.fn(); }
      this.flush();
      if (this.clock >= p.due && !this.timers.length) {
        if (p.stage === p.moves) this.finishLastMove();
        else { p.stage++; this.setState(STATE.Building); this.refillField(); }
      }
      this.flush(); return;
    }
    if (p.phase === POKER_PHASE.Intermission && this.clock < p.due) { this.clock += delta; return; }
    super.step(delta, scale);
    if (this.state !== STATE.Building || this.clock < p.due) return;
    if (p.phase === POKER_PHASE.Deal) {
      if (!this.mergeSeen) this.mergeSeen = new Set();
      this.dealOne();
    } else if (p.phase === POKER_PHASE.Merge) this.resolveOneMerge();
    else if (p.phase === POKER_PHASE.Hit) this.finishShot();
  }

  placeBonusCells() {
    const cfg = this.data.meta.engine.bonusCells, r = this.roulette;
    for (const c of r.cells.values()) if (c.bonus) { c.bonus = null; c.bonusTag = null; c.bonusAnchor = null; }
    this.bonusRound = this.roundNumber; this.bonusCellList = [];
    if (!cfg) return;
    const stage = this.sprint.stage[this.roundNumber] || 1;
    const count = Array.isArray(cfg.count) ? cfg.count[stage - 1] : cfg.count;
    const negChance = (cfg.negFrom ?? .1) + ((cfg.negTo ?? .75) - (cfg.negFrom ?? .1)) * this.roundNumber / Math.max(1, this.sprint.quota.length - 1);
    const slots = shuffled([...r.cells.values()].filter(c => !c.onRoad && !c.mainItem && r.field.relative(c.coord, 'Near').some(k => r.field.road.includes(k))), this.rng);
    const kinds = Object.keys(BONUS_CELLS);
    for (const slot of slots.slice(0, count)) {
      const negative = this.rng.next() < negChance;
      slot.bonus = this.rng.pick(kinds.filter(k => BONUS_CELLS[k].pos !== negative));
      slot.bonusAnchor = r.field.relative(slot.coord, 'Near').find(k => r.field.road.includes(k));
      slot.bonusTag = BONUS_CELLS[slot.bonus].tag ? this.pickBonusTag() : null;
      slot.bonusUsed = false; this.bonusCellList.push(slot);
      r.fx({ t: 'bonus', coord: slot.coord, kind: slot.bonus, place: true });
    }
  }
  bonusRange(slot) {
    if (!slot?.bonusAnchor) return super.bonusRange(slot);
    return super.bonusRange({ ...slot, coord: slot.bonusAnchor });
  }
  slotBonusesAt(cell, on) {
    for (const slot of this.bonusCellList || []) if (slot.bonusAnchor === cell.coord) this.bonusTrigger(slot, on);
  }
  placeHouse(item, cell) {
    if (cell.bonus || ![POKER_PHASE.Ready, POKER_PHASE.Shoot, POKER_PHASE.Launch].includes(this.poker.phase)) return false;
    const ok = super.placeHouse(item, cell);
    if (ok) {
      this.poker.merges = 0;
      this.mergeAfter = this.poker.phase; this.mergeSeen = new Set(); this.phase(POKER_PHASE.Merge, .2);
    }
    return ok;
  }
}
