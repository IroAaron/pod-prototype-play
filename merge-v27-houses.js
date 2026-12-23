// PoD: черновики / Домики (23 декабря 2026). Value в карточке хранит
// базу первого выделенного параметра; остальные выделенные поля растут на ту же величину.
const tag = name => `@${name}@`;
const oldman = '%c_chel_ticket_for_ball_stop_1%';
const side = 'SameSide';
const opposite = 'OppositeSide';
const near = 'Near';
const all = 999;
const trigger = (event, text, filters = {}) => [event, text, filters];
const start = trigger('BallStart', 'Запуск шара');
const stop = trigger('BallStop', 'Остановка шара');
const lap = trigger('LoopCompleted', 'Завершение круга');
const pass = (text, filters = {}) => trigger('BallPass', text, { ActivatorTargetType: 'Card', ...filters });
const passTag = (name, place) => pass(`Проезд шара по ${tag(name)}${place === side ? ' на стороне домика' : ''}`, {
  ActivatorTag: name, ...(place ? { ActivatorPlace: place } : {}),
});
const shot = (text, filters = {}) => trigger('Shot', text, { ActivatorTargetType: 'Card', ...filters });
const shotSide = shot('Выстрел по персонажу на стороне домика', { ActivatorPlace: side });
const shotTag = (name, place) => shot(`Выстрел по ${tag(name)}${place === side ? ' на стороне домика' : ''}`, {
  ActivatorTag: name, ...(place ? { ActivatorPlace: place } : {}),
});
const strongest = shot('Выстрел по самому прибыльному персонажу', { ActivatorRichest: true });
const count = (name, place = 'Road') => ({
  BonusCountingType: 'CellCount', BonusTargetType: 'Road', BonusTargetPlace: place,
  BonusTargetTag: name, BonusUsageType: 'addition', BonusValueUsageType: 'multiplication',
});

const fieldNames = { Value: 'value', TargetCount: 'target_count', ActivationCount: 'activation_count' };
const effect = (sheet, text, fields, upgradeFields) => [sheet, fields[upgradeFields[0]], text, {
  ...fields, HouseUpgradeFields: upgradeFields.map(field => fieldNames[field]),
}];
const add = (amount, text, fields, fieldsToUpgrade = ['Value']) => effect('MechAddValue', text,
  { Value: amount, ...fields }, fieldsToUpgrade);
const cash = (amount, text = '[b]+${Value}[/b]', fields = {}) => add(amount, text,
  { TargetType: 'PlayerScore', TargetValueType: 'MainValue', ...fields });
const income = (amount, text, fields = {}, scale = ['Value']) => add(amount, text,
  { TargetType: 'Card', TargetValueType: 'MoneyValue', TargetCount: 1, ...fields }, scale);
const temporary = (amount, text, fields = {}, scale = ['Value']) => income(amount, text,
  { DurationType: 'Spin', Duration: 1, ...fields }, scale);
const activate = (targets, repeats, text, filters = {}, scale = ['TargetCount']) => effect('MechActivate', text,
  { TargetType: 'Road', TargetCount: targets, ActivationCount: repeats, ...filters }, scale);
const giveTag = (name, targets, text, fields = {}) => effect('MechAddTag', text,
  { TargetType: 'Card', TargetCount: targets, TagMech: 'дать', NewTags: [name], TagsCount: 1, ...fields }, ['TargetCount']);
const loop = (amount, text, fields = {}) => add(amount, text, { TargetType: 'LoopComplitedCounter', ...fields });
const distance = (amount, text, fields = {}) => add(amount, text, { TargetType: 'RunRemained', TargetCount: 1, ...fields });
const ticket = () => add(1, '[b]+{Value}[/b] {TicketWord}', { TargetType: 'Ticket' });
const repeated = ['ActivationCount'];
const targets = ['TargetCount'];

export const nativeV27Houses = [
  ['graveyard', 'Кладбище', shotSide, cash(110), 'Common', { upgrade: 25 }],
  ['bulletin', 'Розыскная доска', shotTag('Criminal', side), income(14,
    `+\${Value} к доходу случайных ${tag('Lawyer')} (до [b]{TargetCount}[/b]) навсегда`, { TargetTag: 'Lawyer', TargetCount: 2 }, targets), 'Common', { upgrade: 1 }],
  ['salvage', 'Авторазборка', passTag('Driver'), cash(38), 'Common', { upgrade: 10 }],
  ['diner', 'Круглосуточный дайнер', stop, income(12,
    `[b]+\${Value}[/b] к доходу 3 случайных ${tag('Food')} навсегда`, { TargetTag: 'Food', TargetCount: 3 }), 'Common', { upgrade: 4 }],
  ['halftime', 'Трибуна', stop, activate(3, 2, `Активирует до [b]{TargetCount}[/b] случайных ${tag('Sport')} {ActivationTimes}`, { TargetTag: 'Sport' }), 'Common', { upgrade: 1 }],
  ['radio', 'Пиратское радио', lap, activate(2, 1, 'Активирует случайных персонажей одного случайного цвета (до [b]{TargetCount}[/b])', { TargetColor: 'Random' }), 'Common', { upgrade: 1 }],
  ['ticket_booth', 'Билетная касса', stop, ticket(), 'Common', { upgrade: 1, cost: 3 }],
  ['laundromat', 'Прачечная', lap, temporary(24, '+${Value} к доходу [b]{TargetCount}[/b] беднейших персонажей', { TargetCount: 3, TargetGetter: 'Poorest' }, targets), 'Common', { upgrade: 1 }],
  ['post_office', 'Почта', stop, activate(3, 1, 'Активирует случайных персонажей на противоположной стороне (до [b]{TargetCount}[/b])', { TargetPlace: opposite }), 'Common', { upgrade: 1 }],
  ['video_rental', 'Видеопрокат', stop, activate(all, 2, `Активирует всех ${tag('Show business')} и ${tag('Music')} [b]{ActivationTimes}[/b]`, { TargetTagsAny: ['Show business', 'Music'] }, repeated), 'Common', { upgrade: 1 }],
  ['water_tower', 'Водонапорная башня', lap, temporary(30, '+${Value} к доходу случайных персонажей на противоположной стороне (до [b]{TargetCount}[/b])', { TargetPlace: opposite, TargetCount: 2 }, targets), 'Common', { upgrade: 1 }],

  ['news_kiosk', 'Газетный киоск', lap, temporary(70, `[b]+\${Value}[/b] к доходу всех ${oldman} на поле`, { TargetTag: 'Oldman', TargetCount: all }), 'Uncommon', { upgrade: 15 }],
  ['ghetto', 'Гетто', shotTag('Lawyer'), temporary(32, `[b]+\${Value}[/b] к доходу всех ${tag('Criminal')}`, { TargetTag: 'Criminal', TargetCount: all }), 'Uncommon', { upgrade: 8 }],
  ['pawn', 'Ломбард', shotSide, ticket(), 'Uncommon', { upgrade: 1, cost: 4 }],
  ['sheriff', 'Бюро шерифа', passTag('Lawyer'), income(10, `[b]+\${Value}[/b] к доходу случайного ${tag('Lawyer')} навсегда`, { TargetTag: 'Lawyer' }), 'Uncommon', { upgrade: 2 }],
  ['banquet', 'Банкетный зал', passTag('Food'), activate(2, 1, 'Активирует случайных персонажей на стороне домика (до [b]{TargetCount}[/b])', { TargetPlace: side }), 'Uncommon', { upgrade: 1, cost: 5 }],
  ['sports_bar', 'Спортбар', passTag('Sport', side), cash(100), 'Uncommon', { upgrade: 25 }],
  ['sponsor', 'Спонсорская ложа', start, temporary(2, `×2 к доходу случайных ${tag('Sport')} (до [b]{TargetCount}[/b])`, { TargetTag: 'Sport', ValueUsage: 'multiplication' }, targets), 'Uncommon', { upgrade: 1 }],
  ['gallery', 'Галерея', lap, income(10, `[b]+\${Value}[/b] к доходу случайного ${tag('Rich')} за каждого ${tag('Art')} навсегда`, { TargetTag: 'Rich', ...count('Art') }), 'Uncommon', { upgrade: 5 }],
  ['clock', 'Часовая башня', lap, temporary(3, '[b]+${Value}[/b] к доходу всех персонажей на стороне домика', { TargetPlace: side, TargetCount: all }), 'Uncommon', { upgrade: 1 }],
  ['night_market', 'Ночной рынок', start, temporary(15, '[b]+${Value}[/b] к доходу всех красных персонажей', { TargetColor: 'Red', TargetCount: all }), 'Uncommon', { upgrade: 5 }],
  ['tailor', 'Ателье', lap, temporary(25, '[b]+${Value}[/b] к доходу всех жёлтых персонажей на стороне домика', { TargetColor: 'Yellow', TargetPlace: side, TargetCount: all }), 'Uncommon', { upgrade: 8 }],
  ['color_shop', 'Лавка красок', start, activate(3, 1, 'Активирует до [b]{TargetCount}[/b] случайных жёлтых персонажей', { TargetColor: 'Yellow' }), 'Uncommon', { upgrade: 1 }],
  ['roulette', 'Рулетка', trigger('BallStop', 'Остановка шара на персонаже своего цвета', { ActivatorTargetType: 'Card', ActivatorColor: 'Same' }),
    income(5, '[b]+${Value}[/b] к доходу всех персонажей своего цвета навсегда', { TargetColor: 'Same', TargetCount: all }), 'Uncommon', { upgrade: 2, colored: true }],

  ['shooting_range', 'Мишень', passTag('Military'), activate(1, 2, 'Активирует соседнего персонажа [b]{ActivationTimes}[/b]', { TargetPlace: near }, repeated), 'Rare', { upgrade: 1 }],
  ['clubhouse', 'Спортклуб', start, giveTag('Sport', 1, `Даёт тег ${tag('Sport')} случайным персонажам (до [b]{TargetCount}[/b])`), 'Rare', { upgrade: 1 }],
  ['stage', 'Сцена', passTag('Music', side), activate(1, 1, `Активирует случайных ${tag('Show business')} (до [b]{TargetCount}[/b]) [b]{ActivationTimes}[/b]`, { TargetTag: 'Show business' }, ['TargetCount', 'ActivationCount']), 'Rare', { upgrade: 1 }],
  ['bus_depot', 'Автостанция', start, distance(8, '[b]+{Value}[/b] {DistanceWord} хода'), 'Rare', { upgrade: 1 }],
  ['pharmacy', 'Дежурная аптека', stop, activate(all, 2, `Активирует всех ${oldman} на поле [b]{ActivationTimes}[/b]`, { TargetTag: 'Oldman' }, repeated), 'Rare', { upgrade: 2 }],
  ['parking_lot', 'Парковка', stop, loop(1, `[b]+{Value}[/b] {LoopWord} круга за каждого ${tag('Driver')} на стороне домика`, count('Driver', side)), 'Rare', { upgrade: 1 }],
  ['robbery', 'Ограбление', strongest, distance(6, '[b]+{Value}[/b] {DistanceWord} хода', { PendingSpinDistance: true, DurationType: 'Spin', Duration: 1 }), 'Rare', { upgrade: 2 }],
  ['stadium', 'Городской стадион', lap, activate(all, 1, `Активирует всех ${tag('Sport')} на поле [b]{ActivationTimes}[/b]`, { TargetTag: 'Sport' }, repeated), 'Rare', { upgrade: 1 }],
  ['concert_hall', 'Концертный зал', pass('Проезд шара по персонажу на стороне домика', { ActivatorPlace: side }), activate(1, 1, `Активирует случайного ${tag('Music')} на противоположной стороне [b]{ActivationTimes}[/b]`, { TargetTag: 'Music', TargetPlace: opposite }, repeated), 'Rare', { upgrade: 1 }],
  ['track', 'Трек', stop, loop(1, '[b]+{Value}[/b] {LoopWord} круга'), 'Rare', { upgrade: 1, artKey: 'test_track' }],
  ['pool_hall', 'Бильярдная', pass('Проезд шара по угловому персонажу', { ActivatorPlace: 'Corner' }), activate(1, 1, 'Активирует случайного персонажа на стороне домика [b]{ActivationTimes}[/b]', { TargetPlace: side }, repeated), 'Rare', { upgrade: 1 }],
  ['food_court', 'Фудкорт', passTag('Food'), activate(1, 1, `Активирует случайных ${tag('Sport')} (до [b]{TargetCount}[/b])`, { TargetTag: 'Sport' }), 'Rare', { upgrade: 1 }],
  ['scaffold', 'Эшафот', shot('Выстрел в персонажа рядом', { ActivatorPlace: near }), loop(1, '[b]+{Value}[/b] {LoopWord} круга'), 'Rare', { upgrade: 1 }],
  ['paint_workshop', 'Малярная', start, effect('MechChangeColor', 'Перекрашивает случайных персонажей в свой цвет (до [b]{TargetCount}[/b])', { TargetType: 'Road', TargetCount: 3, NewColor: 'Same' }, targets), 'Rare', { upgrade: 1, colored: true }],
];
