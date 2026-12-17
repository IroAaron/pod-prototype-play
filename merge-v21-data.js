// V21 is a deterministic overlay on the fully assembled V20 bundle.
// Sheet decisions are kept separately so rebuilding never requires a live sheet.
import { configureMergeTalents } from './merge-v21-talents.js?v=2d88cbc6db';
import { configureMergeProgression } from './merge-v21-progression.js?v=2d88cbc6db';
import { configureSheetHouses } from './merge-v22-houses.js?v=2d88cbc6db';

export function mergeV21Bundle(data, graph) {
  data.meta.engine.randomStartDeck = { ...data.meta.engine.randomStartDeck, size: 12, minDistinct: 5 };
  data.sprints.main_sprint.rewardTickets = data.sprints.main_sprint.stage.map(stage => [0, 6, 9, 12][stage]);
  data.sprints.main_sprint.rewardTicketsPerRunner = data.sprints.main_sprint.stage.map(stage => [0, 6, 8, 10][stage]);
  data.sprints.main_sprint.quota = [160, 400, 1000, 1700, 2600, 3600, 4200, 5300, 6800, 8500, 10500, 13000, 16000, 20000, 25000, 31000, 38000, 47000];
  const roots = new Map();
  for (const r of data.replaceOnTrigger) if (r.onBallStop) roots.set(r.replacementItem, r.itemToReplace);
  const root = id => { for (let i = 0; i < 20 && roots.has(id); i++) id = roots.get(id); return id; };
  const names = new Map(Object.values(data.items).filter(s => s.type === 'Card' && !s.key && !/[+]/.test(data.text.names[s.id] || '')).map(s => [data.text.names[s.id], s.id]));
  const clones = [
    ['Путешественник', 'traveller', 'Гид', 'Uncommon'], ['Машинист', 'engineer', 'Дальнобойщик', 'Uncommon'],
    ['Аниматор', 'animator', 'Актер', 'Uncommon'], ['Сомелье', 'sommelier', 'Шеф', 'Uncommon'], ['Рейдер', 'raider', 'Грабитель', 'Rare'],
  ];
  if (graph.exact) clones.push(['Гуманоид', 'humanoid', 'Робот', 'Rare']);
  for (const [name, key, source, rarity] of clones) {
    const id = `c_v21_${key}`;
    data.items[id] = { ...structuredClone(data.items[names.get(source)]), id, rarity };
    if (key === 'humanoid') data.items[id].overheat = 0;
    data.text.names[id] = name;
    names.set(name, id);
  }
  for (const { name, key, template, tags } of graph.cards ?? []) {
    const id = `c_v22_${key}`;
    const file = `card_track_board_${key}_mini.png`;
    data.items[id] = { ...structuredClone(data.items[names.get(template)]), id, tags, sprite: file, overheat: 0 };
    data.text.names[id] = name;
    data.assets[`res://roulette_interface/pod-mini characters/${file}`] = `assets/chels/${file}`;
    names.set(name, id);
  }
  const resolve = name => {
    const explicit = name.match(/\((c_[^)]+)\)/)?.[1];
    const id = explicit || names.get(name);
    if (!data.items[id]) throw new Error(`V21: unknown character ${name}`);
    return id;
  };
  const excluded = new Set(graph.excluded?.map(r => r.row) || []);
  // v22: снимок «Граф комбо» — рецепты по флагу «Используется?» (старые снимки флага не имеют)
  const selected = graph.recipes.filter(r => graph.exact ? r.used !== false && !excluded.has(r.row) : r.approved);
  // редкость — с листа «Челы»; пустая/Base стартовых совпадает с «Базовый»
  for (const [name, rarity] of Object.entries(graph.rarity || {})) {
    const s = data.items[resolve(name)];
    if (!(rarity === 'Base' && ['', 'Base', undefined].includes(s.rarity))) s.rarity = rarity;
  }
  // магазин — только уровень 0 таблицы; уникальные (особые раунды, легендарные паки) в граф не входят
  const shopIds = graph.shop ? new Set(graph.shop.map(resolve)) : null;
  const recipes = [...selected, ...(graph.additionalRecipes || [])].map(r => ({ ...r, from: resolve(r.source), with: resolve(r.partner), to: resolve(r.result) }));
  const oldLevels = Object.fromEntries(recipes.map(r => [r.to, Math.max(...recipes.filter(x => x.to === r.to).map(x => x.level))]));
  const depth = graph.exact ? sheetRecipeDepths(data, recipes) : configureMergeProgression(data, recipes, resolve);
  const powerLevels = { ...oldLevels };
  for (const r of recipes) powerLevels[r.to] = Math.max(powerLevels[r.to] || 0, depth[r.to]);
  for (let pass = 0; pass < recipes.length; pass++) for (const r of recipes)
    powerLevels[r.to] = Math.max(powerLevels[r.to], (powerLevels[r.from] || 0) + 1);
  data.meta.engine.mergeProgressionBalance = true;
  data.meta.engine.mergeFreshDraws = 2;
  // Only profession recipes survive: no automatic +/++ or legacy house conversions.
  data.replaceItems = recipes.map(r => ({ id: `v21_sheet_${r.row}`, itemToReplace: r.from, replacementItem: r.to, conditionItems: [r.with], conditionTerm: 'Near', conditionNum: 1, conditionNums: [1] }));
  data.replaceOnTrigger = [];
  data.upgradeOptions = {};
  const levels = {};
  for (const r of recipes) { levels[r.from] ??= 0; levels[r.with] ??= 0; levels[r.to] = Math.max(levels[r.to] || 0, r.level); }
  const outgoing = new Set(recipes.flatMap(r => [r.from, r.with]));
  const results = new Set(recipes.map(r => r.to));
  const baseById = {};
  for (const s of Object.values(data.items)) if (s.type === 'Card') {
    baseById[s.key || s.id] = names.get((data.text.names[s.id] || '').replace(/\++$/, '')) || root(s.id);
    s.mechanics = [];
    data.text.descs[`${s.key || s.id}_desc`] = '';
    // Keep legacy identifiers valid in special decks, but strip their inherited powers.
    if (!s.key && root(s.id) === s.id) {
      s.mergeDepth = depth[s.id] || 0;
      s.mergeLevel = powerLevels[s.id] ?? levels[s.id] ?? 0;
      s.mergeOnly = shopIds ? s.rarity !== 'Uniq' && !shopIds.has(s.id) : graph.exact ? results.has(s.id) && s.mergeLevel >= 3 : s.mergeDepth >= 4;
      if (!shopIds && graph.exact && results.has(s.id) && s.mergeLevel === 2) s.availableFromRound = ['Common','Base',''].includes(s.rarity || '') ? 9 : 12;
      if (shopIds?.has(s.id)) { s.mergeLevel = 0; s.moneyValue = Math.max(5, Math.min(9, s.moneyValue)); }
      s.mergeTerminal = results.has(s.id) && !outgoing.has(s.id);
      if (s.id in levels) {
        s.moneyValue = s.mergeLevel ? incomeAtLevel(s.mergeLevel) : Math.max(5, Math.min(9, s.moneyValue));
        // Preserve the V17 profession rarity inherited by V20; merge depth only sets money.
      }

    }
  }
  // v22: заработок — с листа «Челы» («$ заработок v22»), ГД задаёт его вручную
  for (const [name, money] of Object.entries(graph.money || {})) data.items[resolve(name)].moneyValue = money;
  // Houses grant a skill to every copy of the named professions, anywhere on the road.
  const houseSpecs = [
    ['h_value_teacher_near_for_loop', ['Студент', 'Учитель']],
    ['h_money_nurse_near_for_activate_nurse_near', ['Медсестра', 'Психолог']],
    ['h_money_cooks_and_waiters_for_activate_chief_near', ['Повар', 'Шеф']],
    ['h_money_mechanics_and_drivers_for_ball_stop', ['Автомеханик', 'Таксист']],
    ['h_money_police_and_judges_for_appear_criminal', ['Адвокат', 'Судья']],
    ['h_money_music_per_fan_for_activate_musician_near', ['Музыкант', 'Рок музыкант']],
    ['h_money_actors_and_producers_for_activate_photographer_near', ['Актер', 'Продюсер']],
    ['h_money_coach_and_sport_for_loop', ['Тренер', 'Фитнес-тренер']],
    ['h_money_soccer_and_fans_for_activate_soccer_near', ['Футболист', 'Черлидер']],
    ['h_money_swimmers_and_serfs_for_ball_pass_blue', ['Пловец', 'Серфингист']],
    ['h_money_guides_per_house_for_loop', ['Гид', 'Путешественник']],
    ['h_money_brokers_per_rich_for_ball_stop', ['Брокер', 'Бизнесмен', 'Миллиардер']],
    ['h_money_faith_for_activate_faith_all', ['Монах', 'Священник']],
    ['h_money_undertaker_for_kill_chel_all', ['Гробовщик']],
    ['h_money_criminals_for_kill_lawyer_same_side', ['Аферист', 'Гангстер']],
    ['h_money_painter_and_art_for_activate_art_near', ['Рисовальщик', 'Художник']],
    ['h_money_builders_and_miners_for_start_spin', ['Строитель', 'Шахтер']],
    ['h_money_clown_for_activate_crazy_all', ['Клоун', 'Фокусник']],
    ['h_money_spaceman_for_start_spin', ['Космонавт', 'Робот']],
    ['h_money_woman_and_model_for_activate_photographer_opposite_side', ['Проститутка', 'Фотомодель']],
    ['h_money_cleaners_for_kill_near_chel', ['Уборщик', 'Бездомный']],
    ['h_money_farmer_and_cook_for_activate_farmer_near', ['Фермер', 'Курьер']],
    ['h_money_military_for_kill_criminal_same_side', ['Военный', 'Вышибала']],
  ];
  for (const s of Object.values(data.items)) if (s.type === 'House') s.mechanics = [];
  const houseIds = [];
  for (const [id, targets] of houseSpecs) {
    const s = data.items[id];
    if (!s) throw new Error(`V21: unknown house ${id}`);
    s.grantedAbility = { targets: targets.map(resolve) };
    s.mainValueEnabled = false; s.valueMin = 0; s.valueMax = 0; s.moneyValue = 0; s.usage = 'addition';
    s.shopCost = 3; s.deckWeight = 1; s.rarity = 'Common';
    s.tags = [...new Set(s.grantedAbility.targets.flatMap(id => data.items[id].tags))];
    houseIds.push(id);
  }
  for (const [id, deck] of Object.entries(data.decks)) {
    deck.settings = deck.settings.map(id => baseById[id] || id);
    if (id.startsWith('shop_deck_houses') && deck.settings.length) deck.settings = [...houseIds];
  }
  // The V20 variants are archive content, not independent professions in V21's collection.
  for (const [id, s] of Object.entries(data.items)) if (s.type === 'Card' && baseById[id] !== id) delete data.items[id];
  // New sources must be buyable; results stay obtainable via their recipes and existing packs.
  for (const [name] of clones) {
    const id = resolve(name);
    if (!results.has(id)) data.decks.shop_deck_card_city_life.settings.push(id);
  }
  data.decks.shop_deck_card_city_life.settings.push(resolve('Вор'), resolve('Психолог'), resolve('Игрок'));
  if (shopIds) {
    // каждый чел уровня 0 лежит хотя бы в одном паке магазина
    const inShop = new Set(Object.values(data.shops).flatMap(sh => sh.packsInShop).flatMap(p => data.packs[p]?.fillSources || []).flatMap(src => data.decks[src]?.settings || []));
    for (const id of shopIds) if (!inShop.has(id)) data.decks.shop_deck_card_city_life.settings.push(id);
  }
  const template = data.items.a_inheritance;
  for (const [id, name, desc] of [
    ['a_v21_color_pairs', 'Цветной резонанс', 'После остановки шара соседи одного цвета дополнительно активируются. Без этого артефакта цветных комбо нет.'],
    ['a_v21_merge_choice', 'Развилка судьбы', 'Остановка шара на персонаже → выберите, в кого он превратится по одному из его рецептов, без партнёра. Если рецептов нет — навсегда +25% базового дохода (минимум $1).'],
  ]) {
    data.items[id] = { ...structuredClone(template), id, deckWeight: 10, mechanics: [] };
    data.text.names[id] = name; data.text.descs[`${id}_desc`] = desc;
    data.decks.artefact_deck.settings.push(id);
  }
  // Early free recipe choices bypass every ingredient in a long branch.
  // Keep the artifact's power intact, but put it among final-stage rewards.
  data.items.a_v21_merge_choice.availableFromRound = 12;
  data.mergeV21 = { baseById, recipes, houseIds, source: graph.source, ...(shopIds ? { shopIds: [...shopIds] } : {}), ...(graph.exact ? { exactSheet: {readAt:graph.readAt,sheetId:graph.sheetId,excluded:graph.excluded} } : {}) };
  const portraits = [
    ['Рейдер', 'raider'], ['Машинист', 'engineer'], ['Рисовальщик', 'sketcher'],
    ['Повар', 'cook'], ['Охранник', 'guard'], ['Бизнесмен', 'businessman'],
    ['Сомелье', 'sommelier'], ['Аниматор', 'animator'], ['Путешественник', 'traveller'],
  ];
  if (graph.exact) portraits.push(['Гуманоид', 'humanoid']);
  for (const [name, key] of portraits) {
    const file = `card_track_${key === 'humanoid' ? 'v22' : 'v21'}_${key}_mini.png`;
    data.items[resolve(name)].sprite = file;
    data.assets[`res://roulette_interface/pod-mini characters/${file}`] = `assets/chels/${file}`;
  }
  configureMergeTalents(data, resolve);
  if (graph.houses) configureSheetHouses(data, graph.houses, resolve);
  return data;
}

// An exact sheet import never changes recipe ingredients to manipulate pacing.
function sheetRecipeDepths(data, recipes) {
  const results=new Set(recipes.map(r=>r.to));
  const depth=Object.fromEntries(Object.values(data.items).filter(s=>s.type==='Card').map(s=>[s.id,results.has(s.id)?Infinity:0]));
  for(let pass=0;pass<recipes.length;pass++)for(const r of recipes)
    depth[r.to]=Math.min(depth[r.to],1+Math.max(depth[r.from],depth[r.with]));
  for(const r of recipes)if(!Number.isFinite(depth[r.to]))throw new Error(`Sheet recipe cannot be constructed: row ${r.row}`);
  return depth;
}
function incomeAtLevel(level) {
  const values=[6,14,32,75,170,350,700,1400];
  return values[level] ?? 1400 * 2 ** (level - 7);
}
