// A short progression: income/recipes → one role → a stronger role → two powers.
// Built from Original/v17's movement, death, color, house and activation mechanics.
export function applyPokerPowers(d,id,levels) {
  const event=type=>({activator_type:type,chance:1,...(type==='BallPass'?{activator_target_type:'Road',activator_place:'MyPosition'}:{})});
  const value=(type,n,target='Card',place='All',tag='',duration='Spin')=>({kind:'AddValue',...event(type),target_type:target,target_place:place,target_tag:tag,target_count:999,target_value_type:'MoneyValue',pokerFixedValue:n,value_usage:'addition',...(duration&&target==='Card'?{duration_type:duration==='Round'?'PokerRound':duration,duration:1}:{})});
  const buff=(type,n,tag='',place='All')=>({...value(type,n,'Card',place,tag),value_usage:'multiplication'});
  const act=(type,n=1,tag='',times=1,place='All',target='Card')=>({kind:'Activate',...event(type),target_type:target,target_place:place,target_tag:tag,target_count:n,activation_count:times});
  const distance=(type,n)=>({...value(type,n,'RunRemained'),target_value_type:''});
  const once=m=>({...m,pokerLimitPerSpin:1});
  const death=m=>({...m,activator_target_type:'Road',activator_place:'All'});
  const count=(type,n,tag='',distinct=false,target='PlayerScore',place='All')=>({...value(type,n,target,place),bonus_target_type:'Card',bonus_target_place:'All',bonus_target_tag:tag,bonus_counting_type:'CellCount',bonus_usage_type:'addition',bonus_value_usage_type:'multiplication',pokerDistinctProfessions:distinct});
  const sum=(type,n=1,tag='')=>({...value(type,n,'PlayerScore'),bonus_target_type:'Card',bonus_target_place:'All',bonus_target_tag:tag,bonus_counting_type:'ItemMoneyValue',bonus_usage_type:'addition',bonus_value_usage_type:'multiplication'});
  const spawn=(type,newId,tag='')=>({kind:'AddItem',...event(type),target_type:'Road',target_place:tag?'All':'Near',target_item_id:'c_start_chel_1',target_count:1,item_mech:'поставить',new_item_id:newId,copied_target_type:'Road',copied_target_place:'Near',copied_target_tag:tag});
  const set=(name,mechs,descriptions,{aura,tag}={})=>{
    for(const key of levels(id(name))) {
      const s=d.items[key],latent=s.mechanics.filter(m=>m.activator_tag?.startsWith('Skill'));
      s.mechanics=[...structuredClone(mechs),...latent];s.mainValueEnabled=true;
      s.pokerAbilities=descriptions;s.pokerAbilityCount=descriptions.length;
      if(aura)s.pokerAura=aura;else delete s.pokerAura;
      if(tag&&!s.tags.includes(tag))s.tags.push(tag);
      d.text.descs[`${key}_desc`]=descriptions.join('[br]');
    }
  };
  for(const key of d.pokerProfessions)for(const variant of levels(key)) {
    const s=d.items[variant];
    if(s.pokerTier>2)continue;
    // House-granted skills remain part of the purchased house, not an innate power.
    s.mechanics=s.mechanics.filter(m=>m.activator_tag?.startsWith('Skill'));
    s.pokerAbilities=[];s.pokerAbilityCount=0;delete s.pokerAura;
    d.text.descs[`${variant}_desc`]='';
  }

  set('Гангстер',[value('BallPass',20,'Card','Near','Criminal')],['Проезд → доход соседних преступников +$20 до конца крутки.']);
  set('Маньяк',[{...death(value('ItemRemoved',40,'Card','MyPosition','','Round')),activator_place:'SameSide'}],['Смерть на его стороне → его доход +$40 до конца раунда.']);
  set('Махинатор',[once(value('BallPass',1,'Ticket'))],['Первый проезд за крутку → +1 билет.']);
  set('Меценат',[buff('BallStart',1.5,'Art')],['Начало крутки → доход творческих зрителей ×1,5 до её конца.']);
  set('Каратист',[act('BallPass',1,'',2,'OppositeCell')],['Проезд → дважды активирует противоположного зрителя.']);
  set('Тренер',[act('BallPass',2,'Sport',1,'SameSide')],['Проезд → активирует двух спортсменов своей стороны.'],{tag:'Sport'});
  set('Гонщик',[once(distance('BallPass',6))],['Первый проезд за крутку → шар проходит на 6 клеток дальше.']);
  set('Робот',[act('BallPass',1,'',1,'Near','House')],['Проезд → активирует соседний домик.'],{tag:'Science'});
  set('Куратор',[{...value('ItemActivated',40,'PlayerScore'),activator_target_type:'Road',activator_place:'Near',activator_tag:'Art'}],['Активация творческого соседа → +$40.']);
  set('Клоун',[{kind:'SetColored',...event('BallPass'),target_type:'Road',target_place:'Near',target_count:2,new_color:'Same'}],['Проезд → перекрашивает двух соседей в свой цвет.'],{tag:'Show business'});
  set('Сумасшедший',[act('BallStop',2)],['Остановка шара → активирует двух случайных зрителей.']);
  set('Священник',[count('BallStop',30,'Faith')],['Остановка шара → +$30 за каждого верующего на поле.']);
  set('Пират',[once(spawn('BallPass',id('Вор')))],['Первый проезд за крутку → ставит Вора в соседнее пустое место.'],{tag:'Driver'});
  set('Водолаз',[{...buff('BallStart',3,'','MyPosition'),my_position_req:'SideDown'}],['На нижней стороне поля его доход ×3 до конца крутки.']);
  set('Гробовщик',[{kind:'PokerDeathPayout',...death(event('ItemRemoved')),pokerFixedValue:1}],['Смерть зрителя → получает его доход.']);

  set('Киллер',[death(value('ItemRemoved',50,'Card','All','Criminal','Round'))],['Смерть зрителя → доход всех преступников +$50 до конца раунда.']);
  set('Коллекционер',[count('BallStart',35,'',true,'Card','MyPosition')],['Начало крутки → его доход +$35 за каждую разную профессию до конца крутки.']);
  set('Судья',[],['Пока на поле → штрафы эффектов поля не действуют.'],{aura:'shield'});
  set('Спортивный агент',[sum('BallStop',2,'Sport')],['Остановка шара → получает двойную сумму доходов спортсменов.'],{tag:'Sport'});
  set('Изобретатель',[act('BallStart',999,'',1,'All','House')],['Начало крутки → активирует все домики.']);
  set('Продюсер',[once(spawn('BallPass',null,'Show business'))],['Первый проезд за крутку → копирует соседа из шоу-бизнеса в пустое место.'],{tag:'Show business'});
  set('Анархист',[once({...value('BallPass',-1,'RunDirection'),target_value_type:'',value_usage:'multiplication'})],['Первый проезд за крутку → разворачивает шар.']);
  set('Иллюзионист',[{...act('BallStop',999),target_color:'Same'}],['Остановка шара → активирует всех зрителей своего цвета.']);
  set('Настоятель',[buff('BallStart',2,'Faith')],['Начало крутки → доход верующих ×2 до её конца.']);
  set('Адмирал',[act('LoopCompleted',999,'Driver',2,'SameSide')],['Каждый круг → дважды активирует водителей своей стороны.']);

  set('Крестный отец',[act('LoopCompleted',999,'Criminal'),death(value('ItemRemoved',50,'Card','All','Criminal','Round'))],['Каждый круг → активирует всех преступников.','Смерть зрителя → доход преступников +$50 до конца раунда.']);
  set('Миллиардер',[sum('BallStop'),buff('BallStart',2,'Rich')],['Остановка шара → получает сумму доходов всех зрителей.','Начало крутки → доход богачей ×2 до её конца.']);
  set('Супергерой',[buff('BallStart',2)],['Начало крутки → доход всех зрителей ×2 до её конца.','Пока на поле → штрафы эффектов поля не действуют.'],{aura:'shield'});
  set('Олимпийский чемпион',[act('BallStop',999,'Sport',2),value('LoopCompleted',50,'Card','All','Sport')],['Остановка шара → дважды активирует всех спортсменов.','Каждый круг → доход спортсменов +$50 до конца крутки.']);
  set('Космонавт',[once({kind:'PokerRewind',...event('BallPass'),pokerFixedValue:6}),act('BallStop',3,'',2)],['Первый проезд за крутку → возвращает шар на 6 клеток без расхода дистанции.','Остановка шара → три зрителя активируются дважды.']);
  set('Шоумен',[act('LoopCompleted',999,'Show business',2),count('BallStart',100,'Show business',true)],['Каждый круг → дважды активирует всех звёзд шоу-бизнеса.','Начало крутки → +$100 за каждую разную профессию шоу-бизнеса.']);
  set('Суперзлодей',[act('BallStart',999,'',2,'SameSide'),{kind:'PokerDeathPayout',...death(event('ItemRemoved')),pokerFixedValue:3}],['Начало крутки → дважды активирует зрителей своей стороны.','Смерть зрителя → получает его доход ×3.']);
  set('Чудотворец',[act('BallStop',999),buff('BallStart',3,'Faith')],['Остановка шара → активирует всех зрителей.','Начало крутки → доход верующих ×3 до её конца.']);
  set('Первооткрыватель',[distance('BallStart',12)],['Шар проходит на 12 клеток дальше.','Для условий положительных бонусов учитываются ещё 2 клетки.'],{aura:'range'});
}
