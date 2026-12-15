import { DIFFICULTIES, RATING_TARGET, canPlay, claimPack, unlockCatalog } from './audience-meta.js?v=dd659ebdc5';

export class AudienceMetaView {
  constructor({ el, content, meta, save, art, tip, moveTip, clearTip, start, sound, reduced, temporary=false }) {
    Object.assign(this, { el, content, meta, save, art, tip, moveTip, clearTip, start, sound, reduced, temporary });
    this.catalog = new Map(unlockCatalog(content).map(x => [x.id, x]));
    this.root = el('div', { class: 'aud-modal aud-meta', hidden: true });
    document.body.append(this.root);
    this.root.onkeydown = e => {
      e.stopPropagation();
      if(e.key!=='Tab')return;
      const buttons=[...this.root.querySelectorAll('button:not(:disabled),[tabindex="0"]')];if(!buttons.length)return;
      e.preventDefault();buttons[(buttons.indexOf(document.activeElement)+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
    };
  }
  get open() { return !this.root.hidden; }
  close() { this.clearTip(); this.root.hidden = true; }
  show(body, cls='') {
    this.clearTip();this.root.hidden=false;
    this.root.replaceChildren(this.el('section',{class:`aud-dialog aud-meta-dialog ${cls}`,role:'dialog','aria-modal':'true','aria-label':'Рейтинги шоу',tabindex:'-1'},body));
    if(cls==='aud-meta-revealed'&&!this.reduced())this.root.firstChild.append(this.el('div',{class:'aud-meta-burst','aria-hidden':'true'},Array.from({length:28},(_,i)=>{
      const angle=i*Math.PI*2/28,radius=180+(i%4)*70;
      return this.el('i',{style:`--x:${Math.cos(angle)*radius}px;--y:${Math.sin(angle)*radius}px;--spin:${i*29}deg;--color:${['#ffe2a1','#b999fa','#9ff4d4'][i%3]}`});
    })));
    this.root.firstChild.focus({preventScroll:true});
  }
  rating(award) {
    const {el,meta}=this;
    return el('div',{class:'aud-rating'},el('div',{class:'spread'},el('b',{},'Зрительские охваты'),el('strong',{},`${meta.rating} / ${RATING_TARGET}`)),
      el('div',{class:'aud-rating-track',role:'progressbar','aria-label':'Рейтинг до бустера','aria-valuemin':0,'aria-valuemax':1000,'aria-valuenow':meta.rating},el('i',{style:`width:${meta.rating/10}%`})),
      award?el('p',{class:'aud-rating-earned'},`+${award.earned} рейтинга · ${award.packs?`Наградных паков: ${award.packs}`:award.full?meta.packs.length?'Откройте оставшиеся паки':'Коллекция собрана':'До нового пака осталось '+(1000-meta.rating)}`):null);
  }
  menu(award=null) {
    const {el,meta}=this;
    this.busy=false;
    this.show([el('span',{class:'label'},'PRESS OR DIE'),el('h2',{},award?'Эфир завершён':'Новое шоу'),this.rating(award),
      meta.packs.length?el('div',{class:'aud-meta-packs'},meta.packs.map((p,i)=>el('button',{class:'aud-meta-pack-button',onclick:()=>{p.stage=Math.max(1,p.stage);this.save();this.pack(p.id);},'aria-label':`Открыть наградной пак ${i+1}`},this.foil(),el('b',{},`Пак ${i+1}`)))):null,
      el('div',{class:'aud-meta-modes'},Object.entries(DIFFICULTIES).map(([id,d],i)=>{
        const unlocked=canPlay(meta,id), previous=i===1?'Стандарт':'Кошмар';
        return el('button',{class:`aud-mode-card ${id}`,disabled:!unlocked,'data-difficulty':id,onclick:()=>{this.close();this.start(id);}},
          el('span',{},['★','★★','★★★'][i]),el('strong',{},d.name),el('small',{},unlocked?i===0?'Обычные квоты и таблички':`Штрафных табличек +${d.hazards} · квоты +${Math.round((d.quota-1)*100)}%`:`Пройдите «${previous}»`),el('b',{},unlocked?'Начать →':'🔒'));
      })),
      this.temporary?el('small',{class:'aud-meta-collection-count'},'Тестовая мета · до перезагрузки страницы'):null],'aud-meta-menu');
  }
  foil() {
    const {el}=this;
    const print=()=>el('div',{class:'aud-meta-print'},el('small',{},'PRESS OR DIE'),el('span',{},'✦'),el('strong',{},'НОВЫЙ СОСТАВ'),el('small',{},'ЧЕЛИК · ДОМИК · АРТЕФАКТ'));
    return el('div',{class:'aud-meta-foil'},el('div',{class:'aud-meta-half aud-meta-top'},print()),el('div',{class:'aud-meta-half aud-meta-bottom'},print()));
  }
  pack(id) {
    const p=this.meta.packs.find(p=>p.id===id);if(!p)return this.menu();
    const {el}=this;
    if(p.stage<2){
      const open=()=>{
        if(this.busy)return;this.busy=true;this.sound('discovery');
        this.root.classList.add('aud-meta-tearing');
        window.setTimeout(()=>{this.root.classList.remove('aud-meta-tearing');p.stage=2;this.save();this.busy=false;this.pack(id);},this.reduced()?30:650);
      };
      this.show([el('span',{class:'label'},'НАГРАДА ЗА РЕЙТИНГИ'),el('h2',{},'Новый состав'),el('p',{class:'muted'},`${p.rewards.length===3?'Три новые находки':p.rewards.length===2?'Две новые находки':'Последняя находка'} для следующих забегов`),el('button',{class:'aud-meta-rip','aria-label':'Разорвать упаковку',onclick:open},this.foil()),el('button',{class:'btn primary big',onclick:open},'Разорвать упаковку')],'aud-meta-pack-scene');
      return;
    }
    this.sound('discovery');
    const items=p.rewards.map(id=>this.catalog.get(id)).filter(Boolean);
    this.show([el('span',{class:'aud-meta-new'},'ВПЕРВЫЕ В КОЛЛЕКЦИИ'),el('h2',{},'Новые находки!'),
      el('div',{class:'aud-choice-grid aud-meta-rewards'},items.map(({type,def},i)=>{
        const kind=type==='characters'?'Челик':type==='houses'?'Домик':'Артефакт';
        return el('div',{class:`aud-choice-card ${def.rarity}`,style:`--reveal-i:${i}`,tabindex:0,
          onpointerenter:e=>this.tip(type,def,e),onpointermove:this.moveTip,onpointerleave:this.clearTip,
          onfocus:e=>{const r=e.currentTarget.getBoundingClientRect();this.tip(type,def,{clientX:r.left+r.width/2,clientY:r.top+r.height/2});},onblur:this.clearTip},
          el('small',{class:'aud-card-rarity'},`${kind} · ${{common:'Обычный',rare:'Необычный',unique:'Уникальный'}[def.rarity]}`),
          type==='artifacts'?el('span',{class:'aud-artifact-art'},def.icon):el('div',{class:'aud-card-art',html:this.art(def,type==='houses')}),el('strong',{},def.name),el('p',{},def.rule));
      })),el('button',{class:'btn primary big','data-claim-meta':'',onclick:()=>{const gained=claimPack(this.meta,id);if(!gained.length)return;this.save();this.clearTip();this.menu();}},el('span',{},'Добавить в коллекцию'))],'aud-meta-revealed');
  }
}
