import { createRouletteTable } from './roulette-table.js?v=7782bac22a';
import { v24Income, v24PermanentMoney, houseMechanicAtValue } from './merge-v24-engine.js?v=7782bac22a';
// Интерфейс прототипа: сцена, пульт забега, режиссёрский планшет (ход, лог, инспектор, симуляция, движок).
import { Game, STATE, PHYSICS_DT, KX, KY, QUIRKS_INFO, defaultQuirks, Item, comboPreview, comboFakePreview, previewV26ShotCombo, colorPairs, inheritedMoney, recipeCarryMoney, houseFitTags, houseNeighborTags, houseTransforms, mechLinks, BONUS_CELLS, BONUS_TAGS, bonusText, rankRoundIncome } from './engine.js?v=7782bac22a';
import { playRun, botAct } from './bot.js?v=7782bac22a';
import { availableComboResults, characterTooltipStatus, linkedComboPartners } from './merge-availability.js?v=7782bac22a';
import { PokerGame } from './poker-engine.js?v=7782bac22a';
import { PokerV2Game } from './poker-v2-engine.js?v=7782bac22a';
import { PokerPresentation } from './poker-presentation.js?v=7782bac22a';
import { GptEffects } from './audience-effects.js?v=7782bac22a';
import { MONEY_TIERS } from './audience-money.js?v=7782bac22a';
import { poweredValue } from './poker-data.js?v=7782bac22a';
import { pokerCellIncome, pokerComboHints, pokerForecastKey, previewPokerShot } from './poker-preview.js?v=7782bac22a';
import { pokerLinkSource, pokerVisibleBeams } from './poker-links.js?v=7782bac22a';
import { pokerBonusIcon } from './poker-bonus-icons.js?v=7782bac22a';
import { MergeTutorial, TUTORIAL_SEED } from './merge-tutorial.js?v=7782bac22a';
import { createTutorialSpotlight } from './tutorial-spotlight.js?v=7782bac22a';

const COLOR_CSS = { Red: 'var(--red)', Yellow: 'var(--yellow)', Blue: 'var(--blue)', Green: 'var(--green)', Gray: 'var(--gray)', Dark: 'var(--dark)', Purple: 'var(--purple)', NoColor: 'var(--gray)' };
const COLOR_HEX = { Red: '#ff5a5a', Yellow: '#ffd23f', Blue: '#4f86ff', Green: '#35d07f', Gray: '#8e8a9c', Dark: '#5c566b', Purple: '#a45cff' };
const COLOR_RU = { Red: 'красный', Yellow: 'жёлтый', Blue: 'синий', Green: 'зелёный', Gray: 'бесцветный', Dark: 'тёмный', NoColor: 'бесцветный', Purple: 'фиолетовый' };
const RULES_RU = {
  RussianRoulette: 'Русская рулетка',
  Monochrome: 'Монохром: всё перекрашено в серый/тёмный',
  TechnicalFailure: 'Техсбой: нажатие разворачивает шар',
  TrafficLight: 'Светофор: шар меняет цвет каждый круг',
  Marathon: 'Марафон: один шар и особые персонажи',
  WildWest: 'Дикий Запад: розыск и награда за убийство',
  NewStudio: 'Новая студия',
  // кодовые правила «Мерж v4»
  Spotlight: 'Прожектор: на каждом запуске шара случайный персонаж платит ×3',
  RoyalRumble: 'Королевская битва: где остановился шар — бой с соседом, у кого меньше $, выбывает, победитель забирает его $',
  PlotTwist: 'Сюжетный поворот: каждый круг шар меняет цвет и разворачивается',
  BloodMoon: 'Кровавая луна: каждый круг случайная сторона поля окрашивается в цвет шара',
  Sacrifice: 'Жертвоприношение: на запуске шара случайный неверующий погибает, его $ делят верующие',
  Meteor: 'Метеорит: где остановился шар, клетка и соседи срабатывают дважды',
};
// Названия раундов игры (в таблицах их нет) и описания невидимых правил-артефактов in_a_* — по их механикам
const ROUND_TITLES = {
  round_one_ball_mult_speed: 'Марафон', round_black_white_0: 'Нуар', standart_in_a_add_tag_dead_or_alive_and_money_for_kill_chel_with_dead_or_alive_tag: 'Дикий Запад',
  round_diff_derections_1: 'Техсбой', round_balls_change_color_after_loop_1: 'Светофор', standart_common_round: 'Обычный раунд', standart_common_round_colored: 'Цветные шары',
};
const IN_A_RU = {
  in_a_one_ball_mult_speed: ['Длинная дистанция', 'Один шар за раунд. Дальность шара ×3.'],
  in_a_activate_random_color_per_loop: ['Вспышка', 'Завершение круга → срабатывают все персонажи случайного цвета'],
  in_a_money_for_bandits: ['Премия', 'Остановка шара → +100 очков'],
  in_a_money_for_blue: ['Бонус остановки', 'Остановка шара → +20 очков'],
  in_a_activate_all_top_per_loop: ['Верхний ряд', 'Завершение круга → срабатывают все персонажи верхней стороны'],
  in_a_activate_all_left_per_loop: ['Левый ряд', 'Завершение круга → срабатывают все персонажи левой стороны'],
  in_a_left_green_houses_plus_value_for_start_spin: ['Зелёный квартал', 'Запуск шара → зелёные здания левой стороны +1 к значению'],
  in_a_add_tag_dead_or_alive_and_money_for_kill_chel_with_dead_or_alive_tag: ['Розыск', 'Появление персонажа → тег Criminal трём случайным персонажам на поле'],
  in_a_money_for_kill_chel_up_side: ['Награда сверху', 'Смерть персонажа на верхней стороне → +35 очков'],
  in_a_money_for_kill_chel_right_side: ['Награда справа', 'Смерть персонажа на правой стороне → +35 очков'],
  in_a_money_for_kill_chel_bottom_side: ['Награда снизу', 'Смерть персонажа на нижней стороне → +35 очков'],
  in_a_money_for_kill_chel_left_side: ['Награда слева', 'Смерть персонажа на левой стороне → +35 очков'],
  in_a_activate_angle_chels_for_ball_stop: ['Углы', 'Остановка шара → срабатывают все угловые персонажи'],
  in_a_value_to_angle_chels_for_activate_angle_chel: ['Угловая связка', 'Срабатывание углового персонажа → все угловые +$10 навсегда'],
  in_a_kill_red_chels_for_ball_stop: ['Чистка сверху', 'Остановка шара → убиты до 3 красных персонажей верхней стороны'],
  in_a_kill_blue_chels_for_ball_stop: ['Чистка справа', 'Остановка шара → убиты до 3 синих персонажей правой стороны'],
  in_a_kill_yellow_chels_for_ball_stop: ['Чистка снизу', 'Остановка шара → убиты до 3 жёлтых персонажей нижней стороны'],
  in_a_kill_green_chels_for_ball_stop: ['Чистка слева', 'Остановка шара → убиты до 3 зелёных персонажей левой стороны'],
  in_a_kill_criminal_chels_for_ball_stop: ['Облава сверху', 'Остановка шара → убиты до 3 Criminal верхней стороны'],
  in_a_kill_lawyer_chels_for_ball_stop: ['Облава снизу', 'Остановка шара → убиты до 3 Lawyer нижней стороны'],
  in_a_kill_sport_chels_for_ball_stop: ['Дисквалификация', 'Остановка шара → убиты до 3 Sport левой стороны'],
  in_a_kill_art_chels_for_ball_stop: ['Цензура', 'Остановка шара → убиты до 3 Art правой стороны'],
};
// особый раунд: правила, невидимые правила-артефакты или своя колода персонажей
const isSpecialRound = (g = game) => g.roundRules().length > 0 || g.artefactsDeck2.items.length > 0 || !!g.tempDeckPacks?.items?.length;
const roundTitle = (rs) => (rs ? data.text.names[rs.id] || ROUND_TITLES[rs.id] || (rs.rules.length ? 'Особый раунд' : rs.invisibleArtefacts.length ? 'Раунд с модификатором' : 'Обычный раунд') : 'Обычный раунд');
// Суть правила раунда — только эффект, без названия (описание раунда на экране и в заставке). Марафон и Дикий Запад
// сами по себе ничего не делают: их суть — в невидимом правиле-артефакте раунда.
const RULE_ESSENCE = {
  Monochrome: 'Все персонажи — серые или тёмные', TechnicalFailure: 'Нажатие → Шар разворачивается', TrafficLight: 'Завершение круга → Шар меняет цвет',
  NewStudio: 'Шары получают случайный цвет', Marathon: null, WildWest: null,
  Spotlight: 'Запуск шара → Случайный персонаж платит ×3', RoyalRumble: 'Остановка шара → Бой с соседом: у кого меньше $, выбывает, победитель забирает его $',
  PlotTwist: 'Завершение круга → Шар меняет цвет и разворачивается', BloodMoon: 'Завершение круга → Случайная сторона поля окрашивается в цвет шара',
  Sacrifice: 'Запуск шара → Случайный неверующий погибает, его $ делят верующие', Meteor: 'Остановка шара → Клетка и соседи срабатывают дважды',
};
const capAfterArrow = (t) => t.replace(/→\s*(\S)/g, (m, c) => `→ ${c.toUpperCase()}`);
// Описание текущего раунда — только суть: эффекты правил (RoundRules) и невидимых правил-артефактов, без их названий;
// faces = false — без «Особых персонажей» (на центральном экране: они и так в колоде раунда слева)
function roundInfo(compact = false, faces = true) {
  const g = game;
  const lines = [];
  if (g.roundSettings?.displayRule) {
    lines.push(el('div', { class: 'rule', html: renderDesc({ type: 'Round', mechanics: [] }, g.roundSettings.displayRule) }));
  } else {
    for (const x of g.roundRules()) {
      const t = x in RULE_ESSENCE ? RULE_ESSENCE[x] : RULES_RU[x] || x;
      if (t) lines.push(el('div', { class: 'rule' }, t));
    }
    for (const a of g.artefactsDeck2.items) {
      if (data.text.descs[`${a.id}_desc`]) lines.push(el('div', { class: 'rule', html: renderDesc(a) }));
      else if (IN_A_RU[a.id]) lines.push(el('div', { class: 'rule' }, capAfterArrow(IN_A_RU[a.id][1])));
    }
  }
  // Локации: персонажи особого раунда стоят на поле — показываем по колоде раунда
  const special = !faces ? [] : g.tempDeckPacks?.items?.length ? [...new Set(g.tempDeckPacks.items.map((it) => it.id))]
    : data.locations && g.roundSettings?.tempDeck ? [...new Set(g.deckDef(g.roundSettings.tempDeck)?.settings || [])] : [];
  if (!lines.length && !special.length) return compact ? null : el('div', { class: 'muted' }, 'Без особых правил.');
  return el('div', { class: 'roundinfo' },
    lines,
    special.length ? el('div', { class: 'rule' }, el('b', {}, 'Особые персонажи: '), el('span', { class: 'packfaces' }, special.map((id) => spriteImg(id)))) : null);
}
const STATE_RU = {
  Building: 'Стройка', Running: 'Шар в игре', Rewarding: 'Награда', RewardingArtefacts: 'Награда за раунд', Shopping: 'Зал и магазин',
  Bumper: 'Особый раунд', ProgressBoard: 'Табло раундов', Defeat: 'Конец забега', Victory: 'Спринт пройден', Starting: 'Старт',
};

// ---- настройки зрителя ----
const PREF_KEY = 'pod-proto:v2';
function loadPrefs() { try { return JSON.parse(localStorage.getItem(PREF_KEY)) || {}; } catch { return {}; } }
const prefs = Object.assign({ variant: null, uiScale: 1.15, speed: 1, quirks: defaultQuirks(), quotaMult: 1, tab: 'turn', sim: { runs: 30, seed: 1, picked: null } }, loadPrefs());
prefs.quirks = { ...defaultQuirks(), ...prefs.quirks };
function savePrefs() { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch { /* хранилище недоступно — настройки живут до перезагрузки */ } }

let variantsIndex = null;
const bundles = {};
let data = null;
let game = null;
let pokerPresentation = null;
let mergeEffects = null;
let mergeCopiesPending = 0;
const ui = {
  hand: null, pinned: null, pinnedCell: null, descOpen: false, hover: null, hoverCell: null, hoverEl: null, hoverExtra: null, hoverSig: '', gun: true, bot: false, botCooldown: 0,
  cells: new Map(), deskSig: '', sideSig: '', screenSig: '', lastLogLen: 0, sim: null, simRunning: false,
  logFilter: '', comboFlights: new Set(),
};
const roundBoard = document.getElementById('round-board');

// ---- утилиты ----
const BOOL_ATTRS = new Set(['disabled', 'hidden', 'checked', 'selected', 'open', 'required']);
function el(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === false || v == null) continue;
    if (BOOL_ATTRS.has(k) && !v) continue; // disabled: 0 или '' — не атрибут
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else e.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return e;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (v) => { const r = Math.round(v * 100) / 100; return Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/0$/, ''); };
function countWord(count, one, few, many) {
  const last = count % 10, lastTwo = count % 100;
  return lastTwo >= 11 && lastTwo <= 14 ? many : last === 1 ? one : last >= 2 && last <= 4 ? few : many;
}
const big = (v) => Math.round(v).toLocaleString('ru-RU');
const asset = (res) => (res && data.assets[res]) || null;
function spriteOf(s) {
  if (!s?.sprite) return null;
  const dir = s.type === 'House' ? 'res://roulette_interface/mini houses/' : 'res://roulette_interface/pod-mini characters/';
  return asset(dir + s.sprite);
}
const tagIcon = (tag) => asset(data.tagIcons[tag]?.image);
const tagName = tag => ({
  Rich: 'Богач', Criminal: 'Криминал', Food: 'Еда', Art: 'Искусство', Faith: 'Вера', Lawyer: 'Закон',
  Man: 'Мужчина', Woman: 'Женщина', Sport: 'Спорт', 'Show business': 'Шоу-бизнес', Driver: 'Водитель',
  Military: 'Военный', Music: 'Музыка', Musician: 'Музыка', DeadOrAlive: 'Разыскивается', Farmer: 'Фермер',
  Finance: 'Финансы', Media: 'Медиа', Entertainment: 'Развлечения', Logistics: 'Логистика',
}[tag] || tag);
const TICKET_RES = 'res://roulette_interface/Icons_tags/ui_icon_ticket.svg';
function tk(n) { const src = asset(TICKET_RES); return el('span', { class: 'tk' }, String(n), src ? el('img', { src, alt: 'билетов' }) : ' бил.'); }
const nm = (id) => data.text.names[id] || id;
const deckNames = { title: 'Колода', own: 'Ваша колода', round: 'Колода раунда', in: 'в колоде', from: 'из колоды', empty: 'Колода пуста' };
const hallNames = { title: 'Зал', own: 'Ваш зал', round: 'Зал раунда', in: 'в зале', from: 'из зала', empty: 'Зал пуст' };
const deckLabels = () => data.meta.engine?.v26Rules ? hallNames : deckNames;
const colorOf = (o) => o?.tagColored?.id || null;
const cssColor = (id) => COLOR_CSS[id] || 'var(--gray)';
function level(id) { const n = nm(id); const m = n.match(/\+{1,2}$/); return m ? m[0] : ''; }
// Мерж v20: цвета взятых вариантов прокачки (upgradeOptions[].color) — у «+» по варианту «+», у «++» — [«+», «++»]
let plusColorsData = null, plusColorsMap = null;
function plusColors(it) {
  if (plusColorsData !== data) {
    plusColorsData = data; plusColorsMap = new Map();
    const col = new Map();
    const idsOf = (o) => o.alts || [o.id]; // исполнения варианта (alts) — тот же цвет
    for (const list of Object.values(data.upgradeOptions || {})) for (const o of list) if (o.color) for (const id of idsOf(o)) col.set(id, o.color);
    for (const [from, list] of Object.entries(data.upgradeOptions || {})) for (const o of list) for (const id of idsOf(o)) {
      const c = o.color ? (col.has(from) ? [col.get(from), o.color] : [o.color]) : null;
      if (c && c.length > (plusColorsMap.get(id)?.length || 0)) plusColorsMap.set(id, c);
    }
  }
  const key = it.settings?.key || it.settings?.id;
  // «+» из мержа (без выбора) — механика первого варианта: его цвет (по его вариантам «++»)
  return plusColorsMap.get(key) || (data.upgradeOptions?.[key]?.[0] ? plusColorsMap.get(data.upgradeOptions[key][0].id)?.slice(0, 1) : null) || null;
}
const lvlBadge = (it, lv) => { const pc = plusColors(it); return el('span', { class: `lvl${pc ? ' colored' : ''}` }, pc ? [...lv].map((p, i) => el('span', { style: pc[i] ? `color:${pc[i]}` : '' }, p)) : lv); };
function settingsOf(x) { return x instanceof Item ? x.settings : x; }

function displayedHeatLimit(settings, item) {
  const limit = item?.heatLimit ?? settings.overheat;
  // Внешний эффект может нагреть персонажа без собственных механик.
  return limit > 0 && (settings.mechanics.length > 0 || item?.heat > 0) ? limit : 0;
}

function formatKeys(obj) {
  const s = settingsOf(obj);
  const inst = obj instanceof Item ? obj : null;
  const power = s.pokerPower && s.mechanics.some(m => m.kind === 'AddValue') ? s.pokerPower : 1;
  const scale = value => power === 1 ? value : poweredValue(value, s.usage, power);
  const value = inst && (inst.mainValueEnabled || s.v24House) ? fmt(scale(inst.mainValue)) : null;
  const min = fmt(scale(s.valueMin)), max = fmt(scale(s.valueMax));
  const range = min === max ? min : `${min}–${max}`;
  let tc = 0, ac = 0;
  const mechanics = (s.mechanics || []).map(m => houseMechanicAtValue(m, inst?.mainValue ?? s.valueMin, s.valueMin));
  for (const m of mechanics) { tc += m.target_count || 0; if (m.kind === 'Activate') ac += m.activation_count || 0; }
  const draftValue = s.v27DraftHouse ? mechanics[0]?.value : null;
  const colorId = inst ? colorOf(inst) : null;
  return {
    ComboValue: fmt((inst?.mainValue ?? s.valueMin) / 100).replace('.', ','),
    Value: draftValue != null ? fmt(draftValue) : value ?? range, ValueMin: min, ValueMax: max, ValueRange: range, ValueRange2: range,
    ValueOrRange: value ?? range, ValueOrRange2: value ?? range,
    ValueBonusPercent: inst?.mainValueEnabled ? fmt((scale(inst.mainValue)-1)*100) : `${fmt((scale(s.valueMin)-1)*100)}${s.valueMax!==s.valueMin?`–${fmt((scale(s.valueMax)-1)*100)}`:''}`,
    MoneyValue: fmt(inst ? inst.moneyValue : s.moneyValue), TargetCount: String(tc), ActivationCount: String(ac),
    ActivationTimes: `${ac} ${countWord(ac, 'раз', 'раза', 'раз')}`,
    LoopWord: countWord(draftValue, 'завершение', 'завершения', 'завершений'),
    DistanceWord: countWord(draftValue, 'клетка', 'клетки', 'клеток'),
    TicketWord: countWord(draftValue, 'билет', 'билета', 'билетов'),
    ColorHex: (COLOR_HEX[colorId] || '#c9c3dd').slice(1), ColorName: COLOR_RU[colorId] || '', Id: s.id, Name: nm(s.id),
  };
}
// портрет персонажа в описании домика обводится, если такой персонаж есть на поле (зелёным) или в колоде/руке (голубым)
let spriteFamilies = null, spriteNames = null;
// портрет персонажа в описании (домики, механики): при наведении — плашка с его именем; у домика ещё и обводка, если такой
// персонаж есть на поле (зелёным) или в колоде/руке (голубым)
function descImg(res, src, s) {
  const tags = Object.keys(data.tagIcons).filter(t => data.tagIcons[t].image === res);
  const tag = tags.find(t => data.tagIcons[t].show) ?? tags[0];
  if (tag) {
    const workers = s.directHouse?.actor === '@Worker' && res === data.tagIcons.team?.image;
    const name = workers ? 'Рабочие' : tagName(tag);
    return `<img class="desc-tag" src="${src}" alt="${esc(name)}" title="${esc(name)}">`;
  }
  const img = `<img src="${src}" alt="">`;
  if (!res.includes('pod-mini characters/')) return img;
  if (!spriteFamilies) {
    spriteFamilies = new Map();
    for (const it of Object.values(data.items)) if (it.type === 'Card' && it.sprite) { const k = it.sprite; if (!spriteFamilies.has(k)) spriteFamilies.set(k, new Set()); spriteFamilies.get(k).add(famOf(it.id)); }
  }
  const sprite = res.split('/').pop();
  const fams = spriteFamilies.get(sprite) || new Set();
  if (!spriteNames) {
    spriteNames = new Map();
    for (const [id, it] of Object.entries(data.items)) if (it.type === 'Card' && it.sprite && !it.key && data.text.names[id]) {
      if (!spriteNames.has(it.sprite)) spriteNames.set(it.sprite, new Set());
      spriteNames.get(it.sprite).add(data.text.names[id].replace(/\+{1,2}$/, ''));
    }
  }
  const name = esc([...(spriteNames.get(sprite) || [])].join(' / '));
  let where = null;
  if (game && (s.type === 'House' || data.locations)) {
    const owned = ownedFamilies();
    where = [...fams].some((f) => owned.field.has(f)) ? 'have-field' : [...fams].some((f) => owned.deck.has(f) || owned.hand.has(f)) ? 'have-deck' : [...fams].some(f => owned.combo.has(f)) ? 'have-combo' : null;
  }
  const own = where ? ` own-d ${where}` : '';
  const frame = (s.directHouse || s.v24House) && data.meta.engine?.mergeV23 ? ' house-character-frame' : '';
  const title = name + (where ? ` — ${where === 'have-field' ? 'есть на поле' : where === 'have-combo' ? 'комбо' : `есть ${deckLabels().in}`}` : '');
  return name || own || frame ? `<span class="dn${own}${frame}" data-name="${name}" title="${title}">${img}</span>` : img;
}
function renderDesc(obj, text = null, { previewHouse = false } = {}) {
  if (obj?.houseLocked && !previewHouse) return '';
  const s = settingsOf(obj);
  if (obj instanceof Item && obj.awakened && obj.awakeningAbility && text == null) text = obj.awakeningAbility.text;
  if (data.meta.engine?.mergeV21 && !data.meta.engine?.mergeV23 && s.type === 'Card' && !s.innateAbility && text == null) return '';
  let t = text ?? data.text.descs[`${s.key || s.id}_desc`];
  if (!t) return data.meta.engine?.poker?.version===2 || data.meta.engine?.mergeV21 ? '' : '<span class="faint">Описания нет в item_desc</span>';
  if (obj instanceof Item && obj.houseLevel > 1 && s.directHouse) {
    const v = fmt(obj.mainValue);
    if (s.directHouse.amount) t = t.replace(/\$\s*\d+|\d+\s*\$/, () => '$' + v);
    else if (s.directHouse.action === 'activate') t += ` ×${v}`;
    else t = t.replace(/\+\d+/, '+' + v);
  }
  const keys = formatKeys(obj);
  if (s.pokerPower && !s.pokerV2House && s.mechanics.some(m => m.kind === 'Activate')) {
    if (/×\d+/.test(t)) t = t.replace(/×(\d+)/g, (_, n) => `×${Number(n) * s.pokerPower}`);
    else t += ` (×${s.pokerPower})`;
  }
  t = esc(t).replace(/\{(\w+)\}/g, (m, k) => (k in keys ? keys[k] : m));
  t = t.replace(/\[color=#?([0-9a-fA-F]{3,8})\]/g, '<span style="color:#$1">').replace(/\[\/color\]/g, '</span>')
    .replace(/\[img[^\]]*\](.*?)\[\/img\]/g, (m, p) => { const src = asset(p.trim()); return src ? descImg(p.trim(), src, s) : ''; })
    .replace(/\[br\]/g, '<br>').replace(/\[b\]/g, '<b>').replace(/\[\/b\]/g, '</b>').replace(/\[\/?[a-z]+[^\]]*\]/g, '');
  if (data.meta.engine?.mergeV21) t = t.replace(/(^|<br>)(.*?→)/g, '$1<span class="merge-trigger">$2</span>');
  return s.v24House ? `<span class="v24-house-desc${s.v27DraftHouse ? ' v27-house-desc' : ''}">${t}</span>` : t;
}

// ---- навыки (v4): скрытые механики персонажа с ActivatorTag = Skill… работают, только когда тег навыка есть ----
const isLatent = (m) => /^Skill/.test(m.activator_tag || '');
const skillTags = (s) => unique((s.mechanics || []).filter(isLatent).map((m) => m.activator_tag));
// тег даётся персонажу и его клетке (MechAddTag «дать»); событие шара проверяет клетку, смерть — самого персонажа
const skillActive = (inst, cell, tag) => !!(inst?.tags?.includes(tag) || (cell || inst?.parent)?.tags?.includes(tag));
function activeSkills(inst, cell) {
  if (!inst?.settings) return [];
  return skillTags(inst.settings).filter((t) => skillActive(inst, cell, t));
}
// Мерж v18: бонусная клетка — что делает (в подсказке персонажа из её зоны — только название клетки)
const bonusDef = cell => game.bonusDefinition?.(cell) || BONUS_CELLS[cell.bonus];
function bonusBlock(cell) {
  const b = bonusDef(cell),status=game.bonusStatus?.(cell);
  if(status)return el('div',{class:'poker-goal-tip'},
    el('div',{class:`poker-goal-reward${b.pos?'':' neg'}`},b.reward,' · всё поле'),
    el('div',{class:'poker-goal-rule'},el('b',{},b.pos?'Условие: ':'Как снять: '),b.goal),
    el('div',{class:'muted'},`Зона: ${status.cells.length} ${status.cells.length===3?'клетки':'клеток'}`),
    el('div',{class:`poker-goal-state ${status.active?'active':'inactive'}`},`${status.met||status.blocked?'✓':'○'} ${status.label} · ${status.progress}`));
  return el('div', { class: `hc-bonus${b.pos ? '' : ' neg'}` }, bonusText(cell));
}
function skillBlock(inst, cell) {
  if (data.meta.engine?.mergeV21) return null;
  const tags = activeSkills(inst, cell);
  if (!tags.length) return null;
  return el('div', { class: 'skills' }, tags.map((t) => {
    const rows = inst.settings.mechanics.filter((m) => m.activator_tag === t);
    const ac = rows.reduce((a, m) => a + (m.kind === 'Activate' ? m.activation_count || 0 : 0), 0);
    const keys = { ...formatKeys(inst), ActivationCount: String(ac) };
    let txt = esc(data.text.descs[`skill_${t}_desc`] || '').replace(/\{(\w+)\}/g, (m, k) => (k in keys ? keys[k] : m));
    txt = txt.replace(/\[color=#?([0-9a-fA-F]{3,8})\]/g, '<span style="color:#$1">').replace(/\[\/color\]/g, '</span>')
      .replace(/\[img[^\]]*\](.*?)\[\/img\]/g, (m, p) => { const src = asset(p.trim()); return src ? `<img src="${src}" alt="">` : ''; })
      .replace(/\[br\]/g, '<br>').replace(/\[\/?[a-z]+[^\]]*\]/g, '');
    return el('div', { class: 'skill' }, el('div', { class: 'skill-name' }, `★ Способность «${data.text.names[`skill_${t}`] || t}»`), el('div', { class: 'desc', html: txt }));
  }));
}

// ---- загрузка ----
async function loadBundle(id) {
  if (!bundles[id]) {
    const res = await fetch(`data/${id}.json`, { cache: 'no-cache' }); // перепроверка: после публикации не брать старые данные из кеша
    if (!res.ok) throw new Error(`Не удалось загрузить data/${id}.json (${res.status})`);
    bundles[id] = await res.json();
  }
  return bundles[id];
}

// ---- масштаб интерфейса и таймер забега ----
const UI_SCALES = [0.9, 1, 1.15, 1.3, 1.45, 1.6];
const sessionTimer = el('span', { class: 'session-timer', role: 'timer', 'aria-label': 'Время забега' }, '00:00');
let sessionStartedAt = null;
let tutorial = null;

function updateSessionTimer(now) {
  if (sessionStartedAt === null) return;
  const elapsed = Math.max(0, Math.floor((now - sessionStartedAt) / 1000));
  const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const seconds = String(elapsed % 60).padStart(2, '0');
  const time = `${minutes}:${seconds}`;
  if (sessionTimer.textContent !== time) sessionTimer.textContent = time;
  if (game.state === STATE.Victory || (game.state === STATE.Defeat && !tutorial?.canRetry(game))) sessionStartedAt = null;
}

function applyUiScale() {
  if (!UI_SCALES.includes(prefs.uiScale)) prefs.uiScale = 1.15;
  document.documentElement.style.setProperty('--ui', String(prefs.uiScale));
  const box = document.getElementById('uiscale');
  if (!box) return;
  const i = UI_SCALES.indexOf(prefs.uiScale);
  box.querySelector('span').textContent = `${Math.round(prefs.uiScale * 100)}%`;
  box.querySelector('[data-d="-1"]').disabled = i <= 0;
  box.querySelector('[data-d="1"]').disabled = i >= UI_SCALES.length - 1;
}
function buildUiScale() {
  const step = (d) => {
    const i = UI_SCALES.indexOf(prefs.uiScale);
    prefs.uiScale = UI_SCALES[Math.min(UI_SCALES.length - 1, Math.max(0, i + d))];
    savePrefs();
    applyUiScale();
    ui.deskSig = ''; ui.sideSig = ''; ui.screenSig = ''; ui.hoverSig = '';
  };
  const scale = el('div', { class: 'uiscale', id: 'uiscale', role: 'group', 'aria-label': 'Размер текста и иконок' },
    el('button', { 'data-d': '-1', onclick: () => step(-1), 'aria-label': 'Мельче', title: 'Мельче' }, 'A−'),
    el('span', { title: 'Размер текста и иконок' }),
    el('button', { 'data-d': '1', onclick: () => step(1), 'aria-label': 'Крупнее', title: 'Крупнее' }, 'A+'));
  document.body.append(el('div', { class: 'view-controls' }, scale, sessionTimer));
  applyUiScale();
}
applyUiScale();

async function boot() {
  try {
    const res = await fetch('data/variants.json', { cache: 'no-cache' });
    variantsIndex = await res.json();
    const requested = new URLSearchParams(location.search).get('variant');
    const selected = variantsIndex.variants.find(v => v.id === requested)
      ?? variantsIndex.variants.find(v => v.id === variantsIndex.defaultVariant && !v.archived)
      ?? variantsIndex.variants.filter(v => !v.archived).at(-1)
      ?? variantsIndex.variants[0];
    prefs.variant = selected.id;
    data = await loadBundle(prefs.variant);
    if (data.meta.engine?.audience) {
      const { mountAudience } = await import('./audience-app.js?v=7782bac22a');
      await mountAudience({ data, variantsIndex, prefs, savePrefs });
      return;
    }
  } catch (e) {
    document.getElementById('loading').innerHTML = `<span class="err">${esc(e.message)}</span>`;
    return;
  }
  buildTopbar();
  buildUiScale();
  // подсказка закреплена — правый клик в любом месте страницы открепляет её (без меню браузера); перехват до обработчиков
  // предметов, чтобы тот же клик не закрепил новый предмет
  document.addEventListener('contextmenu', rouletteClick, true);
  document.addEventListener('click', rouletteClick, true);
  document.addEventListener('contextmenu', (e) => { if (ui.pinned) { e.preventDefault(); e.stopPropagation(); pin(null); } }, true);
  newGame(undefined, !!data.meta.engine?.v27RoundScore && new URLSearchParams(location.search).get('round') === '16');
  requestAnimationFrame(frame);
}

// для отладки из консоли: pod.game — текущий забег
window.pod = {
  get game() { return game; }, get data() { return data; },
  // шаг без анимации (вкладка в фоне не получает кадров): секунды игры, бот — если включён
  // играть ботом, пока не выполнится условие (проверка на каждом шаге), например pod.until(() => pod.game.state === 'Shopping')
  until(cond, seconds = 600) { for (let i = 0; i < seconds / PHYSICS_DT && !cond(); i++) { game.step(PHYSICS_DT, 4); if (!cond() && (game.state !== STATE.Running || game.roulette.isRunnersAnyRunning() || game.upgradeChoice || game.v29HouseReward)) botAct(game); } render(); return game.state; },
  run(seconds = 1, bot = false) { for (let i = 0; i < seconds / PHYSICS_DT; i++) { game.step(PHYSICS_DT, 4); if (bot && (game.state !== STATE.Running || game.roulette.isRunnersAnyRunning() || game.upgradeChoice || game.v29HouseReward)) botAct(game); } render(); return game.state; },
};
function newGame(seed, finale = false) {
  const GameClass = data.meta.engine?.poker?.version === 2 ? PokerV2Game : data.meta.engine?.poker ? PokerGame : Game;
  const requestedSeed = new URLSearchParams(location.search).get('seed');
  tutorial = data.meta.engine?.mergeTutorial ? new MergeTutorial() : null;
  const runSeed = tutorial ? TUTORIAL_SEED : seed ?? (data.meta.engine?.poker && requestedSeed ? Number(requestedSeed) : undefined);
  sessionStartedAt = performance.now();
  sessionTimer.textContent = '00:00';
  const run = new GameClass(data.__base || data, { seed: runSeed, quirks: prefs.quirks, quotaMult: tutorial ? 1 : prefs.quotaMult });
  if (finale) run.startRouletteBuild();
  mountGame(run);
}

function mountGame(nextGame) {
  if (roundBoard.open) roundBoard.close();
  document.getElementById('v26-house-choice').close();
  clearV26HousePreview();
  ui.stageCollapsed = null;
  ui.packOpening = null;
  ui.v29HouseArrival = null;
  ui.v25Reveal = null;
  ui.v26HouseFlight?.animation.cancel();
  ui.v26HouseFlight = null;
  ui.v26Settlement = null;
  ui.v26SpinFlight = null;
  ui.v26PaidSpin = null;
  ui.v26QuotaRoll = null;
  ui.v27PayoutView = null;
  ui.v26ShotPreview = null;
  ui.v26ComboRoll = null;
  ui.v26IntroRound = null;
  rouletteTable.reset();
  if (nextGame.rouletteBoss) ui.gun = true;
  dismissTutorialRoundRule();
  ui.v26RoundIntro?.remove();
  ui.v26RoundIntro = null;
  ui.boardTagFocus = null;
  ui.boardTagSignature = '';
  for (const flight of ui.comboFlights) flight.cancel();
  ui.shotMerge?.cancel();
  pokerPresentation?.dispose(); pokerPresentation = null;
  mergeEffects?.dispose(); mergeEffects = null;
  mergeCopiesPending = 0;
  document.body.classList.toggle('poker-mode', !!data.meta.engine?.poker);
  document.body.classList.toggle('poker-v2-mode', data.meta.engine?.poker?.version === 2);
  if (data.meta.engine?.poker && !document.getElementById('pokerStyle')) document.head.append(el('link', { id: 'pokerStyle', rel: 'stylesheet', href: `poker.css${new URL(import.meta.url).search}` }));
  spriteFamilies = null;
  game = nextGame;
  data = nextGame.data;
  if (data.meta.engine?.collection) { game.onUpgrade = unlockUpgrade; game.onChelGained = discoverChel; }
  ui.hand = null; pin(null); clearHover(); ui.deskSig = ''; ui.sideSig = ''; ui.screenSig = '';
  buildLayout();
  if (data.meta.engine?.mergeV21) {
    mergeEffects = new GptEffects({ cell: at => ui.cells.get(at)?.el,
      wallet: () => document.querySelector(game.v24 ? '#v24-score-value' : '.quota'), changed: () => {},
      reduced: reducedMotion, scoreFlights: !!game.v24,
      moneyTiers: MONEY_TIERS.map(t => ({ ...t, size: Math.max(32, t.size), holdMs: Math.max(700, t.holdMs) })) });
    mergeEffects.layer.classList.add('merge-effects');
  }
  if (game.poker) pokerPresentation = new PokerPresentation({ game, cells: ui.cells,
    sprite: key => spriteOf(data.items[key]), hover: () => ui.hoverCell, hand: () => ui.hand, rate: () => prefs.speed });
}

// ---- верхняя полоса ----
function buildTopbar() {
  const seg = document.getElementById('variantSeg');
  // основные варианты — кнопками, старые (archived в config.json) — в выпадающем блоке «Архив»
  const pick = async (v) => {
    prefs.variant = v.id; savePrefs();
    if (v.id === 'audience_v1') { const url = new URL(location.href); url.searchParams.set('variant', v.id); location.href = url.href; return; }
    const url = new URL(location.href);
    url.searchParams.set('variant', v.id);
    history.replaceState(null, '', url);
    data = await loadBundle(v.id);
    buildTopbar();
    newGame();
  };
  const btn = (v) => el('button', { 'aria-pressed': String(v.id === prefs.variant), title: v.patches.map((p) => p.title).join(' + ') || 'Данные таблиц без патчей', onclick: () => pick(v) }, v.title);
  const main = variantsIndex.variants.filter((v) => !v.archived), old = variantsIndex.variants.filter((v) => v.archived);
  const cur = old.find((v) => v.id === prefs.variant);
  const archive = old.length ? el('details', { class: 'archive' },
    el('summary', { 'aria-pressed': String(!!cur), title: 'Старые балансы' }, cur ? `Архив: ${cur.title}` : 'Архив'),
    el('div', { class: 'archive-list' }, old.map(btn))) : null;
  seg.replaceChildren(...main.map(btn), ...(archive ? [archive] : []));
  const sp = document.getElementById('speedSel');
  sp.value = String(prefs.speed);
  sp.onchange = () => { prefs.speed = +sp.value; savePrefs(); };
  const bossStart = document.getElementById('rouletteStart');
  bossStart.hidden = !data.meta.engine?.v27RoundScore;
  bossStart.onclick = () => {
    ui.bot = false;
    document.getElementById('botBtn').setAttribute('aria-pressed', 'false');
    newGame(undefined, true);
  };
  document.getElementById('restartBtn').onclick = () => newGame();
  const colBtn = document.getElementById('collectionBtn');
  colBtn.hidden = !data.meta.engine?.collection;
  colBtn.onclick = () => openCollection();
  colNewBtn();
  if (!data.meta.engine?.collection) closeCollection();
  const bot = document.getElementById('botBtn');
  bot.onclick = () => { ui.bot = !ui.bot; bot.setAttribute('aria-pressed', String(ui.bot)); };
  document.getElementById('toolsBtn').onclick = () => toggleDrawer();
  if (ui.keysBound) return; // buildTopbar вызывается при каждой смене варианта — клавиши вешаются один раз
  ui.keysBound = true;
  document.getElementById('v26-choice-collapse').onclick = () => setV26HouseChoiceCollapsed(true);
  document.getElementById('v26-choice-expand').onclick = () => setV26HouseChoiceCollapsed(false);
  document.getElementById('v26-house-choice').oncancel = event => {
    event.preventDefault();
    setV26HouseChoiceCollapsed(true);
  };
  window.addEventListener('keydown', (e) => {
    if (!document.getElementById('collection').hidden) {
      if (e.code === 'Escape') closeCollection();
      return;
    }
    if (roundBoard.open || e.target.closest?.('input, select, textarea, #v26-house-choice, #v26-house-choice-pill, .whole-shop-pack, .v29-draft, .v29-draft-skip, .v29-reward-slot')) return;
    if (e.code === 'Space' && !e.target.closest?.('.round-name, .hc-collection-link, .tutorial-target, .tutorial-skip, .tutorial-ack, .tutorial-load, .v26-round-income')) { e.preventDefault(); mainAction(); }
    const k = /^Digit([1-9])$/.exec(e.code)?.[1];
    if (k && game?.cityChoice?.options[k - 1]) { game.chooseCity(game.cityChoice.options[k - 1]); ui.stageSig = ''; ui.sideSig = ''; return; }
    if (k && game?.upgradeChoice?.options[k - 1]) { if (ui.pinnedLinkCoord != null) pin(null); game.chooseUpgrade(game.upgradeChoice.options[k - 1].id); ui.screenSig = ''; ui.deskSig = ''; }
    if (e.code === 'Escape') { if (ui.drawer) toggleDrawer(false); ui.hand = null; pin(null); ui.deskSig = ''; ui.rightSig = ''; }
    if (e.code === 'KeyD') { ui.descOpen = !ui.descOpen; ui.hoverSig = ''; }
    if (e.code === 'Backquote') toggleDrawer();
  });
}
// инструменты (инспектор, лог, симуляция, движок) — в выдвижной панели справа, чтобы не мешать игре
function toggleDrawer(open = !ui.drawer) {
  ui.drawer = open;
  if (open && (!prefs.tab || prefs.tab === 'turn')) prefs.tab = 'inspect';
  document.getElementById('drawer')?.classList.toggle('open', open);
  document.getElementById('toolsBtn')?.setAttribute('aria-pressed', String(open));
  ui.deskSig = '';
  if (open) renderTabs();
}

// ---- коллекция (правило collection, Мерж v7) ----
// Все персонажи и их ярусы видны сразу. Встречи и полученные прокачки отмечаются отдельно по варианту.
const colKey = () => `pod.collection.${data.meta.variant}`;
let colCache = { key: null, set: new Set() };
function colSet() {
  if (colCache.key !== colKey()) {
    let ids = [];
    try { ids = JSON.parse(localStorage.getItem(colKey())) || []; } catch { /* хранилище недоступно — коллекция живёт до перезагрузки */ }
    colCache = { key: colKey(), set: new Set(ids) };
  }
  return colCache.set;
}
function colSave() { try { localStorage.setItem(colKey(), JSON.stringify([...colSet()])); } catch { /* см. colSet */ } }
// «!» на новом в коллекции: id встреченных персонажей (первый ярус) и открытых ярусов, на которые игрок ещё не навёл
let colNewCache = { key: null, set: new Set() };
function colNew() {
  const key = `${colKey()}.new`;
  if (colNewCache.key !== key) {
    let ids = [];
    try { ids = JSON.parse(localStorage.getItem(key)) || []; } catch { /* см. colSet */ }
    colNewCache = { key, set: new Set(ids) };
  }
  return colNewCache.set;
}
function colNewSave() { try { localStorage.setItem(colNewCache.key, JSON.stringify([...colNew()])); } catch { /* см. colSet */ } colNewBtn(); }
function colMarkNew(id) { colNew().add(id); colNewSave(); }
const colIsNew = (f) => colNew().has(f.id) || f.tiers.some((t) => colNew().has(t));
function colNewBtn() { document.getElementById('collectionBtn')?.classList.toggle('has-new', !!data.meta.engine?.collection && colNew().size > 0); }
const upNext = (id) => data.replaceOnTrigger.find((x) => x.itemToReplace === id && x.onBallStop)?.replacementItem || null;
function colRootOf(id) {
  let cur = id;
  for (let i = 0; i < 10; i++) { const r = data.replaceOnTrigger.find((x) => x.onBallStop && x.replacementItem === cur); if (!r) break; cur = r.itemToReplace; }
  return cur;
}
// Персонаж считается встреченным, если побывал в зале игрока или вышел на трек.
function colScan() {
  if (!data.meta.engine?.collection || !game) return;
  const onField = [...game.roulette.cells.values()].filter((c) => c.onRoad && c.mainItem?.type === 'Card').map((c) => c.mainItem);
  const key = `${game.deckPacks.items.map((i) => i.uid).join()}|${onField.map((i) => i.uid).join()}`;
  if (ui.colScanKey === key) return;
  ui.colScanKey = key;
  const set = colSet();
  let added = false;
  for (const it of [...game.deckPacks.items, ...onField]) {
    const root = colRootOf(it.id);
    if (!set.has(root)) { set.add(root); colNew().add(root); added = true; }
  }
  if (added) { colSave(); colNewSave(); if (!document.getElementById('collection').hidden) renderCollection(); }
}
const colSeen = (f, set) => set.has(f.id) || f.tiers.some((t) => set.has(t));
function colFamilies() {
  const roots = new Set(Object.values(data.items).filter(s => s.type === 'Card').map(s => colRootOf(s.id)));
  return [...roots].map(id => {
    const next = upNext(id);
    return { id, tiers: next ? [next, upNext(next)].filter(Boolean) : [] };
  });
}
const COL_GROUPS = [['Base', 'Стартовые'], ['Common', 'Обычные'], ['Uncommon', 'Необычные'], ['Rare', 'Редкие'], ['Legend', 'Легенды'], ['Uniq', 'Особые раунды']];
function colGroup(s) {
  const special = new Set(Object.values(data.rounds).flatMap((r) => data.decks[r.tempDeck]?.settings || []));
  if (s.rarity === 'Uniq' || special.has(s.id)) return 'Uniq'; if ((s.moneyValue ?? 0) >= 150) return 'Legend'; return ['Common', 'Uncommon', 'Rare'].includes(s.rarity) ? s.rarity : 'Base'; }
function unlockUpgrade(id) {
  const set = colSet();
  if (set.has(id)) return;
  set.add(id);
  colSave();
  colMarkNew(id);
  if (!document.getElementById('collection').hidden) renderCollection();
}
// Персонаж открывается в коллекции при получении из пака или сборке комбинации.
function discoverChel(id) {
  const set = colSet();
  const root = colRootOf(id);
  if (set.has(root) || !colFamilies().some((f) => f.id === root)) return;
  set.add(root);
  colSave();
  colMarkNew(root);
  if (!document.getElementById('collection').hidden) renderCollection();
}
function openCollection(id = null, shortcutPoint = null) {
  if (!data.meta.engine?.collection) return;
  const m = document.getElementById('collection');
  ui.colTarget = id ? colRootOf(id) : null;
  ui.colShortcutPoint = shortcutPoint;
  clearHover();
  renderCollection();
  m.hidden = false;
  const target = m.querySelector('.col-target');
  if (target) {
    target.scrollIntoView({ block: 'center', inline: 'nearest' });
    target.focus({ preventScroll: true });
  } else m.querySelector('.col-close')?.focus();
}
function closeCollection() {
  const m = document.getElementById('collection');
  if (!m) return;
  m.hidden = true;
  ui.colResetArmed = false;
  ui.colTarget = null;
  ui.colShortcutPoint = null;
  colTip(null);
}
let colTipDismiss = 0;
function colTip(card, fam) {
  clearTimeout(colTipDismiss);
  document.querySelector('.col-tip')?.remove();
  ui.colTipCard = card;
  if (!card) return;
  const base = data.items[fam.id];
  const full = !!data.meta.engine?.v26Rules;
  const desc = full ? '' : renderDesc(base);
  const tip = el('div', {
    class: `col-tip${full ? ' col-tip-full' : ''}`, role: 'tooltip',
    onmouseenter: full ? () => clearTimeout(colTipDismiss) : null,
    onmouseleave: full ? (e) => { if (!card.contains(e.relatedTarget)) colTip(null); } : null,
  },
    full ? hoverCardContent(base, null, { collection: true }) :
      el('div', {}, el('div', { class: 't' }, `${nm(fam.id)} · $${fmt(base.moneyValue)}`),
        desc ? el('div', { class: 'desc', html: desc }) : null),
    fam.tiers.map((tid, k) => el('div', {}, el('div', { class: 't' }, nm(tid)), colTierDesc(fam, k))));
  document.body.append(tip);
  const r = card.getBoundingClientRect(), w = tip.offsetWidth;
  const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  const below = window.innerHeight - r.bottom - 14;
  const above = r.top - 14;
  const fitsAbove = full ? tip.offsetHeight > below && above > below : r.bottom + 6 + tip.offsetHeight > window.innerHeight;
  if (full) tip.style.maxHeight = `${Math.max(0, fitsAbove ? above : below)}px`;
  const top = fitsAbove ? Math.max(8, r.top - tip.offsetHeight - 6) : r.bottom + 6;
  tip.style.left = `${left}px`; tip.style.top = `${top}px`;
}
// описание яруса в коллекции; с выбором прокачки (Мерж v11) — три варианта: у «+» — механики, у «++» — способы роста
function colTierDesc(fam, k) {
  const tid = fam.tiers[k];
  const opts = data.meta.engine?.upgradeChoice ? data.upgradeOptions?.[k === 0 ? fam.id : fam.tiers[0]] : null;
  if (!opts?.length) return el('div', { class: 'desc', html: renderDesc(data.items[tid]) });
  return el('div', { class: 'col-opts' }, k === 1 ? el('div', { class: 'lock' }, 'Механика выбранного «+» ×2 и рост на выбор:') : el('div', { class: 'lock' }, 'При прокачке — выбор из трёх:'),
    opts.map((o) => el('div', { class: 'col-opt' }, el('b', {}, o.label), el('div', { class: 'desc', html: k === 1 ? renderDesc(data.items[o.id], growText(o.id)) : renderDesc(data.items[o.id]) }))));
}
function renderCollection() {
  colTip(null);
  const m = document.getElementById('collection');
  const scrollTop = m.querySelector('.col-panel')?.scrollTop ?? 0;
  const set = colSet();
  const fams = colFamilies();
  const total = fams.reduce((a, f) => a + f.tiers.length, 0);
  const opened = fams.reduce((a, f) => a + f.tiers.filter((t) => set.has(t)).length, 0);
  const seen = fams.filter((f) => colSeen(f, set)).length;
  const groups = COL_GROUPS.map(([g, title]) => [title, fams.filter((f) => colGroup(data.items[f.id]) === g).sort((a, b) => nm(a.id).localeCompare(nm(b.id)))]).filter(([, l]) => l.length);
  const panel = el('div', { class: 'col-panel' },
    el('div', { class: 'col-head' },
      el('h2', { id: 'collectionTitle' }, 'Коллекция'),
      el('span', { class: 'muted grow' }, `встречено ${seen} из ${fams.length}${total ? ` · получено прокачек ${opened} из ${total}` : ''} · наведите на персонажа`),
      // подтверждение — второй кнопкой: в песочнице claude.ai confirm() заблокирован и сразу возвращает false
      ui.colResetArmed
        ? [el('button', { class: 'btn small danger', onclick: () => { ui.colResetArmed = false; set.clear(); colSave(); colNew().clear(); colNewSave(); ui.colScanKey = ''; colScan(); renderCollection(); } }, 'Да, сбросить всё'),
          el('button', { class: 'btn small', onclick: () => { ui.colResetArmed = false; renderCollection(); } }, 'Отмена')]
        : el('button', { class: 'btn small', title: 'Сбросить отметки о встречах и прокачках этого варианта', onclick: () => { ui.colResetArmed = true; renderCollection(); } }, 'Сбросить'),
      el('button', { class: 'btn small col-close', onclick: closeCollection, 'aria-label': 'Закрыть коллекцию' }, 'Закрыть')),
    groups.map(([title, list]) => el('section', { class: 'col-section' }, el('h3', {}, `${title} · ${list.length}`),
      el('div', { class: 'col-grid' }, list.map((f) => {
        const target = f.id === ui.colTarget;
        const src = spriteOf(data.items[f.id]);
        const tipOn = (e) => {
          // При открытии окна браузер может навести курсор на карточку, оказавшуюся под мышью.
          const point = ui.colShortcutPoint;
          if (!target && e.type === 'mouseenter' && point && e.clientX === point.x && e.clientY === point.y) return;
          colTip(card, f);
          if (colIsNew(f)) { colNew().delete(f.id); f.tiers.forEach((t) => colNew().delete(t)); colNewSave(); card.querySelector('.col-new')?.remove(); }
        };
        const tipOff = (e) => {
          if (ui.colTipCard !== card) return;
          if (data.meta.engine?.v26Rules && e.type === 'mouseleave') {
            clearTimeout(colTipDismiss);
            colTipDismiss = setTimeout(() => colTip(null), 150);
          } else colTip(null);
        };
        const label = [f.id, ...f.tiers].map(nm).join(', ');
        const card = el('button', { class: `col-chel${target ? ' col-target' : ''}`, 'data-col-id': f.id, 'aria-label': label,
          onmouseenter: tipOn, onfocus: tipOn, onmouseleave: tipOff, onblur: tipOff },
        src ? el('img', { src, alt: '' }) : el('span', { class: 'mini' }, nm(f.id).slice(0, 3)),
        colIsNew(f) ? el('span', { class: 'col-new', title: 'Новое' }, '!') : null,
        el('span', { class: 'nm' }, nm(f.id)),
        f.tiers.length ? el('span', { class: 'col-pips' }, f.tiers.map((_, k) => el('span', {}, '+'.repeat(k + 1)))) : null);
        return card;
      })))));
  m.replaceChildren(panel);
  panel.scrollTop = scrollTop;
  m.onclick = (e) => { if (e.target === m) closeCollection(); };
}
// ---- раскладка ----
const houseCovered = house => !!house && (house.houseLocked || (ui.v25Reveal?.house === house && ui.v25Reveal.covered));

function buildLayout() {
  const layout = document.getElementById('layout');
  const side = el('aside', { class: 'side', id: 'side' });
  if (game.v26) side.append(
    el('div', { class: `panel v24-combo v26-combo${data.meta.engine?.compoundCombo ? ' v28-combo' : ''}` },
      el('span', { class: 'label' }, 'Комбо'),
      el('div', { class: 'v26-combo-track' },
        el('span', { class: 'v26-combo-prefix', 'aria-hidden': 'true' }),
        el('strong', { id: 'v24-combo-value', class: 'mono', 'aria-label': 'Множитель дохода' }, '×1'))),
    el('div', { id: 'v26-side-content' }));
  if (usesV26Visuals()) {
    side.append(el('div', { class: 'panel board-tag-summary', id: 'board-tag-summary', 'aria-label': 'Теги персонажей на поле' }));
  }
  const board = el('div', { class: 'board', id: 'board' });
  const r = game.roulette;
  ui.cells.clear();
  for (const cell of r.cells.values()) {
    const covered = houseCovered(cell.mainItem);
    const b = el('button', {
      class: `cell ${cell.onRoad ? 'road' : 'slot'}${covered ? ' v25-locked' : ''}`, style: `grid-column:${KX(cell.coord)};grid-row:${KY(cell.coord)}`, inert: covered,
      onclick: (e) => onCellClick(cell, e), oncontextmenu: (e) => { e.preventDefault(); pin(cell.mainItem, cell); },
      ...hov(null, cell),
      'aria-label': cell.onRoad ? 'Клетка трека' : 'Слот здания',
    }, el('div', { class: 'tile' }));
    ui.cells.set(cell.coord, { el: b, tile: b.firstChild, sig: '' });
    board.append(b);
  }
  const screen = el('div', { class: 'screen', id: 'screen' });
  board.append(screen);
  const ball = el('div', { class: 'ball', id: 'ball', hidden: true });
  // Мерж v17: призрак шара — клетка, где встанет следующий шар (до крутки)
  const ghost = el('div', { class: 'ball-ghost', id: 'ballGhost', hidden: true, title: 'Здесь встанет шар, если не нажимать и механики не изменят ход' });
  // ЛКМ сквозь шар сохраняет обычный выстрел по клетке под ним.
  for (const overlay of [ball, ghost]) overlay.addEventListener('click', e => {
    if (!overlay.classList.contains('rr-mark')) return;
    const target = document.elementsFromPoint(e.clientX, e.clientY).find(node => node.classList.contains('cell'));
    target?.click();
  });
  const floaters = el('div', { class: 'floaters', id: 'floaters' });
  ui.beamSig = '';
  const beams = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  beams.setAttribute('class', 'beams'); beams.id = 'beams';
  // магазин, награда, табло раундов, итог забега — большим окном поверх поля (на поле в это время ничего не делают)
  const stage = el('div', { class: 'stage-ov', id: 'stage', hidden: true });
  const scene = el('section', { class: 'scene' }, el('div', { class: 'board-wrap' }, board, beams, ghost, ball, floaters, stage));
  const right = el('aside', { class: `right${game.v26 ? ' v26-right' : ''}`, id: 'right' }, game.v26 ? [
    el('div', { class: 'panel v26-wallet', id: 'v26-quota-panel', hidden: tutorial?.quotaVisible(game) === false },
      game.v29 ? el('span', { class: 'label', id: 'v29-quota-label' }) : null,
      el('strong', { class: 'bignum v26-quota-value', id: 'v24-score-value', 'aria-label': 'Остаток до квоты' }, '$0'),
      game.roundScore != null ? el('div', { class: 'v27-round-score', title: 'В конце раунда счёт умножается и идёт в квоту.' },
        el('span', { class: 'label' }, 'Счёт'),
        el('strong', { id: 'v27-round-score-value', class: 'bignum', 'aria-label': 'Счёт раунда' }, '$0')) : null),
    el('div', { class: 'v26-right-content', id: 'v26-right-content' }),
  ] : null);
  layout.replaceChildren(side, scene, right, ...(game.v26 && !game.v29 ? [
    el('section', {
      id: 'v26-experience-transfer', class: `v26-experience-transfer${game.roundScore != null ? ' v27-round-payout' : ''}`,
      'aria-label': game.roundScore != null ? 'Расчёт раунда' : null, hidden: true,
    }),
  ] : []));
  ui.rightSig = ''; ui.stageSig = '';
  let drawer = document.getElementById('drawer');
  if (!drawer) {
    drawer = el('aside', { class: 'drawer', id: 'drawer', 'aria-label': 'Инструменты' },
      el('div', { class: 'drawer-head' }, el('h2', {}, 'Инструменты'), el('button', { class: 'hc-close', 'aria-label': 'Закрыть', onclick: () => toggleDrawer(false) }, '×')),
      el('div', { class: 'tabs', role: 'tablist', id: 'tabs' }),
      el('div', { class: 'tabbody', id: 'tabbody' }));
    document.body.append(drawer);
  }
  drawer.classList.toggle('open', !!ui.drawer);
  renderTabs();
}

function renderTabs() {
  const tabs = [['inspect', 'Инспектор'], ['log', 'Лог'], ['sim', 'Симуляция'], ['engine', 'Движок и данные'], ...(isMerge() ? [['combo', 'Граф комбо']] : [])];
  // граф комбо — большой: панель на весь экран
  document.getElementById('drawer')?.classList.toggle('wide', prefs.tab === 'combo' && isMerge());
  document.getElementById('tabs').replaceChildren(...tabs.map(([id, title]) => el('button', {
    role: 'tab', 'aria-selected': String(prefs.tab === id), onclick: () => { prefs.tab = id; savePrefs(); ui.deskSig = ''; renderTabs(); },
  }, title)));
}

// ---- действия ----
// extra — данные подсказки (цена, число в колоде), запоминаются вместе с закреплённым предметом
// at — элемент, на котором закрепили (от него линии механик у предмета не на поле); linkCoord — клетка, от которой линии
// (вариант прокачки — от прокачиваемого персонажа)
function pin(item, cell = null, extra = null, at = null, linkCoord = null) { ui.pinned = item || null; ui.pinnedCell = item ? cell : null; ui.pinnedExtra = item ? extra : null; ui.pinnedEl = item ? at : null; ui.pinnedLinkCoord = item ? linkCoord : null; ui.deskSig = ''; ui.hoverSig = ''; }

function onCellClick(cell, e) {
  if (ui.packOpening || ui.v25Reveal || v26SpinPending() || v26IntroPending() || ui.shotMerge) return;
  if (e.shiftKey || e.altKey) { pin(cell.mainItem, cell); return; }
  const g = game;
  if (rouletteTable.blocked || rouletteAiming()) return;
  const guided = tutorial?.openingStep(g);
  if (tutorial?.fieldNote(g)) return;
  if (guided && cell.onRoad && guided.coord !== cell.coord) return;
  if (g.v29HouseReward) {
    if (visibleV29HouseReward() && g.placeV29House(cell)) {
      pin(null);
      clearHover();
    }
    return;
  }
  if (cell.mainItem?.settings.v25House) { pin(cell.mainItem, cell); return; }
  if (g.state === STATE.Building && ui.hand && !cell.onRoad) {
    g.placeHouse(ui.hand, cell);
    if (!g.handDeck.items.includes(ui.hand)) ui.hand = null;
    ui.deskSig = '';
    return;
  }
  if (g.poker && g.state === STATE.Building && ui.gun && !ui.hand && !cell.mainItem && g.canShootCell(cell)) { g.shootField(cell); return; }
  if (g.state === STATE.Building && ui.gun && cell.mainItem) {
    if (g.poker) { if (g.shootField(cell)) ui.screenSig = ''; return; }
    const absorb = g.v24 && g.canAbsorbNextItem(cell);
    let from = absorb ? null : shotOrigin();
    const incoming = g.nextItem?.settings;
    const staged = incoming && !absorb && usesV26Visuals() && !reducedMotion();
    const previousFx = staged ? new Set(g.roulette.fxQueue) : null;
    if (g.shootField(cell)) {
      if (g.rouletteBoss) {
        const muzzle = rouletteTable.blast('left', ui.cells.get(cell.coord).el);
        if (!absorb && muzzle) from = muzzle;
      }
      ui.deskSig = '';
      if (!absorb && !(staged && animateShotMerge(from, cell, incoming, previousFx))) shotFly(from, cell);
    }
    return;
  }
  pin(cell.mainItem, cell);
}

const shotOrigin = () => document.querySelector('.qb.first img, #screen .queue .q.first img')?.getBoundingClientRect();
const usesV26Visuals = () => game.v29 || data.meta.engine?.v26Rules || data.meta.engine?.compoundCombo;

// выстрел: портрет первого из очереди на центральном экране улетает в клетку выстрела; пока летит, новый персонаж в
// клетке скрыт, по прилёту — вспышка попадания
function shotFly(from, cell, src = spriteOf(cell.mainItem?.settings), onLand) {
  const d = ui.cells.get(cell.coord);
  const land = () => {
    flashCell(cell.coord, 'hit');
    onLand?.();
    d?.afterLand?.();
    if (d) d.afterLand = null;
  };
  if (!from?.width || !d || !src || reducedMotion()) { land(); return; }
  const to = d.el.getBoundingClientRect();
  const img = el('img', { class: 'shot-fly', src, alt: '' });
  Object.assign(img.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
  document.body.append(img);
  d.el.classList.add('incoming');
  const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const k = (to.width * 0.8) / from.width, dist = Math.hypot(dx, dy);
  const a = img.animate([
    { transform: 'translate(0, 0) scale(1)' },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - Math.min(80, dist * 0.18)}px) scale(${(1 + k) / 2 * 1.1})`, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(${k})` },
  ], { duration: Math.min(520, 240 + dist * 0.6), easing: 'cubic-bezier(.35, 0, .4, 1)' });
  const clearFlight = () => { img.remove(); d.el.classList.remove('incoming'); };
  a.onfinish = () => { clearFlight(); land(); };
  a.oncancel = clearFlight;
  return a;
}

function animateShotMerge(from, cell, incoming, previousFx) {
  const queue = game.roulette.fxQueue;
  const events = queue.filter(e => !previousFx.has(e));
  const swaps = events.filter(e => e.t === 'swap' && e.partner && ui.cells.has(e.coord) && ui.cells.has(e.partner.coord));
  const source = spriteOf(incoming);
  if (!swaps.length || !source || !mergeEffects) return false;

  const fx = mergeEffects;
  const portraits = new Map();
  const combos = events.filter(e => e.t === 'v24Combo' && e.recipe && swaps.some(s => s.coord === e.coord));
  const handled = new Set([...swaps, ...combos]);
  for (let i = queue.length - 1; i >= 0; i--) if (handled.has(queue[i])) queue.splice(i, 1);
  const stage = (coord, id) => {
    if (portraits.has(coord)) return portraits.get(coord).img;
    const node = ui.cells.get(coord).el;
    const img = el('img', { class: 'v26-merge-portrait', src: spriteOf(data.items[id]), alt: '', 'aria-hidden': 'true' });
    portraits.set(coord, { node, img });
    node.classList.add('v26-merge-staged');
    node.append(img);
    return img;
  };

  const shot = stage(cell.coord, incoming.id);
  for (const swap of swaps) {
    stage(swap.coord, swap.fromId);
    stage(swap.partner.coord, swap.partner.id);
  }
  let flight;
  const sequence = { combos, cancel() {
    flight?.cancel();
    for (const { node, img } of portraits.values()) {
      node.classList.remove('v26-merge-staged');
      img.remove();
    }
    if (ui.shotMerge === sequence) ui.shotMerge = null;
  } };
  ui.shotMerge = sequence;
  pin(null);
  clearHover();
  flight = shotFly(from, cell, source, async () => {
    flight = null;
    try {
      await fx.animate(shot, [{ opacity: 1 }, { opacity: 1 }], 135, 'linear');
      for (const swap of swaps) {
        if (fx.disposed) return;
        const actor = portraits.get(swap.partner.coord);
        const target = portraits.get(swap.coord);
        const [ax, ay] = cellCenter(swap.partner.coord), [tx, ty] = cellCenter(swap.coord);
        const dx = tx - ax, dy = ty - ay;
        await Promise.all([
          fx.animate(actor.img, [
            { transform: 'translate(0,0)' },
            { transform: `translate(${-dx * .07}px,${-dy * .07}px)`, offset: .2 },
            { transform: `translate(${dx * .48}px,${dy * .48}px) scale(1.09)`, offset: .58 },
            { transform: 'translate(0,0)' },
          ], 305, 'linear'),
          fx.animate(target.img, [
            { transform: 'translate(0,0)' },
            { transform: 'translate(0,0)', offset: .58 },
            { transform: `translate(${dx * .19}px,${dy * .19}px) scale(.93)`, offset: .75 },
            { transform: 'translate(0,0) scale(.7)', filter: 'brightness(3)' },
          ], 305, 'linear'),
        ]);
        if (fx.disposed) return;
        target.img.src = spriteOf(data.items[swap.toId]);
        flashCell(swap.coord, 'combo-hit');
        sparks(swap.coord);
        const index = combos.findIndex(e => e.coord === swap.coord);
        if (index >= 0) flyV24Combo(combos.splice(index, 1)[0]);
        await fx.animate(target.img, [
          { transform: 'scale(.72)', filter: 'brightness(2)' },
          { transform: 'scale(1.16)', offset: .4 },
          { transform: 'scale(1)' },
        ], 170);
      }
    } finally { sequence.cancel(); }
  });
  return true;
}

function flyAbsorption(effect) {
  const { coord, sourceId, targetUid, amount } = effect;
  const slot = ui.cells.get(coord);
  const hasTarget = () => slot?.el.isConnected && game.roulette.cells.get(coord)?.mainItem?.uid === targetUid;
  if (!hasTarget()) return;
  const land = () => {
    if (!hasTarget()) return;
    flashCell(coord, 'absorb-hit');
    floatAt(coord, `${amount < 0 ? '−' : '+'}$${fmt(Math.abs(amount))}`, 'absorb-gain');
  };
  const from = shotOrigin(), src = spriteOf(data.items[sourceId]);
  if (!src || !from?.width || !from.height || reducedMotion()) { land(); return; }
  const to = slot.el.getBoundingClientRect();
  if (!to.width || !to.height) { land(); return; }
  const img = el('img', { class: 'absorb-fly', src, alt: '' });
  slot.el.append(img);
  (slot.absorbing ??= new Set()).add(effect);
  const anchor = img.getBoundingClientRect();
  const dx = from.left + from.width / 2 - (anchor.left + anchor.width / 2);
  const dy = from.top + from.height / 2 - (anchor.top + anchor.height / 2);
  const dist = Math.hypot(dx, dy);
  const scale = Math.min(from.width / anchor.width, from.height / anchor.height);
  const travel = Math.min(500, 270 + dist * 0.48);
  const anim = img.animate([
    { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: 1, easing: 'ease-out' },
    { transform: 'translate(0, 0) scale(1)', opacity: 1, offset: travel / (travel + 160), easing: 'ease-in' },
    { transform: 'translate(0, 0) scale(.06)', opacity: 0 },
  ], { duration: travel + 160, fill: 'both' });
  anim.onfinish = () => { img.remove(); slot.absorbing.delete(effect); land(); };
  anim.oncancel = () => { img.remove(); slot.absorbing.delete(effect); };
}

function mainAction() {
  if (ui.packOpening || game.v29HouseReward) return;
  if (ui.v25Reveal || v26SpinPending() || v26IntroPending() || v26Settling() || ui.shotMerge || mergeCopiesPending || game.roulette.fxQueue.some(e => e.t === 'mergeStopCopy')) return;
  const g = game;
  if (tutorial?.openingStep(g)?.coord != null || tutorial?.fieldNote(g) || tutorial?.guidedPack(g) || tutorial?.deletionLesson(g)) return;
  if (g.poker?.phase === 'placement' && g.state === STATE.Building) { g.placeSpectators(); ui.screenSig = ''; return; }
  if (g.poker && g.state === STATE.Building && g.canPlay()) { ui.hand = null; g.stateBuildingToRunning(); ui.screenSig = ''; return; }
  if (rouletteTable.blocked) return;
  if (g.upgradeChoice) return; // сначала выбор варианта прокачки
  if (g.awaitingQuotaClick) { g.continueAfterQuota(); return; }
  switch (g.state) {
    case STATE.Building: g.stateBuildingToRunning(); break;
    case STATE.Running: g.press(); break;
    case STATE.Bumper: g.bumperContinue(); break;
    case STATE.ProgressBoard: g.progressBoardContinue(); break;
    case STATE.Shopping: g.shopExit(); break;
    case STATE.Defeat:
      if (!tutorial?.canRetry(g)) newGame();
      break;
    case STATE.Victory: tutorial ? startStandardRun() : newGame(); break;
    default: break;
  }
  ui.deskSig = '';
}

// ---- кадр ----
let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  if (rouletteTable.blocked || roundBoard.open || ui.packOpening || mergeCopiesPending || ui.shotMerge || v26SpinPending() || ui.v26RoundIntro) acc = 0;
  let n = 0;
  while (acc >= PHYSICS_DT && n < 10) {
    if (game.poker) game.pokerRate = prefs.speed;
    game.step(PHYSICS_DT, prefs.speed);
    if (v26SpinPending() || v26IntroPending() || v26Settling() || game.roulette.fxQueue.some(e => e.t === 'mergeStopCopy')) { acc = 0; break; }
    tutorial?.observe(game);
    if (!rouletteTable.blocked && ui.bot && !tutorial?.openingStep(game) && !tutorial?.fieldNote(game) && !tutorial?.guidedPack(game) && !tutorial?.deletionLesson(game)
      && !ui.v25Reveal && (!game.v29HouseReward || visibleV29HouseReward())) {
      ui.botCooldown -= PHYSICS_DT;
      const running = game.state === STATE.Running;
      if (running && !game.upgradeChoice && !game.v29HouseReward ? game.roulette.isRunnersAnyRunning() : ui.botCooldown <= 0) {
        botAct(game);
        if (!running) ui.botCooldown = 0.35;
      }
    }
    acc -= PHYSICS_DT;
    n++;
  }
  if (n === 10) acc = 0;
  updateSessionTimer(now);
  try { render(); } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}

// ---- лучи навыков (Мерж v11.1, engine.mechFx): здание, дающее соседу навык (тег Skill…, которым у персонажа
// включается скрытая механика), всё время светит в него толстым лучом — даже до запуска шара, когда тег ещё не выдан ----
function skillBeams() {
  const r = game.roulette, out = [];
  for (const h of r.cells.values()) {
    const house = h.mainItem;
    if (h.onRoad || !house || house.houseLocked || house.type !== 'House') continue;
    for (const m of house.settings.mechanics) {
      if (m.kind !== 'AddTag' || m.tag_mech !== 'дать') continue;
      const skills = (m.new_tags || []).filter((t) => /^Skill/.test(t));
      if (!skills.length) continue;
      for (const c of r.field.relative(h.coord, m.target_place || 'Near')) {
        const cell = r.cells.get(c), it = cell?.mainItem;
        if (!cell?.onRoad || !it || (m.target_tag && !it.hasTag(m.target_tag))) continue;
        if (it.settings.mechanics.some((x) => skills.includes(x.activator_tag))) out.push([h.coord, c]);
      }
    }
  }
  return unique(out.map((p) => p.join('>'))).map((k) => k.split('>').map(Number));
}
function renderBeams() {
  const svg = document.getElementById('beams');
  if (!svg) return;
  const on = !!data.meta.engine?.mechFx;
  const focus = game.poker ? pokerLinkSource(game, ui) : null;
  const list = on && (!game.poker || focus) ? (game.poker ? pokerVisibleBeams(skillBeams(), focus) : skillBeams()) : [];
  const sig = `${list.map((p) => p.join('>')).join()}|${document.getElementById('board')?.clientWidth}`;
  if (sig === ui.beamSig) return;
  ui.beamSig = sig;
  const NS = 'http://www.w3.org/2000/svg';
  svg.replaceChildren(...list.flatMap(([a, b]) => {
    // из центра здания до края клетки персонажа — портрет не закрывается
    const [x1, y1] = cellCenter(a), [cx, cy] = cellCenter(b), s = cellBox(b)[2];
    const len = Math.hypot(cx - x1, cy - y1) || 1, cut = s * 0.32;
    const x2 = cx - ((cx - x1) / len) * cut, y2 = cy - ((cy - y1) / len) * cut;
    return ['beam-glow', 'beam-core', 'beam-flow'].map((cls) => {
      const l = document.createElementNS(NS, 'line');
      Object.entries({ x1, y1, x2, y2, class: cls }).forEach(([k, v]) => l.setAttribute(k, v));
      return l;
    });
  }));
}

// ---- связи механик (Мерж v17, engine.mechLinks): видны при наведении; правая кнопка закрепляет их вместе с подсказкой —
// тогда держатся, пока она закреплена (наведение на других не сбрасывает). От предмета — сплошные линии к тем, на кого его
// механика может сработать; пунктир — от тех, кто её запускает или кого она считает. Вариант прокачки — линии от персонажа
// на поле, которого прокачивают; домик в руке — от слота, на который навелись; предмет не на поле (артефакт, магазин,
// колода) — от его карточки ----
function linkSource() {
  // в магазине и при выборе артефакта стрелок нет
  if (!data.meta.engine?.mechLinks || [STATE.Shopping, STATE.RewardingArtefacts].includes(game.state)) return null;
  const reward = visibleV29HouseReward();
  if (reward && game.canPlaceV29House(ui.hoverCell)) {
    return { s: reward.settings, coord: ui.hoverCell.coord, placement: reward.settings };
  }
  if ((ui.pinned ?? ui.hoverCell?.mainItem ?? ui.hover)?.houseLocked) return null;
  if (game.poker) return pokerLinkSource(game, ui);
  const onFieldCell = (it) => (it instanceof Item && it.parent?.coord != null && it.parent.mainItem === it ? it.parent : null);
  if (ui.pinned) {
    const it = ui.pinned, s = settingsOf(it);
    if (!s?.mechanics) return null;
    if (ui.pinnedLinkCoord != null) return { s, coord: ui.pinnedLinkCoord };
    const cell = ui.pinnedCell && ui.pinnedCell.mainItem === it ? ui.pinnedCell : onFieldCell(it);
    if (cell) return { s, coord: cell.coord, it };
    return ui.pinnedEl?.isConnected ? { s, coord: null, it: it instanceof Item ? it : null, el: ui.pinnedEl } : null;
  }
  const ch = game.upgradeChoice;
  if (ch && ui.upHover && ch.options.some((o) => o.id === ui.upHover)) return { s: data.items[ui.upHover], coord: ch.cell.coord };
  const cell = ui.hoverCell;
  if (cell) {
    if (cell.mainItem) return { s: cell.mainItem.settings, coord: cell.coord, it: cell.mainItem };
    if (ui.hand && !cell.onRoad && game.state === STATE.Building) return { s: ui.hand.settings, coord: cell.coord };
    return null;
  }
  if (!ui.hover || !ui.hoverEl?.isConnected) return null;
  const s = settingsOf(ui.hover), fc = onFieldCell(ui.hover);
  return s?.mechanics ? { s, coord: fc ? fc.coord : null, it: ui.hover instanceof Item ? ui.hover : null, el: fc ? null : ui.hoverEl } : null;
}
function renderLinks() {
  let svg = document.getElementById('mechlinks');
  const src = linkSource();
  const links = src ? mechLinks(game, src.s.mechanics.filter((m) => !isLatent(m) || src.it?.hasTag(m.activator_tag)), src.coord, src.coord != null ? src.it : null, src.placement) : null;
  if(links&&game.pokerAuras&&['range','shield'].includes(src.s.pokerAura)) {
    links.targets=unique([...links.targets,...(game.bonusCellList||[]).filter(c=>bonusDef(c)?.pos===(src.s.pokerAura==='range')).map(c=>c.coord)]);
  }
  if(links&&game.pokerAuras&&src.s.pokerAura==='witness'&&src.coord!=null) {
    const sides=game.roulette.field.sides(src.coord);
    links.sources=(game.bonusCellList||[]).filter(c=>{const s=game.bonusStatus(c);return s?.active&&!s.def.pos&&game.roulette.field.sides(c.bonusAnchor).some(side=>sides.includes(side));}).map(c=>c.coord);
    if(links.sources.length)links.targets=game.roulette.field.road.filter(at=>{const it=game.roulette.cells.get(at).mainItem;return it&&!game.isSilhouette(it.id);});
  }
  const rectOf = (coord) => ui.cells.get(coord)?.el.getBoundingClientRect();
  let o = null;
  if (links && (links.targets.length || links.sources.length)) {
    const b = src.coord != null ? rectOf(src.coord) : src.el.getBoundingClientRect();
    if (b) o = [b.left + b.width / 2, b.top + b.height / 2];
  }
  const sig = o ? [src.s.id, src.coord, o.map(Math.round), links.targets, links.sources, rectOf(links.targets[0] ?? links.sources[0])?.left | 0].join('|') : '';
  if (sig === ui.linkSig) return;
  ui.linkSig = sig;
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'mechlinks'; svg.setAttribute('class', 'mechlinks'); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<defs><marker id="mlArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" style="fill:var(--bulb)"/></marker></defs>';
    document.body.append(svg);
  }
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  const parts = [];
  if (o) {
    // дуга, выгнутая к центру поля (цели в одном ряду не сливаются в одну прямую), — от края исходной клетки до края
    // целевой: портреты не закрываются
    const bb = document.getElementById('board').getBoundingClientRect(), mid = [bb.left + bb.width / 2, bb.top + bb.height / 2];
    const seg = (from, to, size) => {
      const len = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1, ux = (to[0] - from[0]) / len, uy = (to[1] - from[1]) / len;
      let nx = -uy, ny = ux;
      const m = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
      if ((mid[0] - m[0]) * nx + (mid[1] - m[1]) * ny < 0) { nx = -nx; ny = -ny; }
      const bend = Math.min(len * 0.28, size * 1.6), c = [m[0] + nx * bend, m[1] + ny * bend];
      const cut = size * 0.42, lead = src.coord != null || from !== o ? cut : 0;
      const toward = (p, q, d) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + ((q[0] - p[0]) / l) * d, p[1] + ((q[1] - p[1]) / l) * d]; };
      const a = toward(from, c, lead), b = toward(to, c, cut);
      return { d: `M${a[0]} ${a[1]}Q${c[0]} ${c[1]} ${b[0]} ${b[1]}` };
    };
    for (const c of links.sources) {
      const b = rectOf(c); if (!b) continue;
      const p = [b.left + b.width / 2, b.top + b.height / 2];
      parts.push(mk('path', { ...seg(p, o, b.width), class: 'ml-src' }), mk('rect', { x: b.left + 2, y: b.top + 2, width: b.width - 4, height: b.height - 4, rx: 8, class: 'ml-ring src' }));
    }
    for (const c of links.targets) {
      const b = rectOf(c); if (!b) continue;
      const p = [b.left + b.width / 2, b.top + b.height / 2];
      parts.push(mk('path', { ...seg(o, p, b.width), class: 'ml-tgt', 'marker-end': 'url(#mlArrow)' }), mk('rect', { x: b.left + 2, y: b.top + 2, width: b.width - 4, height: b.height - 4, rx: 8, class: 'ml-ring tgt' }));
    }
  }
  svg.replaceChildren(svg.firstChild, ...parts);
  let legend = document.getElementById('mllegend');
  if (!legend) { legend = el('div', { class: 'mllegend', id: 'mllegend', hidden: true }, el('span', { class: 'tgt' }, 'действует на'), el('span', { class: 'src' }, 'запускают / считает')); document.body.append(legend); }
  legend.hidden = !o;
  if (o) { const bb = document.getElementById('board').getBoundingClientRect(); legend.style.left = `${bb.left + bb.width / 2}px`; legend.style.top = `${bb.top + 4}px`; }
}

// ---- город забега (Мерж v19, engine.city): до первого раунда — основной покровитель из 3 открытых кварталов, затем
// побочный из 2 оставшихся; сверху — какие кварталы открыты и какие закрыты в этом забеге; клавиши 1–3 ----
function renderCityChoice() {
  let box = document.getElementById('citychoice');
  const c = game?.cityChoice;
  const sig = c ? `${c.step}|${c.options.join()}|${game.city.main}` : '';
  if (sig === ui.citySig && box) return;
  ui.citySig = sig;
  if (!box) { box = el('div', { class: 'upchoice poolchoice', id: 'citychoice', role: 'dialog', 'aria-label': 'Выбор покровителя' }); document.body.append(box); }
  box.hidden = !c;
  if (!c) { box.replaceChildren(); return; }
  const C = data.city, m = C.mult || {};
  const names = (keys) => keys.map((k) => `«${C.quarters[k].name}»`).join(', ');
  box.replaceChildren(
    el('div', { class: 'upchoice-head' }, el('div', {},
      el('b', {}, c.step === 1 ? 'Город забега: основной покровитель' : `Побочный покровитель (основной — «${game.cityName(game.city.main)}»)`),
      el('div', { class: 'muted' }, c.step === 1
        ? `Основной: его персонажи в паках ×${m.main ?? 3}, домики под него ×${m.houseMain ?? 2}, и один его обычный персонаж — сразу в колоду.`
        : `Побочный: персонажи в паках ×${m.second ?? 2}, домики ×${m.houseSecond ?? 1.5}.`),
      el('div', { class: 'faint city-line' }, `Открыты: ${names([...game.city.active])}`),
      el('div', { class: 'city-closed' }, `Закрыты в этом забеге: ${names(game.city.closed)} — их персонажей нет в паках, их рецепты не собираются`))),
    el('div', { class: 'upchoice-list pool-list' }, c.options.map((key, i) => el('button', { class: 'upopt poolopt', onclick: () => { game.chooseCity(key); ui.stageSig = ''; ui.sideSig = ''; }, title: `Клавиша ${i + 1}` },
      el('div', { class: 'upopt-label' }, el('kbd', {}, String(i + 1)), C.quarters[key].name),
      el('div', { class: 'pool-faces' }, C.quarters[key].faces.map((id) => (spriteOf(data.items[id]) ? el('img', { src: spriteOf(data.items[id]), alt: nm(id), title: nm(id) }) : null))),
      el('div', { class: 'desc' }, C.quarters[key].desc),
      el('div', { class: 'faint pool-meta' }, `персонажей: ${C.quarters[key].chels.length}`)))));
}

function render() {
  tutorial?.observe(game);
  colScan();
  renderCityChoice();
  document.body.classList.toggle('v25-noir', !!(game.v25 && game.restoreNextMonochrome));
  for (const e of game.roulette.fxQueue) if (e.t === 'absorbShot') flyAbsorption(e);
  renderCells();
  renderTalentTargets();
  renderBoardTags();
  renderBeams();
  renderLinks();
  renderBall();
  drainFx();
  updateV26Settlement();
  renderScreen();
  renderSide();
  renderV26Spin();
  renderRight();
  renderV29HouseArrival();
  renderV26SettlementHud();
  renderStage();
  renderV26HouseChoice();
  renderV26RoundIntro();
  if (game.rouletteBoss || ui.wasRoulette) {
    const active = game.state === STATE.Building && !v26IntroPending() && !v26SpinPending() && !game.v26.choices.length && !game.upgradeChoice;
    rouletteTable.sync(game, active && game.rouletteBoss?.gun, ui.cells);
    ui.wasRoulette = !!game.rouletteBoss;
  }
  if (tutorial || tutorialCoach.isConnected || skipTutorial.isConnected) renderMergeTutorial();
  if (ui.drawer) renderDesk();
  renderHoverCard();
  pokerPresentation?.sync();
  const board = document.getElementById('board');
  board.classList.toggle('shooting', game.state === STATE.Building && !game.v29HouseReward && !v26SpinPending() && !v26IntroPending() && ui.gun && !ui.hand && (!game.poker || game.poker.phase === 'shoot'));
  board.classList.toggle('placing', game.state === STATE.Building && !!ui.hand);
}

const tutorialCoach = el('aside', { class: 'tutorial-coach', 'aria-label': 'Обучение' });
const tutorialSpotlight = createTutorialSpotlight();
const tutorialSelectors = {
  house: '.v26-choice-cards',
  relic: '.cards.big',
  packs: '.shop-sec .packs',
  pack: '.whole-shop-pack[data-tutorial-pack]',
  next: '.stage-head .btn.primary',
  upgrade: '.v25-shop-cards',
  deletion: '#stage .shop-deck .deck-grid',
  deletionCard: '#stage .shop-deck .deck-chel:has([data-tutorial-delete])',
  experience: '#right .v26-house-xp',
  income: '#screen .v26-spin-bank',
  quota: '#v26-quota-panel',
  balls: '#side .balls',
  hand: '#side .qb-panel',
  hall: '#side .deck-panel:has(#pack-deck-target)',
  combo: '#side .v26-combo',
  specialAbility: '#screen .center-card .hc-desc',
};
function startStandardRun() {
  const url = new URL(location.href);
  url.searchParams.set('variant', 'merge_v26');
  location.assign(url.href);
}
const skipTutorial = el('button', { type: 'button', class: 'btn small tutorial-skip', onclick: startStandardRun }, 'Пропустить обучение');
let tutorialTarget = null;
let tutorialLaunch = null;
let tutorialMessage = '';

function renderMergeTutorial() {
  const stage = document.getElementById('stage');
  const house = document.getElementById('v26-house-choice');
  const host = house.open ? house : roundBoard.open ? roundBoard : document.body;
  if (tutorial && game.state !== STATE.Victory) {
    if (skipTutorial.parentElement !== host) host.append(skipTutorial);
  } else skipTutorial.remove();
  const stageVisible = stage && !stage.hidden && !stage.classList.contains('collapsed');
  const view = house.open ? 'house' : stageVisible && game.state === STATE.Shopping ? 'shop'
    : stageVisible && game.state === STATE.RewardingArtefacts ? 'relic'
    : stageVisible && [STATE.Bumper, STATE.ProgressBoard].includes(game.state) ? 'progress' : 'field';
  const ruleTarget = ui.v26IntroRule?.target;
  const blocked = roundBoard.open || !document.getElementById('collection').hidden || ui.shotMerge ||
    ui.packOpening || (v26IntroPending() && !ruleTarget) || (view === 'field' && game.state !== STATE.Building);
  const nextLesson = blocked ? null : ruleTarget ? tutorial?.specialRuleNote(game) : tutorial?.lesson(game, view);
  const payoutAnimating = v26SpinPending() && nextLesson?.focus !== 'income';
  const quotaAnimating = nextLesson?.focus === 'quota' && mergeEffects && mergeEffects.displayed !== game.roulette.moneyScore;
  const comboAnimating = nextLesson?.focus === 'combo' &&
    (ui.v26ComboRoll?.started != null || [...ui.comboFlights].some(comboFlightCurrent));
  const lesson = payoutAnimating || quotaAnimating || comboAnimating ? null : nextLesson;
  const guided = tutorial?.openingStep(game);
  const launch = guided ? document.querySelector('#screen .press.go') : null;
  const scope = view === 'house' ? house : view === 'field' ? null : stage;
  const target = !lesson ? null : ruleTarget ?? (lesson.focus ? (scope ?? document).querySelector(tutorialSelectors[lesson.focus])
    : guided ? (guided.coord != null ? ui.cells.get(guided.coord)?.el : launch) : null);
  if (target !== tutorialTarget) {
    tutorialTarget?.classList.remove('tutorial-target');
    target?.classList.add('tutorial-target');
    tutorialTarget = target;
  }
  if (launch !== tutorialLaunch) {
    tutorialLaunch?.removeAttribute('aria-disabled');
    tutorialLaunch?.removeAttribute('data-tutorial-wait');
  }
  tutorialLaunch = launch;
  const waiting = guided?.coord != null;
  if (launch && launch.hasAttribute('data-tutorial-wait') !== waiting) {
    launch.toggleAttribute('data-tutorial-wait', waiting);
    if (waiting) launch.setAttribute('aria-disabled', 'true');
    else launch.removeAttribute('aria-disabled');
  }

  if (!lesson) {
    tutorialSpotlight.hide();
    tutorialCoach.remove();
    return;
  }
  const message = [lesson.title, lesson.text, lesson.acknowledge, lesson.button].join('|');
  if (message !== tutorialMessage) {
    tutorialMessage = message;
    tutorialCoach.replaceChildren(...(lesson.title ? [el('div', { class: 'tutorial-copy', role: 'status' },
      el('strong', {}, lesson.title),
      lesson.text ? el('p', {}, lesson.text) : null)] : []),
    ...(lesson.acknowledge ? [el('button', { type: 'button', class: 'btn small primary tutorial-ack', onclick: () => {
      tutorial.acknowledge(lesson.acknowledge);
      if (lesson.focus === 'specialRule') dismissTutorialRoundRule();
      renderMergeTutorial();
    } }, lesson.button ?? 'Понятно')] : []));
  }
  tutorialCoach.classList.remove('tutorial-coach-docked');
  if (target && tutorialSpotlight.show(target, scope, host, tutorialCoach)) return;
  tutorialSpotlight.hide(!target);
  const heading = scope?.querySelector('.stage-head');
  tutorialCoach.style.removeProperty('left');
  tutorialCoach.style.removeProperty('top');
  if (heading) {
    if (heading.nextElementSibling !== tutorialCoach) heading.after(tutorialCoach);
  } else {
    tutorialCoach.classList.add('tutorial-coach-docked');
    if (tutorialCoach.parentElement !== host) host.append(tutorialCoach);
  }
}

function renderTalentTargets() {
  const hovered = ui.hoverEl?.isConnected ? (ui.hoverCell ? ui.hoverCell.mainItem : ui.hover) : null;
  const focus = ui.pinned || hovered;
  const targets = data.meta.engine?.mergeV21 && focus ? settingsOf(focus).grantedAbility?.targets : null;
  for (const [coord, d] of ui.cells) {
    const cell = game.roulette.cells.get(coord), item = cell?.mainItem;
    const matches = !!(targets && cell.onRoad && item?.type === 'Card' && targets.includes(game.mergeBaseId(item)));
    d.el.classList.toggle('talent-target', matches);
  }
}

function renderBoardTags() {
  const panel = document.getElementById('board-tag-summary');
  if (!panel) return;
  const tags = new Map();
  for (const [coord, view] of ui.cells) {
    const cell = game.roulette.cells.get(coord);
    const item = cell.mainItem;
    if (!cell.onRoad || item?.type !== 'Card' || game.isSilhouette(item.id) || item.settings.isBlocked) {
      view.el.classList.remove('board-tag-hit');
      continue;
    }
    const itemTags = item.getTags();
    view.el.classList.toggle('board-tag-hit', itemTags.includes(ui.boardTagFocus));
    for (const tag of itemTags) {
      if (data.tagIcons[tag]?.show && tagIcon(tag)) tags.set(tag, (tags.get(tag) ?? 0) + 1);
    }
  }
  const ordered = [...tags].sort(([a], [b]) => a.localeCompare(b));
  const signature = ordered.map(([tag]) => tag).join('|');
  if (signature !== ui.boardTagSignature) {
    ui.boardTagSignature = signature;
    const current = new Map([...panel.children].map(node => [node.dataset.tag, node]));
    for (const [tag, node] of current) if (!tags.has(tag)) node.remove();
    for (const [index, [tag]] of ordered.entries()) {
      const setFocus = () => { ui.boardTagFocus = tag; };
      const clearFocus = () => { if (ui.boardTagFocus === tag) ui.boardTagFocus = null; };
      const node = current.get(tag) ?? el('button', { 'data-tag': tag, onmouseenter: setFocus, onmouseleave: clearFocus,
        onfocus: setFocus, onblur: clearFocus, type: 'button' },
      el('img', { src: tagIcon(tag), alt: '' }), el('span', { class: 'mono' }));
      if (panel.children[index] !== node) panel.insertBefore(node, panel.children[index] ?? null);
    }
    if (!tags.has(ui.boardTagFocus)) ui.boardTagFocus = null;
  }
  panel.hidden = !ordered.length;
  for (const node of panel.children) {
    const tag = node.dataset.tag, count = tags.get(tag);
    const value = String(count);
    if (node.lastElementChild.textContent !== value) {
      node.lastElementChild.textContent = value;
      node.title = `${tagName(tag)} · ${value}`;
      node.setAttribute('aria-label', node.title);
    }
    node.classList.toggle('active', ui.boardTagFocus === tag);
  }
}

// ---- клетки ----
// Где выстрел даст комбинацию: следующий из очереди встанет на место убитого
function comboHints() {
  const g = game;
  if (g.tutorialPlacement) return null;
  if (g.poker && g.poker.phase !== 'shoot') return null;
  if (g.state !== STATE.Building || !g.nextItem || !ui.gun || ui.hand) return null;
  if (g.poker) {
    const key = pokerForecastKey(g);
    if (ui.pokerHintKey !== key) {
      ui.pokerPreviews = new Map(); ui.hints = new Map();
      for (const cell of g.roulette.cells.values()) if (g.canShootCell(cell)) {
        const combos = pokerComboHints(g, cell);
        if (combos.length) ui.hints.set(cell.coord, combos);
      }
      ui.pokerHintKey = key; ui.hintKey = key;
    }
    return ui.hints;
  }
  const key = `${g.nextItem.uid}|${[...g.roulette.cells.values()].map((c) => c.mainItem?.uid ?? '').join(',')}`;
  if (ui.hintKey === key) return ui.hints;
  const map = new Map();
  for (const c of g.roulette.cells.values()) {
    if (!c.onRoad || !c.mainItem) continue;
    const p = comboPreview(g, c, g.nextItem);
    if (p.length) map.set(c.coord, p);
  }
  ui.hintKey = key;
  ui.hints = map;
  return map;
}

function pokerAim() {
  if (!game.poker || !ui.gun || ui.hand || !game.canShootCell(ui.hoverCell) || !ui.pokerPreviews) return null;
  const at = ui.hoverCell.coord;
  if (!ui.pokerPreviews.has(at)) {
    const preview = previewPokerShot(game, ui.hoverCell);
    ui.pokerPreviews.set(at, preview);
    if (preview.combos.length) ui.hints.set(at, preview.combos);
    else ui.hints.delete(at);
  }
  return ui.pokerPreviews.get(at);
}

// Мигающий будущий персонаж (как в gun2): пока целишься в клетку трека, клетки, которые превратятся, показывают результат
function fakeCombos() {
  const g = game;
  if (g.tutorialPlacement) return null;
  if (g.poker) return new Map([...(pokerAim()?.changes || [])].filter(([, c]) => c.to && c.to !== c.from).map(([at, c]) => [at, c.to]));
  const aim = ui.hoverCell;
  if (!aim || !aim.onRoad || g.state !== STATE.Building || !g.nextItem || !ui.gun || ui.hand || g.bullets <= 0) return null;
  const key = `${aim.coord}|${g.nextItem.uid}|${g.bullets}|${[...g.roulette.cells.values()].map((c) => c.mainItem?.uid ?? '').join(',')}`;
  if (ui.fakeKey !== key) { ui.fakeKey = key; ui.fakes = comboFakePreview(g, aim); }
  return ui.fakes;
}

function pairMap() {
  const key = `${game.colorCombosEnabled()}:` + [...game.roulette.cells.values()].map((c) => `${c.mainItem?.uid ?? ''}:${c.tagColored?.id ?? ''}:${c.mainItem ? Math.trunc(c.mainItem.moneyValue) : ''}`).join(',');
  if (ui.pairKey !== key) { ui.pairKey = key; ui.pairs = colorPairs(game); }
  return ui.pairs;
}

// Метка «Розыск» (DeadOrAlive): кто её носит и погибнет ли он на остановке шара. Убийцы — механики «убрать» по тегу
// DeadOrAlive на остановке шара: соседние (Стенд «Розыск») убивают своего соседа наверняка, общие (Киллер++) — одного
// случайного отмеченного на поле (наверняка, если отмечен один).
function wantedMap() {
  const r = game.roulette;
  // уже отмеченные — и те, кого отметят на запуске шара (соседи «меток»: Стенд «Розыск», Охранник++)
  const marked = [...r.cells.values()].filter((c) => c.onRoad && c.mainItem?.hasTag('DeadOrAlive'));
  const marker = (it) => it.settings.mechanics.find((m) => m.kind === 'AddTag' && m.activator_type === 'BallStart' && (m.new_tags || []).includes('DeadOrAlive') && m.target_place === 'Near');
  for (const c of r.cells.values()) {
    if (!c.mainItem || !marker(c.mainItem)) continue;
    const nb = r.field.relative(c.coord, 'Near').map((k) => r.cells.get(k)).filter((n) => n?.onRoad && n.mainItem && !marked.includes(n));
    marked.push(...nb);
  }
  if (!marked.length) return null;
  const out = new Map(marked.map((c) => [c, 'mark']));
  const killer = (it) => it.settings.mechanics.some((m) => m.kind === 'AddItem' && m.item_mech === 'убрать' && m.target_tag === 'DeadOrAlive' && m.activator_type === 'BallStop') ? it.settings.mechanics.find((m) => m.kind === 'AddItem' && m.target_tag === 'DeadOrAlive').target_place : null;
  for (const c of r.cells.values()) {
    const place = c.mainItem && killer(c.mainItem);
    if (!place) continue;
    if (place === 'Near') for (const k of r.field.relative(c.coord, 'Near')) { const n = r.cells.get(k); if (out.has(n)) out.set(n, 'doom'); }
    else for (const n of marked) if (out.get(n) !== 'doom') out.set(n, marked.length === 1 ? 'doom' : 'maybe');
  }
  return out;
}
function swapDelta(cell) {
  const g = game;
  if (g.tutorialPlacement) return null;
  if (g.poker) return pokerAim()?.changes.get(cell.coord)?.gain ?? null;
  if (cell !== ui.hoverCell || !cell.onRoad || !cell.mainItem || cell.mainItem.type !== 'Card') return null;
  if (g.state !== STATE.Building || !g.nextItem || !ui.gun || ui.hand || g.bullets <= 0 || !g.canShootCell(cell)) return null;
  const it = cell.mainItem;
  if (g.canAbsorbNextItem(cell)) return Math.trunc((g.v24 ? v24PermanentMoney(g.nextItem) : g.nextItem.moneyValue) * g.bonusMoneyFactor(cell));
  const up = g.shootUpgradeTarget?.(cell);
  // встанущий сам превратится рядом с соседом — итог по результату превращения
  const self = up ? null : (comboHints()?.get(cell.coord) || []).find((x) => x.at === cell.coord);
  const after = up ? (data.items[up].moneyValue ?? 0) + inheritedMoney(g, it, cell) : self ? self.toMoney : g.nextItem.moneyValue;
  const f = g.bonusMoneyFactor(cell); // Мерж v18: Сцена, Налог, Сглаз
  return Math.trunc(Math.trunc(after) * f) - Math.trunc(Math.trunc(it.moneyValue) * f);
}
function v26ShotPreview() {
  const g = game;
  const aim = ui.hoverCell;
  if (!g.v26 || v26SpinPending() || v26IntroPending() || !aim || swapDelta(aim) == null) return '';
  const key = [g.roundNumber, g.spinSerial, aim.coord, g.bullets, g.comboMultiplier, ui.hintKey].join('|');
  if (ui.v26ShotPreview?.key !== key) {
    const preview = previewV26ShotCombo(g, aim);
    const text = preview ? `${comboText(preview.before)} → ${comboText(preview.after)}` : '';
    ui.v26ShotPreview = { key, text };
  }
  return ui.v26ShotPreview.text;
}

const nextHouseSlotText = 'Место где появится следующий домик';

function renderCells() {
  const pinned = ui.pinned;
  const hints = comboHints();
  const incomePanel = game.roundIncome && document.querySelector('#right .v26-round-income:not([hidden])');
  const incomeList = incomePanel?.open ? incomePanel.querySelector('.v26-round-income-list') : null;
  const incomeItem = incomeList?.querySelector('button:hover')
    ?? incomePanel?.querySelector('.v26-round-income-leader:not([hidden]):hover')
    ?? incomeList?.querySelector('button:focus-visible')
    ?? incomePanel?.querySelector('summary:focus-visible .v26-round-income-leader:not([hidden])');
  const incomeUid = Number(incomeItem?.dataset.uid);
  const hoveredCell = ui.hoverEl?.isConnected && !ui.shotMerge ? ui.hoverCell : null;
  const hovered = hoveredCell?.onRoad ? hoveredCell.mainItem : null;
  const partners = !game.tutorialPlacement && hovered?.type === 'Card' && !hovered.settings.isBlocked && !game.isSilhouette(hovered.id) && isMerge() && !game.poker
    ? linkedComboPartners(data.replaceItems, new Map([[hovered.id, 1]]))
    : null;
  // Poker uses one complete forecast for the chosen target. Its availability
  // glows carry no currency; every affected cell receives a signed swap badge.
  // число выгоды — на том, кто превратится (а не на клетке выстрела); если превратиться можно от разных выстрелов — лучшее
  // Пока целишься в клетку, показываем только итог ЭТОГО выстрела: на прицеле — одно число (замена, а если встанущий сразу
  // превратится или это прокачка — с учётом превращения), на соседях — фиолетовые числа только тех, кто превратится от
  // этого выстрела. Без прицела — фиолетовые числа всех возможных превращений (лучшее на персонажа).
  const aim = !rouletteAiming() && ui.hoverCell && swapDelta(ui.hoverCell) != null ? ui.hoverCell : null;
  const gainAt = new Map();
  const lists = game.poker ? [] : aim ? [hints?.get(aim.coord) || []] : hints?.values() || [];
  for (const list of lists) for (const x of list) if (!(aim && x.at === aim.coord) && (!gainAt.has(x.at) || x.gain > gainAt.get(x.at).gain)) gainAt.set(x.at, x);
  const pairs = pairMap();
  const wanted = wantedMap();
  const fakes = fakeCombos();
  const placingHand = game.state === STATE.Building && ui.hand && isMerge() ? ui.hand : null;
  const reward = visibleV29HouseReward();
  const auraKey=game.pokerAuras?[...game.pokerAuras()].sort().join(','):'';
  for (const cell of game.roulette.cells.values()) {
    const d = ui.cells.get(cell.coord);
    if (!d) continue;
    const it = cell.mainItem;
    d.el.classList.toggle('round-income-target', it?.uid === incomeUid);
    if (cell.onRoad) {
      const partner = cell !== hoveredCell && it?.type === 'Card' && !it.settings.isBlocked && partners?.has(it.id);
      d.el.classList.toggle('combo-partner', !!partner);
    }
    const hint = hints?.get(cell.coord);
    const gain = gainAt.get(cell.coord);
    const combo = gain ?? (aim === cell ? hint?.find(result => result.at === cell.coord) : null);
    const multiplier = game.v25 && combo && !combo.upgrade ? comboBonus(combo.to) : 0;
    const covered = houseCovered(it);
    const rewardSlot = reward && game.canPlaceV29House(cell);
    // прицел: насколько $ у клетки станет больше или меньше, когда этого персонажа заменит следующий из очереди
    const swap = swapDelta(cell);
    const mark = wanted?.get(cell) || null;
    const paired = pairs.get(cell) || 0;
    const fake = fakes?.get(cell.coord) || null;
    // зелёным — только слоты, где сосед выполняет условие активатора домика
    const fitSlot = placingHand && !cell.onRoad && !it && houseNeighborTags(placingHand.settings).length > 0 && game.roulette.field.relative(cell.coord, 'Near').some((k) => { const ch = game.roulette.cells.get(k); return ch?.onRoad && ch.mainItem && houseNeighborTags(placingHand.settings).some((t) => ch.mainItem.hasTag(t)); });
    // домик стоял на поле всю прошлую крутку и ни разу не сработал
    const idle = !!it && !it.houseLocked && !it.settings.grantedAbility && !cell.onRoad && it.inSpin && it.activateCount === 0 && game.state !== STATE.Running;
    const skilled = !!it && cell.onRoad && activeSkills(it, cell).length > 0;
    const spot = game.spotlight === cell && game.roundRules().includes('Spotlight');
    const zones = game.bonusCellList?.length && cell.onRoad && !cell.bonus ? game.bonusZonesOf(cell) : [];
    const forecast = game.poker ? pokerAim()?.changes.get(cell.coord) : null;
    const goal=game.bonusStatus?.(cell),payout=game.pokerCardPayout&&it&&cell.onRoad?pokerCellIncome(game,cell):null;
    const extraIncome = game.v24 && cell.onRoad ? v24Income(game, cell) : 0;
    const nextHouse = game.v26?.slot === cell && (!tutorial || (game.houseExperienceAvailable && (game.v26.earned > 0 || game.v26.choices.length > 0)));
    const revealSite = nextHouse && ui.v26Settlement?.phase === 'site';
    const highlightedSite = nextHouse && game.v26.choices.length > 0 &&
      (revealSite || ui.v26Settlement?.revealedEarned === game.v26.earned);
    const airborne = d.absorbing ? [...d.absorbing].reduce((sum, effect) => effect.targetUid === it?.uid ? sum + effect.amount : sum, 0) : 0;
    const moneyShown = it ? payout ?? Math.trunc(it.moneyValue + extraIncome - airborne) : null;
    const sig = [goal&&`${goal.label}:${goal.progress}`,moneyShown,auraKey,cell.bonus, cell.bonusTag, cell.bonus && game.roulette.runners[0]?.runDirection, zones.map((b) => b.bonus).join(), fake, forecast?.money, fitSlot, idle, skilled, spot, it?.uid, !!it?.awakened, it?.awakeningLevel, it?.houseLevel, covered, it?.id, colorOf(cell), it?.heat, it?.heatLimit, cell.mainValue, it === pinned, hint ? hint.map((x) => x.to).join() : '', gain ? `${gain.to}:${gain.gain}` : '', multiplier, swap ?? '', mark ?? '', paired, nextHouse, revealSite, highlightedSite, rewardSlot ? reward.uid : null].join('|');
    if (d.sig === sig) continue;
    const prevMoney = d.money;
    d.sig = sig;
    d.money = moneyShown;
    d.el.classList.toggle('has', !!it);
    d.el.classList.toggle('filled', !!it);
    d.el.classList.toggle('pinned', !!it && it === pinned);
    d.el.classList.toggle('hint', !!hint);
    d.el.classList.toggle('becomes', !!fake);
    d.el.classList.toggle('fits', !!fitSlot);
    d.el.classList.toggle('idle', idle);
    d.el.classList.toggle('v25-house', !!it?.settings.v25House);
    d.el.classList.toggle('v27-colored-house', !!it?.settings.v27DraftHouse && it.settings.possibleColors.length > 1);
    d.el.classList.toggle('v25-locked', !!covered);
    d.el.classList.toggle('v26-house-slot', nextHouse);
    d.el.classList.toggle('v26-site-reveal', revealSite);
    d.el.classList.toggle('v26-site-highlight', highlightedSite);
    d.el.classList.toggle('v29-reward-slot', !!rewardSlot);
    d.el.inert = covered;
    d.el.classList.toggle('spot', spot);
    d.el.classList.toggle('paired', !!paired && !hint);
    // пустая клетка трека (Арендодатель: колода меньше поля) — без цвета
    // Мерж v18: бонусная клетка — рамка (зелёная — плюс, красная — минус) и значок бонуса с тегом; пустая — значок по центру
    const bonus = cell.bonus ? {...bonusDef(cell),range:game.bonusRange(cell).length} : null;
    d.el.classList.toggle('poker-bonus-blocked',!!bonus&&!bonus.pos&&!!game.pokerAuras?.().has('shield'));
    d.el.classList.toggle('bonus', !!bonus);
    d.el.classList.toggle('bonus-neg', !!bonus && !bonus.pos);
    d.el.classList.toggle('bonus-empty', !!bonus && !it);
    d.el.classList.toggle('poker-goal',!!goal);
    d.el.classList.toggle('poker-goal-active',!!goal?.active);
    d.el.classList.toggle('poker-goal-cleared',!!goal&&!bonus.pos&&!goal.active);
    d.el.classList.toggle('bonus-zone', !game.bonusStatus&&zones.some((b) => bonusDef(b).pos));
    d.el.classList.toggle('bonus-zone-neg', !game.bonusStatus&&zones.some((b) => !bonusDef(b).pos));
    const emptyRoad = cell.onRoad && !cell.mainItem && !bonus;
    d.el.classList.toggle('empty-road', emptyRoad);
    d.el.style.setProperty('--c', emptyRoad ? 'transparent' : cssColor(colorOf(cell) || (cell.onRoad ? 'Gray' : null)));
    const kids = [];
    if (covered) {
      d.el.removeAttribute('aria-label');
    } else if (it) {
      const src = spriteOf(it.settings);
      kids.push(src ? portrait(it, 'spr') : el('span', { class: 'mono-name' }, nm(it.id)));
      // Мерж v18: клетка в зоне бонусных клеток — их значки
      for (const b of game.bonusStatus?[]:zones) { const bz = bonusDef(b); kids.push(el('span', { class: `bonusbadge${bz.pos ? '' : ' neg'}`, title: `В зоне «${bz.name}»: ${bonusText(b)}` }, bz.icon)); }
      if (cell.onRoad) {
        const m = moneyShown;
        const up = prevMoney != null && d.prevId === it.uid && m > prevMoney;
        if (game.v25 && d.prevId === it.uid && prevMoney != null && m !== prevMoney && !game.isSilhouette(it.id)) {
          d.incomeBadge?.remove();
          const badge = el('span', { class: `v25-income-badge${up ? '' : ' loss'}`, 'aria-hidden': 'true' }, '$');
          d.incomeBadge = badge;
          d.el.append(badge);
          setTimeout(() => {
            badge.remove();
            if (d.incomeBadge === badge) d.incomeBadge = null;
          }, 600);
        }
        kids.push(el('span', { class: `money${m < 0 ? ' neg' : ''}${up ? ' up' : ''}` }, `$${m}`));
      } else if (it.settings.v25House) {
        if (!it.houseLocked) kids.push(el('span', { class: 'val' }, `Ур. ${it.houseLevel}`));
      } else if (it.settings.houseUpgradeValue != null && game.houseUpgrades) {
        const value = it.settings.directHouse?.amount ? '$' + fmt(it.mainValue) : fmt(it.mainValue);
        kids.push(el('span', { class: 'val', title: `Уровень ${it.houseLevel ?? 1} · Value ${value}` }, `${it.houseLevel ?? 1} · ${value}`));
      } else if (cell.mainValue) kids.push(el('span', { class: 'val' }, fmt(cell.mainValue)));
      const lv = level(it.id);
      if (lv) kids.push(lvlBadge(it, lv));
      const heatLimit = displayedHeatLimit(it.settings, it);
      if (heatLimit) kids.push(el('span', { class: `heat${it.settings.v25House && it.isOverheated() ? ' overheated' : ''}` }, `${it.heat}/${heatLimit}`));
      if (idle) kids.push(el('span', { class: 'idlebadge', title: 'За прошлую крутку домик не сработал ни разу' }, '0×'));
      if (spot) kids.push(el('span', { class: 'spotbadge', title: 'Прожектор: клетка платит ×3 в этот запуск' }, '×3'));
      // раунд-враг (Мерж v15): враг — мишень; свои носители нужного тега — тоже цели (рамка тоньше)
      if (it.roundChel) kids.push(el('span', { class: `locbadge${it.settings.usage === 'subtraction' ? ' take' : ''}`, title: `Персонаж локации: сам денег не приносит, ${it.settings.usage === 'subtraction' ? 'отнимает очки' : 'помогает'} по своему триггеру; уйдёт после раунда` }, it.settings.usage === 'subtraction' ? '−' : '+'));
      const en = game.enemy;
      if (it.enemy) kids.push(el('span', { class: 'enemybadge', title: `Враг: денег не приносит. Убейте ${en?.need ?? ''} ${en?.tag ?? ''} за раунд, иначе штраф` }, '🎯'));
      else if (en && en.killed < en.need && it.type === 'Card' && it.hasTag(en.tag)) kids.push(el('span', { class: 'enemybadge own', title: `Носитель ${en.tag}: его смерть тоже засчитывается` }, '🎯'));
      if (skilled) kids.push(el('span', { class: 'skillbadge', title: `Навык: ${activeSkills(it, cell).map((t) => data.text.names[`skill_${t}`] || t).join(', ')}` }, '★'));
      if (fake && spriteOf(data.items[fake])) {
        // наследство — от того, кто превращается: на клетке прицела это встанущий из очереди (свежий), а не убитый;
        // при прокачке выстрелом тем же персонажем превращается сам стоящий
        const upgrade = game.shootUpgradeTarget?.(cell);
        const heir = cell === ui.hoverCell && !upgrade ? game.nextItem : it;
        const carry = upgrade ? inheritedMoney : recipeCarryMoney;
        const fm = forecast?.money ?? data.items[fake].moneyValue + (heir && fake !== heir.id ? carry(game, heir, heir === it ? cell : null) : 0);
        kids.push(el('span', { class: `fake${fm > (it ? it.moneyValue : 0) ? ' up' : ' down'}`, title: `Станет: ${nm(fake)}, $${fmt(fm)}` }, el('img', { class: 'spr', src: spriteOf(data.items[fake]), alt: '' }), el('b', {}, `$${fmt(fm)}`)));
      }
      if (mark && swap == null) kids.push(el('span', { class: `wantedbadge ${mark}`, title: mark === 'doom' ? 'Розыск: погибнет на остановке шара' : mark === 'maybe' ? 'Розыск: на остановке шара погибнет один из отмеченных (или метку получит сосед)' : 'Розыск: отмечен или получит метку на запуске шара, но убийцы рядом нет' }, mark === 'doom' ? '☠' : mark === 'maybe' ? '☠?' : '🎯'));
      if (swap != null) kids.push(el('span', { class: `swapbadge ${swap > 0 ? 'up' : swap < 0 ? 'down' : 'same'}`, title: forecast ? `После выстрела: $${fmt(forecast.fromMoney)} → $${fmt(forecast.toMoney)} за активацию клетки` : 'Выстрел сюда: на столько $ эта клетка будет приносить больше или меньше (с учётом превращения встанущего или прокачки); фиолетовые числа — соседи, которые превратятся от этого выстрела' }, `${game.shootUpgradeTarget?.(cell) ? '▲' : ''}${sign(swap)}`));
      if (gain) kids.push(el('span', { class: 'hintbadge', title: gain.upgrade ? `Выстрел тем же персонажем прокачает: ${nm(gain.from)} → ${nm(gain.to)}` : `Превратится при комбинации: ${nm(gain.from)} → ${nm(gain.to)} (${nm(gain.with)} рядом)` }, `${gain.upgrade ? '▲' : ''}${sign(gain.gain)}`));
      if (multiplier) kids.push(el('span', { class: 'combo-mult-badge', title: comboRecipeTitle }, comboRecipeText(multiplier, '×')));
      d.el.setAttribute('aria-label', `${nm(it.id)}${cell.onRoad ? `, $${Math.trunc(it.moneyValue - airborne)}` : ''}`);
    } else if (bonus) {
      kids.push(goal?el('span',{class:'bonus-ico poker-goal-art',html:pokerBonusIcon(bonus.art||cell.bonus)}):el('span', { class: 'bonus-ico' }, bonus.icon), el('span', { class: 'bonus-name' }, bonus.name));
      if(!goal)kids.push(el('span', { class: 'bonus-range', title: `Действует на ${bonus.range} кл. вперёд по ходу шара` }, `»${bonus.range}`));
      if (cell.bonusTag && tagIcon(cell.bonusTag)) kids.push(el('img', { class: 'bonus-tag', src: tagIcon(cell.bonusTag), alt: BONUS_TAGS[cell.bonusTag] || cell.bonusTag }));
      d.el.setAttribute('aria-label', `Бонусная клетка «${bonus.name}»: ${bonusText(cell)}`);
    } else if (rewardSlot) {
      kids.push(el('span', { class: 'v26-slot-icon', 'aria-hidden': 'true' }, '⌂'));
      d.el.setAttribute('aria-label', `Поставить домик «${nm(reward.id)}» сюда`);
    } else if (nextHouse) {
      kids.push(el('span', { class: 'v26-slot-icon', 'aria-hidden': 'true' }, '⌂'));
      d.el.setAttribute('aria-label', data.meta.engine?.v26Rules ? nextHouseSlotText : 'Место следующего домика');
    } else d.el.setAttribute('aria-label', cell.onRoad ? 'Пустая клетка трека' : 'Пустой слот здания');
    if (d.prevId !== it?.uid) {
      d.incomeBadge?.remove();
      d.incomeBadge = null;
      d.tagGains?.remove();
      d.tagGains = null;
    }
    d.prevId = it?.uid;
    d.tile.replaceChildren(...kids);
  }
}

function cellCenter(coord) {
  const board = document.getElementById('board');
  const w = board.clientWidth;
  const pad = 6, gap = 4;
  const size = (w - pad * 2 - gap * 9) / 10;
  const x = typeof coord === 'number' ? KX(coord) : coord[0];
  const y = typeof coord === 'number' ? KY(coord) : coord[1];
  return [1 + pad + (x - 1) * (size + gap) + size / 2, 1 + pad + (y - 1) * (size + gap) + size / 2];
}

function renderBall() {
  const ghost = document.getElementById('ballGhost');
  const stop = game.predictStop();
  ghost.hidden = !stop?.cell;
  if (stop?.cell) { const [gx, gy] = cellCenter(stop.cell.coord); ghost.style.left = `${gx}px`; ghost.style.top = `${gy}px`; }
  const stopD = stop?.cell && ui.cells.get(stop.cell.coord);
  for (const d of ui.cells.values()) d.el.classList.toggle('stopnext', d === stopD);
  const ball = document.getElementById('ball');
  const run = game.roulette.runners[0];
  if (!run && game.rouletteBoss?.gun?.id === 'ball' && game.state === STATE.Building) {
    const [x,y] = cellCenter(game.roulette.field.road[0]);
    ball.hidden = false;
    ball.style.left = x + 'px';
    ball.style.top = y + 'px';
    return;
  }
  if (!run) { ball.hidden = true; return; }
  ball.hidden = false;
  const [x, y] = cellCenter(run.pos());
  ball.style.left = `${x}px`;
  ball.style.top = `${y}px`;
  ball.style.setProperty('--bc', run.tagColored ? cssColor(run.tagColored.id) : 'transparent');
}

function flashCell(coord, cls = 'flash') {
  const d = ui.cells.get(coord);
  if (!d) return;
  d.el.classList.remove(cls);
  void d.el.offsetWidth;
  d.el.classList.add(cls);
  clearTimeout(d[`t_${cls}`]);
  d[`t_${cls}`] = setTimeout(() => d.el.classList.remove(cls), 700); // класс вспышки не остаётся на клетке
}

// колода-стопка (Мерж v16): перелёты портретов между колодой (левая колонка), очередью (пули слева) и полем. Откуда —
// берётся сейчас (до перерисовки), куда — после перерисовки (новая очередь / колода уже на экране)
const qbSlot = (k) => document.querySelectorAll('.qbullets .qb:not(.spent)')[k] || document.querySelector('.qbullets') || document.querySelectorAll('#screen .queue .q')[k];
const deckEl = (key) => document.querySelector(`.deck-panel .deck-chel[data-sid="${CSS.escape(key)}"]`) || document.querySelector('.deck-panel');
function pileFly(e) {
  if (reducedMotion()) return;
  const src = spriteOf(data.items[e.key]);
  if (!src) return;
  const fromEl = e.t === 'draw' ? deckEl(e.key) : e.t === 'undraw' ? qbSlot(e.slot) : ui.cells.get(e.coord)?.el;
  const from = fromEl?.getBoundingClientRect();
  if (!from) return;
  setTimeout(() => {
    const exchange = e.queueIndex != null;
    const toEl = exchange ? document.querySelectorAll('.qbullets .qb')[e.queueIndex]
      : e.t === 'draw' ? qbSlot(e.slot) : e.t === 'toQueue' ? qbSlot(e.at) : deckEl(e.key);
    if (exchange && toEl?.dataset.queueItem !== String(e.itemUid)) return;
    const to = toEl?.getBoundingClientRect();
    if (!from.width || !from.height || !to?.width || !to.height) return;
    const size = Math.min(from.width, from.height, 64) * 0.9;
    const img = el('img', { class: 'slot-fly', src, alt: '' });
    Object.assign(img.style, { left: `${from.left + from.width / 2 - size / 2}px`, top: `${from.top + from.height / 2 - size / 2}px`, width: `${size}px`, height: `${size}px` });
    document.body.append(img);
    if (exchange) toEl.classList.add('queue-incoming');
    const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const k = Math.max(0.4, Math.min(1.4, (Math.min(to.width, to.height) * 0.8) / size));
    const a = img.animate([
      { transform: 'translate(0, 0) scale(1)', opacity: 0.95 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 30}px) scale(${(1 + k) / 2})`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${k})`, opacity: 0.9 },
    ], { duration: 520, delay: (e.slot || 0) * 90, easing: 'cubic-bezier(.4, 0, .3, 1)', fill: 'backwards' });
    a.onfinish = () => { img.remove(); toEl.classList.remove('queue-incoming', 'landed'); void toEl.offsetWidth; toEl.classList.add('landed'); };
  }, 30);
}

// гибель (Арендодатель: застреленный или убитый механикой в колоду не попадает): портрет в клетке краснеет, падает и
// гаснет, поверх — красный крест
function dieFx(e) {
  const d = ui.cells.get(e.coord);
  if (!d) return;
  flashCell(e.coord, 'hit');
  const src = spriteOf(data.items[e.key]);
  const r = d.el.getBoundingClientRect();
  if (!src || !r.width || reducedMotion()) return;
  const size = Math.min(r.width, r.height) * 0.9;
  const box = el('div', { class: 'die-fx' }, el('img', { src, alt: '' }), el('i', {}, '✕'));
  Object.assign(box.style, { left: `${r.left + r.width / 2 - size / 2}px`, top: `${r.top + r.height / 2 - size / 2}px`, width: `${size}px`, height: `${size}px` });
  document.body.append(box);
  const a = box.animate([
    { transform: 'translateY(0) rotate(0) scale(1)', opacity: 1, filter: 'none' },
    { transform: 'translateY(-4px) rotate(-8deg) scale(1.05)', opacity: 1, filter: 'grayscale(1) brightness(.8) sepia(1) hue-rotate(-50deg) saturate(4)', offset: 0.25 },
    { transform: 'translateY(18px) rotate(25deg) scale(.6)', opacity: 0, filter: 'grayscale(1) brightness(.4)' },
  ], { duration: 700, easing: 'cubic-bezier(.5, 0, .8, .4)' });
  a.onfinish = () => box.remove();
}

// искры комбинации: несколько жёлтых точек разлетаются от клетки и гаснут
function sparks(coord, n = 14) {
  const layer = document.getElementById('floaters');
  if (!layer || reducedMotion() || layer.childElementCount > 400) return; // у каждого комбо — свои искры, лимит только от лавины
  const [x, y] = cellCenter(coord);
  const s = cellBox(coord)[2];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, r = s * (0.7 + Math.random() * 0.55);
    const sp = el('i', { class: 'spark' });
    Object.assign(sp.style, { left: `${x}px`, top: `${y}px` });
    layer.append(sp);
    const anim = sp.animate([
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * r}px), calc(-50% + ${Math.sin(a) * r}px)) scale(.3)`, opacity: 0 },
    ], { duration: 550 + Math.random() * 300, easing: 'cubic-bezier(.2, .7, .4, 1)' });
    anim.onfinish = () => sp.remove();
  }
}

function floatAt(coord, text, cls = '') {
  const layer = document.getElementById('floaters');
  if (layer.childElementCount > 40) return;
  const [x, y] = cellCenter(coord);
  const f = el('span', { class: `float ${cls}`, style: `left:${x}px;top:${y - 8}px` }, text);
  layer.append(f);
  setTimeout(() => f.remove(), 1150);
}

const isCharacterTagGain = e => e.t === 'tag' && !e.remove && e.item?.type === 'Card';

function showCharacterTagGain({ coord, item, tags }) {
  const d = ui.cells.get(coord);
  if (!d || game.roulette.cells.get(coord)?.mainItem !== item) return;
  for (const tag of tags) {
    const src = tagIcon(tag);
    if (!src && !data.tagIcons[tag]?.show) continue;
    if (!d.tagGains) {
      d.tagGains = el('span', { class: 'character-tag-gains', 'aria-hidden': 'true' });
      d.el.append(d.tagGains);
    }
    const group = d.tagGains;
    const badge = el('span', { class: 'character-tag-gain', 'data-tag': tag, onanimationend: () => {
      badge.remove();
      if (!group.childElementCount) {
        group.remove();
        if (d.tagGains === group) d.tagGains = null;
      }
    } }, src ? el('img', { src, alt: '' }) : tagName(tag));
    group.querySelector(`[data-tag="${CSS.escape(tag)}"]`)?.remove();
    group.append(badge);
  }
}

function flyBoughtHouse(e, order) {
  const target = ui.cells.get(e.coord)?.el;
  const origin = document.getElementById('right');
  const src = spriteOf(data.items[e.id]);
  if (!target || !origin || !src) return;
  if (reducedMotion()) { flashCell(e.coord, 'combo-hit'); return; }
  const from = origin.getBoundingClientRect(), to = target.getBoundingClientRect();
  setTimeout(() => {
    const img = el('img', { class: 'v21-house-fly', src, alt: '' });
    document.body.append(img);
    const x = from.left + from.width / 2 - 25, y = from.top + Math.min(from.height / 2, 180) - 30;
    const dx = to.left + to.width / 2 - x - 25, dy = to.top + to.height / 2 - y - 30;
    Object.assign(img.style, { left: `${x}px`, top: `${y}px` });
    const anim = img.animate([
      { transform: 'translate(0,0) scale(.7)', opacity: .7 },
      { transform: `translate(${dx * .5}px,${dy * .5 - 32}px) scale(1.12)`, opacity: 1, offset: .55 },
      { transform: `translate(${dx}px,${dy}px) scale(.65)`, opacity: 0 },
    ], { duration: 320, easing: 'ease-out' });
    anim.onfinish = () => { img.remove(); flashCell(e.coord, 'combo-hit'); };
  }, order * 95);
}

async function flyStopCopy(e) {
  const owner = game, fx = mergeEffects;
  const source = ui.cells.get(e.coord)?.el;
  const deck = document.querySelector('.deck-panel');
  if (!fx || !source || !deck) return;
  mergeCopiesPending++;
  ui.screenSig = ''; ui.stageSig = '';
  const from = source.getBoundingClientRect(), to = deck.getBoundingClientRect();
  const x = from.left + from.width / 2, y = from.top + from.height / 2;
  const dx = to.left + to.width / 2 - x, dy = to.top + Math.min(to.height / 2, 80) - y;
  const clone = el('div', { class: 'merge-stop-copy', style: `left:${x}px;top:${y}px;width:${from.width}px;height:${from.height}px` },
    el('img', { src: spriteOf(data.items[e.id]), alt: '' }), el('b', {}, `$${fmt(e.money)}`));
  fx.layer.append(clone);
  flashCell(e.coord, 'combo-hit');
  const arcHeight = Math.min(190, Math.max(100, Math.hypot(dx, dy) * .3));
  const frames = [{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0 }];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28, landing = Math.max(0, (t - .85) / .15);
    const px = 12 + (dx - 12) * t;
    const py = -22 + (dy + 22) * t - 4 * arcHeight * t * (1 - t);
    frames.push({ transform: `translate(calc(-50% + ${px}px),calc(-50% + ${py}px)) scale(${1.18 - .18 * t - .7 * landing})`, opacity: 1 - landing, offset: .16 + .84 * t });
  }
  try {
    await fx.animate(clone, frames, 1250, 'linear');
    const landedDeck = document.querySelector('.deck-panel');
    if (game === owner && !fx.disposed && landedDeck) void fx.animate(landedDeck, [{ filter: 'brightness(1.8)', scale: '1.035' }, { filter: 'brightness(1)', scale: '1' }], 180);
  } finally {
    clone.remove();
    if (game === owner) { mergeCopiesPending = Math.max(0, mergeCopiesPending - 1); ui.screenSig = ''; ui.stageSig = ''; }
  }
}

// ---- полёт механик (Мерж v11.1, engine.mechFx): от клетки персонажа или здания к цели ----
// выдача тега — иконка тега; активация — молния; деньги — монета; перекраска — капля краски по дуге; убийство — пуля;
// появление — портрет того, кто встанет. Значение «+N$» всплывает, когда монета долетела.
const FX_MAX = 48;
const MECHANIC_FLIGHTS = new Set(['buff', 'cell', 'activate', 'paint', 'tag', 'spawn']);
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const mechFxOn = () => !!data.meta.engine?.mechFx && !reducedMotion();
function fxFrom(e) { const c = e.from?.parent?.coord; const to = e.coord ?? e.item?.parent?.coord; return c != null && to != null && c !== to ? c : null; }
function fly(fromC, toC, node, { arc = false, turn = false, onEnd } = {}) {
  const layer = document.getElementById('floaters');
  if (!layer || layer.childElementCount > FX_MAX) { onEnd?.(); return; }
  const [x0, y0] = cellCenter(fromC), [x1, y1] = cellCenter(toC);
  const dx = x1 - x0, dy = y1 - y0, dist = Math.hypot(dx, dy);
  const dur = Math.min(700, 260 + dist * 0.8);
  const rot = turn ? ` rotate(${Math.atan2(dy, dx)}rad)` : '';
  const h = arc ? Math.max(28, dist * 0.35) : 0; // дуга вверх (перевёрнутая парабола)
  const N = arc ? 16 : 1;
  const frames = Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N;
    return { transform: `translate(-50%, -50%) translate(${dx * t}px, ${dy * t - h * 4 * t * (1 - t)}px)${rot}`, offset: t };
  });
  node.classList.add('proj');
  node.style.left = `${x0}px`; node.style.top = `${y0}px`;
  layer.append(node);
  const a = node.animate(frames, { duration: dur, easing: arc ? 'linear' : 'cubic-bezier(.3,.5,.45,1)' });
  a.onfinish = () => { node.remove(); onEnd?.(); };
}
// молния: ломаная по небольшой дуге от источника к цели (прогиб — наружу от центра поля), вспыхивает и гаснет
function bolt(fromC, toC) {
  const layer = document.getElementById('floaters');
  if (!layer || layer.childElementCount > FX_MAX) return;
  const [x0, y0] = cellCenter(fromC), [x1, y1] = cellCenter(toC);
  const dx = x1 - x0, dy = y1 - y0, dist = Math.hypot(dx, dy) || 1;
  let nx = -dy / dist, ny = dx / dist;
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, w = layer.clientWidth / 2, h = layer.clientHeight / 2;
  if (nx * (mx - w) + ny * (my - h) < 0) { nx = -nx; ny = -ny; }
  const bend = Math.max(12, dist * 0.2), cx = mx + nx * bend, cy = my + ny * bend; // вершина дуги
  const n = Math.max(5, Math.round(dist / 16));
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    // точка квадратичной кривой Безье и нормаль к ней — зубцы молнии поперёк дуги
    const px = u * u * x0 + 2 * u * t * cx + t * t * x1, py = u * u * y0 + 2 * u * t * cy + t * t * y1;
    const tx = 2 * u * (cx - x0) + 2 * t * (x1 - cx), ty = 2 * u * (cy - y0) + 2 * t * (y1 - cy), tl = Math.hypot(tx, ty) || 1;
    const off = i === 0 || i === n ? 0 : (Math.random() * 2 - 1) * 6;
    return `${(px - (ty / tl) * off).toFixed(1)},${(py + (tx / tl) * off).toFixed(1)}`;
  }).join(' ');
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'boltfx');
  const line = document.createElementNS(NS, 'polyline');
  line.setAttribute('points', pts);
  svg.append(line);
  layer.append(svg);
  const a = svg.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' });
  a.onfinish = () => svg.remove();
}
// бегунок: светлая черта цвета пары пробегает круг по общей рамке двух соседних клеток одного цвета
function cellBox(coord) {
  const w = document.getElementById('board').clientWidth, pad = 6, gap = 4, size = (w - pad * 2 - gap * 9) / 10;
  const [x, y] = cellCenter(coord);
  return [x - size / 2, y - size / 2, size];
}
function frameRunner(a, b, color) {
  const layer = document.getElementById('floaters');
  if (!layer || layer.childElementCount > FX_MAX) return;
  const [ax, ay, s] = cellBox(a), [bx, by] = cellBox(b);
  const x = Math.min(ax, bx) - 2, y = Math.min(ay, by) - 2, w = Math.max(ax, bx) + s - x + 2, h = Math.max(ay, by) + s - y + 2;
  const r = Math.min(10, s * 0.18), L = 2 * (w + h) - (8 - 2 * Math.PI) * r;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'runnerfx');
  svg.style.setProperty('--rc', cssColor(color));
  for (const cls of ['glow', 'core']) {
    const rect = document.createElementNS(NS, 'rect');
    Object.entries({ x, y, width: w, height: h, rx: r, ry: r, class: cls }).forEach(([k, v]) => rect.setAttribute(k, v));
    rect.style.strokeDasharray = `${L * 0.22} ${L}`;
    svg.append(rect);
    rect.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -L }], { duration: 650, easing: 'ease-in-out' });
  }
  layer.append(svg);
  const a2 = svg.animate([{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 700 });
  a2.onfinish = () => svg.remove();
}
// true — событие показано полётом (вспышку и число у цели рисует сам полёт)
function mechFx(e) {
  if (e.t === 'pair') { const k = [e.a, e.b].sort((p, q) => p - q).join(); if (!mechFx.pairs.has(k)) { mechFx.pairs.add(k); frameRunner(e.a, e.b, e.color); } return false; }
  const from = fxFrom(e);
  if (from == null) return false;
  const to = e.coord ?? e.item?.parent?.coord;
  switch (e.t) {
    case 'buff':
      if (!e.money || !e.value) return false;
      fly(from, to, el('span', { class: `coin${e.value < 0 ? ' neg' : ''}` }, '$'), { onEnd: () => { floatAt(to, `${e.value > 0 ? '+' : ''}${e.value}$`, e.value < 0 ? 'neg' : 'buff'); flashCell(to); } });
      flashCell(from);
      return true;
    case 'cell': case 'activate':
      if (e.via === 'pair') return false; // пара одного цвета — бегунок по рамке (событие 'pair')
      bolt(from, to);
      return false; // вспышка и заработок клетки — как обычно
    case 'paint':
      fly(from, to, el('i', { class: 'paintp', style: `--pc:${cssColor(e.color)}` }), { arc: true, onEnd: () => flashCell(to, 'hit') });
      return true;
    case 'tag': {
      if (e.remove) return false;
      // навык (Skill…) показывает луч от здания; тег без иконки — без полёта (никаких надписей-id)
      const t = (e.tags || []).find((x) => !/^Skill/.test(x) && tagIcon(x));
      if (!t) return (e.tags || []).some((x) => /^Skill/.test(x));
      fly(from, to, el('img', { class: 'tagp', src: tagIcon(t), alt: '' }), { onEnd: () => flashCell(to, 'hit') });
      return true;
    }
    case 'spawn': {
      if (e.kill) { fly(from, to, el('i', { class: 'bulletp' }), { turn: true, onEnd: () => flashCell(to, 'hit') }); return true; }
      const src = e.id ? spriteOf(data.items[e.id]) : null;
      if (!src) return false;
      fly(from, to, el('img', { class: 'spawnp', src, alt: '' }), { onEnd: () => flashCell(to, 'hit') });
      return true;
    }
    default: return false;
  }
}

const comboCounter = () => document.getElementById('v24-combo-value');
const comboText = factor => '×' + (data.meta.engine?.compoundCombo ? big(factor) : fmt(factor).replace('.', ','));
const comboFlightCurrent = flight => flight.round === game.roundNumber && (game.v26 || flight.spin === game.spinSerial);

function pulseComboCounter() {
  comboCounter()?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 230 });
}

function flyV25RecipeCombo(e, from) {
  if (!from || !comboCounter() || reducedMotion() || ui.comboFlights.size >= 10) {
    if (!game.v26) pulseComboCounter();
    return;
  }
  const label = el('span', { class: 'v25-combo-label v25-combo-hold', 'aria-hidden': 'true' }, `Combo +${fmt(e.value).replace('.', ',')}`);
  from.append(label);
  let animation;
  const flight = { value: e.value, spin: e.spin, round: e.round, cancel: () => {
    clearTimeout(hold);
    animation?.cancel();
    label.remove();
    ui.comboFlights.delete(flight);
  } };
  const finish = () => {
    const current = comboFlightCurrent(flight);
    flight.cancel();
    if (current) {
      renderSide();
      if (!game.v26) pulseComboCounter();
    }
  };
  const hold = setTimeout(() => {
    const target = comboCounter();
    if (!label.isConnected || !target || flight.round !== game.roundNumber) { flight.cancel(); return; }
    const a = label.getBoundingClientRect(), b = target.getBoundingClientRect();
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    label.classList.replace('v25-combo-hold', 'v25-combo-flight');
    Object.assign(label.style, { left: `${a.left}px`, top: `${a.top}px` });
    document.body.append(label);
    animation = label.animate([
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * .44}px, ${dy * .44 - 14}px) scale(1.35)`, opacity: 1, offset: .45 },
      { transform: `translate(${dx}px, ${dy}px) scale(.55)`, opacity: 0 },
    ], { duration: 460, easing: 'cubic-bezier(.22,.62,.38,1)', fill: 'both' });
    animation.onfinish = finish;
  }, 280);
  ui.comboFlights.add(flight);
}

function flyV24Combo(e) {
  const target = comboCounter();
  const from = ui.cells.get(e.coord)?.el;
  if (game.v26 || (game.v25 && e.recipe)) { flyV25RecipeCombo(e, from); return; }
  if (!target || !from || reducedMotion()
    || document.querySelectorAll('.v24-flight').length >= 10) { pulseComboCounter(); return; }
  const a = from.getBoundingClientRect(), b = target.getBoundingClientRect();
  const startX = a.x + a.width / 2, startY = a.y + a.height / 2;
  const endX = b.x + b.width / 2, endY = b.y + b.height / 2;
  const pill = el('span', { class: 'v24-flight', 'aria-hidden': 'true' }, '+' + fmt(e.value).replace('.', ','));
  document.body.append(pill);
  const animation = pill.animate([
    { left: startX + 'px', top: startY + 'px', opacity: 0, transform: 'translate(-50%, -50%) scale(.85)' },
    { left: startX + 'px', top: startY - 18 + 'px', opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: .30 },
    { left: endX + 'px', top: endY + 'px', opacity: 0, transform: 'translate(-50%, -50%) scale(.65)' },
  ], { duration: 620, easing: 'cubic-bezier(.22,.62,.38,1)' });
  animation.onfinish = () => { pill.remove(); pulseComboCounter(); };
}

function v26SpinPending() {
  const payout = game.v26?.spinPayout;
  return !!payout && ui.v26PaidSpin !== payout;
}

function visibleV29HouseReward() {
  const house = game.v29HouseReward;
  return house && ui.v29HouseArrival?.house === house && ui.v29HouseArrival.arrived ? house : null;
}

function renderV29HouseArrival() {
  const house = game.v29HouseReward;
  if (!house || ui.v29HouseArrival?.house === house || roundBoard.open || v26SpinPending() ||
      v26IntroPending() || mergeCopiesPending || ui.shotMerge) return;
  const fx = mergeEffects;
  const arrival = { house, arrived: !fx || reducedMotion() };
  ui.v29HouseArrival = arrival;
  if (!arrival.arrived) void flyV29House(arrival, fx);
}

async function flyV29House(arrival, fx) {
  const { house } = arrival;
  const screen = document.getElementById('screen');
  screen.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const target = screen.getBoundingClientRect();
  const x = target.left + target.width / 2;
  const y = target.top + target.height / 2;
  const tier = house.settings.rarity.toLowerCase();
  const source = document.querySelector(`.v29-objectives .rar-${tier}`)?.getBoundingClientRect();
  const fromPanel = source && source.bottom > 0 && source.top < innerHeight && source.right > 0 && source.left < innerWidth;
  const dx = (fromPanel ? source.left + source.width / 2 : x) - x;
  const dy = (fromPanel ? source.top + source.height / 2 : target.top - 24) - y;
  const flight = fx.node('v29-house-flight');
  Object.assign(flight.style, { left: `${x}px`, top: `${y}px` });
  flight.append(spriteOf(house.settings) ? portrait(house) : el('b', {}, nm(house.id)));
  const at = (offsetX, offsetY, scale) => `translate(-50%, -50%) translate(${offsetX}px, ${offsetY}px) scale(${scale})`;
  try {
    await fx.animate(flight, [
      { transform: at(dx, dy, .45), opacity: .4 },
      { transform: at(dx * .35, dy * .4 - 28, .9), opacity: 1, offset: .62 },
      { transform: at(0, 0, 1.08), opacity: 1, offset: .88 },
      { transform: at(0, 0, 1), opacity: 1 },
    ], 580);
  } finally {
    flight.remove();
    if (!fx.disposed && ui.v29HouseArrival === arrival) arrival.arrived = true;
  }
}

const spinMoneyText = value => `${value < 0 ? '−' : ''}$${big(Math.abs(value))}`;

async function flyV26Label(fx, label, className, from, to, duration, scale) {
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  if (!a.width || !b.width) return;
  const x = a.left + a.width / 2, y = a.top + a.height / 2;
  const dx = b.left + b.width / 2 - x, dy = b.top + b.height / 2 - y;
  const item = fx.node(className, label);
  Object.assign(item.style, { left: `${x}px`, top: `${y}px` });
  await fx.animate(item, [
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
    { transform: `translate(${dx}px, ${dy}px) translate(-50%, -50%) scale(${scale})`, opacity: .9 },
  ], duration, 'cubic-bezier(.42,0,.7,1)');
  item.remove();
}

function renderV26Spin() {
  const payout = game.v26?.spinPayout;
  if (!v26SpinPending() || ui.v26SpinFlight === payout || mergeCopiesPending) return;
  if (payout.placementOnly && game.state === STATE.Building && tutorial?.quotaVisible(game) === false) return;
  if (ui.v26ComboRoll?.started != null || [...ui.comboFlights].some(comboFlightCurrent)) return;
  const roundScore = game.roundScore != null;
  const money = document.getElementById(roundScore ? 'v27-round-score-value' : 'v26-spin-money');
  const combo = comboCounter();
  const wallet = document.getElementById('v24-score-value');
  const fx = mergeEffects;
  if (reducedMotion() || !fx || !money || !combo || !wallet) {
    ui.v26PaidSpin = payout;
    return;
  }
  ui.v26SpinFlight = payout;
  if (roundScore) void flyV27RoundScore(payout, fx);
  else void flyV26Spin(payout, money, combo, wallet, fx);
}

async function flyV27RoundScore(payout, fx) {
  const quota = game.roulette.moneyQuota;
  const multiplier = comboText(payout.factor);
  const money = el('strong', { class: 'bignum v27-payout-score' });
  const wallet = el('strong', { class: 'bignum v27-payout-quota' });
  const factor = el('strong', { class: 'bignum v27-payout-factor' }, multiplier);
  const overlay = document.getElementById('v26-experience-transfer');
  overlay.replaceChildren(
    el('div', { class: 'v27-payout-cards' },
      el('div', { class: 'panel v26-wallet v26-transfer-wallet' }, el('span', { class: 'label' }, 'Квота'), wallet),
      el('div', { class: 'panel v26-wallet v26-transfer-wallet' }, el('span', { class: 'label' }, 'Счёт'), money),
      el('div', { class: 'panel v26-wallet v26-transfer-wallet' }, el('span', { class: 'label' }, 'Множитель'), factor)));
  const view = { balance: payout.base, paid: payout.scoreBefore, money, wallet };
  setWalletValue(money, view.balance);
  setWalletValue(wallet, Math.min(0, view.paid - quota));
  ui.v27PayoutView = view;
  overlay.hidden = false;
  const deposit = async score => {
    const paid = Math.min(score, quota);
    const amount = paid - view.paid;
    if (!amount) return;
    const style = 'gpt-money gpt-money-flight v26-spin-flight';
    await flyV26Label(fx, spinMoneyText(amount), amount < 0 ? style + ' negative' : style, money, wallet, 420, .65);
    if (fx.disposed) return;
    view.balance -= amount;
    await animateV26Quota(view.paid, paid, wallet, fx);
    if (fx.disposed) return;
    view.paid = paid;
    ui.v26QuotaRoll = null;
  };
  try {
    await fx.animate(overlay, [{ opacity: 0 }, { opacity: 1, offset: .5 }, { opacity: 1 }], 400, 'ease-out');
    if (fx.disposed) return;
    factor.style.visibility = 'hidden';
    await flyV26Label(fx, multiplier, 'gpt-combo v26-spin-flight v27-payout-multiplier',
      factor, money, payout.clutch ? 1120 : 460, 1.28);
    if (fx.disposed) return;
    factor.style.visibility = '';
    view.balance = payout.value;
    if (payout.factor !== 1) {
      await fx.animate(money, [{ transform: 'scale(1.2)' }, { transform: 'scale(1)' }], 300);
    }
    if (fx.disposed) return;
    await deposit(payout.rescue?.scoreBefore ?? game.roulette.moneyScore);
    if (payout.rescue && !fx.disposed) {
      await flyV26PiggyBank(payout.rescue, wallet, money, fx);
      if (fx.disposed) return;
      view.balance += payout.rescue.amount;
      await fx.animate(money, [{ transform: 'scale(1.15)' }, { transform: 'scale(1)' }], 220);
      if (!fx.disposed) await deposit(game.roulette.moneyScore);
    }
    if (!fx.disposed) {
      if (game.awaitingQuotaClick) {
        await fx.animate(overlay, [{ opacity: 1 }, { opacity: 1 }], 220, 'linear');
      } else {
        await fx.animate(overlay, [{ opacity: 1 }, { opacity: 1, offset: .55 }, { opacity: 0 }], 360, 'ease-in');
      }
    }
  } finally {
    if (!fx.disposed) {
      if (!game.awaitingQuotaClick) overlay.hidden = true;
      ui.v27PayoutView = null;
      ui.v26QuotaRoll = null;
      ui.v26SpinFlight = null;
      ui.v26PaidSpin = payout;
    }
  }
}

async function flyV26Spin(payout, money, combo, wallet, fx) {
  const clutch = payout.clutch && !payout.rescue && game.state !== STATE.Defeat;
  try {
    const total = spinMoneyText(payout.value);
    if (!payout.placementOnly) {
      const factor = comboText(payout.factor);
      await flyV26Label(fx, factor, 'gpt-combo v26-spin-flight', combo, money, clutch ? 970 : 440, 1.28);
      if (fx.disposed) return;
      money.replaceChildren(spinMoneyText(payout.base), el('span', { class: 'v26-spin-factor' }, ` ${factor}`));
      await fx.animate(money, [
        { transform: 'scale(1.13)', filter: 'brightness(1.55)' },
        { transform: 'scale(1)', filter: 'brightness(1)' },
      ], clutch ? 560 : 230);
      if (fx.disposed) return;
      money.textContent = total;
      await fx.animate(money, [{ transform: 'scale(1.19)' }, { transform: 'scale(1)' }], 220);
    }
    if (fx.disposed) return;
    money.style.opacity = '0';
    await flyV26Label(fx, total, `gpt-money gpt-money-flight v26-spin-flight${payout.value < 0 ? ' negative' : ''}`, money, wallet, 440, .65);
    if (fx.disposed) return;
    const finalScore = game.roulette.moneyScore;
    await animateV26Quota(payout.scoreBefore, payout.rescue?.scoreBefore ?? finalScore, wallet, fx);
    if (payout.rescue && !fx.disposed) {
      await flyV26PiggyBank(payout.rescue, money, wallet, fx);
      if (!fx.disposed) await animateV26Quota(payout.rescue.scoreBefore, finalScore, wallet, fx);
    }
  } finally {
    if (!fx.disposed) {
      ui.v26QuotaRoll = null;
      ui.v26SpinFlight = null;
      ui.v26PaidSpin = payout;
    }
  }
}

async function animateV26Quota(from, to, wallet, fx) {
  const duration = 620;
  const glow = to < game.roulette.moneyQuota ? '#ff798885' : '#a0ffb185';
  ui.v26QuotaRoll = { from, to, started: performance.now(), duration };
  await fx.animate(wallet.closest('.v26-wallet'), [
    { transform: 'scale(1.09)', boxShadow: `0 0 24px ${glow}` },
    { transform: 'scale(.98)', offset: .24 },
    { transform: 'scale(1)', boxShadow: '0 0 transparent' },
  ], duration, 'ease-out');
}

async function flyV26PiggyBank(rescue, from, wallet, fx) {
  const icon = data.items[rescue.id].pokerIcon;
  const rect = from.getBoundingClientRect();
  const bank = fx.node('v26-piggy-bank', icon);
  Object.assign(bank.style, { left: `${rect.left + rect.width / 2}px`, top: `${rect.top + rect.height / 2}px` });
  try {
    await fx.animate(bank, [
      { transform: 'translate(-50%, -50%) scale(.7)', opacity: 0 },
      { transform: 'translate(-50%, -50%) scale(1.12)', opacity: 1, offset: .35 },
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
    ], 460);
    if (fx.disposed) return;
    const halves = [-1, 1].map(side => el('span', { class: `v26-piggy-half${side < 0 ? ' left' : ''}` }, icon));
    bank.replaceChildren(...halves);
    await Promise.all(halves.map((half, index) => {
      const direction = index === 0 ? -1 : 1;
      return fx.animate(half, [
        { transform: 'translate(0,0)', opacity: 1 },
        { transform: `translate(${direction * 36}px, -12px) rotate(${direction * 24}deg)`, opacity: 1, offset: .5 },
        { transform: `translate(${direction * 58}px, 30px) rotate(${direction * 52}deg)`, opacity: 0 },
      ], 360, 'ease-out');
    }));
    if (!fx.disposed) {
      await flyV26Label(fx, `+${spinMoneyText(rescue.amount)}`, 'gpt-money gpt-money-flight v26-spin-flight', bank, wallet, 520, .65);
    }
  } finally { bank.remove(); }
}

function v26QuotaConcluded() {
  return !!game.v26 && !game.v29 && (game.awaitingQuotaClick || game.v26.quotaFailed);
}

function v26Settling() {
  const fx = ui.v26Settlement;
  return v26QuotaConcluded()
    && (ui.v26HouseFlight || fx?.round !== game.roundNumber
      || (fx.phase !== 'done' && (fx.phase !== 'choice' || fx.revealedEarned !== game.v26.earned)));
}

function updateV26Settlement() {
  if (!game.v26 || v26SpinPending() || ui.v26HouseFlight) return;
  const now = performance.now();
  if (ui.v26Settlement?.round !== game.roundNumber) {
    const previous = ui.v26Settlement;
    if (previous?.phase === 'done' && previous.round + 1 === game.roundNumber && game.state === STATE.ProgressBoard) {
      game.progressBoardContinue();
    }
    ui.v26Settlement = null;
    if (!v26QuotaConcluded()) return;
    const failed = game.v26.quotaFailed;
    const surplus = failed ? 0 : game.v26.roundXp;
    ui.v26Settlement = { round: game.roundNumber, phase: failed ? 'deficit' : 'celebrate', at: now,
      failed, surplus, score: game.roulette.moneyScore - game.roulette.moneyQuota, xp: game.v26.xp - surplus };
    if (!failed) {
      const rect = document.getElementById('screen').getBoundingClientRect();
      for (const fraction of [.22, .5, .78]) {
        mergeEffects?.particles(rect.left + rect.width * fraction, rect.top + rect.height * .35, false, 24);
      }
    }
  }
  if (!v26QuotaConcluded()) return;
  const fx = ui.v26Settlement;
  const motion = !reducedMotion();
  if (fx.phase === 'choice' && fx.revealedEarned !== game.v26.earned) {
    refillV26Jar();
    return;
  }
  if (fx.phase === 'deficit' && (!motion || now - fx.at >= 280)) {
    fx.phase = 'done';
  } else if ((fx.phase === 'celebrate' && (!motion || now - fx.at >= (game.roundScore == null ? 1100 : 520)))
    || (fx.phase === 'refill' && (!motion || now - fx.at >= 240))) {
    if (game.houseExperienceAvailable) flyV26Experience(fx);
    else fx.phase = 'done';
  } else if (fx.phase === 'impact' && (!motion || now - fx.at >= 220)) {
    fx.phase = game.v26.choices.length ? 'jar' : 'done'; fx.at = now;
  } else if (fx.phase === 'jar' && (!motion || now - fx.at >= 560)) {
    fx.phase = 'site'; fx.at = now;
  } else if (fx.phase === 'site' && (!motion || now - fx.at >= 450)) {
    fx.phase = 'choice'; fx.revealedEarned = game.v26.earned; fx.choiceCollapsed = false;
  }
  if (fx.phase === 'done' && !fx.failed) game.continueAfterQuota();
}

function v26IntroPending() {
  return !!game.v26 && (ui.v26RoundIntro || (
    game.state === STATE.Building && game.roundNumber !== ui.v26IntroRound &&
    (!reducedMotion() || !!tutorial?.specialRuleNote(game))
  ));
}

function v26SpecialDealPending() {
  return game.state === STATE.Building && game.tempDeckPacks && game.queueSrc === game.tempDeckPacks && v26IntroPending();
}

function renderV26RoundIntro() {
  if (!v26IntroPending() || ui.v26RoundIntro || !mergeEffects || mergeCopiesPending) return;
  const head = document.querySelector('#screen > .round-head');
  if (!head) return;
  const lineup = !reducedMotion() && v26SpecialDealPending() ? unique(game.deckDef(game.roundSettings?.tempDeck)?.settings ?? []) : [];
  const hand = lineup.length ? [game.nextItem, ...[...game.nextItems].reverse()].filter(Boolean) : [];
  ui.v26IntroRound = game.roundNumber;
  const overlay = el('div', { class: `v26-round-intro${lineup.length ? ' v26-intro-has-lineup' : ''}`, 'aria-hidden': 'true' });
  ui.v26RoundIntro = overlay;
  document.body.append(overlay);
  void playV26RoundIntro(overlay, head, mergeEffects, lineup, hand);
}

function dismissTutorialRoundRule() {
  const rule = ui.v26IntroRule;
  ui.v26IntroRule = null;
  rule?.finish();
}

async function playV26RoundIntro(overlay, head, fx, lineup, hand) {
  const motion = !reducedMotion();
  const parts = [
    { target: head.querySelector('.round-name'), kind: 'name', scale: 5.4, duration: 740 },
    { target: head.querySelector('.v26-round-rule'), kind: 'rule', scale: 2.85, duration: 930 },
    { target: document.getElementById('v24-score-value'), kind: 'quota', scale: 4.2, duration: 660 },
  ].filter(part => (motion || part.kind === 'rule') && part.target?.getBoundingClientRect().width);
  for (const { target } of parts) target.classList.add('v26-intro-hidden');
  try {
    for (const { target, kind, scale, duration } of parts) {
      if (fx.disposed) return;
      const bounds = target.getBoundingClientRect();
      const style = getComputedStyle(target);
      const x = bounds.left + bounds.width / 2, y = bounds.top + bounds.height / 2;
      const dx = innerWidth / 2 - x, dy = innerHeight / 2 - y;
      const size = Math.min(scale, innerWidth * .86 / bounds.width, innerHeight * .52 / bounds.height);
      const clone = target.cloneNode(true);
      clone.removeAttribute('id');
      clone.inert = true;
      clone.classList.remove('v26-intro-hidden');
      clone.classList.add('v26-intro-part', `v26-intro-${kind}`);
      Object.assign(clone.style, { left: `${x}px`, top: `${y}px`, width: `${bounds.width}px`, color: style.color, font: style.font });
      clone.style.setProperty('--ui', style.getPropertyValue('--ui'));
      overlay.append(clone);
      const position = (left, top, zoom) => `translate(${left}px, ${top}px) translate(-50%, -50%) scale(${zoom})`;
      const start = { transform: position(dx, dy, size * .82), opacity: 0 };
      const centered = { transform: position(dx, dy, size), opacity: 1 };
      const end = { transform: position(0, 0, 1), opacity: 1 };
      if (kind === 'rule' && tutorial?.specialRuleNote(game)) {
        if (motion) await fx.animate(clone, [start, centered], duration * .19, 'ease-out');
        else Object.assign(clone.style, centered);
        if (fx.disposed) return;
        overlay.removeAttribute('aria-hidden');
        clone.inert = false;
        await new Promise(finish => { ui.v26IntroRule = { target: clone, finish }; });
        if (fx.disposed) return;
        clone.inert = true;
        overlay.setAttribute('aria-hidden', 'true');
        if (motion) await fx.animate(clone, [centered, end], duration * .36, 'ease-in-out');
      } else {
        await fx.animate(clone, [start, { ...centered, offset: .19 }, { ...centered, offset: .64 }, end], duration, 'ease-in-out');
      }
      target.classList.remove('v26-intro-hidden');
      clone.remove();
    }
    if (lineup.length && !fx.disposed) await playV26SpecialDeal(overlay, fx, lineup, hand);
    await fx.animate(overlay, [{ opacity: 1 }, { opacity: 0 }], 150);
  } finally {
    for (const { target } of parts) target.classList.remove('v26-intro-hidden');
    overlay.remove();
    if (ui.v26RoundIntro === overlay) {
      ui.v26RoundIntro = null;
      ui.screenSig = '';
    }
  }
}

async function playV26SpecialDeal(overlay, fx, lineup, hand) {
  const cards = lineup.map(id => el('div', { class: 'v26-intro-card' }, spriteImg(id), el('b', {}, nm(id))));
  const row = el('div', { class: 'v26-intro-lineup' }, cards);
  overlay.append(row);
  await fx.animate(row, [
    { opacity: 0, transform: 'translateY(16px) scale(.91)' },
    { opacity: 1, transform: 'translateY(0) scale(1)', offset: .24 },
    { opacity: 1, transform: 'translateY(0) scale(1)' },
  ], 1150);
  if (fx.disposed) return;

  const onScreen = node => {
    const r = node?.getBoundingClientRect();
    return r?.width && r.height && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
  };
  let deck = document.getElementById('round-deck-target');
  const queue = hand.map(it => document.querySelector(`.qb[data-queue-item="${it.uid}"]`));
  const compact = !onScreen(deck) || !queue.every(onScreen);
  const incoming = compact ? hand.map(it => el('span', { class: 'qb queue-incoming' }, portrait(it))) : queue;
  for (const slot of incoming) slot.classList.add('queue-incoming');
  if (compact) {
    deck = el('span', { class: 'v26-intro-receiver' }, deckLabels().round);
    overlay.append(el('div', { class: 'v26-intro-stops' }, deck,
      incoming.length ? el('div', { class: 'v26-intro-hand' }, el('span', {}, 'Очередь'), el('div', { class: 'row' }, incoming)) : null));
  }
  overlay.classList.add('v26-intro-dealing');
  try {
    await Promise.all(cards.map((card, i) => flyV26IntroCard(fx, card, deck, i * 70)));
    row.remove();
    if (fx.disposed) return;
    (deck.closest('.deck-panel') ?? deck).classList.add('landed');

    const origin = deck.getBoundingClientRect();
    const size = Math.max(28, Math.min(42, origin.height));
    await Promise.all(hand.map(async (it, i) => {
      const card = el('img', { class: 'v26-intro-drawn', src: spriteOf(it.settings), alt: '' });
      Object.assign(card.style, {
        left: `${origin.left + (origin.width - size) / 2}px`, top: `${origin.top + (origin.height - size) / 2}px`,
        width: `${size}px`, height: `${size}px`,
      });
      overlay.append(card);
      await flyV26IntroCard(fx, card, incoming[i], i * 80);
      card.remove();
      incoming[i].classList.remove('queue-incoming');
      incoming[i].classList.add('landed');
    }));
  } finally {
    for (const slot of incoming) slot.classList.remove('queue-incoming');
  }
}

function flyV26IntroCard(fx, card, target, delay) {
  const from = card.getBoundingClientRect(), to = target.getBoundingClientRect();
  const dx = to.left - from.left + (to.width - from.width) / 2;
  const dy = to.top - from.top + (to.height - from.height) / 2;
  const zoom = Math.min(1.3, to.width / from.width, to.height / from.height);
  const duration = 490 + delay, hold = delay / duration;
  const start = { transform: 'translate(0,0)', opacity: card.classList.contains('v26-intro-drawn') ? 0 : 1 };
  return fx.animate(card, [start, { ...start, offset: hold },
    { transform: `translate(${dx * .5}px, ${dy * .5 - 24}px) scale(${(1 + zoom) / 2})`, opacity: 1, offset: (1 + hold) / 2 },
    { transform: `translate(${dx}px, ${dy}px) scale(${zoom})`, opacity: 0 },
  ], duration, 'ease-in-out');
}

function refillV26Jar() {
  const fx = ui.v26Settlement;
  fx.phase = 'refill';
  fx.at = performance.now();
  fx.xp = 0;
}

function pickV26House(house, card) {
  if (v26Settling()) return;
  const coord = game.v26.slot?.coord;
  const cell = ui.cells.get(coord)?.el;
  const art = card.querySelector('.card-art > img');
  const from = art?.getBoundingClientRect();
  if (!game.chooseExperienceHouse(house.id)) return;
  document.getElementById('v26-house-choice').close();
  const to = cell?.querySelector('.tile')?.getBoundingClientRect();
  pin(null);
  clearHover();
  if (reducedMotion() || !art?.naturalWidth || !from?.width || !from.height || !to?.width || !to.height) {
    refillV26Jar();
    render();
    return;
  }
  const sprite = el('img', { class: 'v26-house-flight', src: art.currentSrc, alt: '', 'aria-hidden': 'true' });
  Object.assign(sprite.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
  document.body.append(sprite);
  const dx = to.left + (to.width - from.width) / 2 - from.left;
  const dy = to.top + (to.height - from.height) / 2 - from.top;
  const scale = Math.min(to.width / from.width, to.height / from.height) * .9;
  const animation = sprite.animate([
    { transform: 'translate(0, 0) scale(1)' },
    { transform: `translate(${dx * .5}px, ${dy * .5 - 24}px) scale(${(1 + scale) / 2})`, offset: .5 },
    { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
  ], { duration: 480, easing: 'cubic-bezier(.36,.1,.35,1)', fill: 'both' });
  const flight = { coord, animation };
  ui.v26HouseFlight = flight;
  cell.classList.add('v26-house-arriving');
  animation.oncancel = () => sprite.remove();
  animation.onfinish = () => {
    sprite.remove();
    if (ui.v26HouseFlight !== flight) return;
    ui.v26HouseFlight = null;
    cell.classList.remove('v26-house-arriving');
    flashCell(coord, 'v26-house-landed');
    refillV26Jar();
    render();
  };
  render();
}

function flyV26Experience(fx) {
  fx.phase = 'transfer';
  const available = game.v26.choices.length ? Math.max(0, game.houseExperienceTarget() - fx.xp) : fx.score;
  const transfer = Math.min(fx.score, available);
  const finalScore = fx.score - transfer, finalXp = fx.xp + transfer;
  const finish = () => {
    fx.score = finalScore;
    fx.xp = finalXp;
    fx.phase = 'impact';
    fx.at = performance.now();
  };
  const effects = mergeEffects;
  const from = document.getElementById('v26-transfer-score')?.getBoundingClientRect();
  const mouth = document.querySelector('#v26-experience-transfer .v26-xp-mouth');
  const to = mouth?.getBoundingClientRect();
  if (!transfer || reducedMotion() || !effects || !from?.width || !to?.width) { finish(); return; }
  const jar = mouth.closest('.v26-xp-jar');
  const x = from.left + from.width / 2, y = from.top + from.height / 2;
  const dx = to.left + to.width / 2 - x, dy = to.top + to.height / 2 - y;
  const count = Math.max(1, Math.min(Math.floor(transfer), 6));
  let pending = count;
  for (let i = 0; i < count; i++) {
    const amount = (i === count - 1 ? transfer : Math.floor(transfer * (i + 1) / count)) - Math.floor(transfer * i / count);
    effects.later(i * 65, async () => {
      if (ui.v26Settlement !== fx || fx.phase !== 'transfer') return;
      const note = effects.node('v26-xp-bill', '$');
      Object.assign(note.style, { left: `${x}px`, top: `${y}px` });
      await effects.animate(note, [
        { transform: `translate(-50%, -50%) rotate(${(i % 3 - 1) * 11}deg)` },
        { transform: `translate(calc(-50% + ${dx * .55}px), calc(-50% + ${dy * .38 - 42}px)) rotate(${(i % 3 - 1) * -18}deg)`, offset: .55 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy - 14}px)) scale(.68)`, offset: .82 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 18}px)) scale(.5)`, opacity: 0 },
      ], 550);
      note.remove();
      if (ui.v26Settlement !== fx || fx.phase !== 'transfer') return;
      fx.score -= amount;
      fx.xp += amount;
      fx.jarShake?.cancel();
      fx.jarShake = jar.animate([
        { transform: 'translateX(0) rotate(0)' },
        { transform: 'translateX(-2px) rotate(-5deg)', offset: .16 },
        { transform: 'translateX(2px) rotate(4deg)', offset: .37 },
        { transform: 'translateX(-1px) rotate(-2deg)', offset: .63 },
        { transform: 'translateX(0) rotate(0)' },
      ], { duration: 220, easing: 'ease-out' });
      if (--pending === 0) finish();
    });
  }
}

function renderV26SettlementHud() {
  const fx = ui.v26Settlement;
  const center = document.getElementById('v26-experience-transfer');
  if (!center || ui.v27PayoutView) return;
  const roundPayout = game.roundScore != null;
  const visible = game.state !== STATE.Defeat && game.awaitingQuotaClick && fx && (roundPayout || fx.surplus > 0)
    && ['celebrate', 'refill', 'transfer', 'impact', 'jar'].includes(fx.phase);
  if (!visible) { center.hidden = true; return; }
  if (center.hidden || !center.querySelector('.v26-house-xp')) {
    const payoutScore = roundPayout ? center.querySelector('.v27-payout-score') : null;
    const score = payoutScore ?? el('strong', { class: 'bignum', 'aria-label': 'Счёт' });
    score.id = 'v26-transfer-score';
    const scorePanel = payoutScore?.closest('.v26-wallet') ?? el('div', { class: 'panel v26-wallet v26-transfer-wallet' },
      el('span', { class: 'label' }, 'Счёт'), score);
    const jar = houseExperiencePanel(game);
    const title = el('strong', { class: 'v26-transfer-title', role: 'status' }, roundPayout ? 'Квота закрыта' : 'Квота закрыта!');
    if (roundPayout) {
      center.replaceChildren(el('div', { class: 'v27-payout-cards' }, title, scorePanel, jar));
    } else {
      center.replaceChildren(el('div', { class: 'v26-transfer-card' }, title,
        el('div', { class: 'v26-transfer-pair' }, scorePanel, jar)));
    }
    center.hidden = false;
  }
  setWalletValue(document.getElementById('v26-transfer-score'), fx.score);
  paintExperienceJar(center.querySelector('.v26-house-xp'), fx.xp, game.houseExperienceTarget());
}

function drainFx() {
  const q = game.roulette.fxQueue;
  if (game.v24) {
    const score = v26SpinPending() ? game.v26.spinPayout.scoreBefore : game.roulette.moneyScore;
    mergeEffects?.accept(game.roundNumber, score, q);
  }
  if (!q.length) return;
  // за кадр — последние 60 событий, но превращения (комбо, прокачка) и пары цвета — все: при многих срабатываниях
  // ранние превращения иначе терялись (искры только у одного из двух комбо)
  const all = q.splice(0, q.length);
  for (const coord of new Set(all.filter(e => e.t === 'v25HousePulse').map(e => e.coord))) {
    if (coord !== ui.v26HouseFlight?.coord) flashCell(coord, 'v25-glow');
  }
  const keep = new Set(all.slice(-60));
  const fxOn = mechFxOn();
  const batch = all.filter((e) => keep.has(e) || isCharacterTagGain(e) || e.t === 'v24Combo' || e.t === 'swap' || e.t === 'pair' || e.t === 'mergeStopCopy'
    || (e.t === 'toQueue' && e.queueIndex != null)
    || (mergeEffects && e.value && ['cell', 'score'].includes(e.t)) || (fxOn && MECHANIC_FLIGHTS.has(e.t) && fxFrom(e) != null)
    || (game.poker && e.t.startsWith('poker')));
  mechFx.pairs = new Set(); // пара приходит дважды (из каждой клетки) — бегунок один
  let houseFlightIndex = 0;
  for (const e of batch) {
    if (pokerPresentation?.accept(e)) continue;
    if (isCharacterTagGain(e)) { showCharacterTagGain(e); continue; }
    if (fxOn && mechFx(e)) continue;
    if (game.v24) {
      if (e.t === 'v24Combo') { flyV24Combo(e); continue; }
      if (e.t === 'v24Payout') continue;
      if (e.t === 'v26SpinMoney') { void mergeEffects?.popup(e.value, e.coord); continue; }
      if ((e.t === 'cell' || e.t === 'score') && e.value) { flashCell(e.coord ?? e.item?.parent?.coord); continue; }
    }
    if (mergeEffects) {
      if (!game.v25 && e.t === 'swap' && e.combo) void mergeEffects.combo(e.coord, e.pokerCombo || 1);
      if (e.value && ['cell', 'score'].includes(e.t)) {
        void mergeEffects.popup(e.value, e.coord ?? e.item?.parent?.coord);
        flashCell(e.coord ?? e.item?.parent?.coord);
        continue;
      }
    }
    switch (e.t) {
      case 'mergeStopCopy': void flyStopCopy(e); break;
      case 'mergeHousePlace': flyBoughtHouse(e, houseFlightIndex++); break;
      case 'cell':
        flashCell(e.coord);
        if (e.value) floatAt(e.coord, `${e.value > 0 ? '+' : ''}${e.value}`, e.value < 0 ? 'neg' : '');
        break;
      case 'buff': if (e.value) floatAt(e.coord, `${e.value > 0 ? '+' : ''}${e.value}${e.money ? '$' : ''}`, e.value < 0 ? 'neg' : 'buff'); if (e.from?.parent) flashCell(e.from.parent.coord); break;
      case 'score': if (e.item?.parent && e.value) { floatAt(e.item.parent.coord, `${e.value > 0 ? '+' : '−'}${Math.abs(e.value)}`, e.value < 0 ? 'neg' : ''); flashCell(e.item.parent.coord, e.value < 0 ? 'hit' : 'flash'); } break;
      case 'ticket': if (e.item?.parent && e.value) floatAt(e.item.parent.coord, `${e.value > 0 ? '+' : ''}${e.value} бил.`, 'tk'); break;
      case 'shot': flashCell(e.coord, 'hit'); break;
      // Мерж v18: бонусная клетка появилась или сработала
      case 'bonus': { const b = game.bonusDefinition?.(game.roulette.cells.get(e.coord))||BONUS_CELLS[e.kind]; if (e.text) floatAt(e.coord, e.text, b && !b.pos ? 'neg' : ''); flashCell(e.coord, b && !b.pos ? 'hit' : 'flash'); break; }
      case 'swap': {
        if (!e.combo) { flashCell(e.coord, 'hit'); break; }
        // класс не «combo»: так называются строки комбинаций в подсказке (.combo img — мелкие иконки), портрет в клетке сжимался
        const d = ui.cells.get(e.coord), show = () => { flashCell(e.coord, 'combo-hit'); sparks(e.coord); };
        // в клетку ещё летит портрет из очереди (выстрел) — вспышка и искры по его прилёту
        if (d?.el.classList.contains('incoming')) d.afterLand = show; else show();
        break;
      }
      case 'spawn': case 'paint': case 'tag': case 'place': flashCell(e.coord ?? e.item?.parent?.coord, 'hit'); break;
      case 'react': case 'activate': if (e.item?.parent) flashCell(e.item.parent.coord); break;
      case 'pair': flashCell(e.a, 'pairflash'); flashCell(e.b, 'pairflash'); break;
      case 'draw': if (!v26SpecialDealPending()) pileFly(e); break;
      case 'undraw': case 'toDeck': case 'toQueue': pileFly(e); break;
      case 'die': dieFx(e); break;
      case 'enemyKill': if (e.coord != null) floatAt(e.coord, `🎯 ${e.killed}/${e.need}`, e.killed >= e.need ? 'buff' : 'tk'); ui.screenSig = ''; ui.sideSig = ''; break;
      case 'enemyPenalty': ui.bonusBanner = { text: `Враги не убиты: −$${big(e.value)}`, until: performance.now() + 2600, bad: true }; ui.screenSig = ''; break;
      case 'colorBonus': ui.bonusBanner = { text: `Пары по цвету: +${big(e.value)}`, until: performance.now() + 2600 }; ui.screenSig = ''; break;
      default: break;
    }
  }
}

// ---- экран в центре ----
const rouletteTable = createRouletteTable(el, reducedMotion, () => {
  ui.screenSig = '';
  clearHover();
  pin(null);
});
function rouletteAiming() { return rouletteTable.aiming; }
function rouletteClick(e) {
  if (!game?.rouletteBoss || game.state !== STATE.Building || v26IntroPending() || v26SpinPending() || ui.shotMerge || ui.packOpening) return;
  rouletteTable.shoot(game,e,ui.cells);
}

function renderScreen() {
  if (ui.v26RoundIntro || ui.shotMerge) return;
  if (mergeCopiesPending) { document.getElementById('screen').replaceChildren(); ui.screenSig = ''; return; }
  if (game.poker && [STATE.Building, STATE.Running].includes(game.state) && !game.awaitingQuotaClick) { renderPokerTurn(); return; }
  const g = game;
  const r = g.roulette;
  const pendingSpin = v26SpinPending() ? g.v26.spinPayout : null;
  const houseReward = visibleV29HouseReward();
  const spinAmount = pendingSpin?.base ?? g.v26?.spinMoney;
  const run = r.runners[0];
  const line = g.reactionLine && g.clock - g.reactionLine.at < 4 ? g.reactionLine : null;
  const banner = ui.bonusBanner && ui.bonusBanner.until > performance.now() ? ui.bonusBanner : null;
  const settlementPhase = ui.v26Settlement?.phase;
  const settlementView = ['celebrate', 'refill', 'transfer', 'impact'].includes(settlementPhase) ? 'payment' : settlementPhase;
  const gun = g.state === STATE.Building ? g.rouletteBoss?.gun : null;
  const sig = [gun && !v26IntroPending() && gun.id, gun?.ammo.length, gun?.result, banner?.text, g.state, g.roundNumber, g.nextItems.length, run ? Math.floor((run.runLength - run.passed) * 4) : 0, g.allowedToRun, g.canStartInertia(), g.awaitingQuotaClick, g.nextItem?.uid, g.nextItems.length, line?.at, g.requiredToKill, g.bullets, g.upgradeChoice?.from.uid, g.enemy?.killed, g.enemy?.penalized, g.emptyShots, g.v26?.earned, g.v26 ? r.moneyQuota : '', settlementView, ui.v26HouseFlight?.coord, !!pendingSpin, g.v29HouseReward?.uid, houseReward?.uid].join('|');
  if (sig === ui.screenSig || (pendingSpin && ui.v26SpinFlight === pendingSpin)) {
    if (!pendingSpin && g.state === STATE.Running && g.v26) {
      const money = document.getElementById('v26-spin-money');
      const amount = spinMoneyText(spinAmount);
      if (money && money.textContent !== amount) money.textContent = amount;
    }
    return;
  }
  ui.screenSig = sig;
  const screen = document.getElementById('screen');
  if (g.v29HouseReward && !houseReward && !pendingSpin && !v26IntroPending()) {
    screen.replaceChildren();
    return;
  }
  if (houseReward) {
    screen.replaceChildren(el('section', { class: 'v29-house-placement' },
      el('strong', { role: 'status' }, nm(houseReward.id)),
      portrait(houseReward),
      el('div', { class: 'desc', html: renderDesc(houseReward, null, { previewHouse: true }) }),
      el('b', {}, 'Выберите свободный слот')));
    document.querySelector('.v29-reward-slot')?.focus({ preventScroll: true });
    return;
  }
  const spinMoney = () => el('div', { class: `v26-spin-bank${pendingSpin?.clutch && !pendingSpin.rescue && g.state !== STATE.Defeat ? ' clutch' : ''}` },
    el('span', { class: 'v26-spin-label' }, 'За крутку'),
    el('strong', { id: 'v26-spin-money', class: spinAmount < 0 ? 'negative' : '', role: pendingSpin ? 'status' : null },
      spinMoneyText(spinAmount)));
  const special = isSpecialRound();
  const roundName = g.v29 && !special ? `Квота этапа ${Math.floor(g.roundNumber / 2) + 1}`
    : g.enemy ? 'Раунд-враг' : g.location ? g.location.title : roundTitle(g.roundSettings);
  const v26RoundName = g.v26 && !g.v29 ? `Раунд ${g.roundNumber + 1} из ${g.playtestRoundLimit()}. ${roundName}` : null;
  const roundHead = () => {
    const rules = [
      special && (!gun || v26IntroPending()) ? roundInfo(true, false) : null,
      enemyLine(g),
      g.location ? el('div', { class: 'roundinfo loc-desc' }, g.location.desc) : null,
    ].filter(Boolean);
    return el('div', {
      class: `round-head${special || g.location?.special ? ' special' : ''}${g.enemy ? ' enemy' : ''}${g.location ? ' location' : ''}`,
    },
    el('button', { type: 'button', class: 'round-name', 'aria-haspopup': 'dialog', 'aria-controls': roundBoard.id,
      title: [v26RoundName, 'Открыть табло раундов'].filter(Boolean).join('\n'), onclick: openRoundBoard }, roundName),
    g.v29 && !special ? el('span', { class: 'v29-spin-counter' }, `Крутка ${Math.min(g.ballsTotal, g.curRoundStat().balls.length + (g.state === STATE.Drafting ? 0 : 1))} из ${g.ballsTotal}`) : null,
    g.v26 && rules.length ? el('div', { class: 'v26-round-rule' }, rules) : rules);
  };
  if (pendingSpin) {
    if (g.roundScore == null) screen.replaceChildren(roundHead(), el('div', { class: 'mid' }, spinMoney()));
    else screen.replaceChildren(roundHead());
    return;
  }
  const kids = [roundHead()];
  const mid = el('div', { class: 'mid' });
  if (banner) mid.append(el('div', { class: `pairbanner${banner.bad ? ' bad' : ''}` }, banner.text));
  // queueLayout: на стройке экран отдан подсказке стреляющего — реплики ведущего не показываются
  if (line && !(data.meta.engine?.queueLayout && g.state === STATE.Building)) {
    const t = [line.host && ['Ведущий', line.host], line.people && ['Зал', line.people], line.assistant && ['Ассистентка', line.assistant]].filter(Boolean)[0];
    if (t) mid.append(el('div', { class: 'host' }, el('b', {}, `${t[0]}: `), t[1]));
  }
  let bottom = null;
  switch (g.state) {
    case STATE.Building: {
      const next = g.nextItem;
      const hidden = g.nextItems.length;
      // правило queueLayout (Мерж v13, v14): очередь — слева вместо патронов, по центру — подсказка того, кем стреляем
      if (data.meta.engine?.queueLayout) mid.append(next ? el('div', { class: 'center-card' }, el('div', { class: 'label' }, 'Стреляем'), ...hoverCardContent(next, null, { queue: 1 }).filter(Boolean))
        : g.canLoadEmptyShot() ? el('div', { class: 'empty-shots' }, el('b', {}, 'Пустой патрон'), el('div', {}, 'Выстрели в персонажа, чтобы взять его в очередь.'))
        : g.emptyShots && !g.allowedToRun ? el('div', { class: 'empty-shots' }, el('b', {}, deckLabels().empty), el('div', {}, `Все выстрелы обязательны (${g.bullets}). Стреляйте только в персонажей: застреленный удаляется, на его месте встаёт Силуэт.`))
        : el('span', { class: 'faint' }, 'очередь пуста'));
      else mid.append(el('div', { class: 'label' }, 'Следующий на трек'),
        el('div', { class: 'queue' },
          next ? el('div', { class: 'q first big', style: `--c:${cssColor(colorOf(next))}`, ...hov(next, null, { queue: 1 }) },
            spriteOf(next.settings) ? el('img', { src: spriteOf(next.settings), alt: nm(next.id) }) : el('span', { class: 'mono-name' }, nm(next.id))) : el('span', { class: 'faint' }, 'очередь пуста'),
          // правило showQueue (Мерж v11.2): вся очередь видна сразу — в порядке выстрелов (стек: следующий — последний)
          data.meta.engine?.showQueue
            ? [...g.nextItems].reverse().map((it) => el('div', { class: 'q', style: `--c:${cssColor(colorOf(it))}`, ...hov(it, null, { queue: 1 }) },
              spriteOf(it.settings) ? el('img', { src: spriteOf(it.settings), alt: nm(it.id) }) : el('span', { class: 'mono-name' }, nm(it.id).slice(0, 3))))
            : Array.from({ length: hidden }, () => el('div', { class: 'q back', title: 'Скрыт до выстрела' }, '?')),
          hidden && !data.meta.engine?.showQueue ? el('span', { class: 'qcount' }, `ещё ${hidden}`) : null),
        next ? el('div', { class: 'qname' }, nm(next.id), el('span', { class: 'mono' }, ` $${fmt(next.moneyValue)}`)) : null);
      bottom = el('div', { class: 'row', style: 'justify-content:center' },
        el('button', { class: `press go${data.meta.engine?.queueLayout ? ' pill' : ''}`, disabled: !g.allowedToRun, onclick: mainAction, title: g.allowedToRun ? 'Пуск шара' : `Сначала ${g.maxBullets - g.minToRunBullets === 1 ? 'обязательный выстрел' : `${g.maxBullets - g.minToRunBullets} обязательных выстрела`}` }, g.allowedToRun ? 'ПУСК' : `${g.emptyShots ? g.bullets : Math.max(0, g.bullets - g.minToRunBullets)} выстр.`));
      break;
    }
    case STATE.Running:
      if (g.rouletteBoss) mid.append(el('div', { class:'center-card rr-preview', hidden:true }));
      if (g.v26 && g.roundScore == null) mid.append(spinMoney());
      if (run) mid.append(el('div', { class: 'mono muted' }, `осталось ${Math.ceil(Math.max(0, run.runLength - run.passed))} кл.`));
      if (g.allowManualBallStop) {
        bottom = el('div', { class: 'row', style: 'justify-content:center' }, el('button', { class: 'press', disabled: !g.canStartInertia(), onclick: mainAction }, 'ЖМИ'));
      }
      break;
    case STATE.RewardingArtefacts: break;
    case STATE.Bumper:
      bottom = el('button', { class: 'btn primary', onclick: mainAction }, 'К табло раундов');
      break;
    case STATE.ProgressBoard:
      if (!g.v26) mid.append(el('div', { class: 'muted' }, data.meta.engine?.resetScoreOnRound
        ? `Следующая квота: ${big(r.moneyQuota)}. Очки сверх квоты сгорели, раунд начинается с нуля.` : `Следующая квота: ${big(r.moneyQuota)}. Перенос сверх квоты: ${big(r.moneyScore)}.`));
      bottom = el('button', { class: 'btn primary', onclick: mainAction }, g.roundRules().length || data.meta.engine?.freeFirstKill ? 'В магазин' : 'В зал: обязательный выстрел');
      break;
    case STATE.Shopping:
      bottom = null;
      break;
    case STATE.Defeat: case STATE.Victory:
      if (tutorial?.canRetry(g)) break;
      mid.append(el('div', {}, g.endReason));
      bottom = el('button', { class: 'btn primary danger', onclick: mainAction }, 'Новый забег');
      break;
    default: break;
  }
  if (gun && !v26IntroPending()) {
    mid.replaceChildren(rouletteTable.table(g, gun, bottom.lastChild, mid.firstElementChild, item => el('img', {
      src: spriteOf(item.settings), alt: nm(item.id),
    })));
    bottom = null;
  }
  kids.push(mid, bottom || el('div'));
  // прокачка с выбором (Мерж v11): игра на паузе, на экране — три варианта яруса
  if (g.upgradeChoice) { screen.replaceChildren(upgradeChoiceView(g.upgradeChoice)); return; }
  if (ui.v26HouseFlight) { screen.replaceChildren(); return; }
  if (v26Settling()) {
    const showClearance = g.state !== STATE.Defeat && g.awaitingQuotaClick && !ui.v26Settlement?.surplus;
    screen.replaceChildren(roundHead(), el('div', { class: 'quota-done v26-settlement' },
      showClearance ? el('b', { role: 'status' }, 'Квота закрыта!') : null));
    return;
  }
  if (g.v26?.choices.length) {
    screen.replaceChildren();
    return;
  }
  if (g.awaitingQuotaClick && g.state !== STATE.Defeat) {
    screen.replaceChildren(el('div', { class: 'quota-done' }, el('b', {}, 'Квота закрыта!'),
      el('button', { class: 'btn primary big', onclick: mainAction }, 'Перейти к квотам')));
    return;
  }
  screen.replaceChildren(...kids);
}

function setV26HouseChoiceCollapsed(collapsed) {
  const fx = ui.v26Settlement;
  if (fx?.phase !== 'choice' || v26Settling()) return;
  fx.choiceCollapsed = collapsed;
  renderV26HouseChoice();
  if (collapsed) {
    if (usesV26Visuals()) ui.cells.get(game.v26.slot?.coord)?.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    document.getElementById('v26-choice-expand').focus({ preventScroll: true });
  }
}

function clearV26HousePreview() {
  for (const cell of ui.v26HousePreview?.marked ?? []) {
    cell.classList.remove('v26-house-target', 'v26-house-source');
  }
  ui.v26HousePreview = null;
}

function renderV26HousePreview(house, collapsed) {
  const slot = game.v26.slot?.coord;
  if (slot == null) return;
  if (ui.v26HousePreview?.house === house && ui.v26HousePreview.collapsed === collapsed) return;
  clearV26HousePreview();
  const { targets, sources } = mechLinks(game, house.settings.mechanics, slot, null, house.settings);
  const marked = [];
  ui.v26HousePreview = { house, collapsed, marked };
  const targetSet = new Set(targets), sourceSet = new Set(sources);
  const kind = coord => coord === slot ? 'site' : targetSet.has(coord) ? 'target' : sourceSet.has(coord) ? 'source' : '';
  const options = document.getElementById('v26-choice-options');
  for (const button of options.children) button.setAttribute('aria-pressed', String(Number(button.dataset.uid) === house.uid));

  const details = [
    targets.length ? `Возможные цели: ${targets.length}` : '',
    sources.length ? `Запускают или учитываются: ${sources.length}` : '',
  ].filter(Boolean);
  const scoped = house.settings.mechanics.some(m => m.condition_tag || m.bonus_target_type ||
    ['Card', 'Road', 'House', 'NotRoad'].includes(m.target_type) ||
    ['ItemPlaced', 'ItemRemoved', 'BallPass', 'ItemActivated'].includes(m.activator_type));
  const summary = details.join(' · ') || (scoped ? 'Сейчас подходящих целей на поле нет' : 'Эффект без привязки к клеткам');
  document.getElementById('v26-choice-preview-name').textContent = nm(house.id);
  document.getElementById('v26-choice-preview-summary').textContent = summary;
  document.getElementById('v26-choice-field-summary').textContent = summary;

  if (collapsed) {
    for (const coord of [...targets, ...sources]) {
      const cell = ui.cells.get(coord)?.el;
      if (!cell) continue;
      cell.classList.add(`v26-house-${kind(coord)}`);
      marked.push(cell);
    }
    return;
  }
  const map = document.getElementById('v26-choice-preview-map');
  map.replaceChildren(...[...game.roulette.cells.values()].map(cell => {
    const role = kind(cell.coord);
    const sprite = role === 'site' ? spriteOf(house.settings) : role && spriteOf(cell.mainItem?.settings);
    return el('span', { class: `v26-choice-map-cell ${cell.onRoad ? 'road' : ''} ${role}`,
      style: `grid-area:${KY(cell.coord)} / ${KX(cell.coord)}`,
      title: role === 'site' ? 'Место домика' : role && cell.mainItem ? nm(cell.mainItem.id) : null },
    sprite ? el('img', { src: sprite, alt: '' }) : null);
  }));
}

function selectV26HousePreview(house) {
  ui.v26HousePreviewOption = house;
  renderV26HousePreview(house, ui.v26Settlement.choiceCollapsed);
}

function renderV26HouseChoice() {
  const dialog = document.getElementById('v26-house-choice');
  const pill = document.getElementById('v26-house-choice-pill');
  const choices = game.v26?.choices;
  if (!choices?.length || v26Settling() || mergeCopiesPending || game.upgradeChoice) {
    pill.hidden = true;
    if (dialog.open) dialog.close();
    ui.v26HouseChoiceOptions = null;
    ui.v26HousePreviewOption = null;
    clearV26HousePreview();
    return;
  }
  const fx = ui.v26Settlement;
  const previewEnabled = usesV26Visuals();
  pill.hidden = !fx.choiceCollapsed;
  if (fx.choiceCollapsed) {
    if (dialog.open) dialog.close();
    if (previewEnabled) renderV26HousePreview(ui.v26HousePreviewOption ?? choices[0], true);
    return;
  }
  if (dialog.open) return;
  pin(null);
  clearHover();
  if (ui.v26HouseChoiceOptions !== choices) {
    ui.v26HouseChoiceOptions = choices;
    ui.v26HousePreviewOption = choices[0];
    document.getElementById('v26-choice-preview').hidden = !previewEnabled;
    document.getElementById('v26-choice-field-preview').hidden = !previewEnabled;
    document.getElementById('v26-choice-options').replaceChildren(...(previewEnabled ? choices.map(house => el('button', {
      class: 'btn small', type: 'button', 'data-uid': house.uid, 'aria-pressed': 'false',
      onfocus: () => selectV26HousePreview(house), onmouseenter: () => selectV26HousePreview(house),
      onclick: () => selectV26HousePreview(house),
    }, nm(house.id))) : []));
    const pending = dialog.querySelector('.v26-choice-score');
    pending.hidden = fx.score <= 0;
    pending.textContent = `Сверх квоты: $${big(fx.score)}`;
    dialog.querySelector('.v26-choice-cards').replaceChildren(...choices.map(house => {
      const card = itemCard(house, {
        previewHouse: true,
        footer: el('div', { class: 'v25-upgrade' }, `Ур. ${house.houseLevel}`),
        onclick: e => pickV26House(house, e.currentTarget),
      });
      if (!previewEnabled) return card;
      card.addEventListener('mouseenter', () => selectV26HousePreview(house));
      card.addEventListener('focus', () => selectV26HousePreview(house));
      return el('div', { class: 'v26-choice-option' }, card,
        el('button', { type: 'button', class: 'btn small', 'aria-label': `Показать на поле: ${nm(house.id)}`,
          onclick: () => { selectV26HousePreview(house); setV26HouseChoiceCollapsed(true); } }, 'Показать на поле'));
    }));
  }
  dialog.showModal();
  if (previewEnabled) renderV26HousePreview(ui.v26HousePreviewOption ?? choices[0], false);
}

function renderPokerTurn() {
  const g = game, p = g.poker, run = g.roulette.runners[0];
  const screen = document.getElementById('screen'), spinKey = `${g.roundNumber}:${p.stage}`;
  // Keep the loading animation mounted while only the ball's distance changes.
  if (p.phase === 'spin' && screen.firstElementChild?.dataset.pokerSpin === spinKey) {
    const counter = screen.querySelector('.poker-count'), text = `${Math.ceil(run?.runRemained || 0)} кл.`;
    if (counter.textContent !== text) counter.textContent = text;
    return;
  }
  const sig = [g.roundNumber, p.stage, p.phase, p.dealt, p.merges, g.bullets, g.nextItem?.uid, g.deckPacks.total(), Math.ceil(run?.runRemained || 0), g.canStartInertia()].join('|');
  if (sig === ui.screenSig) return;
  ui.screenSig = sig;
  const labels = { placement: '', deal: 'Раздача', merge: 'Комбинации', ready: 'Стреляем или играем?', shoot: 'Стреляем или играем?', hit: 'Замена', launch: 'Можно запускать шар', spin: 'Собираем доход', collect: 'Итоги хода' };
  const building = g.state === STATE.Building;
  const queue = building && ['ready', 'shoot', 'hit', 'merge'].includes(p.phase) ? [g.nextItem, ...[...g.nextItems].reverse()].filter(Boolean) : [];
  screen.replaceChildren(el('div', { class: 'poker-turn', 'data-poker-spin': p.phase === 'spin' ? spinKey : null },
    el('div', { class: 'poker-round' }, `Раунд ${g.roundNumber + 1}`),
    el('div', { class: 'poker-stages', 'aria-label': `Ход ${p.stage} из ${p.moves}` }, Array.from({ length: p.moves }, (_, k) => k + 1).map(i => el('span', { class: `poker-stage${i === p.stage ? ' active' : i < p.stage ? ' done' : ''}` }, String(i)))),
    p.phase === 'spin' ? el('div', { class: 'poker-running-status', role: 'status', 'aria-label': 'Шарик крутится, деньги мутятся...' },
      'Шарик крутится, деньги мутятся', el('span', { class: 'poker-running-dots', 'aria-hidden': 'true' },
        [0, 1, 2].map(i => el('i', { style: `--dot:${i}` }, '.')))) : el('div', { class: 'poker-phase' }, labels[p.phase] || ''),
    p.phase === 'deal' ? el('div', { class: 'poker-count' }, `${p.dealt} / ${p.total}`) : null,
    queue.length ? el('div', { class: 'poker-queue aud-queue', role: 'list', 'aria-label': 'Очередь зрителей' }, [...queue].reverse().map(it =>
      el('div', { class: `aud-queue-card${it === g.nextItem ? ' selected' : ''}`, role: 'listitem', tabindex: '0', 'data-poker-queue': it.uid,
        style: data.meta.engine.poker.version === 2 ? `--c:${cssColor(colorOf(it))}` : null,
        'aria-label': `${it === g.nextItem ? 'Следующий' : 'Далее'}: ${nm(it.id)}`, ...hov(it, null, { queue: 1 }) },
      spriteOf(it.settings) ? el('img', { src: spriteOf(it.settings), alt: '' }) : null,
      el('b', {}, `$${fmt(it.moneyValue)}`), el('span', {}, nm(it.id))))) : null,
    p.phase === 'spin' ? el('div', { class: 'poker-count' }, `${Math.ceil(run?.runRemained || 0)} кл.`) : null,
    building && p.phase === 'placement' ? el('button', { class: 'press go', onclick: mainAction }, 'Разместить зрителей') :
    building ? el('div', { class: 'poker-actions' },
      el('button', { class: 'poker-gun-dock', disabled: p.phase !== 'ready', 'aria-label': 'Взять пистолет', title: 'Взять пистолет', 'aria-pressed': String(!!p.armed), onclick: () => { ui.hand = null; ui.gun = true; g.startShooting(); ui.screenSig = ''; } },
        el('span', { class: 'poker-gun-status' }, p.armed && g.bullets ? 'В руке' : !g.bullets ? 'Нет патронов' : 'Пистолет')),
      el('button', { class: 'press go', disabled: !g.canPlay(), onclick: mainAction }, 'Играть')) : null,
    null));
}

// Выбор варианта прокачки: карточка на вариант — название ветки, суть, полное описание механики. Клавиши 1–3.
function upgradeChoiceView(ch) {
  const from = ch.from, to = ch.options[0] ? data.items[ch.options[0].id] : null;
  const pick = (id) => { if (ui.pinnedLinkCoord != null) pin(null); game.chooseUpgrade(id); ui.screenSig = ''; ui.deskSig = ''; };
  const plus = level(to?.id || '') === '++';
  return el('div', { class: 'upchoice' },
    el('div', { class: 'upchoice-head' },
      spriteOf(from.settings) ? el('img', { src: spriteOf(from.settings), alt: '' }) : null,
      el('div', {}, el('b', {}, ch.kind === 'merge' ? `Развилка судьбы: ${nm(from.id)}` : `Прокачка: ${nm(from.id)} → ${to ? nm(to.id) : ''}`), el('div', { class: 'muted' }, ch.kind === 'merge' ? 'Выберите новую профессию. Партнёр для рецепта не требуется:' : plus ? 'Механика «+» остаётся и удваивается. Выберите, как персонаж будет расти сам:' : 'Выберите способность яруса «+»:'))),
    el('div', { class: 'upchoice-list' }, ch.options.map((o, i) => el('button', { class: `upopt${o.color ? ' colored' : ''}`, style: o.color ? `--opt:${o.color}` : null, onclick: () => pick(o.id), title: `Клавиша ${i + 1}`,
      // Мерж v17: наведение на вариант — линии механики от персонажа на поле, которого прокачивают; правая кнопка — закрепить
      onmouseenter: () => { ui.upHover = o.id; }, onmouseleave: () => { if (ui.upHover === o.id) ui.upHover = null; },
      onfocus: () => { ui.upHover = o.id; }, onblur: () => { if (ui.upHover === o.id) ui.upHover = null; },
      oncontextmenu: (e) => { e.preventDefault(); pin(data.items[o.id], null, null, e.currentTarget, ch.cell.coord); } },
      el('div', { class: 'upopt-label' }, el('kbd', {}, String(i + 1)), o.label),
      el('div', { class: 'desc', html: upgradeDiffHtml(from, data.items[o.id]) })))));
}
// Описание варианта прокачки — только нововведения относительно текущего персонажа: строки (по [br]), которые уже есть
// без изменений, не показываются; та же строка с другими числами (удвоение «++», «+1 активация») — полностью, изменившиеся
// числа крупнее и зелёным; новые строки — как есть
function descLines(obj) {
  const s = settingsOf(obj);
  const t = data.text.descs[`${s.key || s.id}_desc`];
  return t ? t.split('[br]').map((part) => renderDesc(obj, part)).filter((h) => h.trim()) : [];
}
const lineText = (html) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const lineSkel = (html) => `${html.replace(/<img[^>]*src="([^"]+)"[^>]*>/g, (m, src) => `[${src.replace(/\d+/g, '')}]`).replace(/<[^>]+>/g, '').replace(/\d+(?:[.,]\d+)?/g, '#').replace(/\s+/g, ' ').trim()}`;
function upgradeDiffHtml(fromObj, toObj) {
  if (data.meta.engine?.mergeV21) return renderDesc(toObj) || '<span class="faint">Развивается через комбинации</span>';
  const cur = descLines(fromObj);
  const curText = cur.map(lineText), curSkel = cur.map(lineSkel);
  const out = [];
  for (const line of descLines(toObj)) {
    const txt = lineText(line);
    if (curText.includes(txt) && cur[curText.indexOf(txt)] && lineSkel(line) === curSkel[curText.indexOf(txt)]) continue; // без изменений
    const k = curSkel.indexOf(lineSkel(line));
    if (k < 0) { out.push(line); continue; } // новое
    // те же слова, другие числа: k-е число в тексте строки сравнивается с k-м числом прежней строки
    const was = curText[k].match(/\d+(?:[.,]\d+)?/g) || [];
    let n = 0;
    out.push(line.split(/(<[^>]+>)/).map((part) => (part.startsWith('<') ? part : part.replace(/\d+(?:[.,]\d+)?/g, (num) => {
      const changed = was[n] !== undefined && was[n] !== num;
      n += 1;
      return changed ? `<b class="upnum">${num}</b>` : num;
    }))).join(''));
  }
  return out.length ? out.join('<br>') : '<span class="faint">Без новых механик</span>';
}
// у «++» в описании — механика «+» и через [br] рост себя: на карточке выбора и в коллекции — только рост
const growText = (key) => { const t = data.text.descs[`${key}_desc`] || ''; return t.includes('[br]') ? t.slice(t.lastIndexOf('[br]') + 4) : t; };

// раунд-враг (Мерж v15): цель и прогресс — «Убейте 3 [тег] · 1/3 · иначе −$X» (выполнено — зелёным, штраф — красным)
function enemyLine(g) {
  const en = g.enemy;
  if (!en) return null;
  const icon = tagIcon(en.tag);
  const done = en.killed >= en.need;
  return el('div', { class: `enemy-line${done ? ' done' : en.penalized ? ' failed' : ''}`, title: 'Любая смерть носителя тега за раунд — выстрел или механика; враги на поле (🎯) денег не приносят' },
    'Убейте ', el('b', {}, String(en.need)), ' ', icon ? el('img', { src: icon, alt: en.tag }) : el('b', {}, en.tag), ' · ',
    el('b', { class: 'enemy-count' }, `${en.killed}/${en.need}`), ' · ',
    done ? 'штрафа не будет' : en.penalized ? `штраф −$${fmt(en.penalty)}` : `иначе −$${fmt(en.penalty)}`);
}

// ---- левая колонка ----
// Квота; раунд — только если он особый; шары, патроны, колода (всегда открыта) — отдельными блоками; артефакты — только
// если они есть. Билеты — справа над рукой. Служебное (вариант, seed) — во вкладке «Движок и данные» в инструментах.
function bullet(state) { return el('i', { class: `bullet ${state}` }); }
// очередь вместо патронов (queueLayout): портрет — пуля, рамка — её цвет (золотая — обязательная, серебряная — нет);
// истраченные — пунктирный силуэт пули; первый в очереди — крупнее
function queueBullets(g) {
  if (g.poker) return el('div', { class: 'panel res-block' }, el('div', { class: 'label' }, `Ход ${g.poker.stage} / ${g.poker.moves}`),
    el('div', { class: 'poker-ammo' }, Array.from({length:g.maxBullets||3},(_,i) => bullet(`req${i >= g.bullets ? ' spent' : ''}`))));
  const q = [g.nextItem, ...[...g.nextItems].reverse()].filter(Boolean);
  const spent = g.maxBullets - g.bullets;
  return el('div', { class: 'panel res-block qb-panel', title: `Очередь: ${g.bullets} из ${g.maxBullets} пуль (золотые — обязательные: ${g.maxBullets - g.minToRunBullets}, серебряные — нет: ${g.minToRunBullets})` },
    el('div', { class: 'qbullets' }, Array.from({ length: g.maxBullets }, (_, i) => {
      const type = i >= g.maxBullets - g.minToRunBullets && !g.emptyShots ? 'opt' : 'req'; // пустые выстрелы — все обязательные
      if (i < spent) return el('div', { class: `qb ${type} spent` }, bullet(`${type} spent`));
      const it = q[i - spent];
      return el('div', { class: `qb ${type}${i === spent ? ' first' : ''}`, 'data-queue-item': it?.uid, ...(it ? hov(it, null, { queue: i - spent + 1 }) : {}) },
        it && spriteOf(it.settings) ? portrait(it) : el('span', { class: 'faint' }, '—'));
    })));
}
function quotaPanel(g, score, pct) {
  const r = g.roulette;
  return el('div', { class: 'panel quota' },
    g.originalComboRules && !g.v24 && g.currentStage === 2 ? el('div', { class: 'quota-num mono', title: 'Множитель дохода за мержи во втором акте' }, 'Комбо ×' + g.comboMultiplier.toFixed(1).replace('.', ',')) : null,
    el('div', { class: 'spread' }, el('span', { class: 'label' }, `Раунд ${g.roundNumber + 1} / ${g.playtestRoundLimit()}`), el('span', { class: 'label' }, 'квота')),
    el('div', { class: 'spread', style: 'align-items:end' }, el('div', { class: 'bignum', id: g.v24 ? 'v24-score-value' : null }, big(score)), el('div', { class: 'quota-num mono' }, big(r.moneyQuota))),
    el('div', { class: `quota-bar${pct >= 100 ? ' done' : ''}` }, el('i', { style: `width:${pct}%` })), enemyLine(g));
}

function setWalletValue(label, score, showGain = false) {
  const formatted = (showGain && score > 0 ? '+' : '') + spinMoneyText(score);
  if (label.textContent !== formatted) label.textContent = formatted;
  label.classList.toggle('v26-wallet-negative', score < 0);
}

function renderV26Quota(g, score) {
  const quota = g.roulette.moneyQuota;
  const roundScore = g.roundScore != null;
  const view = ui.v27PayoutView;
  if (roundScore) {
    const payout = v26SpinPending() ? g.v26.spinPayout : null;
    score = view?.paid ?? payout?.scoreBefore ?? g.roulette.moneyScore;
    const balance = g.awaitingQuotaClick ? Math.max(0, ui.v26Settlement?.score ?? score - quota) : g.roundScore;
    setWalletValue(document.getElementById('v27-round-score-value'), view?.balance ?? payout?.base ?? balance);
  }
  const roll = ui.v26QuotaRoll;
  if (roll) {
    const progress = Math.min(1, (performance.now() - roll.started) / roll.duration);
    score = roll.to + Math.round((roll.from - roll.to) * (1 - progress) ** 2);
  }
  const remaining = roundScore ? Math.min(0, score - quota) : ui.v26Settlement?.score ?? score - quota;
  if (view) {
    setWalletValue(view.money, view.balance);
    setWalletValue(view.wallet, remaining);
  }
  const target = document.getElementById('v24-score-value');
  const panel = target.closest('.v26-wallet');
  panel.hidden = tutorial?.quotaVisible(g) === false;
  setWalletValue(target, remaining, true);
  panel.classList.toggle('v26-quota-cleared', remaining >= 0);
  const label = remaining < 0 ? 'Остаток до квоты' : remaining > 0 ? 'Сверх квоты' : 'Квота закрыта';
  if (g.v29) {
    const caption = document.getElementById('v29-quota-label');
    const text = remaining < 0 ? '' : label;
    if (caption.textContent !== text) caption.textContent = text;
  }
  if (target.getAttribute('aria-label') !== label) target.setAttribute('aria-label', label);
}

function renderV26Combo(combo, pendingCombo) {
  const counter = comboCounter();
  const panel = counter.closest('.v26-combo');
  panel.hidden = game.tutorialPlacement || (v26SpinPending() && !!game.v26.spinPayout.placementOnly);
  const prefix = panel.querySelector('.v26-combo-prefix');
  const now = performance.now();
  const roll = ui.v26ComboRoll ??= { target: combo, value: combo, from: combo, started: null };
  if (combo !== roll.target) {
    if (combo > roll.value && !reducedMotion()) {
      roll.from = roll.value;
      roll.started = now;
      counter.animate([
        { transform: 'translateY(3px) scale(.96)' },
        { transform: 'translateY(-2px) scale(1.12)', filter: 'brightness(1.5)', offset: .42 },
        { transform: 'translateY(0) scale(1)' },
      ], { duration: 360, easing: 'ease-out' });
    } else {
      roll.value = combo;
      roll.started = null;
    }
    roll.target = combo;
  }
  if (roll.started != null) {
    const progress = Math.min(1, (now - roll.started) / 360);
    roll.value = roll.from + (roll.target - roll.from) * (1 - (1 - progress) ** 2);
    if (progress === 1) roll.started = null;
  }
  const rolling = roll.started != null;
  const forecast = rolling || pendingCombo ? '' : v26ShotPreview();
  panel.classList.toggle('v26-combo-forecast', !!forecast);
  panel.classList.toggle('v26-combo-rolling', rolling);
  const [before, after] = forecast.split(' → ');
  const value = after || comboText(roll.value);
  if (before && prefix.textContent !== `${before} →`) prefix.textContent = `${before} →`;
  if (counter.textContent !== value) counter.textContent = value;
  const label = forecast ? `Множитель после выстрела ${forecast}` : 'Множитель дохода';
  if (counter.getAttribute('aria-label') !== label) counter.setAttribute('aria-label', label);
}

function renderSide() {
  const g = game;
  const r = g.roulette;
  const ballsLeft = g.runnersDeck.length + (g.state === STATE.Running ? r.runners.filter((x) => x.isRunning()).length : 0);
  const settlementScore = ui.v26Settlement?.score;
  const score = settlementScore ?? (g.v24 && mergeEffects ? mergeEffects.displayed : r.moneyScore);
  let pendingCombo = 0;
  for (const event of ui.shotMerge?.combos ?? []) pendingCombo += event.value;
  for (const flight of ui.comboFlights) if (comboFlightCurrent(flight)) pendingCombo += flight.value;
  const combo = v26SpinPending() ? g.v26.spinPayout.factor : g.comboMultiplier;
  const comboShown = Math.max(1, Math.round((combo - pendingCombo) * 100) / 100);
  const pct = r.moneyQuota ? Math.max(0, Math.min(100, (score / r.moneyQuota) * 100)) : 0;
  if (g.v26) {
    renderV26Quota(g, score);
    renderV26Combo(comboShown, pendingCombo);
  }
  const bossBalls = g.rouletteBoss ? g.state === STATE.Running
    ? [...r.runners.filter(ball => ball.isRunning()), ...g.runnersDeck]
    : g.runnersDeck : null;
  const ballSig = bossBalls?.map(ball => [ball.bossSlot, ball.extraDistance].join(':')).join(',');
  const sig = [g.state, g.roundNumber, ballSig, g.v26 ? '' : score, r.moneyQuota, g.v26 ? '' : comboShown, g.bullets, ballsLeft, g.enemy?.killed, g.enemy?.penalized, g.nextItem?.uid, g.nextItems.map((i) => i.uid).join(), deckSig(), g.artefactsDeck.items.length, g.artefactsDeck2.items.map((a) => a.id).join(), ui.hand?.uid, g.poker?.serial].join('|');
  if (sig === ui.sideSig) return;
  ui.sideSig = sig;
  const side = document.getElementById(g.v26 ? 'v26-side-content' : 'side');
  const artefacts = [...g.artefactsDeck.items.map((a) => [a, false]), ...g.artefactsDeck2.items.map((a) => [a, true])].filter(([, inv]) => !inv);
  side.replaceChildren(...[
    g.v26 ? null : quotaPanel(g, score, pct),
    g.v24 && !g.v26 ? el('div', { class: 'panel v24-combo' },
      el('span', { class: 'label' }, 'Комбо'),
      el('strong', { id: 'v24-combo-value', class: 'mono', 'aria-label': 'Множитель дохода' }, comboText(comboShown))) : null,
    el('div', { class: 'panel res-block', title: `Шары: осталось ${ballsLeft}` }, el('div', { class: 'balls' }, Array.from({ length: Math.max(ballsLeft, g.ballsTotal || 0, 1) }, (_, i) => {
        if (!bossBalls) return el('i', { class: `ballico${i < ballsLeft ? '' : ' off'}` });
        const runner = bossBalls.find(ball => ball.bossSlot === i + 1);
        const bonus = runner?.extraDistance;
        const title = 'Шар №' + (i + 1) + (runner ? (runner === bossBalls[0] ? ' · текущий' : '') : ' · недоступен');
        return el('i', { class:'ballico rr-ball' + (runner ? '' : ' off') + (runner === bossBalls[0] ? ' current' : ''),
          'data-ball-slot':i + 1, title: title + (bonus ? ' · +' + bonus + ' кл.' : '') }, String(i+1),
          bonus ? el('b', {}, '+' + bonus) : null);
      }))),
    data.meta.engine?.queueLayout && g.state === STATE.Building ? queueBullets(g) : el('div', { class: 'panel res-block', title: `Патроны: ${g.bullets} из ${g.maxBullets} (золотые — обязательные: ${g.maxBullets - g.minToRunBullets}, серебряные — нет: ${g.minToRunBullets})` },
      el('div', { class: 'bullets' }, Array.from({ length: g.maxBullets }, (_, i) => bullet(`${i >= g.maxBullets - g.minToRunBullets ? 'opt' : 'req'}${i < g.maxBullets - g.bullets ? ' spent' : ''}`)))),
    deckPanel(),
    discardPanel(),
    artefacts.length ? el('div', { class: 'panel' },
      el('span', { class: 'label' }, 'Артефакты'),
      el('div', { class: 'artefacts' }, artefacts.map(([a]) => el('button', { class: 'artefact', onclick: () => pin(a), ...hov(a, null) },
        a.settings.pokerIcon?el('span',{class:'poker-relic-icon','aria-hidden':'true'},a.settings.pokerIcon):null,
        el('span', {}, data.text.names[a.id] || IN_A_RU[a.id]?.[0] || a.id))))) : null,
  ].filter(Boolean));
}

// ---- инструменты (выдвижная панель) ----
function renderDesk() {
  const g = game;
  const tab = prefs.tab === 'turn' || !prefs.tab ? 'inspect' : prefs.tab;
  const inspected = ui.pinned || ui.hover;
  let sig = `${tab}|${g.state}|${g.roundNumber}`;
  if (tab === 'inspect') sig += `|${inspected?.uid}|${inspected && [inspected.moneyValue, inspected.mainValue, inspected.houseLocked, inspected.heat, inspected.heatLimit, inspected.tags.length, colorOf(inspected), inspected.activateCount].join()}`;
  if (tab === 'log') sig += `|${g.roulette.history.length}|${ui.logFilter}`;
  if (tab === 'sim') sig += `|${ui.simVersion || 0}`;
  if (tab === 'engine') sig += `|${ui.engineVersion || 0}`;
  if (sig === ui.deskSig) return;
  ui.deskSig = sig;
  const body = document.getElementById('tabbody');
  const keepScroll = tab === 'log' ? null : body.scrollTop;
  const content = { inspect: deskInspect, log: deskLog, sim: deskSim, engine: deskEngine, combo: deskCombos }[tab === 'combo' && !isMerge() ? 'inspect' : tab]();
  body.replaceChildren(...[content].flat());
  if (tab === 'log') body.scrollTop = body.scrollHeight;
  else if (keepScroll != null) body.scrollTop = keepScroll;
}

// ---- карточка (здание, персонаж из пака, артефакт) ----
// Сверху портрет на цвете предмета и главное число ($ персонажа или цена), под ним имя и способность. У персонажа —
// с кем он уже может собрать комбо (партнёр есть на поле или в колоде). Подробности — в подсказке при наведении.
const RARITY_RU = { Common: 'обычный', Uncommon: 'необычный', Rare: 'редкий', Uniq: 'уникальный' };
function pokerBuildHint(s,full=false) {
  if(!game.buildConnections || game.state!==STATE.Shopping || s.type!=='Card')return null;
  const link=game.buildConnections(s)[0];if(!link)return null;
  return el('div',{class:'poker-build-hint'},
    el('b',{},`Связка с ${link.owned.map(nm).join(', ')}`),
    full ? link.path.map(r=>el('div',{class:'poker-recipe-path'},spriteImg(r.a),el('span',{},'+'),spriteImg(r.b),el('b',{},'»'),spriteImg(r.z))) :
      el('span',{},link.path.map(r=>nm(r.z)).join(' » ')),
    link.missing.length?el('small',{},`Нужен ещё: ${link.missing.map(nm).join(', ')}`):el('small',{class:'up'},'Партнёр уже в колоде'));
}
function itemCard(item, opts = {}) {
  const s = settingsOf(item);
  const src = spriteOf(s);
  const color = item instanceof Item ? colorOf(item) : (s.possibleColors?.length === 1 ? s.possibleColors[0] : null);
  const chel = s.type === 'Card';
  const money = item instanceof Item ? item.moneyValue : s.moneyValue;
  const stripped = strippedNote(s);
  const description = stripped ? '' : renderDesc(item, null, { previewHouse: opts.previewHouse });
  const heatLimit = s.v25House && displayedHeatLimit(s, item instanceof Item ? item : null);
  return el('button', {
    'data-uid': item instanceof Item ? item.uid : null,
    class: `card${opts.selected ? ' sel' : ''}${opts.wide ? ' wide' : ''} rar-${(s.rarity || 'none').toLowerCase()}`, style: `--c:${cssColor(color)}`, disabled: opts.disabled,
    onclick: opts.onclick, oncontextmenu: (e) => { e.preventDefault(); pin(item); }, ...hov(item, null, { cost: opts.cost }),
  },
  el('div', { class: 'card-art' }, src ? portrait(item) : el('span', { class: s.pokerIcon?'poker-relic-icon':'mini' }, s.pokerIcon||nm(s.id).slice(0, 3)),
    chel ? el('span', { class: 'card-money' }, `$${fmt(money)}`) : null,
    opts.cost != null ? el('span', { class: 'card-price' }, opts.cost ? tk(opts.cost) : 'бесплатно') : null,
    opts.count > 1 ? el('span', { class: 'card-count' }, `×${opts.count}`) : null),
  el('div', { class: 'card-body' },
    el('div', { class: 'nm' }, nm(s.id)),
    s.pokerTier ? el('div', { class: 'poker-tier' }, `T${s.pokerTier}${s.pokerTier >= 4 ? ' · только мерж' : ''}`) : null,
    RARITY_RU[s.rarity] && s.rarity !== 'Common' ? el('div', { class: 'card-rar' }, RARITY_RU[s.rarity]) : null, // обычных и базовых не подписываем
    heatLimit ? el('div', { class: 'card-heat', title: 'Перегрев' }, iconImg('ui_icon_energy.svg'), `Перегрев ${heatLimit}`) : null,
    description ? el('div', { class: 'desc', html: description }) : null,
    houseTalentBlock(s),
    opts.awakenPreview ? el('div', { class: 'awakening-preview' }, el('div', { class: 'label' }, '★ После пробуждения'), awakeningIdentity(s), el('div', { class: 'desc', html: renderDesc(item, s.awakeningAbility.text) })) : null,
    opts.showCombos ? packComboResults(s) : null,
    chel && stripped && isMerge() && !(opts.showCombos && data.meta.engine?.mergeV21) ? cardCombos(s.id) : null,
    item instanceof Item ? skillBlock(item, null) : null,
    chel && isMerge() && !stripped && !(opts.showCombos && data.meta.engine?.mergeV21) ? partnersLine(s.id) : null,
    pokerBuildHint(s)),
  opts.footer || null,
  opts.overlay ? el('span', { class: 'hover-ov' }, opts.overlay) : null);
}
// правило deckView (Мерж v5, v6): колода персонажей видна во время игры — кнопкой «Колода» в левой колонке
function deckSig() {
  const g = game;
  const one = (d) => (d ? d.items.map((i) => `${i.uid}:${d.count.get(i)}:${Math.trunc(i.moneyValue)}`).join() : '');
  // Арендодатель: «Вся колода» включает своих на поле — их состав и деньги тоже
  const field = data.meta.engine?.landlord ? [...g.roulette.cells.values()].filter((c) => c.onRoad && c.mainItem?.own).map((c) => `${c.mainItem.id}:${Math.trunc(c.mainItem.moneyValue)}`).join() : '';
  return `${one(g.deckPacks)}|${one(g.tempDeckPacks)}|${field}`;
}
function deckGrid(deck, action = null) {
  return el('div', { class: 'deck-grid' }, [...deck.items]
    .sort((a, b) => b.moneyValue - a.moneyValue || nm(a.id).localeCompare(nm(b.id)))
    .map((it) => el('div', { class: 'deck-chel', 'data-sid': it.settings.key || it.settings.id, style: `--c:${cssColor(colorOf(it))}`, ...hov(it, null, { count: deck.count.get(it) }) },
      el('button', { class: 'deck-face', onclick: () => pin(it), 'aria-label': `${nm(it.id)}${it.awakened ? ' ★ пробуждён' : ''} ×${deck.count.get(it)}` },
        spriteOf(it.settings) ? portrait(it) : el('span', { class: 'mini' }, nm(it.id).slice(0, 3))),
      deck.count.get(it) > 1 ? el('b', { class: 'cnt' }, `×${deck.count.get(it)}`) : null,
      el('small', {}, `$${fmt(it.moneyValue)}`),
      action ? action(it) : null)));
}
// в особом раунде сверху — его колода (из неё идут персонажи на трек), колода игрока — свёрнутым блоком
// Арендодатель: вся колода игрока — в колоде и свои на поле (без Силуэтов), стопками по персонажу и деньгам
function landlordCollection(g) {
  const items = [], count = new Map();
  const add = (it, n) => { const same = items.find((x) => x.settings === it.settings && x.moneyValue === it.moneyValue); if (same) count.set(same, count.get(same) + n); else { items.push(it); count.set(it, n); } };
  for (const it of g.deckPacks.items) add(it, g.deckPacks.count.get(it));
  for (const c of g.roulette.cells.values()) { const it = c.mainItem; if (c.onRoad && it?.own && !g.isSilhouette(it.id)) add(it, 1); }
  return { items, count, total: () => [...count.values()].reduce((a, b) => a + b, 0) };
}
function deckPanel() {
  const g = game;
  if (g.poker) {
    const field = [...g.roulette.cells.values()].filter(c => c.onRoad && c.mainItem && !g.isSilhouette(c.mainItem.id));
    const guests = g.tempDeckPacks?.total() || 0;
    return el('div', { class: 'panel deck-panel' }, el('div', { class: 'spread' }, el('h3', {}, 'Колода'), el('span', { class: 'mono muted' }, `${g.deckPacks.total() + guests}`)),
      el('div', { class: 'poker-count' }, `На поле ${field.length}`), deckGrid(g.deckPacks),
      guests ? el('div', { class: 'poker-temp-pool' }, el('div', { class: 'label' }, 'Гости раунда'), deckGrid(g.tempDeckPacks)) : null);
  }
  const head = (title, n) => [el('h3', {}, title), el('span', { class: 'mono muted' }, n)];
  // Локации v1: свои в раунде (на поле, в очереди, отложенные) вернутся в колоду после раунда
  const ownOnField = [...g.roulette.cells.values()].filter((c) => c.mainItem?.own).length;
  const queueN = (g.nextItem ? 1 : 0) + g.nextItems.length;
  // Арендодатель: в колоде — то, что не на поле и не в очереди
  const inRound = data.meta.engine?.locations ? ownOnField + (g.usedPile?.length || 0) + queueN
    : data.meta.engine?.landlord ? [...g.roulette.cells.values()].filter((c) => c.mainItem?.own && !g.isSilhouette(c.mainItem.id)).length : 0;
  const where = data.meta.engine?.landlord ? 'на поле' : 'в раунде';
  // Арендодатель: колода почти вся на поле — раскрывающийся список «Вся колода» (колода + свои на поле, с накоплениями)
  if (data.meta.engine?.landlord) {
    const all = landlordCollection(g);
    return el('div', { class: 'panel deck-panel' },
      g.tempDeckPacks?.items.length ? [el('div', { class: 'spread' }, head('Колода раунда', g.tempDeckPacks.total())), deckGrid(g.tempDeckPacks)] : null,
      el('details', { class: 'deck-drop', open: ui.ownDeckOpen ?? true, ontoggle: (e) => { ui.ownDeckOpen = e.currentTarget.open; } },
        el('summary', {}, el('span', { class: 'spread' }, head('Вся колода', `${all.total()} · на поле ${inRound}`))),
        deckGrid(all)));
  }
  const packTarget = g.v29 || g.wholeShopPacks ? 'pack-deck-target' : null;
  const labels = deckLabels();
  if (!g.tempDeckPacks?.items.length) return el('div', { class: 'panel deck-panel' }, el('div', { class: 'spread', id: packTarget }, head(labels.title, inRound ? `${g.deckPacks.total()} · ${where} ${inRound}` : g.deckPacks.total())), deckGrid(g.deckPacks));
  return el('div', { class: 'panel deck-panel' },
    el('div', { class: 'spread', id: g.v26 ? 'round-deck-target' : null }, head(labels.round, g.tempDeckPacks.total())),
    deckGrid(g.tempDeckPacks),
    el('details', { class: 'deck-drop', open: ui.ownDeckOpen, ontoggle: (e) => { ui.ownDeckOpen = e.currentTarget.open; } },
      el('summary', { id: packTarget }, el('span', { class: 'spread' }, head(labels.own, g.deckPacks.total()))),
      deckGrid(g.deckPacks)));
}
// правило discardHand (Мерж v4): выбрали здание в руке → можно выбросить, билеты не возвращаются
function discardPanel() {
  const h = ui.hand;
  if (!h || !game.canDiscardHouse(h)) return null;
  return el('div', { class: 'panel discard-panel' },
    el('div', { style: 'font-weight:600' }, nm(h.id)),
    data.meta.engine?.mergeV21 ? houseSaleButton(h) : el('button', { class: 'btn danger', onclick: () => { if (game.discardHouse(h) && !game.handDeck.items.includes(h)) ui.hand = null; ui.deskSig = ''; ui.sideSig = ''; ui.rightSig = ''; } }, 'Выбросить из руки'));
}
function houseSaleButton(it) {
  if (!it || !game.canSellHouse(it)) return null;
  const refund = game.houseRefund(it);
  const experienceHouse = game.v26 && !game.v29;
  const label = experienceHouse ? `Убрать «${nm(it.id)}» с поля` : game.v25 ? `Удалить «${nm(it.id)}» и вернуть билеты (${refund})` : null;
  return el('button', { class: 'btn house-sell', 'aria-label': label, onclick: () => {
    if (!game.sellHouse(it)) return;
    if (ui.hand === it) ui.hand = null;
    pin(null); clearHover(); ui.deskSig = ''; ui.sideSig = ''; ui.rightSig = ''; ui.stageSig = '';
  } }, game.v25 ? el('span', { class: 'v25-remove-label' }, 'Удалить') : 'Продать за ',
    experienceHouse ? null : game.v25 ? [' · +', tk(refund)] : tk(refund));
}
// комбо персонажа на карточке — те же строки, что в подсказке (с кем, во что превращается, сколько $), до 3
function cardCombos(id) {
  const lines = comboLines(id);
  if (!lines.length) return el('div', { class: 'desc faint' }, 'Комбинаций нет');
  return el('div', { class: 'card-combos' }, el('div', { class: 'label' }, 'Комбинации'), lines.slice(0, 3), lines.length > 3 ? el('small', { class: 'faint' }, `ещё ${lines.length - 3} — в подсказке`) : null);
}
const pickHand = (h) => { ui.hand = ui.hand === h ? null : h; ui.sideSig = ''; ui.rightSig = ''; };
function partnersLine(id) {
  const ps = ownedPartners(id);
  if (!ps.length) return null;
  return el('div', { class: 'partners' }, 'Комбо: ', ps.slice(0, 2).map((p, i) => [i ? ', ' : '', el('span', { class: p.own.cls }, famName(p.id)), el('span', { class: 'faint' }, ` (${p.own.label})`)]));
}
function packComboResults(s) {
  if (!data.meta.engine?.mergeV21 || s.type !== 'Card') return null;
  const lines = comboLines(s.id);
  if (!lines.length) return null;
  return el('div', { class: 'card-combos pack-combos' }, el('div', { class: 'label' }, 'Комбинации'), lines);
}

function renderRoundIncome(g) {
  const panel = document.querySelector('#right .v26-round-income');
  if (!panel) return;
  const hidden = tutorial?.quotaVisible(g) === false;
  if (panel.hidden !== hidden) panel.hidden = hidden;
  if (hidden) return;

  const { leader, items, round, revision } = g.roundIncome;
  const key = `${round}:${revision}`;
  if (panel.dataset.revision === key) return;
  panel.dataset.revision = key;
  const top = panel.querySelector('.v26-round-income-leader');
  if (top.hidden !== !leader) top.hidden = !leader;
  if (leader) {
    const uid = String(leader.item.uid);
    if (top.dataset.uid !== uid) {
      top.dataset.uid = uid;
      top.replaceChildren(portrait(leader.item), el('span', { class: 'v26-round-income-name' }, nm(leader.item.id)),
        el('strong', { class: 'mono' }));
    }
    setWalletValue(top.lastElementChild, leader.money);
  }
  const leaders = rankRoundIncome(items).slice(0, 10);
  const list = panel.querySelector('.v26-round-income-list');
  const existing = new Map([...list.children].map(row => [Number(row.dataset.uid), row]));
  for (const [index, { item, money }] of leaders.entries()) {
    const row = existing.get(item.uid) ?? el('button', {
      type: 'button', class: 'v25-active-row', 'data-uid': item.uid,
      onclick: () => pin(item, item.parent), oncontextmenu: hov(item).oncontextmenu,
    }, portrait(item), el('span', {}, nm(item.id)), el('small', { class: 'mono' }));
    row.lastElementChild.textContent = spinMoneyText(money);
    if (list.children[index] !== row) list.insertBefore(row, list.children[index] ?? null);
  }
  while (list.children.length > leaders.length) list.lastElementChild.remove();
}

// ---- правая колонка ----
function renderRight() {
  const g = game;
  const openHouses = g.v25 && !g.roundIncome ? g.v25OpenHouses().filter(h => !houseCovered(h)) : null;
  const sig = [g.state, ui.hand?.uid, g.handDeck.items.map((i) => `${i.uid}:${g.handDeck.count.get(i)}`).join(), g.tickets, g.data.meta.engine.poker?.version===2 ? g.poker.serial : ''].join('|');
  const objectives = g.v29?.objectives.map(({ id, progress, house }) => `${id}:${progress}:${house?.id ?? ''}`).join(',');
  const key = `${sig}|${openHouses?.map(h => `${h.id}:${h.houseLevel}`).join(',') ?? ''}|${g.v26?.earned ?? ''}|${g.houseExperienceAvailable}|${objectives ?? ''}|${g.v29HouseReward?.id ?? ''}`;
  if (key === ui.rightSig) {
    if (g.v26 && !g.v29) paintExperienceJar(document.querySelector('#right .v26-house-xp'), visibleHouseXp(g), g.houseExperienceTarget());
    if (g.roundIncome) renderRoundIncome(g);
    return;
  }
  ui.rightSig = key;
  if (g.v25) {
    const incomePanel = g.roundIncome && (document.querySelector('#right .v26-round-income')
      ?? el('details', { class: 'panel hand v26-round-income' },
        el('summary', { class: 'v26-round-income-summary' },
          el('span', {}, 'Доход за раунд', el('span', { class: 'v26-round-income-leader', hidden: true }))),
        el('div', {},
          el('span', { class: 'muted small' }, 'До множителя'),
          el('div', { class: 'v26-round-income-list' }))));
    document.getElementById(g.v26 ? 'v26-right-content' : 'right').replaceChildren(
      ...(g.houseExperienceAvailable ? [houseExperiencePanel(g)] : []),
      ...(g.v29 ? [v29ObjectivesPanel(g)] : []),
      el('div', { class: 'panel res-block tickets', title: 'Билеты — валюта магазина' }, tk(g.tickets)),
      incomePanel || el('div', { class: 'panel hand v25-active-panel' },
        el('div', { class: 'spread' }, el('h3', {}, 'Открытые домики'), el('span', { class: 'mono muted' }, openHouses.length)),
        openHouses.map(h => el('button', { class: 'v25-active-row', onclick: () => pin(h, h.parent), ...hov(h, h.parent) },
          portrait(h), el('span', {}, nm(h.id)), el('small', {}, `Ур. ${h.houseLevel}`)))));
    if (g.roundIncome) renderRoundIncome(g);
    return;
  }
  const hand = g.handDeck.items;
  const canPlace = g.state === STATE.Building;
  document.getElementById('right').replaceChildren(
    el('div', { class: 'panel res-block tickets', title: 'Билеты — валюта магазина' }, tk(g.tickets)),
    el('div', { class: 'panel hand' },
    el('div', { class: 'spread' }, el('h3', {}, 'Рука'), hand.length ? el('span', { class: 'mono muted' }, g.handDeck.total()) : null),
    g.autoPlaceHouses ? el('button', {class:'btn poker-autohouses',title:'Под текущую расстановку зрителей',disabled:!g.canAutoPlaceHouses()||!(hand.length||[...g.roulette.cells.values()].some(c=>c.mainItem?.type==='House')),onclick:()=>{ui.hand=null;clearHover();pin(null);g.autoPlaceHouses();ui.rightSig='';ui.screenSig='';}}, 'Расставить автоматом') : null,
    hand.length ? el('div', { class: 'cards' }, hand.map((h) => itemCard(h, { selected: ui.hand === h, count: g.handDeck.count.get(h), onclick: canPlace || data.meta.engine?.discardHand ? () => pickHand(h) : null })))
      : el('p', { class: 'empty' }, g.autoPlaceHouses&&[...g.roulette.cells.values()].some(c=>c.mainItem?.type==='House') ? 'Все домики на поле' : 'Зданий нет — их покупают в магазине')));
}

function v29ObjectivesPanel(g) {
  const rarity = { Common: 'Обычный домик', Uncommon: 'Необычный домик', Rare: 'Редкий домик' };
  const stage = Math.floor(g.roundNumber / 2) + 1;
  return el('section', { class: 'panel v29-objectives', title: 'Обновляются после спецраунда' }, el('h3', {}, `Задания этапа ${stage}`),
    el('ul', {}, g.v29.objectives.map(({ text, target, progress, roundProgress, rarity: tier, house }) => {
      const awarded = house && (g.state !== STATE.Running || house.parent);
      const status = awarded ? el('span', { class: 'v29-objective-earned' }, '✓ ', nm(house.id))
        : el('span', { class: 'v29-objective-reward' }, rarity[tier]);
      return el('li', { class: `rar-${tier.toLowerCase()}` },
        el('span', {}, text.replace('{target}', big(target))),
        el('div', { class: 'spread' }, status,
          roundProgress && !awarded ? el('small', { class: 'muted mono' }, `${progress} / ${target}`) : null));
    })));
}

function houseExperiencePanel(g) {
  const panel = el('div', { class: 'panel v26-house-xp', title: 'Деньги сверх закрытой квоты превращаются в опыт домиков' },
    el('div', { class: 'v26-xp-jar', role: 'progressbar', 'aria-label': 'Опыт до следующего домика' },
      el('span', { class: 'v26-xp-glass', 'aria-hidden': 'true' }, el('i', { class: 'v26-xp-cash' }), el('i', { class: 'v26-xp-shine' })),
      el('span', { class: 'v26-xp-mouth', 'aria-hidden': 'true' }),
      el('i', { class: 'v26-xp-crack', 'aria-hidden': 'true' }),
      el('span', { class: 'v26-xp-shards', 'aria-hidden': 'true' },
        [[-34, -22, -85], [-21, -47, -58], [14, -43, 61], [36, -22, 107], [40, 15, 155], [19, 36, 172], [-20, 32, -142], [-42, 12, -121]]
          .map(([x, y, angle]) => el('i', { style: `--shard-x:${x}px;--shard-y:${y}px;--shard-angle:${angle}deg` })))),
    el('div', { class: 'v26-xp-info' }, el('h3', {}, 'Опыт домиков'), el('span', { class: 'mono v26-xp-count' })));
  paintExperienceJar(panel, visibleHouseXp(g), g.houseExperienceTarget());
  return panel;
}

function visibleHouseXp(g) {
  if (v26SpinPending() && g.awaitingQuotaClick) return g.v26.xp - g.v26.roundXp;
  return g.awaitingQuotaClick ? ui.v26Settlement?.xp ?? g.v26.xp : g.v26.xp;
}

function paintExperienceJar(panel, xp, target) {
  if (!panel) return;
  const fx = ui.v26Settlement;
  const phase = fx?.phase;
  const breaking = phase === 'jar';
  const broken = phase === 'site' || phase === 'choice';
  panel.classList.toggle('v26-xp-breaking', breaking);
  panel.classList.toggle('v26-xp-broken', broken);
  panel.classList.toggle('v26-xp-refilling', phase === 'refill');
  const jar = panel.querySelector('.v26-xp-jar');
  jar.style.setProperty('--xp-fill', `${Math.min(100, xp * 100 / target)}%`);
  const display = `${big(xp)} / ${big(target)}`;
  const label = panel.querySelector('.v26-xp-count');
  if (label.textContent === display) return;
  label.textContent = display;
  jar.setAttribute('aria-valuemax', target);
  jar.setAttribute('aria-valuenow', Math.round(Math.min(xp, target)));
}

// ---- окно поверх поля: магазин, награда, табло раундов, итог забега ----
function revealV25House() {
  if (ui.v25Reveal) return;
  const house = game.unlockV25House();
  if (!house) return;
  const slot = ui.cells.get(house.parent.coord)?.el;
  ui.stageSig = '';
  if (!slot) return;
  const box = document.getElementById('stage');
  const reveal = { house, covered: true, scroll: box.scrollTop };
  ui.v25Reveal = reveal;
  clearHover();
  pin(null);
  renderStage();
  const shutters = el('span', { class: 'v25-shutters', 'aria-hidden': 'true' });
  slot.append(shutters);
  slot.classList.add('v25-reveal-target');
  renderCells();
  slot.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const duration = reducedMotion() ? 0 : 680;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (ui.v25Reveal !== reveal) return;
    reveal.covered = false;
    renderCells();
    setTimeout(() => {
      shutters.remove();
      if (ui.v25Reveal === reveal) flashCell(house.parent.coord, 'v25-glow');
    }, duration);
    setTimeout(() => {
      if (ui.v25Reveal !== reveal) return;
      ui.v25Reveal = null;
      slot.classList.remove('v25-reveal-target');
      renderStage();
      box.scrollTop = reveal.scroll;
      const focus = box.querySelector('.v25-unlock-button:not(:disabled)') ?? box.querySelector('.v25-unlock-result');
      focus?.focus({ preventScroll: true });
    }, duration + 480);
  }));
}

async function openWholePack(pack) {
  const owner = game, fx = mergeEffects;
  if (ui.packOpening) return;
  const draft = owner.state === STATE.Drafting;
  if (draft) {
    if (owner.v29HouseReward || !owner.v29?.choices.includes(pack)) return;
  } else if (!owner.wholeShopPacks || !owner.canBuyPack(pack)) return;
  clearHover();
  const stage = document.getElementById('stage');
  const scroll = stage.scrollTop;
  let opening;
  try {
    if (fx && !reducedMotion()) {
      opening = el('div', { class: 'pack-opening' });
      ui.packOpening = opening;
      fx.layer.append(opening);
      renderStage();
      await animatePackOpening(pack, opening, fx);
    }
  } catch (error) {
    console.error(error);
  } finally {
    opening?.remove();
    if (ui.packOpening === opening) ui.packOpening = null;
    if (game === owner && (draft ? owner.chooseV29Pack(pack) : owner.buyPack(pack))) {
      ui.stageSig = '';
      ui.sideSig = '';
      if (opening && !draft) {
        renderStage();
        stage.scrollTop = scroll;
      }
    }
  }
}

async function animatePackOpening(pack, opening, fx) {
  const seal = el('span', { class: 'pack-opening-seal' });
  const wrapper = el('div', { class: 'pack-opening-wrapper' },
    el('span', { class: 'pack-opening-body' }, prettyPack(pack.id)), seal);
  opening.append(wrapper);
  await fx.animate(wrapper, [
    { opacity: 0, transform: 'translateY(22px) scale(.72)' },
    { opacity: 1, transform: 'scale(1.05)', offset: .37 },
    { transform: 'rotate(-8deg) scale(1.05)', offset: .52 },
    { transform: 'rotate(8deg) scale(1.05)', offset: .64 },
    { transform: 'rotate(-5deg) scale(1.03)', offset: .76 },
    { transform: 'rotate(4deg) scale(1.02)', offset: .88 },
    { opacity: 1, transform: 'rotate(0) scale(1)' },
  ], 620, 'ease-in-out');
  if (fx.disposed) return;

  const cards = pack.items.flatMap(card => Array(pack.itemCount(card)).fill(card));
  const spread = Math.min(87, (innerWidth - 68) / Math.max(1, cards.length - 1));
  const at = (x, y, scale) => `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale})`;
  const revealed = cards.map((card, index) => {
    const node = el('div', { class: 'pack-opening-card' }, spriteOf(card.settings) ? portrait(card) : nm(card.id));
    opening.append(node);
    return { node, x: (index - (cards.length - 1) / 2) * spread };
  });
  await Promise.all([
    fx.animate(seal, [{ transform: 'translateY(0)' }, { transform: 'translate(26px, -100px) rotate(24deg)', opacity: 0 }], 300),
    fx.animate(wrapper, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'translateY(36px) scale(.88)', opacity: 0 }], 360),
    ...revealed.map(({ node, x }) => fx.animate(node, [
      { transform: at(0, 0, .56), opacity: 0 },
      { transform: at(x, -70, 1), opacity: 1 },
    ], 360)),
  ]);
  if (fx.disposed) return;
  wrapper.remove();

  let deck = document.getElementById('pack-deck-target');
  let bounds = deck?.getBoundingClientRect();
  if (!bounds?.width || bounds.top < 0 || bounds.bottom > innerHeight || bounds.left < 0 || bounds.right > innerWidth) {
    deck = el('span', { class: 'pack-opening-receiver' }, deckLabels().title);
    opening.append(deck);
    bounds = deck.getBoundingClientRect();
  }
  opening.classList.add('delivering');
  const dx = bounds.left + bounds.width / 2 - innerWidth / 2;
  const dy = bounds.top + bounds.height / 2 - innerHeight / 2;
  await Promise.all(revealed.map(({ node, x }, index) => fx.animate(node, [
    { transform: at(x, -70, 1), opacity: 1 },
    { transform: at((x + dx) / 2, dy / 2 - 58, .72), opacity: 1, offset: .52 },
    { transform: at(dx, dy, .22), opacity: 0 },
  ], 440 + index * 75, 'cubic-bezier(.4, 0, .4, 1)')));
  await fx.animate(deck, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.7)' }, { filter: 'brightness(1)' }], 160);
}

function renderStage() {
  const g = game;
  const box = document.getElementById('stage');
  const on = !ui.v25Reveal && !ui.packOpening && !g.v29HouseReward && !mergeCopiesPending && !v26SpinPending() && !v26Settling() && [STATE.Shopping, STATE.Drafting, STATE.RewardingArtefacts, STATE.Bumper, STATE.ProgressBoard, STATE.Defeat, STATE.Victory].includes(g.state) && !g.awaitingQuotaClick;
  if (!on) { if (!box.hidden) { box.hidden = true; ui.stageSig = ''; } return; }
  const canLoad = g.state === STATE.Defeat && tutorial?.canRetry(g);
  const sig = [g.state, g.roundNumber, g.tickets, g.requiredToKill, g.deletionCost, g.shopPackHouses.items.map((i) => i.uid).join(), g.shopPacks.map((p) => p.id).join(), g.shopPack.items.map((i) => i.uid).join(), g.shopPack.itemsTaken,
    g.roundRewardPack.items.length, g.deckPacks.items.map((i) => `${i.uid}:${g.deckPacks.count.get(i)}`).join(), g.handDeck.total(), ui.hand?.uid, g.slot?.total, ui.slotDone, ui.slotBusy, ui.slotFlash?.at, ui.stageCollapsed, !!g.awakeningChoice, g.shopAwakenings,
    data.meta.engine?.mergeV23 && [STATE.Shopping, STATE.Drafting].includes(g.state) ? mergeOwnershipKey() : ''].join('|');
  if (sig === ui.stageSig && !box.hidden) return;
  ui.stageSig = sig;
  const keep = box.scrollTop;
  // окно можно свернуть в плашку внизу, чтобы посмотреть поле; новое окно (другое состояние) открывается развёрнутым
  if (ui.stageCollapsed && ui.stageCollapsed !== g.state) ui.stageCollapsed = null;
  const mustKill = g.state === STATE.Shopping && g.requiredToKill;
  const titleOf = () => (mustKill ? 'Обязательное удаление' : g.state === STATE.Shopping ? 'Магазин' : g.state === STATE.Drafting ? 'Выбор пака' : g.state === STATE.RewardingArtefacts ? 'Награда за раунд' : g.state === STATE.Bumper ? roundTitle(g.roundSettings)
    : g.state === STATE.ProgressBoard ? `Табло раундов · раунд ${g.roundNumber + 1}` : g.state === STATE.Victory ? 'Победа!' : canLoad ? 'Вы проиграли' : 'Забег окончен');
  box.classList.toggle('collapsed', !!ui.stageCollapsed);
  if (ui.stageCollapsed) {
    box.classList.remove('wide');
    box.replaceChildren(el('div', { class: 'stage-pill' }, el('b', {}, titleOf()),
      el('button', { class: 'btn small primary', onclick: () => { ui.stageCollapsed = null; ui.stageSig = ''; } }, '▴ Развернуть')));
    box.hidden = false;
    return;
  }
  const collapseBtn = el('div', { class: 'stage-tools' }, el('button', { class: 'btn small', title: 'Свернуть окно, чтобы посмотреть поле', onclick: () => { ui.stageCollapsed = g.state; ui.stageSig = ''; } }, '▾ Свернуть'));
  let content;
  switch (g.state) {
    case STATE.Shopping: content = mustKill ? mustKillPanel() : shopPanel(); break;
    case STATE.Drafting: {
      const owned = ownedFamilies();
      content = [el('div', { class: 'stage-head' }, el('h2', {}, 'Выберите пак в колоду'),
        el('button', { type: 'button', class: 'btn v29-draft-skip', onclick: () => {
          if (ui.packOpening || !g.chooseV29Pack(null)) return;
          clearHover();
          ui.stageSig = '';
        } }, 'Пропустить')),
        el('div', { class: 'packs v29-draft' }, g.v29.choices.map(pack => {
          const rarity = (packRarity(pack.source(0)) || 'Mixed').toLowerCase();
          return el('button', { class: `pack rar-${rarity}`, type: 'button', onclick: () => void openWholePack(pack) },
            el('span', { class: 'pack-name' }, prettyPack(pack.id)),
            el('span', { class: 'pack-faces' }, pack.items.map(card => {
              const count = pack.itemCount(card);
              return el('span', { class: 'v29-draft-face', ...hov(card, null, { count }) },
                el('span', { class: 'pack-preview-portrait' }, ownedSprite(card.id, ownership(card.id, owned))),
                el('span', {}, nm(card.id), count > 1 ? ` ×${count}` : ''),
                el('small', { class: 'pack-meta' }, `$${fmt(card.moneyValue)}`));
            })));
        }))];
      break;
    }
    case STATE.RewardingArtefacts:
      content = [el('div', { class: 'stage-head' }, el('h2', {}, 'Награда за раунд'), el('button', { class: 'btn', onclick: () => { g.discardReward(); ui.stageSig = ''; } }, 'Пропустить')),
        el('p', { class: 'muted' }, 'Один артефакт на выбор.'),
        el('div', { class: 'cards big' }, g.roundRewardPack.items.map((a) => itemCard(a, { onclick: () => { g.chooseReward(a); ui.stageSig = ''; } })))];
      break;
    case STATE.Bumper: case STATE.ProgressBoard: content = progressBoard(); break;
    case STATE.Defeat: case STATE.Victory: {
      if (canLoad) {
        content = [el('div', { class: 'stage-head' }, el('h2', { class: 'lose', role: 'status' }, 'Вы проиграли'),
          el('button', { type: 'button', class: 'btn primary tutorial-load', onclick: () => {
            const checkpoint = tutorial?.restore(game);
            if (checkpoint) mountGame(checkpoint);
          } }, 'Загрузить')),
          el('p', { class: 'muted' }, `Предыдущее сохранение — ${g.roundNumber === 0 ? 'начало забега' : 'магазин'}`)];
        break;
      }
      const trainingComplete = tutorial && g.state === STATE.Victory;
      content = [el('div', { class: 'stage-head' }, el('h2', { class: g.state === STATE.Victory ? 'win' : 'lose' },
        g.playtestCompleted ? 'Плейтест завершён' : g.state === STATE.Victory ? (trainingComplete ? 'Обучение пройдено' : 'Победа!') : 'Забег окончен'),
        el('button', { class: 'btn primary danger', onclick: mainAction },
          trainingComplete ? 'Начать обычный забег' : 'Новый забег')),
        el('p', { class: 'muted' }, g.endReason), roundsTable()];
      break;
    }
    default: content = [];
  }
  box.replaceChildren(el('div', { class: 'stage-in' }, collapseBtn, content));
  box.classList.toggle('wide', (g.state === STATE.Shopping && !mustKill) || g.state === STATE.Drafting);
  box.classList.toggle('must-kill', mustKill);
  box.hidden = false;
  box.scrollTop = keep;
}

// Локации v1: в табло раундов — локация раунда (особые — выделены), в подсказке — что в ней дает и отнимает
function locCell(i) {
  const th = data.locations.themes[(game.locSchedule?.() || data.locations.rounds)[i]];
  const rs = game.sprintRounds[i];
  if (!th && rs?.rules?.length) return el('td', { title: 'Особый раунд: его персонажи — на поле' }, el('span', { class: 'special-name' }, roundTitle(rs)));
  return el('td', { title: th?.desc || '' }, th ? el('span', { class: th.special ? 'special-name' : 'loc-name' }, th.title) : '');
}
function progressRoundsTable(start = 0, end = game.playtestRoundLimit()) {
  const g = game;
  const rows = [];
  const step = g.v29 ? 2 : 1;
  for (let i = start - start % step; i < end; i += step) {
    const rewardIndex = i + step - 1;
    const current = i <= g.roundNumber && g.roundNumber <= rewardIndex;
    const rs = g.sprintRounds[rewardIndex];
    const special = rs?.rules.length || rs?.invisibleArtefacts.length;
    const v29Reward = g.sprint.rewardTickets[rewardIndex] ? [tk(g.sprint.rewardTickets[rewardIndex]), ' · магазин', g.sprint.rewardPack[rewardIndex] ? ' · артефакт' : ''] : '';
    const ticketsPerBall = g.sprint.rewardTicketsPerRunner[i];
    const reward = g.v29 ? v29Reward : data.meta.engine?.mergeV21 ? [
      tk(g.sprint.rewardTickets[i]),
      ticketsPerBall > 0 ? [' + ', tk(ticketsPerBall), ' за незапущенный шар'] : null,
      g.sprint.rewardPack[i] ? el('div', { class: 'muted' }, 'и артефакт') : null,
    ] : g.sprint.rewardPack[i] ? 'артефакт' : '';
    rows.push(el('tr', { class: current ? 'cur' : i < g.roundNumber ? 'past' : '', 'aria-current': current ? 'step' : null },
      el('td', { class: 'num' }, i / step + 1), el('td', { class: 'num' }, big(g.quota(i))),
      data.locations ? locCell(i) : el('td', { title: rs ? [...rs.rules.map((x) => RULES_RU[x] || x), ...rs.invisibleArtefacts.map((a) => (IN_A_RU[a] ? IN_A_RU[a].join(': ') : nm(a)))].join('\n') : '' }, special ? el('span', { class: 'special-name' }, roundTitle(rs)) : ''),
      el('td', {}, reward)));
  }
  return el('table', { class: 'rounds' }, el('thead', {}, el('tr', {}, [g.v29 ? 'Этап' : 'Раунд', g.v29 ? 'Общая квота' : 'Квота', g.v29 ? 'Спецраунд' : '', 'Награда'].map((h, k) => el('th', { class: k < 2 ? 'num' : '' }, h)))), el('tbody', {}, rows));
}
function openRoundBoard() {
  if (ui.packOpening) return;
  clearHover();
  const table = progressRoundsTable();
  document.getElementById('round-board-table').replaceChildren(table);
  roundBoard.showModal();
  table.querySelector('.cur')?.scrollIntoView({ block: 'nearest' });
}
function progressBoard() {
  const g = game;
  return [el('div', { class: 'stage-head' }, el('h2', {}, g.state === STATE.Bumper ? roundTitle(g.roundSettings) : `Раунд ${g.roundNumber + 1}`),
    el('button', { class: 'btn primary', onclick: mainAction }, g.state === STATE.Bumper ? 'Дальше' : 'В магазин →')),
  g.state === STATE.Bumper ? roundInfo(true) : null,
  data.meta.engine?.mergeV21 && g.stats.perRound[g.roundNumber - 1]?.done ? (() => {
    const last = g.stats.perRound[g.roundNumber - 1];
    const bonus = last.savedBallTickets > 0
      ? [' + ', tk(last.savedBallTickets), ` за незапущенные шары (${last.ballsLeft}). Всего `, tk(last.ticketsEarned)]
      : null;
    return el('div', { class: 'reward-summary' }, 'Получено: ', tk(last.roundTickets), ' за раунд', bonus);
  })() : null,
  progressRoundsTable(Math.max(0, g.roundNumber - 1), Math.min(g.playtestRoundLimit(), g.roundNumber + 6))];
}

// обязательное удаление — своё окно (не магазин): красная надпись, только колода; убрал одного — открывается магазин
function mustKillPanel() {
  const g = game;
  const last = g.atDeckDeletionMinimum;
  return [el('div', { class: 'must-kill-head' }, el('h2', {}, 'Обязательное удаление'),
    el('p', {}, last ? 'В колоде 3 персонажа — удалять некого.' : 'Уберите одного персонажа из колоды. После этого откроется магазин.')),
  el('section', { class: 'shop-sec shop-deck must-kill-deck' }, el('h3', {}, `Колода · ${g.deckPacks.total()}`),
    deckGrid(g.deckPacks, (it) => el('button', { class: 'deck-kill', 'aria-label': `Удалить ${nm(it.id)} из колоды`, disabled: last, onclick: () => { g.shootDeck(it); ui.stageSig = ''; ui.sideSig = ''; } },
      el('span', {}, 'Удалить'))))];
}
function v25ShopPanel(g) {
  const unlock = g.v25UnlockOffer();
  const opened = unlock?.lastUnlocked;
  const stocks = new Map(g.shopPackHouses.items.map(stock => [stock.id, stock]));
  const houses = new Map(g.v25OpenHouses().map(house => [house.id, house]));
  const ordered = new Set([...stocks.keys(), ...houses.keys()]);
  return el('section', { class: 'shop-sec v25-shop' },
    el('div', { class: 'spread' }, el('h3', {}, 'Прокачка домиков'),
      unlock ? el('button', { class: 'btn primary v25-unlock-button', disabled: !unlock.count || g.tickets < unlock.cost, onclick: revealV25House },
        unlock.count ? ['Открыть домик · ', tk(unlock.cost)] : 'Нет свободных мест') : null),
    g.v26 && !houses.size ? el('p', { class: 'muted' }, g.v29
      ? 'Выполни задание, чтобы открыть домик.' : 'Домики появляются за опыт сверх квоты.') : null,
    opened ? el('div', { class: 'v25-unlocked' }, el('span', { role: 'status' }, 'Открылся домик '),
      el('button', { class: 'btn small v25-unlock-result', onclick: () => pin(opened, opened.parent), ...hov(opened, opened.parent) },
        el('span', { class: 'v25-unlock-art' }, portrait(opened)), nm(opened.id))) : null,
    el('div', { class: 'cards big v25-shop-cards' },
      [...ordered].map(id => {
        const house = houses.get(id);
        const stock = stocks.get(id);
        const offer = stock ? g.houseOffer(stock) : null;
        const card = offer ? itemCard(house, { cost: offer.cost, disabled: g.tickets < offer.cost,
          onclick: () => { g.buyHouse(stock); ui.stageSig = ''; ui.rightSig = ''; },
          footer: el('div', { class: 'v25-upgrade' }, `Ур. ${house.houseLevel} → ${house.houseLevel + 1} · ${fmt(house.mainValue)} → ${fmt(offer.nextValue)}`),
          overlay: g.tickets < offer.cost ? 'Не хватает билетов' : ['Улучшить за ', tk(offer.cost)] })
          : itemCard(house, { onclick: () => pin(house, house.parent), footer: el('div', { class: 'v25-upgrade' }, `Ур. ${house.houseLevel}`) });
        return el('div', { class: 'v25-shop-entry' }, card, houseSaleButton(house));
      })));
}

function shopPanel() {
  const g = game;
  const out = [];
  const rerollCost = g.rerollCost();
  const guidedPack = tutorial?.guidedPack(g);
  const guidedShop = !!guidedPack || (g.packsBought > 0 && tutorial?.isGuidedShop(g));
  const deletionLesson = tutorial?.deletionLesson(g);
  const deleteTarget = deletionLesson?.target;
  out.push(el('div', { class: 'stage-head' }, el('h2', {}, 'Магазин'),
    el('div', { class: 'row' }, el('span', { class: 'wallet', title: 'Билеты' }, tk(g.tickets)),
      g.v29 || g.requiredToKill ? null : el('button', { class: 'btn', disabled: guidedShop || !!g.awakeningChoice || g.shopPack.canTake() || g.tickets < rerollCost, onclick: () => { g.reroll(); ui.stageSig = ''; } },
        'Обновить · ', rerollCost === 0 && data.meta.engine?.v26Rules ? 'бесплатно' : tk(rerollCost)),
      el('button', { class: 'btn primary', disabled: !!guidedPack || !!deletionLesson || g.requiredToKill || !!g.awakeningChoice, onclick: mainAction }, 'Начать раунд →'))));
  if (g.v29) return [...out, v25ShopPanel(g)];
  if (data.meta.engine?.mergeV22) {
    const pending = g.awakeningChoice;
    if(pending) {
      out.push(el('section', {class:'shop-sec awakening-choice'}, el('h3', {}, 'Пробудить чела — выберите одну копию'),
        el('p', {class:'muted'}, 'Оплачено ', tk(pending.cost), '. Звезду и способность получит только выбранная копия. При мерже звезда сохранится, способность станет новой.'),
        el('div', {class:'cards big pick'}, pending.options.map(it=>itemCard(it, {awakenPreview:true,showCombos:true,footer:el('div',{class:'awakening-pick'},'★ Пробудить эту копию'),onclick:()=>{if(g.chooseAwakening(it.uid)){pin(null);clearHover();ui.stageSig='';ui.sideSig='';}}})))));
      return out;
    }
  }
  // колода: убрать слабого персонажа (первый — бесплатно; в вариантах с обязательным выстрелом — сначала он)
  // колода — наверху: при наведении на персонажа поверх — «Удалить» и цена
  const delCost = g.requiredToKill ? 0 : g.deletionCost;
  // пока крутится слот-машина — колода как до крутки (выпавшие прилетят в неё, когда барабаны встанут)
  const shownDeck = ui.slotBusy && ui.slotDeckSnap ? ui.slotDeckSnap : g.deckPacks;
  const canAffordDeletion = g.tickets >= delCost;
  const canDelete = !guidedShop && canAffordDeletion && !g.atDeckDeletionMinimum;
  const labels = deckLabels();
  const deckHeading = el('h3', {}, `Удаление ${labels.from} · ${shownDeck.total()}`);
  const showDeletionPrice = data.meta.engine?.v26Rules;
  const deletionStatus = shownDeck.total() > 0 && !canAffordDeletion ? ' · Не хватает билетов' : '';
  const deckSec = el('section', { class: `shop-sec shop-deck${deletionLesson ? ' tutorial-deletion' : ''}` },
    showDeletionPrice ? el('div', { class: 'spread deck-removal-heading' }, deckHeading,
      el('span', { class: 'muted deck-removal-price' }, delCost ? ['За удаление ', tk(delCost)] : 'Первое удаление бесплатно',
        deletionStatus)) : deckHeading,
    deckGrid(shownDeck, ui.slotBusy ? null : (it) => el('button', {
      class: 'deck-kill', 'aria-label': `Удалить ${nm(it.id)} ${labels.from}`,
      disabled: !canDelete || (!!deleteTarget && it !== deleteTarget),
      'data-tutorial-delete': it === deleteTarget,
      onclick: () => { g.shootDeck(it); ui.stageSig = ''; ui.sideSig = ''; },
    }, el('span', {}, 'Удалить'), delCost ? tk(delCost) : deletionLesson ? null : el('small', {}, 'бесплатно'))));
  if (data.meta.engine?.mergeV22 && !g.requiredToKill) {
    deckSec.append(el('button', {
      class:'awakening-launch', disabled:guidedShop || !g.canAwaken(),
      title: g.shopPack.canTake() ? 'Сначала закончите выбор в паке' : (g.shopAwakenings||0) >= data.awakening.perShop ? 'В этом магазине уже использованы оба пробуждения' : g.tickets < g.awakeningCost() ? 'Не хватает билетов' : 'Выберите одну из трёх копий для пробуждения',
      onclick:()=>{if(g.beginAwakening()){clearHover();pin(null);ui.stageSig='';}}
    }, el('span',{class:'awakening-launch-star','aria-hidden':'true'},'★'), el('span',{},'Пробудить чела'), tk(g.awakeningCost())),
    el('p',{class:'muted awakening-service-note'}, `Пробуждено в этом магазине: ${g.shopAwakenings||0} / ${data.awakening.perShop}. Способность получит только выбранная копия.`));
  }
  out.push(deckSec);
  if (g.requiredToKill) return out;
  const extras = [['ammo', '+1 патрон'], ['spin', '+1 крутка']].flatMap(([key, label]) => {
    const offer = g.v24Offer(key);
    if (!offer) return [];
    return [el('button', { class: 'btn', disabled: offer.bought || g.tickets < offer.cost,
      onclick: () => {
        if (!g.buyV24Extra(key)) return;
        if (offer.consumable && !offer.consumable.deck) {
          if (ui.pinned === offer.consumable) pin(null);
          if (ui.hover === offer.consumable) clearHover();
        }
        ui.stageSig = ''; ui.sideSig = '';
      } },
      offer.bought ? label + ' · куплено' : label + ' · ', offer.bought ? null : tk(offer.cost))];
  });
  if (extras.length) out.push(el('div', { class: 'shop-sec row v24-supplies' }, extras));
  if (g.slotCfg?.()) out.push(slotMachineView());
  else if (g.shopPack.items.length) {
    out.push(el('section', { class: 'shop-sec' }, el('div', { class: 'spread' }, el('h3', {}, `${prettyPack(g.shopPack.id)} — выберите одного`), el('button', { class: 'btn small', onclick: () => { g.discardPack(); ui.stageSig = ''; } }, 'Закрыть')),
      data.meta.engine?.mergeFreshDraws ? el('p', { class: 'muted' }, g.v29 ? 'До двух новых персонажей попадут в ближайшую обычную очередь.' : 'До двух новых персонажей из паков первыми попадут в ближайшую обычную очередь.') : null,
      el('div', { class: 'cards big pick' }, g.shopPack.items.map((it) => itemCard(it, { showCombos: true, disabled: !g.shopPack.canTake(it), onclick: () => { g.takeFromPack(it); if (!g.shopPack.canTake()) g.discardPack(); ui.stageSig = ''; ui.sideSig = ''; } })))));
  } else {
    const original = data.meta.engine?.mergeV23;
    const owned = original ? ownedFamilies() : null;
    const packs = g.shopPacks.map((p) => {
      const src = g.deckDef(p.fillSources[0]);
      // Мерж v19: персонажи закрытых кварталов в пак не попадут — на обложке их нет
      const ids = original ? [...new Set(p.fillSources.flatMap((_, i) => p.source(i)?.settings ?? []))]
        .filter(id => data.items[id]?.type === 'Card') : (src?.settings || []).slice(0);
      const eligible = ids.filter(id => !data.items[id]?.availableFromRound || g.roundNumber + 1 >= data.items[id].availableFromRound)
        .filter(id => !g.city || g.cityWeight(id) > 0);
      const faces = g.wholeShopPacks ? p.items.map(item => item.settings)
        : (original ? eligible : eligible.slice(0, 6)).map(id => data.items[id]).filter(Boolean);
      const price = g.packPrice(p);
      const locked = (guidedShop && p !== guidedPack) || g.shopPack.canTake() || (price > 0 && g.tickets < price);
      return el('button', {
        class: `pack rar-${(packRarity(src) || 'mixed').toLowerCase()}${g.bonusStatus?' poker-preview-pack':''}${locked?' locked':''}${g.wholeShopPacks ? ' whole-shop-pack' : ''}`,
        disabled: !g.bonusStatus && locked, 'aria-disabled': locked ? 'true' : null,
        'data-tutorial-pack': p === guidedPack ? '' : null,
        onclick: () => {
          if (locked) return;
          if (g.wholeShopPacks) void openWholePack(p);
          else if (g.buyPack(p)) ui.stageSig = '';
        },
      },
        el('div', { class: 'pack-faces' }, faces.map((f) => {
          if (!spriteOf(f)) return null;
          if (original) {
            const hover = hov(f);
            return el('span', { class: 'pack-preview-portrait', ...hover }, ownedSprite(f.id, ownership(f.id, owned)));
          }
          const status = isMerge() ? ownership(f.id, ownedFamilies()) : null;
          const best = status ? { id: f.id, own: status } : isMerge() ? ownedPartners(f.id)[0] : null;
          const img = el('img', { src: spriteOf(f), alt: nm(f.id), title: g.bonusStatus?null:status ? `${nm(f.id)}: ${status.label}` : best ? `${nm(f.id)}: комбо с «${famName(best.id)}» (${best.own.label})` : nm(f.id) });
          if(g.bonusStatus) {
            const hover=hov(f);
            return el('span',{class:`poker-pack-face${best?` own ${best.own.cls}`:''}`,tabindex:0,'aria-label':nm(f.id),...hover,
              onfocus:hover.onmouseenter,onblur:hover.onmouseleave},img,best?el('i',{},best.own.label):null);
          }
          // подпись — где партнёр по комбинации, как у иконок в комбинациях
          return best ? el('span', { class: `own ${best.own.cls}` }, img, el('i', {}, best.own.label)) : img;
        })),
        el('span', { class: 'card-price' }, price ? tk(price) : 'бесплатно'),
        el('div', { class: 'pack-name' }, prettyPack(p.id)),
        g.buildConnections&&p===g.pokerGuaranteedPack ? el('div',{class:'poker-pack-fit'},'Связка с колодой') : null,
        packRarity(src) ? el('div', { class: 'card-rar' }, packRarity(src) === 'Uniq' ? 'легендарный' : RARITY_RU[packRarity(src)] || 'смешанный') : null, // Мерж v18: пак персонажей особых раундов — легендарный
        original ? null : el('span', { class: 'hover-ov' }, price > 0 && g.tickets < price ? el('span', { class: 'muted' }, 'Не хватает билетов') : 'Открыть'));
    });
    const cityHead = game.city?.main ? el('div', { class: 'faint city-line' }, `★ ${game.cityName(game.city.main)} · ☆ ${game.cityName(game.city.second)} · закрыты: ${game.city.closed.map((k) => game.cityName(k)).join(', ')}`) : null;
    out.push(el('section', { class: 'shop-sec' }, el('h3', {}, game.pool ? `Персонажи · район «${game.poolName(game.pool)}»` : 'Персонажи'), cityHead, packs.length ? el('div', { class: 'packs' }, packs) : el('p', { class: 'empty' }, 'Паки разобраны — обновите магазин')));
  }
  if (g.v25) return tutorial && !g.houseExperienceAvailable ? out : [...out, v25ShopPanel(g)];
  out.push(el('section', { class: 'shop-sec' }, el('h3', {}, 'Здания'),
    el('div', { class: 'cards big' }, g.shopPackHouses.items.map((h) => {
      const { cost, installed, nextValue } = g.houseOffer(h);
      const cant = g.tickets < cost && cost > 0;
      const level = installed?.houseLevel ?? 1;
      const value = v => (h.settings.directHouse?.amount ? '$' : '') + fmt(v);
      return itemCard(h, { disabled: cant, onclick: () => { g.buyHouse(h); ui.stageSig = ''; ui.rightSig = ''; }, cost,
        footer: installed ? el('div', { class: 'muted' }, `Ур. ${level} → ${level + 1} · ${value(installed.mainValue)} → ${value(nextValue)}`) : null,
        overlay: cant ? el('span', { class: 'muted' }, 'Не хватает билетов') : [installed ? 'Улучшить за ' : 'Купить за ', tk(cost)] });
    }))));
  return out;
}
// ---- слот-машина (Мерж v12): три барабана и рычаг справа вместо паков персонажей ----
// Барабан — лента портретов, которая прокручивается и встаёт на выпавшего (барабаны останавливаются по очереди). Пока
// крутится, колода в магазине показана как до крутки; потом копии с барабанов вылетают в колоду (пара и три одинаковых —
// в одного «+»/«++»). Под автоматом — кто может выпасть. Портреты с подсказкой при наведении.
const SLOT_SPIN_MS = [900, 1250, 1600];
const slotPic = (id) => (spriteOf(data.items[id]) ? el('img', { src: spriteOf(data.items[id]), alt: nm(id) }) : el('span', { class: 'mono-name' }, nm(id).slice(0, 3)));
function slotMachineView() {
  const g = game, last = g.slot.last, cost = g.slotCost(), pool = g.slotPool();
  const now = performance.now();
  const anim = last && ui.slotAnim?.at === last.at ? ui.slotAnim : null;
  const spinning = !!ui.slotBusy;
  const faces = last ? last.reels : g.slotStartFaces();
  const reels = faces.map((id, i) => {
    if (!anim) return el('div', { class: 'reel', ...hov(data.items[id]) }, el('div', { class: 'reel-strip' }, el('div', { class: 'reel-cell' }, slotPic(id))));
    // лента: случайные из автомата, последним — выпавший; при перерисовке анимация продолжается с того же места
    const strip = el('div', { class: 'reel-strip spin', style: `--n:${anim.strips[i].length - 1};animation-duration:${SLOT_SPIN_MS[i]}ms;animation-delay:${-Math.min(now - anim.start, SLOT_SPIN_MS[i])}ms` },
      anim.strips[i].map((x) => el('div', { class: 'reel-cell' }, slotPic(x))));
    return el('div', { class: 'reel', ...(spinning ? {} : hov(data.items[id])) }, strip);
  });
  const pull = () => {
    if (ui.slotBusy) return;
    const snap = { items: [...g.deckPacks.items], count: new Map(g.deckPacks.count) };
    const res = g.slotSpin();
    if (!res) return;
    const strips = res.reels.map((id) => [...Array.from({ length: 10 }, () => pool[Math.floor(Math.random() * pool.length)]), id]);
    ui.slotAnim = { at: res.at, start: performance.now(), strips };
    ui.slotDeckSnap = { ...snap, total: () => [...snap.count.values()].reduce((x, y) => x + y, 0) };
    ui.slotBusy = true; ui.stageSig = ''; ui.sideSig = '';
    setTimeout(() => {
      ui.slotBusy = false; ui.slotDeckSnap = null; ui.slotDone = res.at; ui.stageSig = '';
      if (res.triple || res.pair) ui.slotFlash = { at: res.at, text: res.triple ? 'Три одинаковых!' : 'Пара!', triple: res.triple, until: performance.now() + 1800 };
      renderStage();
      slotToDeck(res);
      if (ui.slotFlash) setTimeout(() => { ui.slotFlash = null; ui.stageSig = ''; }, 1800);
    }, SLOT_SPIN_MS[2] + 80);
  };
  const can = g.tickets >= cost && !spinning;
  const flash = ui.slotFlash?.at === last?.at ? ui.slotFlash : null;
  return el('section', { class: 'shop-sec slot-sec' },
    el('div', { class: 'spread' }, el('h3', {}, 'Слот-машина'),
      el('span', { class: 'muted slot-info', title: 'Шанс, что следующая крутка — три одинаковых: растёт с каждой круткой и сбрасывается, когда они выпали.' },
        `три одинаковых — ${(g.slotTripleChance() * 100).toFixed(1)}%`)),
    el('div', { class: 'slot-machine' },
      el('div', { class: 'reels' }, reels, flash ? el('div', { class: `slot-flash${flash.triple ? ' jackpot' : ''}` }, flash.text) : null),
      el('button', { class: `lever${spinning ? ' pulled' : ''}`, disabled: !can, onclick: pull, 'aria-label': `Крутить за ${cost} билетов` },
        el('span', { class: 'lever-rod' }, el('i', { class: 'lever-knob' })),
        el('span', { class: 'lever-label' }, 'Крутить'), tk(cost))),
    el('div', { class: 'slot-pool-head muted' }, `Может выпасть · ${pool.length} — все с равным шансом, два одинаковых → «+», три → «++»`),
    el('div', { class: 'slot-pool' }, [...pool].sort((a, b) => (data.items[a].moneyValue - data.items[b].moneyValue) || nm(a).localeCompare(nm(b)))
      .map((id) => {
        // как на паках: партнёр по комбинации уже есть — рамка и подпись «на поле» / «в колоде»
        const status = isMerge() ? ownership(id, ownedFamilies()) : null;
        const best = status ? { id, own: status } : isMerge() ? ownedPartners(id)[0] : null;
        return el('span', { class: `slot-pool-face${best ? ` own ${best.own.cls}` : ''}`, title: status ? `${nm(id)}: ${status.label}` : best ? `${nm(id)}: комбо с «${famName(best.id)}» (${best.own.label})` : null, ...hov(data.items[id]) },
          slotPic(id), best ? el('i', {}, best.own.label) : null);
      })));
}
// копии с барабанов вылетают в колоду (блок «Удаление из колоды»): каждая — к своему персонажу в колоде
function slotToDeck(res) {
  if (reducedMotion()) return;
  const reels = [...document.querySelectorAll('.slot-machine .reel')];
  res.reels.forEach((id, i) => {
    const from = reels[i]?.getBoundingClientRect();
    const key = res.into[i];
    const target = document.querySelector(`.shop-deck .deck-chel[data-sid="${CSS.escape(key)}"]`) || document.querySelector('.shop-deck h3');
    if (!from || !target || !spriteOf(data.items[id])) return;
    const to = target.getBoundingClientRect();
    const img = el('img', { class: 'slot-fly', src: spriteOf(data.items[id]), alt: '' });
    const size = Math.min(from.width, from.height) * 0.8;
    Object.assign(img.style, { left: `${from.left + from.width / 2 - size / 2}px`, top: `${from.top + from.height / 2 - size / 2}px`, width: `${size}px`, height: `${size}px` });
    document.body.append(img);
    const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const k = Math.max(0.25, Math.min(to.width, to.height) * 0.7 / size);
    const a = img.animate([
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) scale(${(1 + k) / 2})`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${k})`, opacity: 0.9 },
    ], { duration: 650, delay: i * 120, easing: 'cubic-bezier(.4, 0, .3, 1)', fill: 'backwards' });
    a.onfinish = () => { img.remove(); target.classList.remove('landed'); void target.offsetWidth; target.classList.add('landed'); };
  });
}
// названия паков (в таблицах переводов их нет)
const PACK_RU = {
  cafe_breakfast: 'Завтрак в кафе', stadium_parking: 'Парковка у стадиона', highway: 'Трасса', streets: 'Улицы', prison: 'Тюрьма', west_coast: 'Западное побережье',
  blue_collar_workers: 'Рабочие', golden_youth: 'Золотая молодёжь', champions_league: 'Лига чемпионов', dangerous_deal: 'Опасная сделка', la_music: 'Музыка Лос-Анджелеса',
  corner_table: 'Столик в углу', top_secret: 'Совершенно секретно', room_305: 'Номер 305', casino: 'Казино', last_broadcast: 'Последний эфир', bloody_evening: 'Кровавый вечер',
  red_carpet: 'Красная дорожка', crime_story: 'Криминальная история', comics_shop: 'Магазин комиксов', law_and_order: 'Закон и порядок', sport_and_entertainment: 'Спорт и шоу',
  high_society: 'Высший свет', american_dream: 'Американская мечта', show_business: 'Шоу-бизнес', card_comicses: 'Комиксы', card_travels: 'Путешествия', night_city: 'Ночной город',
  beauty_and_health: 'Красота и здоровье', city_life: 'Городская жизнь', blue_collars: 'Синие воротнички', beach_walk: 'Прогулка по пляжу', law_and_order_2: 'Закон и порядок',
  saturday_morning: 'Субботнее утро', financial_district: 'Финансовый квартал', night_shift: 'Ночная смена', after_midnight: 'После полуночи', summer_weekend: 'Летние выходные',
  champions_league_2: 'Лига чемпионов', hollywood_boulevard: 'Голливудский бульвар', long_journey: 'Дальний путь', city_hall: 'Мэрия', hotel_guests: 'Гости отеля',
  // Мерж v18: редкие и легендарные паки
  rare_high_society: 'Высший свет', rare_law: 'Закон и беззаконие', rare_talents: 'Особые таланты',
  legend_marathon: 'Марафон', legend_noir: 'Нуар', legend_cowboy: 'Дикий Запад', legend_filming: 'Киносъёмка', legend_wrestling: 'Реслинг',
  legend_comics: 'Комиксы', legend_nightmare: 'Кошмар', legend_cult: 'Секта', legend_scifi: 'Фантастика',
};
// редкость пака — по персонажам в нём: преобладающая (не меньше 70%), иначе «Mixed» (смешанный); базовые — как обычные
function packRarity(deck) {
  const c = {};
  for (const id of deck?.settings || []) { const r = data.items[id]?.rarity; const k = r === 'Base' || !r ? 'Common' : r; c[k] = (c[k] || 0) + 1; }
  const all = Object.values(c).reduce((a, b) => a + b, 0);
  if (!all) return null;
  const [top, n] = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  return n / all >= 0.7 ? top : 'Mixed';
}
function prettyPack(id) { return data.packs[id]?.pokerTitle || data.text.names[id] || PACK_RU[id.replace(/^shop_card_/, '')] || id.replace(/^shop_card_/, '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()); }

function roundsTable() {
  const roundScore = game.roundScore != null;
  const rounds = game.stats.perRound.filter(Boolean);
  const summary = game.v29 ? rounds.filter((_, index) => index % 2 === 0).map((regular, index) => {
    const special = rounds[regular.round];
    return { ...regular, ...special, round: index + 1, balls: [...regular.balls, ...(special?.balls ?? [])], done: !!special?.done };
  }) : rounds;
  const rows = summary.map((x) => el('tr', { class: roundScore && x.rules.length ? 'special-round-result' : null },
    el('td', { class: 'num' }, x.round), el('td', { class: 'num' }, big(x.quota)),
    roundScore ? null : el('td', { class: 'num' }, x.balls.length),
    el('td', {}, x.done ? (roundScore ? 'закрыт' : `закрыт, шаров в запасе ${x.ballsLeft}`) : 'не закрыт'),
    el('td', {}, x.rules.map((r) => RULES_RU[r] || r).join(', '))));
  const headings = [game.v29 ? 'Этап' : '#', 'Квота', ...(roundScore ? [] : ['Шаров']), 'Итог', 'Правила']
    .map((heading, index) => el('th', { class: index < (roundScore ? 2 : 3) ? 'num' : '' }, heading));
  return el('section', {}, el('h3', {}, 'Раунды забега'),
    el('div', { class: 'scroll-x' }, el('table', {}, el('thead', {}, el('tr', {}, headings)), el('tbody', {}, rows))));
}

// ---- инспектор ----
const MECH_DEFAULTS = { chance: 1, target_count: 0, activation_count: 0, duration: 0, tags_count: 0, item_mech: 'поставить' };
function mechFields(m) {
  return Object.entries(m).filter(([k, v]) => !['kind', 'row', 'sheet'].includes(k) && v !== '' && v != null && !(Array.isArray(v) && !v.length) && MECH_DEFAULTS[k] !== v);
}
function deskInspect() {
  const it = ui.pinned || ui.hover;
  if (!it || houseCovered(it)) return [el('p', { class: 'empty' }, 'Наведите курсор на клетку, карту или артефакт. Правый клик или Shift+клик закрепляет предмет здесь.')];
  const s = settingsOf(it);
  const inst = it instanceof Item ? it : null;
  const src = spriteOf(s);
  const tags = unique([...(inst?.tags || []), ...s.tags]).filter((t) => !/^Skill/.test(t));
  const heatLimit = displayedHeatLimit(s, inst);
  const out = [el('section', {},
    el('div', { class: 'row' }, src ? el('img', { src, alt: '', style: 'width:calc(56px * var(--ui));height:calc(56px * var(--ui));object-fit:contain' }) : null,
      el('div', {}, el('h2', {}, nm(s.id)), el('div', { class: 'mono faint', style: 'font-size:calc(11.5px * var(--ui))' }, `${s.id} · ${s.type}${s.rarity ? ` · ${s.rarity}` : ''}${(ui.pinnedCell || ui.hoverCell) ? ` · ${cellPlace(ui.pinnedCell || ui.hoverCell)}` : ''}`))),
    ui.pinned ? el('button', { class: 'btn small', onclick: () => pin(null) }, 'Открепить') : null,
    el('div', { class: 'desc', html: renderDesc(it) }),
    houseTalentBlock(s),
    strippedNote(s),
    game.poker || data.meta.engine?.mergeV21 ? null : upgradeDescs(s),
    skillBlock(inst, ui.hoverCell),
    skillTags(s).length ? el('p', { class: 'faint', style: 'margin:0' }, `Скрытые навыки: ${skillTags(s).map((t) => `«${data.text.names[`skill_${t}`] || t}»${skillActive(inst, ui.hoverCell, t) ? ' (выучен)' : ''}`).join(', ')}. Работают, только когда домик-навык дал персонажу тег.`) : null,
    el('dl', { class: 'kv' },
      el('dt', {}, 'Цвет'), el('dd', {}, inst ? (COLOR_RU[colorOf(inst)] || '—') : '', el('span', { class: 'faint' }, ` из ${s.possibleColors.join(', ') || s.tagColoredIds.join(', ')}`)),
      el('dt', {}, 'Value'), el('dd', {}, inst ? `${fmt(inst.mainValue)} ` : '', el('span', { class: 'faint' }, `(${fmt(s.valueMin)}–${fmt(s.valueMax)}, ${s.usage || '—'})`)),
      el('dt', {}, 'MoneyValue'), el('dd', {}, inst ? `${fmt(inst.moneyValue)} ` : '', el('span', { class: 'faint' }, `(база ${fmt(s.moneyValue)})`)),
      heatLimit ? [el('dt', {}, 'Перегрев'), el('dd', {}, `${inst?.heat ?? 0}/${heatLimit}${s.indestructible ? ', не удаляется' : ''}`)] : null,
      s.shopCost ? el('dt', {}, 'Цена') : null, s.shopCost ? el('dd', {}, s.shopCost) : null,
      inst ? el('dt', {}, 'За крутку') : null, inst ? el('dd', {}, `активаций ${inst.activateCount}, принёс ${fmt(inst.successAdd)}`) : null),
    tags.length ? el('div', { class: 'chips' }, tags.map((t) => el('span', { class: 'chip' }, tagIcon(t) ? el('img', { src: tagIcon(t), alt: '' }) : null, t, inst?.tags.includes(t) && !s.tags.includes(t) ? ' (выдан)' : ''))) : null)];
  out.push(el('section', {}, el('h3', {}, `Механики из таблиц (${s.mechanics.length})`),
    s.mechanics.length ? s.mechanics.map((m) => el('div', { class: 'mech' }, el('div', { class: 'kind' }, `${m.sheet} · строка ${m.row}`),
      el('code', {}, mechFields(m).map(([k, v]) => `${k}=${Array.isArray(v) ? v.join(', ') : v}`).join('  ')))) : el('p', { class: 'empty' }, s.type === 'Card' && data.meta.patches.some((p) => p.id.startsWith('no_chel_mechanics')) ? 'Механик нет: в этом варианте персонажи без механик.' : 'Механик нет.')));
  const up = data.replaceOnTrigger.filter((r) => r.itemToReplace === s.id);
  const rep = data.replaceItems.filter((r) => r.itemToReplace === s.id || r.conditionItems.includes(s.id));
  if (up.length || rep.length) {
    out.push(el('section', {}, el('h3', {}, 'Превращения'),
      up.map((r) => el('div', { class: 'mech' }, el('code', {}, `${r.onBallStop ? 'Остановка шара' : `${r.durationType} ≥ ${r.duration}`} → ${r.replacementItems.map(nm).join(' / ') || nm(r.replacementItem)}${r.tagForName !== 'any' ? ` (если на поле ${nm(r.tagForName)})` : ''}`))),
      rep.map((r) => el('div', { class: 'mech' }, el('code', {}, `${r.conditionItems.map(nm).join(' / ')} + ${nm(r.itemToReplace)} = ${nm(r.itemToReplace)} » ${nm(r.replacementItem)} (${r.conditionTerm}, ${r.conditionNum})`)))));
  }
  return out;
}
function unique(a) { return [...new Set(a)]; }

// ---- карточка при наведении (правый нижний угол) ----
function hov(item, cell = null, extra = null) {
  const hoveredItem = () => cell ? cell.mainItem : item;
  return {
    onmouseenter: (e) => {
      ui.hover = hoveredItem(); ui.hoverCell = cell; ui.hoverExtra = extra; ui.hoverEl = e.currentTarget;
    },
    onmouseleave: (e) => {
      if (ui.hoverEl === e.currentTarget) clearHover();
    },
    // правый клик закрепляет подсказку (о чём говорит значок мыши над ней)
    // правый клик: закрепить подсказку, а если она уже закреплена — открепить
    oncontextmenu: (e) => { const it = hoveredItem(); if (!it && !ui.pinned) return; e.preventDefault(); if (ui.pinned) pin(null); else pin(it, cell, extra, e.currentTarget); },
  };
}
// В вариантах без механик у персонажей описание из таблицы больше не соответствует поведению
function strippedNote(s) {
  if (data.meta.engine?.mergeV21) return null;
  if(s.pokerAura)return null;
  if (s.type !== 'Card' || s.mechanics.some((m) => !isLatent(m)) || !data.meta.patches.some((p) => p.id.startsWith('no_chel_mechanics'))) return null;
  const dk = `${s.key || s.id}_desc`;
  if (!data.text.descs[dk] || /Ничего не делает/i.test(data.text.descs[dk])) return null;
  return el('div', { class: 'banner warn', style: 'font-size:calc(12px * var(--ui));padding:6px 8px' }, 'В этом варианте механики персонажа сняты: описание выше из таблицы и не действует.');
}
// правило showUpgradeDescs (Мерж v6): механики следующих ярусов видны сразу — серым, пока персонаж не прокачан
function upgradeDescs(s) {
  if (!data.meta.engine?.showUpgradeDescs || s.type !== 'Card') return null;
  const next = (id) => data.replaceOnTrigger.find((x) => x.itemToReplace === id && x.onBallStop)?.replacementItem || null;
  const ids = [];
  for (let id = next(s.id); id && ids.length < 2 && data.items[id]; id = next(id)) ids.push(id);
  const rows = ids.filter((id) => data.text.descs[`${id}_desc`]).map((id) => el('div', { class: 'up-desc' },
    el('div', { class: 'up-label' }, `${nm(id)} · откроется при прокачке`), el('div', { class: 'desc', html: renderDesc(data.items[id]) })));
  return rows.length ? el('div', { class: 'up-descs' }, rows) : null;
}
function clearHover() { ui.hover = null; ui.hoverCell = null; ui.hoverEl = null; ui.hoverExtra = null; }

const TYPE_RU = { Card: 'Персонаж', House: 'Здание', Artefatct: 'Артефакт', Sticker: 'Наклейка' };
const SIDE_RU = { SideUp: 'верхняя сторона', SideRight: 'правая сторона', SideDown: 'нижняя сторона', SideLeft: 'левая сторона' };
const DUR_RU = { Spin: 'крутку', Round: 'раунд', Activation: 'активацию', LoopCompleted: 'круг' };

function cellPlace(cell) {
  const tags = game.roulette.field.coordTags(cell.coord);
  const out = tags.filter((t) => t in SIDE_RU).map((t) => SIDE_RU[t]);
  if (tags.includes('Corner')) out.unshift('угол');
  return `${cell.onRoad ? 'трек' : 'слот здания'}, ${out.join(', ') || '—'}`;
}

function combos(id) {
  const out = [];
  for (const r of data.replaceOnTrigger) {
    if (r.itemToReplace !== id) continue;
    const to = (r.replacementItems.length ? r.replacementItems : [r.replacementItem]).map(nm).join(' / ');
    const when = r.onBallStop ? 'остановка шара на нём' : `${DUR_RU[r.durationType] ? `${r.duration} × ${DUR_RU[r.durationType]}` : `${r.durationType} ≥ ${r.duration}`}`;
    out.push(`${when}${r.tagForName !== 'any' ? ` (если на поле ${nm(r.tagForName)})` : ''} → ${to}`);
  }
  for (const r of data.replaceItems) {
    if (r.itemToReplace === id) out.push(`рядом с ${r.conditionItems.map(nm).join(' / ') || '—'} (${r.conditionTerm}) → ${nm(r.replacementItem)}`);
    else if (r.conditionItems.includes(id)) out.push(`превращает ${nm(r.itemToReplace)} (${r.conditionTerm}) → ${nm(r.replacementItem)}`);
  }
  for (const r of data.replaceOnTrigger) if (r.itemToReplace !== id && (r.replacementItems.includes(id) || r.replacementItem === id)) out.push(`получается из ${nm(r.itemToReplace)}`);
  return unique(out);
}

function renderHoverCard() {
  const box = document.getElementById('hovercard');
  if (!box) return;
  const spinBox = document.getElementById('hoverSpinCard');
  if (!document.getElementById('collection').hidden) { box.hidden = spinBox.hidden = true; hoverHint(null); return; }
  if (ui.shotMerge) { box.hidden = spinBox.hidden = true; hoverHint(null); return; }
  if (ui.hoverEl && !ui.hoverEl.isConnected) clearHover();
  // закреплённая подсказка не сменяется при наведении на другие предметы
  let cell = ui.hoverCell;
  let it = cell ? cell.mainItem : ui.hover;
  let extra = it === ui.hover ? (ui.hoverExtra || {}) : {};
  // В финале наведение временно подменяет карточку очереди в центре поля.
  const preview = game.rouletteBoss && document.querySelector('#screen .rr-preview');
  if (preview) {
    const queue = preview.parentNode.querySelector('.rr-next');
    const card = !!it && ['Card','House'].includes(settingsOf(it).type) && !houseCovered(it);
    if (preview.hidden === card) preview.hidden = !card;
    if (queue && queue.hidden !== card) queue.hidden = card;
    if (card || !it) {
      box.hidden = spinBox.hidden = true;
      hoverHint(null);
      if (!card) return;
    }
  }
  if (!ui.pinned && !it && data.meta.engine?.v26Rules && ui.hoverEl?.classList.contains('v26-house-slot')) {
    spinBox.hidden = true;
    if (ui.hoverSig !== 'next-house-slot' || box.hidden) {
      ui.hoverSig = 'next-house-slot';
      box.classList.remove('pinned');
      box.replaceChildren(el('div', { class: 'hc-desc', role: 'tooltip' }, nextHouseSlotText));
      box.hidden = false;
    }
    hoverHint(null);
    return;
  }
  // Мерж v18: бонусная клетка (без персонажа) — что она делает
  const bonus = !ui.pinned && cell?.bonus && !cell.mainItem ? bonusDef(cell) : null;
  if (bonus) {
    spinBox.hidden = true;
    const bsig = `bonus|${cell.bonus}|${cell.bonusTag}|${cell.coord}|${game.pokerAuras?[...game.pokerAuras()].join(','):''}|${game.bonusStatus?bonusText(cell):''}`;
    if (bsig !== ui.hoverSig || box.hidden) {
      ui.hoverSig = bsig;
      box.classList.remove('pinned');
      box.replaceChildren(
        el('div', { class: 'hc-head' },
          el('div', { class: `hc-portrait bonus-portrait${game.bonusStatus?' poker-goal-portrait':''}${bonus.pos ? '' : ' neg'}` }, game.bonusStatus?el('span',{class:'poker-goal-art',html:pokerBonusIcon(bonus.art||cell.bonus)}):el('span', { class: 'bonus-ico' }, bonus.icon)),
          el('div', { class: 'hc-title' }, el('div', { class: 'hc-name' }, bonus.name), el('div', { class: 'hc-person' }, game.bonusStatus?`Всё поле · ${bonus.pos?'бонус':'штраф'}`:`Бонусная клетка · ${bonus.pos ? 'плюс' : 'минус'}`))),
        bonusBlock(cell));
      box.hidden = false;
    }
    hoverHint(null);
    return;
  }
  if (ui.pinned && !preview) { it = ui.pinned; cell = ui.pinnedCell && ui.pinnedCell.mainItem === it ? ui.pinnedCell : (it.parent instanceof Object && it.parent?.coord ? it.parent : null); extra = ui.pinnedExtra || {}; }
  // правило queueTooltip (Мерж v13, v14): ни на кого не навелись — подсказка того, кем будем стрелять (первый в очереди)
  else if (!it && data.meta.engine?.queueTooltip && game.state === STATE.Building && game.nextItem && game.bullets > 0) { it = game.nextItem; cell = null; extra = { queue: 1 }; }
  box.classList.toggle('pinned', !!ui.pinned && it === ui.pinned);
  if (!it || houseCovered(it)) {
    if (!box.hidden) { box.hidden = spinBox.hidden = true; ui.hoverSig = ''; }
    hoverHint(null);
    return;
  }
  const inst = it instanceof Item ? it : null;
  const contribution = cell && inst && cell.mainItem === inst && game.lastSpinContributions.get(inst.uid);
  const sig = [it.uid ?? it.id, game.pokerCardPayout&&cell?.onRoad?pokerCellIncome(game,cell):'',inst && [inst.moneyValue, inst.mainValue, inst.houseLocked, inst.houseLevel, inst.heat, inst.heatLimit, inst.activateCount, inst.successAdd, inst.tags.length, colorOf(inst)].join(), cell && [cell.activateCount, cell.durations.length, cell.mainValue].join(), JSON.stringify(extra), ui.pinned === it, ui.descOpen, ui.hintKey, ui.pairKey, game.deckPacks.total(), game.deckPacks.items.length, game.handDeck.total(),
    data.meta.engine?.mergeV23 ? mergeOwnershipKey() : '', contribution && Object.values(contribution).join(), queueHasSpecialAbility(it, cell, extra)].join('|');
  if (preview && !preview.hidden) {
    if (preview.dataset.signature !== sig) {
      preview.dataset.signature = sig;
      const stats = el('div', { class:'rr-performance' });
      renderHoverSpinCard(stats, contribution);
      preview.replaceChildren(...hoverCardContent(it, cell, extra).filter(Boolean), stats);
    }
    return;
  }
  if (sig === ui.hoverSig && !box.hidden) return;
  ui.hoverSig = sig;
  box.replaceChildren(...hoverCardContent(it, cell, extra).filter(Boolean));
  const pinned = ui.pinned === it;
  const portraits = pinned && data.meta.engine?.collection ? box.querySelectorAll('[data-character-id]') : [];
  for (const portrait of portraits) {
    const id = portrait.dataset.characterId;
    const link = el('button', { type: 'button', class: 'hc-collection-link', 'aria-label': `Открыть в коллекции: ${nm(id)}`,
      onclick: (e) => openCollection(id, e.detail ? { x: e.clientX, y: e.clientY } : null) });
    portrait.replaceWith(link);
    link.append(portrait);
  }
  box.hidden = false;
  renderHoverSpinCard(spinBox, contribution);
  hoverHint(box, pinned, portraits.length > 0);
}

function renderHoverSpinCard(box, contribution) {
  const { money, income, activations, combo } = contribution || {};
  box.hidden = !(money || income || activations || combo);
  if (box.hidden) return;
  const value = (label, amount) => el('span', { class: 'stat' }, label, el('b', {}, amount));
  const moneyText = amount => `${amount > 0 ? '+' : ''}${spinMoneyText(amount)}`;
  box.replaceChildren(el('div', { class: 'label' }, 'За прошлую крутку'),
    el('div', { class: 'hc-stats hover-spin-values' },
      money ? value(game.v26 ? 'Деньги до комбо' : 'Деньги', moneyText(money)) : null,
      income ? value('К доходу', moneyText(income)) : null,
      activations ? value('Активации', big(activations)) : null,
      combo ? value('Комбо', `+${fmt(combo).replace('.', ',')}`) : null));
}
// над подсказкой справа: значок мыши с выделенной правой кнопкой и «→ Закрепить» (у закреплённой — «→ Открепить»)
const MOUSE_SVG = '<svg viewBox="0 0 16 22" width="14" height="19" aria-hidden="true"><rect x="1" y="1" width="14" height="20" rx="7" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 1.8v7.7M1.8 9.5h12.4" stroke="currentColor" stroke-width="1.4"/><path d="M8.7 1.9a6.3 6.3 0 0 1 5.5 6.3v.6H8.7z" fill="var(--bulb)"/></svg>';
function hoverHint(box, pinned = false, collection = false) {
  let hint = document.getElementById('hoverhint');
  if (!box) { if (hint) hint.hidden = true; return; }
  if (!hint) {
    hint = el('div', { class: 'hoverhint', id: 'hoverhint', 'aria-hidden': 'true' },
      el('span', { class: 'hoverhint-action' }, el('span', { html: MOUSE_SVG }), el('b', {})),
      el('span', { class: 'hoverhint-action hoverhint-collection' }, 'Клик по портрету → Коллекция'));
    document.body.append(hint);
  }
  hint.querySelector('b').textContent = pinned ? '→ Открепить' : '→ Закрепить';
  hint.querySelector('.hoverhint-collection').hidden = !collection;
  hint.hidden = false;
  hint.style.bottom = `${window.innerHeight - box.getBoundingClientRect().top + 6}px`;
}

// Теги для подсказки — как TooltipItem._show_tag: теги предмета + теги клетки (activation, overheat, сторона, угол),
// показываются только те, у которых в TagsImages стоит Show
const COORD_TAG = { CornerLeftUp: 'corner', CornerRightUp: 'corner', CornerRightDown: 'corner', CornerLeftDown: 'corner' };
const SIDE_TAG = { SideLeft: 'left_side', SideRight: 'right_side', SideUp: 'top_side', SideDown: 'bottom_side' };
function tooltipTags(inst, s, cell) {
  const out = [...(inst?.tags || []), ...s.tags];
  if (cell) {
    out.push(...cell.tags);
    for (const it of cell.items) { if (displayedHeatLimit(it.settings, it)) out.push('overheat'); out.push('activation'); }
    for (const t of game.roulette.field.coordTags(cell.coord)) {
      out.push(t);
      if (COORD_TAG[t]) out.push(COORD_TAG[t]);
      if (SIDE_TAG[t]) out.push(`${SIDE_TAG[t]}_${cell.onRoad ? 'in' : 'out'}`);
    }
  }
  return unique(out).filter((t) => data.tagIcons[t]?.show && tagIcon(t));
}

function assignedName(inst, s) {
  if (s.type !== 'Card') return data.text.ui.building_generic_flavor_text && s.type === 'House' ? data.text.ui.building_generic_flavor_text : (TYPE_RU[s.type] || '');
  if (!inst) return 'персонаж';
  if (!inst.assignedName) inst.assignedName = `random_${s.tags.includes('Woman') ? 'wo' : ''}man_name_${1 + Math.floor(Math.random() * 15)}`;
  return data.text.ui[inst.assignedName] || '';
}

// Спрайт с подписью заработка под ним: сколько персонаж зарабатывает сейчас / будет зарабатывать после комбо
function paySprite(id, money, mood = '') {
  return el('span', { class: `pay${mood ? ` ${mood}` : ''}`, title: `${nm(id)}: $${fmt(money)}` }, ownedSprite(id, ownership(id, ownedFamilies())), el('i', {}, `$${fmt(money)}`));
}
const moodOf = (from, to) => (to > from ? 'up' : 'down');
// стрелка превращения с прибавкой $ над ней (зелёная — выгода, красная — потеря)
const gainArrow = (gain) => el('span', { class: 'garrow' }, el('i', { class: gain > 0 ? 'up' : 'down' }, sign(gain)), el('b', {}, '»'));
const sign = (v) => `${v >= 0 ? '+' : '−'}$${fmt(Math.abs(v))}`;

function awakeningIdentity(s) {
  const a=s.awakeningAbility, family=data.awakening?.families[a?.family];
  if(!a || !family) return null;
  const tag = data.tagIcons[a.family]?.show ? a.family : data.tagIcons[a.tag]?.show ? a.tag : null;
  return el('div', {class:'awakening-identity'}, tag && tagIcon(tag) ? el('img',{src:tagIcon(tag),alt:tag}) : null, el('span',{},a.name ? `${family.theme} · ${a.name}` : family.theme));
}
function portrait(obj, cls = '') {
  const s=settingsOf(obj), src=spriteOf(s);
  if(!obj?.awakened) return el('img', {class:cls,src,alt:''});
  // мерцание как CellStars в игре: звёздочки на кольце вокруг портрета, рост 0→1→0 и мигание со своей фазой;
  // уровень 1 — серебро, уровень 2 — золото
  const lvl = (obj.awakeningLevel || 1) >= 2 ? 'gold' : 'silver';
  let seed = ((obj.uid ?? 7) * 2654435761) >>> 0;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const sparks = Array.from({ length: 10 }, () => {
    const a = rnd() * Math.PI * 2, r = 0.6 + rnd() * 0.55;
    return el('i', { class: 'awake-spark', style: `left:${(50 + 50 * r * Math.cos(a)).toFixed(1)}%;top:${(50 + 50 * r * Math.sin(a)).toFixed(1)}%;animation-delay:${(-rnd() * 3.3).toFixed(2)}s,${(-rnd() * 1.6).toFixed(2)}s` });
  });
  return el('span', {class:`awake-portrait ${lvl} ${cls}`, 'aria-label':'Пробуждённый персонаж'},
    el('img', {src,alt:''}), ...sparks,
    el('b', {class:'awake-star',title:'Пробуждён — способность только у этой копии'}, '★'));
}

function spriteImg(id, title) {
  const src = spriteOf(data.items[id]);
  const characterId = data.items[id]?.type === 'Card' ? id : null;
  return src ? el('img', { src, alt: nm(id), title: title || nm(id), 'data-character-id': characterId })
    : el('span', { class: 'mini', 'data-character-id': characterId }, nm(id).slice(0, 3));
}

// Комбинации как в игре: [нужный][этот] = [этот] >> [результат] (+[нужный], если NeededItemNumber = 2)
const famOf = (id) => String(id).replace(/_\d$/, '');
function mergeOwnershipKey() {
  const g = game;
  const field = g.roulette.field.road.map(coord => g.roulette.cells.get(coord).mainItem?.id ?? '');
  const decks = [g.deckPacks, g.tempDeckPacks, g.handDeck].filter(Boolean)
    .map(deck => deck.items.map(item => `${item.id}:${deck.count.get(item)}`).join(','));
  const queue = [...g.nextItems, g.nextItem].map(item => item?.id ?? '');
  return [field, ...decks, queue].join('|');
}
// Что есть у игрока: семейства (без учёта +/++) на поле, в колоде и в руке
function ownedFamilies() {
  const g = game;
  const field = new Set(), deck = new Set(), hand = new Set(), counts = new Map();
  const add = (it, count, where) => {
    if (!it || count <= 0) return;
    if (data.meta.engine?.mergeV23 && (it.settings.isBlocked || g.isSilhouette(it.id))) return;
    where.add(famOf(it.id));
    counts.set(it.id, (counts.get(it.id) || 0) + count);
  };
  for (const c of g.roulette.cells.values()) if (c.mainItem && (!data.meta.engine?.mergeV23 || c.onRoad)) add(c.mainItem, 1, field);
  for (const pack of [g.deckPacks, g.tempDeckPacks, g.handDeck].filter(Boolean)) {
    for (const it of pack.items) add(it, pack.count.get(it) ?? 1, pack === g.handDeck ? hand : deck);
  }
  // Drawn cards still belong to the deck, even while waiting to be fired.
  for (const it of [...(g.nextItems || []), g.nextItem].filter(Boolean)) add(it, 1, deck);
  const combo = new Set(isMerge() ? [...availableComboResults(data.replaceItems, counts)].filter(id => data.items[id]?.type === 'Card').map(famOf) : []);
  const link = data.meta.engine?.mergeV23
    ? new Set([...linkedComboPartners(data.replaceItems, counts)].filter(id => data.items[id]?.type === 'Card').map(famOf))
    : null;
  return { field, deck, hand, combo, link };
}
function ownership(id, owned, includeCombo = true) {
  const f = famOf(id);
  if (owned.field.has(f)) return { cls: 'have-field', label: 'на поле', rank: 0 };
  if (owned.deck.has(f)) return { cls: 'have-deck', label: deckLabels().in, rank: 1 };
  if (owned.hand.has(f)) return { cls: 'have-deck', label: data.meta.engine?.mergeV23 ? deckLabels().in : 'в руке', rank: 1 };
  if (includeCombo && owned.combo.has(f)) return { cls: 'have-combo', label: 'комбо', rank: 2 };
  if (includeCombo && owned.link?.has(f)) return { cls: 'have-link', label: 'связь', rank: 3 };
  return null;
}
const ownershipLabel = own => ({'на поле':'поле', 'в колоде':'колода', 'в зале':'зал', 'в руке':'рука'})[own.label] || own.label;
// Для кого домик: персонажи игрока (поле, колода), на которых срабатывает его талант (теги в фильтрах механик)
// или которых он превращает как партнёр по рецепту. Общие теги (Man/Woman) не считаются.
const BROAD_TAGS = new Set(['Man', 'Woman']);
function houseFitsChel(hs, chel) {
  if (!chel) return false;
  if (houseTransforms(hs, data).includes(chel.id)) return true;
  const tags = houseFitTags(hs).filter((t) => !BROAD_TAGS.has(t));
  return tags.some((t) => (chel.getTags ? chel.getTags() : chel.tags || []).includes(t));
}

// Партнёры по рецептам, которые уже есть у игрока (поле → колода/рука), — для подсказок на паках в вариантах мержа
const isMerge = () => data.meta.engine?.mergeV23 || data.meta.patches.some((p) => p.id === 'merge_combos');
function ownedPartners(id) {
  const f = famOf(id);
  const owned = ownedFamilies();
  const seen = new Map();
  for (const r of data.replaceItems) {
    const asA = famOf(r.itemToReplace) === f;
    const asB = r.conditionItems.some((c) => famOf(c) === f);
    if (!asA && !asB) continue;
    const partners = asA ? r.conditionItems : [r.itemToReplace];
    for (const p of partners) {
      const own = ownership(p, owned, false);
      const key = famOf(p);
      if (own && famOf(p) !== f && (!seen.has(key) || seen.get(key).own.rank > own.rank)) seen.set(key, { id: p, own });
    }
  }
  return [...seen.values()].sort((x, y) => x.own.rank - y.own.rank);
}
const famName = (id) => (nm(`${famOf(id)}_1`) !== `${famOf(id)}_1` ? nm(`${famOf(id)}_1`) : nm(id));

function ownedSprite(id, own, frame = false) {
  const img = spriteImg(id);
  if (!own && !frame) return img;
  return el('span', { class: ['own', own?.cls, frame && 'house-character-frame'].filter(Boolean).join(' '),
    title: own ? `${nm(id)} · ${own.label}` : nm(id) }, img, own ? el('i', {}, ownershipLabel(own)) : null);
}

// Одна строка на рецепт (ярусы +/++ схлопнуты): [B] + [A] = [A] » [C] — катализатор B остаётся на месте, A становится C.
// Только иконки (имена — в title строки и в подсказке каждой иконки).
// Второй участник рецепта отмечается, если он уже есть на поле, в колоде или в руке; такие рецепты идут первыми.
// inst — наведённый экземпляр: его реальные деньги (с накопленными +$) сравниваются с базовыми деньгами результата,
// ведь превращение приводит нового персонажа без накопленного.
// ---- Мерж v13 (engine.shotCombos): комбинации — только превращение того, чью подсказку видим, от выстрела в него ----
// [Этот] + [Партнёр] = [Результат], над «=» — изменение $. Рецепт работает в обе стороны, ярус результата — как у цели.
// «А + Б = Б» (обычная замена, например выстрел в Силуэта) не показывается — это действие по умолчанию.
function shotComboPairs(id) {
  const out = new Map(); // семейство партнёра → { s, c }
  for (const r of data.replaceItems) {
    if (r.itemToReplace === id) for (const c of r.conditionItems) if (data.items[c]?.type === 'Card') { const sb = game.upgradeRoot(c); if (!out.has(famOf(sb))) out.set(famOf(sb), { s: sb, c: r.replacementItem }); }
  }
  for (const r of data.replaceItems) if (r.conditionItems.includes(id) && data.items[r.itemToReplace]?.type === 'Card') {
    const sb = game.upgradeRoot(r.itemToReplace);
    if (!out.has(famOf(sb))) out.set(famOf(sb), { s: sb, c: game.tierLike(r.replacementItem, id) });
  }
  return [...out.values()].filter((x) => famOf(x.c) !== famOf(x.s));
}
const gainEq = (gain) => el('span', { class: 'garrow' }, el('i', { class: gain > 0 ? 'up' : 'down' }, sign(gain)), el('b', {}, '='));
function shotComboLines(id, inst = null) {
  const owned = ownedFamilies();
  const moneyT = inst && inst.id === id ? inst.moneyValue : (data.items[id]?.moneyValue ?? 0);
  return shotComboPairs(id).map(({ s, c }) => {
    const own = ownership(s, owned);
    const moneyC = (data.items[c]?.moneyValue ?? 0) + (inst && inst.id === id ? inheritedMoney(game, inst) : 0);
    const gain = moneyC - moneyT;
    const line = el('div', { class: `combo named mine${own && own.rank < 2 ? ' ready' : ''}${gain <= 0 ? ' worse' : ''}` },
      el('div', { class: 'combo-row' }, spriteImg(id), el('b', {}, '+'), ownedSprite(s, own), gainEq(gain), paySprite(c, moneyC, moodOf(moneyT, moneyC))));
    return { line, rank: own ? own.rank : 2 };
  }).sort((x, y) => x.rank - y.rank).map((x) => x.line);
}
// особая механика соседа (v13): «если рядом появится X — превращается в Y» (рецепты, где этот персонаж превращается)
function neighborBlock(id) {
  const byC = new Map();
  for (const r of data.replaceItems) if (r.itemToReplace === id) {
    const list = byC.get(r.replacementItem) || byC.set(r.replacementItem, new Map()).get(r.replacementItem);
    for (const c of r.conditionItems) { const k = data.items[c]?.type === 'Card' ? game.upgradeRoot(c) : c; list.set(famOf(k), k); }
  }
  if (!byC.size) return null;
  const owned = ownedFamilies();
  return el('div', { class: 'skills neighbor-mech' }, el('div', { class: 'skill' },
    el('div', { class: 'skill-name' }, '★ Особая механика «Сосед»'),
    [...byC].map(([c, conds]) => el('div', { class: 'desc nb-row' }, 'Если рядом появится ',
      [...conds.values()].map((x, i) => [i ? el('span', { class: 'muted' }, ' или ') : null, ownedSprite(x, ownership(x, owned))]),
      ' → превращается в ', spriteImg(c)))));
}
function comboLines(id, inst = null) {
  if (data.meta.engine?.shotCombos) return shotComboLines(id, inst);
  if (data.meta.engine?.mergeV23) return originalComboLines(id);
  if (data.meta.engine?.mergeV21) {
    const owned = ownedFamilies();
    return data.replaceItems.filter(r => r.itemToReplace === id || r.conditionItems.includes(id)).flatMap(r => {
      const source = r.itemToReplace;
      return r.conditionItems.map(partnerId => {
        if (source !== id && partnerId !== id) return null;
        const needed = source === id ? partnerId : source;
        const own = ownership(needed, owned);
        const result = r.replacementItem;
        const line = el('div', { class: `combo named v21-combo${own && own.rank < 2 ? ' ready' : ''}`, title: `${nm(source)} + ${nm(partnerId)} = ${nm(result)}. ${nm(source)} превращается в ${nm(result)}.` },
          el('div', { class: 'combo-row' }, source === id ? spriteImg(source) : ownedSprite(source, own), el('b', {}, '+'), partnerId === id ? spriteImg(partnerId) : ownedSprite(partnerId, own), el('b', {}, '='), paySprite(result, data.items[result].moneyValue)));
        return { line, rank: own ? own.rank : 2 };
      }).filter(Boolean);
    }).sort((a, b) => a.rank - b.rank).map(x => x.line);
  }
  const lines = [];
  const seen = new Set();
  const f = famOf(id);
  const owned = ownedFamilies();
  for (const r of data.replaceItems) {
    const asA = famOf(r.itemToReplace) === f;
    const asB = r.conditionItems.some((c) => famOf(c) === f);
    if (!asA && !asB) continue;
    if (asA && r.itemToReplace !== id && data.replaceItems.some((x) => x.itemToReplace === id)) continue;
    const a = r.itemToReplace;
    // одно правило может принимать несколько разных катализаторов (строки с одинаковыми A → C в таблице сливаются)
    const catalysts = asB ? [r.conditionItems.find((c) => c === id) || r.conditionItems.find((c) => famOf(c) === f)]
      : [...new Map(r.conditionItems.map((c) => [famOf(c), c])).values()];
    for (const b of catalysts) {
    const key = `${famOf(a)}+${famOf(b)}=${famOf(r.replacementItem)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const partner = asA && famOf(a) === f ? b : a;
    const own = ownership(partner, owned);
    const moneyA = inst && inst.id === a ? inst.moneyValue : (data.items[a]?.moneyValue ?? 0);
    const moneyC = (data.items[r.replacementItem]?.moneyValue ?? 0) + (inst && inst.id === a ? recipeCarryMoney(game, inst) : (game.v24 ? game.hasArtefact('a_v24_inherit') : game.originalComboRules) ? moneyA : 0);
    const gain = moneyC - moneyA;
    const mood = moodOf(moneyA, moneyC);
    const sprite = (x) => (x === partner ? ownedSprite(x, own) : spriteImg(x));
    // без title у строки: при наведении на знаки (+, =, ») тултипа нет, у иконок — свои подсказки с именами
    const line = el('div', { class: `combo named${asA ? ' mine' : ''}${own && own.rank < 2 ? ' ready' : ''}${gain <= 0 ? ' worse' : ''}` },
      el('div', { class: 'combo-row' }, sprite(b), el('b', {}, '+'), sprite(a), el('b', {}, '='), paySprite(a, moneyA), gainArrow(gain), paySprite(r.replacementItem, moneyC, mood)));
    lines.push({ line, rank: own ? own.rank : 2 });
    }
  }
  return lines.sort((x, y) => x.rank - y.rank).map((x) => x.line);
}

const comboBonus = id => Math.max(0, data.items[id]?.comboValue || 0);
const comboRecipeTitle = 'Прибавка к множителю комбо';
const comboRecipeText = (bonus, legacySign) =>
  (data.meta.engine?.v26Rules || data.meta.engine?.compoundCombo ? '+' : legacySign) + fmt(bonus);

function originalComboLines(id, recipes = false) {
  const owned = ownedFamilies();
  const seen = new Set();
  return data.replaceItems.flatMap(rule => {
    const source = rule.itemToReplace;
    const result = rule.replacementItem;
    if (recipes ? result !== id : source !== id && !rule.conditionItems.includes(id)) return [];
    return rule.conditionItems.flatMap((partner, index) => {
      if (!recipes && source !== id && partner !== id) return [];
      const count = rule.conditionNums?.[index] ?? rule.conditionNum;
      const key = [partner, source, result, count].join('|');
      if (seen.has(key)) return [];
      seen.add(key);
      const face = (card, role) => {
        const own = ownership(card, owned);
        const status = own?.cls.replace('have-', '');
        const shown = characterTooltipStatus(status, role, famOf(card) === famOf(id)) ? own : null;
        return el('span', { class: 'v23-recipe-portrait' }, ownedSprite(card, shown),
          el('small', { class: 'v23-recipe-money' }, '$' + fmt(data.items[card].moneyValue)));
      };
      const bonus = game.v25 ? comboBonus(result) : 0;
      const arrow = bonus ? el('span', { class: 'recipe-combo-arrow' }, el('b', {}, '→'),
        el('small', { class: 'recipe-combo-bonus', title: comboRecipeTitle }, comboRecipeText(bonus, 'x'))) : el('b', {}, '→');
      return [el('div', { class: 'combo named v21-combo' },
        el('div', { class: 'combo-row' }, face(partner, 'partner'), count > 1 ? el('small', {}, '×' + count) : null,
          el('b', {}, '+'), face(source, 'source'), arrow, face(result, 'result')))];
    });
  });
}

function queueHasSpecialAbility(it, cell, extra) {
  if (!game.v26 || !extra.queue || cell || game.state !== STATE.Building || (it !== game.nextItem && !game.nextItems.includes(it))) return false;
  const s = settingsOf(it);
  const special = s.rarity === 'Uniq' || game.deckDef(game.roundSettings?.tempDeck)?.settings.includes(s.id);
  return s.type === 'Card' && special && (s.mechanics.length > 0 || s.v25SwapShot || !!it.awakeningAbility);
}

function hoverCardContent(it, cell, extra) {
  const s = settingsOf(it);
  const inst = it instanceof Item ? it : null;
  const src = spriteOf(s);
  const colorId = inst ? colorOf(inst) : (s.possibleColors.length === 1 ? s.possibleColors[0] : null);
  const tags = tooltipTags(inst, s, cell);
  const stripped = strippedNote(s);
  const rawMoney=inst ? inst.moneyValue : s.moneyValue;
  const onField = cell?.onRoad && cell.mainItem === inst;
  const money = game.pokerCardPayout && onField ? pokerCellIncome(game, cell) : rawMoney + (game.v24 && onField ? v24Income(game, cell) : 0);
  const temp = (cell?.durations || []).filter((d) => d.money && d.mainItem && d.item === inst);
  const valueRange = s.valueMin === s.valueMax ? fmt(s.valueMin) : `${fmt(s.valueMin)}–${fmt(s.valueMax)}`;
  const heatLimit = displayedHeatLimit(s, inst);

  const stats = [];
  if(money!==rawMoney)stats.push(el('span',{class:'stat'},`Базовый доход $${fmt(rawMoney)}`));
  if (s.type !== 'Card' && s.mainValueEnabled && !game.v24 && (s.valueMin || s.valueMax)) stats.push(el('span', { class: 'stat', title: 'Value' }, 'V ', el('b', {}, inst?.mainValueEnabled ? fmt(inst.mainValue) : valueRange)));
  if (heatLimit) stats.push(el('span', { class: 'stat', title: 'Перегрев' }, iconImg('ui_icon_energy.svg'), el('b', {}, `${inst?.heat ?? 0}/${heatLimit}`)));

  if (extra.cost != null) stats.push(el('span', { class: 'stat' }, 'цена ', tk(extra.cost)));
  if (extra.count) stats.push(el('span', { class: 'stat' }, `${deckLabels().in} ×${extra.count}`));
  if (inst?.settings.v25House) stats.push(el('span', { class: 'stat' }, `Уровень ${inst.houseLevel}`));
  if (inst?.enemy) stats.push(el('span', { class: 'stat enemy-stat' }, '🎯 враг раунда — денег не приносит'));
  if (extra.queue) stats.push(el('span', { class: 'stat' }, extra.queue === 1 ? 'следующий на трек' : `${extra.queue}-й в очереди`));

  const descHtml = renderDesc(it);
  const highlight = queueHasSpecialAbility(it, cell, extra);
  const desc = (stripped && !inst?.awakened)||!descHtml ? null : el('div', { class: `desc hc-desc${highlight ? ' hc-fire' : ''}`, html: descHtml });

  const showRecipes = extra.collection || !game.tutorialPlacement;
  const recipes = showRecipes && data.meta.engine?.mergeV23 && s.type === 'Card' ? originalComboLines(s.id, true) : [];
  const combos = showRecipes ? comboLines(s.id, inst) : [];

  return [
    ui.pinned === it ? el('button', { class: 'hc-close', onclick: () => pin(null), 'aria-label': 'Открепить карточку' }, '×') : null,
    el('div', { class: 'hc-head', style: `--c:${cssColor(colorId)}` },
      el('div', { class: 'hc-portrait', 'data-character-id': s.type === 'Card' ? s.id : null },
        src ? portrait(it) : el('span', { class: s.pokerIcon?'poker-relic-icon':'mini' }, s.pokerIcon||nm(s.id).slice(0, 3))),
      el('div', { class: 'hc-title' },
        s.type === 'Card' || money ? el('div', { class: 'hc-money' }, el('span', { class: 'coin' }, '$'), el('b', {}, fmt(money)),
          temp.length ? el('span', { class: 'up' }, ` ${temp.map((d) => `${d.value >= 0 ? '+' : ''}${fmt(d.value)}/${d.left}${d.type === 'Spin' ? 'кр' : ''}`).join(' ')}`) : null) : null,
        el('div', { class: 'hc-name' }, nm(s.id)),
        el('div', { class: 'hc-person' }, assignedName(inst, s), colorId ? el('span', { class: 'dot', style: `--c:${cssColor(colorId)}`, title: COLOR_RU[colorId] || colorId }) : null))),
    tags.length ? el('div', { class: 'hc-tags' }, tags.map((t) => el('img', { src: tagIcon(t), alt: t, title: t }))) : null,
    inst?.awakened ? el('div', { class: 'label awakened-label' }, '★ Пробуждён') : null,
    desc,
    houseTalentBlock(s),
    game.v25 ? null : houseSaleButton(inst),
    s.pokerTier ? el('div',{class:'poker-tier'},`T${s.pokerTier}${s.pokerTier>=4?' · только мерж':''}`) : null,
    pokerBuildHint(s,true),
    game.poker || data.meta.engine?.mergeV21 ? null : upgradeDescs(s),
    skillBlock(inst, cell),
    ...(cell?.onRoad && cell.mainItem === inst ? game.bonusZonesOf?.(cell) || [] : []).map((b) => el('div', { class: `hc-bonus${bonusDef(b).pos ? '' : ' neg'}` }, `${bonusDef(b).icon} ${bonusDef(b).name}${game.bonusStatus?' · всё поле':''}`)),
    data.meta.engine?.shotCombos && s.type === 'Card' ? neighborBlock(s.id) : null,
    stats.length ? el('div', { class: 'hc-stats' }, stats) : null,
    recipes.length ? el('div', { class: 'hc-combos' }, el('div', { class: 'label' }, data.text.ui.item_recipe || 'Рецепт'), recipes) : null,
    combos.length ? el('div', { class: 'hc-combos' }, el('div', { class: 'label' }, data.text.ui.item_combo || 'Комбинации'), combos) : null,
    data.meta.engine?.mergeV21 && s.type === 'Card' ? mergeHouseSlot(inst || { type: s.type, id: s.id, settings: s }) : null,
  ];
}
function mergeHouseSlot(it) {
  const house = game.influencingHouse(it);
  if (!house) return null;
  return el('div', { class: 'hc-house-slot' },
    spriteOf(house.settings) ? el('img', { src: spriteOf(house.settings), alt: nm(house.id) }) : null,
    el('div', {}, el('div', { class: 'label' }, 'Полученная способность'), el('b', {}, nm(house.id)),
      el('div', { class: 'desc', html: renderDesc(it, data.text.descs[`${house.id}_desc`]) })));
}
function houseTalentBlock(s) {
  if (data.meta.engine?.mergeV23 && (s.directHouse || s.v24House)) return null;
  const targets = s.directHouse?.targets ?? s.grantedAbility?.targets ?? s.nativeGrantTargets;
  if (!data.meta.engine?.mergeV21 || !targets?.length) return null;
  const owned = ownedFamilies();
  const ids = [...new Map(targets.map(id => [famOf(id), id])).values()];
  return el('div', { class: 'house-talent' }, el('div', { class: 'label' }, s.directHouse ? 'Связанные челы' : 'Талант'),
    el('div', { class: 'house-talent-faces' }, ids.map(id => {
      const own = ownership(id, owned);
      return ownedSprite(id, own?.cls === 'have-link' ? null : own, true);
    })));
}
function iconImg(file) { const src = asset(`res://roulette_interface/Icons_tags/${file}`); return src ? el('img', { class: 'ico', src, alt: '' }) : null; }


// ---- лог ----
function deskLog() {
  const h = game.roulette.history;
  const f = ui.logFilter;
  const items = h.filter((x) => !f || x.kind === f).slice(-300);
  const filter = el('select', { id: 'logFilter', onchange: (e) => { ui.logFilter = e.target.value; ui.deskSig = ''; } },
    [['', 'все события'], ['phase', 'фазы'], ['score', 'очки'], ['buff', 'рост $'], ['kill', 'удаления'], ['ticket', 'билеты'], ['swap', 'превращения']].map(([v, t]) => el('option', { value: v, selected: v === f }, t)));
  return [el('div', { class: 'row' }, filter, el('span', { class: 'faint mono' }, `${h.length} записей`)),
    el('div', { class: 'log' }, items.map((x) => el('div', { class: x.kind }, x.msg)))];
}

// ---- симуляция ----
function deskSim() {
  const s = prefs.sim;
  const simVariants = variantsIndex.variants.filter((v) => v.id !== 'audience_v1');
  const picked = s.picked || simVariants.map((v) => v.id);
  const runs = el('input', { type: 'number', id: 'simRuns', min: 1, max: 500, value: s.runs });
  const seed = el('input', { type: 'number', id: 'simSeed', value: s.seed });
  const qm = el('input', { type: 'number', id: 'simQuota', step: 0.05, min: 0.01, value: prefs.quotaMult });
  const checks = simVariants.map((v) => el('label', { class: 'inline' }, el('input', {
    type: 'checkbox', checked: picked.includes(v.id), onchange: (e) => { const set = new Set(s.picked || variantsIndex.variants.map((x) => x.id)); if (e.target.checked) set.add(v.id); else set.delete(v.id); s.picked = [...set]; savePrefs(); },
  }), v.title));
  const out = [el('section', {}, el('h2', {}, 'Массовая проверка ботом'),
    el('p', { class: 'muted', style: 'margin:0' }, 'Бот играет «жадно»: стреляет в самых слабых, ставит здания к самым дорогим персонажам, жмёт, чтобы остановиться на лучшем, берёт из паков персонажа с наибольшим $. Цифры сравнивают варианты данных между собой, это не прогноз для живого игрока. Сиды одинаковые для всех вариантов.'),
    el('div', { class: 'row' }, el('label', { class: 'inline', for: 'simRuns' }, 'Забегов', runs), el('label', { class: 'inline', for: 'simSeed' }, 'Первый seed', seed), el('label', { class: 'inline', for: 'simQuota' }, 'Множитель квот', qm)),
    el('div', { class: 'row' }, checks),
    el('button', { class: 'btn primary', disabled: ui.simRunning, onclick: () => { s.runs = +runs.value; s.seed = +seed.value; prefs.quotaMult = +qm.value || 1; savePrefs(); runSim(); } }, ui.simRunning ? `Считаю… ${ui.simProgress || ''}` : 'Запустить'))];
  if (ui.sim) out.push(...simResults(ui.sim));
  return out;
}

async function runSim() {
  const s = prefs.sim;
  const picked = (s.picked || variantsIndex.variants.map((v) => v.id)).filter((id) => id !== 'audience_v1' && variantsIndex.variants.some((v) => v.id === id));
  ui.simRunning = true;
  ui.sim = { runs: s.runs, seed: s.seed, quotaMult: prefs.quotaMult, results: {} };
  const total = picked.length * s.runs;
  let done = 0;
  for (const id of picked) {
    const b = await loadBundle(id);
    const list = [];
    for (let i = 0; i < s.runs; i++) {
      list.push(playRun(b, { seed: s.seed + i, quotaMult: prefs.quotaMult, quirks: prefs.quirks, timeScale: 4 }));
      done++;
      ui.simProgress = `${done}/${total}`;
      ui.simVersion = (ui.simVersion || 0) + 1;
      if (done % 2 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    ui.sim.results[id] = list;
  }
  ui.simRunning = false;
  ui.simVersion = (ui.simVersion || 0) + 1;
}

// второй график: сколько персонажей бот «открывает» за забег, если коллекция каждый раз пустая (как в коллекции:
// побывал в колоде или на треке). Столбец — в среднем открыто к концу раунда; забег, который проигран раньше, держит
// своё итоговое число до конца.
function colPoolOf(b) {
  const prev = new Map(b.replaceOnTrigger.filter((x) => x.onBallStop).map((x) => [x.replacementItem, x.itemToReplace]));
  const next = new Set(b.replaceOnTrigger.filter((x) => x.onBallStop).map((x) => x.itemToReplace));
  const root = (id) => { let c = id; for (let i = 0; i < 10 && prev.has(c); i++) c = prev.get(c); return c; };
  const roots = new Set();
  for (const dk of Object.values(b.decks)) for (const id of dk.settings || []) if (b.items[id]?.type === 'Card') roots.add(root(id));
  for (const r of b.replaceItems) if (b.items[r.replacementItem]?.type === 'Card') roots.add(root(r.replacementItem));
  return new Set([...roots].filter((id) => next.has(id)));
}
function openedChart(id, list, maxRound, color) {
  if (!list[0]?.seenAt) return null;
  const pool = colPoolOf(bundles[id]);
  const opened = (r, upTo = Infinity) => Object.entries(r.seenAt).filter(([x, rd]) => pool.has(x) && rd <= upTo).length;
  const avg = list.reduce((a, r) => a + opened(r), 0) / list.length;
  const ups = list.reduce((a, r) => a + r.upgrades.length, 0) / list.length;
  const byRound = Array.from({ length: maxRound }, (_, i) => list.reduce((a, r) => a + opened(r, i), 0) / list.length);
  const peak = Math.max(pool.size, 1);
  return el('div', {},
    el('div', { class: 'label', style: 'margin-top:8px' }, `Открыто персонажей за забег (коллекция с нуля): в среднем ${avg.toFixed(1)} из ${pool.size} (${Math.round((100 * avg) / pool.size)}%), прокачек ${ups.toFixed(1)}`),
    el('div', { class: 'hist', style: `--c:${color}` }, byRound.map((v, i) => el('i', { style: `height:${(v / peak) * 100}%`, title: `к концу раунда ${i + 1}: ${v.toFixed(1)} из ${pool.size}` }))),
    el('div', { class: 'hist-x' }, byRound.map((_, i) => el('span', {}, (i + 1) % 4 === 0 || i === 0 ? i + 1 : ''))),
    el('div', { class: 'muted', style: 'font-size:calc(12px * var(--ui))' }, 'Высота столбца — сколько персонажей в среднем открыто к концу раунда (100% — вся коллекция). Проигранный забег держит своё итоговое число.'));
}
function simResults(sim) {
  const out = [];
  const ids = Object.keys(sim.results);
  const maxRound = Math.max(...Object.values(bundles).map((b) => b.sprints.main_sprint.quota.length));
  const palette = ['var(--bulb)', 'var(--blue)', 'var(--green)', 'var(--red)'];
  const rows = [];
  ids.forEach((id, k) => {
    const list = sim.results[id];
    const cleared = list.map((r) => r.roundsCleared).sort((a, b) => a - b);
    const avg = cleared.reduce((a, b) => a + b, 0) / cleared.length;
    const med = cleared[Math.floor(cleared.length / 2)];
    const title = variantsIndex.variants.find((v) => v.id === id)?.title || id;
    const counts = Array.from({ length: maxRound + 1 }, (_, i) => cleared.filter((c) => c === i).length);
    const peak = Math.max(...counts, 1);
    const avgTickets = list.reduce((a, r) => a + r.rounds.reduce((x, y) => x + y.ticketsEarned, 0), 0) / list.length;
    rows.push({ title, avg, med, best: cleared.at(-1), reach: (n) => list.filter((r) => r.roundsCleared >= n).length / list.length });
    out.push(el('div', { class: 'simcard' },
      el('div', { class: 'spread' }, el('h2', {}, title), el('span', { class: 'mono' }, `ср. ${avg.toFixed(2)} · мед. ${med} · лучш. ${cleared.at(-1)}`)),
      el('div', { class: 'label' }, 'Закрыто раундов, распределение'),
      el('div', { class: 'hist', style: `--c:${palette[k % palette.length]}` }, counts.map((c, i) => el('i', { style: `height:${(c / peak) * 100}%`, title: `${i} раундов: ${c}` }))),
      el('div', { class: 'hist-x' }, counts.map((_, i) => el('span', {}, i % 4 === 0 ? i : ''))),
      el('div', { class: 'muted', style: 'font-size:calc(12px * var(--ui))' }, `Билетов заработано за забег в среднем: ${avgTickets.toFixed(1)}`),
      openedChart(id, list, maxRound, palette[k % palette.length])));
  });
  const marks = [2, 3, 4, 5, 6, 8, 12, 16, 24].filter((n) => n <= maxRound);
  out.unshift(el('section', {}, el('h3', {}, `Доля забегов, закрывших N раундов · ${sim.runs} забегов, квоты ×${sim.quotaMult}`),
    el('div', { class: 'scroll-x' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Вариант'), marks.map((n) => el('th', { class: 'num' }, `≥${n}`)))),
      el('tbody', {}, rows.map((r) => el('tr', {}, el('td', {}, r.title), marks.map((n) => el('td', { class: 'num' }, `${Math.round(r.reach(n) * 100)}%`)))))))));
  return out;
}

// ---- движок и данные ----
// ---- граф комбо (вкладка «Граф комбо»): все персонажи по семействам (ярусы прокачки — один узел), рецепт «A + B → C» —
// линии от обоих участников к результату. Ось X — заработок чела ($ базы; в Мерже v22 его задаёт ГД на листе «Челы»),
// колонки — одинаковый $, расстояние — по логарифму $. Обводка: магазин / мерж. Порядок в колонках — барицентры
// (меньше пересечений). Наведение — рецепты персонажа (откуда он берётся и во что входит), клик — закрепить ----
function comboGraph() {
  if (ui.comboGraph?.data === data) return ui.comboGraph;
  const prev = new Map();
  for (const x of data.replaceOnTrigger) if (x.onBallStop) for (const r of [x.replacementItem, ...(x.replacementItems || [])]) prev.set(r, x.itemToReplace);
  const root = (id) => { let c = id.split('~')[0]; for (let i = 0; i < 6 && prev.has(c); i++) c = prev.get(c); return c; };
  const chel = (id) => data.items[id]?.type === 'Card';
  const recs = new Map();
  for (const r of data.replaceItems) {
    if (!chel(r.itemToReplace) || !chel(r.replacementItem)) continue;
    const a = root(r.itemToReplace), z = root(r.replacementItem);
    for (const b of new Set(r.conditionItems.filter(chel).map(root))) { const k = `${[a, b].sort().join('+')}>${z}`; if (!recs.has(k)) recs.set(k, { a, b, z }); }
  }
  const list = [...recs.values()].map((r, i) => ({ ...r, i }));
  const fams = new Set(Object.keys(data.items).filter(chel).map(root).filter((id) => data.items[id]));
  const inRec = new Set(list.flatMap((r) => [r.a, r.b, r.z]));
  const lv = new Map([...inRec].map((f) => [f, 0]));
  for (let it = 0; it < 30; it++) {
    let changed = false;
    for (const f of inRec) {
      const rs = list.filter((r) => r.z === f);
      if (!rs.length) continue;
      const v = Math.min(...rs.map((r) => Math.max(lv.get(r.a), lv.get(r.b)) + 1));
      if (v !== lv.get(f) && v < 20) { lv.set(f, v); changed = true; }
    }
    if (!changed) break;
  }
  // магазин: в Мерже v22 — уровень 0 таблицы, иначе — всё, что не получить мержем
  const shopIds = data.mergeV21?.shopIds ? new Set(data.mergeV21.shopIds.map(root)) : null;
  const shop = (f) => (shopIds ? shopIds.has(f) : !list.some((r) => r.z === f));
  // получить можно: магазин или рецепт из получаемых участников
  // челы магазина без рецептов тоже стоят в колонке своего $
  const nodes = new Set([...inRec, ...(shopIds ? [...shopIds].filter((f) => data.items[f]) : [])]);
  const ok = new Set([...nodes].filter(shop));
  for (let it = 0; it < 60; it++) { const n = ok.size; for (const r of list) if (ok.has(r.a) && ok.has(r.b)) ok.add(r.z); if (ok.size === n) break; }
  const tm = new Map([...nodes].map((f) => [f, ok.has(f) ? data.items[f]?.moneyValue ?? 0 : Infinity]));
  const times = [...new Set([...tm.values()].filter(Number.isFinite))].sort((a, b) => a - b);
  const cols = times.map((t) => [...nodes].filter((f) => tm.get(f) === t));
  const rest = [...fams].filter((f) => !nodes.has(f) || !Number.isFinite(tm.get(f))).sort((x, y) => nm(x).localeCompare(nm(y), 'ru'));
  const depth = cols.length - 1;
  // барицентры: колонки 1…N — по входам слева, колонка 0 — по результатам справа; несколько проходов
  const pos = new Map();
  const place = () => cols.forEach((c) => c.forEach((f, i) => pos.set(f, i)));
  cols[0].sort((x, y) => nm(x).localeCompare(nm(y), 'ru'));
  place();
  const bary = (f, side) => { const ns = side === 'in' ? list.filter((r) => r.z === f).flatMap((r) => [r.a, r.b]) : list.filter((r) => r.a === f || r.b === f).map((r) => r.z); const ps = ns.map((n) => pos.get(n)).filter((v) => v != null); return ps.length ? ps.reduce((s, v) => s + v, 0) / ps.length : pos.get(f); };
  for (let sweep = 0; sweep < 6; sweep++) {
    for (let k = 1; k <= depth; k++) { const b = new Map(cols[k].map((f) => [f, bary(f, 'in')])); cols[k].sort((x, y) => b.get(x) - b.get(y)); place(); }
    for (let k = depth - 1; k >= 0; k--) { const b = new Map(cols[k].map((f) => [f, bary(f, 'out')])); cols[k].sort((x, y) => b.get(x) - b.get(y)); place(); }
  }
  ui.comboGraph = { data, list, cols, rest, lv, tm, times, shop };
  return ui.comboGraph;
}
function deskCombos() {
  const G = comboGraph();
  const NW = 168, NH = 36, CW = 236, RH = 44, TOP = 30, PAD = 10;
  const allCols = [...G.cols, G.rest];
  // x — по логарифму $ (шаг ×1.7 ≈ CW), но колонки не наезжают друг на друга
  const lg = (m) => Math.log(Math.max(1, m) / Math.max(1, G.times[0] || 1)) / Math.log(1.7);
  const colX = [];
  allCols.forEach((c, k) => colX.push(Math.max(PAD + (k < G.times.length ? lg(G.times[k]) : lg(G.times.at(-1)) + 1) * CW, k ? colX[k - 1] + NW + 28 : PAD)));
  // первая колонка и «Без комбо» — подряд сверху; результат — на высоте своих участников (средняя), наложения сдвигаются вниз
  const xy = new Map();
  allCols.forEach((c, k) => {
    const x = colX[k];
    if (k === 0 || k === G.cols.length) { c.forEach((f, i) => xy.set(f, [x, TOP + i * RH])); return; }
    const want = c.map((f) => { const ins = G.list.filter((r) => r.z === f).flatMap((r) => [r.a, r.b]).map((n) => xy.get(n)?.[1]).filter((v) => v != null); return [f, ins.length ? ins.reduce((a, b) => a + b, 0) / ins.length : TOP]; }).sort((a, b) => a[1] - b[1]);
    let y = -Infinity;
    for (const [f, w] of want) { y = Math.max(w, y + RH); xy.set(f, [x, y]); }
  });
  const H = Math.max(...[...xy.values()].map(([, y]) => y)) + RH - TOP;
  const W = PAD + colX.at(-1) + NW, HH = TOP + H + PAD;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'cg-edges'); svg.setAttribute('width', W); svg.setAttribute('height', HH); svg.setAttribute('viewBox', `0 0 ${W} ${HH}`);
  const edgesOf = new Map();
  for (const r of G.list) {
    const hue = Math.round((r.i * 137.5) % 360), [zx, zy] = xy.get(r.z);
    for (const f of [r.a, r.b]) {
      // участник может зарабатывать больше результата: тогда линия идёт справа налево
      const [x, y] = xy.get(f), back = x > zx, x1 = back ? x : x + NW, y1 = y + NH / 2, x2 = back ? zx + NW : zx, y2 = zy + NH / 2, mx = (x1 + x2) / 2;
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`);
      path.setAttribute('class', 'cg-edge'); path.style.setProperty('--h', hue);
      svg.append(path);
      for (const n of [r.a, r.b, r.z]) (edgesOf.get(n) || edgesOf.set(n, []).get(n)).push({ path, r });
    }
  }
  const info = el('div', { class: 'cg-info muted' }, 'Наведите на персонажа — его рецепты; клик закрепляет.');
  const nodes = new Map();
  const recText = (r) => `${nm(r.a)} + ${nm(r.b)} → ${nm(r.z)}`;
  const highlight = (f) => {
    canvas.classList.toggle('focus', !!f);
    for (const p of svg.querySelectorAll('.cg-edge.on')) p.classList.remove('on');
    for (const n of nodes.values()) n.classList.remove('on', 'sel');
    if (!f) { info.textContent = 'Наведите на персонажа — его рецепты; клик закрепляет.'; return; }
    const rs = new Set();
    for (const { path, r } of edgesOf.get(f) || []) { path.classList.add('on'); rs.add(r); }
    for (const r of rs) for (const n of [r.a, r.b, r.z]) nodes.get(n)?.classList.add('on');
    nodes.get(f)?.classList.add('sel');
    const made = [...rs].filter((r) => r.z === f), used = [...rs].filter((r) => r.z !== f);
    const t = G.tm.get(f);
    info.replaceChildren(el('b', {}, nm(f)), Number.isFinite(t) ? ` · $${fmt(t)} · ${G.shop(f) ? 'магазин' : 'мерж'}` : ' · не получить',
      made.length ? el('div', {}, 'Получается: ', made.map(recText).join('; ')) : el('div', { class: 'faint' }, 'Мержем не получить'),
      used.length ? el('div', {}, 'Входит в: ', used.map(recText).join('; ')) : el('div', { class: 'faint' }, 'Ни во что не мержится'));
  };
  const canvas = el('div', { class: 'cg-canvas', style: `width:${W}px;height:${HH}px` }, svg,
    allCols.map((c, k) => el('div', { class: 'cg-col', style: `left:${colX[k]}px;width:${NW}px` }, k < G.cols.length ? `$${fmt(G.times[k])} · ${c.length}` : `Без комбо · ${c.length}`)));
  for (const [f, [x, y]] of xy) {
    const s = data.items[f];
    const h = hov(s); // подсказка персонажа — как везде; её обработчики дополняются подсветкой рецептов
    const src = !G.rest.includes(f) ? (G.shop(f) ? ' cg-shop' : ' cg-merge') : G.shop(f) ? ' cg-shop' : '';
    const n = el('button', { class: `cg-node rar-${(s.rarity || 'none').toLowerCase()}${src}`, style: `left:${x}px;top:${y}px;width:${NW}px;height:${NH}px`, ...h,
      onmouseenter: (e) => { h.onmouseenter(e); if (!ui.comboSel) highlight(f); }, onmouseleave: (e) => { h.onmouseleave(e); if (!ui.comboSel) highlight(null); },
      onclick: () => { ui.comboSel = ui.comboSel === f ? null : f; highlight(ui.comboSel); } },
    spriteOf(s) ? el('img', { src: spriteOf(s), alt: '' }) : el('span', { class: 'mini' }, nm(f).slice(0, 2)), el('span', { class: 'cg-name' }, nm(f)));
    nodes.set(f, n); canvas.append(n);
  }
  const zoomBox = el('div', { class: 'cg-zoom', style: `width:${W}px;height:${HH}px` }, canvas);
  const setZoom = (z) => { ui.comboZoom = Math.min(1.5, Math.max(0.3, z)); canvas.style.transform = `scale(${ui.comboZoom})`; zoomBox.style.width = `${W * ui.comboZoom}px`; zoomBox.style.height = `${HH * ui.comboZoom}px`; zl.textContent = `${Math.round(ui.comboZoom * 100)}%`; };
  const zl = el('span', { class: 'mono' }, '');
  const bar = el('div', { class: 'cg-bar' }, el('span', { class: 'muted' }, `Рецептов ${G.list.length} · персонажей ${xy.size} · ось — заработок чела, $ `,
      el('span', { class: 'cg-legend cg-shop' }, 'магазин'), ' ', el('span', { class: 'cg-legend cg-merge' }, 'мерж')),
    el('span', { class: 'cg-tools' }, el('button', { class: 'btn small', onclick: () => setZoom((ui.comboZoom || 1) - 0.1), 'aria-label': 'Мельче' }, '−'), zl,
      el('button', { class: 'btn small', onclick: () => setZoom((ui.comboZoom || 1) + 0.1), 'aria-label': 'Крупнее' }, '+')));
  setZoom(ui.comboZoom || 0.8);
  if (ui.comboSel && nodes.has(ui.comboSel)) highlight(ui.comboSel); else ui.comboSel = null;
  return [bar, info, el('div', { class: 'cg-scroll' }, zoomBox)];
}

function deskEngine() {
  const g = game;
  const seedIn = el('input', { type: 'number', id: 'seedIn', value: g.seed });
  const qm = el('input', { type: 'number', id: 'quotaIn', step: 0.05, min: 0.01, value: prefs.quotaMult });
  const out = [el('section', {}, el('h2', {}, 'Забег'),
    el('div', { class: 'muted' }, data.meta.title, ' · ', el('span', { class: 'mono' }, `стадия ${g.currentStage}`)),
    el('small', { class: 'faint' }, `таблицы от ${new Date(data.meta.pulledAt).toLocaleString('ru-RU')}`),
    el('div', { class: 'row' }, el('label', { class: 'inline', for: 'seedIn' }, 'Seed', seedIn), el('label', { class: 'inline', for: 'quotaIn' }, 'Квоты ×', qm),
      el('button', { class: 'btn', onclick: () => { prefs.quotaMult = +qm.value || 1; savePrefs(); newGame(+seedIn.value); } }, 'Перезапустить')),
    el('div', { class: 'row' }, el('button', { class: 'btn small', onclick: () => { g.tickets += 10; ui.sideSig = ''; ui.deskSig = ''; } }, '+10 билетов (чит)'),
      el('button', { class: 'btn small', onclick: () => { g.roulette.moneyScore = g.roulette.moneyQuota; ui.sideSig = ''; } }, 'Заполнить квоту (чит)')))];
  out.push(el('section', {}, el('h2', {}, 'Особенности движка'),
    el('p', { class: 'muted', style: 'margin:0' }, 'Места, где игра ведёт себя не так, как написано в таблицах. По умолчанию прототип повторяет билд. Переключатель действует сразу.'),
    Object.entries(QUIRKS_INFO).map(([k, info]) => el('label', { class: 'toggle' },
      el('input', { type: 'checkbox', checked: !!prefs.quirks[k], onchange: (e) => { prefs.quirks[k] = e.target.checked; g.quirks[k] = e.target.checked; savePrefs(); ui.engineVersion = (ui.engineVersion || 0) + 1; } }),
      el('span', {}, info.title, el('span', { class: 'faint' }, prefs.quirks[k] === info.game ? ' · как в игре' : ` · в игре ${info.game ? 'включено' : 'выключено'}`)), el('small', {}, info.note)))));
  const m = data.meta;
  out.push(el('section', {}, el('h2', {}, `Данные: ${m.title}`),
    el('dl', { class: 'kv' }, el('dt', {}, 'Таблицы'), el('dd', {}, new Date(m.pulledAt).toLocaleString('ru-RU')), el('dt', {}, 'Сборка'), el('dd', {}, new Date(m.builtAt).toLocaleString('ru-RU')),
      el('dt', {}, 'Ветка ассетов'), el('dd', {}, m.gameRef), el('dt', {}, 'Предметов'), el('dd', {}, Object.keys(data.items).length),
      el('dt', {}, 'Механик'), el('dd', {}, Object.values(data.items).reduce((a, i) => a + i.mechanics.length, 0))),
    m.patches.length ? m.patches.map((p) => el('div', { class: 'mech' }, el('div', { class: 'kind' }, `патч ${p.id}`), el('div', {}, el('b', {}, p.title)), el('div', { class: 'muted', style: 'font-size:calc(12.5px * var(--ui))' }, p.description))) : el('p', { class: 'muted', style: 'margin:0' }, 'Без патчей: ровно то, что лежит в таблицах.'),
    m.patchLog.length ? el('div', { class: 'log' }, m.patchLog.map((l) => el('div', {}, l))) : null,
    m.warnings.length ? el('section', {}, el('h3', {}, `Предупреждения парсера (${m.warnings.length})`), el('div', { class: 'log' }, m.warnings.map((w) => el('div', { class: 'kill' }, w)))) : null));
  out.push(el('section', {}, el('h3', {}, 'Как обновить'),
    el('div', { class: 'log' }, ['cd ~/projects/pod-prototype', 'npm run pull     # таблицы → data/raw + data/entities', 'npm run assets   # спрайты из git игры', 'npm run build    # патчи → dist/data/*.json'].map((l) => el('div', {}, l)))));
  return out;
}

// Отладка из консоли браузера: pod.game — текущий забег, pod.data — данные варианта
Object.assign(window.pod, { STATE, Item, comboPreview });

boot();
