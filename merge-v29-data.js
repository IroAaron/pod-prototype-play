const spinsPerStage = 7;
export const V29_DRAFT_PACKS = 3;
export const V29_HOUSE_OBJECTIVES = [
  { id: 'opening-merge', metric: 'spinMerges', target: 1, rarity: 'Common', text: 'Сделай мерж за крутку' },
  { id: 'opening-round', metric: 'roundMerges', target: 9, rarity: 'Uncommon', text: 'Сделай {target} мержей за раунд', roundProgress: true },
  { id: 'opening-income', metric: 'spinIncome', target: 3000, rarity: 'Rare', text: 'Заработай ${target} за крутку' },
];

export const V29_OBJECTIVE_POOLS = {
  Common: [
    { id: 'first-shot', group: 'merge', metric: 'firstShotMerges', target: 1, text: 'Сделай мерж первым выстрелом' },
    { id: 'two-merge-spins', group: 'merge', metric: 'roundMergeSpins', target: 2, text: 'Сделай мерж в {target} крутках одного раунда', roundProgress: true },
    { id: 'different-cells', group: 'merge', metric: 'roundMergeCells', target: 3, text: 'Сделай мержи на {target} разных клетках за раунд', roundProgress: true },
    { id: 'no-shots', group: 'income', metric: 'quietIncome', quotaPart: .06, text: 'Заработай ${target} за крутку без выстрелов' },
    { id: 'paid-skip', group: 'pack', metric: 'skipIncome', quotaPart: .09, text: 'Пропусти пак после крутки с доходом от ${target}' },
    { id: 'house-spins', group: 'house', metric: 'roundHouseSpins', target: 2, minHouses: 1, text: 'Активируй домик в {target} крутках одного раунда', roundProgress: true },
  ],
  Uncommon: [
    { id: 'double-shot', group: 'merge', metric: 'shotMerges', target: 2, text: 'Сделай {target} мержа одним выстрелом' },
    { id: 'different-results', group: 'merge', metric: 'roundMergeKinds', target: 4, text: 'Собери {target} разных результата мержа за раунд', roundProgress: true },
    { id: 'quick-start', group: 'income', metric: 'earlyIncome', quotaPart: .34, text: 'Заработай ${target} за первые 3 крутки обычного раунда' },
    { id: 'one-shot-income', group: 'income', metric: 'oneShotIncome', quotaPart: .125, text: 'Заработай ${target} за крутку, потратив максимум 1 патрон' },
    { id: 'two-houses', group: 'house', metric: 'housesWithOneShot', target: 2, minHouses: 2, text: 'Активируй {target} разных домика за крутку с 1 выстрелом' },
    { id: 'merge-after-skip', group: 'pack', metric: 'mergeAfterSkip', target: 2, text: 'Пропусти пак и сделай {target} мержа за следующую крутку' },
  ],
  Rare: [
    { id: 'triple-merge', group: 'merge', metric: 'spinMerges', target: 3, text: 'Сделай {target} мержа за крутку' },
    { id: 'five-merge-spins', group: 'merge', metric: 'roundMergeSpins', target: 5, text: 'Сделай мерж в {target} крутках одного раунда', roundProgress: true },
    { id: 'merge-income', group: 'income', metric: 'mergeIncome', quotaPart: .22, text: 'Заработай ${target} за крутку с 2 мержами или больше' },
    { id: 'back-to-back', group: 'income', metric: 'twoSpinIncome', quotaPart: .16, text: 'Заработай по ${target} за две крутки подряд в одном раунде' },
    { id: 'house-merge', group: 'house', metric: 'houseMerges', target: 3, minHouses: 3, text: 'Сделай 2 мержа и активируй {target} разных домика за крутку' },
    { id: 'income-after-skip', group: 'pack', metric: 'incomeAfterSkip', quotaPart: .22, text: 'Пропусти пак и заработай ${target} за следующую крутку' },
  ],
};

export function newV29Objective(definition, quota) {
  const target = definition.target ?? Math.max(10, Math.round(quota * definition.quotaPart / 10) * 10);
  return { ...definition, target, progress: 0, house: null };
}

const stageQuotas = [5700, 21800, 62000, 170000];
const specialTickets = [7, 9, 11, 0];

export function configureV29Sprint(data) {
  const sprint = data.sprints.main_sprint;
  const indices = [0, 3, 4, 7, 8, 11, 12, 15];
  sprint.stage = indices.map((_, index) => sprint.stage[indices[index | 1]]);
  for (const key of ['roundSettings', 'rewardPack', 'shops']) {
    sprint[key] = indices.map(index => sprint[key][index]);
  }
  sprint.quota = stageQuotas.flatMap(quota => [quota, quota]);
  sprint.rewardTickets = indices.map((_, index) => index % 2 ? specialTickets[index >> 1] : 0);
  sprint.rewardTicketsPerRunner = indices.map((_, index) => index % 2 && index < indices.length - 1 ? 2 : 0);
  sprint.rewardPack[sprint.rewardPack.length - 1] = null;

  const ordinaryRounds = new Set(sprint.roundSettings.filter((_, index) => index % 2 === 0).flat());
  for (const id of ordinaryRounds) {
    const round = data.rounds[id];
    round.deckBalls = round.deckBalls.map(id => {
      const source = data.ballGroups[id];
      const key = `${id}_v29`;
      data.ballGroups[key] = { ...source, id: key,
        settings: Array.from({ length: spinsPerStage }, (_, index) => source.settings[index % source.settings.length]) };
      return key;
    });
  }
}

export function strengthenV29House([id, name, trigger, effect, rarity, options]) {
  const [sheet, value, text, fields] = effect;
  if (sheet === 'MechActivate') {
    return [id, name, trigger, [sheet, value + 1, text, { ...fields, TargetCount: value + 1 }], rarity, options];
  }
  if (!['PlayerScore', 'Card'].includes(fields.TargetType) || sheet !== 'MechAddValue') {
    return [id, name, trigger, effect, rarity, options];
  }
  const factor = fields.TargetType === 'PlayerScore' || fields.DurationType === 'Spin' ? 1.65 : 1.45;
  return [id, name, trigger, [sheet, Math.round(value * factor), text, fields], rarity,
    { ...options, upgrade: options?.upgrade == null ? undefined : Math.round(options.upgrade * factor) }];
}
