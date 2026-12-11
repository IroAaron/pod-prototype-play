const tag = id => '@' + id + '@';
const actor = {
  start: ['BallStart', 'Запуск шара'],
  stop: ['BallStop', 'Остановка шара'],
  lap: ['LoopCompleted', 'Завершение круга'],
  end: ['RunnersStopped', 'Конец крутки'],
};
function event(type, text, fields = {}) { return [type, text, fields]; }
function onTag(type, label, id, place = '') {
  return event(type, label + ' ' + tag(id), { ActivatorTargetType: 'Card', ActivatorTag: id, ActivatorPlace: place });
}
const pass = (id, place) => onTag('BallPass', 'Проезд шара по', id, place);
const stop = (id, place) => onTag('BallStop', 'Остановка шара на', id, place);
const placed = (id, place) => onTag('ItemPlaced', 'На поле встал', id, place);
const removed = (id, place) => onTag('ItemRemoved', 'С поля убрали', id, place);
const activated = (id, place) => onTag('CellActivated', 'Сработал', id, place);
const nearStop = event('BallStop', 'Шар остановился рядом', { ActivatorTargetType: 'Road', ActivatorPlace: 'Near' });
const cornerStop = event('BallStop', 'Шар остановился в углу', { ActivatorTargetType: 'Road', ActivatorPlace: 'corner' });
const nearPass = event('BallPass', 'Шар проехал рядом', { ActivatorTargetType: 'Road', ActivatorPlace: 'Near' });
const greenStop = event('BallStop', 'Шар остановился на зелёной клетке', { ActivatorTargetType: 'Road', ActivatorColor: 'Green' });
const redStop = event('BallStop', 'Шар остановился на красной клетке', { ActivatorTargetType: 'Road', ActivatorColor: 'Red' });
const own = (type, text) => event(type, text, { ActivatorTargetType: 'Road', ActivatorPlace: 'MyPosition' });
const cash = (n, extras = {}) => ['MechAddValue', n, '+${Value} игроку', { TargetType: 'PlayerScore', TargetValueType: 'MainValue', ...extras }];
const tally = (n, text, { tag: bonusTag = '', place = '', color = '', type = 'Road', count = 'CellCount', ...extras } = {}) => [
  'MechAddValue', n, '+${Value} ' + text, { TargetType: 'PlayerScore', TargetValueType: 'MainValue', BonusCountingType: count,
    BonusUsageType: 'addition', BonusValueUsageType: 'multiplication', BonusTargetType: type, BonusTargetPlace: place, BonusTargetTag: bonusTag, BonusTargetColor: color, ...extras },
];
const payTag = (n, id, place = '', where = 'на поле') => tally(n, 'за каждого ' + tag(id) + ' ' + where, {tag: id, place});
const income = (n, text, fields) => ['MechAddValue', n, '+${Value} к доходу ' + text, { TargetType: 'Card', TargetValueType: 'MoneyValue', ...fields }];
const temp = (n, text, fields = {}) => income(n, text, { TargetCount: 999, DurationType: 'Spin', Duration: 1, ...fields });
const repeat = (n, text, fields = {}) => ['MechActivate', n, 'Повторно срабатывают ' + text, { TargetType: 'Road', TargetCount: n, ActivationCount: 1, ...fields }];
const condition = (id, place = 'Road', absent = false) => ({ ConditionTag: id, ConditionPlace: place, ConditionAbsent: absent });
const ids = {
  teacher: 'c_chel_bonus_to_neighbors_1', scientist: 'c_chel_money_mult_houses_same_side_forball_pass_1',
  cook: 'c_chel_bonus_by_color_on_side_1', bartender: 'c_v22_bartender', biker: 'c_chel_money_if_on_corner_1',
  taxi: 'c_chel_bonus_opposite_chel_for_loop_1', engineer: 'c_chel_engineer_1', broker: 'c_chel_become_other_chel_on_color_stop_1',
  lawyer: 'c_chel_money_for_activation_chel_near_1', croupier: 'c_v22_croupier', soldier: 'c_chel_money_for_tag_opposite_side_1',
  rocker: 'c_chel_money_for_tag_near_1', photographer: 'c_chel_money_for_color_activation_on_opp_side_1', welder: 'c_v22_welder', rapper: 'c_v22_rapper',
};
const grant = (...keys) => ({ GrantTo: keys.map(key => ids[key]) });
const talent = (row, ...keys) => {
  const [sheet, n, text, fields] = row;
  return [sheet, n, text, { ...fields, ...grant(...keys) }];
};
const selfPass = own('BallPass', 'Шар проехал по носителю');
const selfStop = own('BallStop', 'Шар остановился на носителе');
const selfPlaced = own('ItemPlaced', 'Носитель встал на поле');
const common = [
  ['payroll', 'Табельная', actor.start, temp(3, 'четырём ' + tag('Man'), { TargetCount: 4, TargetTag: 'Man' })],
  ['workshop', 'Сдельный цех', pass('Driver'), cash(5)],
  ['catering', 'Буфет', actor.start, temp(8, 'всем ' + tag('Food'), { TargetTag: 'Food' })],
  ['ticket_office', 'Касса стадиона', actor.lap, payTag(8, 'Sport')],
  ['announcer', 'Дикторская', actor.lap, cash(25)],
  ['dispatch', 'Диспетчерская', actor.start, temp(6, 'всем соседям', { TargetPlace: 'Near' })],
  ['coffee', 'Кофейный киоск', actor.start, temp(5, 'трём самым бедным челам', { TargetCount: 3, TargetGetter: 'Poorest' })],
  ['newsstand', 'Газетный киоск', actor.lap, temp(9, 'всем ' + tag('Show business') + ' на стороне домика', { TargetTag: 'Show business', TargetPlace: 'SameSide' })],
  ['phone_booth', 'Телефонная будка', actor.stop, tally(35, 'за каждый цвет среди соседей', { count: 'ColorCount', place: 'Near' })],
  ['shift', 'Бюро смен', selfPlaced, talent(temp(14, 'носителю', { TargetCount: 1, TargetPlace: 'MyPosition' }), 'teacher', 'scientist')],
  ['route', 'Конечная остановка', nearStop, cash(90)],
  ['tailors', 'Ателье формы', actor.start, temp(12, 'всем ' + tag('Woman') + ' на стороне домика', { TargetTag: 'Woman', TargetPlace: 'SameSide' })],
  ['checkroom', 'Гардероб', placed('Show business'), cash(45)],
  ['photo_booth', 'Фотобудка', actor.lap, talent(cash(24), 'photographer')],
  ['credit_window', 'Касса взаимопомощи', placed('Lawyer'), temp(11, 'всем соседям домика', { TargetPlace: 'Near' })],
  ['freight', 'Погрузочная', pass('Driver', 'Near'), temp(5, 'всем ' + tag('Driver') + ' на стороне домика', { TargetPlace: 'SameSide', TargetTag: 'Driver' })],
  ['street_bar', 'Бар у трассы', actor.stop, payTag(20, 'Food', 'SameSide', 'на стороне домика')],
  ['office_clock', 'Табельные часы', actor.lap, temp(3, 'всем соседям', { TargetPlace: 'Near' })],
  ['corner_store', 'Угловая лавка', actor.start, temp(10, 'всем челам в углах', { TargetPlace: 'corner' })],
  ['spare_parts', 'Магазин запчастей', nearPass, temp(4, 'одному случайному соседу', { TargetPlace: 'Near', TargetCount: 1 })],
  ['work_card', 'Биржа труда', actor.end, tally(20, 'за каждый цвет среди челов', { count: 'ColorCount' })],
  ['coat_check', 'Бюро находок', removed('Criminal'), cash(42)],
  ['record_stall', 'Киоск пластинок', actor.start, temp(14, 'всем ' + tag('Music'), { TargetTag: 'Music' })],
  ['corner_exchange', 'Пункт размена', cornerStop, cash(95)],
];
const uncommon = [
  ['union', 'Профсоюз', actor.lap, temp(6, 'случайному соседу за каждого ' + tag('Driver') + ' на поле', { TargetPlace: 'Near', TargetCount: 1, BonusCountingType: 'CellCount', BonusUsageType: 'addition', BonusValueUsageType: 'multiplication', BonusTargetType: 'Road', BonusTargetTag: 'Driver' })],
  ['terminal', 'Автовокзал', actor.lap, repeat(2, 'до {Value} случайных ' + tag('Driver'), { TargetTag: 'Driver' })],
  ['contact', 'Телефонная станция', placed('Rich'), ['MechAddValue', 95, '+${Value} игроку, если на поле есть ' + tag('Lawyer'), { TargetType: 'PlayerScore', TargetValueType: 'MainValue', ...condition('Lawyer') }]],
  ['credits', 'Кредитный союз', actor.end, income(8, 'двум случайным ' + tag('Rich') + ' навсегда', { TargetTag: 'Rich', TargetCount: 2 })],
  ['courier', 'Пункт выдачи', nearStop, repeat(3, 'до {Value} случайных клеток на стороне домика', { TargetPlace: 'SameSide' })],
  ['scoreboard', 'Спортбюро', actor.lap, temp(6, 'всем ' + tag('Sport'), { TargetTag: 'Sport' })],
  ['talent_agency', 'Кастинг-агентство', actor.start, talent(temp(16, 'носителю', { TargetPlace: 'MyPosition', TargetCount: 1 }), 'rapper', 'bartender')],
  ['city_news', 'Редакция', actor.start, temp(12, 'двум самым бедным на противоположной стороне', { TargetCount: 2, TargetGetter: 'Poorest', TargetPlace: 'OppositeSide' })],
  ['inspection', 'Смотровая вышка', actor.lap, repeat(2, 'до {Value} случайных угловых клеток', { TargetPlace: 'corner' })],
  ['repair_line', 'Кузовная станция', selfStop, talent(['MechChangeColor', 2, 'Два случайных соседа носителя принимают его цвет', { TargetType: 'Road', TargetPlace: 'Near', TargetCount: 2, NewColor: 'Same' }], 'engineer', 'welder')],
  ['pension', 'Пенсионный фонд', actor.end, ['MechAddValue', 140, '+${Value} игроку один раз за раунд, если на поле нет ' + tag('Rich'), { TargetType: 'PlayerScore', TargetValueType: 'MainValue', ...condition('Rich', 'Road', true), OncePerRound: true }]],
  ['shift_bonus', 'Цех премирования', actor.lap, temp(10, 'всем соседям, если рядом есть ' + tag('Military'), { TargetPlace: 'Near', ...condition('Military', 'Near') })],
  ['vault', 'Ночная касса', redStop, payTag(30, 'Criminal')],
  ['police_band', 'Дежурная часть', removed('Criminal', 'SameSide'), cash(115)],
  ['pawn', 'Ломбард', removed('Rich'), temp(14, 'всем соседям домика', { TargetPlace: 'Near' })],
  ['savings', 'Сберкасса', actor.end, ['MechAddValue', 1, '+{Value} бил. один раз за раунд, если на поле есть ' + tag('Rich'), { TargetType: 'Ticket', OncePerRound: true, ...condition('Rich') }]],
  ['driving_school', 'Автошкола', selfPass, talent(temp(7, 'носителю', { TargetPlace: 'MyPosition', TargetCount: 1 }), 'taxi', 'engineer')],
  ['lab', 'Цветная лаборатория', actor.lap, tally(27, 'за каждый цвет среди челов на стороне домика', { count: 'ColorCount', place: 'SameSide' })],
  ['sports_med', 'Кабинет восстановления', stop('Sport'), income(9, 'случайному ' + tag('Sport') + ' навсегда', { TargetTag: 'Sport', TargetCount: 1, OncePerRound: true })],
  ['gallery', 'Арт-склад', actor.lap, payTag(25, 'Art')],
  ['bookkeeping', 'Бухгалтерское бюро', actor.end, ['MechAddValue', 1, '+{Value}% квоты игроку', { TargetType: 'PlayerScore', TargetValueType: 'MainValue', Value: 0.01, ValueFromQuota: true }]],
  ['night_market', 'Ночной рынок', greenStop, payTag(29, 'Rich')],
  ['stadium_call', 'Радиорубка', actor.start, repeat(2, 'до {Value} случайных ' + tag('Sport') + ' на стороне домика', { TargetTag: 'Sport', TargetPlace: 'SameSide' })],
  ['kitchen', 'Заготовочный цех', activated('Food', 'Near'), temp(5, 'случайному ' + tag('Food') + ' на стороне домика', { TargetPlace: 'SameSide', TargetTag: 'Food', TargetCount: 1 })],
  ['backstage', 'Гримёрный фургон', actor.stop, repeat(3, 'до {Value} случайных ' + tag('Show business'), { TargetTag: 'Show business' })],
];
const rare = [
  ['exchange', 'Расчётная палата', actor.end, payTag(58, 'Rich')],
  ['broadcast', 'Телецентр', actor.end, repeat(4, 'до {Value} случайных ' + tag('Rich'), { TargetTag: 'Rich' })],
  ['electric', 'Подстанция', actor.lap, tally(28, 'за каждый установленный домик', { type: 'House' })],
  ['studio', 'Киноконцерн', actor.start, talent(temp(40, 'носителю', { TargetPlace: 'MyPosition', TargetCount: 1 }), 'rapper', 'rocker')],
  ['venue', 'Концертный зал', actor.lap, repeat(4, 'до {Value} случайных ' + tag('Show business'), { TargetTag: 'Show business' })],
  ['relay', 'Ретранслятор', actor.lap, tally(35, 'за каждый цвет среди челов на противоположной стороне', { count: 'ColorCount', place: 'OppositeSide' })],
  ['motors', 'Моторный завод', actor.lap, repeat(4, 'до {Value} случайных ' + tag('Driver') + ' на противоположной стороне', { TargetTag: 'Driver', TargetPlace: 'OppositeSide' })],
  ['academy', 'Академия наставников', selfStop, talent(income(13, 'всем соседям носителя навсегда', { TargetPlace: 'Near', TargetCount: 999 }), 'teacher', 'scientist')],
  ['tower', 'Радиобашня', actor.stop, ['MechAddValue', 250, '+${Value} игроку, если на стороне домика есть ' + tag('Music'), { TargetType: 'PlayerScore', TargetValueType: 'MainValue', ...condition('Music', 'SameSide') }]],
  ['exchange_floor', 'Торговый зал биржи', actor.lap, talent(['MechAddValue', 50, 'Носитель приносит игроку {Value}% своего дохода', { TargetType: 'PlayerScore', TargetValueType: 'MoneyValue', ValueMultiplier: 0.5 }], 'broker', 'croupier')],
  ['casino', 'Зал высоких ставок', stop('Rich'), repeat(5, 'до {Value} случайных ' + tag('Criminal') + ' на стороне домика', { TargetTag: 'Criminal', TargetPlace: 'SameSide' })],
  ['printshop', 'Типография', actor.lap, repeat(4, 'до {Value} случайных клеток рядом с домиком', { TargetPlace: 'Near' })],
  ['garage', 'Гараж коллекционера', selfStop, talent(['MechAddValue', 75, 'Носитель приносит игроку {Value}% своего дохода за каждый цвет на его стороне', { TargetType: 'PlayerScore', TargetValueType: 'MoneyValue', ValueMultiplier: 0.75, BonusCountingType: 'ColorCount', BonusUsageType: 'addition', BonusValueUsageType: 'multiplication', BonusTargetType: 'Road', BonusTargetPlace: 'SameSide' }], 'biker', 'taxi')],
  ['studio_a', 'Цветной кинопавильон', actor.lap, tally(48, 'за каждый цвет среди ' + tag('Art') + ' на поле', { count: 'ColorCount', tag: 'Art' })],
  ['switchboard', 'Пульт оператора', cornerStop, repeat(4, 'до {Value} случайных клеток на противоположной стороне', { TargetPlace: 'OppositeSide' })],
  ['gallery_fund', 'Фонд коллекционера', activated('Art'), cash(30)],
  ['finish_line', 'Финишная арка', actor.end, tally(93, 'за каждый цвет среди челов', { count: 'ColorCount' })],
  ['salvage', 'Бюро списаний', removed('Military'), cash(270)],
  ['engine_room', 'Машинное отделение', actor.start, ['MechAddValue', 12, 'Шар проезжает на {Value} клеток дальше, если рядом есть ' + tag('Driver'), { TargetType: 'RunRemained', TargetCount: 1, ...condition('Driver', 'Near') }]],
  ['comptroller', 'Расчётный центр', actor.end, ['MechAddValue', 3, '+{Value}% квоты игроку, если на поле есть ' + tag('Rich'), { TargetType: 'PlayerScore', TargetValueType: 'MainValue', Value: 0.03, ValueFromQuota: true, ...condition('Rich') }]],
  ['depot', 'Ремонтное депо', selfStop, talent(repeat(2, 'до {Value} случайных соседних клеток цвета носителя', { TargetPlace: 'Near', TargetColor: 'Same' }), 'engineer', 'welder')],
];

export const nativeV24Houses = [
  ...common.map(row => [...row, 'Common']),
  ...uncommon.map(row => [...row, 'Uncommon']),
  ...rare.map(row => [...row, 'Rare']),
];
export const talentPortrait = id => '%' + id + '%';
