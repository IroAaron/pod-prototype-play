// Applied only to the new bundle. The source v18 data is never mutated.
export function pokerBundle(source) {
  const d = structuredClone(source);
  d.meta.engine.poker = { stages: 3, shots: 3, spectators: 6, housePower: 1, shopRelevance: 1 / 3 };
  d.meta.engine.fillHouseSlots = 3;
  d.meta.engine.randomStartDeck = { ...d.meta.engine.randomStartDeck, size: 3, max: 1, minDistinct: 3 };
  d.meta.engine.bullets = { gold: 3, silver: 0 };
  d.meta.engine.upgradeChoice = false;
  // Poker resolves adjacency recipes after placement, including the arriving card.
  d.meta.engine.shotCombos = false;
  d.meta.engine.resetScoreOnRound = false;
  d.meta.engine.victimToQueue = false;
  for (const sprint of Object.values(d.sprints)) {
    const quotas = [];
    for (let i = 0; i < sprint.quota.length; i++) quotas.push(i === 0 ? 750 : i === 1 ? 1500 : quotas[i - 1] + quotas[i - 2]);
    sprint.quota = quotas;
  }
  for (const s of Object.values(d.items)) if (s.type === 'House') {
    for (const m of s.mechanics) {
      const permanentValue = m.kind === 'AddValue' && m.target_type === 'Card' && !m.duration_type;
      const permanentSkill = m.kind === 'AddTag' && m.target_type === 'Card' && m.tag_mech === 'дать' && m.new_tags?.some(t => t.startsWith('Skill'));
      if (permanentValue || permanentSkill) {
        m.pokerProfession = true; m.target_place = 'All'; m.target_count = 999;
      }
    }
    if (s.mechanics.some(m => m.pokerProfession)) {
      const key = `${s.id}_desc`;
      if (d.text.descs[key]) d.text.descs[key] = d.text.descs[key].split('[br]').map(line => {
        const end = line.indexOf('[/color]') + '[/color]'.length;
        const prefix = end >= '[/color]'.length ? line.slice(0, end) : '';
        const effect = prefix ? line.slice(end) : line;
        const split = effect.indexOf('×');
        const target = split < 0 ? effect : effect.slice(0, split), bonus = split < 0 ? '' : effect.slice(split);
        return prefix + target.replace(/соседн[а-яё]+/gi, 'всем')
          .replace(/случайного персонажа/gi, 'всех персонажей').replace(/случайному персонажу/gi, 'всем персонажам')
          .replace(/случайному|случайным|одному/gi, 'всем').replace(/на своей стороне/gi, 'на поле')
          .replace(/соседям/gi, 'всем таким персонажам') + bonus;
      }).join('[br]');
    }
  }
  return d;
}

// Scale the *change*, not the full multiplier: +10% becomes +50%.
export function poweredValue(value, usage, power = 5) {
  if (usage === 'multiplication') return 1 + (value - 1) * power;
  if (usage === 'division') return value ? 1 / (1 + (1 / value - 1) * power) : 0;
  return value * power;
}
