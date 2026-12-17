import { houseFitTags, houseTransforms } from './engine.js?v=25029f9331';
import { pokerSynergies } from './poker-synergies.js?v=25029f9331';

const genericTags = new Set(['Man', 'Woman', 'Building', 'Card', 'ProstoChel']);
const live = it => ({ ...it.settings, mechanics: it.settings.mechanics.filter(m => !/^Skill/.test(m.activator_tag || '') || it.hasTag(m.activator_tag)) });

export function shopBuild(game) {
  const cards = game.deckPacks.items, houses = [
    ...game.handDeck.items, ...[...game.roulette.cells.values()].filter(c => !c.onRoad).map(c => c.mainItem).filter(Boolean),
  ];
  const ids = new Set(cards.map(it => it.id)), roots = new Set(cards.map(it => game.upgradeRoot(it.id)));
  const tags = new Set(cards.flatMap(it => it.getTags()).filter(t => !genericTags.has(t)));
  const keywords = new Set([...ids, ...tags, ...cards.flatMap(it => it.settings.possibleColors)]);
  const mechanics = [...cards.map(live), ...houses.map(it => it.settings)];
  for (const s of mechanics) for (const m of s.mechanics) keywords.add(m.activator_type);
  const partners = new Set();
  for (const rule of game.data.replaceItems) {
    if (roots.has(game.upgradeRoot(rule.itemToReplace))) for (const id of rule.conditionItems) partners.add(game.upgradeRoot(id));
    if (rule.conditionItems.some(id => roots.has(game.upgradeRoot(id)))) partners.add(game.upgradeRoot(rule.itemToReplace));
  }
  const useful = s => {
    if (s.type === 'House') {
      if (houseTransforms(s, game.data).some(id => roots.has(game.upgradeRoot(id)))) return true;
      const fits = houseFitTags(s).filter(t => !genericTags.has(t));
      return fits.some(t => tags.has(t)) || game.checkItemSuggest(s, keywords);
    }
    if (s.type !== 'Card') return false;
    if (game.data.meta.engine.poker?.version === 2) return pokerSynergies(game,s).length > 0;
    if (roots.has(game.upgradeRoot(s.id)) || partners.has(game.upgradeRoot(s.id))) return true;
    const active = { ...s, mechanics: s.mechanics.filter(m => !/^Skill/.test(m.activator_tag || '')) };
    if (game.checkItemSuggest(active, keywords)) return true;
    const candidate = new Set([s.id, ...s.tags.filter(t => !genericTags.has(t)), ...s.possibleColors]);
    return mechanics.some(owned => game.checkItemSuggest(owned, candidate));
  };
  return { useful };
}

// Reserve one build choice, draw the rest from the full pool, then shuffle.
// Random choices may also fit the build; they are never forced to be unrelated.
export function pickBuildItems(game, src, count, weights, duplicates, useful = shopBuild(game).useful, guaranteed = true) {
  const pool = src.settings.map(id => game.data.items[id]).filter(s => s && (!weights || (src.weights?.[s.id] ?? s.deckWeight ?? 1) > 0)), out = [];
  const weight = s => Math.max(0, src.weights?.[s.id] ?? s.deckWeight ?? 1) * (s.type === 'House' && game.lastShopHouses?.has(s.id) ? .15 : 1);
  for (let i = 0; i < count && pool.length; i++) {
    const group = guaranteed && i === 0 ? pool.filter(useful) : [];
    const choices = group.length ? group : pool;
    let pick;
    if (weights && choices.some(s => weight(s) > 0)) {
      let roll = game.rng.next() * choices.reduce((sum, s) => sum + weight(s), 0);
      pick = choices.find(s => (roll -= weight(s)) < 0) || choices.at(-1);
    } else pick = game.rng.pick(choices);
    out.push(pick);
    if (!duplicates) pool.splice(pool.indexOf(pick), 1);
  }
  for (let i = out.length - 1; i > 0; i--) { const j = game.rng.int(0, i); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

export function compatiblePacks(game, packs, tier) {
  const useful = shopBuild(game).useful;
  const sameTier = packs.filter(p => game.packTier(p) === tier);
  const scored = sameTier.map(p => ({ p, count: new Set(p.fillSources.flatMap(src => game.data.decks[src]?.settings || []).filter(id => game.data.items[id] && useful(game.data.items[id]))).size }));
  const enough = scored.filter(x => x.count >= 1);
  if (enough.length) return enough.map(x => x.p);
  const best = Math.max(0, ...scored.map(x => x.count));
  return scored.filter(x => x.count === best).map(x => x.p);
}
