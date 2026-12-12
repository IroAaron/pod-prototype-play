import { configureSheetHouses } from './merge-v22-houses.js?v=b92b482856';

// The balance sheet uses inflected names. List the text forms in the same order as its character column.
const housePortraitForms = {
  2: ['Учителю', 'Ученому', 'Студенту'], 3: ['Бармену', 'Байкера'],
  14: ['Брокеру', 'Игроку'], 18: ['Таксиста'], 20: ['Ученого'],
  22: ['Военному'], 25: ['Психологу'],
  26: [['Заключенному', 'Заключенного']], 28: ['Гида'], 33: ['Гробовщике', 'Экзорцисте'],
  37: ['себе'], 40: ['Гуманоиде', 'Роботе'], 41: ['Парикмахера', 'Швеи'],
  42: ['Строителя', 'Уборщика'], 43: ['Физкультурнику', 'Качку'],
  44: ['Лоббиста'], 45: ['Фермера'], 46: ['Шахтеру'],
  47: ['Проститутке', 'Сутенеру'], 48: ['Охраннику', 'Надзирателю'],
  49: ['Серфингисту', 'Пловцу'], 50: ['Мошеннику', 'Крупье'],
  51: ['Танцору диско', 'Рэперу'], 52: ['Каратисту', 'Тренеру'],
  53: ['Продажному копу', 'Рейдеру'], 54: ['Футболисту', 'Спортивному агенту'],
  55: ['Фитнес-тренеру'], 56: ['Пилоту'], 57: ['Монаху', 'Священнику'],
  58: ['Хиппи', 'Сумасшедшему'], 59: ['Путешественнику', 'Гиду'],
  60: ['Машинисту', 'Сварщику'], 61: ['Старику'],
  62: ['Фотографе', 'Фотомодели', 'Модели Playboy'], 63: ['Моряке', 'Пирате'],
  64: ['Фокуснике', 'Клоуне'], 65: ['Музыканте', 'Продюсере', 'Рок музыканте'],
  66: ['Пожарном', 'Сапере'], 67: ['Меценате', 'Коллекционере', 'Охотнике за сокровищами'],
  68: ['Наемником', 'Киллером'], 69: ['Супергерое', 'Суперзлодее'],
  70: ['Крестном отце', 'Оружейном бароне'], 71: ['Каскадере', 'Рестлере'],
  72: ['Маньяке', 'Призраке оперы'], 73: ['Рабовладельце', 'Надзирателе'],
};
const explicitHousePortraits = {
  15: [['Бизнесмена', 'Бизнесмен']], 21: [['Официанту', 'Официант']],
  24: [['Заключенному', 'Заключенный']], 73: [['Заключенного', 'Заключенный']],
};

const houseTagForms = {
  Driver: ['Водителю', 'Водителя'],
  Rich: ['Богаче', 'Богача', 'Богачу'],
  Criminal: ['Преступника'],
  team: ['Рабочего'],
  Sport: ['Спортсмену', 'Спортсмене', 'Спортсмена'],
  Military: ['Военного'],
  Art: ['персонажу с тегом «Искусство»'],
  Food: ['персонажа с тегом «Еда»'],
  Lawyer: ['Законника'],
  Faith: ['Верующего'],
  Musician: ['Музыканта'],
  'Show business': ['персонажа с тегом «Шоу-бизнес»'],
};

function removeCharacterAbilities(item) {
  return item.type === 'Card' && item.rarity !== 'Uniq' && !item.isBlocked;
}

function formatHouseDescriptions(data, houses, resolve) {
  const mini = 'res://roulette_interface/pod-mini characters/';
  for (const { row, names } of houses) {
    const house = data.items[`h_v22_sheet_${row}`];
    const key = `${house.id}_desc`;
    for (const [tag, forms] of Object.entries(houseTagForms)) {
      for (const form of forms) {
        if (!data.text.descs[key].includes(form)) continue;
        const path = data.tagIcons[tag]?.image;
        if (!data.assets[path]) throw new Error(`V23: нет иконки тега ${tag} для домика ${row}`);
        data.text.descs[key] = data.text.descs[key].replaceAll(form, `[img width=32]${path}[/img]`);
      }
    }
    const sheetForms = (housePortraitForms[row] ?? []).flatMap((forms, i) => [].concat(forms).map(form => [form, names[i]]));
    const references = [...sheetForms, ...(explicitHousePortraits[row] ?? [])].sort((a, b) => b[0].length - a[0].length);
    for (const [form, name] of references) {
      if (!data.text.descs[key].includes(form)) continue;
      const path = mini + data.items[resolve(name)].sprite;
      if (!data.assets[path]) throw new Error(`V23: нет иконки персонажа ${name} для домика ${row}`);
      data.text.descs[key] = data.text.descs[key].replaceAll(form, `[img width=32]${path}[/img]`);
    }
    // The sheet describes the Businessman as the trigger. The Accountant is only a design association.
    if (row === 15) house.directHouse.actor = { id: resolve('Бизнесмен') };
  }
}

export function mergeV23Bundle(data, source, houses) {
  const { config, pulledAt, gameRef } = source;
  Object.assign(data.meta, { pulledAt, gameRef });
  const chains = config.CardUpgrades.slice(1).filter(([id, base]) => id && data.items[base]);
  const aliases = new Map(chains.flatMap(([chain, base, ...upgrades]) =>
    [chain, ...upgrades.filter(Boolean)].map(id => [id, base])));
  aliases.set('c_start_chel_2', 'c_start_chel_1').set('c_start_chel_3', 'c_start_chel_1');
  const baseId = id => aliases.get(id) ?? id;
  const members = id => data.items[baseId(id)] ? [baseId(id)] : [];
  const baseSprites = new Set(Object.values(data.items).filter(item => !aliases.has(item.id)).map(item => item.sprite));
  const upgradeSprites = new Map();
  for (const [upgrade, base] of aliases) {
    const sprite = data.items[upgrade]?.sprite;
    if (sprite && !baseSprites.has(sprite) && data.items[base]?.sprite) upgradeSprites.set(sprite, data.items[base].sprite);
    delete data.items[upgrade];
    delete data.text.names[upgrade];
    delete data.text.descs[`${upgrade}_desc`];
  }
  for (const [id, description] of Object.entries(data.text.descs)) {
    data.text.descs[id] = description.replace(/(\[img[^\]]*\][^\[]*\/)([^/\[]+)(\[\/img\])/g,
      (_, path, sprite, close) => path + (upgradeSprites.get(sprite) ?? sprite) + close);
  }
  for (const deck of Object.values(data.decks)) {
    deck.settings = deck.settings.map(baseId);
    for (const overrides of [deck.weights, deck.costs]) {
      for (const [id, value] of Object.entries(overrides)) {
        const base = baseId(id);
        if (base === id) continue;
        overrides[base] ??= value;
        delete overrides[id];
      }
    }
  }
  const recipeKeys = new Set();
  data.replaceItems = config.ReplaceItem.slice(1).flatMap(([from, to, partner, place, count], i) => {
    const [id] = members(from), [result] = members(to), partners = members(partner);
    if (!id || !result || (partner && !partners.length)) {
      if (from) data.meta.warnings.push(`ReplaceItem строка ${i + 2}: отсутствует участник оригинального рецепта`);
      return [];
    }
    if (id === result) return [];
    const conditionTerm = place || 'Anywhere', conditionNum = Math.max(1, Number(count) || 1);
    const key = JSON.stringify([id, result, partners, conditionTerm, conditionNum]);
    if (recipeKeys.has(key)) return [];
    recipeKeys.add(key);
    return [{
      id: `original_recipe_${i + 2}_${id}`, itemToReplace: id,
      replacementItem: result, conditionItems: partners,
      conditionGroups: partners.length ? [partners] : [], conditionTerm, conditionNum, conditionNums: [],
    }];
  });
  data.replaceOnTrigger = data.replaceOnTrigger.flatMap(rule => {
    const item = data.items[rule.itemToReplace];
    if (!item || removeCharacterAbilities(item)) return [];
    const replacementItems = [...new Set((rule.replacementItems.length ? rule.replacementItems : [rule.replacementItem])
      .flatMap(members))].filter(id => id !== rule.itemToReplace);
    if (!replacementItems.length) return [];
    return [{ ...rule, replacementItem: replacementItems.join(','), replacementItems }];
  });
  const nativeGrants = {};
  const houseIds = [];
  for (const item of Object.values(data.items)) {
    if (item.type === 'House') {
      houseIds.push(item.id);
      continue;
    }
    if (removeCharacterAbilities(item)) {
      item.mechanics = [];
      delete data.text.descs[`${item.key || item.id}_desc`];
      continue;
    }
    for (const mechanic of item.mechanics) {
      mechanic.use_activator_ids = [...new Set(mechanic.use_activator_ids.flatMap(members))];
      if (mechanic.use_target_ids?.length) mechanic.use_target_ids = [...new Set(mechanic.use_target_ids.flatMap(members))];
      for (const field of ['activator_item_id', 'target_item_id', 'new_item_id']) {
        if (aliases.has(mechanic[field])) mechanic[field] = baseId(mechanic[field]);
      }
      for (const id of new Set(mechanic.grant_to.flatMap(members))) {
        (nativeGrants[id] ??= []).push({ houseId: item.id, mechanic });
        const targets = item.nativeGrantTargets ??= [];
        if (!targets.includes(id)) targets.push(id);
      }
    }
    item.mechanics = item.mechanics.filter(mechanic => !mechanic.grant_to.length);
  }
  data.nativeGrants = nativeGrants;
  data.mergeV21 = { baseById: {}, houseIds };
  const characters = new Map();
  for (const item of Object.values(data.items).filter(item => item.type === 'Card')) {
    const name = data.text.names[item.id];
    if (name && (!characters.has(name) || !item.id.startsWith('c_tutor_'))) characters.set(name, item.id);
  }
  const resolve = name => {
    const id = name.match(/\((c_[^)]+)\)/)?.[1] ?? characters.get(name);
    if (data.items[id]?.type !== 'Card') throw new Error(`V23: неизвестный персонаж домика ${name}`);
    return id;
  };
  configureSheetHouses(data, houses, resolve, { playtestOverrides: false, replaceExisting: true });
  formatHouseDescriptions(data, houses, resolve);
  data.assets = { ...data.assets };
  const mini = 'res://roulette_interface/pod-mini characters/';
  for (const [asset, file] of Object.entries(data.assets)) {
    if (asset.startsWith(mini)) data.assets['res://roulette_interface/3d/cards_sprites/card_track/character/' + asset.slice(mini.length)] = file;
  }
  const start = data.packs[data.sprints.main_sprint.packsDeck[0]];
  const pool = [...new Set((start?.fillSources ?? []).flatMap(id => data.decks[id]?.settings ?? []))];
  data.meta.engine = { ...data.meta.engine, randomStartDeck: { pool, size: 12, max: 3, minDistinct: 5, needRecipe: true } };
  // The first two acts are the default playtest. The source sheet supplies the rest of the sprint.
  data.sprints.main_sprint.quota.splice(0, 12, 140, 350, 680, 900, 1300, 1900, 3200, 4800, 6800, 9500, 13000, 18500);
  data.meta.patchLog.push('Оригинальные таблицы конфигурации и переводов. Персонажи только в базовых версиях.');
  return data;
}
