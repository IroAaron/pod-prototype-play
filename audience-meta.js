// Persistent unlocks are separate from a run. This module also runs without a DOM.
export const META_KEY = 'pod.audience.meta.v1';
export const RATING_TARGET = 1000;
export const DIFFICULTIES = {
  standard: { name: 'Стандарт', quota: 1, hazards: 0, rating: 1 },
  nightmare: { name: 'Кошмар', quota: 1.05, hazards: 1, rating: 1.35 },
  hell: { name: 'Ад', quota: 1.10, hazards: 2, rating: 1.7 },
};
export const metaId = (type, key) => `${type}:${key}`;
export const unlockCatalog = content => ['characters', 'houses', 'artifacts'].flatMap(type => content[type].filter(d => d.unlock).map(def => ({ type, def, id: metaId(type, def.key) })));
export function freshMeta() { return { version: 1, rating: 0, unlocked: [], wins: [], packs: [], awarded: [], runs: 0 }; }
export function readMeta(storage, content) {
  const meta = freshMeta();
  try {
    const raw = JSON.parse(storage?.getItem(META_KEY));
    if (!raw || raw.version !== 1) return meta;
    const ids = new Set(unlockCatalog(content).map(x => x.id));
    meta.rating = Math.max(0, Math.min(999, Math.floor(Number(raw.rating) || 0)));
    meta.unlocked = [...new Set((raw.unlocked || []).filter(id => ids.has(id)))];
    meta.wins = [...new Set((raw.wins || []).filter(id => DIFFICULTIES[id]))];
    const reserved = new Set(meta.unlocked);
    meta.packs = (raw.packs || []).filter(p => typeof p.id === 'string').map(p => ({ id: p.id, stage: Math.max(0, Math.min(2, p.stage || 0)), rewards: (p.rewards || []).filter(id => ids.has(id) && !reserved.has(id) && reserved.add(id)) })).filter(p => p.rewards.length);
    meta.awarded = (raw.awarded || []).filter(x => typeof x === 'string').slice(-100);
    meta.runs = Math.max(0, Math.floor(Number(raw.runs) || 0));
  } catch { /* Fresh profile when storage is unavailable or malformed. */ }
  return meta;
}
export function saveMeta(storage, meta) { try { storage?.setItem(META_KEY, JSON.stringify(meta)); return true; } catch { return false; } }
export function canPlay(meta, difficulty) { return difficulty === 'standard' || difficulty === 'nightmare' && meta.wins.includes('standard') || difficulty === 'hell' && meta.wins.includes('nightmare'); }
export function runRating(game) {
  const completed = Math.max(0, game.outcome === 'victory' ? 27 : game.round - 1);
  return Math.floor((40 + completed * 18 + completed * completed * 1.1 + (game.outcome === 'victory' ? 300 : 0)) * DIFFICULTIES[game.difficulty || 'standard'].rating);
}
function hash(text) { let n = 2166136261; for (const c of text) n = Math.imul(n ^ c.charCodeAt(0), 16777619); return n >>> 0; }
export function awardRun(meta, game, runId, { eligible = true } = {}) {
  if (!eligible || game.phase !== 'finished' || !['defeat', 'victory'].includes(game.outcome) || meta.awarded.includes(runId)) return null;
  const earned = runRating(game), before = meta.rating, total = before + earned;
  const count = Math.min(3, Math.floor(total / RATING_TARGET));
  meta.rating = total % RATING_TARGET; meta.runs++;
  meta.awarded.push(runId); meta.awarded = meta.awarded.slice(-100);
  if (game.outcome === 'victory' && !meta.wins.includes(game.difficulty)) meta.wins.push(game.difficulty);
  const reserved = new Set([...meta.unlocked, ...meta.packs.flatMap(p => p.rewards)]);
  let actual = 0;
  for (let i = 0; i < count; i++) {
    const pool = unlockCatalog(game.content).filter(x => !reserved.has(x.id));
    const roll = hash(`${runId}:${i}:tier`) % 100;
    const tier = roll < 50 ? 'common' : roll < 82 ? 'rare' : 'unique';
    const rewards = [];
    for (const type of ['characters', 'houses', 'artifacts']) {
      const remaining=pool.filter(x=>!reserved.has(x.id));
      const category=remaining.filter(x=>x.type===type),missing=category.length?category:remaining;
      const preferred = missing.filter(x => x.def.rarity === tier);
      const options = preferred.length ? preferred : missing;
      if (options.length) { const item = options[hash(`${runId}:${i}:${type}`) % options.length]; rewards.push(item.id); reserved.add(item.id); }
    }
    if (rewards.length) { meta.packs.push({ id: `${runId}:${i}`, stage: 0, rewards }); actual++; }
  }
  return { earned, before, after: meta.rating, packs: actual, full: reserved.size === unlockCatalog(game.content).length };
}
export function claimPack(meta, id) {
  const index = meta.packs.findIndex(p => p.id === id);
  if (index < 0 || meta.packs[index].stage !== 2) return [];
  const [pack] = meta.packs.splice(index, 1);
  const fresh = pack.rewards.filter(id => !meta.unlocked.includes(id));
  meta.unlocked.push(...fresh); return fresh;
}
