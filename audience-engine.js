import { roundIntro } from './audience-host.js?v=746c397a25';
import { AudienceBot } from './audience-bot.js?v=746c397a25';
import { DIFFICULTIES, metaId } from './audience-meta.js?v=746c397a25';

// A separate ruleset: no monkey-patching of Game or the historical variants.
export const ROAD = [
  ...Array.from({ length: 8 }, (_, i) => [i + 2, 2]),
  ...Array.from({ length: 7 }, (_, i) => [9, i + 3]),
  ...Array.from({ length: 7 }, (_, i) => [8 - i, 9]),
  ...Array.from({ length: 6 }, (_, i) => [2, 8 - i]),
];
export const BUILD = [
  ...Array.from({ length: 8 }, (_, i) => [i + 2, 1]),
  ...Array.from({ length: 8 }, (_, i) => [10, i + 2]),
  ...Array.from({ length: 8 }, (_, i) => [9 - i, 10]),
  ...Array.from({ length: 8 }, (_, i) => [1, 9 - i]),
];
export const coord = ([x, y]) => x * 100 + y;
export const xy = n => [Math.floor(n / 100), n % 100];
const distance = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
const sides = ([x, y]) => [y <= 2 ? 'top' : null, x >= 9 ? 'right' : null, y >= 9 ? 'bottom' : null, x <= 2 ? 'left' : null].filter(Boolean);
const sameSide = (a, b) => sides(a).some(s => sides(b).includes(s));
const corner = n => [0, 7, 14, 21].includes(n);
const rarityOrder = { common: 0, rare: 1, unique: 2 };

export class AudienceRng {
  constructor(seed = 1) { this.seed = seed >>> 0; this.s = this.seed || 1; }
  next() { let t = this.s += 0x6d2b79f5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  shuffle(a) { const out = [...a]; for (let i = out.length - 1; i > 0; i--) { const j = this.int(0, i); [out[i], out[j]] = [out[j], out[i]]; } return out; }
  pick(a) { return a.length ? a[this.int(0, a.length - 1)] : null; }
}

export class AudienceGame {
  constructor(content, { seed = 1, defeatEnabled = true, unlocked = [], difficulty = 'standard' } = {}) {
    this.content = content; this.seed = seed; this.rng = new AudienceRng(seed);
    this.unlocked = new Set(unlocked); this.difficulty = DIFFICULTIES[difficulty] ? difficulty : 'standard';
    this.buildContent = this.unlocked.size > 0; this.rosterRevision = 0; this.previousNet = 0;
    this.cards = Object.fromEntries(content.characters.map(c => [c.key, c]));
    this.homes = Object.fromEntries(content.houses.map(h => [h.key, h]));
    this.relics = Object.fromEntries(content.artifacts.map(a => [a.key, a]));
    this.events = []; this.log = []; this.version = 0; this.serial = 0;
    this.balance = 0; this.tickets = 2; this.round = 1; this.phase = 'building';
    this.defeatEnabled=defeatEnabled;this.outcome=null;this.firstDefeatRound=null;this.autoBot=null;
    this.people = Array.from({ length: 36 }, (_, seat) => this.makePerson(['teacher', 'student', 'trucker'][seat - 9] || 'citizen', seat));
    this.houses = []; this.artifacts = []; this.ammo = { copper: 0, silver: 0, gold: 0, diamond: 0 };
    this.modifiers = { shots: 0, targets: 0 }; this.couponUses = 0;
    this.packIntroductions = new Set(); this.unlockedActs = new Set([1]); this.activationChain = null;
    this.sourceTotals = { people: 0, signs: 0, houses: 0, artifacts: 0, fees: 0 };
    this.prepareRound();
  }
  get act() { return 1 + Math.floor((this.round - 1) / 9); }
  get shopUnlocked() { return this.round >= 2; }
  get activeSeats() { return this.act * 12; }
  environmentRng(label,index=0) { let n=this.seed>>>0;for(const c of `${label}:${this.round}:${index}`)n=Math.imul(n^c.charCodeAt(0),16777619);return new AudienceRng(n>>>0); }
  get quota() {
    return this.quotaAt(this.round);
  }
  quotaAt(round) {
    const b = this.content.balance;
    const factor=(b.standardQuotaFactor??1)*(b.actQuotaFactors?.[Math.floor((round-1)/9)]??1)*DIFFICULTIES[this.difficulty].quota;
    if(b.roundQuotas?.[round-1]!=null)return Math.round(b.roundQuotas[round-1]*(this.content.specials.find(s=>s.round===round)?.quotaFactor||1)*factor/10)*10;
    const act=1+Math.floor((round-1)/9), base = b.actQuotaBases[act - 1], growth = act === 1 ? b.quotaGrowth : b.lateQuotaGrowth;
    return Math.round(base * growth ** ((round - 1) % 9) * (this.content.specials.find(s=>s.round===round)?.quotaFactor || 1) * factor / 10) * 10;
  }
  available(type, def) { return !def.unlock || this.unlocked.has(metaId(type, def.key)); }
  characterAffinity(def) {
    if(!def.effect)return 0;
    const s=this.rosterStats(),active=this.people.filter(p=>p&&p.seat<this.activeSeats),effects=active.map(p=>this.cards[p.key].effect),e=def.effect;
    if(e.startsWith('citizen'))return s.citizens>=6?(effects.some(x=>x?.startsWith('citizen'))?4:1):0;
    if(e.startsWith('small'))return s.removed>0?4:0;
    if(e.startsWith('copies'))return Object.entries(s.counts).some(([k,n])=>k!=='citizen'&&n>1)?3:0;
    if(e.startsWith('comeback'))return this.previousNet<0?3:0;
    if(e==='neighbor_growth')return active.some(p=>['teacher','trucker','pilot','billionaire'].includes(p.key))?2:0;
    if(['first_echo','stop_echo'].includes(e))return active.some(p=>['dispatcher','magician','conductor'].includes(p.key))?2:1;
    if(e==='rewind')return active.some(p=>p.key==='director')?3:1;
    return 0;
  }
  rosterStats() {
    const stamp=`${this.act}:${this.rosterRevision}`;
    if(this.rosterCache?.stamp===stamp)return this.rosterCache;
    const counts={};let removed=0,total=0;
    for(let seat=0;seat<this.activeSeats;seat++){const p=this.people[seat];if(!p){removed++;continue;}total++;counts[p.key]=(counts[p.key]||0)+1;}
    return this.rosterCache={stamp,counts,removed,total,citizens:counts.citizen||0};
  }
  buildRelic(effect) { return this.artifacts.reduce((n,key)=>n+(this.relics[key].effect===effect?this.relics[key].value:0),0); }
  buildHouses(p) { return this.placedHouses().filter(h=>this.homes[h.key].effect&&distance(this.houseCoord(h),ROAD[p.at])<=(this.homes[h.key].radius||1)); }
  buildIncome(p) {
    const s=this.rosterStats(), c=this.cards[p.key], copies=Math.max(0,(s.counts[p.key]||0)-1), comeback=this.previousNet<0;
    let extra=0;
    if(c.effect==='citizen_count')extra+=Math.floor(s.citizens/3)*c.value;
    if(c.effect==='copies_income')extra+=copies*c.value;
    if(c.effect==='small_income')extra+=Math.min(36,s.removed*c.value);
    if(c.effect==='comeback_income'&&comeback)extra+=c.value;
    if(p.key==='citizen')extra+=this.buildRelic('citizen_income')+Math.floor(s.citizens/3)*this.buildRelic('citizen_count');
    extra+=Math.min(12,s.removed*this.buildRelic('small_income'));
    if(p.key!=='citizen')extra+=copies*this.buildRelic('copies_income');
    for(const q of this.onField()){
      const d=this.cards[q.key];
      if(d.effect==='citizen_aura'&&p.key==='citizen')extra+=Math.floor(s.citizens/3)*d.value;
      if(d.effect==='copies_aura'&&p.key!=='citizen')extra+=copies*d.value;
      if(d.effect==='small_aura')extra+=Math.min(32,s.removed*d.value);
    }
    for(const h of this.buildHouses(p)){
      const d=this.homes[h.key];
      if(d.effect==='citizen_income'&&p.key==='citizen')extra+=d.value;
      if(d.effect==='citizen_near'&&this.nearbyHousePeople(h,d.radius||1).some(q=>q.key==='citizen'))extra+=d.value;
      if(d.effect==='copies_income'&&p.key!=='citizen'&&copies)extra+=d.value;
      if(d.effect==='small_income')extra+=Math.min(12,s.removed*d.value);
      if(d.effect==='comeback_income'&&comeback)extra+=d.value;
    }
    return extra;
  }
  buildFactor(p,{echo=false,context=false}={}) {
    const s=this.rosterStats(), copies=Math.max(0,(s.counts[p.key]||0)-1), comeback=this.previousNet<0;
    let bonus=0;
    if(p.key==='citizen')bonus+=this.buildRelic('citizen_factor');
    if(p.key!=='citizen'&&copies)bonus+=this.buildRelic('copies_factor');
    if(this.onField().some(q=>q!==p&&q.key===p.key))bonus+=this.buildRelic('field_copies_factor');
    if(s.removed>=4)bonus+=this.buildRelic('small_threshold');
    bonus+=Math.min(120,s.removed*this.buildRelic('small_factor'));
    if(comeback)bonus+=this.buildRelic('comeback_factor');
    if(echo)bonus+=this.buildRelic('echo_factor');
    if(context&&this.activationChain?.stopping)bonus+=this.buildRelic('stop_factor');
    if(context&&this.activationChain?.backward)bonus+=this.buildRelic('backward_factor');
    for(const q of this.onField()){
      const d=this.cards[q.key];
      if(d.effect==='citizen_factor'&&p.key==='citizen'&&s.citizens>=6)bonus+=d.value;
      if(d.effect==='small_factor')bonus+=Math.min(100,s.removed*d.value);
      if(d.effect==='comeback_factor'&&comeback)bonus+=d.value;
    }
    for(const h of this.buildHouses(p)){
      const d=this.homes[h.key];
      if(d.effect==='citizen_factor'&&p.key==='citizen')bonus+=d.value;
      if(d.effect==='copies_factor'&&p.key!=='citizen')bonus+=Math.min(100,copies*d.value);
      if(d.effect==='small_factor')bonus+=Math.min(100,s.removed*d.value);
      if(d.effect==='comeback_factor'&&comeback)bonus+=d.value;
      if(d.effect==='echo_factor'&&echo)bonus+=d.value;
    }
    return 1+bonus/100;
  }
  get special() { return this.content.specials.find(s => s.round === this.round) || null; }
  get launchCount() { return ['marathon', 'nightmarathon', 'finale'].includes(this.special?.kind) ? 1 : 3; }
  get houseLimit() { return BUILD.length; }
  get canEditHouses() { return ['intermission', 'building'].includes(this.phase); }
  get shotLimit() {
    return Math.max(0, 3 + this.modifiers.shots + this.placedHouses().reduce((n, h) => n + (this.homes[h.key].shots || 0), 0)
      + this.artifacts.reduce((n, k) => n + (this.relics[k].shots || 0), 0)
      + this.onField().reduce((n, p) => n + (this.cards[p.key].shots || 0), 0));
  }
  get targetBonus() { return this.modifiers.targets + this.placedHouses('radio').filter(h => this.nearbyHousePeople(h).some(p => p.key !== 'citizen')).length + this.artifacts.reduce((n, k) => n + (this.relics[k].targets || 0), 0); }
  makePerson(key, seat) { return { uid: ++this.serial, key, seat, permanent: this.cards[key].income, temp: 0, roundBonus: 0, status: 'seated', calledRound: 0, at: null }; }
  emit(t, props = {}) { this.events.push({ t, ...props }); }
  drainEvents() { return this.events.splice(0); }
  touch() { this.version++; }
  note(text) { this.log.push(text); if (this.log.length > 250) this.log.shift(); }
  artifactValue(key, round = this.round) {
    const def = this.relics[key];
    if(def.scale==='team'){const total=this.onField().reduce((n,p)=>n+this.fieldIncome(p),0);return total>0?Math.max(1,Math.floor(total*def.value/100)):0;}
    return def.scale === 'quota' ? Math.max(1, Math.round(this.quotaAt(round) * def.value / 100)) : def.scale === 'act' ? def.value * (1+Math.floor((round-1)/9)) : def.value;
  }
  artifactRule(key) {
    const def=this.relics[key], round=['artifactChoice','artifactReward'].includes(this.phase)?this.round+1:this.round;
    return def.rule.replaceAll('{value}$',`${this.artifactValue(key,round)}$${def.scale==='team'?` (${def.value}% суммарного дохода челиков на поле)`:def.scale==='quota'?` (${def.value}% квоты)`:def.scale==='act'?' (растёт с актом)':''}`);
  }
  relic(key) { return this.artifacts.includes(key) ? this.artifactValue(key) : 0; }
  placedHouses(key) { return this.houses.filter(h => h.at != null && (!key || h.key === key)); }
  onField() { return this.field.filter(c => c.person).map(c => this.people[c.person - 1]).filter(Boolean); }
  personAt(index) { const id = this.field[index]?.person; return id ? this.people[id - 1] : null; }
  houseCoord(h) { return xy(h.at); }
  nearbyHousePeople(h, radius = 1) { return this.onField().filter(p => distance(ROAD[p.at], this.houseCoord(h)) <= radius); }
  hasRadius(p) { return ['teacher', 'student', 'magician', 'dispatcher', 'conductor'].includes(p.key)||['citizen_buff','small_buff','comeback_buff','neighbor_growth','copies_echo','stop_echo'].includes(this.cards[p.key].effect); }
  characterRadius(p) { return 1 + (this.hasRadius(p) && p.at != null && this.placedHouses('relay').some(h => distance(this.houseCoord(h), ROAD[p.at]) === 1) ? 1 : 0); }
  radiusCells(p) { const radius = this.characterRadius(p); return ROAD.map((_,at) => at).filter(at => at !== p.at && Math.min((at-p.at+28)%28,(p.at-at+28)%28) <= radius); }
  neighbors(p) { const cells = this.radiusCells(p); return this.onField().filter(q => q !== p && cells.includes(q.at)).sort((a,b) => distance(ROAD[a.at],ROAD[p.at])-distance(ROAD[b.at],ROAD[p.at]) || a.at-b.at); }
  fieldTarget(at) { return this.personAt(at) || (this.field[at]?.sign?{at,key:'sign',sign:this.field[at].sign}:null); }
  neighborTargets(p) { return this.radiusCells(p).map(at=>this.fieldTarget(at)).filter(Boolean).sort((a,b)=>distance(ROAD[a.at],ROAD[p.at])-distance(ROAD[b.at],ROAD[p.at])||a.at-b.at); }
  signIncome(sign) { return (sign.kind==='cash'?sign.value:sign.kind==='penalty'?(this.relic('foil')?sign.value*this.relic('foil')/100:-sign.value):0)+(sign.temp||0); }
  isNegativeSign(sign) { return sign.kind==='multiply'?this.signFactor(sign)<1:this.signIncome(sign)<0; }
  targetIncome(target) { return target.sign?this.signIncome(target.sign):this.income(target); }
  buffTarget(target,value) {
    if(!target.sign)return this.buff(target,value);
    if(!['cash','penalty'].includes(target.sign.kind))return;
    value+=this.buildRelic('buff_extra');target.sign.temp=(target.sign.temp||0)+value;this.emit('growth',{at:target.at,value,permanent:false});
  }
  rewindDistance() { return this.cards.editor.value; }
  rewinderSteps(p) { return p?.key==='editor'?this.rewindDistance():this.cards[p?.key]?.effect==='rewind'?this.cards[p.key].value:0; }
  opposite(p) { return this.onField().find(q => q.at !== p.at && ROAD[q.at][0] === 11 - ROAD[p.at][0] && ROAD[q.at][1] === 11 - ROAD[p.at][1]); }
  sideCells(index) { return ROAD.map((_, i) => i).filter(i => sameSide(ROAD[index], ROAD[i])); }
  get fieldDirection() { return this.launchPlan?.direction || this.ball?.direction || (this.special?.kind === 'reverse' ? -1 : 1); }
  signFactor(sign) { return sign.value < 1 && this.relic('foil') ? 1 + (1-sign.value)*this.relic('foil')/100 : sign.value; }
  signLength(sign) { return Math.min(27, Math.max(1, sign.n + this.targetBonus + (this.signFactor(sign)>1 ? this.relic('lamp') : 0))); }
  signCells(index) {
    const sign = this.field[index]?.sign;
    if (sign?.kind !== 'multiply') return [];
    return Array.from({ length: this.signLength(sign) }, (_, n) => (index + (n + 1) * this.fieldDirection + 2800) % 28);
  }
  fieldFactor(index) {
    if (index == null || index < 0 || index >= this.field.length) return 1;
    const direction = this.fieldDirection;
    return this.field.reduce((factor, cell, i) => {
      if (cell.sign?.kind !== 'multiply') return factor;
      const gap = ((index - i) * direction + 28) % 28;
      return gap > 0 && gap <= this.signLength(cell.sign) ? factor * this.signFactor(cell.sign) : factor;
    }, 1);
  }
  scaleIncome(amount, factor) {
    if (!amount) return 0;
    const magnitude = Math.abs(amount);
    const value = factor > 1 ? Math.max(Math.floor(magnitude) + 1, Math.floor(magnitude * factor)) : Math.floor(magnitude * factor);
    return Math.sign(amount) * value;
  }
  payoutFactor(p) {
    const zone = this.fieldFactor(p.at);
    return zone * (1+this.relic('ticket')/100) * (this.roundFlags.growth?1+this.relic('notebook')/100:1) * (corner(p.at) ? 1+this.relic('horseshoe')/100 : 1) * (zone>1 ? 1+this.relic('badge')/100 : 1) * (this.buildContent?this.buildFactor(p):1);
  }
  fieldIncome(p) { return this.scaleIncome(this.income(p), this.payoutFactor(p)); }
  characterTargets(p) {
    if (p?.at == null) return [];
    const map = (indices, kind = 'buff') => [...new Set(indices)].map(at => ({ at, kind }));
    const adjacent = this.radiusCells(p);
    const effect=this.cards[p.key].effect;
    if(['citizen_buff','small_buff','comeback_buff','neighbor_growth'].includes(effect))return map(adjacent);
    if(['copies_echo','stop_echo'].includes(effect))return map(adjacent,'activation');
    if(effect==='first_echo')return map(this.onField().filter(q=>q!==p).sort((a,b)=>this.fieldIncome(b)-this.fieldIncome(a)).slice(0,this.cards[p.key].value).map(q=>q.at),'activation');
    if(effect==='rewind')return map(Array.from({length:this.cards[p.key].value},(_,n)=>(p.at-(n+1)*this.fieldDirection+2800)%28),'activation');
    if(['citizen_aura','copies_aura','small_aura','citizen_factor','small_factor','comeback_factor'].includes(effect))return map(this.onField().filter(q=>!effect.startsWith('citizen')||q.key==='citizen').map(q=>q.at));
    if (['teacher', 'magician', 'dispatcher', 'conductor'].includes(p.key)) return map(adjacent, p.key === 'teacher' ? 'buff' : 'activation');
    if (p.key === 'fitness') return map(this.sideCells(p.at));
    if (p.key === 'pilot') return map(ROAD.map((c, at) => ({ c, at })).filter(({ c }) => c[0] === 11 - ROAD[p.at][0] && c[1] === 11 - ROAD[p.at][1]).map(q => q.at));
    if (p.key === 'editor') return map(Array.from({ length: this.rewindDistance() }, (_, n) => (p.at - (n + 1) * this.fieldDirection + 2800) % 28), 'activation');
    if (p.key === 'director') {
      const targets = [];
      for (let n = 1; n < 28 && targets.length < this.cards.director.value; n++) {
        const at = (p.at - n * this.fieldDirection + 2800) % 28; if (this.fieldTarget(at)) targets.push(at);
      }
      return map(targets, 'activation');
    }
    if (p.key === 'producer') return map(this.onField().map(q => q.at));
    // Global payout packets can be spent by pass, stop or echo events.
    if (p.key === 'soundman') return map(this.onField().filter(q => q !== p).map(q => q.at), 'potential');
    return [];
  }
  houseTargets(h) {
    if (h.at == null) return [];
    if(this.homes[h.key].effect)return this.nearbyHousePeople(h,this.homes[h.key].radius||1).filter(p=>!['citizen_income','citizen_factor','loop_citizens'].includes(this.homes[h.key].effect)||p.key==='citizen').map(p=>({at:p.at,kind:'buff'}));
    let people = this.nearbyHousePeople(h, ['school', 'gym', 'farm', 'players_club', 'bookmaker'].includes(h.key) ? 3 : 1);
    if (h.key === 'relay') people = people.filter(p => this.hasRadius(p));
    if (['players_club','bookmaker'].includes(h.key)) people = people.filter(p => ['gambler','accountant'].includes(p.key));
    if (h.key === 'school') people = people.filter(p => ['teacher', 'student'].includes(p.key));
    if (h.key === 'farm') people = people.filter(p => p.key === 'farmer');
    if (['fuel', 'autoservice'].includes(h.key)) people = people.filter(p => ['trucker', 'pilot'].includes(p.key));
    if (h.key === 'warehouse') people = people.filter(p => p.key === 'citizen');
    if (h.key === 'circus') people = people.sort((a, b) => this.income(b) - this.income(a) || a.at - b.at).slice(0, 1);
    if (h.key === 'radio') return people.some(p => p.key !== 'citizen') ? this.field.flatMap((c, at) => c.sign?.kind === 'multiply' ? [{ at, kind: 'buff' }] : []) : [];
    return people.map(p => ({ at: p.at, kind: ['farm', 'stadium', 'circus', 'autoservice'].includes(h.key) ? 'activation' : 'buff' }));
  }
  stopProfessionTriggers(p,index) {
    return p.key==='gambler'?p.at===index:p.key==='accountant'&&sameSide(ROAD[p.at],ROAD[index]);
  }
  income(p) {
    if (!p) return 0;
    let value = p.permanent + p.temp + p.roundBonus;
    if(this.buildContent&&p.at!=null)value+=this.buildIncome(p);
    if (p.at != null) {
      if (p.key === 'student' && this.onField().some(q => q.key==='teacher' && (this.neighbors(p).includes(q)||this.neighbors(q).includes(p)))) value += this.cards.student.value;
      if (p.key === 'farmer') value += this.cards.farmer.value * this.placedHouses().filter(h => sameSide(this.houseCoord(h), ROAD[p.at])).length;
      if (this.relic('pin') && this.neighbors(p).length >= 2) value += Math.max(1,Math.floor(value*this.relic('pin')/100));
      if (this.special?.kind === 'spotlight' && sides(ROAD[p.at]).includes(this.spotlight)) value += Math.max(1, Math.floor(value * .5));
    }
    return Math.max(0, value);
  }
  addScore(value, at = null, source = 'people', { zone = true } = {}) {
    value = zone && at != null ? this.scaleIncome(value, this.fieldFactor(at)) : Math.floor(value);
    if (!Number.isFinite(value) || !value) return;
    this.balance += value; this.roundIncome += value; this.sourceTotals[source] += value;
    this.emit('score', { value, coord: at == null ? null : coord(ROAD[at]), source });
  }
  addRelicCash(key, at = null) { const value = this.relic(key); if (value) this.addScore(value, at, 'artifacts'); }
  grow(p, value) {
    if (!p || !value) return;
    const buildFlag=`buildGrowth:${p.seat}`;
    if(value>0&&!this.roundFlags[buildFlag]){
      const homes=p.at==null?[]:this.buildHouses(p).filter(h=>this.homes[h.key].effect==='growth_extra');
      const extra=this.buildRelic('growth_extra')+Math.max(0,...homes.map(h=>this.homes[h.key].value));
      if(extra){this.roundFlags[buildFlag]=true;value+=extra;}
    }
    const flag = `workshop:${p.seat}`;
    if (value > 0 && p.at != null && !this.roundFlags[flag] && this.placedHouses('workshop').some(h => distance(this.houseCoord(h),ROAD[p.at])===1)) { this.roundFlags[flag] = true; value += this.homes.workshop.value; }
    const growthFlag=`road_charm:${p.seat}`;
    if(value>0&&this.relic('road_charm')&&!this.roundFlags[growthFlag]){this.roundFlags[growthFlag]=true;value+=Math.max(1,Math.floor(value*this.relic('road_charm')/100));}
    p.permanent = Math.max(0, p.permanent + value);
    this.emit('growth', { seat: p.seat, at: p.at, value, permanent: true });
    if (!this.roundFlags.growth) this.roundFlags.growth = true;
  }
  buff(p, value) { if (p && value) { value+=this.buildRelic('buff_extra');p.temp += value; this.emit('growth', { seat: p.seat, at: p.at, value, permanent: false }); } }
  prepareRound() {
    this.field = Array.from({ length: 28 }, () => ({ person: null, sign: null }));
    for (const p of this.people.filter(Boolean)) { p.at = null; p.status = 'seated'; p.temp = 0; p.roundBonus = 0; }
    for(const h of this.houses)if(h.profession){h.at=null;h.manualRound=null;}
    this.queue = []; this.charges = []; this.roundFlags = {}; this.launchFlags = {};this.signRevision=0;
    this.roundIncome = 0; this.launch = 0; this.shotsUsed = 0; this.ball = null; this.result = null; this.pendingChoice = null; this.roundStarted = false;
    this.spotlight = this.rng.pick(['top', 'right', 'bottom', 'left']);
    this.setupSigns(); this.planLaunch();
    if (this.shopUnlocked) {
      this.phase = 'intermission'; this.preparation = 'shop'; this.refreshShop(true);
      if (!this.unlockedActs.has(this.act)) {
        this.unlockedActs.add(this.act);
        this.emit('host', { pose: 'happy', text: this.act === 2 ? 'Акт II! На кастинге Монтажёр, Диспетчер и Режиссёр. Старым билдам — новые трюки!' : 'Акт III! Открываем звук, цепочки и большой ансамбль. Соберите свой финальный номер!', priority: 4 });
      }
      if (!this.freeHouseGiven) {
        this.freeHouseGiven = true;
        const home = this.gainHouse(this.environmentRng('gift').pick(['diner', 'radio', 'stadium', 'gym']));
        this.emit('gift', { house: home.key }); this.note(`Подарок: ${this.homes[home.key].name}`);
      }
    } else { this.phase = 'building'; this.beginRound(); }
    this.touch();
  }
  setupSigns() {
    for (const c of this.field) c.sign = null;
    const free = this.environmentRng('signs',this.signRevision++).shuffle(this.field.map((_, i) => i).filter(i => !this.field[i].person && !corner(i)));
    const base = (this.content.balance.cashSignBase ?? 25) + (this.content.balance.cashSignGrowth ?? 10) * Math.floor((this.round - 1) / 3);
    const targets = this.content.balance.signTargets;
    const positive = [{ kind: 'cash', value: base, n: 0 }, { kind: 'multiply', value: 2, n: targets }, { kind: 'multiply', value: 1.5, n: targets }];
    if (this.special?.kind === 'premiere') positive[0].value *= 2;
    if (this.special?.kind === 'nosponsor') positive[0] = { kind: 'multiply', value: 2, n: targets };
    if (this.special?.kind === 'closeup') for (const s of positive.filter(s => s.kind === 'multiply')) { s.value = 3; s.n = 1; }
    if (this.special?.kind === 'finale') for (const s of positive.filter(s => s.kind === 'multiply')) s.value = 3;
    if (this.act >= 2) positive[2] = { kind: 'penalty', value: 10 * this.act, n: 0 };
    if (this.act >= 3) positive[0] = { kind: 'multiply', value: .75, n: 2 };
    for(let i=0;i<DIFFICULTIES[this.difficulty].hazards;i++)positive.push(i===0?{kind:'penalty',value:8*this.act,n:0}:{kind:'multiply',value:.8,n:3});
    positive.forEach((s, j) => { this.field[free[j]].sign = { ...s, id: `${this.round}:${j}` }; });
  }
  nextPreparationStep() {
    if (this.phase !== 'intermission') return false;
    if (this.preparation === 'shop') this.preparation = 'audience';
    else if (this.preparation === 'audience') this.preparation = 'field';
    else return false;
    this.touch(); return true;
  }
  beginRound() {
    if (!['intermission', 'building'].includes(this.phase) || this.roundStarted || (this.phase === 'intermission' && this.preparation !== 'field')) return false;
    this.roundStarted = true; this.phase = 'building'; this.launch = 0; this.drawQueue();
    this.emit('host', { pose: 'points', text: roundIntro(this.round, this.special), priority: 3 });
    this.touch(); return true;
  }
  drawQueue() {
    this.returnQueue();
    const available = this.people.filter(p => p && p.seat < this.activeSeats && p.calledRound !== this.round && p.status === 'seated');
    const professionals = this.rng.shuffle(available.filter(p => p.key !== 'citizen'));
    const citizens = this.rng.shuffle(available.filter(p => p.key === 'citizen'));
    this.queue = [...professionals, ...citizens].slice(0, this.shotLimit).map(p => { p.status = 'queue'; return p.seat; });
    this.shotsUsed = 0;
  }
  returnQueue() {
    const seats = this.queue.filter(seat => this.people[seat]?.status === 'queue');
    for (const seat of seats) this.people[seat].status = 'seated';
    this.queue = [];
    if (seats.length) this.emit('queueReturned', { seats });
  }
  fillQueue() {
    const missing = Math.max(0, this.shotLimit - this.shotsUsed - this.queue.length);
    if (!missing) return;
    const available = this.people.filter(p => p && p.seat < this.activeSeats && p.calledRound !== this.round && p.status === 'seated');
    const ordered = [...this.rng.shuffle(available.filter(p => p.key !== 'citizen')), ...this.rng.shuffle(available.filter(p => p.key === 'citizen'))];
    for (const p of ordered.slice(0, missing)) { p.status = 'queue'; this.queue.push(p.seat); }
  }
  place(seat, index) {
    if (this.phase !== 'building' || this.shotsUsed >= this.shotLimit || !this.queue.includes(seat) || !this.field[index] || this.field[index].sign) return false;
    const p = this.people[seat]; if (!p) return false;
    const victim = this.personAt(index);
    if (victim) { victim.at = null; victim.status = 'resting'; }
    this.field[index].person = seat + 1; p.at = index; p.status = 'field'; p.calledRound = this.round;
    this.queue = this.queue.filter(s => s !== seat); this.shotsUsed++;
    this.fillQueue();
    this.syncBoundHouses();
    this.emit('place', { seat, at: index, victim: victim?.key });
    if (!this.roundFlags.pair && this.neighbors(p).length) {
      this.roundFlags.pair = true;const pair=[p,this.neighbors(p)[0]],value=this.relic('pair_ticket');
      if(value)for(const q of pair){const bonus=Math.max(1,Math.floor(this.income(q)*value/100));q.roundBonus+=bonus;this.emit('growth',{seat:q.seat,at:q.at,value:bonus,permanent:false});}
    }
    this.touch(); return true;
  }
  gainHouse(key) { const h = { uid: ++this.serial, key, at: null, profession:null, manualRound:null }; this.houses.push(h); return h; }
  canBindHouse(h,profession) {
    if(!profession)return true;
    if(!this.cards[profession])return false;
    if(h.key==='relay')return this.hasRadius({key:profession});
    const effect=this.homes[h.key].effect;
    if(['citizen_income','citizen_factor','loop_citizens'].includes(effect))return profession==='citizen';
    if(['copies_income','copies_factor','stop_copies'].includes(effect))return profession!=='citizen';
    const roles={school:['teacher','student'],farm:['farmer'],fuel:['trucker','pilot'],autoservice:['trucker','pilot'],warehouse:['citizen'],radio:Object.keys(this.cards).filter(k=>k!=='citizen'),relay:['teacher','student','magician','dispatcher','conductor'],players_club:['gambler','accountant'],bookmaker:['gambler','accountant']};
    return !roles[h.key]||roles[h.key].includes(profession);
  }
  bindHouse(uid,profession=null) {
    const h=this.houses.find(h=>h.uid===uid);
    if(!h||!this.canEditHouses||!this.canBindHouse(h,profession))return false;
    h.profession=profession;h.manualRound=null;this.syncBoundHouses();this.touch();return true;
  }
  orderedHouses() {
    const priority=h=>h.key==='autoservice'?0:['radio','relay'].includes(h.key)?1:2;
    return [...this.houses].sort((a,b)=>priority(a)-priority(b));
  }
  syncBoundHouses({preview=false}={}) {
    if(!this.canEditHouses)return;
    // A single deterministic pass; never take another house's occupied slot.
    for(const h of this.orderedHouses()){
      if(!h.profession||h.manualRound===this.round)continue;
      const best=this.bestHousePlacement(h,{profession:h.profession}),at=best?.at??null;
      if(h.at===at)continue;const from=h.at;h.at=at;
      if(!preview)this.emit('houseFollow',{uid:h.uid,at,from,profession:h.profession});
    }
  }
  placeHouse(uid, at, {automatic=false}={}) {
    if (!this.canEditHouses || !BUILD.some(c => coord(c) === at)) return false;
    const h = this.houses.find(x => x.uid === uid); if (!h) return false;
    const old = this.houses.find(x => x.at === at);
    if (h.at == null && !old && this.placedHouses().length >= this.houseLimit) return false;
    if (old && old !== h) {old.at = null;if(!automatic)old.manualRound=this.round;}
    if(!automatic)h.manualRound=this.round;
    h.at = at; this.syncBoundHouses();this.emit('house', { uid, at }); this.touch(); return true;
  }
  returnHouse(uid) {
    if (!this.canEditHouses) return false;
    const h = this.houses.find(x => x.uid === uid);
    if (!h || h.at == null) return false;
    const at = h.at; h.at = null;h.manualRound=this.round;
    this.syncBoundHouses();this.emit('houseReturned', { uid, at }); this.touch(); return true;
  }
  houseAffinity(key) {
    const people=this.people.filter(p=>p&&p.seat<this.activeSeats), has=keys=>people.some(p=>keys.includes(p.key));
    if(key==='relay')return people.some(p=>p.key!=='student'&&this.hasRadius(p))?2:0;
    const def=this.homes[key];
    if(def.effect){const s=this.rosterStats();if(def.effect.includes('citizen'))return s.citizens>=4?2:0;if(def.effect.includes('copies'))return Object.entries(s.counts).some(([k,n])=>k!=='citizen'&&n>=2)?2:0;if(def.effect.includes('small'))return s.removed>0?2:0;if(def.effect.includes('comeback'))return this.previousNet<0?2:0;return 1;}
    if(key==='dub_studio'&&has(['director'])&&has(['editor']))return 2;
    const specialists={school:['teacher','student'],farm:['farmer'],fuel:['trucker','pilot'],autoservice:['trucker','pilot'],relay:['teacher','magician','dispatcher','conductor'],dub_studio:['dispatcher','magician','conductor'],players_club:['gambler','accountant'],bookmaker:['gambler','accountant'],workshop:['trucker','pilot','billionaire']};
    if(specialists[key])return has(specialists[key])?2:0;
    if(key==='warehouse')return has(['citizen'])?1:0;
    return has(Object.keys(this.cards).filter(k=>k!=='citizen'))?1:0;
  }
  refreshShop(free = false) {
    if (!free && (this.phase !== 'intermission' || this.preparation !== 'shop' || this.tickets < 1)) return false;
    if (!free) this.tickets--;
    if(free||!this.shopRng)this.shopRng=this.environmentRng('shop');
    const all=Object.keys(this.homes).filter(k=>this.available('houses',this.homes[k])&&(this.homes[k].minAct||1)<=this.act);
    this.shopOffers = this.shopRng.shuffle(all).slice(0, 3);
    const best=Math.max(...all.map(k=>this.houseAffinity(k)));
    let fitting=all.filter(k=>this.houseAffinity(k)===best);
    const fresh=fitting.filter(k=>!this.houses.some(h=>h.key===k));if(fresh.length)fitting=fresh;
    const existing=this.shopOffers.find(k=>fitting.includes(k));
    this.shopRecommended=best>0?existing||this.shopRng.pick(fitting):null;
    if(this.shopRecommended&&!existing)this.shopOffers[0]=this.shopRecommended;
    if (free) this.freeRerolls = this.relic('loupe');
    this.touch(); return true;
  }
  shopOfferPool(index) {
    let options=Object.keys(this.homes).filter(k=>this.available('houses',this.homes[k])&&(this.homes[k].minAct||1)<=this.act&&!this.shopOffers.includes(k));
    if(this.shopOffers[index]===this.shopRecommended)options=options.filter(k=>this.houseAffinity(k)>0);
    return options;
  }
  refreshOffer(index) {
    if (this.phase !== 'intermission' || this.preparation !== 'shop' || this.freeRerolls <= 0 || index < 0 || index > 2) return false;
    const options=this.shopOfferPool(index);if(!options.length)return false;
    const key = this.shopRng.pick(options);
    if(this.shopOffers[index]===this.shopRecommended)this.shopRecommended=key;
    this.shopOffers[index] = key; this.freeRerolls--; this.touch(); return true;
  }
  housePrice(key) { return Math.max(1,(this.homes[key]?.cost || 3)-(this.couponUses>0?1:0)); }
  buyHouse(index) {
    const key=this.shopOffers[index],price=this.housePrice(key);
    if (this.phase !== 'intermission' || this.preparation !== 'shop' || !key || !this.available('houses',this.homes[key]) || (this.homes[key].minAct||1)>this.act || this.tickets < price) return false;
    this.tickets -= price; if (this.couponUses > 0) this.couponUses--;
    const h = this.gainHouse(this.shopOffers[index]); this.shopOffers[index] = null;
    this.emit('purchase', { kind: 'house', key: h.key }); this.touch(); return h;
  }
  buyAmmo(key) {
    const b = this.content.bulletTypes.find(t => t.id === key);
    if (this.phase !== 'intermission' || this.preparation !== 'shop' || !b || this.tickets < b.cost) return false;
    this.tickets -= b.cost; this.ammo[key]++; this.emit('purchase', { kind: 'ammo', key }); this.touch(); return true;
  }
  shootAudience(seat, bullet) {
    if (this.phase !== 'intermission' || this.preparation !== 'audience' || !this.people[seat] || !(this.ammo[bullet] > 0)) return false;
    const b = this.content.bulletTypes.find(t => t.id === bullet); if (!b) return false;
    const old = this.people[seat]; this.ammo[bullet]--; this.people[seat] = null;this.rosterRevision++;
    this.emit('audienceShot', { seat, key: old.key, bullet });
    if (bullet === 'diamond') { this.touch(); return true; }
    const pool = this.content.characters.filter(c => this.available('characters',c)&&c.key !== 'citizen' && c.rarity === b.rarity && (c.minAct || 1) <= this.act);
    const choices = this.rng.shuffle(pool).slice(0, 3).map(c => c.key);
    const affinity=Math.max(0,...pool.map(c=>this.characterAffinity(c)));
    const fitting=affinity>0?pool.filter(c=>this.characterAffinity(c)===affinity):[];
    const recommended=choices.find(k=>fitting.some(c=>c.key===k))||this.rng.pick(fitting)?.key;
    if(recommended&&!choices.includes(recommended))choices[0]=recommended;
    const introduction = `${this.act}:${b.rarity}`, newcomers = pool.filter(c => c.minAct === this.act);
    if (this.act > 1 && !this.packIntroductions.has(introduction) && newcomers.length) {
      if (!choices.some(key => this.cards[key].minAct === this.act)) choices[choices.length - 1] = this.rng.pick(newcomers).key;
      this.packIntroductions.add(introduction);
    }
    if (choices.length !== 3) throw new Error(`Пак ${bullet} должен содержать три разных варианта`);
    const bonus = this.rng.next() < b.diamondChance;
    this.pendingChoice = { kind: 'character', seat, choices, bonus, bullet, recommended }; this.phase = 'cardChoice'; this.touch(); return true;
  }
  chooseCharacter(key) {
    const p = this.pendingChoice;
    if (this.phase !== 'cardChoice' || p?.kind !== 'character' || !p.choices.includes(key)) return false;
    this.people[p.seat] = this.makePerson(key, p.seat);
    this.rosterRevision++;
    if (p.bonus) { this.ammo.diamond++; this.emit('diamondDrop'); }
    this.emit('characterGained', { key, seat: p.seat }); this.pendingChoice = null; this.phase = 'intermission'; this.touch(); return true;
  }
  eligibleArtifact(key) {
    if(!this.available('artifacts',this.relics[key]))return false;
    if (this.artifacts.includes(key)) return false;
    const nextAct = Math.min(3, 1 + Math.floor(this.round / 9));
    const active = this.people.filter(p => p && p.seat < nextAct * 12);
    const requirement = this.relics[key].offerWhen;
    if(requirement==='active_audience_has:aud_c_editor')return active.some(p=>this.rewinderSteps(p)>0);
    if (requirement.startsWith('active_audience_has:')) return active.some(p => `aud_c_${p.key}` === requirement.split(':')[1]);
    if (requirement === 'active_audience_has_growth') return active.some(p => ['trucker', 'pilot', 'billionaire'].includes(p.key)||this.cards[p.key].effect==='neighbor_growth') || this.houses.some(h=>h.key==='bank'||['loop_growth','growth_extra'].includes(this.homes[h.key].effect)) || !!this.relic('finish_photo');
    if (requirement === 'active_audience_has_echo') return active.some(p => ['magician','dispatcher','director','conductor','producer'].includes(p.key)||['first_echo','stop_echo','copies_echo'].includes(this.cards[p.key].effect)) || this.houses.some(h=>['casino','circus','stadium'].includes(h.key)||['first_echo','comeback_echo','loop_citizens','stop_copies'].includes(this.homes[h.key].effect)) || !!this.relic('baton');
    if (requirement === 'active_audience_has_stop_bonus') return active.some(p=>['gambler','accountant'].includes(p.key));
    if (requirement === 'negative_cash_sign_in_upcoming_round') return this.round >= 9 || DIFFICULTIES[this.difficulty].hazards > 0;
    if (requirement === 'another_nonfinal_act_end_remains') return this.round < 18;
    return true;
  }
  offerArtifacts() {
    const eligible = Object.keys(this.relics).filter(k => this.eligibleArtifact(k));
    const pool=this.rng.shuffle(eligible), choices=[], groups=new Set();
    const build=pool.find(k=>this.relics[k].offerWhen.startsWith('active_audience_has'));
    if(build){choices.push(build);groups.add(this.relics[build].group);}
    for(const key of pool)if(choices.length<3&&!choices.includes(key)&&!groups.has(this.relics[key].group)){choices.push(key);groups.add(this.relics[key].group);}
    for(const key of pool)if(choices.length<3&&!choices.includes(key))choices.push(key);
    this.pendingChoice = { kind: 'artifact', choices };
    this.phase = 'artifactChoice'; this.touch();
  }
  chooseArtifact(key) {
    if (this.phase !== 'artifactChoice' || !this.pendingChoice?.choices.includes(key)) return false;
    this.artifacts.push(key);
    if (key === 'shell') this.ammo.silver += this.relic('shell');
    if (key === 'coupon') this.couponUses += this.relic('coupon');
    if (key === 'button') this.tickets += this.relic('button');
    this.emit('artifactGained', { key }); this.pendingChoice = null;
    this.reward = key; this.phase = 'artifactReward'; this.touch(); return true;
  }
  continueReward() {
    if (this.phase !== 'artifactReward') return false;
    this.reward = null; this.round++; this.prepareRound(); return true;
  }
  startLaunch() {
    if (this.phase !== 'building') return false;
    this.returnQueue();
    for (const p of this.onField()) p.temp = 0;
    this.launch++; this.launchFlags = {};
    for (const h of this.placedHouses()) {
      if (['school', 'gym'].includes(h.key)) for (const p of this.nearbyHousePeople(h, 3)) if (h.key === 'gym' || ['teacher', 'student'].includes(p.key)) this.buff(p, this.homes[h.key].value);
      if(this.homes[h.key].effect==='launch_buff')for(const p of this.nearbyHousePeople(h))this.buff(p,this.homes[h.key].value);
    }
    for (const h of this.placedHouses('farm')) for (const p of this.nearbyHousePeople(h, 3).filter(p => p.key === 'farmer')) this.payPerson(p, this.income(p));
    this.addRelicCash('stash');
    const plan = this.launchPreview;
    this.ball = { index: plan.index, passed: 0, travelled: 0, total: plan.total, travelTotal: plan.travelTotal, direction: plan.direction, rewindRemaining: 0, loopProgress: 0, clock: 0, progress: 0 };
    this.launchPlan = null;
    this.phase = 'running'; this.touch(); return true;
  }
  planLaunch() {
    const rng=this.environmentRng('launch',this.launch);
    this.launchPlan = { index: this.ball?.index ?? rng.int(0, 27), base: rng.int(48, 64) * (this.launchCount === 1 ? 3 : 1), direction: this.special?.kind === 'reverse' ? -1 : 1 };
  }
  get launchPreview() {
    if (!this.launchPlan) this.planLaunch();
    const services = this.placedHouses('autoservice').filter(h => this.nearbyHousePeople(h).some(p => ['trucker', 'pilot'].includes(p.key))).length;
    const total = this.launchPlan.base + services * this.homes.autoservice.value;
    const route = this.previewRoute(this.launchPlan.index, total, this.launchPlan.direction);
    return { index: this.launchPlan.index, direction: this.launchPlan.direction, total, travelTotal: route.travelTotal, end: route.end, number: this.launch + 1 };
  }
  previewRoute(start, total, direction) {
    let index = start, forward = total, back = 0, travelTotal = 0;
    const used = new Set();
    while (forward > 0 || back > 0) {
      const reversing = back > 0;
      if (reversing) back--; else forward--;
      index = (index + (reversing ? -direction : direction) + 28) % 28; travelTotal++;
      const p = this.personAt(index);
      if (this.rewinderSteps(p) && !used.has(p.seat)) { used.add(p.seat); back += this.rewinderSteps(p); }
    }
    return { end: index, travelTotal };
  }
  step(seconds = 1 / 60, speed = 1) {
    if (this.phase !== 'running' || !this.ball) return;
    this.ball.clock += Math.max(0, seconds) * Math.max(0, speed);
    let budget = 0;
    while (this.phase === 'running' && this.ball.clock >= this.cellDuration() && budget++ < 10000) {
      this.ball.clock -= this.cellDuration(); this.advanceCell();
    }
    if (this.ball) this.ball.progress = Math.min(1, this.ball.clock / this.cellDuration());
  }
  cellDuration() { return .06 + .12 * (this.ball.passed / this.ball.total) ** 8; }
  advanceCell() {
    if (this.phase !== 'running') return;
    const b = this.ball, backward = b.rewindRemaining > 0;
    if (backward) b.rewindRemaining--; else b.passed++;
    b.index = (b.index + (backward ? -b.direction : b.direction) + 28) % 28; b.travelled++;
    b.loopProgress += backward ? -1 : 1;
    const loop = b.loopProgress >= 28; if (loop) b.loopProgress -= 28;
    const p = this.personAt(b.index), flag = p && `editor:${p.seat}`;
    if (this.rewinderSteps(p) && !this.launchFlags[flag]) {
      this.launchFlags[flag] = true; b.rewindRemaining += this.rewinderSteps(p);
      this.emit('rewind', { at: p.at, steps: this.rewinderSteps(p) });
    }
    const stopping = b.passed === b.total && b.rewindRemaining === 0;
    this.visit(b.index, { stopping, loop, backward });
    if (stopping) this.endLaunch();
  }
  signLabel(sign) {
    const index = this.field.findIndex(c => c.sign === sign);
    if (['cash','penalty'].includes(sign.kind)){const value=this.scaleIncome(this.signIncome(sign),this.fieldFactor(index));return `${value<0?'−':'+'}$${Math.abs(value)}`;}
    const value = this.signFactor(sign), factor = Number.isInteger(value) ? `×${value}` : `${value>=1?'+':'−'}${Number((Math.abs(value-1)*100).toFixed(2))}%`;
    return `${this.signLength(sign)}: ${factor}`;
  }
  activateSign(sign, index) {
    if (['cash','penalty'].includes(sign.kind)) {
      const amount=this.signIncome(sign),factor=this.fieldFactor(index)*(amount?this.spendCharges():1);
      this.addScore(this.scaleIncome(amount,factor),index,'signs',{zone:false});
    }
    if(sign.kind==='penalty') {
      if (this.relic('amulet')) this.charges.push({factor:1+this.relic('amulet')/100,remaining:1,source:index});
    }
    this.emit('sign', { at: index, label: this.signLabel(sign) });
  }
  spendCharges() { let factor=1;for(const charge of this.charges){factor*=charge.factor;charge.remaining--;}this.charges=this.charges.filter(c=>c.remaining>0);return factor; }
  // One transaction per person/event: the stop reward joins the pass income
  // before charges are spent, so Player ($2 + $20) with x2 pays exactly $44.
  payPerson(p, amount, { echo = false, repeatedAmount = 0, eventFactor = 1 } = {}) {
    if (!(amount > 0)) return 0;
    let factor = this.payoutFactor(p);
    if(this.buildContent)factor*=this.buildFactor(p,{echo,context:true})/this.buildFactor(p);
    if (this.activationChain?.stopping) factor *= 1+this.relic('pouch')/100;
    if (this.activationChain?.backward) factor *= 1+this.relic('splice')/100;
    const clap = `clapper:${p.seat}`;
    const repeated=echo?amount:repeatedAmount;
    if (repeated>0) {
      if(this.relic('clapper')&&!this.launchFlags[clap]){this.launchFlags[clap]=true;amount+=repeated*this.relic('clapper')/100;}
      for(const h of this.placedHouses('dub_studio')){const flag=`dub:${h.uid}:${p.seat}`;if(!this.launchFlags[flag]&&distance(this.houseCoord(h),ROAD[p.at])===1){this.launchFlags[flag]=true;amount+=this.income(p)*eventFactor;}}
    }
    factor *= this.spendCharges();
    const value = this.scaleIncome(amount, factor);
    this.addScore(value, p.at, 'people', { zone: false });
    this.emit('payout', { seat: p.seat, at: p.at, value, factor });
    for (const h of this.placedHouses('diner')) if (distance(this.houseCoord(h), ROAD[p.at]) === 1) this.addScore(this.homes.diner.value, p.at, 'houses');
    return value;
  }
  queueEcho(targets, source) {
    const chain = this.activationChain;
    if (!chain) return;
    for (const target of targets) {
      if (!chain.remaining) break;
      if (!target || target.at == null) continue;
      chain.remaining--; chain.queue.push({ target, source: source.at });
    }
  }
  visit(index, options = {}) {
    const chain = { remaining: this.content.balance.echoLimit, queue: [], ordinal: 0, stopping: !!options.stopping, backward:!!options.backward };
    this.activationChain = chain;
    this.resolveVisit(index, options);
    while (chain.queue.length) {
      const { target, source } = chain.queue.shift();
      if (target.at == null) continue;
      this.emit('echo', { from: source, at: target.at, ordinal: ++chain.ordinal });
      this.resolveVisit(target.at, { echo: true });
    }
    this.activationChain = null;
  }
  resolveVisit(index, { stopping = false, loop = false, backward = false, echo = false } = {}) {
    const people = this.onField();
    const incomes = new Map(people.map(p => [p.seat, this.income(p)]));
    // Snapshot before this event: stop bonuses/packets can never feed themselves.
    const teamIncome=[...incomes.values()].reduce((sum,value)=>sum+value,0);
    const receipts = new Map(), repeats = new Map(); const changes = [];
    const add = (p, amount, repeat=false) => { if (p && amount) {receipts.set(p.seat, (receipts.get(p.seat) || 0) + amount);if(repeat)repeats.set(p.seat,(repeats.get(p.seat)||0)+amount);} };
    const p = this.personAt(index), sign = this.field[index].sign;
    if (sign) this.activateSign(sign, index);
    if (p) {
      add(p, incomes.get(p.seat));
      const d=this.cards[p.key], effect=d.effect, flag=`build:${p.seat}`;
      if(effect==='citizen_buff')for(const q of this.neighbors(p).filter(q=>q.key==='citizen'))changes.push(()=>this.buff(q,d.value));
      if(effect==='small_buff'||effect==='comeback_buff'&&this.previousNet<0){
        const amount=effect==='small_buff'?Math.min(12,this.rosterStats().removed*d.value):d.value;
        if(amount)for(const q of this.neighborTargets(p))changes.push(()=>this.buffTarget(q,amount));
      }
      if(effect==='neighbor_growth'&&!this.launchFlags[flag]){this.launchFlags[flag]=true;for(const q of this.neighbors(p))changes.push(()=>this.grow(q,d.value));}
      if(effect==='copies_echo')this.queueEcho(this.neighbors(p).filter(q=>q.key!=='citizen'&&(this.rosterStats().counts[q.key]||0)>1).slice(0,d.value),p);
      if(effect==='first_echo'&&!this.launchFlags[flag]){this.launchFlags[flag]=true;this.queueEcho(people.filter(q=>q!==p).sort((a,b)=>incomes.get(b.seat)-incomes.get(a.seat)).slice(0,d.value),p);}
      for(const h of this.buildHouses(p)){
        const hd=this.homes[h.key], hf=`buildHouse:${h.uid}:${p.seat}`;
        if((hd.effect==='first_echo'||hd.effect==='comeback_echo'&&this.previousNet<0)&&!this.launchFlags[hf]){
          this.launchFlags[hf]=true;this.queueEcho(Array.from({length:hd.value},()=>p),p);
        }
      }
      if (p.key === 'teacher') {
        const flag=`sheet:${p.seat}`, extra=this.launchFlags[flag]?0:this.relic('cheatsheet');this.launchFlags[flag]=true;
        for (const q of this.neighborTargets(p)) changes.push(() => this.buffTarget(q, this.cards.teacher.value+(extra?Math.max(4,Math.floor(Math.abs(this.targetIncome(q))*extra/100)):0)));
      }
      if (p.key === 'fitness') {
        const flag=`whistle:${p.seat}`, bonus=this.launchFlags[flag]?0:this.relic('whistle'); this.launchFlags[flag]=true;
        for (const q of this.sideCells(p.at).map(at=>this.fieldTarget(at)).filter(Boolean)) changes.push(() => this.buffTarget(q, this.cards.fitness.value+(bonus?Math.max(2,Math.floor(Math.abs(this.targetIncome(q))*bonus/100)):0)));
      }
      if (p.key === 'pilot') {
        const q = this.opposite(p), flag = `pilot:${p.seat}`;
        if (q && !this.launchFlags[flag]) { this.launchFlags[flag] = true; changes.push(() => this.grow(q, this.cards.pilot.value));
          if (!this.launchFlags.pilot) { this.launchFlags.pilot = true; if(this.relic('compass'))add(q,incomes.get(q.seat)*this.relic('compass'),true); }
        }
      }
      if (p.key === 'dispatcher') this.queueEcho(this.neighborTargets(p), p);
      if (p.key === 'director' && backward) {
        const direction = -(this.ball?.direction || 1), targets = [];
        for (let n = 1; n < 28 && targets.length < this.cards.director.value; n++) {
          const q = this.fieldTarget((p.at + n * direction + 2800) % 28); if (q) targets.push(q);
        }
        this.queueEcho(targets, p);
      }
      if (p.key === 'soundman') {
        changes.push(() => this.charges.push({ factor: 2, remaining: this.cards.soundman.value + this.targetBonus, source: p.at }));
      }
    }
    if (!echo && corner(index)) this.addRelicCash('popcorn', index);
    if (loop) {
      for (const q of people) {
        const flag = `trucker:${q.seat}`;
        if (q.key === 'trucker' && !this.roundFlags[flag]) { this.roundFlags[flag] = true; changes.push(() => this.grow(q, this.cards.trucker.value)); }
        if (q.key === 'runner') {
          add(q, this.cards.runner.value);
          if (this.relic('baton')) this.queueEcho(people.filter(p=>p!==q).sort((a,b)=>this.fieldIncome(b)-this.fieldIncome(a)||a.at-b.at).slice(0,this.relic('baton')),q);
        }
      }
      for (const h of this.placedHouses()) {
        const d=this.homes[h.key];
        if(d.effect==='loop_citizens')for(const q of this.nearbyHousePeople(h).filter(q=>q.key==='citizen'))add(q,incomes.get(q.seat),true);
        if(d.effect==='loop_growth'&&!this.roundFlags[`buildLoop:${h.uid}`]){this.roundFlags[`buildLoop:${h.uid}`]=true;for(const q of this.nearbyHousePeople(h))changes.push(()=>this.grow(q,d.value));}
        if (h.key === 'stadium') for (const q of this.nearbyHousePeople(h)) add(q, incomes.get(q.seat),true);
        if (h.key === 'fuel' && !this.roundFlags[`fuel:${h.uid}`]) {
          const targets = this.nearbyHousePeople(h).filter(q => ['trucker', 'pilot'].includes(q.key));
          if (targets.length) { this.roundFlags[`fuel:${h.uid}`] = true; for (const q of targets) changes.push(() => this.grow(q, this.homes.fuel.value)); }
        }
      }
      if (!this.launchFlags.loop) { this.launchFlags.loop = true; this.addRelicCash('spring', index); }
      this.emit('loop', { at: index });
    }
    if (stopping) {
      if (p?.key === 'gambler') add(p, this.cards.gambler.value * (1+this.relic('chip')/100));
      if (p?.key === 'billionaire') changes.push(() => this.grow(p, Math.max(1, Math.floor(p.permanent * this.cards.billionaire.value / 100))));
      for (const q of people) {
        if(this.cards[q.key].effect==='stop_echo')for(let n=0;n<this.cards[q.key].value;n++)this.queueEcho(this.neighborTargets(q),q);
        if (q.key === 'accountant' && sameSide(ROAD[q.at], ROAD[index])) add(q, this.cards.accountant.value*(1+this.relic('chip')/100));
        if (q.key === 'magician') for (const neighbor of this.neighborTargets(q)) {
          if(neighbor.sign){for(let n=0;n<this.cards.magician.value;n++)this.queueEcho([neighbor],q);}
          else add(neighbor, this.cards.magician.value * incomes.get(neighbor.seat),true);
        }
        if (q.key === 'producer') {
          const cast = new Map();
          for (const actor of people.filter(actor => actor.key !== 'citizen').sort((a, b) => incomes.get(b.seat) - incomes.get(a.seat))) if (!cast.has(actor.key)) cast.set(actor.key, actor);
          this.queueEcho([...cast.values()], q);
        }
      }
      for (const h of this.placedHouses()) {
        const d=this.homes[h.key];
        if(d.effect==='stop_copies')for(const q of this.nearbyHousePeople(h).filter(q=>q.key!=='citizen'))add(q,incomes.get(q.seat)*Math.min(3,Math.max(0,(this.rosterStats().counts[q.key]||0)-1)),true);
        if(d.effect==='stop_small')for(const q of this.nearbyHousePeople(h))add(q,incomes.get(q.seat)*Math.min(2,this.rosterStats().removed*d.value/100),true);
        if (h.key === 'warehouse') for (const q of this.nearbyHousePeople(h).filter(q => q.key === 'citizen')) add(q, this.homes.warehouse.value);
        if (h.key === 'players_club') for (const q of this.nearbyHousePeople(h,3).filter(q=>['gambler','accountant'].includes(q.key))) add(q,this.homes.players_club.value);
        if (h.key === 'bookmaker') for(const q of this.nearbyHousePeople(h,3).filter(q=>this.stopProfessionTriggers(q,index))) add(q,Math.floor(teamIncome*this.homes.bookmaker.value/100));
        if (h.key === 'casino' && p && distance(this.houseCoord(h), ROAD[index]) === 1) add(p, this.homes.casino.value * incomes.get(p.seat),true);
        if (h.key === 'circus') {
          const q = this.nearbyHousePeople(h).sort((a, b) => incomes.get(b.seat) - incomes.get(a.seat) || a.at - b.at)[0];
          if (q) add(q, incomes.get(q.seat),true);
        }
        if (h.key === 'bank' && sameSide(this.houseCoord(h), ROAD[index])) for (const q of this.nearbyHousePeople(h)) changes.push(() => this.grow(q, this.homes.bank.value));
      }
      this.addRelicCash('coin', index);
      if(this.buildRelic('stop_echo')){
        const richest=[...people].sort((a,b)=>incomes.get(b.seat)-incomes.get(a.seat))[0];if(richest)this.queueEcho([richest],richest);
      }
      const q = this.relic('finish_photo') ? this.rng.pick(people) : null;
      if (q) changes.push(() => this.grow(q, this.relic('finish_photo')));
      this.emit('stop', { at: index });
    }
    // Physical visitor first, then other income owners clockwise. Each owner's
    // complete payout consumes one use from every currently active packet.
    const order = [...receipts.keys()].sort((a, b) => (a === p?.seat ? -1 : b === p?.seat ? 1 : this.people[a].at - this.people[b].at));
    const stopFactor = stopping && people.some(q => q.key === 'producer') ? this.cards.producer.value : 1;
    for (const seat of order) this.payPerson(this.people[seat], receipts.get(seat) * stopFactor, { echo, repeatedAmount:(repeats.get(seat)||0)*stopFactor, eventFactor:stopFactor });
    for (const change of changes) change();
    if (echo) for (const conductor of people.filter(q => q.key === 'conductor')) {
      const neighbors = this.neighborTargets(conductor);
      const others = neighbors.filter(q => q.at !== index);
      if (neighbors.some(q=>q.at===index) && others.length) this.queueEcho(others, conductor);
    }
    this.touch();
  }
  endLaunch() {
    for (const p of this.onField()) p.temp = 0;
    for(const c of this.field)if(c.sign)c.sign.temp=0;
    this.returnQueue();
    if (this.launch >= this.launchCount) this.phase = 'settling';
    else {
      if (this.special?.kind === 'shuffle') this.setupSigns();
      this.phase = 'building'; this.drawQueue(); this.planLaunch();this.syncBoundHouses();
    }
    this.touch();
  }
  settleRound() {
    if (this.phase !== 'settling') return false;
    const grade = this.roundIncome >= this.quota * 2 ? 2 : this.roundIncome >= this.quota ? 1 : 0;
    const reward = [3, 5, 7][grade];
    this.tickets += reward;
    this.result = { round: this.round, income: this.roundIncome, fee: this.quota, net: this.roundIncome - this.quota, grade, tickets: reward };
    this.previousNet=this.result.net;
    this.balance -= this.quota; this.sourceTotals.fees -= this.quota;
    if(this.balance<0&&this.firstDefeatRound==null)this.firstDefeatRound=this.round;
    this.result.balance=this.balance;this.result.defeated=this.defeatEnabled&&this.balance<0;
    this.emit('score', { value: -this.quota, coord: null, source: 'fees' });
    this.emit('roundEnded', { ...this.result });
    this.phase = 'summary'; this.touch(); return true;
  }
  continueRound() {
    if (this.phase !== 'summary') return false;
    if(this.defeatEnabled&&this.balance<0){this.phase='finished';this.outcome='defeat';this.emit('host',{pose:'nice',text:'Кошелёк пуст. В следующем забеге попробуем другую связку!',priority:5});this.touch();return true;}
    if (this.round === 27) { this.phase = 'finished';this.outcome=this.firstDefeatRound==null?'victory':'debt'; this.emit('host', { pose: 'money_rain', text: 'Шоу окончено!', priority: 5 }); this.touch(); return true; }
    if (this.round % 3 === 0) this.offerArtifacts();
    else { this.round++; this.prepareRound(); }
    return true;
  }
  previewPlacement(seat, index, {followHouses=true}={}) {
    const p = this.people[seat];
    if (!p || !this.queue.includes(seat) || !this.field[index] || this.field[index].sign) return null;
    const people = this.onField(), before = new Map(people.map(q => [q.at, this.fieldIncome(q)]));
    const victim = this.personAt(index), oldAt = p.at,housePositions=this.houses.map(h=>h.at);
    this.field[index].person = seat + 1; p.at = index;
    if (victim) victim.at = null;
    if(followHouses)this.syncBoundHouses({preview:true});
    const ownIncome = this.fieldIncome(p), targets=this.characterTargets(p);
    const changes = this.onField().map(q => ({ seat: q.seat, at: q.at, delta: this.fieldIncome(q) - (before.get(q.at) || 0) })).filter(x => x.delta);
    this.field[index].person = victim ? victim.seat + 1 : null; p.at = oldAt;
    if (victim) victim.at = index;
    this.houses.forEach((h,i)=>{h.at=housePositions[i];});
    return { ownIncome, changes, targets, at:index, victim: victim?.key };
  }
  bestPlacement(seat) {
    const p = this.people[seat]; let best = null;
    for (let i = 0; i < 28; i++) {
      if (this.field[i].sign) continue;
      const preview = this.previewPlacement(seat, i); if (!preview) continue;
      const victim = this.personAt(i);
      const nearby = (this.hasRadius(p)?preview.targets.map(t=>this.fieldTarget(t.at)):[this.fieldTarget((i+27)%28),this.fieldTarget((i+1)%28)]).filter(Boolean);
      let score = preview.ownIncome - (victim ? this.fieldIncome(victim) * 1.2 + 3 : 0) + preview.changes.filter(x => x.seat !== seat).reduce((n, x) => n + x.delta, 0);
      if (p.key === 'teacher') score += nearby.length * 4 + nearby.filter(q => q.key === 'student').length * 5;
      if (p.key === 'fitness') score += this.onField().filter(q => sameSide(ROAD[i], ROAD[q.at])).length * 3;
      if (p.key === 'pilot' && this.onField().some(q => ROAD[q.at][0] === 11 - ROAD[i][0] && ROAD[q.at][1] === 11 - ROAD[i][1])) score += 5;
      if (p.key === 'magician') score += nearby.reduce((n,q)=>n+(q.sign?this.targetIncome(q)*2:4),0);
      if (p.key === 'dispatcher' || p.key === 'conductor') score += nearby.reduce((n,q)=>n+(q.sign?this.targetIncome(q):9+this.income(q)),0);
      if (p.key === 'producer') score += new Set(this.onField().filter(q => sameSide(ROAD[i], ROAD[q.at])).map(q => q.key)).size * 8;
      if (p.key === 'editor' || p.key === 'director') {
        const counterpart = p.key === 'editor' ? 'director' : 'editor', direction = this.launchPlan?.direction || 1;
        for (const q of this.onField().filter(q => q.key === counterpart)) {
          const gap = p.key === 'editor' ? (i - q.at) * direction : (q.at - i) * direction;
          if ((gap + 28) % 28 >= 1 && (gap + 28) % 28 <= this.cards.editor.value) score += 30;
        }
      }
      if (p.key === 'soundman') {
        const next = this.fieldTarget((i + (this.launchPlan?.direction || 1) + 28) % 28);
        if (next) score += this.targetIncome(next);
      }
      if (!best || score > best.score) best = { index: i, score };
    }
    return best;
  }
  housePlacementScore(h,{profession=null,end=null}={}) {
    const filter=list=>profession?list.filter(p=>p.key===profession):list;
    const near=filter(this.nearbyHousePeople(h)),wide=filter(this.nearbyHousePeople(h,3)),def=this.homes[h.key];
    const buildDef=this.homes[h.key],buildTargets=filter(this.nearbyHousePeople(h,buildDef.radius||1));
    if(profession&&!(buildDef.effect?buildTargets:['school','gym','farm','players_club','bookmaker'].includes(h.key)?wide:near).length)return -Infinity;
    const income=p=>this.fieldIncome(p),sum=(list,fn)=>list.reduce((n,p)=>n+fn(p),0);
    end=end??this.launchPreview.end;const stop=this.personAt(end);
    const professionals=near.filter(p=>p.key!=='citizen');
    let score=0;
    if(def.effect){
      const s=this.rosterStats();
      score=sum(buildTargets,p=>{
        const copies=Math.max(0,(s.counts[p.key]||0)-1),v=def.value,raw=this.income(p);
        switch(def.effect){
          case 'citizen_income':return p.key==='citizen'?v*4:0;
          case 'citizen_near':return this.nearbyHousePeople(h,def.radius||1).some(q=>q.key==='citizen')?v*4:0;
          case 'copies_income':return p.key!=='citizen'&&copies?v*4:0;
          case 'small_income':return Math.min(12,s.removed*v)*4;
          case 'comeback_income':return this.previousNet<0?v*4:0;
          case 'launch_buff':return v*4;
          case 'citizen_factor':return p.key==='citizen'?raw*v/25:0;
          case 'copies_factor':return p.key!=='citizen'?raw*Math.min(100,copies*v)/25:0;
          case 'small_factor':return raw*Math.min(100,s.removed*v)/25;
          case 'comeback_factor':return this.previousNet<0?raw*v/25:0;
          case 'echo_factor':return raw*v/100;
          case 'first_echo':return raw*2;
          case 'comeback_echo':return this.previousNet<0?raw*3:0;
          case 'loop_citizens':return p.key==='citizen'?raw*2:0;
          case 'stop_copies':return p.key!=='citizen'?raw*Math.min(3,copies):0;
          case 'stop_small':return raw*Math.min(2,s.removed*v/100);
          case 'loop_growth':case 'growth_extra':return 6;
          default:return 0;
        }
      });
    }
    if(h.key==='diner')score=near.length*3;
    if(h.key==='school')score=sum(wide.filter(p=>['teacher','student'].includes(p.key)),p=>def.value*this.payoutFactor(p)*3);
    if(h.key==='gym')score=sum(wide,p=>def.value*this.payoutFactor(p)*3);
    if(h.key==='farm')score=sum(wide.filter(p=>p.key==='farmer'),income);
    if(h.key==='warehouse')score=sum(near.filter(p=>p.key==='citizen'),p=>def.value*this.payoutFactor(p));
    if(h.key==='radio'&&professionals.length)score=8+sum(this.onField().filter(p=>p.key==='soundman'),income)*.2;
    if(h.key==='relay')score=sum(near.filter(p=>this.hasRadius(p)),p=>sum(this.neighborTargets(p),q=>(q.sign?this.targetIncome(q):income(q))*(['dispatcher','conductor'].includes(p.key)?2:.5)+4));
    if(h.key==='stadium')score=sum(near,income)*2;
    if(h.key==='fuel'&&!this.roundFlags[`fuel:${h.uid}`])score=near.filter(p=>['trucker','pilot'].includes(p.key)).length*def.value*5;
    if(h.key==='autoservice'&&near.some(p=>['trucker','pilot'].includes(p.key)))score=10+(stop?income(stop)+(stop.key==='gambler'?this.cards.gambler.value:0):0);
    if(h.key==='players_club')score=sum(wide.filter(p=>['gambler','accountant'].includes(p.key)),p=>def.value*this.payoutFactor(p));
    if(h.key==='bookmaker')score=sum(wide.filter(p=>this.stopProfessionTriggers(p,end)),p=>this.onField().reduce((n,q)=>n+this.income(q),0)*def.value/100*this.payoutFactor(p));
    if(h.key==='workshop')score=near.filter(p=>!this.roundFlags[`workshop:${p.seat}`]&&(['trucker','billionaire'].includes(p.key)||this.onField().some(q=>q.key==='pilot'&&this.opposite(q)===p)||this.placedHouses('bank').some(b=>this.nearbyHousePeople(b).includes(p))||this.relic('finish_photo'))).length*6;
    if(h.key==='dub_studio')score=sum(near.filter(p=>!this.launchFlags[`dub:${h.uid}:${p.seat}`]),income)*.8;
    if(h.key==='casino')score=near.includes(stop)?income(stop)*def.value:0;
    if(h.key==='circus')score=Math.max(0,...near.map(income));
    if(h.key==='bank'&&sameSide(this.houseCoord(h),ROAD[end]))score=sum(near,p=>def.value*(3+this.payoutFactor(p)));
    // Every building also contributes to Farmers on its side.
    return score+sum(this.onField().filter(p=>p.key==='farmer'&&sameSide(ROAD[p.at],this.houseCoord(h))),p=>this.cards.farmer.value*this.payoutFactor(p)*3);
  }
  bestHousePlacement(h,{profession=null}={}) {
    if(this.phase!=='building'||!this.onField().length)return null;
    const old=h.at,occupied=new Set(this.placedHouses().filter(q=>q!==h).map(q=>q.at));
    const options={profession,end:h.key==='autoservice'?null:this.launchPreview.end};
    let best=old==null?null:{at:old,score:this.housePlacementScore(h,options)};
    if(best&&!Number.isFinite(best.score))best=null;
    for(const at of BUILD.map(coord).filter(at=>!occupied.has(at))){h.at=at;const score=this.housePlacementScore(h,options);if(Number.isFinite(score)&&(!best||score>best.score+.001))best={at,score};}
    h.at=old;return best;
  }
  autoAction(mode='effective') {
    if(mode==='legacy')return this.legacyAutoAction();
    if(!this.autoBot)this.autoBot=new AudienceBot({seed:this.seed,mode,road:ROAD,build:BUILD,coord});
    if(this.autoBot.mode!==mode)this.autoBot.setMode(mode);
    return this.autoBot.step(this);
  }
  legacyAutoAction() {
    if (this.phase === 'building') {
      if (this.queue.length && this.shotsUsed < this.shotLimit) {
        const seat = [...this.queue].sort((a, b) => this.people[a].key === 'teacher' ? -1 : this.people[b].key === 'teacher' ? 1 : 0)[0];
        const best = this.bestPlacement(seat); if (best) return this.place(seat, best.index);
      }
      // Re-evaluate every owned home after the people are placed, before every spin.
      for(const h of [...this.houses].sort((a,b)=>(a.key==='autoservice'?-1:0)-(b.key==='autoservice'?-1:0))){
        const flag=`autoHome:${this.launch}:${h.uid}`;if(this.roundFlags[flag])continue;this.roundFlags[flag]=true;
        const best=this.bestHousePlacement(h);if(best&&best.at!==h.at)return this.placeHouse(h.uid,best.at);
      }
      return this.startLaunch();
    }
    if (this.phase === 'settling') return this.settleRound();
    if (this.phase === 'summary') return this.continueRound();
    if (this.phase === 'artifactChoice') return this.chooseArtifact(this.pendingChoice.choices[0]);
    if (this.phase === 'artifactReward') return this.continueReward();
    if (this.phase === 'cardChoice') return this.chooseCharacter([...this.pendingChoice.choices].sort((a, b) => rarityOrder[this.cards[b].rarity] - rarityOrder[this.cards[a].rarity] || this.cards[b].income - this.cards[a].income)[0]);
    if (this.phase === 'intermission') {
      if (this.preparation === 'shop') {
        if (!this.roundFlags.autoHouse && this.houses.length < this.houseLimit) {
          this.roundFlags.autoHouse = true; const slot = this.shopOffers.findIndex(key=>key&&this.tickets>=this.housePrice(key)); if (slot >= 0) return !!this.buyHouse(slot);
        }
        if ((this.roundFlags.autoBuys || 0) < 2 && this.tickets >= 1) {
          const bullet = this.tickets >= 5 ? 'gold' : this.tickets >= 2 ? 'silver' : 'copper';
          if (this.buyAmmo(bullet)) { this.roundFlags.autoBuys = (this.roundFlags.autoBuys || 0) + 1; return true; }
        }
        return this.nextPreparationStep();
      }
      if (this.preparation === 'audience') {
        const bullet = ['gold', 'silver', 'copper'].find(key => this.ammo[key] > 0);
        const target = this.people.filter(p => p && p.seat < this.activeSeats).sort((a, b) => (a.key === 'citizen' ? -100 : a.permanent) - (b.key === 'citizen' ? -100 : b.permanent))[0];
        if (bullet && target) return this.shootAudience(target.seat, bullet);
        return this.nextPreparationStep();
      }
      const unplaced = this.houses.find(h => h.at == null);
      if (unplaced && this.placedHouses().length < this.houseLimit) {
        const at = BUILD.map(coord).find(k => !this.placedHouses().some(h => h.at === k));
        if (at != null) return this.placeHouse(unplaced.uid, at);
      }
      return this.beginRound();
    }
    return false;
  }
}
