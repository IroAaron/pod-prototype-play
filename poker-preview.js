import { simulateSnapshot } from './engine.js?v=c306959b60';

// Same arithmetic as Cell.activate; this is the cell's payout, not the price of
// the queue card or the sum of unrelated hypothetical shots.
export function pokerCellIncome(game, cell) {
  const spot = game.spotlight === cell && game.roundRules().includes('Spotlight') ? 3 : 1;
  return game.pokerCardPayout ? game.pokerCardPayout(cell,spot) : Math.trunc(cell.mainValue) + Math.trunc(Math.trunc(cell.mainItem?.moneyValue || 0) * spot * game.bonusMoneyFactor(cell));
}

export function previewPokerShot(game, aimCell) {
  if (!game.canShootCell(aimCell)) return null;
  return simulateSnapshot(game, sim => {
    sim.installPokerRules();
    const before = new Map([...sim.roulette.cells].map(([at, cell]) => [at, {
      id: cell.mainItem?.id, income: pokerCellIncome(sim, cell), money: cell.mainItem?.moneyValue || 0,
    }]));
    sim.shootField(sim.roulette.cells.get(aimCell.coord));
    // Jump across presentation waits, retaining removal/placement events, the
    // actual merge order, inheritance, profession upgrades and timed changes.
    let steps = 0;
    while (['hit', 'merge'].includes(sim.poker.phase) || sim.timers.length) {
      if (++steps > 512) throw new Error('Слишком длинная цепочка предсказания «Покер v1»');
      const nextTimer = Math.min(...sim.timers.map(t => t.at));
      const due = ['hit', 'merge'].includes(sim.poker.phase) ? Math.min(sim.poker.due, nextTimer) : nextTimer;
      sim.step(Math.max(.000001, due - sim.clock), 1);
    }
    const merged = new Set(sim.roulette.fxQueue.filter(e => e.t === 'swap' && e.combo).map(e => e.coord));
    const changes = new Map();
    for (const [at, cell] of sim.roulette.cells) {
      const old = before.get(at), income = pokerCellIncome(sim, cell), to = cell.mainItem?.id;
      const gain = income - old.income, money = cell.mainItem?.moneyValue || 0;
      if (gain || old.id !== to || old.money !== money) changes.set(at, {
        at, from: old.id, to, gain, fromMoney: old.income, toMoney: income, money, combo: merged.has(at),
      });
    }
    return { changes, combos: [...changes.values()].filter(change => change.combo) };
  });
}

// Cheap recipe-only availability glow for all possible targets. Numerical
// forecasts are simulated lazily for the cell under the crosshair.
export function pokerComboHints(game, aimCell) {
  const r = game.roulette, ids = new Map([...r.cells.values()].map(c => [c, c.mainItem?.id]));
  ids.set(aimCell, game.nextItem.id);
  const changed = new Map(), seen = new Set();
  for (let step = 0; step < 512; step++) {
    const signature = [...ids.values()].join('|');
    if (seen.has(signature)) break;
    seen.add(signature);
    let found = false;
    for (const cell of r.cells.values()) {
      const rule = game.data.replaceItems.find(rule => rule.itemToReplace === ids.get(cell) &&
        rule.replacementItem !== ids.get(cell) && r.replaceRuleFulfilled(rule, cell.coord, c => ids.get(c)));
      if (!rule) continue;
      ids.set(cell, rule.replacementItem); changed.set(cell.coord, { at: cell.coord, to: rule.replacementItem });
      found = true; break;
    }
    if (!found) break;
  }
  return [...changed.values()];
}

// Hovering never advances randomness. Reuse forecasts until a mechanical value
// changes, including growth on an existing UID and global profession bonuses.
export function pokerForecastKey(game) {
  const item = it => it && [it.uid, it.id, it.moneyValue, it.mainValue, it.mainValueEnabled, it.tags,
    it.tagColored?.id, it.previousTagColored?.id, it.heat, it.heatLimit, it.activateCount,
    it.loopsCompleted, it.spinsCompleted, it.roundsSpent, it.pokerProfessionApplied, it.pokerProfessionMoney];
  return JSON.stringify([
    game.poker.phase, game.bullets, game.rng.s, game.roundNumber, game.tickets, game.roulette.moneyScore,
    game.quirks, game.spotlight?.coord, item(game.nextItem), game.nextItems.map(item),
    [...game.roulette.cells.values()].map(c => [c.coord, item(c.mainItem), c.items.map(item), c.mainValue,
      c.moneyValue, c.tags, c.tagColored?.id, c.activateCount, c.bonus, c.bonusTag, c.bonusAnchor,
      c.bonusUsed, c.bonusPool, c.durations.map(d => [d.item?.uid, d.mainItem, d.money, d.type, d.left, d.value])]),
    game.roulette.runners.map(r => [r.runDirection, item(r)]),
    [game.deckPacks, game.tempDeckPacks, game.artefactsDeck].filter(Boolean).map(d => d.items.map(item)),
    [...game.professions.byProfession],
  ]);
}
