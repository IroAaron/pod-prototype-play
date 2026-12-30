import { nativeV24Houses, talentPortrait } from './merge-v24-extra-houses.js?v=5613124ccf';
import { activeV25Houses, nativeV25Houses } from './merge-v25-houses.js?v=5613124ccf';
import { nativeV27Houses } from './merge-v27-houses.js?v=5613124ccf';
import { configureV25Rounds, v25Quotas } from './merge-v25-rounds.js?v=5613124ccf';
import { compactMergeRoster, compoundCharacterIncome, compoundHouse } from './merge-balance-experiments.js?v=5613124ccf';
import { strengthenV29House } from './merge-v29-data.js?v=5613124ccf';

const v26Quotas = [
  170, 455, 735, 2810,
  4000, 5650, 8150, 12000,
  18200, 27800, 34500, 45500,
  59000, 75000, 93000, 125000,
];
const tutorialQuotas = [120, 450, 560, 2450, 3500, 4100, 6000, 9000];

const roundScoreQuotas = [
  195, 550, 930, 2850,
  4950, 6400, 8700, 11300,
  17350, 23500, 31900, 40800,
  55500, 72500, 96000, 130000,
];

const v26RecipeBonuses = new Map([[0.1, 0.2], [0.2, 0.3], [0.3, 0.5]]);

const v27Quotas = [
  170, 455, 735, 1725,
  2075, 2750, 3900, 7100,
  8500, 10100, 12700, 18500,
  23500, 32000, 43500, 61000,
];

const v28Quotas = [
  120, 240, 380, 525,
  760, 1150, 1775, 2925,
  3650, 5700, 9000, 20500,
  42000, 87000, 170000, 315000,
];

const artifacts = [
  ['combo', 'Усилитель', 'Завершение круга: +0,05 к комбо.', '✦'],
  ['pile', 'Колода-стопка', 'Выбывшие с поля свои челы возвращаются в зал после раунда.', '▤'],
  ['clone', 'Копир', 'Остановка шара на челе: его базовая копия отправляется в зал.', '▣'],
  ['streak', 'Цветная лента', 'Чел зарабатывает на $4 больше за каждого соседа в непрерывной цепочке своего цвета.', '◇'],
  ['absorb', 'Двойник', 'Выстрел клоном в чела навсегда добавляет ему доход клона.', '◉'],
  ['color', 'Цветомузыка', 'Завершение круга: срабатывают все челы одного случайного цвета.', '◈'],
  ['distance', 'Дальний ход', 'За каждого невыстреленного чела шар навсегда получает +1 к дальности.', '↗'],
  ['ammo', 'Патронташ', 'В магазине можно купить +1 патрон на ближайшую крутку.', '●'],
  ['hold', 'Резерв', 'Невыстреленные челы остаются вне зала до конца раунда.', '▥'],
  ['inherit', 'Наследство', 'При мерже новый чел получает доход того, кто превратился.', '♜'],
  ['spin', 'Запасной шар', 'В магазине можно купить одну дополнительную крутку на раунд.', '○'],
  ['curate', 'Агент по недвижимости', 'В магазине появляются домики под челов с поля и из зала.', '⌂'],
  ['blank_shot', 'Холостой патрон', 'Пустой выстрел забирает чела с поля в очередь и сохраняет патрон.', '↥'],
  ['free_reroll', 'Талон на обновление', 'Первое обновление в каждом магазине бесплатно.', '↻'],
  ['piggy_bank', 'Копилка', 'Даёт +${Value} после последней крутки, если квота не закрыта.[br][color=#FFA552]После использования разрушается[/color]', '🐖'],
];
const compoundArtifactText = {
  streak: 'Чел зарабатывает на $1 больше за каждого соседа в непрерывной цепочке своего цвета.',
  combo: '[color=#FFC94A]Завершение круга:[/color] +1 к комбо.',
};
const v26ArtifactText = {
  pile: 'Застреленные челы возвращаются в зал',
  absorb: 'Если чела на поле заменил такой же, он присваивает себе $ старого',
  color: 'Завершение круга: срабатывают все челы случайного цвета',
  hold: 'Невыстреленные челы возвращаются в зал только при завершении раунда',
  spin: 'В магазине можно купить одну дополнительную крутку. В спецраундах не работает.[br][color=#FFA552]После использования разрушается[/color]',
};

export function mergeV24Bundle(data) {
  const { mergeV25: fixedBoard, houseExperience, compactRoster, compoundCombo, mergeV29 } = data.meta.engine;
  const isV26 = data.meta.engine?.v26Rules;
  const isDraftV27 = data.meta.engine?.v27RoundScore;
  const v26Balance = isV26 || mergeV29;
  if (fixedBoard) configureV25Rounds(data);
  const quotas = data.meta.engine.mergeTutorial ? [...tutorialQuotas]
    : data.meta.engine.v27RoundScore ? [...roundScoreQuotas]
    : fixedBoard ? [...(compoundCombo ? v28Quotas : compactRoster ? v27Quotas : v26Balance ? v26Quotas : v25Quotas)] : [
    160, 390, 600, 1160, 1790, 2300,
    3350, 4510, 5500, 7600, 10300, 13200,
    16500, 22700, 26900, 34500, 48500, 71500,
  ];
  const sprint = data.sprints.main_sprint;
  if (data.meta.engine.v27RoundScore) sprint.rewardTicketsPerRunner = sprint.rewardTicketsPerRunner.map(() => 0);
  const roundRuleItems = new Set(sprint.roundSettings.slice(0, quotas.length).flatMap(pool =>
    pool.flatMap(id => data.rounds[id]?.invisibleArtefacts ?? [])));
  const template = data.items[data.mergeV21.houseIds[0]];
  const artefact = Object.values(data.items).find(item => item.type === 'Artefatct' && !roundRuleItems.has(item.id));
  const removed = new Set(Object.values(data.items).filter(item =>
    ['House', 'Artefatct'].includes(item.type) && !roundRuleItems.has(item.id)).map(item => item.id));
  for (const id of removed) {
    delete data.items[id];
    delete data.text.names[id];
    delete data.text.descs[id + '_desc'];
  }
  for (const deck of Object.values(data.decks)) {
    deck.settings = deck.settings.filter(id => !removed.has(id));
    for (const overrides of [deck.weights, deck.costs]) {
      for (const id of Object.keys(overrides ?? {})) if (removed.has(id)) delete overrides[id];
    }
  }
  for (const round of Object.values(data.rounds)) {
    round.invisibleArtefacts = round.invisibleArtefacts.filter(id => !removed.has(id));
  }
  const stageShops = sprint.shops.map(id => data.shops[id]);
  for (const shop of Object.values(data.shops)) shop.housesInShop = [];
  data.nativeGrants = {};
  data.mergeV21.houseIds = [];
  data.mergeV21.directHouses = false;
  data.replaceItems = data.replaceItems.filter(r => ![r.itemToReplace, r.replacementItem, ...r.conditionItems].some(id => removed.has(id)));
  if (isV26) {
    data.items.c_chel_bonus_self_for_appear_show_business_near_1.moneyValue = 18;
    data.items.c_chel_bonus_chel_opposite_side_for_activation_chief_or_cook_1.moneyValue = 18;
  }
  for (const id of new Set(data.replaceItems.map(recipe => recipe.replacementItem))) {
    const result = data.items[id];
    if (!(result.comboValue > 0)) result.comboValue = 0.1;
    if (isV26) result.comboValue = v26RecipeBonuses.get(result.comboValue) ?? result.comboValue;
  }
  if (compoundCombo) compoundCharacterIncome(data);
  data.replaceOnTrigger = [];

  const sprites = ['radio','argo','burger','ant','news','police','bank','plane','bar','bomb'];
  const tiers = ['Common', 'Uncommon', 'Rare'];
  const kindBySheet = { MechAddValue: 'AddValue', MechActivate: 'Activate', MechChangeColor: 'SetColored', MechAddTag: 'AddTag', MechCombo: 'ComboGain' };
  const mini = 'res://roulette_interface/pod-mini characters/';
  const image = path => {
    if (!data.assets[path]) throw new Error('V24 house icon missing: ' + path);
    return '[img width=40]' + path + '[/img]';
  };
  const icons = text => text.replace(/@([^@]+)@|%(c_[^%]+)%/g, (_, tag, id) =>
    image(tag ? data.tagIcons[tag]?.image : mini + data.items[id]?.sprite));
  const yellowTrigger = text => (text + ':').split(/(@[^@]+@|%c_[^%]+%)/).map(part => {
    if (!part.trim() || part.startsWith('@') || part.startsWith('%')) return part;
    return part.replace(/^(\s*)([\s\S]*?)(\s*)$/, '$1[color=#FFC94A]$2[/color]$3');
  }).join('');
  const compile = fields => Object.fromEntries(Object.entries(fields).map(([key, value]) =>
    [key.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase(), value]));
  const limitStartDistance = !isDraftV27 && (v26Balance || compoundCombo);
  const buildMechanic = ([[event, trigger, activator], [sheet, value, effect, fields]], row, secondary = false) => {
    const once = limitStartDistance && event === 'BallStart' && fields.TargetType === 'RunRemained';
    const heatLimited = isV26 && (once || fields.Once);
    const grantTo = fields.GrantTo ?? [];
    const mechanic = {
      kind: kindBySheet[sheet], sheet, row, chance: 1, activation_count: 0, target_count: 0,
      value_multiplier: 1, use_target_ids: [], use_activator_ids: [], grant_to: [],
      ...compile({ ActivatorType: event, ...activator, ...fields }),
      ...(once ? { once: true } : {}),
    };
    if (heatLimited) delete mechanic.once;
    if (secondary) mechanic.v25Fixed = true;
    if (grantTo.length && sheet === 'MechAddValue' && (fields.TargetType !== 'PlayerScore' || fields.TargetValueType !== 'MoneyValue')) {
      mechanic.value ??= value;
    }
    const recipients = grantTo.length ? icons(grantTo.map(talentPortrait).join(' ')) + ' [br]' : '';
    const effectText = heatLimited ? effect.replace(/\. Раз за крутку\.?$/, '') : effect;
    const label = secondary ? effectText.replaceAll('{Value}', String(value)) : effectText;
    const description = recipients + icons(yellowTrigger(trigger) + ' ' + label.replace(/\.$/, '') + '.' + (once && !heatLimited ? ' Раз за крутку.' : ''))
      + (fields.DurationType === 'Spin' ? '[br][color=#FFA552]До конца крутки[/color]' : '');
    return { mechanic, grantTo, description, heatLimited };
  };
  const fixedHouses = (houseExperience || mergeV29) ? activeV25Houses({ rebalance: v26Balance, isV26 }) : nativeV25Houses;
  const catalog = isDraftV27 ? nativeV27Houses : compoundCombo ? fixedHouses.map(compoundHouse) : mergeV29 ? fixedHouses.map(strengthenV29House) : fixedBoard ? fixedHouses : nativeV24Houses;
  const givesPermanentIncome = m => m.kind === 'AddValue' && m.target_type === 'Card' && m.target_value_type === 'MoneyValue' && !m.duration_type;
  for (const [i, [key, name, trigger, effect, baseRarity, options]] of catalog.entries()) {
    const id = (fixedBoard ? 'h_v25_' : 'h_v24_') + key;
    const [event, , activator] = trigger;
    const [sheet, value, , fields] = effect;
    const primary = buildMechanic([trigger, effect], i + 1);
    const { mechanic, grantTo, description } = primary;
    const extra = (options?.extra ?? []).map((pair, index) => buildMechanic(pair, 100 + i * 2 + index, true));
    const abilities = [primary, ...extra];
    const permanentIncome = abilities.map(entry => entry.mechanic).filter(givesPermanentIncome);
    const extendRun = abilities.some(entry => entry.mechanic.target_type === 'RunRemained');
    const rarity = !isDraftV27 && isV26 && (permanentIncome.length || extendRun) ? 'Rare' : baseRarity;
    const overheat = isDraftV27 ? 0 : options?.overheat ?? (abilities.some(entry => entry.heatLimited) ? abilities.length
      : isV26 && permanentIncome.some(m => !m.once_per_round) ? 2 : 0);
    const tier = tiers.indexOf(rarity);
    const art = `card_home_v26_${options?.artKey ?? key}_text.png`;
    if (isDraftV27 && !data.assets[`res://roulette_interface/mini houses/${art}`]) throw new Error(`V27 house sprite missing: ${art}`);
    const fixed = !fixedBoard && (grantTo.length || fields.Value || fields.ValueFromQuota || fields.ValueMultiplier || sheet === 'MechChangeColor' || fields.TargetType === 'Ticket');
    for (const card of grantTo) {
      if (data.items[card]?.type !== 'Card') throw new Error('V24 house grant missing card: ' + card);
      (data.nativeGrants[card] ??= []).push({ houseId: id, mechanic });
    }
    data.items[id] = { ...template, id, rarity, shopCost: options?.cost ?? (mergeV29 ? [4, 6, 8] : fixedBoard ? [2, 3, 4] : [3, 5, 8])[tier],
      mechanics: [...(grantTo.length ? [] : [mechanic]), ...extra.map(entry => entry.mechanic)], tags: [],
      ...(overheat ? { overheat, indestructible: true } : {}),
      directHouse: undefined, mainValueEnabled: true, valueMin: value, valueMax: value,
      houseUpgradeValue: options?.upgrade ?? (fixed ? undefined : Math.max(1, Math.round(value * (sheet === 'MechActivate' ? 0.2 : 0.3)))),
      sprite: (houseExperience || mergeV29) && data.assets[`res://roulette_interface/mini houses/${art}`]
        ? art : 'card_home_' + (options?.sprite ?? sprites[i % sprites.length]) + '_text.png',
      nativeGrantTargets: grantTo.length ? grantTo : undefined,
      v25House: fixedBoard ? true : undefined,
      ...(isDraftV27 ? { v27DraftHouse: true, overheat: 0,
        ...(options?.colored ? { possibleColors: ['Red', 'Yellow', 'Blue', 'Green'] } : {}) } : {}),
      v24House: { event, sheet, fixed: !!fixed, targetTag: fields.TargetTag || fields.BonusTargetTag || '', actorTag: activator?.ActivatorTag || '',
        targets: fields.UseTargetIds ?? (sheet === 'MechCombo' ? activator?.UseActivatorIds ?? [] : []), count: fields.TargetCount ?? 0 },
    };
    data.mergeV21.houseIds.push(id);
    data.decks['shop_deck_houses_' + rarity.toLowerCase()].settings.push(id);
    data.text.names[id] = name;
    data.text.descs[id + '_desc'] = [description, ...extra.map(entry => entry.description)].join('[br]');
  }
  for (const [key, name, text, icon] of artifacts) {
    if ((v26Balance && key === 'distance') || (mergeV29 && ['ammo', 'spin'].includes(key))) continue;
    if (isV26 && ['streak', 'curate'].includes(key)) continue;
    if (!isV26 && ['blank_shot', 'free_reroll', 'piggy_bank'].includes(key)) continue;
    const id = 'a_v24_' + key;
    const value = key === 'piggy_bank' ? 5000 : 1;
    data.items[id] = { ...artefact, id, mechanics: [], tags: [], mainValueEnabled: true, valueMin: value, valueMax: value, pokerIcon: icon };
    data.text.names[id] = name;
    data.text.descs[id + '_desc'] = (isV26 ? v26ArtifactText[key] : null)
      ?? (compoundCombo ? compoundArtifactText[key] : null)
      ?? (mergeV29 && key === 'curate' ? 'За задания в первую очередь выпадают домики под челов с поля и из колоды.'
        : fixedBoard && key === 'curate' ? 'В витрине приоритет у открытого домика под челов с поля и из зала.' : text);
    data.decks.artefact_deck_v21.settings.push(id);
  }
  for (const [key, v] of Object.entries(sprint)) {
    if (Array.isArray(v) && v.length >= quotas.length) sprint[key] = v.slice(0, quotas.length);
  }
  sprint.quota = quotas;
  if (isDraftV27) {
    const id = 'round_russian_roulette';
    const balls = 'roulette_final_balls';
    data.ballGroups[balls] = { id: balls, settings: ['standart_ball', 'standart_ball_2', 'standart_ball'], weights: {}, costs: {} };
    data.rounds[id] = {
      id, rules: ['RussianRoulette'], deckBalls: [balls], invisibleArtefacts: [], tempDeck: null,
      displayRule: 'Три крутки. Перед каждой можно рискнуть и выстрелить из второго пистолета.',
    };
    data.text.names[id] = 'РУССКАЯ РУЛЕТКА';
    sprint.roundSettings[quotas.length - 1] = [id];
  }
  const latePack = structuredClone(data.packs.shop_houses_uncommon_rare);
  latePack.id = 'shop_houses_v24_mixed';
  latePack.fillSources.unshift('shop_deck_houses_common');
  latePack.fillCount.unshift(1);
  for (const key of ['fillItemSetCost', 'fillItemSetCount', 'fillItemSetWeight', 'fillUseWeights', 'fillAllowDuplicates']) latePack[key].unshift(latePack[key][0]);
  data.packs[latePack.id] = latePack;
  sprint.rewardPack = sprint.roundSettings.map((pool, i) => {
    const earnsArtefact = fixedBoard
      ? pool.length > 0 && pool.every(id => data.rounds[id]?.rules.length > 0)
      : [1, 4, 7, 10, 13, 16].includes(i);
    return earnsArtefact ? 'artefact_pack_v21' : null;
  });
  sprint.shops = sprint.shops.map((id, i) => {
    const key = id + '_v24_' + i;
    const housePack = i < 3 ? 'shop_houses_common' : i < 8 ? 'shop_houses_common_uncommon' : latePack.id;
    const shop = { ...stageShops[i], id: key, housesInShop: fixedBoard ? [] : [housePack] };
    const rarePack = 'shop_card_v22_league';
    if (fixedBoard && i >= 9 && !shop.packsInShop.includes(rarePack)) {
      shop.packWeights = [...shop.packsInShop.map((_, j) => shop.packWeights?.[j] ?? 1), 6];
      shop.packsInShop = [...shop.packsInShop, rarePack];
    }
    data.shops[key] = shop;
    return key;
  });
  if (compactRoster) compactMergeRoster(data);
  return data;
}
