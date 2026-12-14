const spinsPerStage = 7;
export const V29_DRAFT_SIZE = 5;
export const V29_DRAFT_PICKS = 2;

const stageQuotas = [4600, 18500, 52000, 130000];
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

  sprint.draftPools = sprint.shops.map(id => [...new Set(data.shops[id].packsInShop.flatMap(id =>
    data.packs[id].fillSources.flatMap(id => data.decks[id]?.settings ?? [])))].filter(id =>
    data.items[id]?.type === 'Card' && !data.items[id].isBlocked && id !== 'c_start_chel_1'));
  if (sprint.draftPools.some(pool => pool.length < V29_DRAFT_SIZE)) throw new Error('Merge v29 draft pool is too small.');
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
