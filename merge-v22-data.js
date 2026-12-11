// V22 keeps V21's professions/recipes, but talents are paid, instance-owned awakenings.
export function mergeV22Bundle(data) {
  data.meta.engine.mergeV22 = true;
  data.meta.engine.originalComboRules = true;
  data.meta.engine.playtestEndStage = 2;
  data.meta.engine.houseUpgrades = { costStep: 2 };
  const results = new Set(data.replaceItems.map(rule => rule.replacementItem));
  const cohorts = [...new Set([...results].map(id => data.items[id].moneyValue))].sort((a,b) => a-b);
  for (const id of results) data.items[id].comboValue = (cohorts.indexOf(data.items[id].moneyValue) + 1) / 10;
  const ability = (event, effect, text, extra = {}) => ({ event, effect, text, ...extra });
  // ГД-философия тегов: у направления 3 разные механики по силе — обычный (и базовый) / необычный / редкий.
  // Механики внутри направления отличаются приёмом, а не числом; числа — доля базовых денег чела.
  const n = (b, k) => Math.max(1, Math.round(b * k));
  const pc = k => `${Math.round(k * 100)}%`;
  const families = {
    Rich: { title: 'Богачи', theme: 'Копят свои деньги', tiers: [
      { name: 'Копилка', make: b => ability('BallStart','grow',`Запуск шара → навсегда +$${n(b,.3)} себе.`,{amount:n(b,.3)}) },
      { name: 'Круг богатых', make: b => ability('LoopCompleted','grow',`Завершение круга → навсегда +$${n(b,.12)} себе за каждого [Rich] на поле.`,{amount:n(b,.12),perTag:'Rich'}) },
      { name: 'Сложный процент', make: () => ability('RunnersStopped','grow',`Шар остановился → навсегда +${pc(.15)} своих денег.`,{pct:.15}) },
    ]},
    Criminal: { title:'Преступники', theme:'Забирают чужие деньги себе', tiers:[
      { name: 'Карманник', make: b => ability('BallPass','steal',`Проезд шара по этому персонажу → забирает себе $${n(b,.3)} у самого богатого соседа и сразу приносит украденное.`,{amount:n(b,.3),near:true,selfPass:true,cash:true}) },
      { name: 'Наводчик', make: b => ability('LoopCompleted','steal',`Завершение круга → забирает себе ${pc(.2)} денег самого богатого другого персонажа и сразу приносит украденное.`,{pct:.2,cash:true}) },
      { name: 'Рэкет', make: () => ability('RunnersStopped','steal',`Шар остановился → забирает себе ${pc(.1)} денег всех других персонажей и сразу приносит украденное.`,{pct:.1,count:'all',cash:true}) },
    ]},
    Lawyer:{title:'Закон',theme:'Зарабатывают на преступниках',tiers:[
      { name: 'Штраф', make: () => ability('BallPass','pay','Шар проехал по соседнему [Criminal] → приносит треть своих денег.',{share:.35,actorTag:'Criminal',actorNear:true}) },
      { name: 'Розыск', make: b => ability('BallStart','grow',`Запуск шара → навсегда +$${n(b,.12)} себе за каждого [Criminal] на поле.`,{amount:n(b,.12),perTag:'Criminal'}) },
      { name: 'Облава', make: () => ability('BallStop','pay','Шар остановился на [Criminal] → приносит деньги всех [Criminal] на поле.',{share:1,actorTag:'Criminal',payFrom:'targets',allyTag:'Criminal',count:'all'}) },
    ]},
    Sport:{title:'Спорт',theme:'Тренируют команду и дают пас',tiers:[
      { name: 'Тренировка', make: b => ability('LoopCompleted','train',`Завершение круга → навсегда +$${n(b,.3)} случайному другому [Sport].`,{amount:n(b,.3),allyTag:'Sport',others:true}) },
      { name: 'Пас', make: () => ability('LoopCompleted','activate','Завершение круга → случайный другой [Sport] срабатывает ещё раз.',{count:1,allyTag:'Sport'}) },
      { name: 'Финальный свисток', make: () => ability('RunnersStopped','activate','Шар остановился → все другие [Sport] срабатывают ещё раз.',{count:'all',allyTag:'Sport'}) },
    ]},
    Food:{title:'Еда',theme:'Кормят самых бедных',tiers:[
      { name: 'Обед', make: b => ability('BallStart','train',`Запуск шара → навсегда +$${n(b,.5)} самому бедному персонажу.`,{amount:n(b,.5),count:1}) },
      { name: 'Добавка', make: () => ability('LoopCompleted','raise','Завершение круга → самый бедный персонаж навсегда получает 60% денег этого персонажа.',{share:.6,count:1}) },
      { name: 'Банкет', make: b => ability('BallStart','train',`Запуск шара → навсегда +$${n(b,.06)} всем, кто беднее этого персонажа.`,{amount:n(b,.06),poorer:true,count:'all'}) },
    ]},
    Science:{title:'Знания и техника',theme:'Повторяют активации',tiers:[
      { name: 'Опыт', make: () => ability('BallStart','activate','Запуск шара → случайный другой персонаж срабатывает ещё раз.',{count:1}) },
      { name: 'Расчёт', make: () => ability('LoopCompleted','activate','Завершение круга → самый богатый другой персонаж срабатывает ещё раз.',{count:1,order:'rich'}) },
      { name: 'Резонанс', make: () => ability('RunnersStopped','activate','Шар остановился → все другие персонажи этого цвета срабатывают ещё раз.',{count:'all',sameColor:true}) },
    ]},
    Art:{title:'Искусство',theme:'Красят поле и играют на цветах',tiers:[
      { name: 'Мазок', make: () => ability('BallStart','recolor','Запуск шара → перекрашивает соседей в свой цвет.',{count:'all',near:true,otherColor:true}) },
      { name: 'Палитра', make: () => ability('LoopCompleted','pay','Завершение круга → приносит треть своих денег за каждый цвет на поле.',{share:.35,perColor:true}) },
      { name: 'Школа', make: b => ability('RunnersStopped','train',`Шар остановился → навсегда +$${n(b,.06)} всем персонажам этого цвета.`,{amount:n(b,.06),sameColor:true,count:'all'}) },
    ]},
    'Show business':{title:'Шоу-бизнес',theme:'Зарабатывают на публике',tiers:[
      { name: 'Афиша', make: b => ability('LoopCompleted','grow',`Завершение круга → навсегда +$${n(b,.08)} себе за каждого [Show business] на поле.`,{amount:n(b,.08),perTag:'Show business'}) },
      { name: 'Публика', make: () => ability('BallPass','pay','Проезд шара по этому персонажу → приносит треть своих денег за каждого соседа.',{share:.35,perNear:true,selfPass:true}) },
      { name: 'Бенефис', make: () => ability('RunnersStopped','pay','Шар остановился → приносит деньги всех [Show business] на поле ×1,5.',{share:1.5,payFrom:'targets',allyTag:'Show business',count:'all'}) },
    ]},
    Faith:{title:'Вера',theme:'Поддерживают всё поле',tiers:[
      { name: 'Благословение', make: b => ability('LoopCompleted','train',`Завершение круга → навсегда +$${n(b,.3)} двум случайным персонажам.`,{amount:n(b,.3),count:2,random:true}) },
      { name: 'Проповедь', make: b => ability('BallStart','train',`Запуск шара → навсегда +$${n(b,.08)} всем персонажам.`,{amount:n(b,.08),count:'all'}) },
      { name: 'Отпевание', make: () => ability('ItemRemoved','pay','С поля убрали персонажа → приносит его деньги ×5.',{share:5,payFrom:'removed'}) },
    ]},
    Driver:{title:'Движение',theme:'Зарабатывают в пути',tiers:[
      { name: 'Попутка', make: () => ability('BallPass','pay','Проезд шара по этому персонажу → приносит половину своих денег ещё раз.',{share:.5,selfPass:true}) },
      { name: 'Колонна', make: () => ability('LoopCompleted','pay','Завершение круга → приносит деньги всех [Driver] на поле.',{share:1,payFrom:'targets',allyTag:'Driver',count:'all'}) },
      { name: 'Разгон', make: () => ability('LoopCompleted','pay','Завершение круга → приносит половину своих денег за каждый круг этого раунда.',{share:.5,perLoop:true}) },
    ]},
    Care:{title:'Помощь',theme:'Помогают соседям',tiers:[
      { name: 'Забота', make: b => ability('BallStart','train',`Запуск шара → навсегда +$${n(b,.5)} случайному соседу.`,{amount:n(b,.5),count:1,near:true}) },
      { name: 'Опека', make: () => ability('LoopCompleted','train',`Завершение круга → навсегда +${pc(.2)} своих денег каждому соседу.`,{pct:.2,count:'all',near:true}) },
      { name: 'Поддержка', make: () => ability('BallPass','activate','Шар проехал по соседу → сосед срабатывает ещё раз.',{fromActor:true,actorNear:true}) },
    ]},
  };
  const tierOf = s => s.rarity === 'Rare' ? 2 : s.rarity === 'Uncommon' ? 1 : 0;
  const aliases = {};
  const link = (family, tags) => tags.split('|').forEach(tag => aliases[tag] = family);
  link('Rich','Rich|Finance|Accountant|Billionaire|Collector|Patron|Businessman|Lobbyist|Debtor');
  link('Criminal','Criminal|Robber|Godfather|Pirate|Killer|Villain|Prostitute|Maniac|Gambler|Swindler|Thief|Hustler|Gangster|CorruptCop|Prisoner');
  link('Lawyer','Lawyer|Police|Guard|Judge|Advokat|Hero|Military|Bouncer');
  link('Sport','Sport|Serf|Biker|PE|Fan|Muscle|Racer|Agent|Fitness|Soccer|Basketball|Cheerleader|Coach|Karate|Swimmer');
  link('Food','Food|Farmer|Cook|Chief|Waiter');
  link('Science','Teacher|Robot|Spaceman|Science|Student|Mechanic|Builder|Miner');
  link('Art','Art|Drawer|Music|Musician|Painter|Rock|Dancer|Photographer|Dressmaker|Hairdresser');
  link('Show business','Show business|Producer|Clown|Model|Magician|Actor');
  link('Faith','Faith|Priest|Monk|Undertaker|Oldman');
  link('Driver','Driver|Truck|Courier|Pilot|Taxi|Sailor|Diver|Guide|Beach');
  link('Care','Man|Woman|Nurse|Bum|Crazy|Fireman|Psychologist|Cleaner|Hippie');
  const specific = new Set(Object.keys(aliases).filter(t => !['Man','Woman',...Object.keys(families),'Music','Beach'].includes(t)));
  const priority = ['Rich','Lawyer','Criminal','Sport','Food','Show business','Art','Faith','Driver'];
  const iconText = text => text.replace(/\[([^\]]+)\]/g, (_,tag) => data.tagIcons[tag] ? `[img width=32]${data.tagIcons[tag].image}[/img]` : tag);
  const cards = Object.values(data.items).filter(s => s.type === 'Card' && s.id !== 'c_start_chel_1');
  for (const s of cards) {
    if(s.rarity==='Uniq')continue;
    const tag = s.tags.find(t=>specific.has(t)) || priority.find(t=>s.tags.includes(t)) || s.tags.find(t=>aliases[t]) || 'Man';
    const family=aliases[tag] || 'Care';
    const tier=tierOf(s), rule=families[family].tiers[tier];
    const a=rule.make(s.moneyValue);
    a.tag=tag; a.family=family; a.tier=tier; a.name=rule.name; a.text=iconText(a.text);
    s.awakeningAbility=a;
    delete s.innateAbility;
    s.mechanics=[];data.text.descs[`${s.key||s.id}_desc`]='';
  }
  for(const s of Object.values(data.items).filter(s=>s.grantedAbility))
    data.text.descs[`${s.id}_desc`] += '[br]Талант работает у пробуждённых и уникальных персонажей.';
  data.awakening={baseCost:3,increment:2,perShop:2,aliases,
    families:Object.fromEntries(Object.entries(families).map(([k,f])=>[k,{title:f.title,theme:f.theme,tiers:f.tiers.map(t=>t.name)}]))};
  data.sprints.main_sprint.quota=[
    140, 400, 950, 1250, 1750, 2400,
    3750, 5500, 7800, 10800, 15300, 21500,
    23500, 25400, 29200, 32000, 37600, 46000,
  ];
  return data;
}
