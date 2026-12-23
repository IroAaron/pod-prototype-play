export const newV24State = () => ({
  resting: [], distance: 0, ammoBought: false, extraAmmo: 0, spinBought: false,
});

export function houseMechanicAtValue(mechanic, value, baseValue) {
  if (!mechanic.house_upgrade_fields?.length) return mechanic;
  const growth = Math.max(0, value - baseValue);
  if (!growth) return mechanic;
  const result = { ...mechanic };
  for (const field of mechanic.house_upgrade_fields) result[field] = mechanic[field] + growth;
  return result;
}

function character(game, cell) {
  const it = cell?.mainItem;
  return it?.type === 'Card' && !it.settings.isBlocked && !game.isSilhouette(it.id) ? it : null;
}

function colorAt(game, coord) {
  const cell = game.roulette.cells.get(coord);
  const color = character(game, cell) && cell.tagColored?.id;
  return color === 'NoColor' ? null : color;
}

function colorRun(game, cell) {
  const { road } = game.roulette.field;
  const start = road.indexOf(cell.coord), color = colorAt(game, cell.coord);
  if (!color || start < 0) return 0;
  let same = 0;
  for (const direction of [1, -1]) {
    const limit = road.length - (direction < 0 ? same : 0);
    for (let distance = 1; distance < limit; distance++) {
      if (colorAt(game, road[(start + direction * distance + road.length) % road.length]) !== color) break;
      same++;
      if (direction < 0 && same === road.length - 1) break;
    }
  }
  return same;
}

export function v24Income(game, cell) {
  return game.hasArtefact('a_v24_streak') && character(game, cell)
    ? (game.data.meta.engine?.compoundCombo ? 1 : 4) * colorRun(game, cell) : 0;
}

export function v24PermanentMoney(item, cell = item?.parent) {
  const temporary = cell?.durations?.filter(d => d.money && d.mainItem && d.item === item) ?? [];
  return (item?.moneyValue ?? 0) - temporary.reduce((sum, d) => sum + d.value, 0);
}

export function v24HouseFit(game, settings, owned) {
  const rule = settings.v24House;
  const targets = settings.nativeGrantTargets ?? rule.targets;
  if (targets.length && !owned.some(it => targets.includes(it.id))) return false;
  const anyTags = settings.mechanics.flatMap(mechanic => mechanic.target_tags_any ?? []);
  if (anyTags.length && !owned.some(it => anyTags.some(tag => it.hasTag(tag)))) return false;
  return [rule.actorTag, rule.targetTag].every(tag => !tag || owned.some(it => it.hasTag(tag))) && owned.length > 0;
}

export function v24OwnsFixedHouse(game, settings) {
  if (!settings.v24House?.fixed) return false;
  return game.handDeck.items.some(it => it.id === settings.id)
    || [...game.roulette.cells.values()].some(c => !c.onRoad && c.mainItem?.id === settings.id);
}

export function v24HouseValue(game, house, owned) {
  if (v24OwnsFixedHouse(game, house.settings) || !v24HouseFit(game, house.settings, owned)) return 0;
  const rule = house.settings.v24House;
  const mechanic = house.settings.mechanics[0] ?? game.data.nativeGrants[house.settings.nativeGrantTargets?.[0]]?.find(g => g.houseId === house.id)?.mechanic;
  if (!mechanic) return 0;
  const m = houseMechanicAtValue(mechanic, house.mainValue, house.settings.valueMin);
  const count = owned.filter(it => (!rule.targetTag || it.hasTag(rule.targetTag)) &&
    (!m.target_tags_any?.length || m.target_tags_any.some(tag => it.hasTag(tag)))).length;
  const boardCount = Math.min(count, 8);
  const v = house.mainValue;
  const timing = { BallPass: 2, LoopCompleted: 2, BallStart: 2, ItemPlaced: 0.8, ItemRemoved: 0.6, Shot: 0.6, CellActivated: 2 }[rule.event] ?? 1;
  const place = ['Near', 'SameSide', 'OppositeSide', 'corner'].includes(m.target_place || m.activator_place || m.bonus_target_place) ? 0.6 : 1;
  if (house.settings.v27DraftHouse) {
    const targetCount = Math.min(m.target_count, count);
    const income = owned.filter(it => (!m.target_tag || it.hasTag(m.target_tag)) &&
      (!m.target_tags_any?.length || m.target_tags_any.some(tag => it.hasTag(tag))));
    const average = income.length ? income.reduce((sum, it) => sum + it.moneyValue, 0) / income.length : 0;
    const factor = m.bonus_counting_type ? Math.min(8, owned.filter(it => !m.bonus_target_tag || it.hasTag(m.bonus_target_tag)).length) : 1;
    if (m.kind === 'Activate') return timing * place * targetCount * m.activation_count * Math.max(12, average);
    if (m.kind === 'AddTag' || m.kind === 'SetColored') return timing * place * m.target_count * (game.roundNumber + 8);
    if (m.target_type === 'RunRemained') return m.value * timing * 6;
    if (m.target_type === 'LoopComplitedCounter') return timing * place * m.value * factor * 15;
    if (m.target_type === 'Ticket') return timing * place * 28 * m.value;
    if (m.target_type === 'Card') {
      const gain = m.value_usage === 'multiplication' ? average * (m.value - 1) : m.value * factor;
      return timing * place * targetCount * gain * (m.duration_type ? 2 : 5);
    }
    return timing * place * m.value * factor;
  }
  if (m.kind === 'ComboGain') return v * timing * place * (game.roundNumber + 6) * (m.bonus_counting_type ? Math.min(boardCount, 3) : 1);
  if (rule.sheet === 'MechActivate') return timing * place * Math.min(v, count) * (game.roundNumber + 5) * 2;
  if (rule.sheet === 'MechChangeColor') return 15 * timing;
  if (m.target_type === 'RunRemained') return v * 4;
  if (m.target_type === 'Ticket') return 28 * v;
  if (m.value_from_quota) return (game.roulette.moneyQuota ?? 0) * m.value;
  if (m.bonus_counting_type === 'ColorCount') return v * timing * place * 2.5;
  if (m.bonus_counting_type) return v * timing * place * boardCount;
  if (m.target_type === 'Card') return v * timing * place * Math.min(m.target_count ?? 1, boardCount);
  return v * timing * place;
}

export function v24ArtifactEvent(game, event) {
  const r = game.roulette;
  if (event.type === 'ItemRemoved' && game.hasArtefact('a_v24_pile') && character(game, event.item?.parent) === event.item) {
    if (!event.item.specialChel) {
      const copy = event.item.duplicate();
      copy.heat = 0;
      copy.moneyValue = v24PermanentMoney(event.item);
      game.v24.resting.push([game.deckPacks, copy]);
    }
  }
  if (event.type === 'BallStart' && game.hasArtefact('a_v24_distance')) {
    for (const runner of event.participants ?? []) runner.runLength += game.v24.distance;
  }
  if (event.type !== 'LoopCompleted') return;
  if (game.hasArtefact('a_v24_combo')) {
    game.addCombo(game.data.meta.engine?.compoundCombo ? 1 : .05, r.runners[0]?.coord());
  }
  if (!game.hasArtefact('a_v24_color')) return;
  const cells = r.field.road.map(coord => r.cells.get(coord)).filter(c => character(game, c));
  const colors = [...new Set(cells.map(c => colorAt(game, c.coord)).filter(Boolean))];
  const color = game.rng.pick(colors);
  if (color) for (const cell of cells) if (colorAt(game, cell.coord) === color) cell.activate();
}

export function v24ShopOffer(game, key) {
  if (game.v29) return null;
  if (key === 'ammo' && game.hasArtefact('a_v24_ammo')) return { cost: 3, bought: game.v24.ammoBought };
  if (key !== 'spin') return null;
  const isV26 = game.data.meta.engine?.v26Rules;
  const rules = game.roundRules();
  if (isV26 ? rules.length > 0 : game.v25 && rules.includes('Marathon')) return null;
  const artefact = game.artefactsDeck.items.find(item => item.id === 'a_v24_spin' && item.mainValueEnabled);
  if (!artefact) return null;
  const offer = { cost: 5, bought: game.v24.spinBought || !game.runnersDeck.length };
  if (isV26) offer.consumable = artefact;
  return offer;
}
