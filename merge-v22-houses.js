const playtestPayouts = {
  2: 25, 3: 35, 4: 18, 15: 100, 17: 850, 20: 260, 43: 40,
};
const stopPayouts = {
  62: 850,
  65: 650,
};

export function configureSheetHouses(data, houses, resolve, { playtestOverrides = true, replaceExisting = false } = {}) {
  const template = data.items[data.mergeV21.houseIds[0]];
  const oldIds = new Set(replaceExisting ? data.mergeV21.houseIds : []);
  const oldArt = new Map([...oldIds].map(id => [data.text.names[id], data.items[id].sprite]));
  const artByRarity = { Common: 'card_home_radio_text.png', Uncommon: 'card_home_burger_text.png', Rare: 'card_home_diner_text.png' };
  const assetPrefix = 'res://roulette_interface/mini houses/';
  const pools = { Common: [], Uncommon: [], Rare: [] };
  for (const { row, name, text: sheetText, names, rarity, ...rule } of houses) {
    const id = `h_v22_sheet_${row}`;
    const targets = names.map(resolve);
    let text = sheetText;
    if (playtestOverrides && playtestPayouts[row]) {
      rule.amount = playtestPayouts[row];
      text = text.replace(/\$\s*\d+|\d+\s*\$/, () => '$' + rule.amount);
    }
    if (playtestOverrides && stopPayouts[row]) {
      rule.amount = stopPayouts[row];
      rule.target = 'names';
      delete rule.actor;
      text = `Остановка шара → +$${rule.amount} за каждого из группы (${names.join(', ')}) на поле`;
    }
    for (const key of ['actor', 'target']) {
      const selector = rule[key];
      if (selector?.startsWith('=')) rule[key] = { id: resolve(selector.slice(1)) };
      if (selector === 'guideColor') rule.guide = resolve('Гид');
    }
    const value = rule.amount ?? (rule.action === 'distance' ? 10 : 1);
    const fallback = artByRarity[rarity];
    const sprite = replaceExisting ? oldArt.get(name) || (data.assets[assetPrefix + fallback] ? fallback : template.sprite) : template.sprite;
    data.items[id] = {
      ...template, id, sprite, grantedAbility: undefined, directHouse: { ...rule, targets },
      mainValueEnabled: false, moneyValue: 0, metaTag: '',
      valueMin: value, valueMax: value,
      houseUpgradeValue: Math.max(1, Math.round(value / 4)),
      rarity, shopCost: { Common: 2, Uncommon: 3, Rare: 4 }[rarity],
      tags: [...new Set(targets.flatMap(target => data.items[target].tags))], mechanics: [],
    };
    data.text.names[id] = name;
    data.text.descs[`${id}_desc`] = rule.action === 'distance' ? `${text} (раз за персонажа за крутку)` : text;
    pools[rarity].push(id);
  }
  if (replaceExisting) {
    for (const id of oldIds) {
      delete data.items[id];
      delete data.text.names[id];
      delete data.text.descs[`${id}_desc`];
    }
    for (const deck of Object.values(data.decks)) {
      deck.settings = deck.settings.filter(id => !oldIds.has(id));
      for (const overrides of [deck.weights, deck.costs]) {
        for (const id of Object.keys(overrides)) if (oldIds.has(id)) delete overrides[id];
      }
    }
    data.replaceOnTrigger = data.replaceOnTrigger.filter(rule => !oldIds.has(rule.tagForName));
  }
  data.mergeV21.houseIds = Object.values(pools).flat();
  data.mergeV21.directHouses = true;
  for (const [key, rarity] of [['common', 'Common'], ['uncommon', 'Uncommon'], ['rare', 'Rare']]) {
    data.decks[`shop_deck_houses_${key}`].settings = pools[rarity];
  }
  for (const shop of Object.values(data.shops)) {
    if (!shop.housesInShop.length) continue;
    const first = data.sprints.main_sprint.shops.indexOf(shop.id);
    if (first < 0 && !replaceExisting) continue;
    shop.housesInShop = [first < 3 ? 'shop_houses_common' : first < 6 ? 'shop_houses_common_uncommon'
      : first < 9 ? 'shop_houses_uncommon' : 'shop_houses_uncommon_rare'];
  }
  if (replaceExisting) {
    const sprint = data.sprints.main_sprint;
    sprint.shops = sprint.shops.map((id, round) => {
      const shop = data.shops[id];
      if (!shop?.housesInShop.length) return id;
      const pack = round < 3 ? 'shop_houses_common' : round < 9 ? 'shop_houses_common_uncommon' : 'shop_houses_uncommon_rare';
      const key = `${id}_${pack}`;
      data.shops[key] ??= { ...shop, id: key, housesInShop: [pack] };
      return key;
    });
  }
}

function hasTag(item, tag) {
  if (tag === 'Worker') return ['Builder', 'Cleaner', 'Miner', 'Mechanic', 'Farmer'].some(t => item.hasTag(t));
  return item.hasTag(tag);
}

export function directHouseSuggests(rule, owned, keywords) {
  // Null means the selector describes a position and places no requirement on the roster.
  const matchesOwned = selector => {
    if (!selector) return null;
    if (typeof selector === 'object') return owned.some(item => item.id === selector.id);
    if (selector.startsWith('side:')) return matchesOwned(selector.slice(5));
    if (selector === 'names') return owned.some(item => rule.targets.includes(item.id));
    if (selector === '@RichNearNames') return matchesOwned('@Rich') && matchesOwned('names');
    if (selector.startsWith('@')) return selector.slice(1).split('|').some(tag =>
      owned.some(item => hasTag(item, tag)));
    if (selector.startsWith('#')) return owned.some(item =>
      item.tagColored?.id === selector.slice(1) || item.settingsColorTypes().includes(selector.slice(1)));
    if (selector === 'guideColor') return matchesOwned({ id: rule.guide });
    return null;
  };
  const actor = matchesOwned(rule.actor), target = matchesOwned(rule.target);
  if (actor === null && target === null) return keywords.has(rule.event);
  return actor !== false && target !== false;
}

function matches(game, selector, cell, item, house, anchor) {
  if (!selector) return true;
  if (!cell || !item || item.type !== 'Card' || game.isSilhouette(item.id)) return false;
  const field = game.roulette.field;
  const near = center => center && field.relative(center.coord, 'Near').includes(cell.coord);
  if (typeof selector === 'object') return item.id === selector.id;
  if (selector.startsWith('side:')) {
    return !!anchor && field.relative(anchor.coord, 'SameSide').includes(cell.coord)
      && matches(game, selector.slice(5), cell, item, house, anchor);
  }
  if (selector === 'names') return house.settings.directHouse.targets.includes(item.id);
  if (selector === 'corners') return field.coordTags(cell.coord).includes('Corner');
  if (selector === 'nearHouse') return near(house.parent);
  if (selector === 'nearActor') return near(anchor);
  if (selector === 'guideColor') return cell.tagColored?.id === anchor?.tagColored?.id;
  if (selector === '@RichNearNames') return hasTag(item, 'Rich') && field.relative(cell.coord, 'Near')
    .some(coord => house.settings.directHouse.targets.includes(game.roulette.cells.get(coord)?.mainItem?.id));
  if (selector.startsWith('@')) return selector.slice(1).split('|').some(tag => hasTag(item, tag));
  if (selector.startsWith('#')) return cell.tagColored?.id === selector.slice(1);
  throw new Error(`Unknown house selector: ${selector}`);
}

export function runDirectHouseEvent(game, event) {
  if (!game.data.mergeV21?.houseIds || game.directHousesDisabled) return;
  const r = game.roulette;
  const actor = event.cell ?? event.item?.parent;
  const item = event.item ?? actor?.mainItem;
  for (const slot of r.cells.values()) {
    const house = slot.mainItem;
    const rule = house?.settings.directHouse;
    if (rule?.event !== event.type || house === event.item) continue;
    if (!matches(game, rule.actor, actor, item, house, actor)) continue;
    const cards = r.field.road.map(coord => r.cells.get(coord)).filter(c =>
      c.mainItem?.type === 'Card' && !game.isSilhouette(c.mainItem.id));
    const anchor = rule.guide ? cards.find(c => c.mainItem.id === rule.guide &&
      r.field.relative(slot.coord, 'SameSide').includes(c.coord)) : actor;
    if (rule.guide && !anchor) continue;
    const targets = rule.target ? cards.filter(c => matches(game, rule.target, c, c.mainItem, house, anchor) &&
      (!rule.guide || r.field.relative(anchor.coord, 'SameSide').includes(c.coord))) : [];
    const count = rule.target ? targets.length : 1;
    if (!count || (rule.chance && game.rng.next() >= rule.chance)) continue;
    if (rule.action === 'distance') {
      if (house.distanceCells?.has(actor.coord) || !r.runners.some(runner => runner.isRunning())) continue;
      (house.distanceCells ??= new Set()).add(actor.coord);
      for (const runner of r.runners) if (runner.isRunning()) runner.runLength += house.mainValue;
    }
    house.activateCount++;
    const totals = game.stats.houseIncome ??= {};
    const summary = totals[house.id] ??= { triggers: 0, income: 0 };
    summary.triggers++;
    const before = r.moneyScore;
    if (rule.amount) {
      for (let i = 0; i < count; i++) house.successAdd += r.awardMoney(house.mainValue, house);
      r.fx({ t: 'score', item: house, coord: slot.coord, value: r.moneyScore - before });
    }
    if (rule.action === 'activate') {
      for (const target of targets) for (let i = 0; i < house.mainValue; i++) target.activate(house, 'house');
    }
    if (rule.action === 'loop') r.setLoopCounter(r.loopCounter + house.mainValue);
    if (rule.action === 'remove' && cards.length) game.removeItemFromCell(game.rng.pick(cards));
  }
}
