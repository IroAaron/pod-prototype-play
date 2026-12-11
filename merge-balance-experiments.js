const compactPacks = {
  street: ['c_chel_money_for_rich_activation_near_1', 'c_chel_money_per_criminal_for_appearence_self_and_change_into_thief_for_spins_1',
    'c_chel_money_per_rich_for_ball_pass_1', 'c_start_bandit_1_1'],
  finance: ['c_chel_money_per_lawyer_opposite_side_or_criminal_same_side_for_ball_pass_1', 'c_chel_money_for_kill_bandit_1',
    'c_chel_become_other_chel_on_color_stop_1', 'c_chel_place_house_empty_opposite_side_for_spin_start_1'],
  night: ['c_chel_money_for_kill_bum_near_1', 'c_v22_bartender', 'c_chel_loss_money_for_near_kill_3_1'],
  road: ['c_chel_bonus_drivers_near_for_ball_pass_1', 'c_chel_money_if_on_corner_1'],
  sport: ['c_chel_money_for_female_activation_same_side_1', 'c_chel_recolor_self_for_removed_sport_same_color_1',
    'c_chel_money_1_1', 'c_chel_bonus_to_neighbors_1'],
  discovery: ['c_chel_ticket_for_ball_stop_1', 'c_chel_money_2_1'],
  league: ['c_chel_raider_1', 'c_v22_rapper'],
};

const compactResults = [
  // Закон и криминал. От Вора и Полицейского до Гангстера, Крестного отца и Киллера.
  'c_start_bandit_2_1', 'c_chel_money_for_appear_criminal_1', 'c_chel_kill_lawyer_opposite_side_for_ball_pass_1',
  'c_chel_plus_for_every_bandit_activation_1', 'c_v22_mercenary', 'c_chel_kill_chel_opposite_side_for_loop_1',
  'c_chel_money_for_activation_chel_near_1', 'c_chel_money_for_chel_become_prisoner_1', 'c_chel_loss_money_for_near_kill_5_1',
  // Спорт, музыка и шоу-бизнес. Черлидер и Тренер открывают путь к Брейкдансеру.
  'c_chel_activate_sport_same_color_for_ball_pass_1', 'c_chel_recolor_same_color_opposite_side_1',
  'c_chel_money_and_money_self_for_musician_activated_1', 'c_v22_breakdancer', 'c_chel_money_for_tag_near_1',
  'c_chel_kill_chel_near_for_ball_pass_1', 'c_chel_bonus_by_color_on_side_1', 'c_chel_plus_loop_1',
];

export function compactMergeRoster(data) {
  const packs = new Set(Object.keys(compactPacks).map(key => 'shop_card_v22_' + key));
  const roots = new Set(Object.values(compactPacks).flat());
  const results = new Set(compactResults);
  const reachable = new Set(roots);
  const recipes = data.replaceItems.filter(recipe => results.has(recipe.replacementItem));
  for (let count = 0; count !== reachable.size;) {
    count = reachable.size;
    for (const recipe of recipes) {
      if (reachable.has(recipe.itemToReplace) && recipe.conditionItems.every(id => reachable.has(id))) {
        reachable.add(recipe.replacementItem);
      }
    }
  }
  if (compactResults.some(id => !reachable.has(id))) throw new Error('В компактном пуле есть недостижимый результат мержа');
  data.replaceItems = recipes.filter(recipe => reachable.has(recipe.itemToReplace)
    && recipe.conditionItems.every(id => reachable.has(id)));

  for (const [key, cards] of Object.entries(compactPacks)) {
    if (cards.some(id => data.items[id]?.type !== 'Card')) throw new Error('Не найдена карточка для пака ' + key);
    data.decks['shop_deck_card_v22_' + key].settings = cards;
  }
  const sprint = data.sprints.main_sprint;
  for (const id of sprint.shops) {
    const shop = data.shops[id];
    const offered = shop.packsInShop.map((pack, i) => [pack, shop.packWeights?.[i] ?? 1])
      .filter(([pack]) => packs.has(pack));
    shop.packsInShop = offered.map(([pack]) => pack);
    shop.packWeights = offered.map(([, weight]) => weight);
  }
  data.meta.patchLog.push(`Компактный пул: ${roots.size} базовых, ${results.size} результатов, ${data.replaceItems.length} рецептов`);
}

const ballStart = ['BallStart', 'Запуск шара', {}];
const lap = ['LoopCompleted', 'Завершение круга', {}];
const stop = ['BallStop', 'Остановка шара', {}];
const finish = ['RunnersStopped', 'Конец крутки', {}];
const entrance = id => ['ItemPlaced', `Появился %${id}%`, { ActivatorTargetType: 'Card', UseActivatorIds: [id] }];
const countTag = tag => ({
  BonusCountingType: 'CellCount', BonusTargetType: 'Road', BonusTargetPlace: 'Road', BonusTargetTag: tag,
  BonusUsageType: 'addition', BonusValueUsageType: 'multiplication',
});
const addition = '+{Value} к комбо';
const compoundHouses = {
  salvage: [1, null, addition + ', раз за раунд', { OncePerRound: true }],
  cover_charge: [1, null, addition + ', раз за крутку', { Once: true }],
  news_kiosk: [1, lap, addition + ', раз за крутку', { Once: true }],
  photo_finish: [2, stop],
  sponsor: [1, finish, addition + ' за каждого персонажа с тегом @Sport@ на поле', countTag('Sport')],
  repair: [4, entrance('c_v22_welder')],
  courtroom: [2, ballStart, addition + ' за каждого %c_chel_money_for_chel_become_prisoner_1%', countTag('Judge')],
  roulette: [5, entrance('c_v22_croupier')],
  paint_lab: [2, ballStart, addition + ' за каждого %c_chel_money_for_color_on_same_side_1%', countTag('Painter')],
  record: [7, entrance('c_v22_breakdancer')],
  road_school: [3, entrance('c_chel_plus_loop_1')],
  radio_tower: [4, entrance('c_chel_money_for_tag_near_1')],
  art_house: [1, lap, addition + ' за каждого персонажа с тегом @Art@ на поле. Раз за крутку', { ...countTag('Art'), Once: true }],
};

const scaleMoney = value => Math.sign(value) * Math.max(1, Math.round(Math.abs(value) * .24));

function scaleHouseEffect(effect) {
  const [sheet, value, text, fields] = effect;
  if (sheet !== 'MechAddValue' || (fields.TargetType !== 'PlayerScore' && fields.TargetValueType !== 'MoneyValue')) return effect;
  return [sheet, scaleMoney(value), text.replace(/\$(\d+)/g, (_, amount) => '$' + scaleMoney(Number(amount))),
    fields.Value ? { ...fields, Value: scaleMoney(fields.Value) } : fields];
}

export function compoundHouse(entry) {
  const [key, name, trigger, effect, rarity, options] = entry;
  const combo = compoundHouses[key];
  if (combo) {
    const [bonus, event, text = addition, fields = {}] = combo;
    return [key, name, event ?? trigger, ['MechCombo', bonus, text, fields], rarity, { sprite: options?.sprite, upgrade: 1 }];
  }
  const adjusted = scaleHouseEffect(effect);
  const upgrade = adjusted !== effect && options?.upgrade ? scaleMoney(options.upgrade) : options?.upgrade;
  return [key, name, trigger, adjusted, rarity, { sprite: options?.sprite, upgrade }];
}

export function compoundCharacterIncome(data) {
  for (const item of Object.values(data.items)) {
    if (item.type !== 'Card' || !(item.moneyValue > 0)) continue;
    item.moneyValue = Math.max(1, Math.round(3 * Math.sqrt(item.moneyValue / 6)));
    if (item.comboValue > 0) item.comboValue = item.comboValue <= .2 ? 2 : item.comboValue <= 1.2 ? 3 : 4;
  }
}
