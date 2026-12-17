// Poker v2 only. The neighbour opposite the exterior slot is the first cell
// in a goal's window. Rewards affect the whole road, not just that window.
import { pokerSpecialDefinition, pokerSpecialPair } from './poker-special-bonuses.js?v=a506759acf';

export const POKER_BONUSES = Object.freeze({
  stage: { pos:true, range:3, name:'Аншлаг', test:'income' },
  cash: { pos:true, range:3, name:'Премия', goal:'3 разные профессии', test:'different', need:3 },
  tickets: { pos:true, range:3, name:'Дуэт', goal:'2 зрителя одной профессии', test:'copies', need:2 },
  cheer: { pos:true, range:3, name:'Разгон', goal:'2 зрителя на клетках одного цвета', test:'color', need:2 },
  tax: { pos:false, range:3, name:'Штраф', goal:'Заполните 3 места зрителями', test:'filled', need:3 },
  pickpocket: { pos:false, range:3, name:'Затор', test:'tier', need:1 },
  jinx: { pos:false, range:3, name:'Спад', test:'tier', need:2 },
});

// One entry per three rounds; no repeat of a kind on one board. Weak flat
// rewards/penalties leave the pool rather than diluting the late-game choices.
export const POKER_BONUS_POOLS = Object.freeze([
  {from:1,to:3,positive:2,negative:0,good:{cash:2,stage:1},bad:{}},
  {from:4,to:6,positive:1,negative:1,good:{cash:1,stage:1,tickets:1},bad:{tax:1}},
  {from:7,to:9,positive:1,negative:1,good:{stage:1,tickets:1,cheer:1},bad:{tax:1,jinx:1}},
  {from:10,to:12,positive:1,negative:1,good:{stage:1,tickets:1,cheer:1},bad:{jinx:1,pickpocket:1}},
  {from:13,to:15,positive:2,negative:1,good:{stage:1,tickets:1,cheer:1},bad:{jinx:1,pickpocket:1}},
  {from:16,to:18,positive:1,negative:2,good:{stage:1,tickets:1,cheer:1},bad:{jinx:1,pickpocket:1}},
]);
export const POKER_BONUS_LIMITS = Object.freeze({moneyMin:.65,moneyMax:1.5,distanceMin:.75,distanceMax:1.2});
const stageRate=[10,12,15,18,20,25],duetRate=[10,15,18,20,22,25];
const cashValue=[1,2,4,8,16,25],incomeGoal=[30,60,120,240,500,900];
const runRate=[5,8,10,12,15,20],slowRate=[5,6,8,10,12,15],lossRate=[5,6,8,12,15,20];
export const pokerBonusPoolIndex=round=>Math.min(5,Math.max(0,Math.floor(round/3)));
export function pokerBonusDefinition(game,slot) {
  const i=slot?.bonusPool??pokerBonusPoolIndex(game.roundNumber),kind=slot?.bonus;
  const special=pokerSpecialDefinition(kind,i);if(special)return special;
  const base=POKER_BONUSES[kind];if(!base)return null;
  const b={...base,pool:i};
  if(kind==='stage'||kind==='tickets') {
    const rate=(kind==='stage'?stageRate:duetRate)[i];
    Object.assign(b,{money:1+rate/100,icon:`+${rate}%`,reward:`Доход всех зрителей +${rate}%`});
    if(kind==='stage'){b.need=incomeGoal[i];b.goal=`Сумма доходов не меньше $${b.need}`;}
  } else if(kind==='cash'||kind==='tax') {
    const n=kind==='cash'?cashValue[i]:i+1;b.add=kind==='cash'?n:-n;
    b.icon=`${b.pos?'+':'−'}$${n}`;b.reward=`Каждая выплата зрителя ${b.icon}`;
  } else if(kind==='cheer'||kind==='pickpocket') {
    const rate=kind==='cheer'?runRate[i]:slowRate[i];
    b.distance=1+(b.pos?rate:-rate)/100;b.icon=`${b.pos?'+':'−'}${rate}%`;
    b.reward=`Шар проходит на ${rate}% ${b.pos?'дальше':'меньше'}`;
    if(!b.pos){b.tier=i>=5?4:3;b.goal=`Поставьте зрителя T${b.tier} или выше`;}
  } else {
    const rate=lossRate[i];b.money=1-rate/100;b.icon=`−${rate}%`;
    b.reward=`Доход всех зрителей −${rate}%`;b.tier=i>=4?3:2;
    b.goal=`Поставьте 2 зрителей T${b.tier} или выше`;
  }
  return b;
}
export function pokerBonusFactor(active,key) {
  const value=1+active.reduce((n,s)=>n+((s.def[key]??1)-1),0);
  const [min,max]=key==='money'?[POKER_BONUS_LIMITS.moneyMin,POKER_BONUS_LIMITS.moneyMax]:[POKER_BONUS_LIMITS.distanceMin,POKER_BONUS_LIMITS.distanceMax];
  return Math.max(min,Math.min(max,Math.round(value*1e10)/1e10));
}
const shuffle=(values,rng)=>{
  const out=[...values];for(let i=out.length-1;i>0;i--){const j=rng.int(0,i);[out[i],out[j]]=[out[j],out[i]];}return out;
};
export function rollPokerBonusKinds(game) {
  const pool=pokerBonusPoolIndex(game.roundNumber),cfg=(game.data.meta.engine.bonusCells.pools||POKER_BONUS_POOLS)[pool];
  const special=pokerSpecialPair(game);
  if(special)return shuffle(special.map(b=>({kind:`event_${b.id}`,pool})),game.rng);
  const take=(weights,count)=>{
    const available=Object.entries(weights),out=[];
    for(let k=0;k<count&&available.length;k++) {
      let x=game.rng.next()*available.reduce((n,[,w])=>n+w,0),at=available.length-1;
      for(let j=0;j<available.length;j++){x-=available[j][1];if(x<0){at=j;break;}}
      out.push(available.splice(at,1)[0][0]);
    }return out;
  };
  return shuffle([...take(cfg.good,cfg.positive),...take(cfg.bad,cfg.negative)],game.rng).map(kind=>({kind,pool}));
}
export const shufflePokerBonusSlots=shuffle;

const family = id => id.replace(/_[123]$/, '_1');
const largest = values => {
  const count=new Map();
  for(const v of values)if(v!=null)count.set(v,(count.get(v)||0)+1);
  return Math.max(0,...count.values());
};

export function pokerBonusStatus(game, slot) {
  const def=game.bonusDefinition(slot);
  if(!def)return null;
  const cells=game.bonusRange(slot);
  const people=cells.filter(c=>c.mainItem?.type==='Card'&&!game.isSilhouette(c.mainItem.id));
  // Use underlying income. A bonus cannot satisfy itself, nor can a penalty
  // prevent its own removal by reducing the number used by the goal.
  const value=def.test==='income'?people.reduce((n,c)=>n+Math.max(0,Math.trunc(c.mainItem.moneyValue)+Math.trunc(c.mainValue)),0)
    :def.test==='different'?new Set(people.map(c=>family(c.mainItem.id))).size
    :def.test==='copies'?largest(people.map(c=>family(c.mainItem.id)))
    :def.test==='color'?largest(people.map(c=>c.tagColored?.id))
    :def.test==='filled'?people.length
    :def.test==='tags'?people.filter(c=>def.tags.some(tag=>c.mainItem.hasTag(tag))).length
    :people.filter(c=>(c.mainItem.settings.pokerTier||0)>=def.tier).length;
  const met=value>=def.need, blocked=!def.pos&&game.pokerAuras().has('shield');
  const active=def.pos?met:!met&&!blocked;
  return {def,cells,value,need:def.need,met,blocked,active,
    progress:`${def.test==='income'?'$':''}${Math.min(value,def.need)}/${def.need}`,
    label:blocked?'Заблокирован':def.pos?(met?'Работает':'Не выполнено'):(met?'Снят':'Действует'),
  };
}

export function pokerBonusText(game,slot) {
  const s=pokerBonusStatus(game,slot);if(!s)return '';
  const local=`Зона: ${s.cells.length} ${s.cells.length===3?'клетки':'клеток'}.`;
  const goal=s.def.pos?'Условие':'Как снять';
  return `${s.def.reward}${s.def.distance?' — на запуске шара':''}. Всё поле. ${goal}: ${s.def.goal}. ${local} ${s.label}: ${s.progress}${s.blocked?' — защита зрителя':''}.`;
}
