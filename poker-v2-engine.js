import { STATE, Item, mechLinks, ACTIVATION_LIMIT } from './engine.js?v=634eb21e57';
import { PokerGame, POKER_PHASE as P } from './poker-engine.js?v=634eb21e57';
import { planHouseLayout } from './poker-houses.js?v=634eb21e57';
import { pokerSynergies } from './poker-synergies.js?v=634eb21e57';
import { pokerBonusDefinition, pokerBonusFactor, pokerBonusStatus, pokerBonusText, rollPokerBonusKinds, shufflePokerBonusSlots } from './poker-bonuses.js?v=634eb21e57';
import { pokerRelicId } from './poker-v2-relics.js?v=634eb21e57';

// A nested reaction may detach the victim before the later listeners run.
// Keep its death-time position/tags/income without keeping it alive on the road.
class RemovedSpectator {
  constructor(game,item) {
    this.id=item.id;this.settings=item.settings;this.tags=[...item.tags];this.tagColored=item.tagColored;
    this.coord=item.parent?.coord;this.empty=game.isSilhouette(item.id);
    this.income=item.parent?game.pokerCardPayout(item.parent):Math.trunc(item.moneyValue);
  }
  isValid(){return !this.empty&&this.coord!=null;}
  hasCoord(){return this.coord!=null;}
  getCoord(){return this.coord;}
  hasTag(tag){return this.tags.includes(tag)||this.settings.tags.includes(tag);}
}

export class PokerV2Game extends PokerGame {
  installPokerRules() {
    super.installPokerRules();this.pokerAuraCache=null;
    const emit=this.roulette.pushEvent.bind(this.roulette);
    this.roulette.pushEvent=e=>emit(e.type==='ItemRemoved'&&e.item?.type==='Card'?{...e,pokerRemoved:new RemovedSpectator(this,e.item)}:e);
    for(const cell of this.roulette.cells.values()) {
      const set=cell.setMainItem.bind(cell);
      cell.setMainItem=it=>{
        if(cell.onRoad)this.pokerAuraCache=null;
        else cell.pokerHouseBaseValue=it?.mainValueEnabled?Math.trunc(it.mainValue):0;
        set(it);
      };
    }
  }
  pokerAuras() {
    return this.pokerAuraCache ||= new Set(this.roulette.field.road.map(at=>this.roulette.cells.get(at).mainItem?.settings.pokerAura).filter(Boolean));
  }
  hasPokerRelic(key) {return this.hasArtefact(pokerRelicId(key));}
  samplePokerDeck(deck) {
    let n=this.rng.int(1,Math.max(1,deck?.total()||0));
    const source=deck?.items.find(it=>(n-=deck.itemCount(it))<=0);
    if(!source)return new Item(this,this.data.items.c_start_chel_1);
    this.professions.apply(source);
    const card=source.duplicate();
    card.pokerProfessionApplied={...source.pokerProfessionApplied};card.pokerProfessionMoney=source.pokerProfessionMoney||0;
    if(deck===this.tempDeckPacks)card.roundChel=true;
    if(this.roundRules().includes('Monochrome'))this.initializeTagColored(card);
    return card;
  }
  // Event guests only enter through shots. Normal dealing retains the player's build.
  samplePool() {return this.samplePokerDeck(this.deckPacks);}
  placeBonusCells() {
    const r=this.roulette;
    for(const c of r.cells.values())if(c.bonus){c.bonus=null;c.bonusTag=null;c.bonusAnchor=null;c.bonusPool=null;}
    this.bonusRound=this.roundNumber;this.bonusCellList=[];
    if(!this.data.meta.engine.bonusCells)return;
    const slots=shufflePokerBonusSlots([...r.cells.values()].filter(c=>!c.onRoad&&!c.mainItem&&r.field.relative(c.coord,'Near').some(at=>r.field.road.includes(at))),this.rng);
    for(const [{kind,pool},index] of rollPokerBonusKinds(this).map((x,i)=>[x,i])) {
      const c=slots[index];if(!c)break;
      Object.assign(c,{bonus:kind,bonusPool:pool,bonusTag:null,bonusUsed:false,bonusAnchor:r.field.relative(c.coord,'Near').find(at=>r.field.road.includes(at))});
      this.bonusCellList.push(c);r.fx({t:'bonus',coord:c.coord,kind,place:true});
    }
  }
  bonusRange(cell) {
    const def=this.bonusDefinition(cell);if(!def)return [];
    const extra=def.pos?Number(this.pokerAuras().has('range'))*2+Number(this.hasPokerRelic('lamp')):0;
    const r=this.roulette,road=r.field.road,i=road.indexOf(cell.bonusAnchor??cell.coord),dir=(r.runners[0]||this.runnersDeck[0])?.runDirection||1;
    if(i<0)return [];
    return Array.from({length:Math.min(road.length,def.range+extra)},(_,k)=>r.cells.get(road[(i+k*dir+road.length*2)%road.length]));
  }
  bonusDefinition(cell) {
    const b=pokerBonusDefinition(this,cell);if(!b||b.pos||!this.hasPokerRelic('foil'))return b;
    const def={...b};
    for(const key of ['money','distance'])if(def[key]!=null)def[key]=1+(def[key]-1)/2;
    if(def.add!=null) {
      def.add/=2;def.icon=`−$${Math.abs(def.add)}`;def.reward=`Каждая выплата зрителя ${def.icon}`;
    } else {
      const n=Math.round((1-(def.money??def.distance))*1000)/10;def.icon=`−${n}%`;
      def.reward=def.money!=null?`Доход всех зрителей −${n}%`:`Шар проходит на ${n}% меньше`;
    }
    return def;
  }
  bonusStatus(cell) {return pokerBonusStatus(this,cell);}
  fieldBonusText(cell) {return pokerBonusText(this,cell);}
  activeFieldBonuses() {return (this.bonusCellList||[]).map(c=>this.bonusStatus(c)).filter(s=>s?.active);}
  pokerWitnessBonus() {
    if(!this.pokerAuras().has('witness'))return 0;
    const r=this.roulette,penalties=(this.bonusCellList||[]).filter(c=>{const s=this.bonusStatus(c);return s?.active&&!s.def.pos;});
    if(!penalties.length)return 0;
    return r.field.road.reduce((sum,at)=>{
      const c=r.cells.get(at);if(c.mainItem?.settings.pokerAura!=='witness')return sum;
      const sides=r.field.sides(at);
      return sum+penalties.filter(b=>r.field.sides(b.bonusAnchor).some(side=>sides.includes(side))).length;
    },0);
  }
  bonusZonesOf(cell) {
    return cell.onRoad?(this.bonusCellList||[]).filter(b=>{const s=this.bonusStatus(b);return s?.active&&(s.def.money!=null||s.def.add!=null);}):[];
  }
  bonusMoneyFactor(cell) {
    if(!cell.onRoad)return 1;
    return pokerBonusFactor(this.activeFieldBonuses(),'money');
  }
  pokerCardPayout(cell,spot=1,context=null) {
    const raw=Math.trunc(cell.mainValue)+Math.trunc(cell.mainItem?.moneyValue||0)*spot;
    if(!cell.onRoad||!cell.mainItem||this.isSilhouette(cell.mainItem.id))return raw;
    const active=this.activeFieldBonuses();
    const factor=pokerBonusFactor(active,'money');
    let scaled=Math.trunc(raw*factor);
    if(raw>0&&factor>1&&scaled===raw)scaled++;
    let value=scaled+active.reduce((v,s)=>v+(s.def.add||0),0)+this.pokerWitnessBonus();
    let extra=0;
    const r=this.roulette,near=r.field.relative(cell.coord,'Near').map(at=>r.cells.get(at)).filter(c=>c?.onRoad&&c.mainItem&&!this.isSilhouette(c.mainItem.id));
    if(this.hasPokerRelic('pin')&&near.length>=2)extra+=.25;
    if(this.hasPokerRelic('mirror')&&r.field.road.some(at=>at!==cell.coord&&this.upgradeRoot(r.cells.get(at).mainItem?.id||'')===this.upgradeRoot(cell.mainItem.id)))extra+=.25;
    if(this.hasPokerRelic('horseshoe')&&r.field.sides(cell.coord).length===2)extra+=.3;
    if(this.hasPokerRelic('metronome')&&context?.fromItem)extra+=.25;
    value=Math.trunc(value*(1+extra));
    return raw>=0?Math.max(0,value):value;
  }
  bonusRunFactor() {return pokerBonusFactor(this.activeFieldBonuses(),'distance');}
  // Goals are live auras. Passing their anchor never farms tickets or cash.
  bonusTrigger() {}
  allowPokerMechanic(item,m,event=null) {
    if(item.settings.pokerRelic==='knife'&&(this.poker.phase!==P.Hit||!this.pendingShot?.victim||event?.item!==this.pendingShot.victim||this.isSilhouette(this.pendingShot.victim.id)))return false;
    if(m.target_type==='RunRemained'&&!this.roulette.runners.some(r=>r.isRunning()))return false;
    if(!m.pokerLimitPerSpin)return true;
    if(['PokerRewind'].includes(m.kind)||['RunRemained','RunDirection'].includes(m.target_type)) {
      if(!this.roulette.runners.some(r=>r.isRunning()))return false;
    }
    const key=`${this.roundNumber}:${this.poker.stage}:${item.uid}:${item.settings.mechanics.indexOf(m)}`;
    this.pokerPowerUses ||= new Map();
    const n=this.pokerPowerUses.get(key)||0;
    if(n>=m.pokerLimitPerSpin)return false;
    this.pokerPowerUses.set(key,n+1);return true;
  }
  distinctPokerProfessions(coords) {
    const seen=new Set();
    return coords.filter(at=>{
      const it=this.roulette.cells.get(at).mainItem;
      if(it?.type!=='Card'||this.isSilhouette(it.id))return false;
      const root=this.upgradeRoot(it.id);if(seen.has(root))return false;
      seen.add(root);return true;
    });
  }
  runPokerPower(item,m,event) {
    const r=this.roulette;
    if(m.kind==='PokerDeathPayout') {
      const dead=event?.pokerRemoved;
      if(!dead?.isValid()||dead.id===item.id&&event.item===item)return;
      const value=Math.max(0,dead.income)*(m.pokerFixedValue||1);
      r.addScore(value);item.successAdd+=value;
      r.fx({t:'score',item,coord:dead.coord,value});this.onMechStat?.(item,'score',value,m);
    } else if(m.kind==='PokerRewind') {
      for(const run of r.runners.filter(run=>run.isRunning())) {
        const n=m.pokerFixedValue,N=r.field.road.length;
        run.placeAt((run.seg-n*run.runDirection+N*2)%N,run.frac);
        r.fx({t:'bonus',coord:item.parent.coord,kind:'cheer',text:`↶ ${n} кл.`});
      }
    } else if(m.kind==='PokerEncore') {
      const best=r.field.road.map(at=>r.cells.get(at)).filter(c=>c.mainItem&&!this.isSilhouette(c.mainItem.id)).sort((a,b)=>this.pokerCardPayout(b)-this.pokerCardPayout(a))[0];
      if(best)this.pulsePokerTarget(item,m,best,1);
    }
  }
  moveItemToCellPure(item,cell) {
    if(!cell.onRoad||item.type!=='Card')return super.moveItemToCellPure(item,cell);
    // Native spawning calls removeItem(), which refills the old v18 board.
    // A Poker spawn changes one seat and must leave the current turn intact.
    const placed=item.duplicate();placed.initializeMainValue(this.rng);
    if(cell.mainItem&&!this.isSilhouette(cell.mainItem.id)) {
      this.noteKill(cell.mainItem);this.roulette.pushEvent({type:'ItemRemoved',item:cell.mainItem});
    }
    cell.durations=cell.durations.filter(d=>!d.mainItem);cell.setMainItem(placed);
    this.roulette.pushEvent({type:'ItemPlaced',item:placed});
    if(this.state===STATE.Running)this.resolvePokerSpawnMerges(new Set());
    return true;
  }
  resolvePokerSpawnMerges(seen) {
    this.defer(()=>{
      const next=this.mergeCandidate();if(!next)return;
      const signature=[...this.roulette.cells.values()].map(c=>c.mainItem?.id||'').join('|');
      if(seen.has(signature)||seen.size>=512)throw new Error('Цикл комбинаций после появления зрителя');
      seen.add(signature);this.poker.merges++;
      this.roulette.replaceCellItem(next.cell,next.rule.replacementItem,false);
      this.resolvePokerSpawnMerges(seen);
    });
  }
  prepareShotQueue() {
    this.bullets=3+Number(this.pokerAuras().has('shot'))+Number(this.hasPokerRelic('clip'));this.maxBullets=this.bullets;
    const deck=this.tempDeckPacks?.total()?this.tempDeckPacks:this.deckPacks;
    this.nextItems=Array.from({length:this.bullets},()=>this.samplePokerDeck(deck)).reverse();
    this.nextItem=this.nextItems.pop()||null;this.nextItemsUpdated=true;
  }
  applyProfessionHouseEffect(house,m,effect) {
    const key=`${this.roundNumber}:${this.poker?.stage}:${house.uid}`;
    if(m.pokerOncePerSpin) {
      this.pokerGrowthUsed ||= new Set();
      if(this.pokerGrowthUsed.has(key))return true;
      this.pokerGrowthUsed.add(key);
    }
    return super.applyProfessionHouseEffect(house,m,effect);
  }
  activatePokerTargets(item,m) {
    const r=this.roulette;
    if(this.rng.next()>(m.chance??1)||!item.parent&&item.type!=='Artefatct')return;
    if(m.my_position_req&&!r.field.coordTags(item.parent?.coord).includes(m.my_position_req))return;
    const links=mechLinks(this,[m],item.parent?.coord??-1,item);
    const available=links.targets.map(at=>r.cells.get(at)).filter(c=>c.mainItem?.canActivate());
    const selected=[];
    for(let k=0;k<(m.target_count||1)&&available.length;k++) {const c=this.rng.pick(available);selected.push(c);available.splice(available.indexOf(c),1);}
    for(const cell of selected)this.pulsePokerTarget(item,m,cell,m.activation_count||1);
  }
  pulsePokerTarget(item,m,cell,times=1) {
    const r=this.roulette;
      const target=cell.mainItem;
      const pulse=left=>this.defer(()=>{
        if(!left||cell.mainItem!==target||!target.canActivate()||target.activateCount>=ACTIVATION_LIMIT)return;
        item.successActivations++;this.onMechStat?.(item,'act',1,m);
        // Full payout + the target's own pass ability. Global start/stop/loop
        // abilities do not recursively re-fire from an ordinary activation.
        if(target.type==='House') target.queueActivate(item,m);
        else {cell.activate(item);if(!target.input({type:'BallPass',cell}))target.activateCount++;}
        r.fx({t:'activate',item:target,from:item});
        if(left>1)pulse(left-1);
      });
      pulse(times);
  }
  canAutoPlaceHouses() {return this.state===STATE.Building && [P.Ready,P.Shoot,P.Launch].includes(this.poker.phase);}
  autoPlaceHouses(options={}) {
    if(!this.canAutoPlaceHouses())return false;
    const plan=planHouseLayout(this,options),moves=plan.filter(x=>x.from!==x.to);
    if(!moves.length)return false;
    // Reposition existing objects atomically. Moving cannot farm ItemPlaced,
    // ItemRemoved or reset a house's heat/activation budget.
    const durations=new Map();
    const slotValues=new Map([...this.roulette.cells.values()].filter(c=>!c.onRoad).map(c=>[c,c.mainValue-(c.pokerHouseBaseValue??(c.mainItem?.mainValueEnabled?Math.trunc(c.mainItem.mainValue):0))]));
    for(const {item,from} of moves) if(from) {
      durations.set(item,from.durations.filter(d=>d.mainItem&&d.item===item));
      from.durations=from.durations.filter(d=>!d.mainItem||d.item!==item);from.setMainItem(null);
      from.mainValue=slotValues.get(from)||0;from.mainValueEnabled=!!from.mainValue;
    }
    for(const {item,from,to} of moves) {
      if(!to) {this.handDeck.append(item,1,false);continue;}
      let placed=item;
      if(!from) {placed=item.duplicate();this.handDeck.erase(item,1);}
      to.setMainItem(placed);to.durations.push(...(durations.get(item)||[]));
      to.mainValue+=slotValues.get(to)||0;to.mainValueEnabled ||= !!to.mainValue;
      if(!from)this.roulette.pushEvent({type:'ItemPlaced',item:placed});
      this.roulette.fx({t:'pokerHouseMove',key:placed.settings.key||placed.id,coord:to.coord,fromCoord:from?.coord,house:true});
      this.roulette.fx({t:'place',coord:to.coord});
    }
    this.flush();
    this.poker.merges=0;this.mergeAfter=this.poker.phase;this.mergeSeen=new Set();this.phase(P.Merge,.25);
    this.roulette.log(`Авторасстановка: перемещено домиков ${moves.length}`,'place');
    return true;
  }
  beginDeal() {
    super.beginDeal();
    if(this.roundRules().includes('Marathon')) {
      this.poker.total=Math.min(18,this.dealOrder.length);
      while(this.dealCards.length<this.poker.total)this.dealCards.push(this.samplePool());
    }
  }
  deckPick(src,count,weights,duplicates) {
    if((this.state===STATE.Shopping||this.pokerShopSelection)&&src.id.startsWith('shop_deck_card')) {
      const kept=src.settings.filter(key=>{const s=this.data.items[key];return s?.type!=='Card'||s.pokerTier<=3;});
      if(kept.length!==src.settings.length)src={...src,settings:kept};
    }
    return super.deckPick(src,count,weights,duplicates);
  }
  tierPickPack(packs,cfg) {
    const distinct=packs.filter(p=>!this.shopPacks.some(shown=>shown.id===p.id));
    const available=distinct.length?distinct:packs,rolled=super.tierPickPack(available,cfg);
    if(!this.pokerShopSelection||this.shopPacks.length!==this.pokerGuaranteedPackSlot)return rolled;
    const connects=p=>p.fillSources.some(key=>this.data.decks[key]?.settings.some(id=>this.buildConnections(this.data.items[id]).length));
    if(connects(rolled))return rolled;
    const tier=this.packTier(rolled),weights=cfg.weights[Math.min(cfg.weights.length-1,this.roundNumber)];
    return this.rng.pick(available.filter(p=>this.packTier(p)<=tier&&weights[this.packTier(p)]>0&&connects(p)))||rolled;
  }
  takeFromPack(item) {if(item.settings.pokerTier>3||item.settings.pokerGuest)return false;return super.takeFromPack(item);}
  // The reserved offer favours a real recipe, then an explicitly shown bridge.
  buildConnections(settings) {return pokerSynergies(this,settings);}
}
