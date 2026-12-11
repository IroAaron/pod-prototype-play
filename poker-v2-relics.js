// Audience relic ideas, adapted to Poker's types, merges and three turns.
// These IDs and the replacement reward pool belong exclusively to Poker v2.
export const POKER_RELICS = Object.freeze([
  ['clip','Запасная обойма','🔫','Перед каждым ходом +1 выстрел.'],
  ['lamp','Лампочка','💡','Условия положительных бонусов проверяются на 1 клетку дальше.'],
  ['foil','Фольга','🛡','Штрафы поля к доходу и дальности вдвое слабее.'],
  ['mirror','Копирка','🪞','Выплаты зрителя +25%, если на поле есть ещё один той же профессии.'],
  ['pin','Булавка','📌','Выплаты зрителя с двумя соседями +25%. Силуэты не считаются.'],
  ['horseshoe','Подкова','🧲','Выплаты зрителей в углах +30%.'],
  ['metronome','Метроном','🎵','Выплаты от повторных активаций челиками и домиками +25%.'],
  ['inheritance','Наследство','📜','При мерже накопленный постоянный рост переходит новому челику. Временные усиления не переносятся.'],
  ['spring','Пружина','🌀','Первый полный круг за крутку → шар проходит ещё 4 клетки.'],
  ['encore','Билет на бис','🎫','Остановка шара → самый доходный зритель активируется ещё раз.'],
  ['knife','Охотничий нож','🔪','Первое убийство выстрелом за ход → получите два дохода жертвы.'],
  ['toolbox','Ящик инструментов','🧰','Запуск шара → два случайных домика активируются ещё раз.'],
]);
export const pokerRelicId=key=>key==='inheritance'?'a_inheritance':`a_poker2_${key}`;
export function applyPokerRelics(d) {
  const template=d.items.a_inheritance;
  for(const [key,name,icon,desc] of POKER_RELICS) {
    const id=pokerRelicId(key),mechanics=[];
    if(key==='spring')mechanics.push({kind:'AddValue',activator_type:'LoopCompleted',target_type:'RunRemained',target_count:999,value_usage:'addition',pokerFixedValue:4,pokerLimitPerSpin:1,chance:1});
    if(key==='knife')mechanics.push({kind:'PokerDeathPayout',activator_type:'ItemRemoved',activator_target_type:'Card',target_type:'PlayerScore',pokerFixedValue:2,pokerLimitPerSpin:1,chance:1});
    if(key==='encore')mechanics.push({kind:'PokerEncore',activator_type:'BallStop',target_type:'Card',target_place:'All',target_count:1,activation_count:1,pokerLimitPerSpin:1,chance:1});
    if(key==='toolbox')mechanics.push({kind:'Activate',activator_type:'BallStart',target_type:'House',target_place:'All',target_count:2,activation_count:1,chance:1});
    d.items[id]={...structuredClone(template),id,key:id,valueMin:0,valueMax:0,pokerRelic:key,pokerIcon:icon,mechanics};
    d.text.names[id]=name;d.text.descs[`${id}_desc`]=desc;
  }
  d.decks.artefact_deck.settings=POKER_RELICS.map(([key])=>pokerRelicId(key));
  d.pokerRelics=POKER_RELICS.map(([key])=>pokerRelicId(key));
}
