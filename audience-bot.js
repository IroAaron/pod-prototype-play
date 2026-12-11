// All three policies use the same legal actions and the same game rules.
// Planning uses a separate RNG and only simulates the currently visible launch.
export const AUTO_MODES = { effective: 'Эффективная', malicious: 'Вредоносная', random: 'Случайная' };
const mod = n => (n + 2800) % 28;
const hash = text => { let n=2166136261; for(const c of String(text))n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0; };
class PolicyRng {
  constructor(seed){this.state=seed||1;}
  next(){let t=this.state+=0x6d2b79f5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;}
  pick(list){return list[Math.floor(this.next()*list.length)];}
}
export function copyForLaunch(g) {
  const s=Object.assign(Object.create(Object.getPrototypeOf(g)),g);
  for(const key of ['field','people','houses','charges','roundFlags','launchFlags','ball','launchPlan','sourceTotals','queue','ammo','modifiers'])s[key]=structuredClone(g[key]);
  s.rng=Object.assign(Object.create(Object.getPrototypeOf(g.rng)),g.rng);
  // Do not expose future game randomness to the planner (e.g. Photo targets).
  s.rng.s=hash(`${g.seed}:${g.round}:${g.launch}:${g.shotsUsed}:forecast`);
  s.events=[];s.log=[];s.activationChain=null;s.emit=()=>{};s.note=()=>{};
  return s;
}
export function launchValue(g,action=null) {
  const s=copyForLaunch(g),before=s.balance,growth=s.people.map(p=>p?.permanent||0);
  if(action&&!applyAutoAction(s,action))return -Infinity;
  if(!s.startLaunch())return -Infinity;
  while(s.phase==='running')s.advanceCell();
  const permanent=s.people.reduce((n,p,i)=>n+(p?p.permanent-growth[i]:0),0);
  return s.balance-before+permanent*Math.min(5,28-g.round);
}
export function applyAutoAction(g,a) {
  if(!a)return false;
  switch(a.type){
    case 'place':return g.place(a.seat,a.at);
    case 'house':return g.placeHouse(a.uid,a.at);
    case 'bindHouse':return g.bindHouse(a.uid,a.profession);
    case 'returnHouse':return g.returnHouse(a.uid);
    case 'launch':return g.startLaunch();
    case 'buyHouse':return !!g.buyHouse(a.index);
    case 'ammo':return g.buyAmmo(a.key);
    case 'refresh':return g.refreshShop();
    case 'reroll':return g.refreshOffer(a.index);
    case 'shoot':return g.shootAudience(a.seat,a.bullet);
    case 'character':return g.chooseCharacter(a.key);
    case 'artifact':return g.chooseArtifact(a.key);
    case 'next':return g.nextPreparationStep();
    case 'begin':return g.beginRound();
    case 'reward':return g.continueReward();
    case 'settle':return g.settleRound();
    case 'continue':return g.continueRound();
    default:return false;
  }
}

export class AudienceBot {
  constructor({seed=1,mode='effective',road,build,coord,candidates=8}={}){
    this.mode=AUTO_MODES[mode]?mode:'effective';this.rng=new PolicyRng(hash(`${seed}:policy`));
    this.road=road;this.build=build;this.coord=coord;this.candidates=candidates;this.homesDone=new Set();this.shopActions=0;this.stamp='';
    this.decisions=0;this.forecasts=0;this.bindingsDone=new Set();this.bindingChoices=0;
  }
  setMode(mode){if(AUTO_MODES[mode]){this.mode=mode;this.homesDone.clear();this.bindingsDone.clear();}}
  active(g){return g.people.filter(p=>p&&p.seat<g.activeSeats);}
  counts(g){const n={};for(const p of this.active(g))n[p.key]=(n[p.key]||0)+1;return n;}
  cardValue(g,key,{replacement=false,removing=null}={}){
    const n=this.counts(g),c=g.cards[key],v=[
      {citizen:0,teacher:10,student:7,trucker:5,gambler:5,farmer:6,pilot:8,runner:8,accountant:6,fitness:24,magician:20,billionaire:14},
      {citizen:0,teacher:14,student:8,trucker:4,gambler:5,farmer:8,pilot:10,runner:10,accountant:7,fitness:23,magician:22,billionaire:15,editor:28,dispatcher:42,director:30},
      {citizen:0,teacher:20,student:8,trucker:4,gambler:5,farmer:12,pilot:12,runner:12,accountant:7,fitness:28,magician:28,billionaire:18,editor:30,dispatcher:52,director:40,soundman:64,conductor:70,producer:76},
    ][g.act-1];
    let value=v[key]||c.income;
    const s=g.rosterStats(),copies=n[key]||0;
    const effects={citizen_count:Math.floor(s.citizens/3)*c.value*2,citizen_buff:s.citizens>=6?14:3,copies_income:copies*c.value*3,
      small_income:Math.min(36,s.removed*c.value)*2,small_buff:Math.min(12,s.removed*c.value)*4,comeback_income:c.value*.6,
      citizen_aura:Math.floor(s.citizens/3)*c.value*4,copies_aura:Math.max(0,...Object.entries(n).filter(([k])=>k!=='citizen').map(([,v])=>v-1))*c.value*8,
      rewind:18,comeback_buff:c.value*2,neighbor_growth:20,small_aura:Math.min(32,s.removed*c.value)*5,
      citizen_factor:s.citizens>=6?36:0,copies_echo:Object.entries(n).some(([k,v])=>k!=='citizen'&&v>1)?35:12,
      small_factor:Math.min(100,s.removed*c.value),stop_echo:35,comeback_factor:c.value*.5,first_echo:65};
    if(['citizen_aura','citizen_factor'].includes(c.effect)){
      // Value the contribution to the whole cast after removing the proposed
      // replacement. Otherwise four additive supports wrongly replace the
      // multiplier that made those supports valuable in the first place.
      const roster={...n};if(removing)roster[removing.key]--;
      const citizens=roster.citizen||0,groups=Math.floor(citizens/3);
      const pros=Object.entries(roster).reduce((sum,[k,n])=>sum+(k==='citizen'?0:n),0)+(removing||g.phase==='cardChoice'?1:0);
      const fieldCitizens=Math.max(1,9-pros)*.7;
      const support=Object.entries(roster).reduce((sum,[k,n])=>sum+(g.cards[k].effect==='citizen_aura'?n*g.cards[k].value:0),0);
      const multiplier=1+Object.entries(roster).reduce((sum,[k,n])=>sum+(g.cards[k].effect==='citizen_factor'?n*g.cards[k].value:0),0)/100;
      const income=1+groups*support+g.buildRelic('citizen_income')+groups*g.buildRelic('citizen_count');
      effects.citizen_aura=groups*c.value*fieldCitizens*multiplier;
      effects.citizen_factor=citizens>=6?income*c.value/100*fieldCitizens:0;
    }
    if(c.effect)value=c.income+(effects[c.effect]||0)+(g.act-1)*5;
    const citizenSupport=Object.keys(n).some(k=>['citizen_aura','citizen_factor'].includes(g.cards[k].effect)||['citizen_buff','citizen_count'].includes(g.cards[k].effect)&&g.available('characters',g.cards.unionist))||g.buildRelic('citizen_factor')||g.buildRelic('citizen_income');
    if(key==='citizen'&&citizenSupport)value=14+g.buildRelic('citizen_income')*3;
    const copySupport=Object.keys(n).some(k=>['copies_aura','copies_echo'].includes(g.cards[k].effect))||g.buildRelic('copies_factor')||g.buildRelic('field_copies_factor');
    if(copySupport&&key!=='citizen'&&copies)value+=Math.min(12,copies*3);
    if(key==='student'&&!n.teacher)value-=4;
    if(key==='teacher'&&n.student)value+=4;
    if(key==='director'&&!n.editor)value-=13;
    if(key==='conductor'&&!n.dispatcher)value-=15;
    if(key==='magician'&&g.houses.some(h=>h.key==='dub_studio'))value+=5;
    if(['gambler','accountant'].includes(key)&&g.houses.some(h=>h.key==='bookmaker'))value+=g.act===3?40:28;
    const limit=copySupport||c.effect==='copies_income'?4:['teacher','dispatcher','soundman'].includes(key)?2:1;
    if(replacement)value-=Math.max(0,copies-limit+1)*(key==='producer'?45:12);
    return value;
  }
  personValue(g,p){return p?this.cardValue(g,p.key)+Math.max(0,p.permanent-g.cards[p.key].income)*.35:0;}
  replacement(g,worst=false){
    const active=this.active(g),pros=active.filter(p=>p.key!=='citizen');
    if(!worst&&this.cardValue(g,'citizen')>10&&pros.length>=4)return [...pros].sort((a,b)=>this.personValue(g,a)-this.personValue(g,b))[0];
    if(!worst&&pros.length<6)return active.find(p=>p.key==='citizen')||pros[0];
    return [...(!worst&&pros.length>=6?pros:active)].sort((a,b)=>(this.personValue(g,a)-this.personValue(g,b))*(worst?-1:1))[0];
  }
  houseValue(g,key){
    const n=this.counts(g),p=this.active(g).filter(p=>p.key!=='citizen'),best=Math.max(1,...p.map(p=>p.permanent));
    const values={diner:8,school:(n.teacher||n.student)?28:0,gym:Math.min(35,p.length*6),radio:18+(n.soundman?35:0),stadium:best*5,autoservice:(n.trucker||n.pilot)?14:0,fuel:(n.trucker||n.pilot)?30:0,farm:n.farmer?best*3:0,warehouse:p.length<6?12:1,casino:best*4,circus:best*3,bank:p.length?24:0,relay:(n.dispatcher||n.conductor)?75:n.teacher?26:0,dub_studio:(n.dispatcher||n.magician||n.conductor)?best*4:0,players_club:(n.gambler||n.accountant)?40:0,bookmaker:(n.gambler||n.accountant)?p.reduce((sum,q)=>sum+q.permanent,0)*(g.homes.bookmaker?.value||0)/100*3*Math.min(2,(n.gambler||0)/3+(n.accountant||0)/2):0,workshop:(n.trucker||n.pilot||n.billionaire)?28:0};
    const copies=g.houses.filter(h=>h.key===key).length;
    if(key==='relay'&&p.some(p=>g.cards[p.key].effect==='neighbor_growth'))values.relay=Math.max(values.relay,40);
    const d=g.homes[key],s=g.rosterStats();
    const effects={citizen_income:s.citizens>=4?d.value*6:0,citizen_near:s.citizens>=4?16:0,copies_income:Math.max(0,...Object.entries(n).filter(([k])=>k!=='citizen').map(([,v])=>v-1))*12,
      small_income:Math.min(12,s.removed*d.value)*6,comeback_income:18,launch_buff:20,citizen_factor:s.citizens>=4?28:0,copies_factor:Object.entries(n).some(([k,v])=>k!=='citizen'&&v>1)?40:0,
      small_factor:Math.min(100,s.removed*d.value)*.6,comeback_factor:30,echo_factor:best*d.value/50,first_echo:best*3,comeback_echo:best*2,loop_citizens:s.citizens>=4?best*4:0,stop_copies:best*Math.max(0,...Object.entries(n).filter(([k])=>k!=='citizen').map(([,v])=>v-1))*2,stop_small:best*Math.min(2,s.removed*d.value/100)*3,loop_growth:32,growth_extra:38};
    return (d.effect?effects[d.effect]||0:values[key]||0)/(1+copies*.8);
  }
  relicValue(g,key){
    const n=this.counts(g),remaining=28-g.round,echo=(n.dispatcher||0)+(n.magician||0)+(n.conductor||0);
    const values={ticket:22,stash:20,coin:20,popcorn:18,pair_ticket:23,cheatsheet:n.teacher?25+Math.min(2,n.teacher)*2:0,pin:21,whistle:n.fitness?25:0,spring:20,road_charm:(n.pilot||n.trucker||n.billionaire)?25:4,notebook:23,compass:n.pilot?24:0,pouch:19,horseshoe:19,chip:n.gambler||n.accountant?20:0,finish_photo:Math.min(29,remaining*1.8),badge:24,lamp:22,foil:g.eligibleArtifact('foil')?24:8,amulet:g.eligibleArtifact('amulet')?25:8,clapper:echo?25:7,splice:n.editor?23:0,baton:n.runner?24:0,shell:25,button:23,coupon:Math.min(26,remaining*2),loupe:Math.min(22,remaining*2)};
    const d=g.relics[key],s=g.rosterStats();
    if(d.effect){const effects={citizen_income:s.citizens>=6?30:8,small_income:15+s.removed*5,copies_income:Object.entries(n).some(([k,v])=>k!=='citizen'&&v>1)?28:12,comeback_factor:22,buff_extra:n.teacher||n.fitness?32:12,stop_factor:24,citizen_factor:s.citizens>=6?35:7,small_threshold:15+s.removed*3,copies_factor:Object.entries(n).some(([k,v])=>k!=='citizen'&&v>1)?30:12,echo_factor:echo?36:12,growth_extra:30,citizen_count:s.citizens>=6?40:10,small_factor:20+s.removed*5,field_copies_factor:Object.entries(n).some(([k,v])=>k!=='citizen'&&v>1)?40:20,backward_factor:n.editor||n.watchmaker?40:5,stop_echo:40};return effects[d.effect]||20;}
    return values[key]??15;
  }
  placeCandidates(g){
    const all=[],end=g.launchPreview.end,team=g.onField().reduce((sum,p)=>sum+g.income(p),0),bookmakers=g.houses.filter(h=>h.key==='bookmaker').length;
    for(const seat of g.queue){const p=g.people[seat];for(let at=0;at<28;at++){
      if(g.field[at].sign)continue;const preview=g.previewPlacement(seat,at,{followHouses:false}),victim=g.personAt(at);
      let score=preview.ownIncome*2-(victim?g.fieldIncome(victim)*2+5:0)+preview.changes.filter(x=>x.seat!==seat).reduce((n,x)=>n+x.delta*2,0);
      const targets=preview.targets.map(t=>g.fieldTarget(t.at)).filter(Boolean),factor=g.fieldFactor(at);
      if(p.key==='teacher')score+=targets.filter(q=>!q.sign||q.sign.kind!=='multiply').length*8;
      if(p.key==='student'&&targets.some(q=>q.key==='teacher'))score+=8;
      if(p.key==='fitness')score+=targets.length*5;
      if(['dispatcher','conductor','magician'].includes(p.key))score+=targets.reduce((n,q)=>n+(q.sign?g.targetIncome(q):g.income(q)+5),0)*(p.key==='magician'?1:2);
      if(p.key==='gambler'&&at===end)score+=g.cards.gambler.value*factor*2;
      if(p.key==='accountant'&&g.sideCells(at).includes(end))score+=g.cards.accountant.value*factor;
      if(bookmakers&&(p.key==='gambler'&&at===end||p.key==='accountant'&&g.sideCells(at).includes(end)))score+=(team+g.income(p)-(victim?g.income(victim):0))*g.homes.bookmaker.value/100*bookmakers*factor*2;
      if(p.key==='billionaire'&&at===end)score+=g.income(p)*.5;
      if(p.key==='pilot'&&targets.length)score+=15;
      if(p.key==='editor')score+=15;
      if(p.key==='director'&&this.counts(g).editor)score+=12;
      if(p.key==='producer')score+=35;
      if(p.key==='soundman'){const next=g.fieldTarget(mod(at+g.fieldDirection));if(next)score+=g.targetIncome(next)*2;}
      const effect=g.cards[p.key].effect;
      if(['citizen_buff','small_buff','comeback_buff','neighbor_growth','copies_echo','stop_echo'].includes(effect))score+=targets.reduce((sum,q)=>sum+(q.sign?Math.max(0,g.targetIncome(q)):g.income(q)+6),0)*2;
      if(effect==='first_echo')score+=35;
      if(effect==='rewind')score+=15;
      all.push({type:'place',seat,at,score});
    }}
    return all;
  }
  building(g){
    for(const h of g.houses){
      const stamp=`${g.round}:${h.uid}:${this.mode}`;if(this.bindingsDone.has(stamp))continue;this.bindingsDone.add(stamp);
      if(this.mode==='malicious'){if(h.profession)return {type:'bindHouse',uid:h.uid,profession:null};continue;}
      const people=this.active(g).filter(p=>g.canBindHouse(h,p.key)),roles=[...new Set(people.map(p=>p.key))];
      const profession=this.mode==='random'?this.rng.pick([null,...roles]):[...people].sort((a,b)=>this.personValue(g,b)-this.personValue(g,a))[0]?.key;
      if(profession!=null&&(h.profession!==profession||h.manualRound===g.round))return {type:'bindHouse',uid:h.uid,profession};
      if(this.mode==='random'&&h.profession&&profession==null)return {type:'bindHouse',uid:h.uid,profession:null};
    }
    if(this.mode==='random'){
      if(g.queue.length&&g.shotsUsed<g.shotLimit)return {type:'place',seat:this.rng.pick(g.queue),at:this.rng.pick(g.field.map((c,at)=>!c.sign?at:null).filter(at=>at!=null))};
    }else if(g.queue.length&&g.shotsUsed<g.shotLimit){
      const candidates=this.placeCandidates(g).sort((a,b)=>(b.score-a.score)*(this.mode==='malicious'?-1:1)).slice(0,this.candidates);
      let best={type:'launch'},value=launchValue(g);this.forecasts++;
      for(const a of candidates){const next=launchValue(g,a);this.forecasts++;if((next-value)*(this.mode==='malicious'?-1:1)>.01){best=a;value=next;}}
      if(best.type==='place')return best;
    }
    for(const home of g.orderedHouses()){const stamp=`${g.round}:${g.launch}:${home.uid}`;if(this.homesDone.has(stamp))continue;this.homesDone.add(stamp);
      if(this.mode==='malicious'){if(home.at!=null)return {type:'returnHouse',uid:home.uid};continue;}
      if(this.mode==='random'){
        const free=this.build.map(this.coord).filter(at=>!g.houses.some(h=>h!==home&&h.at===at));
        if(free.length&&(home.at==null||this.rng.next()<.5))return {type:'house',uid:home.uid,at:this.rng.pick(free)};
      }else{const best=g.bestHousePlacement(home);if(best&&best.at!==home.at)return {type:'house',uid:home.uid,at:best.at};}
    }
    return {type:'launch'};
  }
  shop(g){
    if(this.mode==='malicious')return g.tickets>0?{type:'refresh'}:{type:'next'};
    const options=[];
    for(let index=0;index<g.shopOffers.length;index++){const key=g.shopOffers[index];if(key&&g.tickets>=g.housePrice(key)&&g.houses.length<g.houseLimit)options.push({type:'buyHouse',index,score:this.houseValue(g,key)/g.housePrice(key)});}
    for(const b of g.content.bulletTypes.filter(b=>b.cost<=g.tickets)){
      if(this.mode==='random'){options.push({type:'ammo',key:b.id});continue;}
      if(b.id==='diamond'){
        const small=g.artifacts.some(k=>g.relics[k].effect?.startsWith('small'))||g.people.some(p=>p&&g.cards[p.key].effect?.startsWith('small'))||g.houses.some(h=>g.homes[h.key].effect?.startsWith('small'));
        if(small&&g.rosterStats().removed<8&&this.active(g).some(p=>p.key==='citizen'))options.push({type:'ammo',key:b.id,score:4+g.artifacts.filter(k=>g.relics[k].effect?.startsWith('small')).length*2});
        continue;
      }
      const target=this.replacement(g),pool=g.content.characters.filter(c=>g.available('characters',c)&&c.key!=='citizen'&&c.rarity===b.rarity&&(c.minAct||1)<=g.act);
      const values=pool.map(c=>this.cardValue(g,c.key,{replacement:true,removing:target})).sort((a,b)=>b-a);
      // Expected best of a mandatory three-card offer, without reading its RNG.
      let total=0,count=0;for(let i=0;i<values.length;i++)for(let j=i+1;j<values.length;j++)for(let k=j+1;k<values.length;k++){total+=Math.max(values[i],values[j],values[k]);count++;}
      const gain=count?total/count-this.personValue(g,target):0;
      options.push({type:'ammo',key:b.id,score:gain*3/b.cost});
    }
    if(this.mode==='random'){
      if(this.shopActions++>=3||!options.length||this.rng.next()<.15)return {type:'next'};
      if(g.tickets>0&&this.rng.next()<.1)return {type:'refresh'};
      return this.rng.pick(options);
    }
    if(this.shopActions++>=4)return {type:'next'};
    if(Object.values(g.ammo).some(n=>n>0))return {type:'next'};
    options.sort((a,b)=>b.score-a.score);if(options[0]?.score>2)return options[0];
    if(g.freeRerolls>0){const index=g.shopOffers.findIndex(key=>!key||this.houseValue(g,key)<8);if(index>=0)return {type:'reroll',index};}
    return {type:'next'};
  }
  decide(g){
    this.decisions++;const stamp=`${g.round}:${g.preparation}`;if(stamp!==this.stamp){this.stamp=stamp;this.shopActions=0;}
    if(g.phase==='building')return this.building(g);
    if(g.phase==='settling')return {type:'settle'};
    if(g.phase==='summary')return {type:'continue'};
    if(g.phase==='artifactReward')return {type:'reward'};
    if(['cardChoice','artifactChoice'].includes(g.phase)){
      const choices=g.pendingChoice.choices;
      if(this.mode==='random')return {type:g.phase==='cardChoice'?'character':'artifact',key:this.rng.pick(choices)};
      const score=key=>g.phase==='cardChoice'?this.cardValue(g,key,{replacement:true}):this.relicValue(g,key);
      const key=[...choices].sort((a,b)=>(score(b)-score(a))*(this.mode==='malicious'?-1:1))[0];return {type:g.phase==='cardChoice'?'character':'artifact',key};
    }
    if(g.phase==='intermission'){
      if(g.preparation==='shop')return this.shop(g);
      if(g.preparation==='audience'){
        const ammo=['gold','silver','copper','diamond'].filter(k=>g.ammo[k]>0);
        const bullet=this.mode==='random'?this.rng.pick(ammo):ammo.find(k=>k!=='diamond')||ammo[0];
        const target=this.mode==='random'?this.rng.pick(g.people.filter(Boolean)):bullet==='diamond'&&this.mode==='effective'?this.active(g).find(p=>p.key==='citizen')||this.replacement(g):this.replacement(g,this.mode==='malicious');
        if(bullet&&target)return {type:'shoot',seat:target.seat,bullet};
        return {type:'next'};
      }
      return {type:'begin'};
    }
    return null;
  }
  step(g){const action=this.decide(g),ok=applyAutoAction(g,action);if(ok&&action.type==='bindHouse')this.bindingChoices++;return ok;}
}
