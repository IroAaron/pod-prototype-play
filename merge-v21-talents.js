// Houses grant talents; the profession owns and executes each received ability.
export function configureMergeTalents(data, resolve) {
  const tagImage = tag => `[img width=32]${data.tagIcons[tag].image}[/img]`;
  const iconText = text => {
    const terms = [
      [/«Богач(?:ами|ам|ей|у|а|и)?»/g, 'Rich'], [/«Криминал(?:ами|ам|ов|ом|а|у|ы|е)?»/g, 'Criminal'],
      [/с тегом «Еда»/g, 'Food'], [/с тегом «Искусство»/g, 'Art'],
      [/с тегом «Вера»/g, 'Faith'], [/с тегом «Закон»/g, 'Lawyer'],
      [/с тегом «Шоу-бизнес»/g, 'Show business'],
      [/мужчина|мужчину/g, 'Man'], [/спортсмен(?:ами|ам|ов|ом|а|у|ы|е)?/g, 'Sport'],
    ];
    for (const [pattern, tag] of terms) text = text.replace(pattern, tagImage(tag));
    return text;
  };
  const talent = (event, effect, text, extra = {}) => ({ event, effect, text, estimate: 1, ...extra });
  const grow = (event, amount, text, extra = {}) => talent(event, 'grow', text, { amount, ...extra });
  const pay = (event, share, text, extra = {}) => talent(event, 'pay', text, { share, ...extra });
  const help = (event, count, text, extra = {}) => talent(event, 'activate', text, { count, ...extra });
  const train = (event, amount, text, extra = {}) => talent(event, 'train', text, { amount, count: 1, ...extra });
  const houses = [
    grow('LoopCompleted', 2, 'Завершение круга → навсегда +$2 себе.'),
    train('BallStart', 2, 'Запуск шара → навсегда +$2 двум самым бедным персонажам.', { count: 2 }),
    pay('LoopCompleted', .5, 'Завершение круга → приносит половину своих денег за каждого персонажа с тегом «Еда» на поле.', { perTag: 'Food' }),
    grow('BallStart', 3, 'Запуск шара → навсегда +$3 себе.'),
    pay('BallPass', .5, 'Шар проехал по «Криминалу» → приносит половину своих денег.', { actorTag: 'Criminal' }),
    help('LoopCompleted', 2, 'Завершение круга → ещё раз срабатывают 2 случайных [allies].', { allyNames: ['Болельщик'] }),
    train('RunnersStopped', 4, 'Крутка закончилась → навсегда +$4 случайному персонажу с тегом «Искусство».', { allyTag: 'Art' }),
    grow('LoopCompleted', 2, 'Завершение круга → навсегда +$2 себе за каждого спортсмена на поле.', { perTag: 'Sport', estimate: 2 }),
    help('LoopCompleted', 1, 'Завершение круга → ещё раз срабатывает случайный спортсмен.', { allyTag: 'Sport' }),
    help('BallPass', 1, 'Шар проехал по этому персонажу → ещё раз срабатывает случайный другой персонаж его цвета.', { selfPass: true, sameColor: true }),
    pay('BallStart', .5, 'Запуск шара → приносит половину своих денег за каждый домик на поле.', { perHouse: true }),
    grow('RunnersStopped', 3, 'Крутка закончилась → навсегда +$3 себе за каждого «Богача» на поле.', { perTag: 'Rich', estimate: 2 }),
    train('LoopCompleted', 2, 'Завершение круга → навсегда +$2 всем персонажам с тегом «Вера».', { allyTag: 'Faith', count: 'all' }),
    pay('ItemRemoved', 1, 'С поля убрали персонажа → приносит свои деньги.'),
    train('BallPass', 1, 'Проезд шара по этому персонажу → навсегда +$1 случайному «Криминалу».', { selfPass: true, allyTag: 'Criminal' }),
    grow('LoopCompleted', 2, 'Завершение круга → навсегда +$2 себе за каждый цвет персонажей на поле.', { perColor: true, estimate: 2 }),
    train('BallStart', 2, 'Запуск шара → навсегда +$2 двум соседним персонажам.', { near: true, count: 2 }),
    help('RunnersStopped', 2, 'Крутка закончилась → ещё раз срабатывают два случайных персонажа.'),
    grow('LoopCompleted', 5, 'Завершение круга → навсегда +$5 себе.'),
    help('RunnersStopped', 1, 'Крутка закончилась → ещё раз срабатывает случайный мужчина.', { allyTag: 'Man' }),
    grow('ItemRemoved', 3, 'С поля убрали персонажа → навсегда +$3 себе.'),
    train('LoopCompleted', 2, 'Завершение круга → навсегда +$2 случайному персонажу с тегом «Еда».', { allyTag: 'Food' }),
    help('BallPass', 1, 'Шар проехал по «Криминалу» → ещё раз срабатывает случайный другой [allies].', { actorTag: 'Criminal', allyNames: ['Военный', 'Пожарный', 'Вышибала', 'Полицейский'] }),
  ];
  const resolveAllies = a => {
    if (a.allyNames) { a.allyIds = a.allyNames.map(resolve); delete a.allyNames; }
    if (a.then) resolveAllies(a.then);
    return a;
  };
  const describe = a => iconText(a.text).replace(/\[allies\]/g, () => a.allyIds.map(id => `[img width=40]res://roulette_interface/pod-mini characters/${data.items[id].sprite}[/img]`).join(' '));
  data.mergeV21.houseIds.forEach((id, i) => {
    const s = data.items[id];
    s.grantedAbility = { targets: s.grantedAbility.targets, ...resolveAllies(houses[i]) };
    s.rarity = houses[i].effect === 'activate' ? 'Uncommon' : 'Common';
    s.shopCost = [2,3,3,2,3,2,3,3,3,3,3,3,3,2,3,3,2,3,3,3,2,2,3][i];
    data.text.descs[`${id}_desc`] = describe(s.grantedAbility);
  });
  // Early shops only draw the common pool. Repeat activations enter with Uncommon.
  const common = data.mergeV21.houseIds.filter(id => data.items[id].rarity === 'Common');
  const uncommon = data.mergeV21.houseIds.filter(id => data.items[id].rarity === 'Uncommon');
  for (const [id, deck] of Object.entries(data.decks)) if (id.startsWith('shop_deck_houses') && deck.settings.length) {
    deck.settings = /uncommon/.test(id) ? [...uncommon] : /rare/.test(id) ? [] : [...common];
  }
  for (const shop of Object.values(data.shops)) if (shop.housesInShop.length && shop.id !== 'shop_lvl_1_4') shop.housesInShop = ['shop_houses_common_uncommon'];
  const innate = {
    'Футболист': pay('LoopCompleted', .5, 'Завершение круга → приносит половину своих денег за каждого спортсмена на поле.', { perTag: 'Sport' }),
    'Клоун': train('BallStart', 3, 'Запуск шара → навсегда +$3 двум случайным персонажам и +$2 себе.', { count: 2, then: { effect: 'grow', amount: 2 } }),
    'Крестный отец': train('LoopCompleted', 3, 'Завершение круга → всем «Криминалам» +$3 навсегда. Один случайный другой «Криминал» срабатывает ещё раз.', { allyTag: 'Criminal', count: 'all', then: { effect: 'activate', allyTag: 'Criminal', count: 1 } }),
    'Миллиардер': pay('BallStart', 1, 'Запуск шара → приносит свои деньги за каждого «Богача» на поле, затем навсегда +$5 себе.', { perTag: 'Rich', then: { effect: 'grow', amount: 5 } }),
    'Пират': pay('ItemRemoved', 1, 'С поля убрали персонажа → приносит свои деньги, затем навсегда +$5 себе.', { then: { effect: 'grow', amount: 5 } }),
    'Судья': help('LoopCompleted', 'all', 'Завершение круга → все другие персонажи с тегом «Закон» срабатывают ещё раз. Приносит половину своих денег за каждого персонажа с тегом «Закон».', { allyTag: 'Lawyer', then: { effect: 'pay', share: .5, perTag: 'Lawyer' } }),
    'Киллер': pay('BallPass', 2, 'Проезд шара по этому персонажу → приносит свои деньги дважды.', { selfPass: true }),
    'Супергерой': train('BallStart', 10, 'Запуск шара → навсегда +$10 трём самым бедным персонажам. Один случайный другой персонаж срабатывает ещё раз.', { count: 3, then: { effect: 'activate', count: 1 } }),
    'Гробовщик': train('ItemRemoved', 3, 'С поля убрали персонажа → навсегда +$3 соседям. Приносит половину своих денег.', { near: true, count: 'all', then: { effect: 'pay', share: .5 } }),
    'Суперзлодей': help('LoopCompleted', 'all', 'Завершение круга → все другие «Криминалы» срабатывают ещё раз, затем навсегда +$2 себе за каждого «Криминала» на поле.', { allyTag: 'Criminal', then: { effect: 'grow', amount: 2, perTag: 'Criminal' } }),
    'Космонавт': grow('LoopCompleted', 4, 'Завершение круга → навсегда +$4 себе за каждый цвет на поле и +$3 трём случайным персонажам.', { perColor: true, then: { effect: 'train', amount: 3, count: 3, random: true } }),
    'Фотомодель': help('LoopCompleted', 1, 'Завершение круга → ещё раз срабатывает случайный другой персонаж её цвета.', { sameColor: true }),
    'Рок музыкант': help('LoopCompleted', 2, 'Завершение круга → ещё раз срабатывают 2 случайных [allies].', { allyNames: ['Болельщик'] }),
    'Баскетболист': train('LoopCompleted', 3, 'Завершение круга → навсегда +$3 случайному спортсмену.', { allyTag: 'Sport' }),
    'Гид': pay('BallStart', .5, 'Запуск шара → приносит половину своих денег за каждый домик на поле.', { perHouse: true }),
    'Хиппи': train('RunnersStopped', 2, 'Крутка закончилась → навсегда +$2 двум самым бедным персонажам.', { count: 2 }),
    'Сомелье': help('LoopCompleted', 1, 'Завершение круга → ещё раз срабатывает случайный другой персонаж с тегом «Еда».', { allyTag: 'Food' }),
    'Охранник': train('BallStart', 1, 'Запуск шара → навсегда +$1 двум соседним персонажам.', { near: true, count: 2 }),
    'Психолог': train('BallPass', 3, 'Проезд шара по этому персонажу → навсегда +$3 самому бедному персонажу.', { selfPass: true }),
    'Безудержный Маньяк': grow('ItemRemoved', 4, 'С поля убрали персонажа → навсегда +$4 себе.'),
    'Арбитр': pay('RunnersStopped', .5, 'Крутка закончилась → приносит половину своих денег за каждого спортсмена на поле.', { perTag: 'Sport' }),
    'Уборщик': grow('RunnersStopped', 2, 'Крутка закончилась → навсегда +$2 себе.'),
    'Водолаз': train('BallPass', 2, 'Проезд шара по этому персонажу → всем персонажам его цвета +$2 навсегда. Приносит свои деньги.', { selfPass: true, sameColor: true, count: 'all', then: { effect: 'pay', share: 1 } }),
  };
  Object.assign(innate, {
    'Шериф': help('BallPass', 2, 'Шар проехал по «Криминалу» → ещё раз срабатывают 2 случайных других персонажа с тегом «Закон».', { actorTag: 'Criminal', allyTag: 'Lawyer' }),
    'Шеф полиции': train('ItemRemoved', 3, 'С поля убрали персонажа → всем персонажам с тегом «Закон» +$3 навсегда.', { allyTag: 'Lawyer', count: 'all' }),
    'Рефери': train('RunnersStopped', 3, 'Крутка закончилась → всем спортсменам +$3 навсегда.', { allyTag: 'Sport', count: 'all' }),
    'Индеец': train('BallStart', 4, 'Запуск шара → двум соседним персонажам +$4 навсегда.', { near: true, count: 2 }),
    'Вождь': train('LoopCompleted', 3, 'Завершение круга → соседям +$3 навсегда, затем +$3 себе.', { near: true, count: 'all', then: { effect: 'grow', amount: 3 } }),
    'Марафонец': grow('LoopCompleted', 2, 'Завершение круга → +$2 себе навсегда за каждого спортсмена на поле.', { perTag: 'Sport' }),
    'Ковбой': help('BallPass', 1, 'Проезд шара по этому персонажу → случайный сосед срабатывает 2 раза.', { selfPass: true, near: true, repeats: 2 }),
    'Звезда боевиков': pay('BallPass', 2, 'Проезд шара по этому персонажу → приносит свои деньги дважды и навсегда +$2 соседям.', { selfPass: true, then: { effect: 'train', amount: 2, near: true, count: 'all' } }),
    'Хил': grow('ItemRemoved', 5, 'С поля убрали персонажа → +$5 себе навсегда. Случайный другой спортсмен срабатывает ещё раз.', { then: { effect: 'activate', allyTag: 'Sport', count: 1 } }),
    'Маньяк в маске': grow('ItemRemoved', 3, 'С поля убрали персонажа → +$3 себе навсегда за каждого «Криминала» на поле.', { perTag: 'Criminal' }),
    'Свидетель': train('RunnersStopped', 4, 'Крутка закончилась → двум случайным персонажам с тегом «Закон» +$4 навсегда.', { allyTag: 'Lawyer', count: 2 }),
    'Жертва': train('RunnersStopped', 3, 'Крутка закончилась → трём самым бедным персонажам +$3 навсегда.', { count: 3 }),
    'Последняя выжившая': grow('ItemRemoved', 5, 'С поля убрали персонажа → +$5 себе и +$2 самому бедному персонажу навсегда.', { then: { effect: 'train', amount: 2, count: 1 } }),
    'Водонос': train('BallStart', 3, 'Запуск шара → всем спортсменам +$3 навсегда.', { allyTag: 'Sport', count: 'all' }),
    'Оператор': help('LoopCompleted', 2, 'Завершение круга → ещё раз срабатывают 2 случайных [allies].', { allyNames: ['Актер', 'Звезда боевиков'] }),
    'Гримёрша': train('BallStart', 5, 'Запуск шара → всем [allies] +$5 навсегда.', { allyNames: ['Актер', 'Фотомодель'], count: 'all' }),
    'Режиссёр': help('LoopCompleted', 3, 'Завершение круга → 3 случайных других персонажа с тегом «Шоу-бизнес» срабатывают по 2 раза.', { allyTag: 'Show business', repeats: 2 }),
    'Художник комиксов': train('RunnersStopped', 3, 'Крутка закончилась → всем персонажам с тегом «Искусство» +$3 навсегда.', { allyTag: 'Art', count: 'all' }),
    'Чемпион ринга': grow('BallPass', 2, 'Проезд шара по этому персонажу → +$2 себе навсегда за каждого спортсмена на поле.', { selfPass: true, perTag: 'Sport' }),
    'Промоутер': pay('BallStart', 1, 'Запуск шара → приносит свои деньги за каждого спортсмена на поле.', { perTag: 'Sport' }),
    'Капитан Свобода': train('BallStart', 12, 'Запуск шара → трём самым бедным персонажам +$12 навсегда.', { count: 3 }),
    'Напарник': help('LoopCompleted', 1, 'Завершение круга → случайный сосед срабатывает 3 раза.', { near: true, repeats: 3 }),
    'Доктор Хаос': grow('LoopCompleted', 3, 'Завершение круга → +$3 себе навсегда за каждый цвет на поле. Приносит половину своих денег.', { perColor: true, then: { effect: 'pay', share: .5 } }),
    'Зомби': grow('ItemRemoved', 6, 'С поля убрали персонажа → +$6 себе навсегда. Приносит четверть своих денег.', { then: { effect: 'pay', share: .25 } }),
    'Вампир': pay('BallPass', .5, 'Проезд шара по этому персонажу → приносит половину своих денег за каждого мужчину на поле.', { selfPass: true, perTag: 'Man' }),
    'Гуру': train('LoopCompleted', 3, 'Завершение круга → всем персонажам с тегом «Вера» +$3 навсегда. Приносит четверть своих денег за каждого персонажа с тегом «Вера».', { allyTag: 'Faith', count: 'all', then: { effect: 'pay', share: .25, perTag: 'Faith' } }),
    'Фанатик': grow('BallPass', 2, 'Проезд шара по этому персонажу → +$2 себе навсегда за каждого персонажа с тегом «Вера».', { selfPass: true, perTag: 'Faith' }),
    'Проповедница': help('BallStart', 'all', 'Запуск шара → все другие персонажи с тегом «Вера» срабатывают ещё раз.', { allyTag: 'Faith' }),
    'Казначей секты': pay('RunnersStopped', 1, 'Крутка закончилась → приносит свои деньги за каждого персонажа с тегом «Вера».', { perTag: 'Faith' }),
    'Космический капитан': train('BallStart', 4, 'Запуск шара → трём случайным персонажам +$4 навсегда. Приносит половину своих денег за каждый цвет на поле.', { count: 3, random: true, then: { effect: 'pay', share: .5, perColor: true } }),
    'Андроид': help('LoopCompleted', 2, 'Завершение круга → ещё раз срабатывают 2 случайных других персонажа его цвета.', { sameColor: true }),
    'Пришелец': pay('BallPass', .5, 'Проезд шара по этому персонажу → приносит половину своих денег за каждый цвет на поле.', { selfPass: true, perColor: true }),
    'Инженер варп-двигателя': help('LoopCompleted', 2, 'Завершение круга → ещё раз срабатывают 2 случайных других персонажа. Навсегда +$2 себе за каждый домик на поле.', { then: { effect: 'grow', amount: 2, perHouse: true } }),
  });
  const squads = [
    ['chel_deck_Marathon', ['Марафонец', 'Арбитр'], ['Водонос']],
    ['chel_deck_noir', ['Шеф полиции', 'Свидетель'], ['Жертва']],
    ['chel_deck_cowboy', ['Шериф', 'Вождь'], ['Индеец', 'Ковбой']],
    ['chel_deck_v4_filming', ['Звезда боевиков', 'Режиссёр'], ['Оператор', 'Гримёрша']],
    ['chel_deck_v4_wrestling', ['Чемпион ринга', 'Промоутер'], ['Хил', 'Рефери']],
    ['chel_deck_v4_comics', ['Капитан Свобода', 'Доктор Хаос'], ['Напарник', 'Художник комиксов']],
    ['chel_deck_v4_nightmare', ['Маньяк в маске', 'Вампир'], ['Зомби', 'Последняя выжившая']],
    ['chel_deck_v4_cult', ['Гуру', 'Проповедница'], ['Фанатик', 'Казначей секты']],
    ['chel_deck_v4_scifi', ['Космический капитан', 'Инженер варп-двигателя'], ['Андроид', 'Пришелец']],
  ];
  const helpers = {
    'Водонос': train('BallStart', 1, 'Запуск шара → двум случайным спортсменам +$1 навсегда.', { allyTag: 'Sport', count: 2 }),
    'Жертва': train('RunnersStopped', 1, 'Крутка закончилась → самому бедному персонажу +$1 навсегда.'),
    'Индеец': train('BallStart', 1, 'Запуск шара → случайному соседу +$1 навсегда.', { near: true }),
    'Ковбой': pay('BallPass', .25, 'Проезд шара по этому персонажу → приносит четверть своих денег.', { selfPass: true }),
    'Оператор': train('RunnersStopped', 1, 'Крутка закончилась → случайному [allies] +$1 навсегда.', { allyNames: ['Актер', 'Звезда боевиков'] }),
    'Гримёрша': train('BallStart', 1, 'Запуск шара → случайному [allies] +$1 навсегда.', { allyNames: ['Актер', 'Фотомодель'] }),
    'Хил': grow('ItemRemoved', 1, 'С поля убрали персонажа → +$1 себе навсегда.'),
    'Рефери': train('RunnersStopped', 1, 'Крутка закончилась → случайному спортсмену +$1 навсегда.', { allyTag: 'Sport' }),
    'Напарник': train('BallStart', 1, 'Запуск шара → двум соседним персонажам +$1 навсегда.', { near: true, count: 2 }),
    'Художник комиксов': train('RunnersStopped', 1, 'Крутка закончилась → случайному персонажу с тегом «Искусство» +$1 навсегда.', { allyTag: 'Art' }),
    'Зомби': grow('ItemRemoved', 1, 'С поля убрали персонажа → +$1 себе навсегда.'),
    'Последняя выжившая': grow('RunnersStopped', 1, 'Крутка закончилась → +$1 себе навсегда.'),
    'Фанатик': grow('LoopCompleted', 1, 'Завершение круга → +$1 себе навсегда.'),
    'Казначей секты': pay('RunnersStopped', .25, 'Крутка закончилась → приносит четверть своих денег.'),
    'Андроид': train('RunnersStopped', 1, 'Крутка закончилась → случайному персонажу его цвета +$1 навсегда.', { sameColor: true }),
    'Пришелец': grow('LoopCompleted', 1, 'Завершение круга → +$1 себе навсегда.'),
  };
  Object.assign(innate, helpers);
  data.mergeV21.specialRosters = [];
  for (const [deckId, heroNames, helperNames] of squads) {
    const heroes = heroNames.map(resolve), support = helperNames.map(resolve);
    const settings = [...heroes, ...Array.from({ length: 8 }, (_, i) => support[i % support.length])];
    data.decks[deckId].settings = settings;
    for (const id of heroes) data.items[id].specialRole = 'hero';
    for (const id of support) {
      data.items[id].specialRole = 'support';
      data.items[id].moneyValue = Math.min(data.items[id].moneyValue, 12);
    }
    data.mergeV21.specialRosters.push({ deckId, heroes, support });
  }
  const inputs = new Set(data.replaceItems.flatMap(r => [r.itemToReplace, ...r.conditionItems]));
  for (const s of Object.values(data.items)) if (s.type === 'Card') {
    s.mergeTerminal = s.id !== 'c_start_chel_1' && !inputs.has(s.id);
    s.mechanics = [];
    delete s.innateAbility;
    data.text.descs[`${s.key || s.id}_desc`] = '';
    if ((!data.meta.engine?.mergeV22 && s.mergeTerminal) || s.rarity === 'Uniq') {
      const a = innate[data.text.names[s.id]];
      if (!a) throw new Error(`V21: talent missing for ${data.text.names[s.id]}`);
      s.innateAbility = resolveAllies(structuredClone(a));
      data.text.descs[`${s.key || s.id}_desc`] = describe(s.innateAbility);
    }
  }
  // Keep the V20 themed packs, splitting their contents into separate rarities.
  const ranks = ['Common', 'Uncommon', 'Rare', 'Uniq'];
  const packRarity = s => ranks.includes(s.rarity) ? s.rarity : 'Common'; // V17 Base/empty belong to ordinary packs.
  const captions = ['обычный', 'необычный', 'редкий', 'легендарный'];
  const originalIds = [...new Set(Object.values(data.shops).flatMap(s => s.packsInShop))];
  const replacements = new Map();
  for (const id of originalIds) {
    const p = data.packs[id];
    if (!p) continue;
    const ids = [...new Set(p.fillSources.flatMap(src => data.decks[src]?.settings || []))].filter(id => data.items[id]?.type === 'Card' && id !== 'c_start_chel_1' && !data.items[id].mergeOnly);
    const packs = [];
    for (const [tier, rarity] of ranks.entries()) {
      const settings = ids.filter(id => packRarity(data.items[id]) === rarity);
      if (!settings.length) continue;
      const tags = new Set(settings.flatMap(id => data.items[id].tags).filter(t => !['Man', 'Woman'].includes(t) && !t.startsWith('Br')));
      const candidates = Object.values(data.items).filter(s => s.type === 'Card' && packRarity(s) === rarity && s.id !== 'c_start_chel_1' && !s.mergeOnly && !settings.includes(s.id))
        .sort((a, b) => b.tags.filter(t => tags.has(t)).length - a.tags.filter(t => tags.has(t)).length || a.id.localeCompare(b.id));
      const firstRound = [1,4,10,16][tier];
      while (settings.filter(id => !data.items[id].availableFromRound || data.items[id].availableFromRound <= firstRound).length < 3 && candidates.length) {
        const next = candidates.findIndex(s => !s.availableFromRound || s.availableFromRound <= firstRound);
        if(next < 0) break;
        settings.push(candidates.splice(next, 1)[0].id);
      }
      const key = `${id}_v21_${tier}`, deck = `${key}_deck`;
      data.decks[deck] = { id: deck, settings, weights: {}, costs: {} };
      data.packs[key] = { ...structuredClone(p), id: key, fillSources: [deck], fillCount: [Math.min(3, settings.length)], fillItemSetCost: [-1], fillItemSetCount: [0], fillItemSetWeight: [0], fillUseWeights: [false], fillAllowDuplicates: [false] };
      data.text.names[key] = `${data.text.names[id] || 'Персонажи'} · ${captions[tier]}`;
      packs.push(key);
    }
    replacements.set(id, packs);
  }
  for (const shop of Object.values(data.shops)) shop.packsInShop = shop.packsInShop.flatMap(id => replacements.get(id) || []);
}
