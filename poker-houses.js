import { mechLinks } from './engine.js?v=c179e3235c';

// Maximum-weight rectangular assignment (Hungarian algorithm). Dummy columns
// let excess or harmful houses stay in hand. This does not consume game RNG.
export function bestAssignment(weights) {
  const n=weights.length; if(!n)return [];
  const real=weights[0].length,m=n+real;
  const u=Array(n+1).fill(0),v=Array(m+1).fill(0),p=Array(m+1).fill(0),way=Array(m+1).fill(0);
  for(let i=1;i<=n;i++) {
    p[0]=i;let j0=0;const min=Array(m+1).fill(Infinity),used=Array(m+1).fill(false);
    do {
      used[j0]=true;const i0=p[j0];let delta=Infinity,j1=0;
      for(let j=1;j<=m;j++) if(!used[j]) {
        const cur=-(weights[i0-1][j-1]||0)-u[i0]-v[j];
        if(cur<min[j]) {min[j]=cur;way[j]=j0;}
        if(min[j]<delta) {delta=min[j];j1=j;}
      }
      for(let j=0;j<=m;j++) if(used[j]) {u[p[j]]+=delta;v[j]-=delta;} else min[j]-=delta;
      j0=j1;
    } while(p[j0]);
    do {const j1=way[j0];p[j0]=p[j1];j0=j1;} while(j0);
  }
  const out=Array(n).fill(-1);for(let j=1;j<=m;j++)if(p[j]&&j<=real)out[p[j]-1]=j-1;
  return out;
}

export function houseSlotValue(game,house,cell) {
  const r=game.roulette,f=r.field;
  const alive=at=>{const c=r.cells.get(at);return c?.onRoad && c.mainItem && !game.isSilhouette(c.mainItem.id);};
  const value=at=>Math.max(1,r.cells.get(at)?.mainItem?.moneyValue||0);
  let score=0;
  for(const m of house.settings.mechanics) {
    const probe={roulette:r,game,tagColored:house.tagColored,parent:cell,hasCoord:()=>true,getCoord:()=>cell.coord};
    const links=mechLinks(game,[m],cell.coord,probe);
    const targets=links.targets.filter(alive);
    const requiresSource=['BallPass','ItemActivated','ItemRemoved','ItemPlaced'].includes(m.activator_type) && m.activator_place!=='MyPosition' && (m.activator_tag||m.activator_item_id||m.activator_place&&m.activator_place!=='All');
    // mechLinks hides sources that also appear in targets. Placement must count
    // these triggers too (e.g. a nearby driver activates a buff to all drivers).
    const sources=f.relative(cell.coord,m.activator_place||'All').filter(at=>{
      const c=r.cells.get(at),it=c?.mainItem;if(!it)return false;
      const type=m.activator_target_type;
      if(['Card','Road'].includes(type)&&!c.onRoad||['House','NotRoad'].includes(type)&&c.onRoad)return false;
      if(m.activator_tag&&!c.hasTag(m.activator_tag))return false;
      if(m.activator_item_id&&game.upgradeRoot(it.id)!==game.upgradeRoot(m.activator_item_id))return false;
      if(m.activator_value_usage_type&&it.settings.usage!==m.activator_value_usage_type)return false;
      const color=m.activator_color,own=house.tagColored?.id,target=it.tagColored?.id;
      if(color==='Same'&&own!==target||color==='NotSame'&&own===target)return false;
      if(color&&!['Any','Same','NotSame','Random'].includes(color)&&color!==target)return false;
      return true;
    });
    const frequency=requiresSource?sources.length:m.activator_type==='BallStart'?1:1.5;
    if(!frequency)continue;
    const chance=m.chance??1;
    let utility=1;
    if(m.kind==='Activate') utility=targets.reduce((sum,at)=>sum+value(at),0)*(m.activation_count||1);
    else if(m.kind==='AddTag') {
      const skills=(m.new_tags||[]).filter(t=>t.startsWith('Skill'));
      utility=targets.reduce((sum,at)=>sum+(skills.length&&!r.cells.get(at).mainItem.settings.mechanics.some(x=>skills.includes(x.activator_tag))?0:value(at)*.8+12),0);
    } else if(m.kind==='AddValue') {
      const amount=m.pokerFixedValue??house.mainValue??house.settings.valueMin??1;
      const usage=m.value_usage||house.settings.usage;
      if(m.target_type==='PlayerScore') utility=Math.abs(amount);
      else if(m.target_type==='Ticket') utility=Math.abs(amount)*70;
      else if(m.target_type==='RunRemained') utility=Math.abs(amount)*8;
      else utility=targets.reduce((sum,at)=>sum+(usage==='multiplication'?Math.abs(amount-1)*value(at):Math.abs(amount))*(m.duration_type?1:3),0);
      if(usage==='subtraction'||usage==='division')utility=-utility;
      utility*=m.pokerPower||1;
    } else if(m.kind==='AddItem') {
      utility=targets.reduce((sum,at)=>sum+(m.item_mech==='убрать'?-value(at):20),0);
    } else utility=targets.length*10;
    score+=frequency*chance*utility;
  }
  // An immediate recipe is more valuable than a generic neighbouring payout.
  for(const rule of game.data.replaceItems) if(rule.conditionItems.includes(house.id)) {
    for(const at of f.relative(cell.coord,rule.conditionTerm)) {
      const it=r.cells.get(at)?.mainItem;
      if(it?.id===rule.itemToReplace) score+=Math.max(10,(game.data.items[rule.replacementItem]?.moneyValue||0)-it.moneyValue)*3;
    }
  }
  return score;
}

export function planHouseLayout(game,{worst=false}={}) {
  const cells=[...game.roulette.cells.values()];
  const slots=cells.filter(c=>!c.onRoad&&!c.bonus&&(!c.mainItem||c.mainItem.type==='House'));
  const houses=cells.filter(c=>!c.onRoad&&c.mainItem?.type==='House').map(c=>({item:c.mainItem,from:c}));
  for(const it of game.handDeck.items) if(it.type==='House') for(let k=0;k<game.handDeck.itemCount(it);k++)houses.push({item:it,from:null});
  const weights=houses.map(({item})=>slots.map(c=>(worst?-1:1)*houseSlotValue(game,item,c)));
  // Prefer a house's existing seat when equally useful, avoiding repeated swaps.
  for(let i=0;i<houses.length;i++)for(let j=0;j<slots.length;j++)if(houses[i].from===slots[j])weights[i][j]+=.001;
  const assigned=bestAssignment(weights);
  return houses.map((h,i)=>({...h,to:assigned[i]>=0?slots[assigned[i]]:null,value:assigned[i]>=0?weights[i][assigned[i]]:0}));
}
