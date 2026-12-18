const marathon = 'c_chel_money_for_ball_pass_angles_1';
const referee = 'c_chel_value_opposite_chel_for_chels_overheat_1';
const sponsor = 'c_chel_max_heat_for_ball_pass_1';
const chief = 'c_chel_value_self_for_kill_murderer_1';
const witness = 'c_chel_recolor_criminal_and_murderer_for_appearence_self_or_start_spin_1';
const victim = 'c_chel_add_tag_murderer_for_appearence_self_1';
const sheriff = 'c_money_for_kill_criminal_opposite_side_1';
const cowboy = 'c_chel_kill_chel_opposite_side_for_bal_pass_1';
const indian = 'c_chel_kill_chels_near_for_appearence_self_1';

export const v25Quotas = [
  150, 405, 685, 1530,
  1760, 2350, 3150, 4900,
  5750, 7650, 9600, 14000,
  17500, 22500, 29200, 47000,
];

const finaleQuotaMultiplier = { Marathon: 1.42, Monochrome: 0.98, WildWest: 0.92 };
const v28LateQuotaMultiplier = { Marathon: 1.12, Monochrome: 1, WildWest: 1 };

const track = 'Road';
const ownCell = { activator_target_type: 'Card', activator_place: 'MyPosition' };
const activate = (target, place, tag = '') => ({
  kind: 'Activate', target_type: target, target_place: place, target_tag: tag,
  target_count: 1, activation_count: 1, v25Occupied: true,
});
const money = (place, fields) => ({
  kind: 'AddValue', target_type: 'Card', target_place: place, target_value_type: 'MoneyValue',
  target_count: 1, ...fields,
});

export function configureV25Rounds(data) {
  const sprint = data.sprints.main_sprint;
  const ordinaryByStage = new Map();
  const special = sprint.roundSettings.find(pool => pool.length && pool.every(id => data.rounds[id].rules.length));
  for (const [index, pool] of sprint.roundSettings.entries()) {
    const ordinary = pool.filter(id => !data.rounds[id].rules.length);
    const stage = sprint.stage[index];
    if (ordinary.length && !ordinaryByStage.has(stage)) ordinaryByStage.set(stage, ordinary);
  }
  sprint.roundSettings = sprint.stage.slice(0, v25Quotas.length).map((stage, index) =>
    [...((index + 1) % 4 === 0 ? special : ordinaryByStage.get(stage))]);

  const icon = tag => '[img width=40]' + data.tagIcons[tag].image + '[/img]';
  const row = (id, trigger, effect, mechanic = null) => {
    data.items[id].mechanics = mechanic ? [{ chance: 1, value_multiplier: 1, v25EventOnly: true, ...mechanic }] : [];
    data.text.descs[id + '_desc'] = trigger + ' ' + effect;
  };
  const yellow = text => '[color=#FFC94A]' + text + '[/color]';
  const colon = text => yellow(text + ':');
  const passTag = tag => yellow('Проезд шара по ') + icon(tag) + yellow(':');
  const reset = '[br][color=#FFA552]Сбрасывается в конце крутки[/color]';

  row(marathon, colon('Шар проехал по этому челу'), 'С шансом 50% засчитывается дополнительное завершение круга.', {
    kind: 'AddValue', activator_type: 'BallPass', ...ownCell, chance: 0.5,
    target_type: 'LoopComplitedCounter', value: 1,
  });
  row(referee, passTag('Sport'), 'Срабатывает случайный открытый домик рядом с этим челом.', {
    ...activate('House', 'Near'), activator_type: 'BallPass', activator_tag: 'Sport',
  });
  data.text.names[sponsor] = 'Спонсор';
  row(sponsor, colon('Завершение круга'), 'Даёт +${MoneyValue} к доходу случайному ' + icon('Sport') + '.' + reset,
    money('All', { activator_type: 'LoopCompleted', target_tag: 'Sport', duration_type: 'Spin', duration: 1, v25FromIncome: true }));
  const chiefIncomePerMatch = 1;
  row(chief, colon('Запуск шара'), `Получает +$${chiefIncomePerMatch} к доходу навсегда за каждого чела своего цвета на поле.`, money('MyPosition', {
    activator_type: 'BallStart', value: chiefIncomePerMatch, bonus_counting_type: 'CellCount', bonus_usage_type: 'addition',
    bonus_value_usage_type: 'multiplication', bonus_target_type: track, bonus_target_color: 'Same', v25Occupied: true,
  }));
  row(witness, yellow('Проезд шара по ') + icon('Criminal') + colon(' на той же стороне'),
    'Срабатывает случайный ' + icon('Lawyer') + ' на этой стороне.', {
      ...activate(track, 'SameSide', 'Lawyer'), activator_type: 'BallPass', activator_tag: 'Criminal', activator_place: 'SameSide',
    });
  row(victim, colon('Выстрел по челу'), 'Меняется с ним местами. Чел занимает слот Жертвы в очереди, патрон сохраняется.');
  data.items[victim].v25SwapShot = true;
  const criminalDeath = yellow('Смерть ') + icon('Criminal') + yellow(':');
  const compoundCombo = data.meta.engine.compoundCombo;
  const sheriffMultiplierBonus = data.meta.engine?.v26Rules ? 0.15 : 0.1;
  const sheriffCombo = compoundCombo ? 1 : sheriffMultiplierBonus;
  const comboLabel = compoundCombo ? 'комбо' : 'множителю комбо';
  row(sheriff, criminalDeath, `+${String(sheriffCombo).replace('.', ',')} к ${comboLabel}.`, {
    kind: 'V25Combo', activator_type: 'ItemRemoved', activator_target_type: 'Card', activator_tag: 'Criminal',
    value: sheriffCombo,
  });
  row(cowboy, passTag('Criminal'), 'Срабатывает случайный чел на противоположной стороне.', {
    ...activate(track, 'OppositeSide'), activator_type: 'BallPass', activator_tag: 'Criminal',
  });
  const indianIncomePerDeath = compoundCombo ? 3 : 10;
  row(indian, criminalDeath, `Даёт себе +$${indianIncomePerDeath} к доходу навсегда.`,
    money('MyPosition', { activator_type: 'ItemRemoved', activator_target_type: 'Card', activator_tag: 'Criminal', value: indianIncomePerDeath }));

  const uniformSpecialQuotas = data.meta.engine?.v26Rules || data.meta.engine.mergeV29;
  const rounds = Object.values(data.rounds);
  for (const round of rounds) {
    if (round.rules.includes('Marathon')) {
      data.decks[round.tempDeck].settings = data.meta.engine.v27RoundScore
        ? [marathon, referee, sponsor]
        : [marathon, marathon, marathon, referee, referee, sponsor];
      round.speedMultiplier = 3;
      round.quotaMultiplier = 1.3;
      round.displayRule = 'Одна крутка. Скорость и дальность шара ×3.';
    }
    if (round.rules.includes('Monochrome')) {
      data.decks[round.tempDeck].settings = [chief, victim, victim, victim, witness, witness];
      round.quotaMultiplier = 1.02;
      data.text.names[round.id] = 'Нуар';
      round.displayRule = 'На поле и у шара остаются только чёрный и белый цвета.';
      round.invisibleArtefacts = round.invisibleArtefacts.filter(id => id !== 'in_a_activate_random_color_per_loop');
    }
    if (round.rules.includes('WildWest')) {
      data.decks[round.tempDeck].settings = [sheriff, cowboy, cowboy, indian, indian, indian];
      round.quotaMultiplier = 1.02;
      round.displayRule = colon('Выстрел по челу') + ' Два случайных чела на поле получают ' + icon('Criminal') + '.';
      round.invisibleArtefacts = round.invisibleArtefacts.filter(id => id !== 'in_a_add_tag_dead_or_alive_and_money_for_kill_chel_with_dead_or_alive_tag');
    }
    if (uniformSpecialQuotas && round.rules.length) round.quotaMultiplier = 1;
  }
  if (uniformSpecialQuotas) return;

  const withQuota = (id, suffix, multipliers) => {
    const round = data.rounds[id];
    const quotaMultiplier = multipliers[round.rules[0]];
    if (quotaMultiplier == null) return id;
    const variant = { ...round, id: `${id}_${suffix}`, quotaMultiplier };
    data.rounds[variant.id] = variant;
    data.text.names[variant.id] = data.text.names[id];
    return variant.id;
  };
  if (compoundCombo) {
    sprint.roundSettings[11] = sprint.roundSettings[11].map(id => withQuota(id, 'r12', v28LateQuotaMultiplier));
  }
  const finalRound = sprint.roundSettings.length - 1;
  sprint.roundSettings[finalRound] = sprint.roundSettings[finalRound].map(id =>
    withQuota(id, 'final', compoundCombo ? v28LateQuotaMultiplier : finaleQuotaMultiplier));
}
