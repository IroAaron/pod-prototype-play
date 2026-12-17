import { pokerBundle } from './poker-data.js?v=2a20add2ae';
import { applyPokerPowers } from './poker-v2-powers.js?v=2a20add2ae';
import { POKER_BONUS_POOLS } from './poker-bonuses.js?v=2a20add2ae';
import { applyPokerRelics } from './poker-v2-relics.js?v=2a20add2ae';

// Poker v2 owns its recipe graph. No source sheet or archived bundle is changed.
export function pokerV2Bundle(source) {
  const d = pokerBundle(source);
  d.meta.engine.poker.version = 2;
  d.meta.engine.noSelfActivation = true;
  d.meta.engine.bonusCells={count:[2,2,3],pools:structuredClone(POKER_BONUS_POOLS)};
  const originals = Object.entries(d.items).filter(([key,s]) => key === s.id && s.type === 'Card' && s.id.endsWith('_1'));
  const names = new Map(originals.map(([,s]) => [d.text.names[s.id],s.id]));
  const id = name => { const result = names.get(name); if (!result) throw new Error(`Poker v2: unknown profession ${name}`); return result; };
  names.set('Мошенник', 'c_start_bandit_3_1');
  names.set('Махинатор', 'c_chel_loss_value_near_rich_and_add_value_self_1');
  d.text.names[id('Махинатор')] = 'Махинатор';
  const add = (key, name, like, tags) => {
    key += '_1';
    const template = d.items[id(like)];
    d.items[key] = { ...structuredClone(template), id:key, key, tags, mechanics:[], moneyValue:80, pokerTier:4 };
    names.set(name,key); d.text.names[key] = name;
  };
  add('c_poker2_inventor','Изобретатель','Ученый',['Man','Science','Mechanic']);
  add('c_poker2_curator','Куратор','Коллекционер',['Woman','Art','Collector']);
  add('c_poker2_anarchist','Анархист','Суперзлодей',['Man','Criminal']);
  add('c_poker2_illusionist','Иллюзионист','Фокусник',['Man','Show business','Magician']);
  add('c_poker2_abbot','Настоятель','Священник',['Man','Faith']);
  add('c_poker2_admiral','Адмирал','Пират',['Woman','Driver','Beach']);
  add('c_poker2_champion','Олимпийский чемпион','Чемпион ринга',['Man','Sport']);
  add('c_poker2_showman','Шоумен','Режиссёр',['Man','Show business','Music','Art']);
  add('c_poker2_wonderworker','Чудотворец','Гуру',['Man','Faith']);
  add('c_poker2_explorer','Первооткрыватель','Космический капитан',['Woman','Driver','Beach']);
  const tiers = [
    ['Вор','Должник','Брокер','Лоббист','Аферист','Вышибала','Проститутка','Заключенный','Учитель','Медсестра','Дальнобойщик','Таксист','Байкер','Курьер','Автомеханик','Строитель','Музыкант','Рисовальщик','Парикмахер','Швея','Физкультурник','Качок','Болельщик','Фермер','Повар','Официант','Уборщик','Шахтер','Серфингист','Бездомный','Охранник','Полицейский','Адвокат','Бухгалтер','Студент'],
    ['Грабитель','Мошенник','Игрок','Бизнесмен','Военный','Продажный коп','Фитнес-тренер','Черлидер','Футболист','Баскетболист','Пилот','Ученый','Танцор диско','Художник','Фотомодель','Рок музыкант','Актер','Фотограф','Фокусник','Хиппи','Психолог','Шеф','Монах','Гид','Моряк','Пловец','Пожарный','Старик'],
    ['Гангстер','Маньяк','Махинатор','Меценат','Каратист','Тренер','Гонщик','Робот','Куратор','Клоун','Сумасшедший','Священник','Пират','Водолаз','Гробовщик'],
    ['Киллер','Коллекционер','Судья','Спортивный агент','Изобретатель','Продюсер','Анархист','Иллюзионист','Настоятель','Адмирал'],
    ['Крестный отец','Миллиардер','Супергерой','Олимпийский чемпион','Космонавт','Шоумен','Суперзлодей','Чудотворец','Первооткрыватель'],
  ];
  const assigned = new Map(tiers.flatMap((list,k)=>list.map(n=>[id(n),k+1])));
  const family = value => value.replace(/_[123]$/, '_1');
  for (const [key,s] of Object.entries(d.items)) {
    if(s.type !== 'Card') continue;
    const tier = assigned.get(family(s.id));
    if (!tier) continue;
    s.pokerTier = tier;
    s.rarity = tier === 1 ? 'Common' : tier === 2 ? 'Uncommon' : tier === 5 ? 'Uniq' : 'Rare';
    // Tier controls income; innate abilities are assigned separately below.
    if (!s.id.endsWith('_1')) continue;
    s.moneyValue = tier === 1 ? Math.max(6,s.moneyValue) : [0,0,22,60,150,330][tier];
  }
  const recipes = [
    ['Вор','Аферист','Грабитель'],['Заключенный','Грабитель','Гангстер'],['Байкер','Грабитель','Маньяк'],['Аферист','Должник','Мошенник'],['Мошенник','Брокер','Махинатор'],['Гангстер','Маньяк','Киллер'],['Киллер','Махинатор','Крестный отец'],
    ['Должник','Брокер','Игрок'],['Лоббист','Брокер','Бизнесмен'],['Игрок','Бухгалтер','Меценат'],['Меценат','Бизнесмен','Коллекционер'],['Художник','Куратор','Коллекционер'],['Коллекционер','Лоббист','Миллиардер'],
    ['Проститутка','Лоббист','Охранник'],['Охранник','Вышибала','Военный'],['Полицейский','Охранник','Продажный коп'],['Продажный коп','Адвокат','Каратист'],['Каратист','Военный','Судья'],['Судья','Психолог','Супергерой'],
    ['Физкультурник','Качок','Фитнес-тренер'],['Болельщик','Музыкант','Черлидер'],['Футболист','Черлидер','Тренер'],['Баскетболист','Болельщик','Тренер'],['Тренер','Фитнес-тренер','Спортивный агент'],['Спортивный агент','Гонщик','Олимпийский чемпион'],
    ['Дальнобойщик','Таксист','Пилот'],['Пилот','Автомеханик','Гонщик'],['Студент','Учитель','Ученый'],['Ученый','Шахтер','Робот'],['Строитель','Автомеханик','Пожарный'],['Робот','Пожарный','Изобретатель'],['Изобретатель','Пилот','Космонавт'],
    ['Проститутка','Музыкант','Танцор диско'],['Швея','Парикмахер','Фотомодель'],['Рисовальщик','Парикмахер','Художник'],['Музыкант','Физкультурник','Рок музыкант'],['Фотомодель','Учитель','Фотограф'],['Актер','Студент','Фокусник'],['Художник','Фотограф','Куратор'],['Танцор диско','Фокусник','Клоун'],['Рок музыкант','Фотомодель','Продюсер'],['Актер','Фотограф','Продюсер'],['Продюсер','Клоун','Шоумен'],
    ['Вор','Вышибала','Бездомный'],['Серфингист','Бездомный','Хиппи'],['Медсестра','Учитель','Психолог'],['Хиппи','Психолог','Сумасшедший'],['Сумасшедший','Гангстер','Анархист'],['Фокусник','Хиппи','Иллюзионист'],['Анархист','Иллюзионист','Суперзлодей'],
    ['Повар','Официант','Шеф'],['Фермер','Уборщик','Монах'],['Монах','Медсестра','Священник'],['Медсестра','Старик','Гробовщик'],['Священник','Шеф','Настоятель'],['Настоятель','Гробовщик','Чудотворец'],
    ['Таксист','Курьер','Гид'],['Пловец','Курьер','Моряк'],['Гид','Моряк','Пират'],['Шахтер','Серфингист','Водолаз'],['Пловец','Фитнес-тренер','Водолаз'],['Пират','Водолаз','Адмирал'],['Адмирал','Гонщик','Первооткрыватель'],
  ];
  // Every family level accepts every level of its catalyst, as in v18.
  d.replaceItems = d.replaceItems.filter(r=>d.items[r.itemToReplace]?.type !== 'Card' &&
    !r.conditionItems.some(k=>k.startsWith('c_start_chel')));
  const levels = root => [root,root.replace(/_1$/,'_2'),root.replace(/_1$/,'_3')].filter(k=>d.items[k]);
  for(const [a,b,z] of recipes) for(const from of levels(id(a))) {
    const suffix = from.match(/_[123]$/)?.[0];
    const to = d.items[id(z).replace(/_1$/,suffix || '_1')]?.id || id(z);
    d.replaceItems.push({itemToReplace:from,replacementItem:to,conditionItems:levels(id(b)),conditionTerm:'Near',conditionNum:1,conditionNums:[1,1,1]});
  }
  d.pokerRecipes = recipes.map(([a,b,z])=>({a:id(a),b:id(b),z:id(z)}));
  d.pokerProfessions = [...assigned.keys()];
  // No automatic timers may skip the new chain, and T5 never transforms again.
  d.replaceOnTrigger = d.replaceOnTrigger.filter(r=>!r.itemToReplace.startsWith('c_start_chel') && (r.onBallStop || !assigned.has(family(r.itemToReplace))));
  const event = type => ({activator_type:type, activator_target_type:type==='BallPass'?'Road':'', activator_place:type==='BallPass'?'MyPosition':'', chance:1});
  const activate = (type,count=3,tag='',times=1,place='All') => ({kind:'Activate',...event(type),target_type:'Card',target_place:place,target_tag:tag,target_count:count,activation_count:times});
  const buff = (type,value=1.5,tag='',place='All') => ({kind:'AddValue',...event(type),target_type:'Card',target_place:place,target_tag:tag,target_count:999,target_value_type:'MoneyValue',value_usage:'multiplication',duration_type:'Spin',duration:1,pokerFixedValue:value});
  applyPokerPowers(d,id,levels);
  // Themed probability pools cover every T1–T3 profession. Other themes still
  // have a small chance: the shop can reveal a bridge rather than only repeats.
  const themes = [
    ['Criminal','Robber','Thief','Bouncer','Prisoner','Hustler'],['Rich','Finance','Broker','Accountant','Debtor','Lobbyist','Miner'],['Lawyer','Guard','Police','Military','Advokat'],['Sport','Coach','PE','Muscle','Fan'],['Driver','Mechanic','Courier','Beach'],['Art','Music','Show business','Hairdresser','Dressmaker'],['Science','Student','Teacher','Nurse','Psychologist','Builder'],['Food','Farmer','Faith','Cleaner','Oldman','Undertaker'],
  ];
  const themeNames=['Тёмные дела','Большие деньги','На страже','Спорт','В пути','Сцена и искусство','Новые открытия','Дело жизни'];
  const templatePack=Object.values(d.packs).find(p=>p.id.startsWith('shop_card'));
  const templateDeck=d.decks[templatePack.fillSources[0]],newPacks=[];
  for(let t=1;t<=3;t++) for(let i=0;i<themes.length;i++) {
    const packId=`shop_card_poker2_${i}_t${t}`,deckId=`shop_deck_card_poker2_${i}_t${t}`,theme=themes[i];
    const themed=k=>d.items[k].tags.some(tag=>theme.includes(tag));
    const pool=[...assigned].filter(([,tier])=>tier===t).map(([k])=>k).sort((a,b)=>Number(themed(b))-Number(themed(a)));
    d.decks[deckId]={...structuredClone(templateDeck),id:deckId,settings:pool,weights:Object.fromEntries(pool.map(k=>[k,themed(k)?16:2]))};
    d.packs[packId]={...structuredClone(templatePack),id:packId,cost:3,pokerTitle:`${themeNames[i]} · T${t}`,fillSources:[deckId],fillCount:[3],fillUseWeights:[true],fillAllowDuplicates:[false]};
    newPacks.push(packId);
  }
  for(const shop of Object.values(d.shops))shop.packsInShop=[...newPacks];
  d.meta.engine.packTiers={weights:Array.from({length:18},(_,i)=>i<2?[1,0,0,0]:i<5?[.65,1,0,0]:i<9?[.4,1,.55,0]:i<13?[.25,.8,1,0]:[.2,.5,1.2,0])};
  for(const s of Object.values(d.items)) if(s.type==='House') {
    if(s.id==='h_v10_sauna') {
      for(const m of s.mechanics) {delete m.pokerProfession;m.duration_type='PokerRound';m.duration=1;}
      d.text.descs[`${s.id}_desc`]='Полный круг → всем Вышибалам и Грабителям на поле +${ValueOrRange2} к доходу до конца раунда.';
    }
    const power=s.rarity==='Rare'?1.6:s.rarity==='Uncommon'?1.2:1;
    s.pokerV2House=true;
    for(const m of s.mechanics) {
      if(m.kind==='AddValue') m.pokerPower=power;
      if(m.kind==='AddValue'&&m.pokerProfession&&!m.duration_type&&(m.value_usage||s.usage)==='multiplication')m.pokerOncePerSpin=true;
      if(m.kind==='Activate') {
        const old=m.activation_count||1;
        m.activation_count=Math.max(1,Math.round(old*power));
        if(m.activation_count!==old) {
          const key=`${s.id}_desc`,desc=d.text.descs[key]||'';
          d.text.descs[key]=desc.includes(`${old} раз`)?desc.replace(`${old} раз`,`${m.activation_count} раз`):desc.replace(/Активирует/i,`${m.activation_count===2?'Дважды':'Трижды'} активирует`);
        }
      }
    }
    const descKey=`${s.id}_desc`;
    if(d.text.descs[descKey]) {
      d.text.descs[descKey]=d.text.descs[descKey].replace(/удваивает\s*\$\s*(.*?)\s*навсегда/gi,'умножает доход $1 на {ValueOrRange2} навсегда')
        .replace(/\d+(?:[.,]\d+)?% от сч[её]та/g,'{ValueBonusPercent}% от счёта')
        .replace(/(?:двум|двух|трём|трем|трёх|трех)\s+всем/gi,'всем');
      if(s.mechanics.some(m=>m.pokerProfession))d.text.descs[descKey]=d.text.descs[descKey].replace(/^Соседнему\s/,'Всем ');
      if(s.mechanics.some(m=>m.pokerOncePerSpin))d.text.descs[descKey]+='[br]Постоянное умножение — раз за крутку.';
    }
    if(s.rarity==='Rare'&&!s.mechanics.some(m=>['AddValue','Activate'].includes(m.kind))) {
      const trigger=s.mechanics.find(m=>['AddTag','SetColored'].includes(m.kind));
      if(trigger) {
        s.mechanics.push({...structuredClone(trigger),kind:'Activate',target_type:'Card',target_count:1,activation_count:1});
        d.text.descs[`${s.id}_desc`]=(d.text.descs[`${s.id}_desc`]||'')+'[br]При срабатывании также активирует подходящего зрителя.';
      }
    }
    if(power>1) {s.pokerPower=power;}
  }
  // Event guests are engines, not flat money sources. Their effects work for any deck.
  const eventDecks = new Set(Object.values(d.rounds).map(r=>r.tempDeck).filter(Boolean));
  const guestPowers=[
    [[activate('LoopCompleted',3)],'Каждый круг → активирует трёх зрителей.'],
    [[buff('BallStart',1.5)],'Запуск шара → доход всех зрителей +50% до конца крутки.'],
    [[activate('BallStop',3,'',2)],'Остановка шара → три зрителя активируются дважды.'],
    [[{kind:'AddValue',...event('BallStart'),target_type:'RunRemained',target_count:999,value_usage:'addition',pokerFixedValue:6}],'Шар проходит на 6 клеток дальше.'],
  ];
  const guestAuras={Свидетель:'witness',Водонос:'shield','Последняя выжившая':'shield',Напарник:'shield',Гримёрша:'range','Художник комиксов':'range',Пришелец:'range',Проповедница:'range',Ковбой:'shot',Арбитр:'shot',Рефери:'shot','Маньяк в маске':'shot','Доктор Хаос':'shot'};
  const auraDesc={witness:'За каждый действующий штраф на своей стороне → доход всех зрителей на поле +$1. Пока штраф действует.',shield:'Пока на поле → штрафы поля не действуют.',range:'Для условий положительных бонусов учитываются ещё 2 клетки. Не складывается.',shot:'Перед стрельбой → +1 выстрел, если на поле. Не складывается.'};
  d.pokerGuests=[];
  for(const deckId of eventDecks) {
    const deck=d.decks[deckId]; if(!deck)continue;
    const guests=[...new Set(deck.settings.map(family))].filter(k=>d.items[k] && !assigned.has(k));
    for(let k=0;k<guests.length;k++) {
      const key=guests[k], [mechanics,desc]=guestPowers[k%guestPowers.length];
      for(const variant of levels(key)) {
        const s=d.items[variant];s.moneyValue=0;s.valueMin=s.valueMax=1;s.mainValueEnabled=true;s.mechanics=structuredClone(mechanics);s.pokerGuest=true;
        const aura=guestAuras[d.text.names[key]];
        if(aura){s.pokerAura=aura;s.mechanics=[];}
        d.text.descs[`${variant}_desc`]=aura?auraDesc[aura]:desc;
      }
      d.pokerGuests.push(key);
    }
  }
  applyPokerRelics(d);
  for(const s of Object.values(d.items)) for(const m of s.mechanics) {
    if(m.kind==='Activate' && ['Card','House'].includes(m.target_type)) m.pokerFullActivation=true;
    if(m.bonus_counting_type==='ItemMoneyValue')m.pokerFullIncome=true;
  }
  return d;
}
