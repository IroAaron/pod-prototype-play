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
const tagged = tag => 'с тегом ' + icon(tag);
const tagEvent = (event, text, tag, place) => trigger(event, text + ' ' + tagged(tag) + (place === district ? ' на стороне домика' : ''), {
  ActivatorTargetType: 'Card', ActivatorTag: tag, ActivatorPlace: place,
});
const specific = (event, text, id) => trigger(event, text + ' ' + face(id), {
  ActivatorTargetType: 'Card', UseActivatorIds: [id],
});
const condition = (tag, place = 'Road') => ({ ConditionTag: tag, ConditionPlace: place });
const value = (n, text, fields) => ['MechAddValue', n, text, fields];
const cash = (n, text = '+${Value} в счёт', fields = {}) => value(n, text, {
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
const repeat = (n, text, fields = {}) => ['MechActivate', n, `активирует ${text} по одному разу (до {Value})${fields.Once ? '. Раз за крутку' : ''}`, {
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

export const nativeV25Houses = [
  ['salvage', 'Авторазборка', trigger(removal, 'Персонажа убирают с поля на стороне домика', { ActivatorTargetType: 'Road', ActivatorPlace: district }), cash(65),
    'Common', { sprite: 'argo', upgrade: 25 }],
  ['repair', 'Гараж Таксиста', tagEvent('BallPass', 'Шар проходит через персонажа', 'Driver'),
    temporary(14, 'всех синих персонажей на стороне домика. Раз за крутку', { TargetColor: 'Blue', TargetPlace: district, TargetCount: everyone, Once: true }),
    'Rare', { sprite: 'argo', upgrade: 6, extra: [[start, paint(4, 'Blue', 'красит до 4 случайных клеток на стороне домика в синий цвет', { TargetPlace: district })]] }],
  ['night_shift', 'Ночная смена', tagEvent('BallPass', 'Шар проходит через персонажа', 'Driver'),
    income(12, 'до двух случайных персонажей ' + tagged('Driver') + ' на поле навсегда. Раз за крутку', { TargetTag: 'Driver', TargetCount: 2, Once: true }),
    'Uncommon', { sprite: 'news', upgrade: 7 }],
  ['body_shop', 'Сварочная мастерская', stop,
    repeat(3, 'случайных персонажей ' + tagged('Driver') + ' на поле', { TargetTag: 'Driver' }),
    'Uncommon', { sprite: 'argo', upgrade: 1 }],
  ['test_track', 'Испытательный полигон', start,
    value(8, 'добавляет шару {Value} клеток хода за каждого персонажа ' + tagged('Driver') + ' на поле', {
      TargetType: 'RunRemained', TargetCount: 1, ...count('Driver'),
    }), 'Rare', { sprite: 'plane', upgrade: 4 }],
  ['pit_stop', 'Пит-стоп', near('BallPass', 'Шар проехал рядом'),
    income(9, 'персонажа рядом с домиком навсегда. Раз за крутку', { TargetPlace: neighbors, Once: true }), 'Common', { sprite: 'argo', upgrade: 5 }],
  ['dispatch', 'Радиодиспетчерская', lap,
    temporary(7, 'соседу за каждый цвет напротив домика', { TargetPlace: neighbors, ...colors(otherSide) }),
    'Common', { sprite: 'radio', upgrade: 5 }],
  ['rush_hour', 'Час пик', lap,
    cash(45, '+${Value} в счёт за каждого персонажа ' + tagged('Driver') + ' на поле', count('Driver')),
    'Uncommon', { sprite: 'plane', upgrade: 8 }],
  ['protection', 'Частный сыск', tagEvent(removal, 'Персонажа убирают с поля', 'Criminal'),
    cash(30, '+${Value} в счёт за каждого персонажа ' + tagged('Lawyer') + ' на поле', count('Lawyer')),
    'Uncommon', { sprite: 'police', upgrade: 20 }],
  ['courtroom', 'Зал суда', tagEvent('BallPass', 'Шар проходит через персонажа', 'Lawyer'),
    repeat(2, 'случайных персонажей ' + tagged('Criminal') + ' на поле', { TargetTag: 'Criminal', Once: true }),
    'Rare', { sprite: 'police', upgrade: 2, extra: [[tagEvent(registration, 'На поле появляется персонаж', 'Criminal'),
      cash(75, '+$75 в счёт', { Value: 75 })]] }],
  ['witness', 'Защита свидетелей', tagEvent(removal, 'Персонажа убирают с поля', 'Lawyer'),
    temporary(14, 'всех персонажей ' + tagged('Criminal') + ' на поле', { TargetTag: 'Criminal', TargetCount: everyone }),
    'Uncommon', { sprite: 'police', upgrade: 9 }],
  ['pawn', 'Ломбард', trigger(removal, 'Персонажа убирают с поля на стороне домика', { ActivatorTargetType: 'Road', ActivatorPlace: district }),
    value(1, '+{Value} к запасу билетов. Один раз за раунд', { TargetType: 'Ticket', OncePerRound: true }),
    'Uncommon', { sprite: 'bank', upgrade: 1 }],
  ['cover_charge', 'Подпольный клуб', tagEvent('BallPass', 'Шар проходит через персонажа', 'Criminal', district),
    cash(24), 'Common', { sprite: 'bar', upgrade: 12 }],
  ['roulette', 'Стол Крупье', stop,
    cash(420, 'с шансом 50% добавляет ${Value} в счёт', { Chance: 0.5 }),
    'Rare', { sprite: 'bank', upgrade: 160, extra: [[trigger('BallPass', 'Шар проходит через Игрока или Крупье', { ActivatorTargetType: 'Card', ActivatorTag: 'Gambler' }),
      temporary(14, 'каждого Игрока и Крупье на поле. Раз за крутку', { Value: 14, TargetTag: 'Gambler', TargetCount: everyone, Once: true })]] }],
  ['bulletin', 'Розыскная доска', start,
    cash(16, '+${Value} в счёт за каждого персонажа ' + tagged('Criminal') + ' на противоположной стороне', count('Criminal', otherSide)),
    'Common', { sprite: 'news', upgrade: 12 }],
  ['sheriff', 'Бюро шерифа', tagEvent('BallPass', 'Шар проходит через персонажа', 'Lawyer'),
    temporary(6, 'одного случайного персонажа ' + tagged('Lawyer') + ' на поле', { TargetTag: 'Lawyer' }),
    'Uncommon', { sprite: 'police', upgrade: 3 }],
  ['diner', 'Круглосуточный дайнер', start,
    temporary(24, 'одного случайного персонажа на стороне домика', { TargetPlace: district }),
    'Common', { sprite: 'burger', upgrade: 10 }],
  ['banquet', 'Банкетный зал', tagEvent('BallPass', 'Шар проходит через персонажа', 'Food'),
    repeat(2, 'случайных персонажей на стороне домика', { TargetPlace: district, Once: true }),
    'Uncommon', { sprite: 'burger', upgrade: 1 }],
  ['sports_bar', 'Спортбар', tagEvent('BallPass', 'Шар проходит через персонажа', 'Sport', district),
    cash(48), 'Uncommon', { sprite: 'bar', upgrade: 22 }],
  ['clubhouse', 'Спортклуб', lap,
    temporary(6, 'всех персонажей ' + tagged('Sport') + ' на поле', { TargetTag: 'Sport', TargetCount: everyone }),
    'Rare', { sprite: 'ant', upgrade: 4 }],
  ['photo_finish', 'Фотофиниш', stop,
    cash(34, '+${Value} в счёт за каждый цвет на стороне домика', colors(district)),
    'Uncommon', { sprite: 'news', upgrade: 15 }],
  ['halftime', 'Трибуна', stop,
    repeat(2, 'случайных персонажей ' + tagged('Sport') + ' на поле', { TargetTag: 'Sport' }),
    'Common', { sprite: 'ant', upgrade: 1 }],
  ['locker', 'Раздевалка', start,
    income(21, 'до двух случайных персонажей ' + tagged('Sport') + ' на поле навсегда. Раз за раунд', { TargetTag: 'Sport', TargetCount: 2, OncePerRound: true }),
    'Uncommon', { sprite: 'ant', upgrade: 11 }],
  ['sponsor', 'Спонсорская ложа', finish,
    cash(28, '+${Value} в счёт за каждого персонажа ' + tagged('Sport') + ' на поле, если на поле есть персонаж ' + tagged('Rich'), {
      ...count('Sport'), ...condition('Rich'),
    }), 'Uncommon', { sprite: 'bank', upgrade: 17 }],
  ['radio', 'Пиратское радио', lap,
    repeat(1, 'случайных персонажей одного случайно выбранного цвета', { TargetColor: 'Random' }),
    'Common', { sprite: 'radio', upgrade: 1 }],
  ['paint_lab', 'Лаборатория цвета', lap,
    temporary(6, 'всех красных персонажей на стороне домика за каждый цвет на поле', {
      TargetColor: 'Red', TargetPlace: district, TargetCount: everyone, ...colors('Road'),
    }), 'Rare', { sprite: 'bomb', upgrade: 3, extra: [[start,
      paint(3, 'Red', 'красит до 3 случайных клеток на стороне домика в красный цвет', { TargetPlace: district })]] }],
  ['record', 'Студия Рэпера', start,
    temporary(22, 'всех персонажей ' + tagged('Music') + ' на поле', { TargetTag: 'Music', TargetCount: everyone }),
    'Rare', { sprite: 'radio', upgrade: 12, extra: [[specific(registration, 'На поле появляется Рэпер', rapper),
      income(30, 'Рэпера на поле навсегда', { Value: 30, UseTargetIds: [rapper] })]] }],
  ['stage', 'Живой концерт', tagEvent('BallPass', 'Шар проходит через персонажа', 'Music'),
    repeat(4, 'случайных персонажей ' + tagged('Show business') + ' на поле', { TargetTag: 'Show business', Once: true }),
    'Rare', { sprite: 'bar', upgrade: 2 }],
  ['publishing', 'Музыкальное издательство', tagEvent('BallPass', 'Шар проходит через персонажа', 'Music'),
    income(15, 'до двух случайных персонажей ' + tagged('Art') + ' на поле навсегда. Раз за крутку', { TargetTag: 'Art', TargetCount: 2, Once: true }),
    'Uncommon', { sprite: 'news', upgrade: 11 }],
  ['art_house', 'Артхаус', lap,
    cash(28, '+${Value} в счёт за каждый цвет на стороне домика, если на поле есть персонаж ' + tagged('Art'), {
      ...colors(district), ...condition('Art'),
    }), 'Uncommon', { sprite: 'news', upgrade: 15 }],
  ['bank', 'Биржа', start,
    income(34, 'до двух персонажей ' + tagged('Rich') + ' с самым низким доходом на поле навсегда', { TargetTag: 'Rich', TargetGetter: 'Poorest', TargetCount: 2 }),
    'Rare', { sprite: 'bank', upgrade: 14 }],
  ['clock', 'Часовая башня', lap,
    temporary(3, 'всех персонажей на стороне домика', { TargetPlace: district, TargetCount: everyone }),
    'Uncommon', { sprite: 'radio', upgrade: 2 }],
  ['employment', 'Бюро занятости', start,
    income(10, 'персонажа с самым низким доходом на поле навсегда', { TargetGetter: 'Poorest' }),
    'Common', { sprite: 'news', upgrade: 6 }],
  ['bus_depot', 'Автостанция', start,
    value(6, 'добавляет шару {Value} клеток хода', { TargetType: 'RunRemained', TargetCount: 1 }),
    'Common', { sprite: 'plane', upgrade: 3 }],
  ['ticket_booth', 'Билетная касса', stop,
    value(1, '+{Value} к запасу билетов. Один раз за раунд', { TargetType: 'Ticket', OncePerRound: true }),
    'Common', { sprite: 'bank', upgrade: 1 }],
  ['laundromat', 'Прачечная', start,
    temporary(16, 'до двух персонажей с самым низким доходом на поле', { TargetCount: 2, TargetGetter: 'Poorest' }),
    'Common', { sprite: 'burger', upgrade: 8 }],
  ['coffee_stand', 'Кофейня', lap,
    temporary(12, 'до двух случайных персонажей на поле', { TargetCount: 2 }),
    'Common', { sprite: 'burger', upgrade: 7 }],
  ['post_office', 'Почта', stop,
    repeat(2, 'случайных персонажей на противоположной стороне', { TargetPlace: otherSide }),
    'Common', { sprite: 'plane', upgrade: 1 }],
  ['pharmacy', 'Дежурная аптека', near('BallPass', 'Шар проехал рядом'),
    income(7, 'персонажа рядом с домиком навсегда', { TargetPlace: neighbors }),
    'Common', { sprite: 'news', upgrade: 4 }],
  ['pool_hall', 'Бильярдная', lap,
    repeat(2, 'случайных персонажей на стороне домика', { TargetPlace: district }),
    'Uncommon', { sprite: 'bar', upgrade: 1 }],
  ['video_rental', 'Видеопрокат', start,
    temporary(7, 'персонажа с самым низким доходом за каждый цвет на поле', { TargetGetter: 'Poorest', ...colors('Road') }),
    'Common', { sprite: 'radio', upgrade: 4 }],
  ['news_kiosk', 'Газетный киоск', lap,
    cash(8, '+${Value} в счёт за каждую синюю клетку трека', count('', track, 'Blue')),
    'Common', { sprite: 'news', upgrade: 4 }],
  ['night_market', 'Ночной рынок', start,
    temporary(8, 'всех красных персонажей на поле', { TargetColor: 'Red', TargetCount: everyone }),
    'Uncommon', { sprite: 'bar', upgrade: 4 }],
  ['water_tower', 'Водонапорная башня', lap,
    temporary(9, 'до двух случайных персонажей на противоположной стороне', { TargetPlace: otherSide, TargetCount: 2 }),
    'Common', { sprite: 'ant', upgrade: 5 }],
  ['parking_lot', 'Парковка', start,
    income(8, 'одного случайного персонажа на противоположной стороне навсегда', { TargetPlace: otherSide }),
    'Common', { sprite: 'argo', upgrade: 6 }],
  ['tailor', 'Ателье', lap,
    temporary(16, 'всех жёлтых персонажей на стороне домика', { TargetColor: 'Yellow', TargetPlace: district, TargetCount: everyone }),
    'Uncommon', { sprite: 'news', upgrade: 8 }],
  ['taxi_dispatch', 'Стоянка такси', tagEvent('BallPass', 'Шар проходит через персонажа', 'Driver'),
    value(12, 'добавляет шару {Value} клеток хода. Раз за крутку', { TargetType: 'RunRemained', TargetCount: 1, Once: true }),
    'Uncommon', { sprite: 'argo', upgrade: 4 }],
  ['concert_hall', 'Концертный зал', start,
    repeat(3, 'случайных персонажей ' + tagged('Music') + ' на поле', { TargetTag: 'Music' }),
    'Uncommon', { sprite: 'bar', upgrade: 1 }],
  ['color_shop', 'Лавка красок', start,
    repeat(3, 'случайных жёлтых персонажей на поле', { TargetColor: 'Yellow' }),
    'Uncommon', { sprite: 'bomb', upgrade: 1 }],
  ['road_school', 'Автошкола', lap,
    temporary(10, 'всех персонажей ' + tagged('Driver') + ' на поле', { TargetTag: 'Driver', TargetCount: everyone }),
    'Rare', { sprite: 'argo', upgrade: 6, extra: [[start, grantTag('Driver', 'один случайный персонаж ' + tagged('Man') + ' на стороне домика получает тег ' + icon('Driver'), {
      TargetPlace: district, TargetTag: 'Man',
    })]] }],
  ['radio_tower', 'Телебашня', lap,
    repeat(3, 'случайных синих персонажей на поле', { TargetColor: 'Blue' }),
    'Rare', { sprite: 'radio', upgrade: 1, extra: [[start, paint(3, 'Blue', 'красит до 3 случайных клеток на стороне домика в синий цвет', { TargetPlace: district })]] }],
  ['stadium', 'Городской стадион', lap,
    temporary(6, 'всех персонажей ' + tagged('Sport') + ' за каждый цвет на поле', { TargetTag: 'Sport', TargetCount: everyone, ...colors(track) }),
    'Rare', { sprite: 'ant', upgrade: 4 }],
];

const colorCountReplacements = {
  dispatch: [temporary(21, 'персонажа рядом с домиком', { TargetPlace: neighbors }), 8],
  photo_finish: [cash(45, '+${Value} в счёт за каждого персонажа ' + tagged('Sport') + ' на стороне домика', count('Sport', district)), 15],
  paint_lab: [temporary(24, 'всех красных персонажей на стороне домика', { TargetColor: 'Red', TargetPlace: district, TargetCount: everyone }), 8],
  art_house: [cash(50, '+${Value} в счёт за каждого персонажа ' + tagged('Art') + ' на стороне домика', count('Art', district)), 15],
  video_rental: [temporary(30, 'персонажа с самым низким доходом на поле', { TargetGetter: 'Poorest' }), 12],
  stadium: [temporary(24, 'всех персонажей ' + tagged('Sport') + ' на поле', { TargetTag: 'Sport', TargetCount: everyone }), 10],
};

const v26HouseStrength = {
  salvage: [75, 27], pit_stop: [11, 5], cover_charge: [28, 13], bulletin: [19, 13], diner: [29, 11],
  employment: [13, 6], bus_depot: [8, 3], laundromat: [20, 9], coffee_stand: [15, 8], pharmacy: [9, 5],
  news_kiosk: [10, 4], parking_lot: [10, 6],
};

export function activeV25Houses(rebalance) {
  return nativeV25Houses.map(([key, name, trigger, effect, rarity, options]) => {
    const [mainEffect, baseUpgrade] = colorCountReplacements[key] ?? [effect, options?.upgrade];
    const [sheet, baseValue, text, fields] = mainEffect;
    const [amount, upgrade] = (rebalance && v26HouseStrength[key]) || [baseValue, baseUpgrade];
    return [key, name, trigger, [sheet, amount, text, fields], rarity, { ...options, upgrade }];
  });
}
