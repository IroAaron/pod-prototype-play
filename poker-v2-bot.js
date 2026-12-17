import { STATE, comboPreview } from './engine.js?v=4935a5258f';
import { previewPokerShot } from './poker-preview.js?v=4935a5258f';
import { houseSlotValue } from './poker-houses.js?v=4935a5258f';

const policy=g=>g.botPolicy||'effective';
const cardScore=(g,it)=>{
  const link=g.buildConnections(it.settings)[0];
  const count=g.deckPacks.items.filter(x=>x.id===it.id).reduce((n,x)=>n+g.deckPacks.itemCount(x),0);
  return (link?90-link.rank*4:0)+(it.settings.pokerTier||1)*5+it.moneyValue*.2-count*5;
};
const pick=(g,items,score)=>{
  const p=policy(g);if(p==='random')return g.rng.pick(items);
  return [...items].sort((a,b)=>(p==='malicious'?1:-1)*(score(a)-score(b)))[0];
};
function arrange(g) {
  const signature=[g.roundNumber,g.poker.stage,...g.roulette.field.road.map(at=>{const it=g.roulette.cells.get(at).mainItem;return `${it?.uid}:${it?.moneyValue}`;}),g.handDeck.total()].join('|');
  if(g.pokerBotHouseKey===signature)return false;
  g.pokerBotHouseKey=signature;
  if(policy(g)==='effective')return g.autoPlaceHouses();
  for(const it of [...g.handDeck.items]) {
    const slots=[...g.roulette.cells.values()].filter(c=>!c.onRoad&&!c.bonus&&!c.mainItem);
    const slot=pick(g,slots,c=>houseSlotValue(g,it,c));
    if(slot&&g.placeHouse(it,slot))return true;
  }
  return false;
}

// v2 policies make different purchases and placement decisions as well as shots.
export function pokerV2BotAct(g) {
  if(g.state===STATE.Building) {
    const phase=g.poker.phase;
    if(phase==='placement') {g.placeSpectators();return;}
    if(!['ready','shoot','launch'].includes(phase))return;
    if(arrange(g))return;
    if(phase==='ready') {g.startShooting();return;}
    if(phase==='launch') {g.stateBuildingToRunning();return;}
    const targets=[...g.roulette.cells.values()].filter(c=>g.canShootCell(c));
    const score=c=>comboPreview(g,c,g.nextItem).reduce((sum,x)=>sum+x.gain,0)*1.5+(g.nextItem.moneyValue-c.mainItem.moneyValue)*g.bonusMoneyFactor(c);
    let target;
    if(policy(g)==='effective') {
      const ranked=targets.map(c=>({c,score:score(c)})).sort((a,b)=>b.score-a.score).slice(0,4);
      for(const option of ranked) {
        const preview=previewPokerShot(g,option.c);
        option.score=[...(preview?.changes.values()||[])].reduce((sum,x)=>sum+x.gain,0)+(preview?.combos.length||0)*15;
      }
      ranked.sort((a,b)=>b.score-a.score);target=ranked[0]?.c;
      if(!target||ranked[0].score<0) {g.stateBuildingToRunning();return;}
    } else target=pick(g,targets,score);
    if(target)g.shootField(target);
    return;
  }
  if(g.state!==STATE.Shopping)return;
  if(g.requiredToKill) {
    const it=pick(g,g.deckPacks.items,it=>-cardScore(g,it));
    if(!it||!g.shootDeck(it))g.requiredToKill=false;
    return;
  }
  const packs=[...g.shopPacks];
  const packScore=p=>Math.max(...p.fillSources.flatMap(key=>g.data.decks[key]?.settings||[]).map(key=>cardScore(g,{id:key,settings:g.data.items[key],moneyValue:g.data.items[key].moneyValue})));
  const first=pick(g,packs,packScore);
  const buy=p=>{
    if(!p||!g.buyPack(p))return;
    const it=pick(g,g.shopPack.items,x=>cardScore(g,x));if(it)g.takeFromPack(it);g.discardPack();
  };
  buy(first);
  // Budget for houses before optional extra card packs. Old bots bought cards first
  // and stopped buying houses at three, hiding the value of house builds.
  const houseScore=h=>{
    const tags=h.settings.mechanics.flatMap(m=>[m.target_tag,m.activator_tag]).filter(Boolean);
    return g.deckPacks.items.filter(it=>tags.some(t=>it.hasTag(t))).length*25+h.mainValue*2+h.settings.mechanics.length*8;
  };
  for(let i=0;i<2;i++) {
    const houses=g.shopPackHouses.items.filter(h=>g.shopPackHouses.itemCost(h)<=g.tickets);
    const house=pick(g,houses,houseScore);
    if(!house||g.handDeck.total()>=12||!g.buyHouse(house))break;
  }
  for(const p of packs.filter(p=>p!==first)) {
    if(policy(g)==='effective'&&(g.deckPacks.total()>=12||packScore(p)<70))continue;
    buy(p);
  }
  g.shopExit();
}
