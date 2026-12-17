import { v24HouseValue } from './merge-v24-engine.js?v=e854e44154';
// Простой бот для массовой симуляции забегов. Играет «разумно-жадно», чтобы сравнивать варианты данных между собой,
// а не чтобы играть идеально: стреляет в самых слабых персонажей, ставит домики к самым дорогим,
// жмёт кнопку, когда шар по расчёту встанет на лучшего персонажа, в магазине берёт персонажей с большим $.
import { Game, STATE, PHYSICS_DT, Cell, BONUS_CELLS, comboPreview, houseTags, houseFitTags, houseNeighborTags, houseTransforms } from './engine.js?v=e854e44154';
import { PokerGame } from './poker-engine.js?v=e854e44154';
import { PokerV2Game } from './poker-v2-engine.js?v=e854e44154';
import { pokerV2BotAct } from './poker-v2-bot.js?v=e854e44154';

const START_ID = 'c_start_chel_1';

function chelValue(it, game) {
  if (!it) return -1;
  // Локации: персонаж раунда, который отнимает очки, — сбить первым; который дает — беречь
  // за убийство — награда («Его смерть → +$»): застрелить выгодно
  if (it.roundChel && it.settings.mechanics.some((m) => m.activator_type === 'ItemRemoved' && m.activator_place === 'MyPosition')) return -15;
  if (it.roundChel) return it.settings.usage === 'subtraction' ? -10 : 8;
  let v = it.moneyValue + (game.botMergeKeep?.get(it.id) || 0) * 25;
  if (game.data.meta.engine?.mergeV21 && (it.awakeningAbility || it.settings.innateAbility)) {
    const a = it.awakeningAbility || it.settings.innateAbility;
    v += a.tier != null ? (0.3 + 0.3 * a.tier) * it.settings.moneyValue + 4 * a.tier
      : (a.amount || 0) * 3 + (a.count === 'all' ? 10 : a.count || 0) * 4 + (a.share || 0) * it.moneyValue;
  }
  if (game.data.replaceOnTrigger.some((r) => r.itemToReplace === it.id && r.onBallStop)) v += 3;
  return v;
}

// на сколько $ вырастет персонаж, если его прокачает остановка шара
function upgradeGain(it, game) {
  const up = it && game.upgradeNext(it.id);
  return up && game.data.items[up] ? Math.max(0, game.data.items[up].moneyValue - it.moneyValue) : 0;
}

function v25QueuedRecipes(game, first, second) {
  if (!game.v25 || game.bullets < 2 || !second || first.settings.v25SwapShot || second.settings.v25SwapShot) return [];
  return game.data.replaceItems.filter(rule => rule.conditionTerm === 'Near' && rule.conditionNum === 1 &&
    ((rule.itemToReplace === first.id && rule.conditionItems.includes(second.id)) ||
      (rule.itemToReplace === second.id && rule.conditionItems.includes(first.id))));
}

function v25MergeSetup(game, cell, first, second, recipes) {
  if (!recipes.length) return 0;
  const r = game.roulette;
  const income = Math.max(...recipes.map(rule => game.data.items[rule.replacementItem].moneyValue
    + (rule.itemToReplace === first.id ? second.moneyValue : first.moneyValue)));
  let gain = 0;
  for (const coord of r.field.relative(cell.coord, 'Near')) {
    const other = r.cells.get(coord);
    if (!other?.onRoad || !other.mainItem || !game.canShootCell(other) || game.canAbsorbNextItem(other, second)) continue;
    gain = Math.max(gain, income - cell.mainItem.moneyValue - other.mainItem.moneyValue);
  }
  return gain;
}

function buyBotHouses(game) {
  for (let purchase = 0; purchase < 6; purchase++) {
    const houses = game.shopPackHouses.items.filter(house => {
      const { cost, installed } = game.houseOffer(house);
      if (cost > game.tickets) return false;
      return game.v25 ? installed && !installed.houseLocked : installed || game.handDeck.total() < 3;
    }).sort((a, b) => houseScore(b, game) - houseScore(a, game));
    const house = houses[0];
    if (!house || (game.data.meta.engine?.mergeV21 && houseScore(house, game) <= 0) || !game.buyHouse(house)) break;
  }
}

export function botAct(game) {
  const r = game.roulette;
  if (game.v29HouseReward) {
    game.placeV29House(game.v29HouseSlot(game.v29HouseReward));
    return;
  }
  if (game.awakeningChoice) {
    const score = it => {
      const a=it.settings.awakeningAbility;
      const friends=[...game.deckPacks.items,...[...r.cells.values()].map(c=>c.mainItem)].filter(Boolean);
      const factor=a.perTag ? friends.filter(x=>x.hasTag(a.perTag)).length : a.perColor ? 3 : 1;
      if(a.tier!=null)return it.moneyValue*(0.55+0.35*a.tier)*(a.perTag?Math.min(2,0.5+factor/4):1)+6*a.tier;
      return it.moneyValue*.25 + (a.share||0)*it.moneyValue*factor + (a.amount||0)*3 + (a.effect==='activate'?12:0);
    };
    game.chooseAwakening([...game.awakeningChoice.options].sort((a,b)=>score(b)-score(a))[0].uid);
    return;
  }
  if (game.upgradeChoice) { game.chooseUpgrade(pickUpgrade(game, game.upgradeChoice)); return; }
  if (game.cityChoice) { game.chooseCity(game.rng.pick(game.cityChoice.options)); return; } // Мерж v19: покровители — случайно
  if (game.v26?.choices.length) {
    const owned = game.houseShopCharacters();
    const score = house => v24HouseValue(game, house, owned);
    const best = game.v26.choices.reduce((a, b) => score(b) > score(a) ? b : a);
    game.chooseExperienceHouse(best.id);
    return;
  }
  if (game.awaitingQuotaClick) { game.continueAfterQuota(); return; }
  if(game.data.meta.engine.poker?.version===2 && [STATE.Building,STATE.Shopping].includes(game.state)) return pokerV2BotAct(game);
  switch (game.state) {
    case STATE.Building: {
      if (game.poker) {
        if (game.poker.phase === 'placement') { game.placeSpectators(); return; }
        if (game.poker.phase === 'ready') { game.startShooting(); return; }
        if (game.poker.phase === 'shoot') {
          const targets = [...r.cells.values()].filter(c => game.canShootCell(c));
          const quality = c => {
            const next = game.nextItem;
            const combos = comboPreview(game, c, next).reduce((sum, x) => sum + x.gain, 0);
            return combos * 1.5 + (next.moneyValue - c.mainItem.moneyValue) * game.bonusMoneyFactor(c);
          };
          const ranked = targets.map(c => ({ c, value: quality(c) })).sort((a, b) => b.value - a.value);
          const target = game.botPolicy === 'random' ? game.rng.pick(targets) : game.botPolicy === 'malicious' ? ranked.at(-1)?.c : ranked[0]?.c;
          if (game.botPolicy === 'effective' && ranked[0]?.value < 0) { placeHouses(game); if (game.canPlay()) game.stateBuildingToRunning(); }
          else if (target) game.shootField(target);
          return;
        }
        if (game.poker.phase === 'launch') { placeHouses(game); game.stateBuildingToRunning(); }
        return;
      }
      // Выстрел = куда встанет следующий из очереди. Ищем клетку, где он соберёт рецепт,
      // иначе стреляем в самого слабого. Сначала 3 обязательных, дальше — пока есть выгода.
      let guard = 0;
      // Мерж v17: видно, где встанет шар — на этой клетке персонажа прокачает остановка; туда — того, кому прокачка выгоднее
      const stop = game.predictStop?.()?.cell || null;
      while (game.bullets > 0 && game.nextItem && guard++ < 6) {
        const next = game.nextItem;
        const following = game.nextItems.at(-1);
        const queuedRecipes = v25QueuedRecipes(game, next, following);
        // раунд-враг (Мерж v15): пока врагов убито меньше нужного — выстрел по носителю тега очень ценен
        const en = game.enemy, hunt = en && en.killed < en.need;
        let best = null;
        for (const c of r.cells.values()) {
          if (!c.onRoad || !c.mainItem || !game.canShootCell(c)) continue;
          if (game.canAbsorbNextItem(c, next)) {
            const gain = next.moneyValue;
            const score = gain * 1.5;
            if (!best || (!best.merge && score > best.score)) best = { c, score, gain, kill: 0, merge: 0 };
            continue;
          }
          const pv = comboPreview(game, c, next);
          const lost = pv.some((x) => x.shot) ? 0 : chelValue(c.mainItem, game); // Мерж v13: цель не гибнет, а превращается
          const gain = pv.reduce((a, x) => a + x.gain, 0);
          const merge = game.v25 ? pv.filter(x => !x.upgrade)
            .reduce((sum, x) => sum + Math.round((game.data.items[x.to].comboValue || 0) * 100), 0) : 0;
          const setup = merge ? 0 : v25MergeSetup(game, c, next, following, queuedRecipes);
          const kill = hunt && c.mainItem.hasTag(en.tag) && !pv.some((x) => x.shot) ? 40 : 0;
          const pos = (game.data.meta?.engine?.locations || game.data.meta?.engine?.landlord) && !game.botNoPlace ? placeGain(game, c, next) : 0; // Локации, Арендодатель: способности от места
          const atStop = c === stop && !pv.some((x) => x.shot) ? upgradeGain(next, game) - upgradeGain(c.mainItem, game) : 0;
          const bonus = pv.some((x) => x.shot) ? 0 : bonusGain(game, c, next); // Мерж v18: бонусные клетки
          const immediate = gain * 1.5 - lost * 1.2 + (c.mainItem.id === START_ID ? 1 : 0) + kill + pos + atStop + bonus * 1.5;
          const score = setup > 0 ? Math.max(immediate, setup * .8) : immediate;
          if (!best || merge > best.merge || (merge === best.merge && score > best.score)) {
            best = { c, score, gain: gain + Math.max(0, pos) + Math.max(0, bonus) + setup, kill, merge };
          }
        }
        if (!best) break;
        if (game.allowedToRun && best.gain <= 0 && !best.kill && !best.merge && chelValue(best.c.mainItem, game) >= chelValue(next, game)) break;
        if (!game.shootField(best.c)) break;
      }
      // пустые выстрелы (колода-стопка, колода пуста): все обязательны — бот убирает самых дешёвых своих
      while (game.emptyShots && !game.allowedToRun && game.bullets > 0) {
        const t = game.emptyTargets().sort((a, b) => chelValue(a.mainItem, game) - chelValue(b.mainItem, game))[0];
        if (!t || !game.shootField(t)) break;
      }
      placeHouses(game);
      game.stateBuildingToRunning();
      break;
    }
    case STATE.Running: {
      const run = r.runners[0];
      if (!run || !run.isRunning() || run.inertia) break;
      // нажатие оставляет шару 5 клеток: жмём в конце хода, если так он встанет на персонажа лучше,
      // чем там, где остановится сам
      const remaining = run.runLength - run.passed;
      if (remaining > 12 || remaining < 5.5) break;
      const road = r.field.road;
      const cur = road.indexOf(run.coord());
      const at = (off) => r.cells.get(road[((cur + off * run.runDirection) % road.length + road.length) % road.length]);
      const pressed = chelValue(at(5).mainItem, game);
      let natural = -Infinity;
      for (let o = 5; o <= Math.ceil(remaining); o++) natural = Math.max(natural, chelValue(at(o).mainItem, game));
      if (pressed >= natural) game.press();
      break;
    }
    case STATE.RewardingArtefacts: {
      const it = game.data.meta.engine?.mergeProgressionBalance
        ? game.roundRewardPack.items.find(it => it.id === 'a_v21_merge_choice') || game.roundRewardPack.items.find(it => it.id === 'a_inheritance') || game.roundRewardPack.items[0]
        : game.roundRewardPack.items[0];
      if (it) game.chooseReward(it); else game.discardReward();
      break;
    }
    case STATE.Drafting: {
      const score = pack => pack.items.reduce((total, card) => total + pickScore(card, game) * pack.itemCount(card), 0);
      const pack = [...game.v29.choices].sort((a, b) => score(b) - score(a))[0];
      if (pack) game.chooseV29Pack(pack);
      break;
    }
    case STATE.Bumper: game.bumperContinue(); break;
    case STATE.ProgressBoard: game.progressBoardContinue(); break;
    case STATE.Shopping: {
      if (game.v29) {
        buyBotHouses(game);
        game.shopExit();
        break;
      }
      if (game.requiredToKill) {
        const worst = [...game.deckPacks.items].sort((a, b) => chelValue(a, game) - chelValue(b, game))[0];
        if (!worst || !game.shootDeck(worst)) { game.requiredToKill = false; }
        break;
      }
      // бесплатный необязательный выстрел (freeFirstKill): бот убирает самого слабого, как при обязательном
      if (game.deletionCost === 0 && game.deckPacks.total() > 6 && (!game.data.meta.engine?.mergeV22 || game.botDeletedRound !== game.roundNumber)) {
        game.botDeletedRound = game.roundNumber;
        const worst = [...game.deckPacks.items].sort((a, b) => chelValue(a, game) - chelValue(b, game))[0];
        if (worst) game.shootDeck(worst);
      }
      // слот-машина (Мерж v12): крутит, пока рычаг стоит не дороже botSlotMax (по умолчанию 2: дальше колода раздувается и бот слабеет) и хватает билетов
      if (game.slotCfg?.()) {
        const max = game.botSlotMax ?? 2;
        let guard = 0;
        while (guard++ < 20 && game.slotCost() <= max && game.tickets >= game.slotCost() && game.slotSpin());
      }
      if (game.data.meta.engine?.mergeV22 && !(game.shopAwakenings || 0) && game.canAwaken()) {
        game.beginAwakening(); return;
      }
      for (const pack of [...game.shopPacks]) {
        if (!game.buyPack(pack)) continue;
        const best = [...game.shopPack.items].sort((a, b) => pickScore(b, game) - pickScore(a, game))[0];
        if (best) game.takeFromPack(best);
        game.discardPack();
      }
      if (game.data.meta.engine?.mergeV22 && game.tickets >= game.awakeningCost() + 2 && game.canAwaken()) {
        game.beginAwakening(); return;
      }
      if (game.v25 && !game.v26) game.unlockV25House();
      buyBotHouses(game);
      if (game.v24) {
        game.buyV24Extra('ammo');
        game.buyV24Extra('spin');
      }
      game.shopExit();
      break;
    }
    default: break;
  }
}

// Выбор варианта прокачки (Мерж v11): вариант, у механик которого больше подходящих персонажей и зданий вокруг сейчас —
// кому достаётся эффект (навсегда ценнее, чем на 1 запуск) или за кого персонаж растёт сам. opts.upgradePick = 'random'
// | 'first' | 'a' | 'b' | 'c' (всегда эта ветка «+») — для сравнения (BOT_PICK в calib.mjs).
const own = (m) => !/^Skill/.test(m.activator_tag || '');
function pickUpgrade(game, choice) {
  const how = game.botUpgradePick;
  if (how === 'first') return choice.options[0].id;
  if (how === 'random') return game.rng.pick(choice.options).id;
  // a | b | c — всегда эта ветка «+» (Щедрость, Вклад, Помощь), «++» — как обычно
  const fixed = /^[abc]$/.test(how || '') && choice.options.find((o) => o.id.endsWith(`~${how}`));
  if (fixed) return fixed.id;
  let best = null;
  for (const o of choice.options) {
    const sc = upgradeScore(game, choice.cell, game.data.items[o.id]);
    if (!best || sc > best.sc) best = { id: o.id, sc };
  }
  return best.id;
}
// $ навсегда (и рост себя) платят до конца забега — вес против разовых
const PERM = +(globalThis.process?.env?.BOT_PERM || 4);
function upgradeScore(game, cell, s) {
  const r = game.roulette, f = r.field, me = cell.mainItem;
  const match = (c, type, tag, color) => {
    const x = r.cells.get(c);
    if (!(x instanceof Cell) || !x.mainItem || x === cell) return null;
    if (type === 'NotRoad' || type === 'House') return x.onRoad ? null : x;
    if (!x.onRoad || (tag && !x.mainItem.hasTag(tag)) || (color === 'Same' && x.mainItem.tagColored?.id !== me?.tagColored?.id)) return null;
    return x;
  };
  const cellsAt = (place, type, tag, color) => (place === 'MyPosition' ? [cell] : f.relative(cell.coord, place).map((c) => match(c, type, tag, color)).filter(Boolean));
  // сколько раз за шар сработает: проход по себе / круг / запуск — ~1, угол — 4, проход по носителям — их число, смерть — 0.5
  const freq = (m) => {
    switch (m.activator_type) {
      case 'BallPass': return m.activator_place === 'MyPosition' ? 1 : m.activator_tag === 'corner' ? 4 : Math.max(0.3, cellsAt(m.activator_place || 'All', 'Road', m.activator_tag, m.activator_color).length * 0.5);
      case 'ItemRemoved': return 0.5;
      case 'ItemActivated': return Math.max(0.3, cellsAt(m.activator_place || 'SameSide', 'NotRoad').length * 0.5);
      default: return 1;
    }
  };
  const V = s.valueMin || 1;
  let sc = 0;
  for (const m of s.mechanics.filter(own)) {
    const k = freq(m) * (m.chance ?? 1);
    const grow = m.bonus_counting_type === 'CellCount' && !m.bonus_value_usage_type && m.target_place === 'MyPosition';
    if (grow) { sc += k * PERM * (m.bonus_target_place === 'MyPosition' ? 1 : cellsAt(m.bonus_target_place, m.bonus_target_type, m.bonus_target_tag, m.bonus_target_color).length); continue; }
    const targets = cellsAt(m.target_place, m.target_type === 'Card' ? 'Road' : m.target_type, m.target_tag, m.target_color).slice(0, Math.min(m.target_count || 1, 999));
    if (m.kind === 'AddValue' && m.target_type === 'Card') sc += k * V * targets.length * (m.duration_type === 'Spin' ? 1 : PERM);
    else if (m.kind === 'Activate') sc += k * (m.activation_count || 1) * targets.reduce((a, x) => a + (x.mainItem.moneyValue || 0), 0);
    else if (m.kind === 'AddValue' && m.target_type === 'Ticket') sc += k * 10;
    else sc += k * 4; // ход шара, краска, Силуэты, теги
  }
  return sc;
}

// Персонаж из пака ценнее, если для него есть пара на поле или в колоде
// Локации v1: сколько (примерно, $ за проход шара) даст персонаж it в клетке cell от места: партнёры и теги рядом / на
// стороне, угол, здания рядом, соседи, которым он раздаёт или кого активирует; свои соседи, которые от него срабатывают;
// персонажи локации рядом (активируют и раздают соседям — хорошо, отнимают за его тег — плохо)
function placeGain(game, cell, it) {
  const r = game.roulette, f = r.field;
  const at = (place) => f.relative(cell.coord, place).map((k) => r.cells.get(k)).filter((c) => c && c !== cell);
  const road = (place) => at(place).filter((c) => c.onRoad && c.mainItem);
  const val = (x) => x.mainValue || x.settings.valueMin || 1;
  const root = (x) => game.upgradeRoot(x.id);
  const same = (x, id) => root(x) === id || (x.roundChel && x.settings.sprite === game.data.items[id]?.sprite);
  const corner = f.coordTags(cell.coord).some((t) => t.startsWith('Corner'));
  const v = val(it);
  let g = 0;
  for (const m of it.settings.mechanics) {
    if (m.my_position_req) g += corner ? 3 * v : -3 * v;
    const ap = m.activator_place;
    if (ap && !['All', 'MyPosition'].includes(ap)) {
      if (m.activator_item_id) g += 1.5 * v * road(ap).filter((c) => same(c.mainItem, m.activator_item_id)).length;
      else if (m.activator_tag && m.activator_tag !== 'corner') g += v * road(ap).filter((c) => c.mainItem.hasTag(m.activator_tag)).length;
    }
    if (m.bonus_counting_type === 'CellCount' && m.bonus_target_place) {
      const cs = m.bonus_target_type === 'NotRoad' ? at(m.bonus_target_place).filter((c) => !c.onRoad && c.mainItem) : road(m.bonus_target_place).filter((c) => !m.bonus_target_tag || c.mainItem.hasTag(m.bonus_target_tag));
      g += v * cs.length;
    }
    if (['Near', 'OppositeCell'].includes(m.target_place) && (m.kind === 'Activate' || m.target_type === 'Card')) {
      for (const c of road(m.target_place)) if (c.mainItem.own && (!m.target_tag || c.mainItem.hasTag(m.target_tag))) g += m.kind === 'Activate' ? 0.5 * c.mainItem.moneyValue : 0.5 * v;
    }
  }
  for (const c of road('Near')) {
    const o = c.mainItem;
    for (const m of o.settings.mechanics) {
      const hit = (m.activator_place === 'Near' && ((m.activator_item_id && same(it, m.activator_item_id)) || (m.activator_tag && it.hasTag(m.activator_tag))))
        || (m.bonus_target_place === 'Near' && m.bonus_target_tag && it.hasTag(m.bonus_target_tag));
      if (o.roundChel || o.specialChel) { // персонажи локации и особого раунда: рядом с теми, кто раздаёт и активирует, — выгодно
        if (m.kind === 'Activate' && m.target_place === 'Near') g += 0.7 * it.moneyValue;
        else if (m.target_type === 'Card' && m.target_place === 'Near') g += (o.settings.usage === 'subtraction' ? -1.5 : 0.7) * val(o); // раздаёт / вытягивает
        else if (hit) g += (o.settings.usage === 'subtraction' ? -1 : 1) * val(o) * 0.5;
      } else if (o.own && hit) g += val(o);
    }
  }
  return g;
}

// Мерж v18: на сколько выстрел next в клетку c меняет отдачу бонусных клеток, в зону которых (клетки вперёд по ходу шара)
// она попадает (в $ за проезд шара; доли квоты — за ~1.5 проезда, 2 билета ≈ 10% квоты)
function bonusGain(game, c, next) {
  if (!game.bonusCellList?.length) return 0;
  const q = game.roulette.moneyQuota || 0, cur = c.mainItem;
  const m = (it) => (it ? Math.trunc(it.moneyValue) : 0), dm = m(next) - m(cur);
  const has = (it, t) => !!it && it.type === 'Card' && it.hasTag(t);
  let g = 0;
  for (const b of game.bonusZonesOf(c)) {
    const t = b.bonusTag, dh = t ? (has(next, t) ? 1 : 0) - (has(cur, t) ? 1 : 0) : 0;
    const before = game.bonusHolders(b), guard = (before + dh > 0) - (before > 0); // носитель тега появился (+1) / пропал (−1)
    switch (b.bonus) {
      case 'stage': case 'tax': g += dm * (BONUS_CELLS[b.bonus].money - 1); break;
      case 'cash': g += dh * BONUS_CELLS.cash.quota * q * 1.5; break;
      case 'tickets': if (!b.bonusUsed) g += guard * 0.1 * q; break;
      case 'cheer': g += dm; break;
      case 'pickpocket': g += guard * 0.03 * q * 1.5; break;
      case 'jinx': g += guard ? guard * game.bonusRange(b).reduce((a, n) => a + m(n === c ? next : n.mainItem), 0) * 0.5 : before ? 0 : -dm * 0.5; break;
      default: break;
    }
  }
  return g;
}

// Optional validation policy: pursue an actual sheet recipe tree rather than
// buying immediate income only. It does not alter game rules or player rewards.
export function setBotMergeGoal(game, id) {
  game.botMergeGoal=id;game.botMergeKeep=new Map();
  const walk=(id,weight,path=new Set())=>{
    if(path.has(id) || (game.botMergeKeep.get(id)||0)>=weight)return;
    game.botMergeKeep.set(id,weight);
    for(const r of game.data.replaceItems.filter(r=>r.replacementItem===id)) {
      walk(r.itemToReplace,weight*.8,new Set([...path,id]));
      for(const p of r.conditionItems)walk(p,weight*.8,new Set([...path,id]));
    }
  };walk(id,1);
}
function mergeGoalNeeds(game) {
  const own=new Set([...game.deckPacks.items,game.nextItem,...game.nextItems,...[...game.roulette.cells.values()].filter(c=>c.onRoad).map(c=>c.mainItem)].filter(Boolean).map(it=>it.id));
  const needs=new Map(), rules=id=>game.data.replaceItems.filter(r=>r.replacementItem===id);
  const cost=(id,path=new Set())=>{
    if(own.has(id))return 0;
    if(path.has(id))return 1000;
    const options=rules(id);if(!options.length)return 2;
    return Math.min(...options.map(r=>1+cost(r.itemToReplace,new Set([...path,id]))+r.conditionItems.reduce((sum,p)=>sum+cost(p,new Set([...path,id])),0)));
  };
  const walk=(id,weight,path=new Set())=>{
    if(own.has(id)||path.has(id))return;
    needs.set(id,Math.max(needs.get(id)||0,weight));
    const options=rules(id).sort((a,b)=>cost(a.itemToReplace)+a.conditionItems.reduce((s,p)=>s+cost(p),0)-cost(b.itemToReplace)-b.conditionItems.reduce((s,p)=>s+cost(p),0));
    if(options[0]) {walk(options[0].itemToReplace,weight*.9,new Set([...path,id]));for(const p of options[0].conditionItems)walk(p,weight*.9,new Set([...path,id]));}
  };walk(game.botMergeGoal,1);return needs;
}

function pickScore(it, game) {
  const have = new Set([...game.deckPacks.items.map((x) => x.settings.id), ...[...game.roulette.cells.values()].map((c) => c.mainItem?.settings.id).filter(Boolean)]);
  let s = chelValue(it, game);
  if (game.botMergeGoal) s += (mergeGoalNeeds(game).get(it.id) || 0) * 100;
  for (const rule of game.data.replaceItems) {
    if (rule.itemToReplace === it.id && rule.conditionItems.some((c) => have.has(c))) s += 12;
    else if (rule.conditionItems.includes(it.id) && have.has(rule.itemToReplace)) s += 8;
  }
  if (game.v25 || game.data.meta.engine?.mergeProgressionBalance) {
    // Value the actual merge gain: a fixed +12 otherwise makes the bot take
    // a standalone $60 card instead of the missing ingredient for a $350 result.
    let best = 0;
    for (const rule of game.data.replaceItems) {
      const ready = rule.itemToReplace === it.id ? rule.conditionItems.some(id => have.has(id))
        : rule.conditionItems.includes(it.id) && have.has(rule.itemToReplace);
      if (!ready) continue;
      const result = game.data.items[rule.replacementItem];
      let gain = Math.max(0, result.moneyValue - game.data.items[rule.itemToReplace].moneyValue);
      for (const next of game.data.replaceItems) if (next.itemToReplace === result.id && next.conditionItems.some(id => have.has(id)))
        gain += .3 * Math.max(0, game.data.items[next.replacementItem].moneyValue - result.moneyValue);
      best = Math.max(best, gain);
    }
    s += best;
  }
  // Локации v1: пара — партнёр уже в колоде (или этот персонаж — чей-то партнёр); группа — носители тега в колоде
  if (game.data.meta?.engine?.locations || game.data.meta?.engine?.landlord) {
    const deck = game.deckPacks.items, root = (x) => game.upgradeRoot(x.id), m = it.settings.mechanics[0];
    const v = it.mainValue || it.settings.valueMin || 0;
    if (m?.activator_item_id && deck.some((x) => root(x) === m.activator_item_id)) s += 2 * v;
    for (const x of deck) if (x.settings.mechanics[0]?.activator_item_id === root(it)) s += 2 * (x.mainValue || x.settings.valueMin || 0);
    if (m?.activator_tag && m.target_type === 'PlayerScore') s += 0.5 * v * deck.filter((x) => x.hasTag(m.activator_tag)).length;
  }
  return s;
}

function houseScore(h, game) {
  if (game.directHousesDisabled && h.settings.houseUpgradeValue != null) return -Infinity;
  if (h.settings.v24House) {
    const { installed, cost } = game.houseOffer(h);
    if (game.handDeck.items.some(it => it.id === h.id)) return -100;
    return v24HouseValue(game, h, game.houseShopCharacters()) * (installed ? 0.45 : 1) - cost;
  }
  if (h.settings.nativeGrantTargets) {
    const { installed, cost } = game.houseOffer(h);
    if (game.handDeck.items.some(it => it.id === h.id)) return -100;
    if (!installed && [...game.roulette.cells.values()].some(c => !c.onRoad && c.mainItem?.id === h.id)) return -100;
    const targets = h.settings.nativeGrantTargets;
    const onBoard = [...game.roulette.cells.values()].filter(c => c.onRoad && targets.includes(c.mainItem?.id));
    const owned = game.deckPacks.items.filter(it => targets.includes(it.id));
    const current = onBoard.reduce((sum, cell) => sum + 20 + Math.sqrt(Math.max(0, cell.mainItem.moneyValue)) * 4, 0);
    const future = owned.reduce((sum, it) => sum + 12 * Math.min(3, game.deckPacks.itemCount(it)), 0);
    return (current + future) * (installed ? 0.4 : 1) - cost * 4;
  }
  if (h.settings.directHouse) {
    const rule = h.settings.directHouse;
    const cells = [...game.roulette.cells.values()];
    const board = cells.filter(c => c.onRoad).map(c => c.mainItem).filter(Boolean);
    const offer = game.houseOffer(h);
    if ((!offer.installed && cells.some(c => !c.onRoad && c.mainItem?.id === h.id)) || game.handDeck.items.some(it => it.id === h.id)) return -100;
    const owned = [...board, ...game.deckPacks.items];
    const match = selector => owned.filter(it => {
      if (selector && typeof selector === 'object') return it.id === selector.id;
      if (selector === 'names') return rule.targets.includes(it.id);
      if (selector?.startsWith('@') && selector !== '@RichNearNames')
        return selector.slice(1).split('|').some(tag => tag === 'Worker'
          ? ['Builder', 'Cleaner', 'Miner', 'Mechanic', 'Farmer'].some(t => it.hasTag(t)) : it.hasTag(tag));
      if (selector?.startsWith('#')) return it.tagColored?.id === selector.slice(1);
      return true;
    }).length;
    const actors = match(rule.actor);
    const rate = { BallPass: 2.5, BallStop: 1 / 28, Shot: 3 / 28, ItemPlaced: 3 / 28, CellActivated: 2.5 }[rule.event];
    const frequency = rule.actor ? Math.min(actors, 28) * (rate ?? 1) : rule.event === 'LoopCompleted' ? 2 : 1;
    const targets = rule.target?.startsWith?.('side:') ? match(rule.target.slice(5)) / 4
      : ['nearActor', 'nearHouse'].includes(rule.target) ? 1 : rule.target ? match(rule.target) : 1;
    if (rule.guide && !owned.some(it => it.id === rule.guide)) return -100;
    const delta = offer.installed ? offer.nextValue - offer.installed.mainValue : h.mainValue;
    const effect = rule.amount ? delta : delta * 15 / h.mainValue;
    return frequency * targets * (rule.chance ?? 1) * effect - offer.cost * 8;
  }
  if (h.settings.grantedAbility) {
    const a = h.settings.grantedAbility;
    const owned = [...game.deckPacks.items, ...[...game.roulette.cells.values()].filter(c => c.onRoad).map(c => c.mainItem).filter(Boolean)];
    const copies = [...game.roulette.cells.values()].filter(c => !c.onRoad && c.mainItem?.id === h.id).length + game.handDeck.items.filter(it => it.id === h.id).length;
    if (copies) return -100;
    return owned.filter(it => a.targets.includes(it.id)).reduce((score, it) => score + it.moneyValue * (a.estimate || 1) + (a.amount || 0) * 4 + (a.count === 'all' ? 3 : a.count || 0) * 3, 0) - game.shopPackHouses.itemCost(h) * 2;
  }
  let s = h.settings.mechanics.length * 10 + h.mainValue - game.houseOffer(h).cost * 2;
  // домик темы ценнее, чем больше у игрока персонажей этой темы; катализатор — по числу персонажей, которых он превращает
  const tags = houseFitTags(h.settings).filter((t) => !['Man', 'Woman'].includes(t));
  if (tags.length) {
    const own = [...game.deckPacks.items, ...[...game.roulette.cells.values()].filter((c) => c.onRoad).map((c) => c.mainItem).filter(Boolean)];
    s += 3 * own.filter((it) => tags.some((t) => it.hasTag?.(t) || it.settings.tags.includes(t))).length;
  }
  const tr = houseTransforms(h.settings, game.data);
  if (tr.length) { const ids = game.ownedChelIds(); s += 12 * tr.filter((id) => ids.has(id)).length; }
  return s;
}

function placeHouses(game) {
  if(game.autoPlaceHouses) {game.autoPlaceHouses();return;}
  const r = game.roulette;
  for (const h of [...game.handDeck.items]) {
    const empty = [...r.cells.values()].filter((c) => !c.onRoad && !c.mainItem && (!game.poker || !c.bonus));
    if (!empty.length) return;
    empty.sort((a, b) => neighbourValue(b, game, h) - neighbourValue(a, game, h));
    while (game.handDeck.items.includes(h)) if (!game.placeHouse(h, empty.shift() || empty[0])) break;
  }
}
function neighbourValue(cell, game, house) {
  const r = game.roulette;
  // домик, который убивает соседа (Стенд «Розыск», v9): ставим к самому дешёвому — лучше к Силуэту
  if (house?.settings.mechanics.some((m) => m.kind === 'AddItem' && m.item_mech === 'убрать' && m.target_place === 'Near')) {
    const own = r.field.relative(cell.coord, 'Near').map((c) => r.cells.get(c)).find((c) => c instanceof Cell && c.onRoad && c.mainItem);
    return own ? 50 - chelValue(own.mainItem, game) : 0;
  }
  const catalyst = game.data.replaceItems.some((x) => x.conditionItems.includes(house?.id));
  // талант домика срабатывает от «своего» соседа (тег-профессия в фильтрах механик) — такой слот намного ценнее
  const tags = house ? houseNeighborTags(house.settings) : [];
  if (tags.length) {
    const own = r.field.relative(cell.coord, 'Near').map((c) => r.cells.get(c)).find((c) => c instanceof Cell && c.onRoad && c.mainItem);
    if (own && tags.some((t) => own.mainItem.hasTag(t))) return 100 + chelValue(own.mainItem, game);
  }
  return r.field.relative(cell.coord, 'Near').map((c) => r.cells.get(c)).filter((c) => c instanceof Cell && c.onRoad && c.mainItem)
    .reduce((s, c) => s + (catalyst ? (game.data.replaceItems.some((x) => x.itemToReplace === c.mainItem.id && x.conditionItems.includes(house.id)) ? 10 : 0) : chelValue(c.mainItem, game) + (c.mainItem.id === START_ID ? -2 : 0)), 0);
}

// Прогон одного забега ботом. timeScale ускоряет шар (как time_scale в игре).
export function playRun(data, opts = {}) {
  const game = new (data.meta?.engine?.poker?.version===2 ? PokerV2Game : data.meta?.engine?.poker ? PokerGame : Game)(data, opts);
  if (game.poker) game.botPolicy = opts.policy || 'effective';
  game.botUpgradePick = opts.upgradePick || null;
  game.botNoPlace = !!opts.noPlace; // Локации: без учёта места (для сравнения, BOT_NOPOS=1 в calib.mjs)
  if (opts.slotMax != null) game.botSlotMax = opts.slotMax;
  const maxSteps = opts.maxSteps ?? 400000;
  let steps = 0;
  // «коллекция с нуля»: какие персонажи (семейства, первый ярус) побывали в колоде или на треке и какие ярусы прокачаны
  const prev = new Map(data.replaceOnTrigger.filter((x) => x.onBallStop).map((x) => [x.replacementItem, x.itemToReplace]));
  const root = (id) => { let c = id; for (let i = 0; i < 10 && prev.has(c); i++) c = prev.get(c); return c; };
  const seenAt = new Map(), upgrades = new Set(); // семейство → раунд (с 0), когда впервые встретилось
  game.onUpgrade = (id) => upgrades.add(id);
  const see = (id) => { const r = root(id); if (!seenAt.has(r)) seenAt.set(r, Math.max(0, game.roundNumber)); };
  const scan = () => {
    for (const it of game.deckPacks.items) see(it.id);
    for (const c of game.roulette.cells.values()) if (c.onRoad && c.mainItem?.type === 'Card') see(c.mainItem.id);
  };
  let prevState = null;
  while (![STATE.Defeat, STATE.Victory].includes(game.state) && steps++ < maxSteps) {
    game.step(PHYSICS_DT, opts.timeScale ?? 4);
    if (game.state !== prevState) { scan(); prevState = game.state; }
    if (game.state !== STATE.Running || game.roulette.isRunnersAnyRunning() || game.upgradeChoice || game.v29HouseReward) botAct(game);
  }
  scan();
  const rounds = game.stats.perRound.filter(Boolean);
  return {
    seed: game.seed,
    result: game.state,
    reason: game.endReason,
    roundsCleared: rounds.filter((x) => x.done).length,
    lastRound: game.roundNumber + 1,
    rounds: rounds.map((x) => ({ round: x.round, quota: x.quota, carry: x.carry ?? 0, done: x.done, balls: x.balls.map((b) => b.score), ballsLeft: x.ballsLeft ?? 0, ticketsEarned: x.ticketsEarned ?? 0, rules: x.rules, enemyPenalty: x.enemyPenalty || 0 })),
    awakenings: game.stats.awakenings || [],
    events: game.stats.events,
    ...(opts.collectIncome ? { houseIncome: game.stats.houseIncome, houseUpgrades: game.stats.houseUpgrades ?? 0, characterIncome: game.stats.characterIncome, comboMultiplier: game.comboMultiplier } : {}),
    seenAt: Object.fromEntries(seenAt), upgrades: [...upgrades],
    city: game.city ? { active: [...game.city.active], main: game.city.main, second: game.city.second } : null, // Мерж v19
    steps,
  };
}
