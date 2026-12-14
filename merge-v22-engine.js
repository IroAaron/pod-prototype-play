// Paid offers refer to real deck entries. Selecting a stacked entry splits one copy.
export function awakeningCost(g) {
  return (g.data.awakening?.baseCost || 4) + (g.shopAwakenings || 0) * (g.data.awakening?.increment || 2);
}
export function awakeningCandidates(g) {
  return g.deckPacks.items.filter(it => !it.awakened && it.settings.awakeningAbility && g.deckPacks.itemCount(it) > 0);
}
export function canAwaken(g) {
  return !g.v29 && !!g.data.meta.engine?.mergeV22 && g.state === 'Shopping' && !g.requiredToKill && !g.awakeningChoice
    && !g.shopPack.canTake() && (g.shopAwakenings || 0) < g.data.awakening.perShop
    && g.tickets >= awakeningCost(g) && awakeningCandidates(g).length > 0;
}
export function beginAwakening(g) {
  if (!canAwaken(g)) return false;
  const candidates=awakeningCandidates(g), options=[], names=new Set();
  while(options.length < 3 && candidates.length) {
    const distinct=candidates.filter(it=>!names.has(it.id));
    const it=g.rng.pick(distinct.length ? distinct : candidates);
    candidates.splice(candidates.indexOf(it),1);options.push(it);names.add(it.id);
  }
  // If fewer than three deck entries exist, show the real copies still available.
  for(const it of [...options])while(options.length<3&&options.filter(x=>x===it).length<g.deckPacks.itemCount(it))options.push(it);
  const cost=awakeningCost(g);
  g.tickets-=cost;
  g.awakeningChoice={options,cost};
  g.roulette.log(`Пробуждение: выберите одну копию (оплачено ${cost} бил.)`, 'shop');
  return true;
}
export function chooseAwakening(g, uid) {
  const offer=g.awakeningChoice;
  const original=offer?.options.find(it=>it.uid===uid);
  if(!original || !g.deckPacks.items.includes(original) || original.awakened || !g.deckPacks.itemCount(original))return false;
  const chosen=original.duplicate();
  g.deckPacks.erase(original,1);
  chosen.awakened=true;
  chosen.awakeningAbility=structuredClone(chosen.settings.awakeningAbility);
  g.deckPacks.append(chosen,1,false);
  if(g.freshPackCards?.has(original)) {
    const left=Math.min(g.freshPackCards.get(original),g.deckPacks.itemCount(original));
    if(left)g.freshPackCards.set(original,left);else g.freshPackCards.delete(original);
  }
  g.freshPackCards??=new Map();g.freshPackCards.set(chosen,1);
  g.shopAwakenings=(g.shopAwakenings||0)+1;
  (g.stats.awakenings??=[]).push({round:g.roundNumber+1,id:chosen.id,cost:offer.cost,uid:chosen.uid});
  g.awakeningChoice=null;
  g.roulette.log(`★ Пробуждён «${g.name(chosen.id)}» — только эта копия`, 'buff');
  return chosen;
}
export function inheritAwakening(old, next) {
  if(!old?.awakened)return;
  next.awakened=true;
  next.awakeningAbility=next.settings.awakeningAbility ? structuredClone(next.settings.awakeningAbility) : null;
}
