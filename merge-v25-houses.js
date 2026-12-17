const icon = id => '@' + id + '@';
const face = id => '%' + id + '%';
const track = 'Road';
const neighbors = 'Near';
const district = 'SameSide';
const otherSide = 'OppositeSide';
const trigger = (event, label, fields = {}) => [event, label, fields];
const start = trigger('BallStart', 'Запуск шара');
const lap = trigger('LoopCompleted', 'Завершение круга');
const stop = trigger('BallStop', 'Остановка шара');
const finish = trigger('RunnersStopped', 'Конец крутки');
const near = (event, text) => trigger(event, text, { ActivatorTargetType: 'Road', ActivatorPlace: 'Near' });
const tagEvent = (event, text, tag, place) => trigger(event, text + ' ' + icon(tag) + (place === district ? ' на стороне домика' : ''), {
  ActivatorTargetType: 'Card', ActivatorTag: tag, ActivatorPlace: place,
});
const specific = (event, text, id) => trigger(event, text + ' ' + face(id), {
  ActivatorTargetType: 'Card', UseActivatorIds: [id],
});
const condition = (tag, place = 'Road') => ({ ConditionTag: tag, ConditionPlace: place });
const value = (n, text, fields) => ['MechAddValue', n, text, fields];
const cash = (n, text = '+${Value}', fields = {}) => value(n, text, {
  TargetType: 'PlayerScore', TargetValueType: 'MainValue', ...fields,
});
const income = (n, text, fields = {}) => value(n, '+${Value} к доходу ' + text, {
  TargetType: 'Card', TargetValueType: 'MoneyValue', TargetCount: 1, ...fields,
});
const temporary = (n, text, fields = {}) => income(n, text, { DurationType: 'Spin', Duration: 1, ...fields });
const count = (tag, place = 'Road', color = '') => ({
  BonusCountingType: 'CellCount', BonusTargetType: 'Road', BonusTargetPlace: place,
  BonusTargetTag: tag, BonusTargetColor: color, BonusUsageType: 'addition', BonusValueUsageType: 'multiplication',
});
const colors = place => ({ ...count('', place), BonusCountingType: 'ColorCount' });
const repeat = (n, text, fields = {}) => ['MechActivate', n, `активирует ${text} (до {Value})${fields.Once ? '. Раз за крутку' : ''}`, {
  TargetType: 'Road', TargetCount: n, ActivationCount: 1, ...fields,
}];
const paint = (n, color, text, fields = {}) => ['MechChangeColor', n, text, {
  TargetType: 'Road', TargetCount: n, NewColor: color, ...fields,
}];
const grantTag = (tag, text, fields) => ['MechAddTag', 1, text, {
  TargetType: 'Card', TargetCount: 1, TagMech: 'дать', NewTags: [tag], TagsCount: 1, ...fields,
}];
const everyone = 999;
const registration = 'ItemPlaced';
const removal = 'ItemRemoved';
const rapper = 'c_v22_rapper';
const gambler = face('c_chel_replace_into_bum_for_3_loops_1');
const croupier = face('c_v22_croupier');
const roulettePass = trigger('BallPass', `Шар прошёл по ${gambler} или ${croupier}`, { ActivatorTargetType: 'Card', ActivatorTag: 'Gambler' });
const rouletteIncomeText = `всех ${gambler} и ${croupier}`;
const rouletteIncomeFields = { Value: 14, TargetTag: 'Gambler', TargetCount: everyone };

export const nativeV25Houses = [
  ['salvage', 'Авторазборка', trigger(removal, 'Убрали персонажа на стороне домика', { ActivatorTargetType: 'Road', ActivatorPlace: district }), cash(65),
    'Common', { sprite: 'argo', upgrade: 25 }],
  ['repair', 'Гараж Таксиста', tagEvent('BallPass', 'Шар прошёл по', 'Driver'),
    temporary(14, 'всех синих персонажей на стороне домика. Раз за крутку', { TargetColor: 'Blue', TargetPlace: district, TargetCount: everyone, Once: true }),
    'Rare', { sprite: 'argo', upgrade: 6, extra: [[start, paint(4, 'Blue', 'красит до 4 случайных клеток на стороне домика в синий', { TargetPlace: district })]] }],
  ['night_shift', 'Ночная смена', tagEvent('BallPass', 'Шар прошёл по', 'Driver'),
    income(12, 'до двух случайных ' + icon('Driver') + ' навсегда. Раз за крутку', { TargetTag: 'Driver', TargetCount: 2, Once: true }),
    'Uncommon', { sprite: 'news', upgrade: 7 }],
  ['body_shop', 'Сварочная мастерская', stop,
    repeat(3, 'случайных ' + icon('Driver'), { TargetTag: 'Driver' }),
    'Uncommon', { sprite: 'argo', upgrade: 1 }],
  ['test_track', 'Испытательный полигон', start,
    value(8, '+{Value} клеток хода за каждого ' + icon('Driver'), {
      TargetType: 'RunRemained', TargetCount: 1, ...count('Driver'),
    }), 'Rare', { sprite: 'plane', upgrade: 4 }],
  ['pit_stop', 'Пит-стоп', near('BallPass', 'Шар проехал рядом'),
    income(9, 'соседа навсегда. Раз за крутку', { TargetPlace: neighbors, Once: true }), 'Common', { sprite: 'argo', upgrade: 5 }],
  ['dispatch', 'Радиодиспетчерская', lap,
    temporary(7, 'соседа за каждый цвет напротив', { TargetPlace: neighbors, ...colors(otherSide) }),
    'Common', { sprite: 'radio', upgrade: 5 }],
  ['rush_hour', 'Час пик', lap,
    cash(45, '+${Value} за каждого ' + icon('Driver') + ' на поле', count('Driver')),
    'Uncommon', { sprite: 'plane', upgrade: 8 }],
  ['protection', 'Частный сыск', tagEvent(removal, 'Убрали', 'Criminal'),
    cash(30, '+${Value} за каждого ' + icon('Lawyer') + ' на поле', count('Lawyer')),
    'Uncommon', { sprite: 'police', upgrade: 20 }],
  ['courtroom', 'Зал суда', tagEvent('BallPass', 'Шар прошёл по', 'Lawyer'),
    repeat(2, 'случайных ' + icon('Criminal'), { TargetTag: 'Criminal', Once: true }),
    'Rare', { sprite: 'police', upgrade: 2, extra: [[tagEvent(registration, 'Появился', 'Criminal'),
      cash(75, '+$75', { Value: 75 })]] }],
  ['witness', 'Защита свидетелей', tagEvent(removal, 'Убрали', 'Lawyer'),
    temporary(14, 'всех ' + icon('Criminal'), { TargetTag: 'Criminal', TargetCount: everyone }),
    'Uncommon', { sprite: 'police', upgrade: 9 }],
  ['pawn', 'Ломбард', trigger(removal, 'Убрали персонажа на стороне домика', { ActivatorTargetType: 'Road', ActivatorPlace: district }),
    value(1, '+{Value} бил. Раз за раунд', { TargetType: 'Ticket', OncePerRound: true }),
    'Uncommon', { sprite: 'bank', upgrade: 1 }],
  ['cover_charge', 'Подпольный клуб', tagEvent('BallPass', 'Шар прошёл по', 'Criminal', district),
    cash(24), 'Common', { sprite: 'bar', upgrade: 12 }],
  ['roulette', 'Стол Крупье', stop,
    cash(420, '+${Value} с шансом 50%', { Chance: 0.5 }),
    'Rare', { sprite: 'bank', upgrade: 160,
      extra: [[roulettePass, temporary(14, rouletteIncomeText + '. Раз за крутку', { ...rouletteIncomeFields, Once: true })]],
      extraV26: [[roulettePass, temporary(14, rouletteIncomeText, rouletteIncomeFields)]] }],
  ['bulletin', 'Розыскная доска', start,
    cash(16, '+${Value} за каждого ' + icon('Criminal') + ' напротив', count('Criminal', otherSide)),
    'Common', { sprite: 'news', upgrade: 12 }],
  ['sheriff', 'Бюро шерифа', tagEvent('BallPass', 'Шар прошёл по', 'Lawyer'),
    temporary(6, 'случайного ' + icon('Lawyer'), { TargetTag: 'Lawyer' }),
    'Uncommon', { sprite: 'police', upgrade: 3 }],
  ['diner', 'Круглосуточный дайнер', start,
    temporary(24, 'случайного персонажа на стороне домика', { TargetPlace: district }),
    'Common', { sprite: 'burger', upgrade: 10 }],
  ['banquet', 'Банкетный зал', tagEvent('BallPass', 'Шар прошёл по', 'Food'),
    repeat(2, 'случайных персонажей на стороне домика', { TargetPlace: district, Once: true }),
    'Uncommon', { sprite: 'burger', upgrade: 1 }],
  ['sports_bar', 'Спортбар', tagEvent('BallPass', 'Шар прошёл по', 'Sport', district),
    cash(48), 'Uncommon', { sprite: 'bar', upgrade: 22 }],
  ['clubhouse', 'Спортклуб', lap,
    temporary(6, 'всех ' + icon('Sport'), { TargetTag: 'Sport', TargetCount: everyone }),
    'Rare', { sprite: 'ant', upgrade: 4 }],
  ['photo_finish', 'Фотофиниш', stop,
    cash(34, '+${Value} за каждый цвет на стороне домика', colors(district)),
    'Uncommon', { sprite: 'news', upgrade: 15 }],
  ['halftime', 'Трибуна', stop,
    repeat(2, 'случайных ' + icon('Sport'), { TargetTag: 'Sport' }),
    'Common', { sprite: 'ant', upgrade: 1 }],
  ['locker', 'Раздевалка', start,
    income(21, 'до двух случайных ' + icon('Sport') + ' навсегда. Раз за раунд', { TargetTag: 'Sport', TargetCount: 2, OncePerRound: true }),
    'Uncommon', { sprite: 'ant', upgrade: 11 }],
  ['sponsor', 'Спонсорская ложа', finish,
    cash(28, '+${Value} за каждого ' + icon('Sport') + ', если на поле есть ' + icon('Rich'), {
      ...count('Sport'), ...condition('Rich'),
    }), 'Uncommon', { sprite: 'bank', upgrade: 17 }],
  ['radio', 'Пиратское радио', lap,
    repeat(1, 'случайных персонажей одного случайного цвета', { TargetColor: 'Random' }),
    'Common', { sprite: 'radio', upgrade: 1 }],
  ['paint_lab', 'Лаборатория цвета', lap,
    temporary(6, 'всех красных персонажей на стороне домика за каждый цвет на поле', {
      TargetColor: 'Red', TargetPlace: district, TargetCount: everyone, ...colors('Road'),
    }), 'Rare', { sprite: 'bomb', upgrade: 3, extra: [[start,
      paint(3, 'Red', 'красит до 3 случайных клеток на стороне домика в красный', { TargetPlace: district })]] }],
  ['record', 'Студия Рэпера', start,
    temporary(22, 'всех ' + icon('Music'), { TargetTag: 'Music', TargetCount: everyone }),
    'Rare', { sprite: 'radio', upgrade: 12, extra: [[specific(registration, 'Появился', rapper),
      income(30, face(rapper) + ' навсегда', { Value: 30, UseTargetIds: [rapper] })]] }],
  ['stage', 'Живой концерт', tagEvent('BallPass', 'Шар прошёл по', 'Music'),
    repeat(4, 'случайных ' + icon('Show business'), { TargetTag: 'Show business', Once: true }),
    'Rare', { sprite: 'bar', upgrade: 2 }],
  ['publishing', 'Музыкальное издательство', tagEvent('BallPass', 'Шар прошёл по', 'Music'),
    income(15, 'до двух случайных ' + icon('Art') + ' навсегда. Раз за крутку', { TargetTag: 'Art', TargetCount: 2, Once: true }),
    'Uncommon', { sprite: 'news', upgrade: 11 }],
  ['art_house', 'Артхаус', lap,
    cash(28, '+${Value} за каждый цвет на стороне домика, если есть ' + icon('Art'), {
      ...colors(district), ...condition('Art'),
    }), 'Uncommon', { sprite: 'news', upgrade: 15 }],
  ['bank', 'Биржа', start,
    income(34, 'до двух беднейших ' + icon('Rich') + ' навсегда', { TargetTag: 'Rich', TargetGetter: 'Poorest', TargetCount: 2 }),
    'Rare', { sprite: 'bank', upgrade: 14 }],
  ['clock', 'Часовая башня', lap,
    temporary(3, 'всех персонажей на стороне домика', { TargetPlace: district, TargetCount: everyone }),
    'Uncommon', { sprite: 'radio', upgrade: 2 }],
  ['employment', 'Бюро занятости', start,
    income(10, 'беднейшего персонажа навсегда', { TargetGetter: 'Poorest' }),
    'Common', { sprite: 'news', upgrade: 6 }],
  ['bus_depot', 'Автостанция', start,
    value(6, '+{Value} клеток хода', { TargetType: 'RunRemained', TargetCount: 1 }),
    'Common', { sprite: 'plane', upgrade: 3 }],
  ['ticket_booth', 'Билетная касса', stop,
    value(1, '+{Value} бил. Раз за раунд', { TargetType: 'Ticket', OncePerRound: true }),
    'Common', { sprite: 'bank', upgrade: 1 }],
  ['laundromat', 'Прачечная', start,
    temporary(16, 'до двух беднейших персонажей', { TargetCount: 2, TargetGetter: 'Poorest' }),
    'Common', { sprite: 'burger', upgrade: 8 }],
  ['coffee_stand', 'Кофейня', lap,
    temporary(12, 'до двух случайных персонажей', { TargetCount: 2 }),
    'Common', { sprite: 'burger', upgrade: 7 }],
  ['post_office', 'Почта', stop,
    repeat(2, 'случайных персонажей напротив', { TargetPlace: otherSide }),
    'Common', { sprite: 'plane', upgrade: 1 }],
  ['pharmacy', 'Дежурная аптека', near('BallPass', 'Шар проехал рядом'),
    income(7, 'соседа навсегда', { TargetPlace: neighbors }),
    'Common', { sprite: 'news', upgrade: 4, overheat: 0 }],
  ['pool_hall', 'Бильярдная', lap,
    repeat(2, 'случайных персонажей на стороне домика', { TargetPlace: district }),
    'Uncommon', { sprite: 'bar', upgrade: 1 }],
  ['video_rental', 'Видеопрокат', start,
    temporary(7, 'беднейшего персонажа за каждый цвет на поле', { TargetGetter: 'Poorest', ...colors('Road') }),
    'Common', { sprite: 'radio', upgrade: 4 }],
  ['news_kiosk', 'Газетный киоск', lap,
    cash(8, '+${Value} за каждую синюю клетку', count('', track, 'Blue')),
    'Common', { sprite: 'news', upgrade: 4 }],
  ['night_market', 'Ночной рынок', start,
    temporary(8, 'всех красных персонажей', { TargetColor: 'Red', TargetCount: everyone }),
    'Uncommon', { sprite: 'bar', upgrade: 4 }],
  ['water_tower', 'Водонапорная башня', lap,
    temporary(9, 'до двух случайных персонажей напротив', { TargetPlace: otherSide, TargetCount: 2 }),
    'Common', { sprite: 'ant', upgrade: 5 }],
  ['parking_lot', 'Парковка', start,
    income(8, 'случайного персонажа напротив навсегда', { TargetPlace: otherSide }),
    'Common', { sprite: 'argo', upgrade: 6, overheat: 0 }],
  ['tailor', 'Ателье', lap,
    temporary(16, 'всех жёлтых персонажей на стороне домика', { TargetColor: 'Yellow', TargetPlace: district, TargetCount: everyone }),
    'Uncommon', { sprite: 'news', upgrade: 8 }],
  ['taxi_dispatch', 'Стоянка такси', tagEvent('BallPass', 'Шар прошёл по', 'Driver'),
    value(12, '+{Value} клеток хода. Раз за крутку', { TargetType: 'RunRemained', TargetCount: 1, Once: true }),
    'Uncommon', { sprite: 'argo', upgrade: 4 }],
  ['concert_hall', 'Концертный зал', start,
    repeat(3, 'случайных ' + icon('Music'), { TargetTag: 'Music' }),
    'Uncommon', { sprite: 'bar', upgrade: 1 }],
  ['color_shop', 'Лавка красок', start,
    repeat(3, 'случайных жёлтых персонажей', { TargetColor: 'Yellow' }),
    'Uncommon', { sprite: 'bomb', upgrade: 1 }],
  ['road_school', 'Автошкола', lap,
    temporary(10, 'всех ' + icon('Driver'), { TargetTag: 'Driver', TargetCount: everyone }),
    'Rare', { sprite: 'argo', upgrade: 6, extra: [[start, grantTag('Driver', 'случайный ' + icon('Man') + ' на стороне домика получает ' + icon('Driver'), {
      TargetPlace: district, TargetTag: 'Man',
    })]] }],
  ['radio_tower', 'Телебашня', lap,
    repeat(3, 'случайных синих персонажей', { TargetColor: 'Blue' }),
    'Rare', { sprite: 'radio', upgrade: 1, extra: [[start, paint(3, 'Blue', 'красит до 3 случайных клеток на стороне домика в синий', { TargetPlace: district })]] }],
  ['stadium', 'Городской стадион', lap,
    temporary(6, 'всех ' + icon('Sport') + ' за каждый цвет на поле', { TargetTag: 'Sport', TargetCount: everyone, ...colors(track) }),
    'Rare', { sprite: 'ant', upgrade: 4 }],
];

const colorCountReplacements = {
  dispatch: [temporary(21, 'соседа', { TargetPlace: neighbors }), 8],
  photo_finish: [cash(45, '+${Value} за каждого ' + icon('Sport') + ' на стороне домика', count('Sport', district)), 15],
  paint_lab: [temporary(24, 'всех красных персонажей на стороне домика', { TargetColor: 'Red', TargetPlace: district, TargetCount: everyone }), 8],
  art_house: [cash(50, '+${Value} за каждого ' + icon('Art') + ' на стороне домика', count('Art', district)), 15],
  video_rental: [temporary(30, 'беднейшего персонажа', { TargetGetter: 'Poorest' }), 12],
  stadium: [temporary(24, 'всех ' + icon('Sport'), { TargetTag: 'Sport', TargetCount: everyone }), 10],
};

const v26HouseStrength = {
  salvage: [75, 27], pit_stop: [11, 5], cover_charge: [28, 13], bulletin: [19, 13], diner: [29, 11],
  employment: [13, 6], bus_depot: [8, 3], laundromat: [20, 9], coffee_stand: [15, 8], pharmacy: [9, 5],
  news_kiosk: [10, 4], parking_lot: [10, 6],
};
const v26HouseEffects = {
  banquet: [repeat(2, 'случайных персонажей на стороне домика', { TargetPlace: district }), 1],
  diner: [temporary(42, 'до двух случайных персонажей на стороне домика', { TargetPlace: district, TargetCount: 2 }), 20],
  laundromat: [temporary(35, 'до двух беднейших персонажей', { TargetCount: 2, TargetGetter: 'Poorest' }), 17],
  coffee_stand: [temporary(22, 'до двух случайных персонажей', { TargetCount: 2 }), 13],
  water_tower: [temporary(14, 'до двух случайных персонажей напротив', { TargetPlace: otherSide, TargetCount: 2 }), 11],
};

export function activeV25Houses({ rebalance, isV26 }) {
  return nativeV25Houses.map(([key, name, trigger, effect, rarity, options]) => {
    const [mainEffect, baseUpgrade] = colorCountReplacements[key] ?? [effect, options?.upgrade];
    const [sheet, baseValue, text, fields] = mainEffect;
    const [amount, upgrade] = (rebalance && v26HouseStrength[key]) || [baseValue, baseUpgrade];
    const [activeEffect, activeUpgrade] = (isV26 && v26HouseEffects[key]) || [[sheet, amount, text, fields], upgrade];
    const extra = (isV26 && options?.extraV26) || options?.extra;
    return [key, name, trigger, activeEffect, rarity, { ...options, extra, upgrade: activeUpgrade }];
  });
}
