import { rouletteGuns, nextGun } from './roulette-guns.js?v=c555465288';
import { newV24State, v24Income, v24PermanentMoney, v24ArtifactEvent, v24HouseFit, v24OwnsFixedHouse, v24ShopOffer, houseMechanicAtValue } from './merge-v24-engine.js?v=c555465288';
import { awakeningCost, awakeningCandidates, canAwaken, beginAwakening, chooseAwakening, inheritAwakening } from './merge-v22-engine.js?v=c555465288';
import { directHouseSuggests, runDirectHouseEvent } from './merge-v22-houses.js?v=c555465288';
import { V29_DRAFT_PACKS, V29_HOUSE_OBJECTIVES, V29_OBJECTIVE_POOLS, newV29Objective } from './merge-v29-data.js?v=c555465288';
// Движок прототипа PoD — построчный порт игровой логики из preess-or-die (ветка gun2):
//   roulette/roulette.gd, roulette_cell_instance.gd, roulette_item_instance.gd, roulette_runner_instance.gd,
//   roulette/mechanics/*.gd, roulette_data/field/roulette_field_settings(.gd/.tres), tag_colored.gd,
//   roulette_data/deck/*.gd, main/gamecycle.gd, roulette_interface/3d/gun_3d/gun_3d.gd (логика пистолета),
//   roulette_interface/3d/rostrum/rostrum.gd, camera_swapper_tvshow.gd (переходы состояний).
// Особенности движка, которые в игре работают «не как написано в таблице», воспроизведены как есть;
// часть из них можно переключить в QUIRKS (по умолчанию — поведение игры).

export const QUIRKS_INFO = {
  colorChangeEvent: { title: 'Событие ColorChange при перекраске', game: false, note: 'В gun2 и dev событие ColorChange нигде не отправляется: механики «при перекраске» не срабатывают никогда.' },
  replaceSideTerms: { title: 'ReplaceItem: условия SameSide/OppositeSide/Side*', game: false, note: 'В check_replace_rule_fufilled для сторон массив координат добавляется одним элементом, поэтому условие никогда не выполняется.' },
  notSameMutatesPalette: { title: 'NotSame навсегда убирает цвет из палитры', game: true, note: 'TagColored.get_tag_from_type с NotSame делает erase() в общей статической палитре.' },
  demoCutoff: { title: 'Обрыв демо после награды на стадии 2', game: true, off: true, note: 'camera_swapper_tvshow.gd: если следующий раунд — стадия 2, а открыт экран награды, игра переходит в поражение (с текущим конфигом — после 9-го раунда). В прототипе по умолчанию выключено, чтобы проверять забег целиком.' },
  durationHitsNewItem: { title: 'Временная прибавка снимается с нового персонажа клетки', game: true, off: true, note: 'roulette_cell_instance.gd: DurationedAddValue хранится в клетке; если персонаж умер или превратился до конца срока, прибавку снимают с того, кто стоит в клетке сейчас (Силуэт уходит в минус). В прототипе по умолчанию выключено: прибавка пропадает вместе со своим персонажем.' },
  cellKeepsTags: { title: 'Выданный тег остаётся у клетки навсегда', game: true, off: true, note: 'roulette_mechanics_add_tag.gd «дать» пишет тег и персонажу, и клетке (cell.tags), а клетка его никогда не сбрасывает: любой следующий персонаж на этой клетке тоже считается, например, Criminal (и его убивает «Зал суда»). В прототипе по умолчанию выключено: выданные теги уходят вместе с персонажем.' },
  cornerRightUpBug: { title: 'MyPositionReq: угол (9,2) считается CornerRightDown', game: true, note: 'get_place_conditions_arr помечает правый верхний угол как CornerRightDown.' },
};
export const defaultQuirks = () => Object.fromEntries(Object.entries(QUIRKS_INFO).map(([k, v]) => [k, v.off ? false : v.game]));

export function rankRoundIncome(items) {
  return [...items.values()].filter(entry => entry.money)
    .sort((a, b) => b.money - a.money || a.item.uid - b.item.uid);
}

// ---- случайность --------------------------------------------------------------------------------

export class Rng {
  constructor(seed = 1) { this.seed = seed >>> 0; this.s = this.seed || 1; }
  next() { // mulberry32
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  pick(arr) { return arr.length ? arr[Math.floor(this.next() * arr.length)] : null; }
}

// ---- поле ---------------------------------------------------------------------------------------

const K = (x, y) => x * 100 + y;
const NOCOORD = -1; // у артефактов нет клетки (в игре Vector2i(999, 999))
const KX = (k) => Math.floor(k / 100);
const KY = (k) => k % 100;
export { K, KX, KY };

const V = (list) => list.map(([x, y]) => K(x, y));
const FIELD_TAGS = {
  Build: V([[2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1], [9, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [1, 7], [1, 8], [1, 9], [2, 10], [3, 10], [4, 10], [5, 10], [6, 10], [7, 10], [8, 10], [9, 10], [10, 2], [10, 3], [10, 4], [10, 5], [10, 6], [10, 7], [10, 8], [10, 9]]),
  Corner: V([[2, 2], [9, 2], [9, 9], [2, 9]]),
  CornerLeftDown: V([[2, 9]]), CornerLeftUp: V([[2, 2]]), CornerRightDown: V([[9, 9]]), CornerRightUp: V([[9, 2]]),
  Road: V([[2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [9, 2], [9, 3], [9, 4], [9, 5], [9, 6], [9, 7], [9, 8], [9, 9], [8, 9], [7, 9], [6, 9], [5, 9], [4, 9], [3, 9], [2, 9], [2, 8], [2, 7], [2, 6], [2, 5], [2, 4], [2, 3]]),
  SideDown: V([[2, 9], [3, 9], [4, 9], [5, 9], [6, 9], [7, 9], [8, 9], [9, 9], [9, 10], [2, 10], [3, 10], [4, 10], [5, 10], [6, 10], [7, 10], [8, 10]]),
  SideLeft: V([[2, 2], [2, 3], [2, 4], [2, 5], [2, 6], [2, 7], [2, 8], [2, 9], [1, 9], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [1, 7], [1, 8]]),
  SideRight: V([[9, 2], [10, 2], [10, 9], [9, 9], [9, 8], [9, 7], [9, 6], [9, 5], [9, 4], [9, 3], [10, 3], [10, 4], [10, 5], [10, 6], [10, 7], [10, 8]]),
  SideUp: V([[9, 1], [9, 2], [8, 2], [7, 2], [6, 2], [5, 2], [4, 2], [3, 2], [2, 2], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1]]),
  corner: V([[2, 2], [9, 2], [9, 9], [2, 9]]),
  'Сorner': V([[2, 2], [9, 2], [9, 9], [2, 9]]),
};
const RULE_SIDE = ['SideLeft', 'SideRight', 'SideUp', 'SideDown'];
const RULE_OPPOSITE = { SideLeft: ['SideRight'], SideRight: ['SideLeft'], SideUp: ['SideDown'], SideDown: ['SideUp'] };
const RULE_DIFFERENT = { SideLeft: ['SideUp', 'SideRight', 'SideDown'], SideRight: ['SideLeft', 'SideUp', 'SideDown'], SideUp: ['SideLeft', 'SideRight', 'SideDown'], SideDown: ['SideLeft', 'SideUp', 'SideRight'] };

export class Field {
  constructor() {
    this.tagToCoords = FIELD_TAGS;
    this.center = [5.5, 5.5];
    this.coordToTags = new Map();
    for (const [tag, coords] of Object.entries(this.tagToCoords)) {
      for (const c of coords) {
        if (!this.coordToTags.has(c)) this.coordToTags.set(c, []);
        this.coordToTags.get(c).push(tag);
      }
    }
    this.road = [...this.tagToCoords.Road];
    this.roadSet = new Set(this.road);
  }
  coordTags(c) { return this.coordToTags.get(c) || []; }
  sides(c) { return this.coordTags(c).filter((t) => RULE_SIDE.includes(t)); }
  coordsByRules(tags, mode = 'Normal', inverse = false) {
    const out = new Set();
    for (const tag of tags) {
      if (mode === 'Normal') for (const c of this.tagToCoords[tag] || []) out.add(c);
      else {
        const rule = mode === 'Opposite' ? RULE_OPPOSITE : RULE_DIFFERENT;
        if (tag in rule) for (const o of rule[tag]) { if (tags.includes(o)) continue; for (const c of this.tagToCoords[o]) out.add(c); }
      }
    }
    if (inverse) {
      const inv = [];
      for (const c of this.coordToTags.keys()) if (!out.has(c)) inv.push(c);
      return inv;
    }
    return [...out];
  }
  relative(coord, place) {
    if (/^Ahead[1-3]$/.test(place)) {
      const start = this.road.indexOf(coord);
      const length = Number(place.at(-1));
      return start < 0 ? [] : Array.from({ length }, (_, i) => this.road[(start + i + 1) % this.road.length]);
    }
    switch (place) {
      case 'MyPosition': return this.coordToTags.has(coord) ? [coord] : [];
      case 'Near': {
        if (coord < 0) return [];
        const x = KX(coord), y = KY(coord);
        return [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([dx, dy]) => K(x + dx, y + dy)).filter((c) => this.coordToTags.has(c));
      }
      case 'SameSide': { const s = this.sides(coord); return s.length ? this.coordsByRules(s) : []; }
      case 'DifferentSide': { const s = this.sides(coord); return s.length ? this.coordsByRules(s, 'Different') : []; }
      case 'OppositeSide': { const s = this.sides(coord); return s.length ? this.coordsByRules(s, 'Opposite') : []; }
      case 'OppositeCell': {
        const axes = new Set();
        for (const s of this.sides(coord)) {
          if (s.includes('Up') || s.includes('Down')) axes.add(1);
          if (s.includes('Left') || s.includes('Right')) axes.add(0);
        }
        const p = [KX(coord), KY(coord)];
        for (const a of axes) p[a] = this.center[a] - (p[a] - this.center[a]);
        const oc = K(Math.round(p[0]), Math.round(p[1]));
        return this.coordToTags.has(oc) ? [oc] : [];
      }
      case 'Road': case 'Card': return this.coordsByRules(['Road']);
      case 'NotRoad': return this.coordsByRules(['Road'], 'Normal', true);
      case '': case 'All': return [...this.coordToTags.keys()];
      default: return this.coordsByRules([place]);
    }
  }
}
const intersects = (a, b) => { const s = new Set(b); return a.filter((c) => s.has(c)); };
const unique = (a) => [...new Set(a)];

// ---- цвета (TagColored) -------------------------------------------------------------------------

export const COLOR_TAGS = {
  Blue: { id: 'Blue', name: 'Синий', rgb: [0, 0.1667, 1] },
  Green: { id: 'Green', name: 'Зеленый', rgb: [0, 0.8, 0] },
  Red: { id: 'Red', name: 'Красный', rgb: [1, 0, 0] },
  Yellow: { id: 'Yellow', name: 'Желтый', rgb: [1, 1, 0] },
  Gray: { id: 'Gray', name: 'Серый', rgb: [0.745, 0.745, 0.745] },
  Dark: { id: 'Dark', name: 'Тёмный', rgb: [0.45, 0.45, 0.45] },
  Purple: { id: 'Purple', name: 'Фиолетовый', rgb: [0.58, 0, 0.827] },
};

class Palette {
  constructor(game) {
    this.game = game;
    this.DEFAULT = { Blue: COLOR_TAGS.Blue, Green: COLOR_TAGS.Green, Red: COLOR_TAGS.Red, Yellow: COLOR_TAGS.Yellow };
    this.MONO = { Gray: COLOR_TAGS.Gray, Dark: COLOR_TAGS.Dark };
  }
  fromTypes(types, map = this.DEFAULT) {
    const fin = [];
    for (const t of types) {
      if (t in map || t === 'NoColor') fin.push(t);
      else if (t in COLOR_TAGS) { map[t] = COLOR_TAGS[t]; fin.push(t); }
    }
    return fin.length ? this.fromType(this.game.rng.pick(fin), map) : null;
  }
  fromType(type, map = this.DEFAULT, prev = 'NoColor') {
    if (type in map) return map[type];
    if (type === 'NoColor') return COLOR_TAGS.Gray;
    if (type === 'Random') return this.game.rng.pick(Object.values(map));
    if (type === 'NotSame') {
      if (this.game.quirks.notSameMutatesPalette) { delete map[prev]; return this.game.rng.pick(Object.values(map)); }
      return this.game.rng.pick(Object.values(map).filter((c) => c.id !== prev));
    }
    return null;
  }
  static compare(a, b, type) {
    switch (type) {
      case 'Same': return a === b || (!!a && !!b && a.id === b.id);
      case 'NotSame': return a !== b;
      case '': case 'Any': return true;
      default: return !!a && a.id === type;
    }
  }
}
const compareColor = Palette.compare;

// ---- математика значений ------------------------------------------------------------------------

function modify(value, mod, type, log) {
  switch (type) {
    case 'setter': return mod;
    case 'subtraction': case '-': return value - mod;
    case 'division': case '/': if (Math.abs(mod) < 1e-9) { log?.('Деление на 0'); return value; } return value / mod;
    case 'multiplication': case '*': return value * mod;
    case 'addition': case '+': return value + mod;
    default: log?.(`Неизвестное действие «${type}» — значение не изменено`); return value;
  }
}
const isZero = (v) => Math.abs(v) < 1e-5;
const trunc = (v) => Math.trunc(v);

// ---- объекты рулетки ----------------------------------------------------------------------------

let UID = 1;

const simulationData = new WeakMap();
function copyGameState(game, keepHistory) {
  let shared = simulationData.get(game.data);
  if (!shared) {
    shared = new WeakSet();
    const visit = value => {
      if (!value || typeof value !== 'object' || shared.has(value)) return;
      shared.add(value); for (const child of Object.values(value)) visit(child);
    };
    visit(game.data); simulationData.set(game.data, shared);
  }
  const seen = new Map();
  const copy = value => {
    if (!value || typeof value !== 'object' || shared.has(value)) return value;
    if (seen.has(value)) return seen.get(value);
    const out = value instanceof Map ? new Map() : value instanceof Set ? new Set() :
      Array.isArray(value) ? [] : Object.create(Object.getPrototypeOf(value));
    seen.set(value, out);
    if (value instanceof Map) for (const [key, child] of value) out.set(copy(key), copy(child));
    else if (value instanceof Set) for (const child of value) out.add(copy(child));
    else for (const [key, child] of Object.entries(value)) if (typeof child !== 'function') {
      out[key] = (['timers', 'deferred', 'fxQueue'].includes(key) || (!keepHistory && key === 'history')) ? [] : copy(child);
    }
    return out;
  };
  return copy(game);
}

// Callbacks belong to the live game. Forecasts discard them and can rebind their own.
export function simulateSnapshot(game, run) {
  const uid = UID;
  try { return run(copyGameState(game, false)); }
  finally { UID = uid; }
}

// Checkpoints are taken between actions, with no pending callbacks or animations to restore.
export const copyGameCheckpoint = game => copyGameState(game, true);

class RObject {
  constructor() {
    this.uid = UID++;
    this.settings = null;
    this.mainValueEnabled = false;
    this.mainValue = 0;
    this.moneyValue = 0;
    this.tagColored = null;
    this.previousTagColored = null;
    this.tags = [];
    this.activateCount = 0;
  }
  initializeMainValue(rng) {
    this.moneyValue = this.settings.moneyValue;
    if (this.settings.mainValueEnabled) { this.mainValueEnabled = true; this.mainValue = rng.range(this.settings.valueMin, this.settings.valueMax); }
    else { this.mainValueEnabled = false; this.mainValue = (this.settings.directHouse || this.settings.v24House) ? this.settings.valueMin : 0; }
  }
  settingsColorTypes() {
    const s = this.settings;
    return s.possibleColors?.length ? [...s.possibleColors] : [...(s.tagColoredIds || [])];
  }
  hasTag(tag) { return this.tags.includes(tag) || (!!this.settings && this.settings.tags.includes(tag)); }
  getTags() { return unique([...this.tags, ...(this.settings?.tags || [])]); }
  isValid() { return true; }
}

export class Item extends RObject {
  talentAbilities() {
    if (!this.game.data.meta?.engine?.mergeV21 || this.type !== 'Card') return [];
    const house = this.game.influencingHouse(this);
    return [
      ...(this.awakened && this.awakeningAbility ? [{ ability: this.awakeningAbility, house: null }] : []),
      ...(this.settings.innateAbility ? [{ ability: this.settings.innateAbility, house: null }] : []),
      ...(house ? [{ ability: house.settings.grantedAbility, house }] : []),
    ];
  }
  triggerTalents(event, cells) {
    if (!this.parent?.onRoad || this.parent.mainItem !== this || (event.type === 'ItemRemoved' && event.item === this)) return;
    for (const { ability } of this.talentAbilities()) {
      if (ability.event !== event.type || (ability.selfPass && event.cell !== this.parent)) continue;
      if (ability.actorTag && !event.cell?.mainItem?.hasTag(ability.actorTag)) continue;
      if (ability.actorNear && !(event.cell?.mainItem && event.cell !== this.parent && this.roulette.field.relative(this.parent.coord, 'Near').includes(event.cell.coord))) continue;
      this.game.applyMergeTalent(this, ability, cells, event);
    }
  }
  constructor(game, settings) {
    super();
    this.game = game;
    this.heat = 0;
    this.heatLimit = 0;
    this.indestructible = false;
    this.parent = null;
    this.ownRoulette = null;
    this.deck = null;
    this.beingActivated = false;
    this.loopsCompleted = 0; this.spinsCompleted = 0; this.roundsSpent = 0;
    this.successAdd = 0; this.successActivations = 0;
    if (settings) this.setSettings(settings);
  }
  get id() { return this.settings.id; }
  get type() { return this.settings.type; }
  get roulette() { return this.parent ? this.parent.roulette : this.ownRoulette; }
  setSettings(s) {
    this.settings = s;
    this.indestructible = s.indestructible;
    this.initializeMainValue(this.game.rng);
    this.heatLimit = s.overheat;
    this.tagColored = this.game.palette.fromTypes(this.settingsColorTypes());
  }
  duplicate() {
    const d = new Item(this.game, null);
    Object.assign(d, {
      settings: this.settings, mainValueEnabled: this.mainValueEnabled, mainValue: this.mainValue, moneyValue: this.moneyValue,
      tagColored: this.tagColored, previousTagColored: this.previousTagColored, tags: [...this.tags], heat: this.heat, heatLimit: this.heatLimit,
      awakened: !!this.awakened, awakeningAbility: this.awakeningAbility ? structuredClone(this.awakeningAbility) : null,
      indestructible: this.indestructible, ownRoulette: this.ownRoulette, housePurchaseCost: this.housePurchaseCost,
      houseLevel: this.houseLevel,
    });
    return d;
  }
  setTagColored(c) {
    this.tagColored = c;
    if (this.parent && this.parent.tagColored !== c) this.parent.setTagColored(c);
  }
  hasCoord() { return !!this.parent && this.parent.hasCoord(); }
  getCoord() { return this.parent ? this.parent.getCoord() : null; }
  isOverheated() { return this.heatLimit > 0 && this.heat >= this.heatLimit; }
  canActivate() { return !this.houseLocked && !!this.parent && !!this.parent.roulette && !this.isOverheated() && !this.beingActivated; }
  setHeat(v, emit = true) {
    v = Math.max(0, v);
    const before = this.isOverheated();
    this.heat = v;
    if (emit && this.roulette && !before && this.isOverheated()) this.emitOverheated();
  }
  setHeatLimit(v) {
    v = Math.max(0, v);
    const before = this.isOverheated();
    this.heatLimit = v;
    if (this.roulette && !before && this.isOverheated()) this.emitOverheated();
  }
  emitOverheated() {
    // предмет мог уйти с поля между постановкой активации в очередь и её выполнением — как в activate(), берём рулетку игры
    (this.roulette || this.game.roulette).pushEvent({ type: 'ItemOverheated', item: this });
    this.game.react('remove_by_overheat');
  }
  queueActivate(fromItem, fromMech, source = fromItem) {
    if (!this.beingActivated) {
      this.beingActivated = true;
      this.activateCount += 1;
      this.game.recordSpinContribution(source, 'activations', 1);
      this.setHeat(this.heat + 1, false);
      const r = this.roulette;
      r.fx({ t: 'activate', item: this, from: fromItem });
      this.game.defer(() => this.activate(fromItem, fromMech));
    }
  }
  activate(fromItem, fromMech) {
    const r = this.roulette || this.game.roulette;
    if (this.activateCount >= ACTIVATION_LIMIT) { r.log(`«${this.game.name(this.id)}» не активирован — предел активаций`); return; }
    r.log(`«${this.game.name(this.id)}» активирован`, 'act');
    for (const m of this.settings.mechanics) if (!m.v25EventOnly) this.game.defer(() => runMechanic(m, this));
    for (const { mechanic, house } of this.game.nativeHouseMechanics(this)) {
      this.game.defer(() => runMechanic(mechanic, this, null, house));
    }
    r.pushEvent({ type: 'ItemActivated', item: this });
    if (this.isOverheated()) this.emitOverheated();
    this.beingActivated = false;
  }
  input(event) {
    if (this.houseLocked || this.activateCount >= ACTIVATION_LIMIT) return false;
    if (this.isOverheated()) return false;
    let n = 0;
    const own = this.settings.mechanics;
    const grants = this.game.nativeHouseMechanics(this);
    for (let i = 0; i < own.length + grants.length; i++) {
      const entry = grants[i - own.length];
      const m = entry?.mechanic ?? own[i];
      if (isResponding(m, event, this)) {
        if (n === 0) {
          this.roulette?.log(`«${this.game.name(this.id)}» реагирует на ${event.type}`, 'react');
          this.setHeat(this.heat + 1, false);
        }
        runMechanic(m, this, event, entry?.house);
        n += 1;
      }
    }
    if (n) {
      this.activateCount += 1;
      const r = this.roulette || this.game.roulette;
      r.fx({ t: 'react', item: this, event: event.type });
      r.pushEvent({ type: 'ItemActivated', item: this });
      if (this.isOverheated()) this.emitOverheated();
      return true;
    }
    return false;
  }
}
export const ACTIVATION_LIMIT = 200;

export class Cell extends RObject {
  constructor(roulette, coord) {
    super();
    this.roulette = roulette;
    this.coord = coord;
    this.mainItem = null;
    this.items = [];
    this.durations = [];
    this.pendingSwap = null;
  }
  get onRoad() { return this.roulette.field.roadSet.has(this.coord); }
  hasCoord() { return true; }
  getCoord() { return this.coord; }
  isValid() { return this.onRoad || !!this.mainItem; }
  canActivate() {
    if (this.mainItem) return this.mainItem.canActivate();
    return this.onRoad;
  }
  hasTag(tag) {
    if (this.tags.includes(tag)) return true;
    for (const it of this.items) if (it.hasTag(tag)) return true;
    return this.roulette.field.coordTags(this.coord).includes(tag);
  }
  getTags() {
    const t = new Set(this.tags);
    for (const it of this.items) for (const x of it.getTags()) t.add(x);
    for (const x of this.roulette.field.coordTags(this.coord)) t.add(x);
    return [...t];
  }
  setTagColored(c, placing = false) {
    const game = this.roulette.game;
    if (this.onRoad && game.v25 && game.restoreNextMonochrome && !game.palette.MONO[c?.id]) {
      c = game.palette.MONO[this.tagColored?.id] ?? game.palette.fromType('Random', game.palette.MONO);
    }
    if (c === this.tagColored) return;
    const before = this.tagColored;
    this.tagColored = c;
    for (const it of this.items) if (it.tagColored !== c) it.tagColored = c;
    if (this.roulette.game.quirks.colorChangeEvent && before !== c && this.mainItem) this.roulette.pushEvent({ type: 'ColorChange', cell: this });
    if (!placing && before?.id !== c?.id && this.mainItem?.type === 'Card' && this.roulette.game.data.mergeV21?.directHouses)
      runDirectHouseEvent(this.roulette.game, { type: 'HouseRecolor', cell: this });
    this.roulette.dirty = true;
  }
  appendItem(it) {
    if (!this.onRoad && !this.mainItem) return;
    if (it.tagColored !== this.tagColored) it.tagColored = this.tagColored;
    this.items.push(it);
    it.parent = this;
    this.roulette.dirty = true;
  }
  eraseItem(it) {
    if (it === this.mainItem) { this.setMainItem(null); return; }
    this.items = this.items.filter((x) => x !== it);
    it.parent = null;
    this.roulette.dirty = true;
  }
  setMainItem(value) {
    if (value === this.mainItem) return;
    if (!this.roulette.game.quirks.cellKeepsTags) this.tags = []; // теги, выданные прежнему персонажу (quirk cellKeepsTags)
    if (this.onRoad) {
      if (value && value.tagColored !== this.tagColored) this.setTagColored(value.tagColored, true);
    } else if (value) {
      if (value.mainValueEnabled) { this.mainValueEnabled = true; this.mainValue = trunc(value.mainValue); }
      else { this.mainValueEnabled = false; this.mainValue = 0; }
      if (value.tagColored !== this.tagColored) this.setTagColored(value.tagColored);
    } else {
      this.mainValueEnabled = false; this.mainValue = 0;
      this.setTagColored(null);
      const old = this.mainItem;
      this.mainItem = null;
      for (const it of [...this.items]) { this.items = this.items.filter((x) => x !== it); it.parent = null; }
      if (old) old.parent = null;
      this.roulette.dirty = true;
      this.roulette.changed.add(this.coord);
      return;
    }
    if (this.items.includes(value)) { this.mainItem = value; return; }
    if (this.mainItem) {
      const old = this.mainItem;
      this.mainItem = null;
      this.items = this.items.filter((x) => x !== old);
      old.parent = null;
    }
    if (value) {
      this.mainItem = value;
      if (value.tagColored !== this.tagColored) value.tagColored = this.tagColored;
      this.items.push(value);
      value.parent = this;
    }
    this.roulette.dirty = true;
    this.roulette.changed.add(this.coord);
  }
  // via — для интерфейса: 'pair' — сработала пара соседей одного цвета (не механика)
  activate(fromItem = null, via = null, activationSource = fromItem) {
    const r = this.roulette;
    const mod = trunc(this.mainValue);
    let gained = 0;
    const source = (fromItem?.settings?.directHouse || fromItem?.settings?.v24House) ? fromItem : this.mainItem;
    if (activationSource && this.mainItem && this.canActivate() && via !== 'pair') {
      r.game.recordSpinContribution(activationSource, 'activations', 1);
    }
    if (mod && (!this.mainItem || !r.game.pokerCardPayout)) gained += r.awardMoney(mod, source);
    if (this.mainItem) {
      // правило раунда Spotlight (Мерж v4, «Киносъёмка»): клетка под прожектором платит ×3
      const spot = r.game.spotlight === this && r.game.roundRules().includes('Spotlight') ? 3 : 1;
      const base = r.game.pokerCardPayout ? r.game.pokerCardPayout(this,spot,{fromItem,via}) : trunc(trunc(this.mainItem.moneyValue + (r.game.v24 ? v24Income(r.game, this) : 0)) * spot * r.game.bonusMoneyFactor(this));
      const d = r.awardMoney(base, source, this.coord);
      this.mainItem.successAdd += d;
      gained += d;
    }
    this.activateCount += 1;
    r.fx({ t: 'cell', coord: this.coord, value: gained, from: fromItem, via });
    this.tickDurations('Activation');
    r.pushEvent({ type: 'CellActivated', cell: this });
  }
  tickDurations(kind) {
    // DurationedAddValue: по окончании срока значение снимается с чела (affects_main_item) или с самой клетки
    for (let i = this.durations.length - 1; i >= 0; i--) {
      const d = this.durations[i];
      if (d.type !== kind) continue;
      d.left -= 1;
      if (d.left > 0) continue;
      if (kind !== 'Activation' && d.mainItem) {
        // прибавка принадлежала персонажу: если его уже нет в клетке, она уходит вместе с ним (см. quirk durationHitsNewItem)
        if (this.mainItem && (this.mainItem === d.item || this.roulette.game.quirks.durationHitsNewItem)) { if (d.money) this.mainItem.moneyValue -= d.value; else this.mainItem.mainValue -= d.value; }
      } else if (d.money) this.moneyValue -= d.value;
      else this.mainValue -= d.value;
      this.durations.splice(i, 1);
    }
  }
  input(event) {
    const r = this.roulette;
    const responding = [];
    if (this.canActivate()) {
      if (this.mainItem && this.mainItem.input(event)) responding.push(this.mainItem);
      for (const it of [...this.items]) if (it !== this.mainItem && it.input(event)) responding.push(it);
    }
    if (event.type === 'LoopCompleted') {
      if (this.mainItem) { this.mainItem.loopsCompleted += 1; const it = this.mainItem; this.roulette.game.defer(() => r.checkReplaceOnTrigger(this, it, 'LoopCompleted', it.loopsCompleted)); }
      this.tickDurations('LoopCompleted');
    } else if (event.type === 'RunnersStopped') {
      if (this.mainItem) { this.mainItem.spinsCompleted += 1; const it = this.mainItem; this.roulette.game.defer(() => r.checkReplaceOnTrigger(this, it, 'Spin', it.spinsCompleted)); }
      this.tickDurations('Spin');
    } else if (event.type === 'RoundEnded') {
      if (this.mainItem) { this.mainItem.roundsSpent += 1; const it = this.mainItem; this.roulette.game.defer(() => r.checkReplaceOnTrigger(this, it, 'Round', it.roundsSpent)); }
      this.tickDurations('Round');
    }
    if (responding.length) { r.pushEvent({ type: 'CellActivated', cell: this }); return true; }
    return false;
  }
  runnerEntered(runner, repeatPass = false) {
    if (this.bonus) this.roulette.game.bonusTrigger(this, 'pass'); // Мерж v18: бонусная клетка
    this.roulette.pushEvent({ type: 'BallPass', cell: this, repeatPass });
    if (runner.inertia) this.roulette.pushEvent({ type: 'BallInertia', cell: this });
  }
  runnerStopped() {
    this.roulette.game.mergeStop?.(this);
    if (this.bonus) this.roulette.game.bonusTrigger(this, 'stop');
    if (this.mainItem) { const it = this.mainItem; this.roulette.game.defer(() => this.roulette.checkReplaceOnTrigger(this, it, 'OnBallStop', 0)); }
    this.roulette.pushEvent({ type: 'BallStop', cell: this });
  }
}

// Мерж v18 (engine.bonusCells): бонусные клетки трека — каждый раунд в случайных местах; бонусная клетка занимает всю клетку
// (персонажа на ней нет), а действует на range клеток вперёд по ходу шара — бонус зависит от того, кто стоит в этой зоне;
// у части клеток — тег из колоды игрока. Чем ближе к концу забега, тем чаще отрицательные. Доли — от квоты раунда;
// money — множитель заработка персонажей зоны; on: pass — срабатывает, когда шар проехал по бонусной клетке
export const BONUS_CELLS = {
  stage: { pos: true, range: 2, name: 'Сцена', icon: '×2', text: 'Персонажи {loc} зарабатывают вдвое', money: 2 },
  cash: { pos: true, range: 3, on: 'pass', tag: true, name: 'Касса', icon: '$', text: 'Шар проехал → +1% квоты за каждого {tag} {loc}', quota: 0.01 },
  tickets: { pos: true, range: 3, on: 'pass', tag: true, name: 'Билеты', icon: '🎟', text: 'Шар проехал, {loc} есть {tag} → +2 билета (раз за раунд)', tickets: 2 },
  cheer: { pos: true, range: 2, on: 'pass', name: 'Аплодисменты', icon: '♪', text: 'Шар проехал → персонажи {loc} срабатывают ещё раз' },
  tax: { pos: false, range: 1, name: 'Налог', icon: '×0', text: 'Персонаж {loc} ничего не зарабатывает (способности работают)', money: 0 },
  pickpocket: { pos: false, range: 3, on: 'pass', tag: true, name: 'Карманник', icon: '✋', text: 'Шар проехал → −3% квоты, если {loc} нет {tag}', quota: -0.03 },
  jinx: { pos: false, range: 3, tag: true, name: 'Сглаз', icon: '½', text: 'Персонажи {loc} зарабатывают вдвое меньше, пока среди них нет {tag}', money: 0.5 },
};
// теги бонусных клеток (из тех, что видны у персонажей); клетке достаётся тег, который есть в колоде игрока
export const BONUS_TAGS = { Criminal: 'Криминал', Lawyer: 'Закон', Rich: 'Богач', Sport: 'Спорт', Woman: 'Женщина', 'Show business': 'Шоу-бизнес', Faith: 'Вера', Art: 'Искусство', Food: 'Еда', Music: 'Музыка', Driver: 'Водитель', Farmer: 'Фермер', Prisoner: 'Заключённый' };
const bonusLoc = (n) => (n === 1 ? 'на следующей клетке' : `на следующих ${n} клетках`);
export const bonusText = (cell) => {
  const b=BONUS_CELLS[cell.bonus],g=cell.roulette?.game;
  if(g?.fieldBonusText)return g.fieldBonusText(cell);
  const range=g?.pokerAuras?g.bonusRange(cell).length:b.range;
  const text=b.text.replace('{tag}',`персонаж с тегом «${BONUS_TAGS[cell.bonusTag]||cell.bonusTag}»`).replace('{loc}',bonusLoc(range));
  return g?.pokerAuras?.().has('shield')&&!b.pos?`${text} · Заблокирован`:text;
};

const CURVE = (p) => (p <= 0.923 ? 1 : Math.max(0.02, 1 + (p - 0.923) * ((0.02 - 1) / (1 - 0.923))));

export class Runner extends RObject {
  constructor(game, settings) {
    super();
    this.game = game;
    this.settings = settings;
    this.roulette = null;
    this.seg = 0; this.frac = 0;
    this.runLength = 0; this.passed = 0;
    this.dir = 1;
    this.startCoord = null; this.startDir = 1;
    this.inertia = false;
    this.items = []; this.mainItem = null;
  }
  get id() { return this.settings.id; }
  get road() { return this.roulette.field.road; }
  pos() {
    const road = this.road;
    const a = road[this.seg], b = road[(this.seg + 1) % road.length];
    return [KX(a) + (KX(b) - KX(a)) * this.frac, KY(a) + (KY(b) - KY(a)) * this.frac];
  }
  coord() { const [x, y] = this.pos(); return K(Math.round(x), Math.round(y)); }
  hasCoord() { return !!this.roulette; }
  getCoord() { return this.coord(); }
  isValid() { return !!this.roulette && this.roulette.runners.includes(this); }
  isRunning() { return !!this.roulette && this.runLength > this.passed; }
  canActivate() { return true; }
  input() { return false; }
  get runDirection() { return this.dir >= 0 ? 1 : -1; }
  set runDirection(v) { if (v > 0) this.dir = 1; else if (v < 0) this.dir = -1; }
  get runRemained() { return Math.min(Math.max(this.runLength - this.passed, 0), this.runLength); }
  set runRemained(v) {
    const mod = v - Math.min(Math.max(this.runLength - this.passed, 0), this.runLength);
    this.runLength = Math.max(this.runLength - this.passed + mod, this.runLength);
  }
  get runRemainedDir() { return this.runRemained * this.runDirection; }
  set runRemainedDir(v) {
    if ((v >= 0) !== (this.dir >= 0)) this.dir = -this.dir;
    if (v < 0) v = -v;
    const mod = v - Math.min(Math.max(this.runLength - this.passed, 0), this.runLength);
    this.runLength = Math.max(this.runLength - this.passed + mod, this.passed);
  }
  placeAt(seg, frac) { this.seg = seg; this.frac = frac; }
  startRunning(rng) {
    const r = this.roulette;
    this.startCoord = this.coord();
    this.startDir = this.dir;
    // Мерж v17 (engine.stopPreview): длина хода выбрана заранее — игрок видел, где шар встанет
    const t = this.game.stopPreviewOn() ? this.game.takeRunPlan() : null;
    this.runLength = t == null ? rng.range(this.settings.runMin, this.settings.runMax) : this.settings.runMin + (this.settings.runMax - this.settings.runMin) * t;
    this.runLength *= this.game.bonusRunFactor?.() ?? 1;
    this.runLength += this.extraDistance ?? 0;
    this.startLen = this.runLength; this.startDirSign = this.dir;
    this.passed = 0;
    this.inertia = false;
    // Ограбление срабатывает на выстреле до запуска шара. Накопленная
    // дальность относится ровно к ближайшей крутке.
    for (const cell of r.cells.values()) {
      const house = cell.mainItem;
      if (cell.onRoad || !house?.pendingSpinDistance) continue;
      this.runLength += house.pendingSpinDistance;
      house.pendingSpinDistance = 0;
      r.fx({ t: 'v25HousePulse', coord: cell.coord });
    }
    r.pushEvent({ type: 'BallStart', cell: r.cells.get(this.startCoord), participants: [this] });
    r.log(`Шар должен пройти ${this.runLength.toFixed(1)} клеток`);
  }
  startInertia(byPressing, rng) {
    const r = this.roulette;
    let last = this.runLength - this.passed;
    const change = last >= 5 ? 5 : Math.floor(last / 2);
    last *= rng.range(this.settings.inertiaMin, this.settings.inertiaMax);
    this.runLength = byPressing ? this.passed + change : this.passed + last;
    this.inertia = true;
    r.pushEvent({ type: 'BallStartInertia', cell: r.cells.get(this.coord()), participants: [this] });
  }
  run(delta) {
    const r = this.roulette;
    if (!r || !this.isRunning()) return;
    const road = this.road, N = road.length;
    const activateOnStop = !this.game.data.meta.engine?.v26Rules;
    let timeLeft = delta;
    let it = 0;
    while (timeLeft > 0) {
      it += 1;
      const progress = this.runLength > 0 ? Math.min(Math.max(this.passed / this.runLength, 0), 1) : 0;
      let vel = this.settings.velocityBase * (this.game.roundSettings?.speedMultiplier ?? 1) * CURVE(progress);
      if (this.dir < 0) vel = -vel;
      const cur = this.frac;
      const len = Math.min(Math.max(vel * timeLeft, -cur), 1 - cur);
      const itTime = Math.min(len / vel, timeLeft);
      timeLeft = Math.min(Math.max(timeLeft - itTime, 0), delta);
      const w = Math.min(Math.max(cur + len, 0), 1);
      this.passed = Math.min(Math.max(this.passed + Math.abs(len), 0), this.runLength);
      const before = this.coord();
      if (w >= 1) { this.seg = (this.seg + 1) % N; this.frac = 0; }
      else if (w <= 0) { this.seg = (this.seg - 1 + N) % N; this.frac = 1; }
      else this.frac = w;
      const after = this.coord();
      const cell = r.cells.get(after);
      let n = 0;
      const stopped = timeLeft === 0 && !this.isRunning();
      if (cell && (before !== after || (activateOnStop && stopped))) {
        n += 1;
        if (compareColor(cell.tagColored, this.tagColored, 'Same')) n += 1;
      }
      for (let i = 0; i < n; i++) {
        cell.activate();
        cell.runnerEntered(this, i > 0);
        if (after === this.startCoord) {
          if (this.startDir === this.dir) { r.log('Шар завершил круг'); r.setLoopCounter(r.loopCounter + 1); }
          else r.log('Круг не засчитан: шар едет в обратную сторону');
        }
        if (activateOnStop && timeLeft === 0 && !this.isRunning()) this.finishOnCell(cell, true);
      }
      if (!activateOnStop && timeLeft === 0 && !this.isRunning()) this.finishOnCell(cell, false);
      if (it >= 10) break;
    }
  }
  finishOnCell(cell, activate) {
    if (activate && cell.canActivate()) {
      this.roulette.log('Остановка шара активирует клетку');
      cell.activate();
    }
    cell.runnerStopped(this);
    if (cell.mainValueEnabled && this.mainValueEnabled) cell.mainValue += this.mainValue;
  }
}

// ---- рулетка ------------------------------------------------------------------------------------

export class Roulette {
  constructor(game) {
    this.game = game;
    this.field = new Field();
    this.cells = new Map();
    const coords = this.field.coordsByRules(['Road', 'Build']);
    for (const c of coords) {
      const cell = new Cell(this, c);
      this.cells.set(c, cell);
      if (this.field.roadSet.has(c)) {
        cell.tagColored = game.palette.fromType('Random');
        cell.mainValueEnabled = true;
        cell.mainValue = 0;
      }
    }
    this.runners = [];
    this.artefacts = [];
    this.moneyScore = 0;
    this.moneyQuota = 0;
    this.loopCounter = 0;
    this.history = [];
    this.fxQueue = [];
    this.dirty = false;
    // клетки, у которых сменился персонаж (Мерж v13: соседи проверяют рецепты только против появившегося соседа)
    this.changed = new Set();
  }
  get tickets() { return this.game.tickets; }
  log(msg, kind = '') { this.history.push({ t: this.game.clock, msg, kind }); if (this.history.length > 600) this.history.splice(0, this.history.length - 600); }
  fx(e) { this.fxQueue.push(e); if (this.fxQueue.length > 400) this.fxQueue.shift(); }
  addScore(d) { if (!d) return; this.moneyScore = trunc(this.moneyScore + d); }
  awardMoney(base, source = null, coord = source?.parent?.coord) {
    const game = this.game;
    const roundScore = game.roundScore != null && (game.state === STATE.Building || game.state === STATE.Running);
    const spin = game.state === STATE.Running ? game.v26 : null;
    const factor = (game.v24 || (game.originalComboRules && game.currentStage === 2)) && game.state === STATE.Running && base > 0
      ? game.comboMultiplier : 1;
    const before = roundScore ? game.roundScore : spin ? spin.spinMoney : this.moneyScore;
    if (roundScore) game.roundScore = trunc(before + base);
    else if (spin) spin.spinMoney = trunc(before + base);
    else this.addScore(factor === 1 ? base : Math.round(base * factor));
    const earned = (roundScore ? game.roundScore : spin ? spin.spinMoney : this.moneyScore) - before;
    game.recordSpinContribution(source, 'money', earned);
    if (game.v24 && earned && coord != null) {
      this.fx(spin || roundScore ? { t: 'v26SpinMoney', coord, value: earned } : { t: 'v24Payout', coord, base, factor, value: earned });
    }
    if (game.collectIncome && source?.type === 'Card') {
      const totals = game.stats.characterIncome ??= {};
      totals[source.id] = (totals[source.id] || 0) + earned;
    }
    if (source?.settings?.directHouse || (game.collectIncome && source?.type === 'House')) {
      const totals = game.stats.houseIncome ??= {};
      const summary = totals[source.id] ??= { triggers: 0, income: 0 };
      summary.income += earned;
    }
    return earned;
  }
  setLoopCounter(v) {
    const prev = this.loopCounter;
    this.loopCounter = Math.max(0, v);
    for (let i = 0; i < Math.max(0, this.loopCounter - prev); i++) this.pushEvent({ type: 'LoopCompleted' });
  }
  isRunnersAnyRunning() { return this.runners.some((r) => r.isRunning()); }
  pushShot(cell, item) {
    if (this.game.data.mergeV21?.directHouses) runDirectHouseEvent(this.game, { type: 'Shot', cell, item });
    if (this.game.roundScore != null) this.pushEvent({ type: 'Shot', cell, item });
  }
  pushEvent(e) {
    this.game.onEventBeginning(e);
    this.game.grantedHouseEvent(e);
    this.game.stats.events[e.type] = (this.game.stats.events[e.type] || 0) + 1;
    if (this.game.data.mergeV21?.directHouses) runDirectHouseEvent(this.game,
      e.type === 'ItemPlaced' && e.item?.type === 'House' ? { ...e, type: 'BuildingPlaced' } : e);
    for (const cell of this.cells.values()) cell.input(e);
    for (const r of this.runners) r.input(e);
    for (const a of [...this.artefacts]) a.input(e);
  }
  runnersRun(delta) {
    const before = this.isRunnersAnyRunning();
    if (before) for (const r of this.runners) r.run(delta);
    const after = this.isRunnersAnyRunning();
    if (before && !after) {
      this.log('Шар остановился', 'phase');
      this.game.react('ball_stop');
      this.pushEvent({ type: 'RunnersStopped' });
      for (const obj of [...this.cells.values(), ...this.runners]) {
        const it = obj.mainItem;
        if (!it) continue;
        if (it.isOverheated() && !it.indestructible) {
          this.log(`«${this.game.name(it.id)}» удалён из-за перегрева ${it.heat}/${it.heatLimit}`, 'kill');
          obj.eraseItem(it);
          if (obj instanceof Cell && obj.onRoad) {
            const start = this.game.data.items.c_start_chel_1;
            if (start) this.game.defer(() => obj.setMainItem(new Item(this.game, start)));
          }
        } else it.heat = 0;
      }
      for (const a of this.artefacts) a.heat = 0;
    }
  }
  roadActivationReset() { /* визуальный сброс подсветки в игре */ }
  replaceRulesFor(it) { return this.game.data.replaceOnTrigger.filter((r) => r.itemToReplace === it.id); }
  checkReplaceOnTrigger(cell, item, trigger, value) {
    for (const rule of this.game.data.replaceOnTrigger) {
      if (rule.itemToReplace !== item.id) continue;
      const ball = trigger === 'OnBallStop' && rule.onBallStop;
      const dur = trigger === rule.durationType && value >= rule.duration;
      let tag = rule.tagForName === 'any';
      if (!tag) for (const c of this.cells.values()) if (c.mainItem && c.mainItem.id === rule.tagForName) { tag = true; break; }
      if ((ball || dur) && tag) {
        const next = rule.replacementItems.length ? this.game.rng.pick(rule.replacementItems) : rule.replacementItem;
        const upgrade = this.game.upgradeRoot(next) === this.game.upgradeRoot(item.id);
        // варианты прокачки (Мерж v11): ключ — вариант, которым персонаж стал раньше (Вор+~b → его варианты «++»)
        // Мерж v20: у варианта несколько исполнений (alts) — при каждой прокачке выпадает случайное
        const options = ball && upgrade && this.game.data.meta?.engine?.upgradeChoice ? this.game.data.upgradeOptions?.[item.settings.key || item.settings.id]?.map((o) => (o.alts?.length ? { ...o, id: this.game.rng.pick(o.alts) } : o)) : null;
        if (options?.length) {
          this.game.upgradeChoices.push({ cell, from: item, to: next, options });
          this.log(`Прокачка «${this.game.name(item.id)}»: выбор из ${options.length} вариантов`, 'phase');
          return;
        }
        this.game.defer(() => this.replaceCellItem(cell, next, true, upgrade));
        return;
      }
    }
  }
  // upgrade = превращение в следующий ярус своего семейства (остановка шара, выстрел тем же персонажем): сообщается в
  // game.onUpgrade — интерфейс открывает прокачку в коллекции
  replaceCellItem(cell, id, fromTrigger, upgrade = false, recipe = !fromTrigger && !upgrade, partner = null) {
    const s = this.game.data.items[id];
    if (!s || (cell.onRoad ? s.type !== 'Card' : s.type !== 'House')) return;
    const it = new Item(this.game, s);
    this.game.initializeTagColored(it);
    const apply = () => {
      const old = cell.mainItem;
      const kept = recipe ? recipeCarryMoney(this.game, old, cell) : inheritedMoney(this.game, old, cell);
      if (kept) { it.moneyValue += kept; this.log(`«${this.game.name(id)}» наследует ${kept}$`, 'buff'); }
      this.log(`Превращение: «${old ? this.game.name(old.id) : '—'}» → «${this.game.name(id)}»`, 'swap');
      // combo — превращение по комбинации (не прокачка и не механика «по таймеру»): интерфейс мигает жёлтым с искрами
      this.fx({ t: 'swap', coord: cell.coord, combo: !fromTrigger && !upgrade,
        ...(partner && old ? { fromId: old.id, toId: id, partner } : {}) });
      cell.pendingSwap = false;
      if (old?.own) it.own = true; // прокачка / превращение своего — остаётся своим
      // персонаж особого раунда (Локации): остаётся особым, его число (доля квоты) растёт по ярусу — ×2, ×3 от базы
      if (old?.specialChel) {
        it.specialChel = true;
        const tier = (x) => { let k = 0, c = x; while (k < 5 && this.game.upgradeRoot(c) !== c) { c = this.game.data.replaceOnTrigger.find((t) => t.replacementItem === c && t.onBallStop)?.itemToReplace || this.game.upgradeRoot(c); k++; } return k; };
        if (old.mainValueEnabled && this.game.data.locations?.specialFrac?.[this.game.upgradeRoot(old.id)]) {
          it.mainValueEnabled = true; it.mainValue = Math.round((old.mainValue * (tier(id) + 1)) / (tier(old.id) + 1));
        }
      }
      if (this.game.data.meta.engine?.mergeV22) inheritAwakening(old, it);
      cell.setMainItem(it);
      if (recipe) this.game.recordCombo(it);
      if (recipe && (this.game.v25 || this.game.data.mergeV21?.directHouses)) this.pushEvent({ type: 'ItemPlaced', item: it });
      if (upgrade) this.game.onUpgrade?.(it.id, cell);
      else if (it.type === 'Card') this.game.onChelGained?.(id, 'combo');
    };
    if (fromTrigger) this.game.later(0.45, apply);
    else this.game.defer(apply);
  }
  replaceUpdate() {
    if (this.game.tutorialPlacement) { this.changed.clear(); return; }
    // Мерж v13 (engine.shotCombos): «если рядом появился X — превращаюсь» — особая механика соседа: проверяются только
    // соседи клеток, где сменился персонаж, и только рецепты с появившимся. Сам появившийся по своему рецепту не
    // превращается (его превращает только выстрел по нему). Каскад — сменившийся сосед сам становится «появившимся».
    if (this.game.data.meta?.engine?.shotCombos) {
      const ch = [...this.changed];
      this.changed.clear();
      for (const coord of ch) {
        const src = this.cells.get(coord), sid = src?.mainItem?.id;
        if (!sid) continue;
        for (const nc of this.field.relative(coord, 'Near')) {
          const n = this.cells.get(nc);
          if (!n?.mainItem || n === src || n.pendingSwap) continue;
          const rule = this.game.data.replaceItems.find((x) => x.itemToReplace === n.mainItem.id && x.conditionItems.includes(sid));
          if (rule) { n.pendingSwap = true; this.replaceCellItem(n, rule.replacementItem, false); }
        }
      }
      return;
    }
    this.changed.clear();
    const showShotMerges = this.game.data.meta.engine?.v26Rules || this.game.data.meta.engine?.compoundCombo || this.game.v29;
    for (const cell of this.cells.values()) {
      for (const rule of this.game.data.replaceItems) {
        if (cell.mainItem && rule.itemToReplace === cell.mainItem.id && this.replaceRuleFulfilled(rule, cell.coord)) {
          const partner = showShotMerges && rule.conditionTerm === 'Near'
            ? this.field.relative(cell.coord, 'Near').find(coord => rule.conditionItems.includes(this.cells.get(coord)?.mainItem?.id))
            : null;
          this.replaceCellItem(cell, rule.replacementItem, false, false, true,
            partner == null ? null : { coord: partner, id: this.cells.get(partner).mainItem.id });
          break;
        }
      }
    }
  }
  // idAt — чей id стоит в клетке: по умолчанию реальный mainItem; превью комбо (gun_3d, fake = true) подставляет fake_item
  replaceRuleFulfilled(rule, coord, idAt = (cell) => cell.mainItem?.id) {
    const f = this.field;
    let checked = [];
    const sidesWork = this.game.quirks.replaceSideTerms;
    const x = KX(coord), y = KY(coord);
    switch (rule.conditionTerm) {
      case 'Near': checked = [K(x - 1, y), K(x + 1, y), K(x, y - 1), K(x, y + 1)]; break;
      case 'SameSide': case 'DifferentSide': case 'OppositeSide': case 'OppositeCell':
        // в игре массив координат добавляется одним элементом, условие не выполняется никогда
        if (sidesWork) checked = f.relative(coord, rule.conditionTerm);
        break;
      case 'AnyCorner': checked = f.coordsByRules(['CornerLeftUp', 'CornerRightUp', 'CornerLeftDown', 'CornerRightDown']); break;
      case 'CornerLeftUp': case 'CornerRightUp': case 'CornerLeftDown': case 'CornerRightDown': checked = f.coordsByRules([rule.conditionTerm]); break;
      case 'Anywhere': checked = [...this.cells.keys()]; break;
      case 'SideLeft': case 'SideRight': case 'SideUp': case 'SideDown': if (sidesWork) checked = f.coordsByRules([rule.conditionTerm]); break;
      default: break;
    }
    if (rule.conditionGroups) {
      return rule.conditionGroups.some(group => checked.filter(key => {
        const cell = this.cells.get(key);
        return cell && group.includes(idAt(cell));
      }).length >= rule.conditionNum);
    }
    let count = 0;
    let idx = 0;
    for (const cond of rule.conditionItems) {
      const need = rule.conditionNums.length > idx ? rule.conditionNums[idx] : rule.conditionNum;
      idx += 1;
      for (const c of checked) {
        const cell = this.cells.get(c);
        if (cell && idAt(cell) != null && idAt(cell) === cond) { count += 1; if (count >= need) return true; }
      }
    }
    return false;
  }
}

// ---- механики -----------------------------------------------------------------------------------

function conditionObject(e) {
  let o = e.pokerRemoved || e.cell || e.item || null;
  if (o && !o.isValid()) o = null;
  return o;
}

function richestRoadCharacter(game, cell) {
  if (!game.v25RoadCharacter(cell)) return false;
  const income = candidate => candidate.mainItem.moneyValue + v24Income(game, candidate);
  const value = income(cell);
  return [...game.roulette.cells.values()].every(candidate => !game.v25RoadCharacter(candidate) || income(candidate) <= value);
}

export function isResponding(m, e, item) {
  if (!m.activator_type || e.type !== m.activator_type) return false;
  if (m.v25EventOnly && e.repeatPass) return false;
  const r = item.roulette;
  const o = conditionObject(e);
  if (item.settings.v27DraftHouse && m.activator_target_type === 'Card') {
    const actor = o instanceof Cell ? o : o?.parent;
    if (!item.game.v25RoadCharacter(actor)) return false;
    if (m.activator_richest && !richestRoadCharacter(item.game, actor)) return false;
  }
  if (item.game.data.meta.engine?.mergeV23 && m.use_activator_ids?.length &&
    !m.use_activator_ids.includes((o?.mainItem ?? o)?.id)) return false;
  // Мерж v20 (engine.noSelfActivation): персонаж не реагирует на свою же активацию (иначе «активация [тег]» у носителя тега
  // запускает сама себя)
  if (e.type === 'ItemActivated' && e.item === item && item.game?.data?.meta?.engine?.noSelfActivation) return false;
  if (m.activator_value_usage_type) {
    if (!o || !o.settings || m.activator_value_usage_type !== o.settings.usage) return false;
  }
  if (m.activator_target_type) {
    if (!o || !o.hasCoord()) return false;
    switch (m.activator_target_type) {
      case 'All': case '': break;
      case 'NotRoad': case 'Road': case 'Card': case 'House':
        if (!r.field.relative(0, m.activator_target_type).includes(o.getCoord())) return false;
        break;
      default: return false;
    }
  }
  if (m.activator_place) {
    if (!o || !o.hasCoord()) return false;
    if (m.activator_place !== 'All') {
      const ic = item.hasCoord() ? item.getCoord() : NOCOORD;
      if (!r.field.relative(ic, m.activator_place).includes(o.getCoord())) return false;
    }
  }
  if (m.activator_tag) { if (!o || !o.hasTag(m.activator_tag)) return false; }
  // Локации v1: триггер от конкретного персонажа (любого яруса его прокачки)
  // (и персонажа локации с тем же артом — игрок видит того же персонажа)
  if (m.activator_item_id) {
    const oi = o?.mainItem ?? o, g = r.game;
    if (!oi?.id || (g.upgradeRoot(oi.id) !== m.activator_item_id && !(oi.roundChel && oi.settings?.sprite && oi.settings.sprite === g.data.items[m.activator_item_id]?.sprite))) return false;
  }
  if (m.activator_color) {
    if (!o) return false;
    const own = item.parent ? item.parent.tagColored : item.tagColored;
    if (!compareColor(o.tagColored, own, m.activator_color)) return false;
  }
  return true;
}

function filterValid(cs, r) { return cs.filter((c) => r.cells.get(c)?.isValid()); }
function filterCanActivate(cs, r) { return cs.filter((c) => r.cells.get(c)?.canActivate()); }
function filterMainValueEnabled(cs, r) { return cs.filter((c) => r.cells.get(c)?.mainValueEnabled); }
function filterTag(cs, tag, r) { return cs.filter((c) => r.cells.get(c)?.hasTag(tag)); }
function filterUsage(cs, usage, r) {
  return cs.filter((c) => {
    const cell = r.cells.get(c);
    if (!cell) return false;
    const u = cell.mainItem ? cell.mainItem.settings.usage : '';
    return usage === u || (['', 'addition'].includes(usage) && ['', 'addition'].includes(u));
  });
}
function filterColor(cs, own, colorId, r) {
  const g = r.game;
  if (colorId === 'Random') {
    colorId = g.roundRules().includes('Monochrome') ? g.palette.fromType('Random', g.palette.MONO)?.id : g.palette.fromType('Random', g.palette.DEFAULT)?.id;
  }
  return cs.filter((c) => { const cell = r.cells.get(c); return cell && compareColor(cell.tagColored, own, colorId); });
}
function pickN(arr, n, rng) {
  const pool = [...arr], out = [];
  for (let i = 0; i < n && pool.length; i++) { const v = rng.pick(pool); pool.splice(pool.indexOf(v), 1); out.push(v); }
  return out;
}

function simpleTargetCoords(m, item) {
  let cs = [];
  const r = item.roulette;
  if (!r) return cs;
  switch (m.target_type) {
    case 'Ball':
      for (const run of simpleTargetRunners(m, item)) { const c = run.coord(); if (!cs.includes(c)) cs.push(c); }
      break;
    case 'Road': case 'NotRoad': case '': case 'ItemHeat': case 'HeatLimit': case 'Card': case 'House': {
      const ic = item.hasCoord() ? item.getCoord() : NOCOORD;
      let place = m.target_type;
      if (place === 'Card') place = 'Road'; else if (place === 'House') place = 'NotRoad';
      cs = (place === 'ItemHeat' || place === 'HeatLimit') ? r.field.relative(ic, 'All') : r.field.relative(ic, place);
      cs = filterValid(cs, r);
      if (m.target_place) cs = intersects(cs, r.field.relative(ic, m.target_place));
      if (m.target_color) cs = filterColor(cs, item.tagColored, m.target_color, r);
      if (m.target_tag) cs = filterTag(cs, m.target_tag, r);
      if (m.target_tags_any?.length) cs = cs.filter(c => m.target_tags_any.some(tag => r.cells.get(c)?.hasTag(tag)));
      if (m.activator_value_usage_type) cs = filterUsage(cs, m.activator_value_usage_type, r);
      // конкретный персонаж (любой ярус) — для AddValue (Арендодатель: «Аферист рядом теряет $»); у AddTag/AddItem — свой фильтр
      if (m.target_item_id && m.kind === 'AddValue') cs = cs.filter((c) => { const it = r.cells.get(c)?.mainItem; return it && r.game.upgradeRoot(it.id) === m.target_item_id; });
      break;
    }
    default: break;
  }
  return unique(cs);
}
function simpleTargetRunners(m, item) {
  const r = item.roulette;
  const out = [];
  if (!r || !['Ball', 'RunDirection', 'RunRemained', 'RunRemainedDir'].includes(m.target_type)) return out;
  let cs = [...r.field.road];
  if (m.target_place) {
    const ic = item.hasCoord() ? item.getCoord() : NOCOORD;
    cs = intersects(cs, r.field.relative(ic, m.target_place));
  }
  for (const run of r.runners) {
    if (!run.isValid() || !run.hasCoord() || !cs.includes(run.coord())) continue;
    if (m.target_color && !compareColor(run.tagColored, item.tagColored, m.target_color)) continue;
    if (m.target_tag && !run.hasTag(m.target_tag)) continue;
    if (m.activator_value_usage_type && run.settings.usage !== m.activator_value_usage_type) continue;
    out.push(run);
  }
  return out;
}
function targetIdsCoords(m, r) {
  const out = [];
  if (m.use_target_ids?.length) for (const [c, cell] of r.cells) if (cell.mainItem && m.use_target_ids.includes(cell.mainItem.id)) out.push(c);
  return out;
}
function placeConditions(coord, quirks) {
  const x = KX(coord), y = KY(coord);
  const out = [];
  if (x === 2 && y === 2) out.push('CornerLeftUp', 'Corner');
  else if (x === 2 && y === 9) out.push('CornerLeftDown', 'Corner');
  else if (x === 9 && y === 9) out.push('CornerRightDown', 'Corner');
  else if (x === 9 && y === 2) out.push(quirks.cornerRightUpBug ? 'CornerRightDown' : 'CornerRightUp', 'Corner');
  if (x <= 2 && y >= 2 && y <= 9) out.push('SideLeft');
  if (x >= 9 && y >= 2 && y <= 9) out.push('SideRight');
  if (y <= 2 && x >= 2 && x <= 9) out.push('SideUp');
  if (y >= 9 && x >= 2 && x <= 9) out.push('SideDown');
  return out;
}

export function runMechanic(m, item, event = null, house = null) {
  if (item.houseLocked || house?.houseLocked) return;
  if(item.game.allowPokerMechanic&&!item.game.allowPokerMechanic(item,m,event))return;
  if(m.kind.startsWith('Poker')&&item.game.runPokerPower)return item.game.runPokerPower(item,m,event);
  if (m.kind === 'Activate' && m.pokerFullActivation && item.game.activatePokerTargets) return item.game.activatePokerTargets(item,m);
  const v24House = item.game.v24 && (house?.settings.v24House ? house : item.settings.v24House ? item : null);
  if (v24House && item.game.directHousesDisabled) return;
  if (v24House && ['AddValue', 'ComboGain'].includes(m.kind) && !nativeRequirements(m, item)) return;
  let stamps;
  if (item.game.data.meta.engine?.mergeV23 && (m.once || m.once_per_round)) {
    const stamp = m.once_per_round ? item.game.roundNumber : item.game.spinSerial;
    const used = item.nativeMechanicStamps ??= new Map();
    if (used.get(m) === stamp) return;
    used.set(m, stamp);
    stamps = used;
  }
  if (v24House && item.game.collectIncome) {
    const stats = item.game.stats.houseIncome ??= {};
    (stats[v24House.id] ??= { triggers: 0, income: 0 }).triggers++;
  }
  const apply = mechanicsByKind[m.kind];
  if (!apply) return;
  const host = house ?? item;
  const effective = houseMechanicAtValue(m, host.mainValue, host.settings?.valueMin);
  if (!item.settings.v25House) return apply(effective, item, house);
  const r = item.roulette, g = item.game;
  const sum = item.successAdd, activations = item.successActivations, tickets = g.tickets;
  const loops = r?.loopCounter;
  const runner = r?.runners[0], distance = runner?.runLength;
  const changed = apply(effective, item, house);
  if (r && (changed || sum !== item.successAdd || activations !== item.successActivations ||
    tickets !== g.tickets || loops !== r.loopCounter || distance !== runner?.runLength)) {
    if (g.v29 && (g.state === STATE.Building || g.state === STATE.Running)) g.v29.spinHouses.add(item.id);
    r.fx({ t: 'v25HousePulse', coord: item.parent?.coord });
  } else {
    stamps?.delete(m);
  }
}
const mechanicsByKind = {
  AddValue: mechAddValue, Activate: mechActivate, SetColored: mechSetColored, AddItem: mechAddItem, AddTag: mechAddTag,
  V25Combo: (m, item, house) => item.game.addCombo(m.value, item.getCoord(), false, house ?? item),
  ComboGain: (m, item, house) => {
    if (!item.roulette || item.mainValue <= 0) return false;
    const bonus = m.bonus_counting_type ? activateBonus(m, item, item.mainValue, new Map()) : item.mainValue;
    if (bonus <= 0) return false;
    return item.game.addCombo(bonus, item.getCoord(), false, house ?? item);
  },
};

function mainValueTargetCoords(m, item, ids) {
  if (item.game.data.meta.engine?.mergeV23 && m.use_target_ids?.length && !ids.length) return [];
  let cs = simpleTargetCoords(m, item);
  const r = item.roulette;
  if (item.game.v24 && m.target_type === 'Card' && m.target_value_type === 'MoneyValue') {
    cs = cs.filter(coord => {
      const it = r.cells.get(coord)?.mainItem;
      return it?.type === 'Card' && !it.settings.isBlocked && !item.game.isSilhouette(it.id);
    });
  } else if (['Road', 'NotRoad', '', 'Card', 'House'].includes(m.target_type)) cs = filterMainValueEnabled(cs, r);
  else if (['ItemHeat', 'HeatLimit'].includes(m.target_type)) cs = cs.filter((c) => r.cells.get(c).mainItem);
  return ids.length ? cs.filter((c) => ids.includes(c)) : cs;
}

function pickValueTargets(m, item) {
  const r = item.roulette;
  const cells = mainValueTargetCoords(m, item, targetIdsCoords(m, r));
  if (item.game.data.meta.engine?.mergeV23 && m.target_getter === 'Poorest') {
    const money = coord => r.cells.get(coord).mainItem?.moneyValue ?? 0;
    return cells.sort((a, b) => money(a) - money(b) || a - b).slice(0, m.target_count);
  }
  return pickN(cells, m.target_count, item.game.rng);
}

function bonusCellType(t) { return t === 'Card' ? 'Road' : t === 'House' ? 'NotRoad' : t; }
function nativeRequirements(m, item) {
  if (!m.condition_tag) return true;
  const r = item.roulette;
  const tag = m.condition_tag === 'SelectedTag' ? item.selectedTag : m.condition_tag;
  const nearby = r.field.relative(item.getCoord() ?? NOCOORD, m.condition_place || 'Road');
  const present = nearby.some(key => {
    const other = r.cells.get(key)?.mainItem;
    return tag && other && !r.game.isSilhouette(other.id) && other.hasTag(tag);
  });
  return present !== !!m.condition_absent;
}

function activateBonus(m, item, mod, sources) {
  const r = item.roulette;
  if (!['Road', 'NotRoad', '', 'Card', 'House'].includes(m.bonus_target_type)) { r.log(`AddValue: неверный BonusTargetType «${m.bonus_target_type}»`); return mod; }
  const initialValue = mod;
  const ic = item.hasCoord() ? item.getCoord() : NOCOORD;
  let cs = r.field.relative(ic, bonusCellType(m.bonus_target_type));
  if (m.bonus_target_place) cs = intersects(cs, r.field.relative(ic, m.bonus_target_place));
  cs = filterValid(cs, r);
  if (m.v25Occupied) cs = cs.filter(coord => r.game.v25RoadCharacter(r.cells.get(coord)));
  if (m.bonus_target_color) cs = filterColor(cs, item.tagColored, m.bonus_target_color, r);
  if (m.bonus_target_tag) cs = filterTag(cs, m.bonus_target_tag === 'SelectedTag' ? item.selectedTag : m.bonus_target_tag, r);
  const mult = ['division', 'multiplication'];
  switch (m.bonus_counting_type) {
    case 'CellCount':
      mod = 0;
      if(m.pokerDistinctProfessions&&item.game.distinctPokerProfessions)cs=item.game.distinctPokerProfessions(cs);
      for (const c of cs) { mod = mod === 0 && mult.includes(m.bonus_usage_type) ? 1 : modify(mod, 1, m.bonus_usage_type); sources.set(r.cells.get(c), 1); }
      break;
    case 'CellValue':
      mod = 0;
      cs = filterMainValueEnabled(cs, r);
      for (const c of cs) { const v = r.cells.get(c).mainValue; mod = mod === 0 && mult.includes(m.bonus_usage_type) ? v : modify(mod, v, m.bonus_usage_type); sources.set(r.cells.get(c), v); }
      break;
    case 'ColorCount': {
      const colors = new Set();
      for (const coord of cs) {
        const cell = r.cells.get(coord), it = cell.mainItem;
        if (it && !it.settings.isBlocked && !r.game.isSilhouette(it.id) && cell.tagColored) colors.add(cell.tagColored.id);
      }
      mod = colors.size;
      break;
    }
    case 'ItemMoneyValue':
      mod = 0;
      for (const c of cs) { const cell=r.cells.get(c), v=m.pokerFullIncome?(cell.mainItem?.moneyValue||0):cell.moneyValue; mod = mod === 0 && mult.includes(m.bonus_usage_type) ? v : modify(mod, v, m.bonus_usage_type); sources.set(cell, v); }
      break;
    default:
      r.log(`AddValue: неверный BonusCountingType «${m.bonus_counting_type}» — бонус не считается`);
      return mod;
  }
  if (!cs.length) return mod;
  if (m.bonus_value_usage_type) {
    if (item.mainValueEnabled || (r.game.v24 && initialValue !== 0)) {
      if (isZero(mod) && m.bonus_value_usage_type === 'division') return mod;
      const base = m.pokerFixedValue ?? (r.game.v24 ? initialValue : m.target_type === 'PlayerScore' && m.target_value_type === 'MoneyValue' ? item.moneyValue : item.mainValue);
      mod = modify(mod, base, m.bonus_value_usage_type);
    }
  }
  return mod;
}

function mechAddValue(m, item, house = null) {
  const r = item.roulette;
  const g = item.game;
  if (!r) return;
  let mod = 0;
  if (item.mainValueEnabled) mod = m.target_type === 'PlayerScore' && m.target_value_type === 'MoneyValue' ? item.moneyValue : item.mainValue;
  if (g.data.meta.engine?.mergeV23) {
    if (m.target_value_type === 'PayoutMultiplier' || !nativeRequirements(m, item)) return;
    if (m.target_type === 'PlayerScore' && m.target_value_type === 'MoneyValue') mod = item.moneyValue;
    if (m.value) mod = m.value_from_quota ? r.moneyQuota * m.value : m.value;
  }
  if (m.v25FromIncome) mod = item.moneyValue;
  if (m.pokerFixedValue != null) mod = m.pokerFixedValue;
  if (g.rng.next() > m.chance) { r.log('AddValue: не повезло (Chance)'); return; }
  if (m.my_position_req && !(item.parent && placeConditions(item.getCoord(), g.quirks).includes(m.my_position_req))) { r.log('AddValue: не та позиция'); return; }
  const sources = new Map();
  if (m.bonus_usage_type) mod = activateBonus(m, item, mod, sources);
  if (g.data.meta.engine?.mergeV23) {
    if (m.value_multiplier !== 1) mod = Math.round(mod * m.value_multiplier);
    const upgrade = m.house_upgrade_fields ? null : house ?? (item.type === 'House' && m.value && !m.v25Fixed ? item : null);
    if (upgrade) mod += Math.sign(mod) * Math.max(0, upgrade.mainValue - upgrade.settings.valueMin);
    if (m.value_from_quota) mod = Math.round(mod);
  }
  const usage = m.value_usage || item.settings.usage; // ValueUsage механики (Арендодатель: штраф у дающего персонажа) — иначе знак предмета
  // Only the Poker bundle sets this flag; the other versions keep the original math.
  if (m.pokerPower) {
    if (usage === 'multiplication') mod = 1 + (mod - 1) * m.pokerPower;
    else if (usage === 'division') mod = mod ? 1 / (1 + (1 / mod - 1) * m.pokerPower) : 0;
    else mod *= m.pokerPower;
  }
  if (isZero(mod) && usage === 'division') return;
  if (isZero(mod)) { r.log(`«${g.name(item.id)}»: бонус равен нулю`); return; }
  if (m.pokerProfession && g.applyProfessionHouseEffect?.(item, m, { kind: 'value', amount: mod, usage, money: m.target_value_type === 'MoneyValue' })) return;
  const log = (s) => r.log(s);
  const addDuration = (cell, delta, money, onItem) => {
    if (m.duration_type) cell.durations.push({ type: m.duration_type, left: m.duration, value: delta, money, mainItem: onItem, item: onItem ? cell.mainItem : null });
  };
  switch (m.target_type) {
    case 'PlayerScore': {
      const before = g.roundScore ?? r.moneyScore + (g.state === STATE.Running ? g.v26?.spinMoney ?? 0 : 0);
      const base = trunc(modify(before, mod, usage, log)) - before;
      const d = r.awardMoney(base, house ?? item);
      item.successAdd += d;
      g.onMechStat?.(item, 'score', d, m);
      r.log(`«${g.name(item.id)}» +${d} к очкам`, 'score');
      r.fx({ t: 'score', item, value: d });
      break;
    }
    case 'Ticket': {
      const before = g.tickets;
      g.setTickets(trunc(modify(g.tickets, mod, usage, log)));
      g.onMechStat?.(item, 'ticket', g.tickets - before, m);
      r.log(`«${g.name(item.id)}» билеты ${before} → ${g.tickets}`, 'ticket');
      r.fx({ t: 'ticket', item, value: g.tickets - before });
      break;
    }
    case 'LoopComplitedCounter': {
      const before = r.loopCounter;
      r.setLoopCounter(trunc(modify(r.loopCounter, mod, usage, log)));
      g.onMechStat?.(item, 'loop', r.loopCounter - before, m);
      break;
    }
    case 'Card': case 'House': {
      const cs = pickValueTargets(m, item);
      if (!cs.length) r.log(`«${g.name(item.id)}»: нет целей`);
      for (const c of cs) {
        const cell = r.cells.get(c);
        const t = cell.mainItem;
        if (!t) continue; // клетка опустела раньше в той же цепочке событий (например, цель убили)
        let d;
        if (m.target_value_type === 'MoneyValue') {
          const b = t.moneyValue; t.moneyValue = trunc(modify(t.moneyValue, mod, usage, log));
          if (usage === 'subtraction' && (g.data.meta?.engine?.locations || g.data.meta?.engine?.landlord)) t.moneyValue = Math.max(0, t.moneyValue); // «−$ соседям» — не ниже 0
          d = t.moneyValue - b;
        }
        else { const b = t.mainValue; t.mainValue = trunc(modify(t.mainValue, mod, usage, log)); d = t.mainValue - b; }
        item.successAdd += d;
        if (m.target_value_type === 'MoneyValue') {
          g.recordSpinContribution(house ?? item, 'income', d);
          g.onMechStat?.(item, m.duration_type ? 'moneyTemp' : 'money', d, m);
        }
        r.fx({ t: 'buff', from: item, coord: c, value: d, money: m.target_value_type === 'MoneyValue' });
        r.log(`«${g.name(item.id)}» → «${g.name(t.id)}» ${d >= 0 ? '+' : ''}${d} ${m.target_value_type === 'MoneyValue' ? '$' : 'Value'}${m.duration_type ? ` на ${m.duration} ${m.duration_type}` : ''}`, 'buff');
        addDuration(cell, d, m.target_value_type === 'MoneyValue', true);
      }
      break;
    }
    case 'Road': case 'NotRoad': case '': {
      const cs = pickValueTargets(m, item);
      for (const c of cs) {
        const cell = r.cells.get(c);
        let d;
        if (m.target_value_type === 'MoneyValue') { const b = cell.moneyValue; cell.moneyValue = trunc(modify(cell.moneyValue, mod, usage, log)); d = cell.moneyValue - b; }
        else { const b = cell.mainValue; cell.mainValue = trunc(modify(cell.mainValue, mod, usage, log)); d = cell.mainValue - b; }
        item.successAdd += d;
        r.fx({ t: 'buff', from: item, coord: c, value: d, money: m.target_value_type === 'MoneyValue' });
        addDuration(cell, d, m.target_value_type === 'MoneyValue', false);
      }
      break;
    }
    case 'Ball': case 'RunDirection': {
      const prop = m.target_type === 'Ball' ? 'mainValue' : 'runDirection';
      for (const run of pickN(simpleTargetRunners(m, item).filter((x) => m.target_type !== 'Ball' || x.mainValueEnabled), m.target_count, g.rng)) {
        run[prop] = trunc(modify(run[prop], mod, usage, log));
      }
      break;
    }
    case 'RunRemained': case 'RunRemainedDir': {
      if (m.pending_spin_distance && g.state === STATE.Building) {
        item.pendingSpinDistance = (item.pendingSpinDistance ?? 0) + mod;
        g.onMechStat?.(item, 'run', mod, m);
        r.log(`«${g.name(item.id)}» +${mod} клеток хода на ближайшую крутку`, 'buff');
        return true;
      }
      const prop = m.target_type === 'RunRemained' ? 'runRemained' : 'runRemainedDir';
      for (const run of pickN(simpleTargetRunners(m, item), m.target_count, g.rng)) {
        const before = run[prop];
        const remaining = modify(before, mod, usage, log);
        if (item.settings.v25House && prop === 'runRemained') run.runLength = run.passed + Math.max(0, remaining);
        else run[prop] = remaining;
        g.onMechStat?.(item, 'run', run[prop] - before, m);
        r.log(`«${g.name(item.id)}» меняет ход шара`, 'buff');
      }
      break;
    }
    case 'ItemHeat': case 'HeatLimit': {
      for (const c of pickValueTargets(m, item)) {
        const t = r.cells.get(c).mainItem;
        if (!t) continue;
        if (m.target_type === 'ItemHeat') t.setHeat(trunc(modify(t.heat, mod, usage, log)));
        else t.setHeatLimit(trunc(modify(t.heatLimit, mod, usage, log)));
      }
      break;
    }
    default:
      r.log(`AddValue: неверный TargetType «${m.target_type}»`);
  }
  if (m.target_getter === 'забрать value') {
    for (const [obj, v] of sources) {
      if (m.target_value_type === 'MoneyValue') obj.moneyValue = trunc(obj.moneyValue - v);
      else obj.mainValue = trunc(obj.mainValue - v);
    }
  }
}

function activateTargetCoords(m, item, ids, filterAct = true) {
  const chooseColor = filterAct && item.settings?.v25House && m.target_color === 'Random';
  let cs = simpleTargetCoords(chooseColor ? { ...m, target_color: '' } : m, item);
  const r = item.roulette;
  if (['Road', 'NotRoad', '', 'Card', 'House'].includes(m.target_type)) {
    if (filterAct) cs = filterCanActivate(cs, r);
    if ((m.v25Occupied || item.settings?.v25House) && m.target_type === 'Road') {
      cs = cs.filter(coord => r.game.v25RoadCharacter(r.cells.get(coord)));
    }
    if (item.hasCoord()) { const ic = item.getCoord(); if (cs.includes(ic) && item.parent === r.cells.get(ic)) cs = cs.filter((c) => c !== ic); }
  }
  if (ids.length) cs = cs.filter(c => ids.includes(c));
  if (chooseColor) {
    const color = r.game.rng.pick(unique(cs.map(c => r.cells.get(c).tagColored?.id).filter(Boolean)));
    cs = cs.filter(c => r.cells.get(c).tagColored?.id === color);
  }
  return cs;
}

function mechActivate(m, item, house = null) {
  const r = item.roulette;
  const g = item.game;
  if (!r) return;
  if (g.rng.next() > m.chance) { r.log('Activate: не повезло (Chance)'); return; }
  if (m.my_position_req && !(item.parent && placeConditions(item.getCoord(), g.quirks).includes(m.my_position_req))) { r.log('Activate: не та позиция'); return; }
  const targetCount = m.target_count + (m.house_upgrade_fields ? 0 : house
    ? Math.max(0, house.mainValue - house.settings.valueMin)
    : g.data.meta.engine?.mergeV23 && item.type === 'House' ? Math.max(0, item.mainValue - item.settings.valueMin) : 0);
  const ids = targetIdsCoords(m, r);
  if (g.data.meta.engine?.mergeV23 && m.use_target_ids?.length && !ids.length) return;
  switch (m.target_type) {
    case 'Card': case 'House': {
      for (const c of pickN(activateTargetCoords(m, item, ids), targetCount, g.rng)) {
        const cell = r.cells.get(c);
        for (let j = 0; j < m.activation_count; j++) {
          if (cell.mainItem && cell.mainItem.canActivate()) {
            item.successActivations += 1;
            g.onMechStat?.(item, 'act', 1, m);
            cell.mainItem.queueActivate(item, m, house ?? item);
            for (const sub of cell.items) if (sub !== cell.mainItem && sub.canActivate()) sub.queueActivate(item, m, house ?? item);
          }
        }
      }
      break;
    }
    case 'Road': case 'NotRoad': case '': {
      const cs = pickN(activateTargetCoords(m, item, ids), targetCount, g.rng);
      r.log(cs.length ? `«${g.name(item.id)}» активирует клетки (${cs.length})` : `«${g.name(item.id)}»: нет клеток для активации`, 'act');
      for (const c of cs) {
        const cell = r.cells.get(c);
        for (let j = 0; j < m.activation_count; j++) {
          if (cell.canActivate()) { item.successActivations += 1; g.onMechStat?.(item, 'act', 1, m); }
          cell.activate(item, null, house ?? item);
        }
      }
      break;
    }
    case 'Ball': {
      const runs = pickN(simpleTargetRunners(m, item).filter((x) => x !== item.parent && x.canActivate()), m.target_count, g.rng);
      for (const run of runs) for (let j = 0; j < m.activation_count; j++) item.successActivations += 1;
      break;
    }
    default: r.log(`Activate: неверный TargetType «${m.target_type}»`);
  }
}

function mechSetColored(m, item) {
  const r = item.roulette;
  const g = item.game;
  if (!r) return;
  let changed = false;
  if (m.target_type === 'Ball') {
    for (const run of pickN(simpleTargetRunners(m, item), m.target_count, g.rng)) {
      g.onMechStat?.(item, 'paintBall', 1, m);
      run.tagColored = m.new_color === 'Same' ? item.tagColored : g.palette.fromType(m.new_color, g.palette.DEFAULT, run.tagColored?.id);
    }
  } else if (['Road', 'NotRoad', ''].includes(m.target_type)) {
    let targets = simpleTargetCoords(m, item);
    if (item.settings.v25House) {
      const newColor = m.new_color === 'Same' ? item.tagColored?.id : m.new_color;
      if (g.restoreNextMonochrome && !g.palette.MONO[newColor]) return false;
      targets = targets.filter(c => {
        const cell = r.cells.get(c);
        return g.v25RoadCharacter(cell) && cell.tagColored?.id !== newColor;
      });
    }
    const cs = pickN(targets, m.target_count, g.rng);
    for (const c of cs) {
      const cell = r.cells.get(c);
      const before = cell.tagColored;
      const col = m.new_color === 'Same' ? item.tagColored : g.palette.fromType(m.new_color, g.palette.DEFAULT, cell.tagColored?.id);
      if (col !== cell.tagColored) g.onMechStat?.(item, 'paint', 1, m);
      cell.setTagColored(col);
      changed ||= cell.tagColored !== before;
      r.fx({ t: 'paint', from: item, coord: c, color: col?.id || null });
      r.log(`«${g.name(item.id)}» перекрашивает клетку в ${col ? col.name : 'бесцветный'}`, 'paint');
    }
  }
  return changed;
}

function addItemTargetCoords(m, item, withValid) {
  let cs = [];
  const r = item.roulette;
  if (m.target_type === 'Ball') {
    for (const run of simpleTargetRunners(m, item)) { const c = run.coord(); if (!cs.includes(c)) cs.push(c); }
  } else if (['Road', 'NotRoad', '', 'ItemHeat', 'HeatLimit'].includes(m.target_type)) {
    const ic = item.hasCoord() ? item.getCoord() : NOCOORD;
    cs = ['ItemHeat', 'HeatLimit'].includes(m.target_type) ? r.field.relative(ic, 'All') : r.field.relative(ic, m.target_type);
    if (withValid) cs = filterValid(cs, r);
    if (m.target_place) cs = intersects(cs, r.field.relative(ic, m.target_place));
    if (m.target_color) cs = filterColor(cs, item.tagColored, m.target_color, r);
    if (m.target_tag) cs = filterTag(cs, m.target_tag, r);
    if (m.activator_value_usage_type) cs = filterUsage(cs, m.activator_value_usage_type, r);
  }
  if (m.target_item_id) cs = cs.filter((c) => r.cells.get(c)?.mainItem?.id === m.target_item_id);
  return unique(cs);
}
function copiedCoords(m, item) {
  let cs = [];
  const r = item.roulette;
  if (['Road', 'NotRoad', '', 'ItemHeat', 'HeatLimit'].includes(m.copied_target_type)) {
    const ic = item.hasCoord() ? item.getCoord() : NOCOORD;
    cs = ['ItemHeat', 'HeatLimit'].includes(m.copied_target_type) ? r.field.relative(ic, 'All') : r.field.relative(ic, m.copied_target_type);
    cs = filterValid(cs, r);
    if (m.copied_target_place) cs = intersects(cs, r.field.relative(ic, m.copied_target_place));
    if (m.copied_target_color) cs = filterColor(cs, item.tagColored, m.copied_target_color, r);
    if (m.copied_target_tag) cs = filterTag(cs, m.copied_target_tag, r);
    if (m.copied_target_value_usage_type) cs = filterUsage(cs, m.copied_target_value_usage_type, r);
  }
  return unique(cs);
}

function mechAddItem(m, item) {
  const r = item.roulette;
  const g = item.game;
  if (!r || !['Road', 'NotRoad', ''].includes(m.target_type)) return;
  const put = m.item_mech === 'поставить';
  const cs = pickN(addItemTargetCoords(m, item, !put), m.target_count, g.rng);
  for (const c of cs) {
    const cell = r.cells.get(c);
    let spawned = null;
    if (put) {
      let settings = m.new_item_id ? g.data.items[m.new_item_id] : null;
      if (!settings) {
        const cc = pickN(copiedCoords(m, item), 1, g.rng);
        if (cc.length !== 1) return;
        const src = r.cells.get(cc[0]);
        if (!src.mainItem) return;
        settings = src.mainItem.settings;
      }
      const it = new Item(g, settings);
      it.ownRoulette = r;
      it.heatLimit = settings.overheat;
      r.log(`«${g.name(item.id)}» ставит «${g.name(settings.id)}»`, 'spawn');
      const wasOwn = !!cell.mainItem?.own;
      g.moveItemToCellPure(it, cell);
      if (wasOwn && cell.mainItem) cell.mainItem.own = true; // превратился свой (Силуэт) — остаётся своим (Арендодатель: в колоду — новым)
      g.onMechStat?.(item, 'spawn', 1, m);
      spawned = settings.key || settings.id;
    } else if (cell.mainItem) {
      g.onMechStat?.(item, 'kill', 1, m);
      r.log(`«${g.name(item.id)}» убирает «${g.name(cell.mainItem.id)}»`, 'kill');
      g.removeItemFromCell(cell);
    }
    // интерфейс: «появление» — летит портрет того, кто встанет; «убийство» — пуля (kill)
    r.fx({ t: 'spawn', from: item, coord: c, id: spawned, kill: !put });
  }
}

function mechAddTag(m, item) {
  const r = item.roulette;
  const g = item.game;
  if (!r) return;
  let tags;
  if (m.tags_count >= m.new_tags.length) tags = m.new_tags;
  else { const pool = [...m.new_tags]; tags = []; for (let i = 0; i < m.tags_count; i++) { const t = g.rng.pick(pool); pool.splice(pool.indexOf(t), 1); tags.push(t); } }
  if (!tags.length) return;
  if (!['Card', 'House', 'Road', 'NotRoad', ''].includes(m.target_type)) return;
  if (m.pokerProfession && g.applyProfessionHouseEffect?.(item, m, { kind: 'tags', tags })) return;
  let cs = simpleTargetCoords(m, item);
  if (m.target_item_id) cs = cs.filter((c) => r.cells.get(c)?.mainItem?.id === m.target_item_id);
  if (m.target_value_usage_type) cs = cs.filter((c) => r.cells.get(c)?.mainItem?.settings.usage === m.target_value_usage_type);
  if (item.settings.v25House && m.tag_mech === 'дать') {
    cs = cs.filter(c => {
      const cell = r.cells.get(c);
      return g.v25RoadCharacter(cell) && tags.some(tag => !cell.mainItem.hasTag(tag));
    });
  }
  let changed = false;
  for (const c of pickN(cs, m.target_count, g.rng)) {
    const cell = r.cells.get(c);
    const recipient = cell.mainItem;
    if (!recipient) continue;
    if (m.tag_mech === 'дать') {
      const added = [];
      for (const tag of tags) {
        if (recipient.tags.includes(tag)) continue;
        if (!recipient.hasTag(tag)) added.push(tag);
        recipient.tags.push(tag);
        cell.tags.push(tag);
        changed = true;
        g.onMechStat?.(item, 'tag', 1, m);
      }
      r.log(`«${g.name(item.id)}» даёт тег ${tags.join(', ')} → «${g.name(recipient.id)}»`, 'tag');
      if (added.length) r.fx({ t: 'tag', from: item, coord: c, item: recipient, tags: added });
    } else if (m.tag_mech === 'удалить') {
      for (const t of tags) { if (recipient.tags.includes(t)) g.onMechStat?.(item, 'untag', 1, m); recipient.tags = recipient.tags.filter((x) => x !== t); cell.tags = cell.tags.filter((x) => x !== t); }
      r.fx({ t: 'tag', from: item, coord: c, tags, remove: true });
    }
  }
  return changed;
}

// ---- колоды и паки ------------------------------------------------------------------------------

export class DeckInst {
  constructor(game, limitMax = -1) { this.game = game; this.items = []; this.count = new Map(); this.cost = new Map(); this.weight = new Map(); this.limitMax = limitMax; }
  append(item, n = 1, stacking = true) {
    if (stacking) {
      if (this.items.includes(item)) { this.count.set(item, this.count.get(item) + n); return; }
      for (const x of this.items) if (x.settings.id === item.settings.id && !!x.awakened === !!item.awakened) { this.count.set(x, this.count.get(x) + n); return; }
    }
    if (this.limitMax >= 0 && this.items.length >= this.limitMax) return;
    this.count.set(item, n);
    this.items.push(item);
    item.deck = this;
  }
  erase(item, n = 0) {
    if (!this.items.includes(item)) return;
    if (n === 0) n = this.count.get(item);
    this.count.set(item, this.count.get(item) - n);
    if (this.count.get(item) <= 0) {
      if (item.deck === this) item.deck = null;
      this.count.delete(item); this.cost.delete(item); this.weight.delete(item);
      this.items = this.items.filter((x) => x !== item);
    }
  }
  clear() { for (const it of this.items) if (it.deck === this) it.deck = null; this.items = []; this.count.clear(); this.cost.clear(); this.weight.clear(); }
  canAppend() { return !(this.limitMax >= 0 && this.items.length >= this.limitMax); }
  canAppendItem(it) { return !!it && !this.items.includes(it) && this.canAppend(); }
  itemCount(it) { return this.items.includes(it) ? (this.count.get(it) ?? 1) : 0; }
  itemCost(it) { return this.items.includes(it) ? (this.cost.get(it) ?? it.settings.shopCost) : 0; }
  total() { let n = 0; for (const it of this.items) n += this.count.get(it) || 0; return n; }
}

export class Pack extends DeckInst {
  constructor(game, def) {
    super(game, def?.limitMax ?? -1);
    this.def = def;
    this.id = def?.id || '';
    this.packCost = def?.cost ?? 0;
    this.itemsToTake = def?.itemsToTake ?? 0;
    this.itemsTaken = 0;
    this.fillSources = [...(def?.fillSources || [])];
    this.fillCount = [...(def?.fillCount || [])];
    this.fillItemSetCost = [...(def?.fillItemSetCost || [])];
    this.fillItemSetCount = [...(def?.fillItemSetCount || [])];
    this.fillItemSetWeight = [...(def?.fillItemSetWeight || [])];
    this.fillUseWeights = [...(def?.fillUseWeights || [])];
    this.fillAllowDuplicates = [...(def?.fillAllowDuplicates || [])];
    this.sourceOverride = new Map();
  }
  copy() {
    const p = new Pack(this.game, null);
    Object.assign(p, {
      id: this.id, limitMax: this.limitMax, packCost: this.packCost, itemsToTake: this.itemsToTake, itemsTaken: this.itemsTaken,
      fillSources: [...this.fillSources], fillCount: [...this.fillCount], fillItemSetCost: [...this.fillItemSetCost], fillItemSetCount: [...this.fillItemSetCount],
      fillItemSetWeight: [...this.fillItemSetWeight], fillUseWeights: [...this.fillUseWeights], fillAllowDuplicates: [...this.fillAllowDuplicates],
      sourceOverride: new Map(this.sourceOverride),
    });
    for (const it of this.items) { const d = it.duplicate(); p.items.push(d); d.deck = p; p.count.set(d, this.count.get(it)); if (this.cost.has(it)) p.cost.set(d, this.cost.get(it)); if (this.weight.has(it)) p.weight.set(d, this.weight.get(it)); }
    return p;
  }
  addFrom(o) {
    this.limitMax += o.limitMax;
    this.packCost += o.packCost; this.itemsToTake += o.itemsToTake; this.itemsTaken += o.itemsTaken;
    this.fillSources.push(...o.fillSources); this.fillCount.push(...o.fillCount); this.fillItemSetCost.push(...o.fillItemSetCost);
    this.fillItemSetCount.push(...o.fillItemSetCount); this.fillItemSetWeight.push(...o.fillItemSetWeight);
    this.fillUseWeights.push(...o.fillUseWeights); this.fillAllowDuplicates.push(...o.fillAllowDuplicates);
    for (const [k, v] of o.sourceOverride) this.sourceOverride.set(k, v);
  }
  source(i) { return this.sourceOverride.get(i) || this.game.deckDef(this.fillSources[i]); }
  refill() {
    this.clear();
    this.itemsTaken = 0;
    for (let i = 0; i < this.fillSources.length; i++) {
      const src = this.source(i);
      if (!src) continue;
      for (const s of this.game.deckPick(src, this.fillCount[i], this.fillUseWeights[i], this.fillAllowDuplicates[i])) {
        const it = new Item(this.game, s);
        it.heatLimit = s.overheat;
        this.append(it, Math.max(1, this.fillItemSetCount[i] || 0));
        const target = this.items.find((x) => x.settings.id === s.id) || it;
        this.cost.set(target, this.fillItemSetCost[i] >= 0 ? this.fillItemSetCost[i] : deckSettingCost(src, s));
        this.weight.set(target, this.fillItemSetWeight[i] > 0 ? this.fillItemSetWeight[i] : deckSettingWeight(src, s));
      }
    }
  }
  replaceWithRandom(old) {
    let tries = 0;
    while (tries++ < 200) {
      const i = this.game.rng.int(0, this.fillSources.length - 1);
      const src = this.source(i);
      if (!src) return;
      const s = this.game.rng.pick(this.game.deckPick(src, 1, this.fillUseWeights[i], this.fillAllowDuplicates[i]));
      if (!s) return;
      if (this.items.some((x) => x.settings.id === s.id)) continue;
      const it = new Item(this.game, s);
      it.heatLimit = s.overheat;
      const idx = this.items.indexOf(old);
      if (idx < 0) return;
      this.items[idx] = it;
      it.deck = this;
      this.count.delete(old); this.cost.delete(old); this.weight.delete(old);
      this.count.set(it, 1);
      this.cost.set(it, this.fillItemSetCost[i] >= 0 ? this.fillItemSetCost[i] : deckSettingCost(src, s));
      this.weight.set(it, this.fillItemSetWeight[i] > 0 ? this.fillItemSetWeight[i] : deckSettingWeight(src, s));
      return;
    }
  }
  maxFill() {
    let sum = 0;
    for (let i = 0; i < this.fillSources.length; i++) {
      const s0 = this.source(0);
      if (this.fillAllowDuplicates[i]) { if (s0?.settings.length) sum += this.fillCount[i]; }
      else sum = Math.min(this.fillCount[i], s0?.settings.length ?? 0);
    }
    return sum;
  }
  canTake(item = null) {
    if (!this.items.length) return false;
    if (this.itemsToTake > 0 && this.itemsToTake <= this.itemsTaken) return false;
    if (item && !this.items.includes(item)) return false;
    return true;
  }
  take(item, n = 0) {
    if (!this.canTake(item)) return null;
    if (this.itemsToTake > 0) {
      this.itemsTaken += 1;
      this.erase(item, n);
      return this.items.includes(item) ? item.duplicate() : item;
    }
    return item.duplicate();
  }
}
function deckSettingCost(src, s) { return src.costs?.[s.id] ?? s.shopCost; }
function deckSettingWeight(src, s) { return src.weights?.[s.id] ?? s.deckWeight; }
function houseGrantTargets(settings) { return settings.mechanics.flatMap(m => m.grant_to ?? []); }

// ---- игровой цикл -------------------------------------------------------------------------------

export const STATE = {
  Building: 'Building', Running: 'Running', Drafting: 'Drafting', Rewarding: 'Rewarding', RewardingArtefacts: 'RewardingArtefacts', Shopping: 'Shopping',
  Bumper: 'Bumper', Defeat: 'Defeat', ProgressBoard: 'ProgressBoard', Victory: 'Victory', Starting: 'Starting',
};
export const PHYSICS_DT = 1 / 60;

// бандл хранит механики без пустых полей (scripts/build.mjs, meta.mechFields — поля по виду механики и их пустое значение);
// перед игрой поля возвращаются: движок и интерфейс читают их как пустые строки / пустые массивы
export function hydrateMechanics(data) {
  const f = data?.meta?.mechFields;
  if (!f || data.meta.mechHydrated) return data;
  for (const it of Object.values(data.items)) for (const m of it.mechanics || []) for (const [k, v] of Object.entries(f[m.kind] || {})) if (!(k in m)) m[k] = Array.isArray(v) ? [] : v;
  data.meta.mechHydrated = true;
  return data;
}

export class Game {
  constructor(data, opts = {}) {
    hydrateMechanics(data);
    this.data = data;
    this.seed = opts.seed ?? Math.floor(Math.random() * 1e9);
    this.rng = new Rng(this.seed);
    // только для замеров (scripts/house-power.mjs): длина хода шара из отдельного генератора, чтобы шансы домиков не сдвигали
    // её и забеги «с домиком / без» оставались парными. По умолчанию — общий генератор, как в игре.
    this.ballRng = opts.splitBallRng ? new Rng(this.seed * 7 + 1) : this.rng;
    // Мерж v17 (engine.stopPreview): доли хода шаров — отдельный поток, по одной на запуск; не зависит от того,
    // когда интерфейс спросил предсказание
    this.planRng = new Rng(this.seed * 11 + 5);
    this.runPlanT = null;
    this.quirks = { ...defaultQuirks(), ...(opts.quirks || {}) };
    this.quotaMult = opts.quotaMult ?? 1;
    this.palette = new Palette(this);
    this.clock = 0;
    this.deferred = [];
    this.timers = [];
    // Мерж v11 (engine.upgradeChoice): прокачка остановкой шара ждёт выбора игрока из вариантов яруса — игра на паузе
    this.upgradeChoices = [];
    // Мерж v12 (engine.slotMachine): слот-машина вместо паков персонажей — крутки в этом магазине, шанс трёх
    // одинаковых сверх естественного (растёт каждую крутку, сбрасывается на трёх одинаковых), последний результат
    this.slot = { spins: 0, pity: data.meta?.engine?.slotMachine?.pityBase ?? 0, last: null, total: 0, jackpots: 0, pairs: 0 };
    this.stats = { events: {}, perRound: [] };
    this.collectIncome = !!opts.collectIncome;
    this.directHousesDisabled = opts.directHousesDisabled === true;
    this.houseUpgrades = opts.houseUpgrades === false ? null : data.meta.engine?.houseUpgrades ?? null;
    this.originalComboRules = !!data.meta.engine?.originalComboRules;
    this.comboMultiplier = 1;
    this.v24 = data.meta.engine?.mergeV24 ? newV24State() : null;
    this.v25 = data.meta.engine?.mergeV25 ? { houses: new Map(), lastUnlockRound: null } : null;
    this.v29 = data.meta.engine?.mergeV29 && (opts.sprint || 'main_sprint') === 'main_sprint'
      ? { choices: [], roundComplete: false, spinMerges: 0, roundMerges: 0, houseRewards: [],
          objectives: V29_HOUSE_OBJECTIVES.map(objective => newV29Objective(objective)),
          objectiveRng: new Rng(this.seed + 290001), usedObjectives: new Set(V29_HOUSE_OBJECTIVES.map(objective => objective.id)),
          spinHouses: new Set(), roundMergeCells: new Set(), roundMergeKinds: new Set(),
          roundMergeSpins: 0, roundHouseSpins: 0, skippedPack: false, lastSpinIncome: 0 } : null;
    this.v26 = data.meta.engine?.houseExperience || this.v29
      ? { xp: 0, earned: 0, slot: null, choices: [], roundXp: 0, roundHouses: [], spinMoney: 0, spinPayout: null, quotaFailed: false }
      : null;
    this.roundScore = data.meta.engine?.v27RoundScore ? 0 : null;
    this.wholeShopPacks = !!data.meta.engine?.v26Rules;
    this.allowManualBallStop = !data.meta.engine?.v26Rules && !this.v29;
    this.spinSerial = 0;
    this.spinContributions = new Map();
    this.lastSpinContributions = new Map();
    this.roundIncome = data.meta.engine?.v26Rules ? { round: -1, total: 0, items: new Map(), revision: 0, leader: null } : null;
    this.reactionLine = null;
    this.tickets = 0;
    this.roulette = new Roulette(this);
    this.sprint = data.sprints[opts.sprint || 'main_sprint'];
    // туториал (Globals.tutorial → tutor_sprint): пистолет достаёт не все клетки трека (cell_3d.gd, unlock_field_*)
    this.tutorial = (opts.sprint || 'main_sprint') === 'tutor_sprint';
    this.playtestEndStage = this.tutorial ? 0 : opts.playtestEndStage ?? data.meta.engine?.playtestEndStage ?? 0;
    this.fieldUnlock = 0; // 0 — 4 клетки сверху, 1 — по 4 в середине каждой стороны, 2 — всё поле
    this.state = STATE.Starting;
    this.roundNumber = -1;
    this.currentStage = 0;
    this.roundSettings = null;
    this.ballUsed = 0;
    this.allowedToRun = false;
    this.requiredToKill = true;
    this.deletionCost = 2;
    this.bullets = 5; this.maxBullets = 5; this.minToRunBullets = 2;
    // правило варианта bullets (Мерж v14): { gold, silver } — золотые обязательны перед пуском шара, серебряные — нет
    const bl = data.meta?.engine?.bullets;
    if (bl) { this.maxBullets = this.bullets = bl.gold + bl.silver; this.minToRunBullets = bl.silver; }
    this.stage2Color = '';
    this.restoreNextMonochrome = false;
    this.quotaExceeded = false;
    this.nextItem = null; this.nextItems = []; this.nextItemsUpdated = false;
    this.tempDeckPacks = null;
    this.awaitingQuotaClick = false;
    this.endReason = '';

    // колоды
    this.runnersDeck = [];
    this.handDeck = new DeckInst(this);
    this.shopPackHouses = new Pack(this, null);
    this.shopPack = new Pack(this, null); this.shopPack.limitMax = 1;
    this.shopPacks = [];
    this.shopPacksSettings = [];
    this.roundRewardPack = new Pack(this, null); this.roundRewardPack.limitMax = 1;
    this.artefactsDeck = new DeckInst(this);
    this.artefactsDeck2 = new DeckInst(this);

    // выбор правил раундов (как в _ready)
    this.sprintRounds = [];
    let previousSpecial;
    this.sprint.roundSettings.forEach((pool, idx) => {
      let pick = this.data.rounds[this.rng.pick(pool)];
      if (pick && pick.rules.length) {
        if (this.v25) {
          if (previousSpecial && sameArr(previousSpecial.rules, pick.rules)) {
            const alternatives = pool.map(id => this.data.rounds[id])
              .filter(round => round?.rules.length && !sameArr(previousSpecial.rules, round.rules));
            if (alternatives.length) pick = this.rng.pick(alternatives);
          }
          previousSpecial = pick;
        } else {
          const stage = this.sprint.stage[idx];
          const prev = [];
          for (let i = 0; i < idx; i++) if (this.sprintRounds[i]?.rules.length && this.sprint.stage[i] === stage) prev.push(...this.sprintRounds[i].rules);
          let guard = 0;
          while (sameArr(prev, pick.rules) && guard++ < 100) pick = this.data.rounds[this.rng.pick(pool)];
        }
      }
      this.sprintRounds.push(pick);
    });
    if (data.meta.engine?.v26Rules && this.sprint === data.sprints.main_sprint) {
      const special = this.sprintRounds.flatMap((round, index) => round?.rules.length ? [index] : []);
      if (special.length === 4) {
        // Сохраняем первые два выбора и порядок бросков RNG для остального забега.
        const [first, second, third, last] = special;
        const firstRules = this.sprintRounds[first].rules;
        const secondRules = this.sprintRounds[second].rules;
        const optionsAt = index => this.sprint.roundSettings[index].map(id => data.rounds[id]).filter(round => round?.rules.length);
        const remaining = optionsAt(third).find(round => !sameArr(round.rules, firstRules) && !sameArr(round.rules, secondRules));
        const repeat = this.sprintRounds[last].rules.includes('RussianRoulette')
          ? this.sprintRounds[last] : optionsAt(last).find(round => sameArr(round.rules, firstRules));
        if (remaining && repeat) {
          this.sprintRounds[third] = remaining;
          this.sprintRounds[last] = repeat;
        }
      }
    }

    this.shopPackHouses.replaceFromPack(this.shopHouses(this.sprint.shops[0]));
    this.newRoundPacks();

    this.deckPacks = new Pack(this, this.data.packs[this.sprint.packsDeck[0]]);
    this.deckPacks.refill();
    for (const it of this.deckPacks.items) { it.initializeMainValue(this.rng); this.initializeTagColored(it); }
    // Мерж v17 (engine.randomStartDeck): стартовая колода каждый забег своя — size персонажей из пула (повторы можно):
    // каждого не больше max, разных не меньше minDistinct и (needRecipe) хотя бы одна пара, которая собирается в рецепт
    const rsd = this.tutorial && this.data.meta.engine?.mergeV23 ? null : this.data.meta?.engine?.randomStartDeck;
    if (rsd) {
      const pool = rsd.pool.filter((id) => this.data.items[id]);
      const pairOk = (ids) => !rsd.needRecipe || this.data.replaceItems.some((x) => ids.includes(x.itemToReplace) && x.conditionItems.some((c) => c !== x.itemToReplace && ids.includes(c)));
      let pick = null;
      for (let t = 0; t < 200 && !pick; t++) {
        const n = new Map(), out = [];
        while (out.length < rsd.size) { const id = this.rng.pick(pool.filter((x) => (n.get(x) || 0) < (rsd.max ?? rsd.size))); if (!id) break; n.set(id, (n.get(id) || 0) + 1); out.push(id); }
        if (out.length === rsd.size && n.size >= (rsd.minDistinct ?? 1) && pairOk([...n.keys()])) pick = out;
      }
      if (pick) {
        this.deckPacks.clear();
        for (const id of pick) { const d = new Item(this, this.data.items[id]); d.initializeMainValue(this.rng); this.initializeTagColored(d); this.deckPacks.append(d, 1); }
      }
    }
    // Арендодатель (engine.landlord): стартовое поле (Силуэты, Воры) — тоже в колоду; поле раздаётся из колоды
    if (this.landlord) {
      // стартовая колода — из настроек (landlord.startDeck: id → сколько), иначе колода оригинала + его стартовое поле
      const sd = this.landlord.startDeck;
      const add = (s, n) => { for (let k = 0; k < n; k++) { const d = new Item(this, s); d.initializeMainValue(this.rng); this.initializeTagColored(d); this.deckAdd(this.deckPacks, d); } };
      if (sd) { this.deckPacks.clear(); for (const [id, n] of Object.entries(sd)) if (this.data.items[id]) add(this.data.items[id], n); }
      else {
        const start = new Pack(this, this.data.packs[this.sprint.packsDeckStart]);
        start.refill();
        for (const it of start.items) add(it.settings, start.count.get(it));
      }
      this.needDeal = true;
    }
    // Мерж v19 (engine.city): город забега — открытые кварталы и выбор двух покровителей до первого раунда
    this.city = null; this.cityChoice = null;
    if (this.cityOn()) this.setupCity(opts.city);
    if (this.v25) this.installV25Houses();
    if (this.v26 && !this.v29) this.v26.slot = this.rng.pick(this.v25FreeHouseSlots());
    this.updateArtefacts();
    this.flush();
  }
  // ---- город забега (Мерж v19): из 10 кварталов открыты city.active (6), закрытые целиком убраны — их персонажей нет
  // в паках, домики только под них не выпадают, рецепты с результатом из закрытого квартала не собираются (кроме рецептов
  // между стартовыми). Из открытых предлагаются offer (3) покровителя: сначала основной, затем побочный из оставшихся;
  // основной — персонажи в паках ×mult.main, домики ×mult.houseMain и сразу +1 его обычный персонаж в колоду ----
  cityOn() { return !!(this.data.meta?.engine?.city && this.data.city?.order?.length); }
  cityName(key) { return this.data.city?.quarters[key]?.name || key; }
  setupCity(pick) {
    const C = this.data.city, cfg = this.data.meta.engine.city;
    const left = [...C.order], active = [];
    while (active.length < (cfg.active ?? C.active ?? 6) && left.length) active.push(left.splice(Math.floor(this.rng.next() * left.length), 1)[0]);
    const order = C.order.filter((k) => active.includes(k));
    const pool = [...order], offer = [];
    while (offer.length < (cfg.offer ?? C.offer ?? 3) && pool.length) offer.push(pool.splice(Math.floor(this.rng.next() * pool.length), 1)[0]);
    this.city = { active: new Set(order), closed: C.order.filter((k) => !active.includes(k)), main: null, second: null, bonus: null };
    // рецепты закрытых кварталов: копия данных забега без них (интерфейс берёт данные у игры)
    const start = new Set(C.start);
    const base = this.data.__base || this.data;
    const open = (r) => {
      const q = C.fam[r.replacementItem];
      if (!q || this.city.active.has(q)) return true;
      const famRoot = (id) => { let c = id; for (let i = 0; i < 10; i++) { const x = base.replaceOnTrigger.find((t) => t.onBallStop && t.replacementItem === c); if (!x) break; c = x.itemToReplace; } return c; };
      return [r.itemToReplace, ...r.conditionItems].every((id) => start.has(famRoot(id)));
    };
    this.data = { ...base, replaceItems: base.replaceItems.filter(open), __base: base };
    this.cityChoice = { options: offer, step: 1 };
    this.roulette.log(`Город: открыты ${order.map((k) => `«${this.cityName(k)}»`).join(', ')}; закрыты ${this.city.closed.map((k) => `«${this.cityName(k)}»`).join(', ')}`, 'phase');
    if (pick) { this.chooseCity(pick === 'first' ? offer[0] : pick); if (this.cityChoice) this.chooseCity(this.cityChoice.options[0]); }
  }
  chooseCity(key) {
    const c = this.cityChoice;
    if (!c || !c.options.includes(key)) return false;
    if (c.step === 1) {
      this.city.main = key;
      const rest = c.options.filter((k) => k !== key);
      this.cityChoice = rest.length ? { options: rest, step: 2 } : null;
      this.roulette.log(`Основной покровитель: «${this.cityName(key)}»`, 'phase');
    } else {
      this.city.second = key;
      this.cityChoice = null;
      this.roulette.log(`Побочный покровитель: «${this.cityName(key)}»`, 'phase');
    }
    if (!this.cityChoice) {
      // бонус основного: его обычный персонаж — сразу в колоду
      const list = (this.data.city.quarters[this.city.main]?.bonus || []).filter((id) => this.data.items[id]);
      if (list.length) {
        const id = this.rng.pick(list);
        const d = new Item(this, this.data.items[id]); d.initializeMainValue(this.rng); this.initializeTagColored(d);
        const have = this.deckPacks.items.find((x) => x.settings.id === id);
        if (have) this.deckPacks.count.set(have, this.deckPacks.count.get(have) + 1); else this.deckPacks.append(d, 1);
        this.city.bonus = id;
        this.roulette.log(`Покровитель дарит: «${this.name(id)}» в колоду`, 'phase');
      }
      this.newRoundPacks();
    }
    this.flush();
    return true;
  }
  // вес персонажа в паках: 0 — закрытый квартал; основной / побочный — множители; вне кварталов (стартовые) — 1
  cityWeight(id) {
    if (!this.city) return 1;
    const q = this.data.city.fam[id];
    if (!q) return 1;
    if (!this.city.active.has(q)) return 0;
    const m = this.data.city.mult || {};
    return q === this.city.main ? (m.main ?? 3) : q === this.city.second ? (m.second ?? 2) : 1;
  }
  // домик: 0 — все его кварталы закрыты; под основного / побочного — множители; общий — 1
  cityHouseWeight(id) {
    if (!this.city) return 1;
    const qs = this.data.city.houses[id];
    if (!qs?.length) return 1;
    if (!qs.some((q) => this.city.active.has(q))) return 0;
    const m = this.data.city.mult || {};
    return qs.includes(this.city.main) ? (m.houseMain ?? 2) : qs.includes(this.city.second) ? (m.houseSecond ?? 1.5) : 1;
  }
  cityPackAvail(def) { return new Set((this.data.decks[def?.fillSources?.[0]]?.settings || []).filter((id) => this.cityWeight(id) > 0)).size; }
  cityPackWeight(p) {
    const ids = (this.data.decks[p.fillSources?.[0]]?.settings || []).filter((id) => this.cityWeight(id) > 0);
    return ids.length ? ids.reduce((a, id) => a + this.cityWeight(id), 0) / ids.length : 0;
  }

  // Мерж v11: текущий выбор прокачки { cell, from, to, options: [{ id, label }] } и ответ игрока (id варианта)
  get upgradeChoice() { return this.upgradeChoices[0] || null; }
  hasArtefact(id) { return this.artefactsDeck.items.some(a => a.id === id); }
  colorCombosEnabled() { return !this.data.meta?.engine?.mergeV21 || this.hasArtefact('a_v21_color_pairs'); }
  mergeBaseId(item) { return this.data.mergeV21?.baseById[item.settings.key || item.id] || item.id; }
  nativeHouseMechanics(item) {
    const grants = this.data.nativeGrants?.[item.id];
    if (!grants?.length) return [];
    const installed = new Map([...this.roulette.cells.values()].filter(c => !c.onRoad && c.mainItem).map(c => [c.mainItem.id, c.mainItem]));
    return grants.flatMap(entry => {
      const house = installed.get(entry.houseId);
      return house ? [{ mechanic: entry.mechanic, house }] : [];
    });
  }
  recordSpinContribution(item, field, value) {
    if (!value || (this.state !== STATE.Building && this.state !== STATE.Running)) return;
    if (field === 'money' && this.roundIncome) {
      this.roundIncome.total += value;
      this.roundIncome.revision++;
      if ((item?.type === 'Card' || item?.type === 'House') && !this.isSilhouette(item.id)) {
        const entry = this.roundIncome.items.get(item.uid);
        if (entry) entry.money += value;
        else this.roundIncome.items.set(item.uid, { item, money: value });
      }
    }
    if (!(item?.parent instanceof Cell)) return;
    let contribution = this.spinContributions.get(item.uid);
    if (!contribution) {
      contribution = { money: 0, income: 0, activations: 0, combo: 0 };
      this.spinContributions.set(item.uid, contribution);
    }
    contribution[field] += value;
  }
  addCombo(value, coord, recipe = false, source = null) {
    const integer = this.data.meta.engine?.compoundCombo;
    if (integer) value = Math.round(value);
    if (!(value > 0)) return false;
    const ceiling = this.data.meta.engine?.comboCeiling;
    if (ceiling != null) {
      value = Math.min(value, ceiling - this.comboMultiplier);
      if (value <= 0) return false;
    }
    const before = this.comboMultiplier;
    this.comboMultiplier = integer ? before + value : Math.round((before + value) * 100) / 100;
    if (source && !recipe) this.recordSpinContribution(source, 'combo', this.comboMultiplier - before);
    if (this.v24) this.roulette.fx({ t: 'v24Combo', coord, value, total: this.comboMultiplier, recipe, spin: this.spinSerial, round: this.roundNumber });
    return true;
  }
  recordCombo(item) {
    if (this.v29 && item.type === 'Card' && (this.state === STATE.Building || this.state === STATE.Running)) {
      const progress = this.v29;
      if (item.parent instanceof Cell) progress.roundMergeCells.add(item.parent.coord);
      progress.roundMergeKinds.add(this.mergeBaseId(item));
      this.checkV29Objectives({
        spinMerges: ++progress.spinMerges,
        roundMerges: ++progress.roundMerges,
        roundMergeCells: progress.roundMergeCells.size,
        roundMergeKinds: progress.roundMergeKinds.size,
        mergeAfterSkip: progress.skippedPack ? progress.spinMerges : undefined,
      });
    }
    if ((this.v24 || (this.originalComboRules && this.currentStage === 2)) && item.type === 'Card') {
      const value = this.v24 ? item.settings.comboValue : Math.round(item.settings.comboValue * 10) / 10;
      this.addCombo(value, item.parent?.coord, true);
    }
  }
  mergeStop(cell) {
    if (!this.data.meta?.engine?.mergeV21 || !cell.onRoad || !cell.mainItem || cell.mainItem.type !== 'Card' ||
      this.isSilhouette(cell.mainItem.id) || cell.mainItem.settings.isBlocked) return;
    const from = cell.mainItem, id = this.mergeBaseId(from);
    // Always make a new instance: an existing deck copy may have money, tags or heat.
    if (this.v24 ? this.hasArtefact('a_v24_clone') : !(this.originalComboRules && this.currentStage === 2)) {
      const copy = new Item(this, this.data.items[id]);
      this.initializeTagColored(copy);
      this.deckPacks.append(copy, 1, false);
      this.roulette.fx({ t: 'mergeStopCopy', coord: cell.coord, id, money: copy.moneyValue });
      this.onChelGained?.(id, 'stop');
      const destination = this.data.meta.engine?.v26Rules ? 'в зал' : 'в колоду';
      this.roulette.log(`Остановка: базовый «${this.name(id)}» ($${copy.moneyValue}) добавлен ${destination}`, 'buff');
    }
    if (!this.hasArtefact('a_v21_merge_choice')) return;
    const ids = unique(this.data.replaceItems.filter(r => r.itemToReplace === id).map(r => r.replacementItem));
    if (ids.length) this.upgradeChoices.push({ cell, from, kind: 'merge', options: ids.map(id => ({ id, label: `${this.name(id)} · $${this.data.items[id].moneyValue}` })) });
    else {
      const amount = Math.max(1, Math.round(this.data.items[id].moneyValue * 0.25));
      from.moneyValue += amount;
      this.roulette.log(`Развилка судьбы: «${this.name(id)}» навсегда +$${amount}`, 'buff');
    }
  }
  influencingHouse(item) {
    if (!this.data.meta?.engine?.mergeV21 || item?.type !== 'Card') return null;
    if (this.data.meta.engine?.mergeV22 && !item.awakened && item.settings.rarity !== 'Uniq') return null;
    const id = this.mergeBaseId(item);
    return [...this.roulette.cells.values()].find(c => !c.onRoad && c.mainItem?.settings.grantedAbility?.targets.includes(id))?.mainItem || null;
  }
  grantedHouseEvent(event) {
    if (!this.data.meta?.engine?.mergeV21 || !['BallStart', 'BallStop', 'LoopCompleted', 'RunnersStopped', 'BallPass', 'ItemRemoved'].includes(event.type)) return;
    if (event.type === 'ItemRemoved' && (event.item?.type !== 'Card' || !event.item.parent?.onRoad || this.isSilhouette(event.item.id))) return;
    // Snapshot actors: a secondary activation must never grant another talent trigger.
    const cells = [...this.roulette.cells.values()].filter(c => c.onRoad && c.mainItem && !this.isSilhouette(c.mainItem.id));
    for (const cell of cells) {
      const it = cell.mainItem;
      it.triggerTalents(event, cells.filter(c => c.mainItem !== event.item));
    }
  }
  applyMergeTalent(it, ability, cells, event = null) {
    const r = this.roulette, a = ability;
    let factor = 1;
    if (a.perTag) factor = cells.filter(c => c.mainItem.hasTag(a.perTag)).length;
    if (a.perHouse) factor = [...r.cells.values()].filter(c => !c.onRoad && c.mainItem?.type === 'House').length;
    if (a.perColor) factor = new Set(cells.map(c => c.tagColored?.id).filter(Boolean)).size;
    // Мерж v22: «за каждого соседа» и «за каждый круг этого раунда»
    if (a.perNear) factor = cells.filter(c => c !== it.parent && r.field.relative(it.parent.coord, 'Near').includes(c.coord)).length;
    if (a.perLoop) factor = r.loopCounter;
    const follow = () => { if (a.then) this.applyMergeTalent(it, a.then, cells, event); };
    if (!factor) { follow(); return; }
    const actor = a.fromActor ? (event?.cell?.mainItem && cells.includes(event.cell) ? event.cell : null) : undefined;
    let targets = actor !== undefined ? (actor ? [actor] : [])
      : ['train', 'activate', 'raise', 'recolor'].includes(a.effect) || a.payFrom ? cells.filter(c => (a.effect !== 'activate' && !a.others && !a.payFrom) || c.mainItem !== it) : [];
    if (a.allyTag) targets = targets.filter(c => c.mainItem.hasTag(a.allyTag));
    if (a.allyIds) targets = targets.filter(c => a.allyIds.includes(this.mergeBaseId(c.mainItem)));
    if (a.sameColor) targets = targets.filter(c => c.tagColored?.id === it.parent.tagColored?.id);
    if (a.otherColor) targets = targets.filter(c => c.tagColored?.id !== it.parent.tagColored?.id);
    if (a.near) targets = targets.filter(c => r.field.relative(it.parent.coord, 'Near').includes(c.coord));
    if (a.poorer) targets = targets.filter(c => c.mainItem.moneyValue < it.moneyValue);
    if (a.order === 'rich') targets.sort((x, y) => y.mainItem.moneyValue - x.mainItem.moneyValue || x.coord - y.coord);
    else if (a.order === 'poor' || (['train', 'raise'].includes(a.effect) && !a.random && !a.allyTag && !a.allyIds && !a.sameColor && !a.near && !a.poorer)) targets.sort((x, y) => x.mainItem.moneyValue - y.mainItem.moneyValue || x.coord - y.coord);
    else targets = pickN(targets, targets.length, this.rng);
    targets = targets.slice(0, a.count === 'all' ? targets.length : a.count || 1);
    if ((['train', 'activate', 'raise', 'recolor'].includes(a.effect) || a.payFrom) && !targets.length) { follow(); return; }
    r.fx({ t: 'react', item: it, event: 'Talent' });
    const link = target => r.fx({ t: 'activate', from: it, coord: target.parent.coord, item: target });
    const grow = target => {
      const amount = Math.round((a.pct ? (a.pctOf === 'target' ? target : it).moneyValue * a.pct : a.amount) * factor);
      if (amount <= 0) return;
      target.moneyValue += amount;
      this.recordSpinContribution(it, 'income', amount);
      link(target);
      r.fx({ t: 'buff', coord: target.parent.coord, value: amount, money: true, from: it });
      r.log(`«${this.name(it.id)}»: навсегда +$${amount} для «${this.name(target.id)}»`, 'buff');
    };
    if (a.effect === 'steal') {
      const near = a.near ? r.field.relative(it.parent.coord, 'Near') : null;
      let pool = (actor !== undefined ? (actor ? [actor] : []) : cells).filter(c => !near || near.includes(c.coord)).map(c => c.mainItem)
        .filter(target => target !== it && target.moneyValue > 0 && (!a.stealTag || target.hasTag(a.stealTag)));
      pool.sort((x,y) => y.moneyValue - x.moneyValue || x.uid - y.uid);
      pool = a.count === 'all' ? pool : [a.random ? this.rng.pick(pool) : pool[0]].filter(Boolean);
      let total = 0;
      for (const target of pool) {
        const amount = Math.min(target.moneyValue, a.pct ? Math.max(1, Math.round(target.moneyValue * a.pct)) : a.amount);
        target.moneyValue -= amount; it.moneyValue += amount; total += amount;
        this.recordSpinContribution(it, 'income', amount);
        link(target); link(it);
        r.fx({t:'buff',coord:target.parent.coord,value:-amount,money:true,from:it});
        r.fx({t:'buff',coord:it.parent.coord,value:amount,money:true,from:it});
        r.log(`«${this.name(it.id)}» забирает $${amount} у «${this.name(target.id)}»`, 'buff');
      }
      // Мерж v22: украденное сразу приносит очки
      if (a.cash && total) {
        const earned = r.awardMoney(total, it);
        it.successAdd += earned;
        r.fx({ t: 'score', item: it, coord: it.parent.coord, value: earned });
      }
    }
    if (a.effect === 'grow') grow(it);
    if (a.effect === 'train') targets.forEach(c => grow(c.mainItem));
    if (a.effect === 'pay') {
      // payFrom: деньги целей (облава, колонна, бенефис); removed: деньги убранного с поля
      const base = a.payFrom === 'removed' ? (event?.item?.moneyValue || 0) : a.payFrom ? targets.reduce((sum, c) => sum + c.mainItem.moneyValue, 0) : it.moneyValue;
      if (a.payFrom && a.payFrom !== 'removed') targets.forEach(c => link(c.mainItem));
      const amount = Math.max(0, Math.round(base * a.share * factor));
      const earned = r.awardMoney(amount, it); it.successAdd += earned;
      link(it); r.fx({ t: 'score', item: it, coord: it.parent.coord, value: earned });
      r.log(`Талант «${this.name(it.id)}» → +$${earned}`, 'score');
    }
    if (a.effect === 'raise') for (const c of targets) {
      // подтягивает цель до доли своих денег
      const amount = Math.round(it.moneyValue * a.share) - c.mainItem.moneyValue;
      if (amount > 0) {
        c.mainItem.moneyValue += amount;
        this.recordSpinContribution(it, 'income', amount);
        link(c.mainItem);
        r.fx({ t: 'buff', coord: c.coord, value: amount, money: true, from: it });
        r.log(`«${this.name(it.id)}»: навсегда +$${amount} для «${this.name(c.mainItem.id)}»`, 'buff');
      }
    }
    if (a.effect === 'recolor') for (const c of targets) if (it.parent.tagColored && c.tagColored?.id !== it.parent.tagColored.id) { c.setTagColored(it.parent.tagColored); link(c.mainItem); r.log(`«${this.name(it.id)}» перекрашивает «${this.name(c.mainItem.id)}»`, 'buff'); }
    if (a.effect === 'activate') for (const c of targets) if (c.canActivate()) for (let i = 0; i < (a.repeats || 1); i++) { link(c.mainItem); c.activate(it, 'talent'); }
    follow();
  }
  awakeningCost() { return awakeningCost(this); }
  awakeningCandidates() { return awakeningCandidates(this); }
  canAwaken() { return canAwaken(this); }
  beginAwakening() { return beginAwakening(this); }
  chooseAwakening(uid) { return chooseAwakening(this, uid); }
  chooseUpgrade(id) {
    const c = this.upgradeChoices[0];
    if (!c || !c.options.some((o) => o.id === id)) return false;
    this.upgradeChoices.shift();
    if (c.cell.mainItem === c.from) this.roulette.replaceCellItem(c.cell, id, c.kind !== 'merge', c.kind !== 'merge');
    this.flush();
    return true;
  }

  // --- утилиты
  name(id) { return this.data.text.names[id] || id; }
  defer(fn) { this.deferred.push(fn); }
  later(sec, fn) { this.timers.push({ at: this.clock + sec, fn }); }
  flush() {
    let guard = 0;
    for (;;) {
      while (this.deferred.length && guard++ < 200000) this.deferred.shift()();
      if (this.roulette.dirty) { this.roulette.dirty = false; this.roulette.replaceUpdate(); if (this.deferred.length) continue; }
      break;
    }
  }
  deckDef(id) { return this.data.decks[id] || this.data.ballGroups[id] || null; }
  deckPick(src, count, weights, duplicates) {
    let all = src.settings.map((id) => this.data.items[id] || this.data.runners[id]).filter(Boolean);
    all = all.filter(s => !s.availableFromRound || this.roundNumber + 1 >= s.availableFromRound);
    // Мерж v19: в паках персонажей — без закрытых кварталов, покровители чаще
    const cityCards = !!this.city && /^shop_deck_card/.test(src.id);
    if (cityCards) { all = all.filter((s) => this.cityWeight(s.id) > 0); weights = true; }
    if (count === -1) count = all.length;
    const curated = this.v24 && this.shopPackHouses.fillSources.includes(src.id) && this.hasArtefact('a_v24_curate')
      ? this.houseShopCharacters() : null;
    if (this.v24 && this.shopPackHouses.fillSources.includes(src.id)) {
      all = all.filter(s => !v24OwnsFixedHouse(this, s) && (!curated || v24HouseFit(this, s, curated)));
    }
    let w = (s) => src.weights?.[s.id] ?? s.deckWeight;
    if (cityCards) { const b0 = w; w = (s) => (b0(s) || 10) * this.cityWeight(s.id); }
    const houseShop = this.shopPackHouses.fillSources.includes(src.id);
    const nativeHouseBias = houseShop && this.data.meta?.engine?.mergeV23;
    if (nativeHouseBias) {
      weights = true; // The original applies shop bias even when the pack requests uniform draws.
      const owned = this.houseShopCharacters();
      const ids = new Set(owned.map(item => item.id));
      const keywords = this.getKeywords();
      const base = w;
      w = (s) => {
        const targets = houseGrantTargets(s);
        const suggested = !this.v24 && (s.directHouse ? directHouseSuggests(s.directHouse, owned, keywords) : this.checkItemSuggest(s, keywords));
        const relevance = targets.length ? (targets.some(id => ids.has(id)) ? 10 : 0.03) : suggested ? 4 : 1;
        return base(s) * relevance * (this.lastShopHouses?.has(s.id) ? 0.15 : 1);
      };
    } else if (houseShop) {
      const base = w;
      const rel = this.data.meta?.engine?.houseRelevance;
      if (rel) {
        // правило варианта: домики-таланты, чьи теги есть у персонажей на поле или в колоде, выпадают чаще
        const owned = this.ownedChelTags();
        const ownedIds = this.ownedChelIds();
        w = (s) => base(s) * (() => {
          const targets = s.directHouse?.targets ?? s.grantedAbility?.targets ?? s.nativeGrantTargets;
          if (targets) return targets.some(id => ownedIds.has(id)) ? rel.match : rel.miss;
          // домик-катализатор (партнёр в рецептах) подходит, если у игрока есть персонаж, которого он превращает
          const transforms = houseTransforms(s, this.data);
          if (transforms.length) return transforms.some((x) => ownedIds.has(x)) ? rel.match : rel.miss;
          const t = houseFitTags(s).filter((x) => x !== 'Location'); // Локации: «персонаж локации» — не тег игрока, домик общий
          return !t.length ? rel.generic : t.some((x) => owned.has(x)) ? rel.match : rel.miss;
        })() * (rel.recent != null && this.lastShopHouses?.has(s.id) ? rel.recent : 1); // ротация: недавно показанные реже
      } else {
        const kw = this.getKeywords();
        w = (s) => base(s) * (this.checkItemSuggest(s, kw) ? 2 : 1);
      }
      if (this.city) { const b1 = w; w = (s) => b1(s) * this.cityHouseWeight(s.id); } // Мерж v19: домики под кварталы
    }
    const out = [];
    const byThreshold = (pool) => {
      const th = [];
      let max = 0;
      for (const s of pool) { const ww = w(s); if (ww > 0) { max += ww; if (!th.some(([t]) => t === max)) th.push([max, s]); } }
      if (!th.length) return null;
      const r = this.rng.range(0, th.at(-1)[0]);
      let idx = th.findIndex(([t]) => t >= r);
      if (idx < 0) idx = th.length - 1;
      return th[idx][1];
    };
    if (weights) {
      if (duplicates) { for (let i = 0; i < count; i++) { const s = byThreshold(all); if (!s) break; out.push(s); } }
      else {
        const pool = [...all];
        for (let i = 0; i < count; i++) {
          const s = byThreshold(pool);
          if (!s) break;
          out.push(s);
          if (nativeHouseBias) pool.splice(pool.indexOf(s), 1);
        }
      }
    } else if (duplicates) { for (let i = 0; i < count; i++) out.push(this.rng.pick(all)); }
    else { const pool = [...all]; for (let i = 0; i < count; i++) { if (!pool.length) break; const s = this.rng.pick(pool); pool.splice(pool.indexOf(s), 1); out.push(s); } }
    return out.filter(Boolean);
  }
  shopHouses(shopId) {
    const shop = this.data.shops[shopId];
    const p = new Pack(this, null);
    for (const id of shop?.housesInShop || []) p.addFrom(new Pack(this, this.data.packs[id]));
    return p.copy();
  }
  setTickets(v) { if (v < 0) return; this.tickets = v; }
  roundRules() { return this.roundSettings?.rules || []; }
  get tutorialPlacement() {
    return !!this.data.meta.engine?.mergeTutorial && this.roundNumber === 0;
  }
  get houseExperienceAvailable() {
    return !!this.v26 && !this.v29 && (!this.data.meta.engine?.mergeTutorial || this.roundNumber > 2 ||
      (this.roundNumber === 2 && this.state !== STATE.ProgressBoard && this.state !== STATE.Shopping));
  }
  react(signal) {
    const stage = this.currentStage;
    const hits = this.data.reactions.filter((r) => r.signal === signal && r.stage === stage && (r.host.length || r.people.length || r.assistant.length));
    if (!hits.length) return;
    const r = this.rng.pick(hits);
    const pickText = (arr) => (arr.length ? this.data.text.dialogues[this.rng.pick(arr)] : null);
    this.reactionLine = { signal, host: pickText(r.host), people: pickText(r.people), assistant: pickText(r.assistant), at: this.clock };
  }
  updateArtefacts() {
    const all = [...this.artefactsDeck.items, ...this.artefactsDeck2.items];
    for (const a of this.roulette.artefacts) if (!all.includes(a)) a.ownRoulette = null;
    for (const a of all) a.ownRoulette = this.roulette;
    this.roulette.artefacts = all;
  }
  hasArtefact(id) { return this.artefactsDeck.items.some((a) => a.id === id && a.mainValueEnabled); }
  consumeArtefact(artefact) {
    this.artefactsDeck.erase(artefact, 1);
    this.updateArtefacts();
    this.roulette.log(`Артефакт «${this.name(artefact.id)}» разрушен`, 'phase');
  }

  // --- физика (GameCycle._physics_process)
  step(realDelta, timeScale = 1) {
    if (this.v29HouseReward) return;
    if (this.upgradeChoices.length) return; // ждём выбора варианта прокачки
    if (this.cityChoice) return; // Мерж v19: ждём выбора покровителей
    if (this.enemy && !this.enemy.spawned && this.state === STATE.Building) this.spawnEnemies();
    if (this.data.meta?.engine?.locations && this.state === STATE.Building && this.locRound !== this.roundNumber) this.setupLocation();
    if (this.data.meta?.engine?.bonusCells && this.state === STATE.Building && this.roundNumber >= 0 && this.bonusRound !== this.roundNumber) this.placeBonusCells();
    this.clock += realDelta;
    for (const t of [...this.timers]) if (t.at <= this.clock) { this.timers.splice(this.timers.indexOf(t), 1); t.fn(); }
    if (this.state === STATE.Starting) {
      this.roundNumber = -1;
      this.newRound();
      this.setState(STATE.Building);
      this.refillField(true);
      if (this.data.meta?.engine?.locations) this.setupLocation();
    } else if (this.state === STATE.Running) {
      this.nextItemsUpdated = false;
      if (this.roulette.isRunnersAnyRunning()) {
        const d = PHYSICS_DT * timeScale;
        if (d > 0) {
          this.roulette.runnersRun(d);
          if (this.roulette.moneyScore > this.roulette.moneyQuota && !this.quotaExceeded) { this.quotaExceeded = true; this.react('money_more_than_quote'); }
        }
      } else this.afterBall();
    }
    if (this.state === STATE.Rewarding && !(this.v26 && this.awaitingQuotaClick)) {
      this.advanceAfterRound();
    }
    this.flush();
  }

  afterBall() {
    const r = this.roulette;
    const preparingSpecial = this.v29 && !this.roundRules().length;
    const usesRoundScore = this.roundScore != null;
    if (!this.rouletteBoss?.gun?.lost) this.roundEndBonusActivate();
    r.pushEvent({ type: 'RoundEnded' });
    if (this.roundIncome) {
      const [leader] = rankRoundIncome(this.roundIncome.items);
      this.roundIncome.leader = leader ? { ...leader } : null;
      this.roundIncome.revision++;
    }
    const lastBall = !this.runnersDeck.length;
    if (this.v26 && this.state === STATE.Running && (!usesRoundScore || lastBall)) {
      const base = this.roundScore ?? this.v26.spinMoney;
      const scoreBefore = r.moneyScore;
      const clutch = !preparingSpecial && lastBall && scoreBefore + base < r.moneyQuota;
      const placementOnly = this.tutorialPlacement;
      if (usesRoundScore || base || clutch || placementOnly) {
        const factor = base >= 0 ? this.comboMultiplier : 1;
        const value = Math.round(base * factor);
        this.v26.spinPayout = { base, factor, value, scoreBefore, clutch, ...(placementOnly ? { placementOnly: true } : {}) };
        r.addScore(value);
      }
      if (usesRoundScore) this.roundScore = 0;
      this.v26.spinMoney = 0;
    }
    this.lastSpinContributions = this.spinContributions;
    this.spinContributions = new Map();
    this.quotaExceeded = false;
    const roundStat = this.curRoundStat();
    // раунд-враг (Мерж v15): квота закрыта, а врагов убито меньше нужного — штраф (один раз за раунд); если счёт после
    // него ниже квоты — нужен ещё шар (и врагов ещё можно добить)
    const en = this.enemy;
    if (en && !en.penalized && r.moneyScore >= r.moneyQuota && en.killed < en.need) {
      en.penalized = true;
      r.moneyScore -= en.penalty;
      r.log(`Враги не убиты (${en.killed}/${en.need} ${en.tag}): штраф −${en.penalty}`, 'phase');
      r.fx({ t: 'enemyPenalty', value: en.penalty });
      roundStat.enemyPenalty = en.penalty;
    }
    if (this.data.meta.engine?.v26Rules && this.v26.spinPayout && lastBall && r.moneyScore < r.moneyQuota) {
      const bank = this.artefactsDeck.items.find(item => item.id === 'a_v24_piggy_bank' && item.mainValueEnabled);
      if (bank) {
        this.v26.spinPayout.rescue = { id: bank.id, scoreBefore: r.moneyScore, amount: bank.mainValue };
        this.consumeArtefact(bank);
        r.addScore(bank.mainValue);
        r.log(`«${this.name(bank.id)}» добавляет $${bank.mainValue} в счёт`, 'score');
      }
    }
    if (this.v29) this.settleV29Objectives(roundStat);
    roundStat.balls.push({ score: r.moneyScore, ...(usesRoundScore ? { base: this.v26.spinPayout?.base ?? this.roundScore, factor: this.comboMultiplier } : {}) });
    if (this.v24 && !usesRoundScore) this.comboMultiplier = 1;
    const quotaMet = (!usesRoundScore || lastBall) && r.moneyScore >= r.moneyQuota;
    if (this.v29 && (preparingSpecial || this.runnersDeck.length || quotaMet)) {
      this.offerV29Draft(preparingSpecial ? !this.runnersDeck.length : quotaMet);
      return;
    }
    if (!quotaMet) {
      if (this.runnersDeck.length) {
        this.prepareNextSpin();
      } else {
        this.react('game_lose');
        const label = this.v29 ? `этапа ${Math.floor(this.roundNumber / 2) + 1}` : `раунда ${this.roundNumber + 1}`;
        this.endReason = `Квота ${label} не закрыта: ${r.moneyScore} из ${r.moneyQuota}`;
        if (this.v26) this.v26.quotaFailed = true;
        this.setState(STATE.Defeat);
      }
      this.ballUsed += 1;
    } else this.completeRound(roundStat);
  }

  prepareNextSpin() {
    if (this.rouletteBoss) this.rouletteBoss.gun = nextGun(this.rouletteBoss);
    if (this.landlord) this.needDeal = true;
    this.setState(STATE.Building);
    this.refillField();
    if (this.currentStage === 2 && this.stage2Color) { this.activateAllWithColor(this.stage2Color); this.stage2Color = ''; }
    const score = this.roundScore == null ? this.roulette.moneyScore : this.roundScore * this.comboMultiplier;
    if (!this.v29 && score < 0.3 * this.roulette.moneyQuota) this.react('ball_collect_less_30_percent');
  }

  offerV29Draft(roundComplete) {
    const shop = this.data.shops[this.sprint.shops[this.roundNumber]];
    this.v29.choices = pickN(unique(shop.packsInShop), V29_DRAFT_PACKS, this.rng).map(id => {
      const pack = new Pack(this, this.data.packs[id]);
      pack.fillCount.fill(-1);
      pack.refill();
      for (const card of pack.items) card.initializeMainValue(this.rng);
      return pack;
    });
    this.v29.roundComplete = roundComplete;
    this.setState(STATE.Drafting);
  }

  chooseV29Pack(pack) {
    if (!this.v29 || this.v29HouseReward || this.state !== STATE.Drafting) return false;
    if (pack !== null && !this.v29.choices.includes(pack)) return false;
    const { roundComplete } = this.v29;
    this.v29.choices = [];
    this.v29.roundComplete = false;
    this.v29.skippedPack = pack === null;
    if (pack) {
      this.addPackToDeck(pack);
      this.roulette.log(`В колоду: пак «${this.name(pack.id)}»`, 'phase');
    } else {
      this.roulette.log('Выбор пака пропущен', 'phase');
      this.checkV29Objectives({ skipIncome: this.v29.lastSpinIncome });
    }
    if (roundComplete) this.completeRound(this.curRoundStat());
    else {
      this.prepareNextSpin();
      this.ballUsed++;
    }
    this.flush();
    return true;
  }

  completeRound(roundStat) {
    const r = this.roulette;
    if (this.v29 && !this.roundRules().length) {
      roundStat.done = true;
      roundStat.ballsLeft = this.runnersDeck.length;
      this.ballUsed = 0;
      this.endRoundReset();
      this.setState(STATE.Rewarding);
      return;
    }
    if (this.ballUsed === 1) this.react('first_ball_quote_complete');
    this.ballUsed = 0;
    this.react('quote_complete');
    roundStat.done = true;
    if (this.houseExperienceAvailable) {
      const surplus = r.moneyScore - r.moneyQuota;
      const firstTutorialHouse = this.data.meta.engine?.mergeTutorial && this.roundNumber === 2;
      this.gainHouseExperience(firstTutorialHouse ? Math.max(this.houseExperienceTarget(), surplus) : surplus);
    }
    this.endEnemyRound();
    this.endLocationRound();
    this.endLandlordRound();
    roundStat.ballsLeft = this.runnersDeck.length;
    r.log(`Раунд ${this.roundNumber + 1} окончен`, 'phase');
    const t0 = this.tickets;
    const roundTickets = this.sprint.rewardTickets[this.roundNumber] ?? 0;
    const savedBallTickets = this.runnersDeck.length * (this.sprint.rewardTicketsPerRunner[this.roundNumber] ?? 0);
    this.tickets += roundTickets + savedBallTickets;
    roundStat.roundTickets = roundTickets;
    roundStat.savedBallTickets = savedBallTickets;
    r.log(`Награда: ${roundTickets} бил. за раунд + ${savedBallTickets} бил. за незапущенные шары`, 'shop');
    roundStat.ticketsEarned = this.tickets - t0;
    this.setState(STATE.Rewarding);
    this.endRoundReset();
    const packId = this.sprint.rewardPack[this.roundNumber];
    if (this.roundNumber >= 0 && packId) {
      const from = new Pack(this, this.data.packs[packId]);
      if (from.maxFill()) {
        this.roundRewardPack = from.copy(); // replace_from берёт limit_max у копии пака (−1), лимит колоды не действует
        for (let i = 0; i < this.roundRewardPack.fillSources.length; i++) {
          const src = this.deckDef(this.roundRewardPack.fillSources[i]);
          if (!src) continue;
          const copy = { ...src, settings: [...src.settings] };
          for (const a of this.artefactsDeck.items) { const k = copy.settings.indexOf(a.id); if (k >= 0) copy.settings.splice(k, 1); }
          this.roundRewardPack.sourceOverride.set(i, copy);
        }
        this.roundRewardPack.refill();
        for (const it of this.roundRewardPack.items) { it.initializeMainValue(this.rng); this.initializeTagColored(it); }
        if (this.roundRewardPack.items.length) { r.log('Предложена награда за раунд', 'phase'); this.setState(STATE.RewardingArtefacts); }
      }
    }
    this.awaitingQuotaClick = !this.v29;
  }

  curRoundStat() {
    const i = this.roundNumber;
    if (!this.stats.perRound[i]) this.stats.perRound[i] = { round: i + 1, quota: this.roulette.moneyQuota, carry: this.roulette.moneyScore, balls: [], done: false, rules: this.roundRules() };
    return this.stats.perRound[i];
  }

  setState(v) {
    if (v === this.state) return;
    this.state = v;
    if ((v === STATE.Building || v === STATE.Running) && this.roundIncome && this.roundIncome.round !== this.roundNumber) {
      this.roundIncome = { round: this.roundNumber, total: 0, items: new Map(), revision: 0, leader: null };
    }
    if (v === STATE.Building && this.landlord && this.needDeal) { this.needDeal = false; this.dealField(); }
    if (v === STATE.Building) {
      if (this.v24) {
        const base = this.data.meta.engine.bullets;
        this.maxBullets = base.gold + base.silver + this.v24.extraAmmo;
        this.minToRunBullets = base.silver + this.v24.extraAmmo;
      }
      if (this.data.meta.engine?.mergeV23 && !this.v24 && !this.tutorial && this.marksRound !== this.roundNumber) this.placeNativeMarks();
      this.nextItemsUpdated = false;
      this.updateNextItem();
    }
    // gun_3d.on_gamecycle_state_changed
    if (v === STATE.Building || v === STATE.ProgressBoard) {
      this.bullets = this.maxBullets; this.allowedToRun = false; this.deletionCost = 2;
      if (this.minToRunBullets >= this.maxBullets) this.allowedToRun = true; // все пули серебряные (Локации) — пуск сразу
    }
  }

  playtestRoundLimit() {
    const boundary = this.playtestEndStage ? this.sprint.stage.lastIndexOf(this.playtestEndStage) + 1 : 0;
    return boundary || this.sprint.quota.length;
  }
  newRound() {
    if (this.playtestEndStage && this.currentStage === this.playtestEndStage
      && this.stats.perRound[this.roundNumber]?.done && this.sprint.stage[this.roundNumber + 1] !== this.currentStage) {
      this.playtestCompleted = true;
      this.endReason = `Плейтест завершён: закрыта последняя квота акта ${this.currentStage}.`;
      this.setState(STATE.Victory);
      return;
    }
    const r = this.roulette;
    this.spotlight = null;
    this.tempDeckPacks = null;
    this.roundNumber += 1;
    if (this.roundNumber >= this.sprint.quota.length) {
      const quotas = this.v29 ? this.sprint.quota.length / 2 : this.sprint.quota.length;
      this.endReason = this.v24 ? `Все квоты закрыты (${quotas}).` : `Спринт пройден: закрыты все раунды (${quotas}). В билде игры здесь нет экрана победы, массивы спринта просто заканчиваются.`;
      this.roundNumber = this.sprint.quota.length - 1;
      this.state = STATE.Victory;
      return;
    }
    if (this.roundScore != null) {
      this.roundScore = 0;
      this.comboMultiplier = 1;
    }
    this.currentStage = this.sprint.stage[this.roundNumber];
    this.roundSettings = this.sprintRounds[this.roundNumber];
    this.rouletteBoss = this.roundRules().includes('RussianRoulette')
      ? { draw: pickN(rouletteGuns, 3, this.rng), gun: null } : null;
    if (this.rouletteBoss) this.rouletteBoss.gun = nextGun(this.rouletteBoss);
    if (this.v29) this.resetV29RoundObjectives();
    const ballsDeck = this.deckDef(this.rng.pick(this.roundSettings?.deckBalls || []));
    r.log(`Начат раунд №${this.roundNumber + 1}`, 'phase');
    if (this.roundRules().length) r.log(`Правила особого раунда: ${this.roundRules().join(', ')}`, 'phase');
    if (this.roundNumber > 0) {
      const q = this.quota(this.roundNumber - 1);
      // в игре излишек сверх квоты переносится; правило варианта resetScoreOnRound — сгорает
      if (!(this.v29 && this.roundRules().length)) {
        if (this.data.meta?.engine?.resetScoreOnRound) { r.log(`Очки сверх квоты сгорают: ${Math.max(0, r.moneyScore - q)}`, 'phase'); r.moneyScore = 0; }
        else r.moneyScore = Math.max(0, r.moneyScore - q);
      }
      this.shopPackHouses.replaceFromPack(this.shopHouses(this.sprint.shops[this.roundNumber - 1]));
      this.newRoundPacks();
    } else r.moneyScore = 0;
    r.moneyQuota = this.quota(this.roundNumber);
    r.loopCounter = 0;
    if (this.tutorial) {
      if (this.roundNumber >= 1) this.fieldUnlock = Math.max(this.fieldUnlock, 1);
      if (this.roundRules().length) this.fieldUnlock = 2;
    }
    this.runnersDeck = [];
    for (const id of ballsDeck?.settings || []) {
      const s = this.data.runners[id];
      if (!s) continue;
      const run = new Runner(this, s);
      this.initializeTagColored(run);
      run.initializeMainValue(this.rng);
      this.runnersDeck.push(run);
    }
    // Номер крутки сохраняется, даже если в барабане уничтожили шар из середины очереди.
    if (this.rouletteBoss) this.runnersDeck.forEach((runner, i) => { runner.bossSlot = i + 1; });
    this.ballsTotal = this.runnersDeck.length; // интерфейс: сколько шаров было в раунде (потраченные — пунктиром)
    // невидимые артефакты правил раунда
    const toAppend = [];
    if (this.roundSettings?.invisibleArtefacts.length) toAppend.push(this.rng.pick(this.roundSettings.invisibleArtefacts));
    for (const a of [...this.artefactsDeck2.items]) {
      if (!toAppend.includes(a.id)) this.artefactsDeck2.erase(a);
      else toAppend.splice(toAppend.indexOf(a.id), 1);
    }
    for (const id of toAppend) {
      const s = this.data.items[id];
      if (!s) continue;
      const it = new Item(this, s);
      this.initializeTagColored(it);
      this.artefactsDeck2.append(it);
    }
    this.updateArtefacts();
    // Локации: колода особого раунда — не очередь игрока, её персонажи стоят на поле (setupLocation)
    if (this.roundSettings?.tempDeck && !this.data.meta?.engine?.locations) this.createTempDeck(this.roundSettings.tempDeck);
    if (this.roundRules().includes('Monochrome')) {
      const objs = [...this.handDeck.items];
      for (const cell of r.cells.values()) if (cell.mainItem) objs.push(cell.mainItem);
      for (const o of objs) this.initializeTagColored(o);
      this.restoreNextMonochrome = true;
    }
    this.setupEnemyRound();
    this.react('new_round_rules');
    r.pushEvent({ type: 'RoundStarted' });
    this.curRoundStat();
  }
  quota(i) {
    const roundMultiplier = this.sprintRounds?.[i]?.quotaMultiplier ?? 1;
    return Math.round((this.sprint.quota[i] ?? 0) * roundMultiplier * this.quotaMult);
  }

  endRoundReset() {
    if (this.v24) {
      for (const [deck, item] of this.v24.resting) this.deckAdd(deck, item);
      this.v24.resting.length = 0;
      this.v24.ammoBought = false;
      this.v24.spinBought = false;
      this.v24.extraAmmo = 0;
    }
    if (this.restoreNextMonochrome) {
      this.restoreNextMonochrome = false;
      const objs = [...this.handDeck.items];
      for (const cell of this.roulette.cells.values()) if (cell.mainItem) objs.push(cell.mainItem);
      for (const o of objs) this.initializeTagColored(o, true);
    }
  }

  newRoundPacks() {
    const shop = this.data.shops[this.sprint.shops.at(this.roundNumber)]; // как shops[round_number] в GDScript (−1 = последний)
    this.nativePackWeights = shop?.packWeights ? new Map(shop.packsInShop.map((id, i) => [id, shop.packWeights[i] ?? 1])) : null;
    this.shopPacksSettings = (shop?.packsInShop || []).map((id) => new Pack(this, this.data.packs[id])).filter((p) => p.def);
    // Мерж v19: пак, где после закрытых кварталов меньше двух персонажей, не продаётся
    if (this.city) this.shopPacksSettings = this.shopPacksSettings.filter((p) => this.cityPackAvail(p.def) >= 2);
  }

  createTempDeck(deckId) {
    const p = new Pack(this, null);
    p.fillSources = [deckId]; p.fillCount = [-1]; p.fillItemSetCost = [-1]; p.fillItemSetCount = [0]; p.fillItemSetWeight = [0]; p.fillUseWeights = [false]; p.fillAllowDuplicates = [false];
    p.refill();
    this.tempDeckPacks = p;
    // Арендодатель: персонажи особого раунда стреляют из очереди; их число — доля квоты (как в Локациях)
    const F = this.data.locations?.specialFrac;
    if (this.landlord && F) for (const it of p.items) {
      it.specialChel = true;
      const frac = F[this.upgradeRoot(it.id)];
      // specialFracMult: стреляющие особые встают среди 28 своих — их механики (соседям, активации) бьют по полному полю
      if (frac) { const v = Math.max(1, this.roulette.moneyQuota * frac * (this.landlord.specialFracMult ?? 1)), mag = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); it.mainValueEnabled = true; it.mainValue = Math.round(v / mag) * mag; }
    }
  }

  updateNextItem() {
    // правило deckPile (Мерж v16): колода — настоящая стопка: очередь вынимается из неё (по числу пуль), невыстрелившие
    // возвращаются при пуске шара, застреленный с поля уходит в колоду
    if (!this.nextItemsUpdated && this.landlord && !this.tempDeckPacks) { this.landlordQueue(); return; }
    if (!this.nextItemsUpdated && this.data.meta?.engine?.deckPile) {
      const src = this.tempDeckPacks || this.deckPacks;
      this.queueSrc = src;
      const drawn = [];
      for (let k = 0; k < this.maxBullets && src.total() > 0; k++) {
        const pool = this.data.meta?.engine?.mergeV21 && src === this.tempDeckPacks
          ? src.items.flatMap(it => Array(src.count.get(it) || 0).fill(it)) : src.items;
        const fresh = src === this.deckPacks && k < (this.data.meta.engine?.mergeFreshDraws || 0)
          ? pool.filter(it => (this.freshPackCards?.get(it) || 0) > 0) : [];
        const it = this.rng.pick(fresh.length ? fresh : pool);
        if (this.freshPackCards?.has(it)) {
          const left = this.freshPackCards.get(it) - 1;
          if (left > 0) this.freshPackCards.set(it, left); else this.freshPackCards.delete(it);
        }
        const d = it.duplicate();
        this.initializeTagColored(d);
        src.erase(it, 1);
        this.nextItems.push(d);
        drawn.push(d);
      }
      drawn.forEach((d, k) => this.roulette.fx({ t: 'draw', key: d.settings.key || d.settings.id, slot: drawn.length - 1 - k }));
      this.nextItemsUpdated = true;
      this.nextItem = this.nextItems.pop() || null;
      // проверка перед круткой: в обязательном выстреле никого (колода пуста) — все пустые выстрелы обязательны: стрелять
      // можно только в персонажей, застреленные удаляются (не в колоду), на их место встаёт Силуэт
      this.emptyShots = !this.nextItem && this.state === STATE.Building && this.bullets > 0 && this.maxBullets > this.minToRunBullets;
      if (this.emptyShots) {
        this.allowedToRun = !this.emptyTargets().length;
        this.roulette.log(this.allowedToRun ? 'Колода пуста, стрелять не в кого — можно пускать шар' : `Колода пуста: все ${this.bullets} выстрела обязательны — только в персонажей, они удаляются`, 'phase');
      }
      return;
    }
    if (!this.nextItemsUpdated) {
      const src = this.tempDeckPacks || this.deckPacks;
      const counts = new Map(src.count);
      let bullets = this.maxBullets; // очередь — по числу пуль (в игре 5; Мерж v14 — 3)
      for (let i = 0; i < src.total(); i++) {
        if (!counts.size || bullets === 0) break;
        bullets -= 1;
        const it = this.rng.pick([...counts.keys()]);
        this.initializeTagColored(it);
        this.nextItems.push(it);
        counts.set(it, counts.get(it) - 1);
        if (counts.get(it) <= 0) counts.delete(it);
      }
      this.nextItemsUpdated = true;
    }
    this.nextItem = this.nextItems.pop() || null;
  }

  // Силуэт любого яруса (Силуэт+ и Силуэт++ — прокачка остановкой шара): заглушка, в колоду не уходит
  isSilhouette(id) { return this.upgradeRoot(id) === 'c_start_chel_1'; }
  // в колоду (deckPile): тот же персонаж с теми же деньгами — в стопку к такому же, иначе отдельно
  deckAdd(deck, it, count = 1) {
    const same = deck.items.find((x) => x.settings === it.settings && x.moneyValue === it.moneyValue && !!x.awakened === !!it.awakened);
    if (same) deck.count.set(same, deck.count.get(same) + count);
    else deck.append(it, count, false);
    return same ?? it;
  }
  // невыстрелившие из очереди — обратно в колоду, из которой вынуты (deckPile)
  returnQueue(launching = false) {
    if (!this.data.meta?.engine?.deckPile) { this.nextItems = []; return; }
    if (this.landlord && !this.queueSrc) { this.nextItems = []; this.nextItem = null; return; } // пули этапа — сгорают
    const src = this.queueSrc || this.deckPacks;
    const back = [this.nextItem, ...[...this.nextItems].reverse()].filter(Boolean);
    if (launching && this.v24 && this.hasArtefact('a_v24_distance')) this.v24.distance += back.length;
    if (launching && this.v24 && this.hasArtefact('a_v24_hold')) {
      for (const it of back) this.v24.resting.push([it.v25Swapped ? this.deckPacks : src, it]);
    } else {
      back.forEach((it, k) => { this.deckAdd(it.v25Swapped ? this.deckPacks : src, it); this.roulette.fx({ t: 'undraw', key: it.settings.key || it.settings.id, slot: k }); });
    }
    this.nextItems = []; this.nextItem = null;
  }

  refillField(firstTime = false) {
    const r = this.roulette;
    if (this.landlord) return;
    if (firstTime && this.tutorialPlacement) {
      const silhouette = this.data.items.c_start_chel_1;
      for (const cell of r.cells.values()) {
        if (cell.onRoad && !cell.mainItem) cell.setMainItem(new Item(this, silhouette));
      }
      return;
    }
    let src;
    if (this.nextItem === null && !firstTime) return;
    if (firstTime) {
      src = new Pack(this, this.data.packs[this.sprint.packsDeckStart]);
      src.refill();
      for (const it of src.items) { it.initializeMainValue(this.rng); this.initializeTagColored(it); }
    }
    for (const cell of r.cells.values()) {
      if (!cell.onRoad || cell.mainItem || cell.bonus) continue; // Мерж v18: бонусная клетка — без персонажа
      let pick;
      if (firstTime) {
        pick = this.rng.pick(src.items);
        if (pick) src.erase(pick, 1);
        else { this.refillField(); return; }
      } else {
        pick = this.nextItem;
        this.updateNextItem();
      }
      if (!pick) return;
      const it = pick.duplicate();
      if (!firstTime) it.own = true; // свой — из колоды игрока (Локации: в конце раунда вернётся в колоду)
      cell.setMainItem(it);
      r.fx({ t: 'place', coord: cell.coord });
      r.pushEvent({ type: 'ItemPlaced', item: it });
      this.react('track_card_placed');
    }
  }

  // --- магазин
  refillShop() {
    let showcase = 0;
    for (const a of this.artefactsDeck.items) if (a.mainValueEnabled && a.id === 'a_showcase') showcase += trunc(a.mainValue);
    const fc = [...this.shopPackHouses.fillCount];
    if (showcase > 0) this.shopPackHouses.fillCount = fc.map((v) => v + showcase);
    this.shopPackHouses.refill();
    if (this.v25) this.refillV25Houses();
    this.shopPackHouses.fillCount = fc;
    let minSize = 0;
    for (const a of this.artefactsDeck.items) if (a.mainValueEnabled && a.id === 'a_rider' && trunc(a.mainValue) > minSize) minSize = trunc(a.mainValue);
    let maxSize = 0;
    for (const p of this.shopPacksSettings) if (p.limitMax > maxSize) maxSize = p.limitMax;
    if (minSize > maxSize) minSize = maxSize;
    const filtered = this.shopPacksSettings.filter((p) => p.maxFill() >= minSize && (!this.nativePackWeights || p.maxFill() > 0));
    this.shopPacks = [];
    if (!this.v29 && filtered.length) {
      let extra = 0;
      for (const a of this.artefactsDeck.items) if (a.mainValueEnabled && a.id === 'a_ne_pridumal') extra += trunc(a.mainValue);
      const tiers = this.data.meta?.engine?.packTiers;
      const firstPack = this.roundNumber === 1 && !this.packsBought && this.data.meta?.engine?.tutorialFirstPack;
      const guidedPack = firstPack ? filtered.find(pack => pack.id === firstPack) : null;
      const randomPacks = guidedPack && filtered.length > 1 ? filtered.filter(pack => pack !== guidedPack) : filtered;
      for (let i = 0; i < 3; i++) {
        const src = (i === 0 && guidedPack) || (this.nativePackWeights ? this.pickWeightedPack(randomPacks) :
          this.city ? this.cityPickPack(randomPacks) : tiers ? this.tierPickPack(randomPacks, tiers) : this.rng.pick(randomPacks));
        const pack = src.copy();
        pack.itemsToTake += extra;
        if (this.wholeShopPacks) pack.fillCount.fill(-1);
        pack.refill();
        for (const it of pack.items) it.initializeMainValue(this.rng);
        if (!this.wholeShopPacks || pack.items.length) this.shopPacks.push(pack);
      }
    }
    if (this.slotCfg()) this.shopPacks = []; // Мерж v12: вместо паков персонажей — слот-машина
    const fill = this.data.meta?.engine?.fillHouseSlots;
    if (fill) this.fillHouseSlots(fill);
    this.lastShopHouses = new Set(this.shopPackHouses.items.map((x) => x.settings.id));
    this.roulette.log('Обновлен список товаров магазина');
  }
  installV25Houses() {
    const houses = Object.values(this.data.items).filter(s => s.v25House);
    const slots = this.v26 ? [] : [...this.roulette.cells.values()].filter(cell => !cell.onRoad);
    for (const [index, settings] of houses.entries()) this.setV25LockedHouse(settings, slots[index]);
  }
  setV25LockedHouse(settings, slot) {
    const house = new Item(this, settings);
    house.houseLocked = true;
    house.houseLevel = 1;
    slot?.setMainItem(house);
    this.v25.houses.set(house.id, house);
  }
  v25OpenHouses() { return [...this.v25.houses.values()].filter(h => !h.houseLocked); }
  v25FreeHouseSlots() {
    return [...this.roulette.cells.values()].filter(cell => !cell.onRoad && (!cell.mainItem || cell.mainItem.houseLocked));
  }
  refillV25Houses() {
    const open = this.v25OpenHouses();
    const owned = this.hasArtefact('a_v24_curate') ? this.houseShopCharacters() : null;
    const curated = owned ? open.filter(h => v24HouseFit(this, h.settings, owned)) : [];
    const first = curated.length ? [this.rng.pick(curated)] : [];
    const available = [...first, ...pickN(open.filter(h => !first.includes(h)), 4 - first.length, this.rng)];
    if (this.v26) available.push(...open.filter(h => !available.includes(h)));
    for (const house of available) this.shopPackHouses.append(house.duplicate());
  }
  v25UnlockOffer() {
    if (!this.v25 || this.v26) return null;
    const count = Math.min(this.v25.houses.size - this.v25OpenHouses().length, this.v25FreeHouseSlots().length);
    const lastUnlocked = this.v25.lastUnlockRound === this.roundNumber ? this.v25.lastUnlocked : null;
    return { count, cost: 6, lastUnlocked };
  }
  resetV29RoundObjectives() {
    const progress = this.v29;
    progress.roundMerges = 0;
    progress.roundMergeSpins = 0;
    progress.roundHouseSpins = 0;
    progress.roundMergeCells.clear();
    progress.roundMergeKinds.clear();
    for (const objective of progress.objectives) if (objective.roundProgress && !objective.house) objective.progress = 0;
    if (this.roundNumber === 0 || this.roundNumber % 2 !== 0) return;

    progress.skippedPack = false;
    const ownedHouses = this.v25OpenHouses().length;
    const quota = this.quota(this.roundNumber);
    const groups = new Set();
    progress.objectives = Object.entries(V29_OBJECTIVE_POOLS).map(([rarity, pool]) => {
      const eligible = pool.filter(objective => !progress.usedObjectives.has(objective.id) && (objective.minHouses ?? 0) <= ownedHouses);
      const differentGroups = eligible.filter(objective => !groups.has(objective.group));
      const chosen = progress.objectiveRng.pick(differentGroups.length >= 2 ? differentGroups : eligible);
      groups.add(chosen.group);
      progress.usedObjectives.add(chosen.id);
      return newV29Objective({ ...chosen, rarity }, quota);
    });
    this.roulette.log('Появились новые задания', 'phase');
  }
  settleV29Objectives(roundStat) {
    const progress = this.v29;
    const balls = roundStat.balls;
    const previousScore = balls.at(-1)?.score ?? roundStat.carry;
    const spinIncome = this.roulette.moneyScore - previousScore;
    const shots = this.maxBullets - this.bullets;
    const houses = progress.spinHouses.size;
    const ordinary = !this.roundRules().length;
    progress.lastSpinIncome = spinIncome;
    progress.roundMergeSpins += Number(progress.spinMerges > 0);
    progress.roundHouseSpins += Number(houses > 0);
    this.checkV29Objectives({
      spinIncome,
      roundMergeSpins: progress.roundMergeSpins,
      roundHouseSpins: progress.roundHouseSpins,
      quietIncome: shots === 0 ? spinIncome : undefined,
      oneShotIncome: shots <= 1 ? spinIncome : undefined,
      earlyIncome: ordinary && balls.length < 3 ? this.roulette.moneyScore - roundStat.carry : undefined,
      housesWithOneShot: shots === 1 ? houses : undefined,
      mergeIncome: progress.spinMerges >= 2 ? spinIncome : undefined,
      twoSpinIncome: balls.length ? Math.min(spinIncome, previousScore - (balls.at(-2)?.score ?? roundStat.carry)) : undefined,
      houseMerges: progress.spinMerges >= 2 ? houses : undefined,
      incomeAfterSkip: progress.skippedPack ? spinIncome : undefined,
    });
    progress.spinMerges = 0;
    progress.spinHouses.clear();
  }
  checkV29Objectives(progress) {
    for (const objective of this.v29.objectives) {
      const value = progress[objective.metric];
      if (objective.house || value == null) continue;
      if (objective.roundProgress) objective.progress = Math.min(value, objective.target);
      if (value < objective.target) continue;
      const candidates = [...this.v25.houses.values()].filter(house => house.houseLocked && house.settings.rarity === objective.rarity);
      const owned = this.houseShopCharacters();
      const matching = candidates.filter(house => v24HouseFit(this, house.settings, owned));
      const pool = this.hasArtefact('a_v24_curate') && matching.length ? matching : [...candidates, ...matching];
      const house = this.rng.pick(pool);
      if (!house) continue;
      objective.house = house;
      objective.completedRound = this.roundNumber + 1;
      this.v29.houseRewards.push(house);
      this.roulette.log('Задание выполнено', 'phase');
    }
  }
  get v29HouseReward() {
    if (this.state !== STATE.Running) return this.v29?.houseRewards[0];
  }
  canPlaceV29House(cell) {
    return !!this.v29HouseReward && !!cell && !cell.onRoad && !cell.mainItem && !cell.bonus
      && this.roulette.cells.get(cell.coord) === cell;
  }
  placeV29House(cell) {
    if (!this.canPlaceV29House(cell)) return false;
    const house = this.v29.houseRewards.shift();
    house.houseLocked = false;
    cell.setMainItem(house);
    this.roulette.fx({ t: 'v25HousePulse', coord: cell.coord });
    this.roulette.log(`Домик «${this.name(house.id)}» поставлен`, 'place');
    this.flush();
    return true;
  }
  v29HouseSlot(house) {
    const slots = this.v25FreeHouseSlots().filter(cell => this.canPlaceV29House(cell));
    const local = house.settings.mechanics.filter(m => [m.activator_place, m.target_place, m.bonus_target_place, m.condition_place]
      .some(place => ['Near', 'SameSide', 'OppositeSide', 'OppositeCell'].includes(place)));
    if (!local.length) return slots[0];
    const count = coords => coords.filter(coord => this.v25RoadCharacter(this.roulette.cells.get(coord))).length;
    let best, bestScore = -1;
    for (const cell of slots) {
      const { targets, sources } = mechLinks(this, local, cell.coord, null, house.settings);
      const score = count(targets) + count(sources) * 2;
      if (score > bestScore) { best = cell; bestScore = score; }
    }
    return best;
  }
  pickV25LockedHouse(excluded = []) {
    const round = this.roundNumber + 1;
    const weights = round <= 3 ? [100, 0, 0] : round <= 8 ? [50, 50, 0] : round <= 13 ? [30, 55, 15] : [5, 60, 35];
    const locked = [...this.v25.houses.values()].filter(h => h.houseLocked && !excluded.includes(h));
    const pools = ['Common', 'Uncommon', 'Rare'].map((rarity, index) => ({
      houses: locked.filter(h => h.settings.rarity === rarity), weight: weights[index],
    }));
    const eligible = pools.filter(({ houses, weight }) => houses.length && weight > 0);
    if (eligible.length <= 1) return this.rng.pick((eligible[0] ?? pools.find(p => p.houses.length))?.houses ?? []);
    let roll = this.rng.next() * eligible.reduce((total, { weight }) => total + weight, 0);
    const chosen = eligible.find(({ weight }) => (roll -= weight) < 0);
    return this.rng.pick((chosen ?? eligible.at(-1)).houses);
  }
  houseExperienceTarget() {
    const { first, nextThresholds, base = first, step, growth, tailGrowth } = this.data.meta.engine.houseExperience;
    const earned = this.v26.earned;
    if (earned === 0) return first;
    if (nextThresholds?.[earned - 1] != null) return nextThresholds[earned - 1];
    if (tailGrowth && nextThresholds?.length) return Math.round(nextThresholds.at(-1) * tailGrowth ** (earned - nextThresholds.length));
    return base + step * earned + growth * earned ** 2;
  }
  gainHouseExperience(amount) {
    const progress = this.v26;
    progress.roundXp = amount;
    progress.roundHouses = [];
    progress.xp += amount;
    this.offerExperienceHouses();
  }
  offerExperienceHouses() {
    const progress = this.v26;
    if (!progress.slot || progress.xp < this.houseExperienceTarget()) return;
    for (let i = 0; i < 3; i++) {
      const house = this.pickV25LockedHouse(progress.choices);
      if (house) progress.choices.push(house);
    }
  }
  chooseExperienceHouse(id) {
    const progress = this.v26;
    const house = progress?.choices.find(option => option.id === id);
    if (!house || !progress.slot || progress.slot.mainItem) return false;
    const slot = progress.slot;
    progress.xp -= this.houseExperienceTarget();
    progress.earned++;
    progress.choices = [];
    house.houseLocked = false;
    slot.setMainItem(house);
    progress.roundHouses.push(house);
    progress.slot = this.rng.pick(this.v25FreeHouseSlots());
    this.roulette.fx({ t: 'v25HousePulse', coord: slot.coord });
    this.roulette.log(`Опыт: открыт домик «${this.name(house.id)}»`, 'phase');
    this.offerExperienceHouses();
    return true;
  }
  unlockV25House() {
    const offer = this.v25UnlockOffer();
    if (this.state !== STATE.Shopping || this.requiredToKill || this.awakeningChoice || !offer?.count || this.tickets < offer.cost) return null;
    const house = this.pickV25LockedHouse();
    if (!house.parent) {
      const slots = this.v25FreeHouseSlots();
      const near = house.settings.mechanics.some(m => [m.activator_place, m.target_place, m.condition_place].includes('Near'));
      const adjacent = near ? slots.filter(cell => this.roulette.field.relative(cell.coord, 'Near')
        .some(coord => this.roulette.cells.get(coord)?.onRoad)) : [];
      this.rng.pick(adjacent.length ? adjacent : slots).setMainItem(house);
    }
    house.houseLocked = false;
    house.housePurchaseCost = offer.cost;
    this.v25.lastUnlockRound = this.roundNumber;
    this.v25.lastUnlocked = house;
    this.tickets -= offer.cost;
    if (this.shopPackHouses.items.length < 4) this.shopPackHouses.append(house.duplicate());
    this.roulette.log(`Открыт домик «${this.name(house.id)}»`, 'shop');
    return house;
  }
  pickWeightedPack(packs) {
    const weights = packs.map(pack => Math.max(0, this.nativePackWeights.get(pack.id) ?? 1));
    let n = this.rng.next() * weights.reduce((a, b) => a + b, 0);
    return packs.find((_, i) => (n -= weights[i]) < 0) ?? this.rng.pick(packs);
  }
  // Мерж v18 (engine.packTiers): ярус пака (0 обычные, 1 необычные, 2 редкие, 3 легендарные — персонажи особых раундов)
  // по большинству персонажей в нём; ярус — по весам следующего раунда (weights[раунд − 1]), пак внутри яруса — случайно;
  // ярусы без паков в магазине не выпадают
  packTier(pack) {
    const c = [0, 0, 0, 0];
    for (const src of pack.fillSources || []) for (const id of this.data.decks[src]?.settings || []) c[{ Uncommon: 1, Rare: 2, Uniq: 3 }[this.data.items[id]?.rarity] ?? 0]++;
    return c.indexOf(Math.max(...c));
  }
  tierPickPack(packs, cfg) {
    const w = cfg.weights[Math.min(cfg.weights.length - 1, Math.max(0, this.roundNumber))] || [];
    const by = (t) => packs.filter((p) => this.packTier(p) === t);
    const opts = w.map((x, t) => [t, by(t).length ? +x || 0 : 0]).filter(([, x]) => x > 0);
    if (!opts.length) return this.rng.pick(packs);
    let x = this.rng.next() * opts.reduce((a, [, v]) => a + v, 0);
    for (const [t, v] of opts) { x -= v; if (x < 0) return this.rng.pick(by(t)); }
    return this.rng.pick(by(opts.at(-1)[0]));
  }
  // Правило варианта fillHouseSlots: если на витрине домиков меньше N (с весами и без повторов игра может выбрать один
  // домик дважды — deck_settings.gd pick_random не убирает выбранный из пула), недостающие слоты добираются домиками
  // из колод магазина, которых ещё нет на витрине: сначала под персонажей из выпавших паков, затем под персонажей
  // игрока (поле, колода), затем любые.
  // Мерж v19: пак на витрину — с весом по покровителям (средний вес его открытых персонажей)
  cityPickPack(list) {
    const ws = list.map((p) => this.cityPackWeight(p.def));
    const tot = ws.reduce((a, b) => a + b, 0);
    if (!(tot > 0)) return this.rng.pick(list);
    let r = this.rng.next() * tot;
    for (let i = 0; i < list.length; i++) { r -= ws[i]; if (r <= 0) return list[i]; }
    return list.at(-1);
  }
  fillHouseSlots(n) {
    const shop = this.shopPackHouses;
    const packChels = this.shopPacks.flatMap((p) => p.items);
    const ownChels = [...[...this.roulette.cells.values()].filter((c) => c.onRoad && c.mainItem).map((c) => c.mainItem), ...this.deckPacks.items];
    const nativeBias = !!this.data.meta?.engine?.mergeV23;
    const curated = this.v24 && this.hasArtefact('a_v24_curate') ? this.houseShopCharacters() : null;
    const ownedIds = nativeBias ? new Set(this.houseShopCharacters().map(item => item.id)) : null;
    const packIds = nativeBias ? new Set(packChels.map(item => item.id)) : null;
    const fits = (s, chels) => {
      const targets = s.directHouse?.targets ?? s.grantedAbility?.targets ?? s.nativeGrantTargets;
      if (targets) return chels.some(ch => targets.includes(ch.id));
      const tags = houseFitTags(s).filter((t) => t !== 'Man' && t !== 'Woman');
      return chels.some((ch) => houseTransforms(s, this.data).includes(ch.id) || tags.some((t) => ch.getTags().includes(t)));
    };
    let guard = 0;
    while (shop.items.length < n && guard++ < n * 2) {
      const have = new Set(shop.items.map((x) => x.settings.id));
      const cands = [];
      shop.fillSources.forEach((_, i) => {
        const src = shop.source(i);
        if (!src) return;
        for (const id of src.settings) {
          const st = this.data.items[id];
          if (!st || have.has(id) || cands.some(c => c.s === st) || this.cityHouseWeight(id) <= 0) continue;
          if (nativeBias && st.availableFromRound > this.roundNumber + 1) continue;
          if (this.v24 && v24OwnsFixedHouse(this, st)) continue;
          if (curated && !v24HouseFit(this, st, curated)) continue;
          cands.push({ s: st, src });
        }
      });
      if (!cands.length) break;
      const recent = (c) => (this.lastShopHouses?.has(c.s.id) ? 0 : 1);
      const rank = (c) => {
        if (nativeBias) {
          const targets = houseGrantTargets(c.s);
          return recent(c) + (targets.some(id => ownedIds.has(id)) ? 4 : targets.some(id => packIds.has(id)) ? 2 : 0);
        }
        return (this.city ? 0 : fits(c.s, packChels) ? 4 : fits(c.s, ownChels) ? 2 : 0) + recent(c);
      };
      const best = Math.max(...cands.map(rank));
      const pick = this.rng.pick(cands.filter((c) => rank(c) === best));
      const it = new Item(this, pick.s);
      it.heatLimit = pick.s.overheat;
      shop.append(it, 1);
      shop.cost.set(it, deckSettingCost(pick.src, pick.s));
      shop.weight.set(it, deckSettingWeight(pick.src, pick.s));
      const reason = best < 2 ? '' : (best >= 4) === nativeBias ? ' — под ваших персонажей' : ' — под персонажей из паков';
      this.roulette.log(`Пустой слот магазина: «${this.name(pick.s.id)}»${reason}`, 'shop');
    }
  }

  // --- переходы
  startRouletteBuild() {
    if (this.state !== STATE.Starting || !this.data.meta.engine.v27RoundScore) return false;
    this.roundNumber = this.sprint.quota.length - 2;
    const make = settings => {
      const item = new Item(this, settings);
      item.initializeMainValue(this.rng);
      this.initializeTagColored(item);
      return item;
    };
    const pool = [...new Set(this.stagePool())];
    const roster = pickN(pool, 12, this.rng);
    this.deckPacks.clear();
    for (const id of roster) this.deckAdd(this.deckPacks, make(this.data.items[id]), 2);
    for (const id of pickN(this.data.decks.artefact_deck_v21.settings, 3, this.rng)) {
      this.artefactsDeck.append(make(this.data.items[id]));
    }
    this.updateArtefacts();
    this.newRound();
    this.setState(STATE.Building);
    const slots = this.v25FreeHouseSlots();
    const houses = pickN([...this.v25.houses.values()], this.rng.int(11, 15), this.rng);
    for (const house of houses) {
      const slot = this.rng.pick(slots);
      slots.splice(slots.indexOf(slot), 1);
      house.houseLocked = false;
      slot.setMainItem(house);
      const levels = this.rng.int(0, 3);
      if (levels) this.upgradeInstalledHouse(house, levels);
    }
    this.v26.slot = this.rng.pick(slots);
    this.v26.earned = houses.length;
    for (const coord of this.roulette.field.road) {
      const cell = this.roulette.cells.get(coord);
      if (!cell?.onRoad || !cell.isValid()) continue;
      let id = this.rng.pick(roster);
      const tier = this.rng.int(0, 2);
      for (let n = 0; n < tier; n++) id = this.upgradeNext(id) ?? id;
      const item = make(this.data.items[id]);
      item.moneyValue += this.rng.int(0, 10) * 10;
      cell.setMainItem(item);
      this.roulette.pushEvent({ type: 'ItemPlaced', item });
    }
    this.flush();
    return true;
  }

  rouletteTarget(cell) {
    if (!cell || this.roulette.cells.get(cell.coord) !== cell) return false;
    const gun = this.rouletteBoss?.gun;
    if (gun?.id === 'card') return this.v25RoadCharacter(cell);
    return gun?.id === 'house' && !cell.onRoad && !!cell.mainItem?.settings.v25House && !cell.mainItem.houseLocked;
  }

  fireRoulette(cell = null, ball = this.runnersDeck[0]) {
    const gun = this.rouletteBoss?.gun;
    if (this.state !== STATE.Building || !gun?.ammo.length || !this.runnersDeck.length || this.upgradeChoice || this.v26.choices.length) return false;
    if (gun.aim ? !this.rouletteTarget(cell) : cell !== gun.id) return false;
    const ballIndex = gun.id === 'ball' ? this.runnersDeck.indexOf(ball) : -1;
    if (gun.id === 'ball' && ballIndex < 0) return false;
    const [bonus] = gun.ammo.splice(this.rng.int(0, gun.ammo.length - 1), 1);
    gun.spent.push(bonus);
    const item = cell?.mainItem;
    const target = gun.id === 'ball' ? 'Шар №' + ball.bossSlot : item ? this.name(item.id) : gun.title;
    gun.bad = !bonus;
    gun.result = target + ' · ' + (bonus ? gun.benefit(bonus) : gun.risk);
    this.roulette.log(gun.result, 'phase');
    switch (gun.id) {
      case 'ball':
        if (bonus) ball.extraDistance = (ball.extraDistance ?? 0) + bonus;
        else if (ballIndex === 0) {
          gun.lost = true;
          return this.stateBuildingToRunning();
        } else {
          this.runnersDeck.splice(ballIndex, 1);
          gun.result = target + ' · Шар уничтожен';
        }
        break;
      case 'card':
        if (bonus) item.moneyValue *= bonus;
        else this.removeItemFromCell(cell);
        break;
      case 'combo':
        if (bonus) this.addCombo(bonus);
        else this.comboMultiplier = 1;
        break;
      case 'house':
        if (bonus) this.upgradeInstalledHouse(item, bonus);
        else {
          cell.setMainItem(null);
          this.v25.houses.delete(item.id);
          this.v26.slot ??= cell;
          if (this.v25.lastUnlocked === item) this.v25.lastUnlocked = null;
        }
        break;
    }
    if (item) this.roulette.fx({ t: bonus ? 'v25HousePulse' : 'shot', coord: cell.coord });
    this.flush();
    return true;
  }

  stateBuildingToRunning() {
    const lost = this.rouletteBoss?.gun?.lost;
    if (this.v29HouseReward || this.state !== STATE.Building || (!this.allowedToRun && !lost)) return false;
    this.spinSerial++;
    if (this.v26) {
      this.v26.spinMoney = 0;
      this.v26.spinPayout = null;
    }
    const r = this.roulette;
    r.log(lost ? 'Шар уничтожен' : 'Начало крутки', 'phase');
    this.emptyShots = false;
    this.returnQueue(true);
    if (this.v24) this.v24.extraAmmo = 0;
    this.updateNextItem();
    // домики, стоящие на поле в этой крутке: после неё видно, сработал ли домик хоть раз (activateCount)
    for (const c of r.cells.values()) if (!c.onRoad && c.mainItem) {
      const house = c.mainItem;
      house.inSpin = true;
      if (house.settings.directHouse?.action === 'distance') house.distanceCells = new Set();
      if (this.collectIncome && house.settings.houseUpgradeValue != null) {
        const totals = this.stats.houseIncome ??= {};
        const stats = totals[house.id] ??= { triggers: 0, income: 0 };
        stats.spins = (stats.spins ?? 0) + 1;
      }
    }
    for (const o of [...r.cells.values(), ...r.runners]) {
      o.activateCount = 0;
      for (const it of o.items || []) { it.activateCount = 0; it.successActivations = 0; it.successAdd = 0; }
    }
    for (const a of r.artefacts) { a.activateCount = 0; a.successActivations = 0; a.successAdd = 0; }
    let pos = { seg: 0, frac: 0 };
    if (r.runners.length) pos = { seg: r.runners[0].seg, frac: r.runners[0].frac };
    for (const run of [...r.runners]) { r.runners.splice(r.runners.indexOf(run), 1); run.roulette = null; }
    if (this.runnersDeck.length) {
      const run = this.runnersDeck.shift();
      if (!lost) {
        run.roulette = r;
        r.runners.push(run);
        run.placeAt(pos.seg, pos.frac);
      }
    }
    this.setState(STATE.Running);
    if (lost) {
      this.runPlanT = null;
      this.afterBall();
      return true;
    }
    for (const run of r.runners) run.startRunning(this.ballRng);
    this.react('ball_start');
    this.flush();
    return true;
  }
  // Мерж v17 (engine.stopPreview): где встанет следующий шар, если ход не изменят механики и нажатие
  stopPreviewOn() { return !!this.data.meta?.engine?.stopPreview; }
  takeRunPlan() { const t = this.runPlanT ?? this.planRng.next(); this.runPlanT = null; return t; }
  predictStop() {
    if (!this.stopPreviewOn() || this.state !== STATE.Building || !this.runnersDeck.length) return null;
    const r = this.roulette, road = r.field.road, N = road.length;
    if (this.runPlanT == null) this.runPlanT = this.planRng.next();
    const run = this.runnersDeck[0], cur = r.runners[0];
    const len = (run.settings.runMin + (run.settings.runMax - run.settings.runMin) * this.runPlanT) * (this.bonusRunFactor?.() ?? 1) + (run.extraDistance ?? 0);
    const p = (cur ? cur.seg + cur.frac : 0) + (run.dir >= 0 ? 1 : -1) * len;
    const i = ((Math.round(p) % N) + N) % N;
    return { cell: r.cells.get(road[i]), len };
  }
  canStartInertia() {
    return this.allowManualBallStop && this.state === STATE.Running && this.roulette.runners.some(r => r.isRunning() && !r.inertia);
  }
  press() {
    if (!this.allowManualBallStop || this.state !== STATE.Running) return false;
    const started = [];
    for (const run of this.roulette.runners) if (run.isRunning() && !run.inertia) { run.startInertia(true, this.ballRng); started.push(run); }
    if (started.length) this.roulette.log('Шар замедлен нажатием', 'phase');
    if (this.roundRules().includes('TechnicalFailure')) for (const run of started) run.runDirection = -run.dir;
    this.flush();
    return started.length > 0;
  }
  continueAfterQuota() {
    if (this.v26?.choices.length) return;
    this.awaitingQuotaClick = false;
    if (this.quirks.demoCutoff && this.state === STATE.RewardingArtefacts && this.sprint.stage[this.roundNumber + 1] === 2) {
      this.react('game_lose');
      this.endReason = 'Конец демо: после награды на стадии 2 камера переводит игру в поражение (camera_swapper_tvshow.gd). Отключается в «Особенностях движка».';
      this.state = STATE.Defeat;
    }
  }
  advanceAfterRound() {
    const special = this.roundRules().length > 0;
    this.newRound();
    if (!this.v29) { this.stateRewardingToProgressboard(); return; }
    if (this.state === STATE.Victory) return;
    if (special) {
      this.setState(STATE.ProgressBoard);
      this.progressBoardContinue();
    } else {
      this.setState(STATE.Building);
      this.refillField();
    }
  }
  stateRewardingToProgressboard() {
    if (this.state !== STATE.Rewarding && this.state !== STATE.RewardingArtefacts) return;
    if (this.state === STATE.Victory) return;
    this.setState(this.roundRules().length ? STATE.Bumper : STATE.ProgressBoard);
  }
  bumperContinue() { if (this.state === STATE.Bumper) this.setState(STATE.ProgressBoard); }
  progressBoardContinue() {
    if (this.state !== STATE.ProgressBoard) return;
    this.packsBought = 0; // Мерж v18 (packRamp): счёт покупок паков — в каждом магазине заново
    this.refillShop();
    // правило варианта freeFirstKill: обязательного выстрела нет, зато первый выстрел в колоду в каждом магазине бесплатный
    const freeFirst = !!this.data.meta?.engine?.freeFirstKill;
    this.requiredToKill = !this.v29 && this.roundRules().length === 0 && !freeFirst;
    this.deletionCost = this.requiredToKill || freeFirst ? 0 : 2;
    // Мерж v19 (engine.shopTuning): первое удаление — не бесплатно, рерол дорожает в каждом магазине заново
    const tune = this.data.meta?.engine?.shopTuning;
    if (tune?.firstDeletionCost != null && freeFirst && !this.requiredToKill) this.deletionCost = tune.firstDeletionCost;
    this.shopAwakenings = 0;
    this.shopRerolls = 0;
    this.slot.spins = 0; // цена рычага — заново с 1 в каждом магазине
    this.setState(STATE.Shopping);
    if (this.requiredToKill && this.atDeckDeletionMinimum) {
      this.react('game_lose');
      this.endReason = 'В колоде 3 персонажа или меньше, а в этом раунде нужно обязательно убить одного.';
      this.setState(STATE.Defeat);
    }
    if (this.requiredToKill) this.react('mandatory_kill_screen'); else this.react('shop_open');
    this.flush();
  }
  v24Offer(key) { return this.v24 ? v24ShopOffer(this, key) : null; }
  buyV24Extra(key) {
    const offer = this.v24Offer(key);
    if (this.state !== STATE.Shopping || this.requiredToKill || !offer || offer.bought || this.tickets < offer.cost) return false;
    if (key === 'ammo') {
      this.v24.ammoBought = true;
      this.v24.extraAmmo = 1;
    } else {
      this.v24.spinBought = true;
      const runner = new Runner(this, this.runnersDeck[0].settings);
      this.initializeTagColored(runner);
      runner.initializeMainValue(this.rng);
      this.runnersDeck.push(runner);
      this.ballsTotal++;
    }
    this.tickets -= offer.cost;
    if (offer.consumable) this.consumeArtefact(offer.consumable);
    return true;
  }
  shopExit() {
    if (this.requiredToKill || this.state !== STATE.Shopping || this.awakeningChoice) return false;
    this.shopPack.clear();
    this.roundRewardPack.clear();
    this.setState(STATE.Building);
    this.refillField();
    if (this.data.meta?.engine?.mergeV21) {
      const free = [...this.roulette.cells.values()].filter(c => !c.onRoad && !c.mainItem);
      for (const house of [...this.handDeck.items].filter(it => it.type === 'House')) {
        const cell = free.shift();
        if (!cell) break;
        if (this.placeHouse(house, cell)) this.roulette.fx({ t: 'mergeHousePlace', id: house.id, coord: cell.coord });
      }
    }
    this.react('round_start');
    this.flush();
    return true;
  }
  chooseReward(item) {
    if (this.v29HouseReward || this.state !== STATE.RewardingArtefacts || !this.roundRewardPack.canTake(item)) return false;
    const it = this.roundRewardPack.take(item);
    this.artefactsDeck.append(it);
    this.updateArtefacts();
    this.react('artifact_choosen');
    this.roulette.log(`Взят артефакт «${this.name(it.id)}»`, 'phase');
    this.afterRewardPick();
    return true;
  }
  discardReward() {
    if (this.v29HouseReward) return;
    this.roundRewardPack.clear();
    this.afterRewardPick();
  }
  afterRewardPick() {
    if (!this.roundRewardPack.canTake()) {
      this.roundRewardPack.clear();
      this.advanceAfterRound();
    }
    this.flush();
  }

  // --- пистолет на поле (gun_3d.try_delete, is_in_deck = false)
  // В туториале клетки трека закрыты «блоком»: сначала открыты 4 средние сверху (y = 2, x = 4…7); со старта 2-го раунда
  // (реакция next__round_start__after__tutor_14) — по 4 средние на каждой стороне; с первого особого раунда
  // (next__marathon_round_rules__after__tutor_19) — всё поле.
  // ---- бонусные клетки (Мерж v18) ----
  // в начале раунда (первая стройка) прежние бонусные клетки становятся Силуэтами, новые — в случайных клетках трека;
  // персонаж с такой клетки уходит в колоду (Силуэт — просто убирается), без события смерти; клетка не заполняется
  placeBonusCells() {
    const cfg = this.data.meta?.engine?.bonusCells, r = this.roulette;
    this.bonusRound = this.roundNumber;
    const road = [...r.cells.values()].filter((c) => c.onRoad);
    for (const c of road) if (c.bonus) {
      c.bonus = null; c.bonusTag = null; r.changed.add(c.coord);
      if (!c.mainItem && this.data.items.c_start_chel_1) { const it = new Item(this, this.data.items.c_start_chel_1); it.initializeMainValue(this.rng); this.initializeTagColored(it); c.setMainItem(it); }
    }
    const st = this.sprint.stage?.[this.roundNumber] ?? 1, n = Array.isArray(cfg.count) ? cfg.count[st - 1] ?? cfg.count.at(-1) : cfg.count ?? 2;
    const total = Math.max(1, (this.sprint.quota?.length || 1) - 1), pNeg = (cfg.negFrom ?? 0.1) + ((cfg.negTo ?? 0.75) - (cfg.negFrom ?? 0.1)) * Math.min(1, this.roundNumber / total);
    const pos = Object.keys(BONUS_CELLS).filter((k) => BONUS_CELLS[k].pos), neg = Object.keys(BONUS_CELLS).filter((k) => !BONUS_CELLS[k].pos);
    const pool = [...road];
    this.bonusCellList = [];
    for (let k = 0; k < n && pool.length; k++) {
      const c = pool.splice(Math.floor(this.rng.next() * pool.length), 1)[0];
      const kind = this.rng.next() < pNeg ? this.rng.pick(neg) : this.rng.pick(pos);
      const it = c.mainItem;
      if (it) {
        const back = it.type === 'Card' && !this.isSilhouette(it.id) && !it.roundChel ? it.duplicate() : null;
        c.setMainItem(null);
        if (back) { back.heat = 0; this.deckAdd(this.deckPacks, back); r.fx({ t: 'toDeck', coord: c.coord, key: back.settings.key || back.settings.id }); r.log(`Бонусная клетка «${BONUS_CELLS[kind].name}»: «${this.name(back.id)}» — в колоду`, 'phase'); }
      }
      c.bonus = kind;
      c.bonusTag = BONUS_CELLS[kind].tag ? this.pickBonusTag() : null;
      c.bonusUsed = false;
      this.bonusCellList.push(c);
      r.changed.add(c.coord);
      r.fx({ t: 'bonus', coord: c.coord, kind, place: true });
      r.log(`Бонусная клетка «${BONUS_CELLS[kind].name}»: ${bonusText(c)}`, 'phase');
    }
  }
  // тег для бонусной клетки — из персонажей игрока (колода и трек), чаще тот, которого больше
  pickBonusTag() {
    const own = [...this.deckPacks.items, ...[...this.roulette.cells.values()].filter((c) => c.onRoad && c.mainItem?.type === 'Card').map((c) => c.mainItem)];
    const cnt = new Map();
    for (const it of own) for (const t of Object.keys(BONUS_TAGS)) if (it.hasTag(t)) cnt.set(t, (cnt.get(t) || 0) + 1);
    let list = [...cnt].filter(([, v]) => v >= 2);
    if (!list.length) list = [...cnt];
    if (!list.length) return 'Criminal';
    let x = this.rng.next() * list.reduce((a, [, v]) => a + v, 0);
    for (const [t, v] of list) { x -= v; if (x < 0) return t; }
    return list.at(-1)[0];
  }
  bonusHolder(cell, tag) { const it = cell?.mainItem; return !!it && it.type === 'Card' && it.hasTag(tag); }
  // зона бонусной клетки: range клеток трека вперёд по ходу шара
  bonusRange(cell) {
    const r = this.roulette, road = r.field.road, i = road.indexOf(cell.coord), n = BONUS_CELLS[cell.bonus]?.range || 0;
    if (i < 0) return [];
    const dir = r.runners[0]?.runDirection || 1;
    return Array.from({ length: n }, (_, k) => r.cells.get(road[(((i + (k + 1) * dir) % road.length) + road.length) % road.length])).filter(Boolean);
  }
  // сколько носителей тега клетки в её зоне
  bonusHolders(cell) { return cell.bonusTag ? this.bonusRange(cell).filter((c) => this.bonusHolder(c, cell.bonusTag)).length : 0; }
  // бонусные клетки, в зоне которых стоит клетка
  bonusZonesOf(cell) { return (this.bonusCellList || []).filter((b) => b.bonus && b !== cell && this.bonusRange(b).includes(cell)); }
  // множитель заработка персонажа: Сцена ×2, Налог ×0, Сглаз ×½ (если в зоне нет носителя тега)
  bonusMoneyFactor(cell) {
    if (this.data.meta.engine?.mergeV23 && cell.onRoad) {
      let factor = 1;
      for (const mark of this.nativeMarks ?? []) {
        if (mark.parent?.mainItem !== mark) continue;
        for (const m of mark.settings.mechanics) {
          if (m.target_value_type === 'PayoutMultiplier' && nativeRequirements(m, mark)
            && simpleTargetCoords(m, mark).includes(cell.coord)) factor *= m.value ?? 0;
        }
      }
      return factor;
    }
    if (!this.bonusCellList?.length || !cell.onRoad) return 1;
    let f = 1;
    for (const b of this.bonusZonesOf(cell)) {
      const m = BONUS_CELLS[b.bonus].money;
      if (m == null || (b.bonus === 'jinx' && this.bonusHolders(b))) continue;
      f *= m;
    }
    return f;
  }
  placeNativeMarks() {
    this.marksRound = this.roundNumber;
    const r = this.roulette;
    const positive = this.data.decks.mark_deck_good?.settings ?? [];
    const negative = this.data.decks.mark_deck_bad?.settings ?? [];
    if (!positive.length && !negative.length) return;
    for (const mark of this.nativeMarks ?? []) {
      if (mark.parent?.mainItem === mark) mark.parent.setMainItem(new Item(this, this.data.items.c_start_chel_1));
    }
    this.nativeMarks = [];
    const tags = ['Criminal','Lawyer','Rich','Sport','Woman','Show business','Faith','Art','Food','Music','Driver','Farmer','Prisoner'];
    const owned = [...this.deckPacks.items, ...r.field.road.map(coord => r.cells.get(coord).mainItem).filter(Boolean)];
    const choices = tags.filter(tag => owned.filter(item => item.hasTag(tag)).length >= 2);
    const probability = .1 + .65 * Math.min(1, this.roundNumber / Math.max(1, this.sprint.quota.length - 1));
    for (const coord of pickN(r.field.road, this.currentStage === 3 ? 3 : 2, this.rng)) {
      const cell = r.cells.get(coord);
      const displaced = cell.mainItem;
      if (displaced && displaced.type === 'Card' && !this.isSilhouette(displaced.id) && !displaced.settings.isBlocked) {
        const back = displaced.duplicate();
        back.heat = 0;
        this.deckAdd(this.deckPacks, back);
      }
      const pool = (!positive.length || (negative.length && this.rng.next() < probability)) ? negative : positive;
      const mark = new Item(this, this.data.items[this.rng.pick(pool)]);
      if (mark.settings.mechanics.some(m => m.condition_tag === 'SelectedTag' || m.bonus_target_tag === 'SelectedTag'))
        mark.selectedTag = this.rng.pick(choices.length ? choices : tags);
      this.initializeTagColored(mark);
      cell.setMainItem(mark);
      this.nativeMarks.push(mark);
    }
  }
  bonusTrigger(cell, on) {
    const b = BONUS_CELLS[cell.bonus], r = this.roulette;
    if (!b || b.on !== on) return;
    const score = (d) => {
      r.moneyScore += d;
      this.recordSpinContribution(null, 'money', d);
      r.fx({ t: 'bonus', coord: cell.coord, kind: cell.bonus, text: `${d >= 0 ? '+' : '−'}${Math.abs(d)}` });
      r.log(`«${b.name}»: ${d >= 0 ? '+' : ''}${d} к очкам`, 'score');
    };
    if (cell.bonus === 'cash') {
      const n = this.bonusHolders(cell);
      if (n) score(Math.round(r.moneyQuota * b.quota * n));
    } else if (cell.bonus === 'pickpocket') {
      if (!this.bonusHolders(cell)) score(Math.round(r.moneyQuota * b.quota));
    } else if (cell.bonus === 'tickets') {
      if (cell.bonusUsed || !this.bonusHolders(cell)) return;
      cell.bonusUsed = true;
      const before = this.tickets;
      this.setTickets(this.tickets + b.tickets);
      r.fx({ t: 'bonus', coord: cell.coord, kind: cell.bonus, text: `+${this.tickets - before} бил.` });
      r.log(`«${b.name}»: билеты ${before} → ${this.tickets}`, 'ticket');
    } else if (cell.bonus === 'cheer') {
      const zone = this.bonusRange(cell).filter((n) => n.mainItem);
      if (!zone.length) return;
      r.fx({ t: 'bonus', coord: cell.coord, kind: cell.bonus, text: '♪' });
      for (const n of zone) n.activate();
    }
  }

  canShootCell(cell) {
    if (this.v29HouseReward || cell.mainItem?.settings.isBlocked || cell.mainItem?.settings.v25House) return false;
    if (this.tutorialPlacement && cell.onRoad) return this.isSilhouette(cell.mainItem?.id);
    if (this.v25 && this.state === STATE.Building && !this.nextItem
      && (!this.v25RoadCharacter(cell) || (!this.emptyShots && !this.canLoadEmptyShot()))) return false;
    if (!this.tutorial || this.fieldUnlock >= 2 || !cell.onRoad) return true;
    const x = KX(cell.coord), y = KY(cell.coord);
    const mid = (v) => v >= 4 && v <= 7;
    if (y === 2 && mid(x)) return true;
    return this.fieldUnlock >= 1 && ((y === 9 && mid(x)) || (x === 2 && mid(y)) || (x === 9 && mid(y)));
  }
  canLoadEmptyShot() {
    return !!this.v25 && this.state === STATE.Building && this.bullets > 0 && !this.nextItem
      && (!this.data.meta.engine?.v26Rules || this.hasArtefact('a_v24_blank_shot'));
  }
  exchangeV25Shot(cell) {
    const picked = cell.mainItem;
    const incoming = this.nextItem;
    this.roulette.pushShot(cell, picked);
    picked.moneyValue = v24PermanentMoney(picked, cell);
    picked.v25Swapped = true;
    cell.setMainItem(incoming ?? new Item(this, this.data.items.c_start_chel_1));
    this.nextItem = picked;
    this.roulette.fx({ t: 'toQueue', coord: cell.coord, key: picked.settings.key || picked.id,
      queueIndex: this.maxBullets - this.bullets, itemUid: picked.uid });
    this.roulette.fx({ t: 'shot', coord: cell.coord });
    if (incoming) {
      incoming.own = true;
      this.roulette.pushEvent({ type: 'ItemPlaced', item: incoming });
    }
    this.flush();
    return true;
  }
  // пустые выстрелы (deckPile, колода пуста): цели — персонажи на треке (не Силуэты, не здания)
  emptyTargets() { return [...this.roulette.cells.values()].filter((c) => c.onRoad && c.mainItem?.type === 'Card' && !this.isSilhouette(c.mainItem.id) && this.canShootCell(c)); }
  shootEmpty(cell) {
    if (!this.emptyTargets().includes(cell) || this.bullets <= 0) return false;
    const it = cell.mainItem;
    this.roulette.pushShot(cell, it);
    this.roulette.log(`Пустой выстрел: «${this.name(it.id)}» удалён, на его месте Силуэт`, 'kill');
    this.removeItemFromCell(cell); // смерть (ItemRemoved) и Силуэт на месте; в колоду не уходит
    this.bullets -= 1;
    this.roulette.fx({ t: 'shot', coord: cell.coord });
    if (this.bullets === 0 || !this.emptyTargets().length) { this.allowedToRun = true; this.react('mandatory_bullets_fired'); }
    this.flush();
    return true;
  }
  shootField(cell) {
    const shotAtCharacter = this.v25 && this.roundRules().includes('WildWest') && this.v25RoadCharacter(cell);
    const mergesBefore = this.v29?.spinMerges;
    const firstShot = this.bullets === this.maxBullets;
    const fired = this.shootFieldAction(cell);
    if (fired && shotAtCharacter) this.v25MarkCriminals();
    if (fired && this.v29 && this.state === STATE.Building) {
      const shotMerges = this.v29.spinMerges - mergesBefore;
      this.checkV29Objectives({ shotMerges, firstShotMerges: firstShot ? shotMerges : undefined });
    }
    return fired;
  }
  v25RoadCharacter(cell) {
    const item = cell?.mainItem;
    return cell?.onRoad && item?.type === 'Card' && !item.settings.isBlocked && !this.isSilhouette(item.id);
  }
  v25MarkCriminals() {
    const r = this.roulette;
    const targets = [...r.cells.values()].filter(cell => this.v25RoadCharacter(cell) && !cell.mainItem.hasTag('Criminal'));
    for (const cell of pickN(targets, 2, this.rng)) {
      cell.mainItem.tags.push('Criminal');
      r.fx({ t: 'tag', coord: cell.coord, item: cell.mainItem, tags: ['Criminal'] });
    }
  }
  shootFieldAction(cell) {
    if (!cell.mainItem || !this.canShootCell(cell)) return false;
    if (this.v25 && this.state === STATE.Building && this.bullets > 0 && this.v25RoadCharacter(cell)
      && (this.nextItem?.settings.v25SwapShot || this.canLoadEmptyShot())) return this.exchangeV25Shot(cell);
    if (this.emptyShots && this.state === STATE.Building && !this.nextItem) return this.shootEmpty(cell);
    const it = cell.mainItem;
    if (it.type === 'House') {
      this.handDeck.append(it.duplicate(), 1, !this.data.meta?.engine?.mergeV21);
      const ok = this.removeItem(it);
      this.flush();
      return ok;
    }
    if (this.bullets === 0 || (this.nextItem === null && this.state === STATE.Building)) return false;
    this.roulette.pushShot(cell, it);
    if (this.canAbsorbNextItem(cell)) {
      const source = this.nextItem;
      const amount = this.v24 ? v24PermanentMoney(source) : source.moneyValue;
      it.moneyValue += amount;
      this.bullets -= 1;
      this.roulette.fx(this.v24
        ? { t: 'absorbShot', coord: cell.coord, sourceId: source.id, targetUid: it.uid, amount }
        : { t: 'shot', coord: cell.coord });
      this.updateNextItem();
      if (this.bullets === this.minToRunBullets) { this.allowedToRun = true; this.react('mandatory_bullets_fired'); }
      if (this.bullets === 0) { this.returnQueue(); this.updateNextItem(); }
      this.flush();
      return true;
    }
    const up = this.shootUpgradeTarget(cell);
    if (up) {
      // правило shootUpgrade: персонаж не умирает, а прокачивается; следующий из очереди уходит на прокачку
      this.roulette.log(`Выстрел тем же персонажем: «${this.name(it.id)}» → «${this.name(up)}»`, 'swap');
      this.roulette.replaceCellItem(cell, up, false, true);
      this.bullets -= 1;
      this.roulette.fx({ t: 'shot', coord: cell.coord });
      this.updateNextItem();
      if (this.bullets === this.minToRunBullets) { this.allowedToRun = true; this.react('mandatory_bullets_fired'); }
      if (this.bullets === 0) { this.returnQueue(); this.updateNextItem(); }
      this.flush();
      return true;
    }
    // Мерж v13: выстрел по персонажу его партнёром по рецепту превращает цель (а не убивает): Вор + Полицейский =
    // Заключённый — в обе стороны, ярус результата — как у цели; стреляющий тратится
    const combo = this.shotComboResult(it, this.nextItem);
    if (combo) {
      this.roulette.log(`Комбинация выстрелом: «${this.name(it.id)}» + «${this.name(this.nextItem.id)}» → «${this.name(combo)}»`, 'swap');
      this.roulette.replaceCellItem(cell, combo, false);
      this.bullets -= 1;
      this.roulette.fx({ t: 'shot', coord: cell.coord });
      this.updateNextItem();
      if (this.bullets === this.minToRunBullets) { this.allowedToRun = true; this.react('mandatory_bullets_fired'); }
      if (this.bullets === 0) { this.returnQueue(); this.updateNextItem(); }
      this.flush();
      return true;
    }
    // deckPile (Мерж v16): застреленный уходит в колоду игрока — любой, кроме Силуэта: уникальные и персонажи особых
    // раундов тоже, и во время особого раунда (не в колоду раунда), и после него
    // Локации: свой — до конца раунда в стороне (retireOwn), персонаж локации и Силуэт — просто убраны
    const loc = this.data.meta?.engine?.locations;
    const discard = this.v24 || (this.originalComboRules && this.currentStage === 2);
    const back = !discard && this.data.meta?.engine?.deckPile && !loc && !this.landlord && it.type === 'Card' && !this.isSilhouette(it.id) ? it.duplicate() : null; // Арендодатель — retireOwn
    const ownKey = loc && it.own ? it.settings.key || it.settings.id : null; // Арендодатель: застреленный не в колоду — гибель (retireOwn)
    const ok = this.removeItem(it);
    // Мерж v18 (engine.victimToQueue): застреленный сразу встаёт в конец очереди — на место пустой пули (если она есть;
    // иначе — в колоду, как раньше: выстрелить им в этот запуск всё равно нечем)
    const queued = [this.nextItem, ...this.nextItems].filter(Boolean).length;
    if (ok && back && this.data.meta?.engine?.victimToQueue && this.queueSrc === this.deckPacks && queued < this.bullets - 1) {
      back.heat = 0; this.initializeTagColored(back);
      this.nextItems.unshift(back);
      if (!this.nextItem) this.nextItem = this.nextItems.pop();
      this.roulette.fx({ t: 'toQueue', coord: cell.coord, key: back.settings.key || back.settings.id, at: queued });
      this.roulette.log(`«${this.name(back.id)}» — в конец очереди`, 'phase');
    } else if (ok && back) { back.heat = 0; this.deckAdd(this.deckPacks, back); this.roulette.fx({ t: 'toDeck', coord: cell.coord, key: back.settings.key || back.settings.id }); }
    if (ok && ownKey) this.roulette.fx({ t: 'toDeck', coord: cell.coord, key: ownKey });
    if (ok) {
      this.bullets -= 1;
      this.react('chel_killed_in_deck');
      this.roulette.fx({ t: 'shot', coord: cell.coord });
    }
    if (this.bullets === this.minToRunBullets) { this.allowedToRun = true; this.react('mandatory_bullets_fired'); }
    if (this.bullets === 0) { this.returnQueue(); this.updateNextItem(); }
    this.flush();
    return ok;
  }
  // Правило варианта shootUpgrade: выстрел в персонажа тем же персонажем (следующий из очереди из того же семейства
  // прокачки) не убивает его, а поднимает на ярус: Проститутка в Проститутку+ → Проститутка++. Ярус ++ дальше не растёт.
  // Мерж v13: результат комбинации выстрелом (цель + стреляющий) или null. Рецепт «А + Б = В» (А превращается рядом с
  // Б) работает в обе стороны: Б в А и А в Б дают В; ярус В — как у цели
  // ---- Локации v1 (engine.locations): у каждого раунда — локация с персонажами раунда ----
  // В начале раунда поле сбрасывается (домики остаются): на треке Силуэты, персонажи локации — по местам темы, их Value —
  // доля квоты раунда. Свои (из колоды игрока): застреленные и убитые за раунд — в стороне, в конце раунда вместе со
  // стоящими на поле и очередью возвращаются в колоду (одним персонажем можно выстрелить раз за раунд).
  // n — номер раунда: следующая локация встаёт сразу после закрытия квоты (видна в наградах и магазине)
  setupLocation(n = this.roundNumber) {
    this.locRound = n;
    const L = this.data.locations, r = this.roulette;
    const tid = this.locSchedule()[n];
    const th = tid && L.themes[tid];
    this.location = th ? { id: tid, title: th.title, desc: th.desc, special: th.special } : null;
    const road = [...r.cells.values()].filter((c) => c.onRoad && c.isValid());
    for (const c of road) {
      const it = c.mainItem;
      if (it?.own) this.backToDeck(it);
      c.setMainItem(new Item(this, this.data.items.c_start_chel_1));
    }
    // особый раунд (правила оригинала: Марафон, Нуар, Дикий Запад): его персонажи — на поле, равномерно по треку; колода
    // игрока — как обычно. Персонажи особого раунда — обычные (деньги, механики), не свои: выстрел убирает, после раунда уходят
    const rs = this.sprintRounds[n];
    if (!th && rs?.rules?.length && rs.tempDeck) {
      const ids = this.deckDef(rs.tempDeck)?.settings || [];
      const ring = r.field.road.map((k) => r.cells.get(k)).filter((c) => c?.onRoad && c.isValid());
      const step = ring.length / Math.max(1, ids.length), off = Math.floor(this.rng.next() * ring.length);
      const q = n === this.roundNumber ? r.moneyQuota : this.quota(n);
      ids.forEach((id, k) => {
        const s = this.data.items[id], cell = ring[(off + Math.round(k * step)) % ring.length];
        if (!s || !cell) return;
        const it = new Item(this, s);
        it.initializeMainValue(this.rng); this.initializeTagColored(it);
        it.specialChel = true;
        // число — доля квоты раунда (как у персонажей локации), без доли — из карточки
        const frac = L?.specialFrac?.[this.upgradeRoot(id)];
        if (frac) { const v = Math.max(1, q * frac), mag = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); it.mainValueEnabled = true; it.mainValue = Math.round(v / mag) * mag; }
        cell.setMainItem(it);
        r.fx({ t: 'place', coord: cell.coord });
      });
      r.log(`Особый раунд: на поле ${ids.length} особых персонажей`, 'phase');
    }
    if (!th) { this.flush(); return; }
    const q = n === this.roundNumber ? r.moneyQuota : this.quota(n);
    // расстановка — одна из вариантов темы (случайно); прибавка этапа (stage 2, 3) — на случайные свободные места
    const stage = this.sprint.stage[n] || 1;
    for (const ch of (th.layouts ? this.rng.pick(th.layouts) : th.chels).filter((x) => (x.stage || 1) <= stage)) {
      let cell = ch.spot === 'free' ? null : this.spotCell(ch.spot, road);
      if (!cell || cell.mainItem?.roundChel) cell = this.rng.pick(road.filter((c) => c.mainItem && this.isSilhouette(c.mainItem.id)));
      const s = this.data.items[ch.id];
      if (!cell || !s) continue;
      const it = new Item(this, s);
      const tm = !ch.stage && s.usage === 'subtraction' ? L.takeMult?.[stage - 1] ?? 1 : 1; // отнимающие базовые — сильнее по этапам
      const v = Math.max(1, q * ch.frac * tm), mag = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1);
      it.mainValueEnabled = true; it.mainValue = Math.round(v / mag) * mag;
      it.roundChel = true;
      this.initializeTagColored(it);
      cell.setMainItem(it);
      r.fx({ t: 'place', coord: cell.coord });
    }
    r.log(`Локация: ${th.title}`, 'phase');
    this.flush();
  }
  // порядок локаций забега: стартовые — первыми, каждый every-й — особая, остальные — темы в случайном порядке (мешок:
  // пока не прошли все, тема не повторяется). Без pool — фиксированный rounds из данных
  locSchedule() {
    if (this.locRounds) return this.locRounds;
    const L = this.data.locations;
    if (!L?.pool) return (this.locRounds = L?.rounds || []);
    const out = [], bag = [];
    let si = 0;
    for (let i = 0; i < this.sprint.quota.length; i++) {
      if (L.special ? (i + 1) % (L.every || 3) === 0 : this.sprintRounds[i]?.rules?.length) out.push(L.special || null); // особый раунд — без локации
      else if (si < L.starters.length) out.push(L.starters[si++]);
      else {
        if (!bag.length) {
          bag.push(...L.pool);
          for (let j = bag.length - 1; j > 0; j--) { const q = Math.floor(this.rng.next() * (j + 1)); [bag[j], bag[q]] = [bag[q], bag[j]]; }
          if (bag[0] === out.at(-1) || bag[0] === out.at(-2)) bag.push(bag.shift()); // не подряд
        }
        out.push(bag.shift());
      }
    }
    return (this.locRounds = out);
  }
  // место на треке: up/down — сторона слева направо 0..5, left/right — сверху вниз 0..5, corner:LU|RU|LD|RD
  spotCell(spot, road) {
    const f = this.roulette.field;
    const [side, k] = spot.split(':');
    const tags = (c) => f.coordTags(c.coord);
    if (side === 'corner') return road.find((c) => tags(c).includes({ LU: 'CornerLeftUp', RU: 'CornerRightUp', LD: 'CornerLeftDown', RD: 'CornerRightDown' }[k]));
    const tag = { up: 'SideUp', down: 'SideDown', left: 'SideLeft', right: 'SideRight' }[side];
    const list = road.filter((c) => tags(c).includes(tag) && !tags(c).some((t) => t.startsWith('Corner')))
      .sort((a, b) => (side === 'up' || side === 'down' ? KX(a.coord) - KX(b.coord) : KY(a.coord) - KY(b.coord)));
    return list[+k] || null;
  }
  backToDeck(it) { const d = it.duplicate(); d.heat = 0; d.own = false; this.deckAdd(this.deckPacks, d); }
  // свой убран с поля (выстрел, механика) — в сторону до конца раунда
  retireOwn(item) {
    if (this.landlord) { if (item?.type === 'Card' && !this.isSilhouette(item.id) && item.parent?.coord != null) this.roulette.fx({ t: 'die', coord: item.parent.coord, key: item.settings.key || item.settings.id }); return; } // Арендодатель: не дожил до остановки шара — в колоду не попадает, гибель
    if (!this.data.meta?.engine?.locations || !item?.own) return;
    (this.usedPile ||= []).push(item.duplicate());
  }
  endLocationRound() {
    if (!this.data.meta?.engine?.locations) return;
    // отложенные превращения (прокачка остановкой шара ждёт 0.45 с анимации) — сейчас, до сброса: иначе прокачанный
    // встанет на поле уже после сброса; свой уходит в колоду прокачанным
    while (this.timers.length) this.timers.shift().fn();
    this.flush();
    this.returnQueue();
    for (const c of this.roulette.cells.values()) {
      if (!c.onRoad || !c.mainItem) continue;
      if (c.mainItem.own) this.backToDeck(c.mainItem);
      c.setMainItem(new Item(this, this.data.items.c_start_chel_1));
    }
    for (const it of this.usedPile || []) this.backToDeck(it);
    this.usedPile = [];
    if (this.roundNumber + 1 < this.sprint.quota.length) this.setupLocation(this.roundNumber + 1);
    this.flush();
  }

  // ---- Арендодатель (engine.landlord { field }) ----
  // В колоде — только персонажи. В начале раунда и после каждой остановки шара всё, что стоит на поле, кроме Силуэтов,
  // уходит в колоду (со всеми накоплениями; выставленные выстрелом и дожившие до остановки — тоже, особые — тоже), и до
  // field (28) случайных из колоды встают на случайные клетки трека, остальные клетки — Силуэты. Пули (очередь) — не из колоды,
  // а случайные персонажи этапа (колоды паков магазина этого раунда; в особом раунде — колода раунда); невыстрелившие
  // сгорают. Застреленный или убитый механикой (не дожил до остановки шара) — в колоду не попадает.
  get landlord() { return this.data.meta?.engine?.landlord || null; }
  landlordBack(item) {
    if (!item || item.type !== 'Card' || this.isSilhouette(item.id)) return;
    const d = item.duplicate(); d.heat = 0; d.own = false; d.specialChel = false; this.deckAdd(this.deckPacks, d);
  }
  dealField() {
    const r = this.roulette;
    while (this.timers.length) this.timers.shift().fn(); // отложенные превращения (прокачка) — до раздачи
    this.flush();
    const ring = r.field.road.map((k) => r.cells.get(k)).filter((c) => c?.onRoad && c.isValid());
    for (const c of ring) { if (c.mainItem) { this.landlordBack(c.mainItem); c.setMainItem(null); } c.setTagColored(null); }
    const order = [...ring];
    for (let j = order.length - 1; j > 0; j--) { const q = Math.floor(this.rng.next() * (j + 1)); [order[j], order[q]] = [order[q], order[j]]; }
    const n = Math.min(this.landlord.field ?? 28, order.length, this.deckPacks.total());
    for (let k = 0; k < n; k++) {
      const it = this.drawWeighted(this.deckPacks);
      if (!it) break;
      const d = it.duplicate(); d.own = true; this.initializeTagColored(d);
      this.deckPacks.erase(it, 1);
      order[k].setMainItem(d);
      r.fx({ t: 'place', coord: order[k].coord });
    }
    // остальные клетки — Силуэты (не из колоды)
    const sil = this.data.items.c_start_chel_1;
    for (let k = n; k < order.length; k++) { const it = new Item(this, sil); this.initializeTagColored(it); order[k].setMainItem(it); }
    r.log(`Раздача: на поле ${n} из колоды, Силуэтов ${order.length - n}`, 'phase');
    this.flush();
  }
  // случайный из стопки с учётом количества
  drawWeighted(deck) {
    let x = Math.floor(this.rng.next() * deck.total());
    for (const it of deck.items) { x -= deck.count.get(it); if (x < 0) return it; }
    return deck.items[0] || null;
  }
  // пули: случайные персонажи этапа — из колод паков магазина этого раунда
  stagePool() {
    const shop = this.data.shops[this.sprint.shops.at(Math.max(0, this.roundNumber))];
    const ids = [];
    for (const pid of shop?.packsInShop || []) for (const src of this.data.packs[pid]?.fillSources || []) for (const id of this.data.decks[src]?.settings || []) if (this.data.items[id]?.type === 'Card') ids.push(id);
    return ids;
  }
  landlordQueue() {
    const pool = this.stagePool();
    this.queueSrc = null;
    for (let k = 0; k < this.maxBullets && pool.length; k++) {
      const it = new Item(this, this.data.items[this.rng.pick(pool)]);
      it.initializeMainValue(this.rng); this.initializeTagColored(it);
      this.nextItems.push(it);
    }
    this.nextItemsUpdated = true;
    this.nextItem = this.nextItems.pop() || null;
  }
  placeShooter(cell) {
    const it = this.nextItem;
    if (!it) { cell.setTagColored(null); return; }
    const d = it.duplicate(); d.own = true; // доживёт до остановки шара — уйдёт в колоду
    if (this.tempDeckPacks && this.queueSrc === this.tempDeckPacks) d.specialChel = true;
    this.nextItem = null;
    this.updateNextItem();
    cell.setMainItem(d);
    this.roulette.fx({ t: 'place', coord: cell.coord });
    this.roulette.pushEvent({ type: 'ItemPlaced', item: d });
  }
  // квота закрыта: всё с поля (кроме Силуэтов) — в колоду, очередь сгорает; следующий раунд — новая раздача
  endLandlordRound() {
    if (!this.landlord) return;
    while (this.timers.length) this.timers.shift().fn();
    this.flush();
    this.returnQueue();
    for (const c of this.roulette.cells.values()) if (c.onRoad && c.mainItem) { this.landlordBack(c.mainItem); c.setMainItem(null); }
    this.needDeal = true;
    this.flush();
  }

  // ---- раунды-враги (Мерж v15, engine.enemyRounds { every, from, need, penalty, tags }) ----
  // Каждый every-й обычный раунд (с from-го; особые раунды — со своими правилами — нет): «убейте need носителей тега
  // за раунд, иначе штраф penalty×квоты». В начале раунда на поле приходят need врагов с этим тегом (вместо Силуэтов,
  // не хватает — вместо самых дешёвых): денег не приносят, механик нет. Убийство — любая смерть носителя тега (выстрел,
  // механика), своих тоже; превращение — не убийство.
  setupEnemyRound() {
    this.enemy = null;
    const cfg = this.data.meta?.engine?.enemyRounds;
    const n = this.roundNumber + 1;
    if (!cfg || this.roundRules().length || this.roundSettings?.tempDeck || n < cfg.from || (n - cfg.from) % cfg.every) return;
    const pool = this.enemyPool();
    const tags = (cfg.tags || []).filter((t) => (pool.get(t) || []).length >= 2);
    if (!tags.length) return;
    const tag = this.rng.pick(tags);
    const q = this.roulette.moneyQuota;
    const p = q * (cfg.penalty ?? 0.3), mag = 10 ** Math.max(0, Math.floor(Math.log10(p)) - 1);
    this.enemy = { tag, need: cfg.need ?? 3, killed: 0, penalty: Math.round(p / mag) * mag, spawned: false, penalized: false, round: this.roundNumber };
    this.roulette.log(`Раунд-враг: убейте ${this.enemy.need} ${tag}, иначе штраф −${this.enemy.penalty}`, 'phase');
  }
  // носители тега первого яруса из колод персонажей (паки, старт) — кем приходят враги
  enemyPool() {
    if (this.enemyPoolCache) return this.enemyPoolCache;
    const m = new Map();
    for (const dk of Object.values(this.data.decks)) for (const id of dk.settings || []) {
      const s = this.data.items[id];
      if (s?.type !== 'Card' || id === 'c_start_chel_1' || s.rarity === 'Uniq' || this.upgradeRoot(id) !== id) continue;
      for (const t of s.tags) { const l = m.get(t) || m.set(t, []).get(t); if (!l.includes(id)) l.push(id); }
    }
    return (this.enemyPoolCache = m);
  }
  spawnEnemies() {
    const en = this.enemy, r = this.roulette;
    en.spawned = true;
    const road = [...r.cells.values()].filter((c) => c.onRoad && c.isValid());
    const sil = road.filter((c) => !c.mainItem || this.isSilhouette(c.mainItem.id));
    const rest = road.filter((c) => !sil.includes(c)).sort((a, b) => a.mainItem.moneyValue - b.mainItem.moneyValue);
    for (let i = sil.length - 1; i > 0; i--) { const j = Math.floor(this.rng.next() * (i + 1)); [sil[i], sil[j]] = [sil[j], sil[i]]; }
    const cells = [...sil, ...rest].slice(0, en.need);
    const ids = this.enemyPool().get(en.tag) || [];
    for (const cell of cells) {
      const s0 = this.data.items[this.rng.pick(ids)];
      const it = new Item(this, { ...s0, mechanics: [], moneyValue: 0 });
      it.enemy = true;
      this.initializeTagColored(it);
      cell.setMainItem(it);
      r.fx({ t: 'place', coord: cell.coord });
      r.pushEvent({ type: 'ItemPlaced', item: it });
    }
    r.log(`На поле враги: ${cells.length} ${en.tag}`, 'phase');
    this.flush();
  }
  // раунд закончен: метки снимаются — цели больше нет, выжившие враги становятся обычными персонажами своей профессии
  endEnemyRound() {
    if (!this.enemy) return;
    for (const cell of this.roulette.cells.values()) {
      const it = cell.mainItem;
      if (!it?.enemy) continue;
      const real = new Item(this, this.data.items[it.id]);
      real.tagColored = it.tagColored;
      cell.setMainItem(real);
    }
    this.enemy = null;
    this.flush();
  }
  noteKill(item) {
    const en = this.enemy;
    if (!en || !item || item.type !== 'Card' || en.killed >= en.need || !item.hasTag(en.tag)) return;
    en.killed += 1;
    this.roulette.fx({ t: 'enemyKill', coord: item.parent?.coord, killed: en.killed, need: en.need });
    this.roulette.log(`Убит враг (${en.tag}): ${en.killed}/${en.need}`, 'kill');
  }

  shotComboResult(target, shooter) {
    if (!this.data.meta?.engine?.shotCombos || !target || !shooter || target.type !== 'Card') return null;
    const T = target.settings?.id ?? target.id, S = shooter.settings?.id ?? shooter.id;
    const rules = this.data.replaceItems;
    const fwd = rules.find((x) => x.itemToReplace === T && x.conditionItems.includes(S));
    if (fwd) return fwd.replacementItem;
    const rev = rules.find((x) => x.conditionItems.includes(T) && this.upgradeRoot(x.itemToReplace) === this.upgradeRoot(S));
    return rev ? this.tierLike(rev.replacementItem, T) : null;
  }
  // ярус семейства id такой же, как у like (0 — первый)
  tierLike(id, like) {
    let k = 0;
    for (let c = like; k < 5 && this.upgradeRoot(c) !== c; k++) c = this.upgradePrev.get(c);
    let cur = this.upgradeRoot(id);
    for (let i = 0; i < k; i++) cur = this.upgradeNext(cur) || cur;
    return cur;
  }
  upgradeNext(id) { return this.data.replaceOnTrigger.find((x) => x.itemToReplace === id && x.onBallStop)?.replacementItem || null; }
  upgradeRoot(id) {
    if (!this.upgradePrev) { this.upgradePrev = new Map(); for (const x of this.data.replaceOnTrigger) if (x.onBallStop) this.upgradePrev.set(x.replacementItem, x.itemToReplace); }
    let cur = id;
    for (let i = 0; i < 10 && this.upgradePrev.has(cur); i++) cur = this.upgradePrev.get(cur);
    return cur;
  }
  shootUpgradeTarget(cell, item = this.nextItem) {
    if (!this.data.meta?.engine?.shootUpgrade || !cell?.onRoad || !item) return null;
    const it = cell.mainItem;
    if (!it || it.type !== 'Card' || item.settings.type !== 'Card') return null;
    if (this.upgradeRoot(item.settings.id) !== this.upgradeRoot(it.id)) return null;
    return this.upgradeNext(it.id);
  }
  canAbsorbNextItem(cell, item = this.nextItem) {
    const target = cell?.mainItem;
    return (this.v24 ? this.hasArtefact('a_v24_absorb') : this.originalComboRules)
      && this.state === STATE.Building && cell?.onRoad && target?.type === 'Card'
      && item?.type === 'Card' && target !== item && target.id === item.id && !this.isSilhouette(target.id)
      && !target.settings.isBlocked && !item.settings.isBlocked && !item.settings.v25SwapShot;
  }
  get atDeckDeletionMinimum() {
    return this.deckPacks.total() <= (this.data.meta.engine?.v26Rules ? 0 : 3);
  }
  // пистолет в зале (колода): is_in_deck = true
  shootDeck(item) {
    if (this.v29 || this.awakeningChoice) return false;
    if (this.state !== STATE.Shopping) return false;
    if (this.atDeckDeletionMinimum) { this.react('no_chels_in_deck'); return false; }
    if (this.tickets < this.deletionCost) return false;
    const ok = this.removeItem(item);
    if (!ok) return false;
    if (this.requiredToKill) { this.requiredToKill = false; this.deletionCost = 2; }
    else {
      this.tickets -= this.deletionCost;
      // fixedDeletionCost (Локации, Арендодатель): удаление из колоды не дорожает
      if (this.data.meta?.engine?.fixedDeletionCost) this.deletionCost = this.deletionCost || 2;
      else this.deletionCost = this.deletionCost ? this.deletionCost + Math.ceil(this.deletionCost / 2) : 2;
    }
    this.react('remove_by_gun');
    this.flush();
    return true;
  }
  removeItem(item) {
    if (item.settings.v25House || ![STATE.Shopping, STATE.Building].includes(this.state)) return false;
    const r = this.roulette;
    if (item.parent instanceof Cell) {
      const cell = item.parent;
      this.noteKill(item);
      this.retireOwn(item);
      r.pushEvent({ type: 'ItemRemoved', item });
      cell.setMainItem(null);
      r.log(`«${this.name(item.id)}» удалён из клетки`, 'kill');
      // Арендодатель: стреляющий — только в клетку трека (выстрел по домику забирает его в руку, место домика пустеет)
      if (this.landlord) { if (cell.onRoad) this.placeShooter(cell); } else this.refillField(false);
      return true;
    }
    if (item.deck === this.deckPacks && this.deckPacks.items.includes(item)) {
      if (this.atDeckDeletionMinimum) return false;
      this.deckPacks.erase(item, 1);
      const source = this.data.meta.engine?.v26Rules ? 'из зала' : 'из колоды';
      r.log(`«${this.name(item.id)}» удалён ${source}`, 'kill');
      this.refillField();
      return true;
    }
    return false;
  }
  removeItemFromCell(cell) {
    const r = this.roulette;
    const it = cell.mainItem;
    this.noteKill(it);
    this.retireOwn(it);
    r.pushEvent({ type: 'ItemRemoved', item: it });
    if (cell.onRoad) {
      const s = this.data.items.c_start_chel_1;
      cell.setMainItem(s ? new Item(this, s) : null);
    } else cell.setMainItem(null);
  }
  moveItemToCellPure(item, cell) {
    const card = item.type === 'Card';
    this.react(cell.onRoad ? 'track_card_placed' : 'house_placed');
    if (cell.onRoad !== card) return false;
    const it = item.duplicate();
    if (it.type === 'House') this.initializeTagColored(it);
    if (!it.settings.directHouse) it.initializeMainValue(this.rng);
    if (cell.mainItem) this.removeItem(cell.mainItem);
    cell.setMainItem(it);
    this.roulette.pushEvent({ type: 'ItemPlaced', item: it });
    return true;
  }
  placeHouse(handItem, cell) {
    if (this.v25 || this.state !== STATE.Building || cell.onRoad || !this.handDeck.items.includes(handItem)) return false;
    this.react('house_placed');
    const buff = handItem.duplicate();
    if (cell.mainItem) {
      if (cell.mainItem.type === 'House') this.handDeck.append(cell.mainItem.duplicate(), 1, !this.data.meta?.engine?.mergeV21);
      this.removeItem(cell.mainItem);
    }
    cell.setMainItem(buff);
    this.handDeck.erase(handItem, 1);
    this.roulette.log(`Здание «${this.name(buff.id)}» поставлено`, 'place');
    this.roulette.pushEvent({ type: 'ItemPlaced', item: buff });
    this.flush();
    return true;
  }
  // Правило варианта discardHand: здание из руки можно выбросить (без возврата билетов) на стройке и в магазине
  canDiscardHouse(handItem) {
    return !!this.data.meta?.engine?.discardHand && [STATE.Building, STATE.Shopping].includes(this.state) && this.handDeck.items.includes(handItem);
  }
  discardHouse(handItem) {
    if (!this.canDiscardHouse(handItem)) return false;
    this.handDeck.erase(handItem, 1);
    if (this.data.meta?.engine?.mergeV21) {
      const refund = this.houseRefund(handItem);
      this.tickets += refund;
      this.roulette.log(`Продано здание «${this.name(handItem.id)}» → +${refund} бил.`, 'shop');
    }
    this.roulette.log(`Здание «${this.name(handItem.id)}» выброшено из руки`, 'kill');
    this.flush();
    return true;
  }
  houseRefund(item) {
    if (this.v25) return Math.floor((item.housePurchaseCost ?? 0) / 2);
    return Math.max(0, Math.trunc(item.housePurchaseCost ?? item.settings.shopCost) - 1);
  }
  canSellHouse(item) {
    if (this.v29) return false;
    if (this.v25) return !!item && this.state === STATE.Shopping && !this.requiredToKill && !this.awakeningChoice
      && this.v25.houses.get(item.id) === item && !item.houseLocked && item.parent?.mainItem === item;
    return !!this.data.meta?.engine?.mergeV21 && item?.type === 'House' && [STATE.Building, STATE.Shopping].includes(this.state)
      && (this.handDeck.items.includes(item) || (item.parent instanceof Cell && !item.parent.onRoad && item.parent.mainItem === item));
  }
  sellHouse(item) {
    if (!this.canSellHouse(item)) return false;
    if (this.handDeck.items.includes(item)) return this.discardHouse(item);
    const refund = this.houseRefund(item);
    if (this.v25) {
      const slot = item.parent;
      if (this.v26) slot.setMainItem(null);
      this.setV25LockedHouse(item.settings, this.v26 ? undefined : slot);
      if (this.v26 && !this.v29 && !this.v26.slot) this.v26.slot = slot;
      const stock = this.shopPackHouses;
      const offer = stock.items.find(house => house.id === item.id);
      if (offer) stock.erase(offer);
      if (this.v25.lastUnlocked === item) this.v25.lastUnlocked = null;
    } else if (!this.removeItem(item)) return false;
    this.tickets += refund;
    this.roulette.log(`Продано здание «${this.name(item.id)}» → +${refund} бил.`, 'shop');
    this.flush(); return true;
  }
  buyHouse(item) {
    const stock = this.shopPackHouses;
    if (!item || this.state !== STATE.Shopping || this.requiredToKill || this.awakeningChoice || !stock.canTake(item)) return false;
    if (this.v24 && v24OwnsFixedHouse(this, item.settings)) return false;
    const { cost, installed, nextValue } = this.houseOffer(item);
    if (this.v25 && (!installed || installed.houseLocked)) return false;
    if ((this.tickets < cost && cost > 0) || (!installed && !this.handDeck.canAppend())) return false;
    const got = this.v25 ? item : stock.take(item, 1);
    if (!this.v25) {
      if (item.settings.houseUpgradeValue == null) this.defer(() => stock.replaceWithRandom(item));
      else if (stock.items.includes(item)) {
        stock.replaceWithRandom(item);
        if (stock.items.includes(item)) stock.erase(item, stock.itemCount(item));
      }
    }
    if (installed) {
      this.upgradeInstalledHouse(installed);
      this.roulette.log(`«${this.name(item.id)}» улучшено до ур. ${installed.houseLevel} за ${cost} бил.`, 'shop');
    } else {
      const d = got.duplicate();
      if (this.data.meta?.engine?.mergeV21) d.housePurchaseCost = cost;
      if (!d.tagColored) this.initializeTagColored(d);
      d.heatLimit = d.settings.overheat;
      this.handDeck.append(d, 1, false);
      this.roulette.log(`Куплено здание «${this.name(item.id)}» за ${cost}`, 'shop');
    }
    this.tickets -= cost;
    this.react('shop_item_bought');
    this.flush();
    return true;
  }
  upgradeInstalledHouse(house, levels = 1) {
    const increase = levels * house.settings.houseUpgradeValue;
    house.houseLevel = (house.houseLevel ?? 1) + levels;
    if (house.mainValueEnabled) house.parent.mainValue += increase;
    house.mainValue += increase;
    this.stats.houseUpgrades = (this.stats.houseUpgrades ?? 0) + levels;
  }
  houseOffer(item) {
    const base = this.shopPackHouses.itemCost(item);
    const installed = this.v25 ? this.v25.houses.get(item.id) : this.houseUpgrades && item.settings.houseUpgradeValue != null
      ? [...this.roulette.cells.values()].find(cell => !cell.onRoad && cell.mainItem?.id === item.id)?.mainItem
      : null;
    return installed ? {
      installed, cost: item.settings.shopCost + (installed.houseLevel ?? 1) * this.houseUpgrades.costStep,
      nextValue: installed.mainValue + item.settings.houseUpgradeValue,
    } : { installed: null, cost: base };
  }
  // Мерж v18 (engine.packRamp): в каждом магазине первый пак бесплатно, каждый следующий на 1 билет дороже (0, 1, 2, …)
  packPrice(pack) { return this.data.meta?.engine?.packRamp ? this.packsBought || 0 : pack.packCost; }
  canBuyPack(pack) {
    if (this.awakeningChoice) return false;
    if (this.state !== STATE.Shopping || this.requiredToKill || !this.shopPacks.includes(pack)) return false;
    const price = this.packPrice(pack);
    return (price <= 0 || this.tickets >= price) && (!this.wholeShopPacks || pack.items.length > 0);
  }
  buyPack(pack) {
    if (!this.canBuyPack(pack)) return false;
    const price = this.packPrice(pack);
    if (!this.wholeShopPacks) {
      this.shopPack = pack.copy(); // как shop_pack.replace_from(pack.get_copy()): лимит берётся у пака
      this.shopPack.refill();
      for (const it of this.shopPack.items) it.initializeMainValue(this.rng);
    }
    this.shopPacks = this.shopPacks.filter((p) => p !== pack);
    this.tickets -= price;
    this.packsBought = (this.packsBought || 0) + 1;
    if (this.wholeShopPacks) this.addPackToDeck(pack);
    this.react('shop_item_bought');
    this.roulette.log(`Открыт пак «${this.name(pack.id)}»`, 'shop');
    this.flush();
    return true;
  }
  addPackToDeck(pack) {
    const trackFresh = this.data.meta.engine?.mergeFreshDraws;
    if (trackFresh) this.freshPackCards ??= new Map();
    for (const item of pack.items) {
      const card = item.duplicate();
      const count = pack.itemCount(item);
      this.initializeTagColored(card);
      const deckItem = this.deckAdd(this.deckPacks, card, count);
      if (trackFresh) this.freshPackCards.set(deckItem, (this.freshPackCards.get(deckItem) ?? 0) + count);
      this.onChelGained?.(card.id, 'pack');
    }
  }
  takeFromPack(item) {
    if (this.state !== STATE.Shopping || !this.shopPack.canTake(item)) return false;
    let deckItem = this.deckPacks.items.find((x) => x.settings.id === item.settings.id && !x.awakened);
    const cost = this.shopPack.itemCost(item);
    if (this.tickets < cost && cost > 0) return false;
    const got = this.shopPack.take(item, 1);
    if (!deckItem) {
      deckItem = got.duplicate();
      if (!deckItem.tagColored) this.initializeTagColored(deckItem);
      deckItem.heatLimit = deckItem.settings.overheat;
      this.deckPacks.append(deckItem, 1, false);
    } else this.deckPacks.count.set(deckItem, this.deckPacks.count.get(deckItem) + 1);
    if (this.data.meta.engine?.mergeFreshDraws) {
      this.freshPackCards ??= new Map();
      this.freshPackCards.set(deckItem, (this.freshPackCards.get(deckItem) || 0) + 1);
    }
    this.onChelGained?.(deckItem.settings.id, 'pack'); // интерфейс: новый персонаж в коллекции
    this.tickets -= cost;
    this.react('shop_item_bought');
    this.roulette.log(`В колоду: «${this.name(item.id)}»`, 'shop');
    this.flush();
    return true;
  }
  discardPack() { this.shopPack.clear(); }

  // ---- слот-машина (Мерж v12, engine.slotMachine) ----
  // Кто может выпасть: стартовые персонажи и персонажи из колод паков всех магазинов до текущего (ShopSettings → паки →
  // колоды персонажей), без весов — все равновероятно, первый ярус. Рычаг стоит 1 билет, каждая следующая крутка в этом
  // магазине — на 1 дороже. Выпавшие идут в колоду: два одинаковых — один «+», три — один «++» (вариант яруса —
  // случайный из заготовленных, Мерж v11). Шанс трёх одинаковых сверх естественного начинается с pityBase, растёт на
  // pityStep каждую крутку без них и, когда они выпали, сбрасывается снова до pityBase.
  slotCfg() { return this.data.meta?.engine?.slotMachine || null; }
  slotCost() { return 1 + this.slot.spins; }
  slotPool() {
    const sp = this.sprint, upto = Math.max(0, this.roundNumber);
    const key = `${upto}`;
    if (this.slotPoolCache?.key === key) return this.slotPoolCache.ids;
    const ids = new Set();
    const addPack = (pid) => { for (const src of this.data.packs[pid]?.fillSources || []) for (const id of this.data.decks[src]?.settings || []) {
      const s = this.data.items[id];
      if (s?.type === 'Card' && id !== 'c_start_chel_1' && this.upgradeRoot(id) === id) ids.add(id);
    } };
    for (const pid of [sp.packsDeckStart, sp.packsDeck?.[0]]) if (pid) addPack(pid); // стартовые
    for (let i = 0; i <= upto && i < sp.shops.length; i++) for (const pid of this.data.shops[sp.shops[i]]?.packsInShop || []) addPack(pid);
    this.slotPoolCache = { key, ids: [...ids] };
    return this.slotPoolCache.ids;
  }
  // до первой крутки на барабанах — стартовые персонажи
  slotStartFaces() {
    const ids = [];
    for (const pid of [this.sprint.packsDeckStart, this.sprint.packsDeck?.[0]]) for (const src of this.data.packs[pid]?.fillSources || []) for (const id of this.data.decks[src]?.settings || []) {
      if (this.data.items[id]?.type === 'Card' && id !== 'c_start_chel_1' && this.upgradeRoot(id) === id && !ids.includes(id)) ids.push(id);
    }
    while (ids.length && ids.length < 3) ids.push(ids[ids.length % ids.length]);
    return ids.slice(0, 3);
  }
  // случайный вариант яруса: k = 1 — «+», 2 — «++» (через случайный «+»); без вариантов — обычный ярус
  slotUpgrade(id, k) {
    let cur = id;
    for (let i = 0; i < k; i++) {
      const opts = this.data.upgradeOptions?.[cur];
      const nx = opts?.length ? this.rng.pick(opts).id : this.upgradeNext(cur);
      if (!nx) break;
      cur = nx;
    }
    return cur;
  }
  addToDeck(id) {
    const s = this.data.items[id];
    if (!s) return null;
    let deckItem = this.deckPacks.items.find((x) => x.settings === s);
    if (!deckItem) {
      deckItem = new Item(this, s);
      deckItem.initializeMainValue(this.rng);
      this.initializeTagColored(deckItem);
      deckItem.heatLimit = s.overheat;
      this.deckPacks.append(deckItem, 1, false);
    } else this.deckPacks.count.set(deckItem, this.deckPacks.count.get(deckItem) + 1);
    this.onChelGained?.(s.id, 'slot');
    return deckItem;
  }
  slotSpin() {
    const cfg = this.slotCfg();
    if (!cfg || this.state !== STATE.Shopping || this.requiredToKill) return null;
    const cost = this.slotCost();
    if (this.tickets < cost) return null;
    const pool = this.slotPool();
    if (!pool.length) return null;
    this.tickets -= cost;
    this.slot.spins += 1; this.slot.total += 1;
    let reels;
    if (this.rng.next() < this.slot.pity) { const id = this.rng.pick(pool); reels = [id, id, id]; }
    else reels = [0, 1, 2].map(() => this.rng.pick(pool));
    const counts = new Map();
    for (const id of reels) counts.set(id, (counts.get(id) || 0) + 1);
    const gained = [], into = new Map(); // into: выпавший на барабане → кем он пришёл в колоду (для полёта в колоду)
    for (const [id, n] of counts) {
      const got = n === 3 ? this.slotUpgrade(id, 2) : n === 2 ? this.slotUpgrade(id, 1) : id;
      gained.push(got); into.set(id, got);
    }
    const triple = counts.size === 1, pair = counts.size === 2;
    if (triple) { this.slot.pity = cfg.pityBase ?? 0; this.slot.jackpots += 1; } else this.slot.pity = Math.min(1, this.slot.pity + (cfg.pityStep ?? 0.03));
    if (pair) this.slot.pairs += 1;
    for (const id of gained) this.addToDeck(id);
    this.slot.last = { reels, gained, into: reels.map((id) => into.get(id)), triple, pair, at: this.slot.total };
    this.react('shop_item_bought');
    this.roulette.log(`Слот-машина за ${cost}: ${reels.map((id) => this.name(id)).join(' · ')} → в колоду ${gained.map((id) => this.name(id)).join(', ')}`, 'shop');
    this.flush();
    return this.slot.last;
  }
  // шанс, что следующая крутка — три одинаковых: естественный (1/N²) и добавка
  slotTripleChance() { const n = this.slotPool().length || 1; return Math.min(1, this.slot.pity + (1 - this.slot.pity) / (n * n)); }
  reroll() {
    if (this.v29 || this.awakeningChoice) return false;
    if (this.requiredToKill || this.state !== STATE.Shopping) return false;
    const cost = this.rerollCost();
    if (this.shopPack.canTake()) return false;
    if (this.tickets < cost && cost) return false;
    this.refillShop();
    this.tickets -= cost;
    this.shopRerolls = (this.shopRerolls || 0) + 1;
    this.react('shop_item_bought');
    this.flush();
    return true;
  }
  rerollCost() {
    const rerolls = this.shopRerolls ?? 0;
    if (this.data.meta.engine?.v26Rules) {
      return rerolls === 0 && this.hasArtefact('a_v24_free_reroll') ? 0 : 2;
    }
    if (this.artefactsDeck.items.some((a) => a.id === 'a_vip_ticket')) return 0;
    return 4 + (this.data.meta?.engine?.shopTuning?.rerollStep || 0) * rerolls;
  }

  // --- правила раунда и бонусы
  initializeTagColored(o, ignoreMono = false) {
    const mono = !ignoreMono && this.roundRules().includes('Monochrome');
    const types = o.settings ? o.settingsColorTypes() : [];
    if (mono) {
      let prev = o.tagColored;
      if (!o.tagColored && o.settings) prev = this.palette.fromTypes(types, this.palette.DEFAULT);
      if (!o.previousTagColored) o.previousTagColored = prev;
      setColor(o, this.palette.fromType('Random', this.palette.MONO));
    } else if (o.previousTagColored) {
      setColor(o, o.previousTagColored);
      o.previousTagColored = null;
    } else if (o.settings) {
      setColor(o, this.palette.fromTypes(types, this.palette.DEFAULT));
    }
    if (this.roundRules().includes('NewStudio') && o instanceof Runner && !o.tagColored) o.tagColored = this.palette.fromType('Random');
  }
  // GameCycle.round_end_bonus_activate: после остановки шара соседи одного цвета срабатывают ещё раз
  roundEndBonusActivate() {
    if (!this.colorCombosEnabled()) return;
    const r = this.roulette;
    const readMoney = () => this.roundScore ?? (this.v26 && this.state === STATE.Running ? this.v26.spinMoney : r.moneyScore);
    const before = readMoney();
    let pairs = 0;
    for (const cell of r.cells.values()) {
      if (!cell.isValid() || !cell.onRoad) continue;
      if (cell.mainItem) { const pc = cell.mainItem.settings.possibleColors; if (pc.length === 1 && pc[0] === 'NoColor') continue; }
      for (const tc of r.field.relative(cell.coord, 'Near')) {
        const target = r.cells.get(tc);
        if (compareColor(cell.tagColored, target.tagColored, 'Same') && cell.mainItem && target.mainItem && cell.canActivate()) {
          target.activate(cell.mainItem, 'pair');
          cell.activate(null, 'pair');
          pairs += 1;
          r.fx({ t: 'pair', a: cell.coord, b: tc, color: cell.tagColored?.id || null });
        }
      }
    }
    const gained = readMoney() - before;
    if (pairs) {
      r.log(`Соседи одного цвета после остановки шара: пар ${pairs}, +${gained}`, 'score');
      r.fx({ t: 'colorBonus', value: gained, pairs });
      this.lastColorBonus = { value: gained, pairs, at: this.clock };
    }
  }
  activateAllWithColor(color) {
    for (const cell of this.roulette.cells.values()) if (cell.isValid() && compareColor(cell.tagColored, null, color)) cell.activate();
  }
  // ---- кодовые правила особых раундов «Мерж v4» (RoundRules), как Monochrome/TechnicalFailure в игре ----
  v4RoundRule(e) {
    const rules = this.roundRules();
    const r = this.roulette;
    const road = () => [...r.cells.values()].filter((c) => c.onRoad);
    const alive = (c) => c.mainItem && c.mainItem.id !== 'c_start_chel_1';
    // Spotlight («Киносъёмка»): на каждом запуске шара прожектор выхватывает случайного персонажа — его клетка платит ×3
    if (rules.includes('Spotlight') && e.type === 'BallStart') {
      const cs = road().filter(alive);
      this.spotlight = cs.length ? this.rng.pick(cs) : null;
      if (this.spotlight) r.log(`Прожектор: «${this.name(this.spotlight.mainItem.id)}» платит ×3 в этот запуск`, 'phase');
    }
    // RoyalRumble («Реслинг»): шар остановился — этот персонаж бьётся с соседом по треку; у кого меньше $, выбывает,
    // победитель забирает его $ навсегда
    if (rules.includes('RoyalRumble') && e.type === 'BallStop' && e.cell && alive(e.cell)) {
      const opp = r.field.relative(e.cell.coord, 'Near').map((k) => r.cells.get(k)).filter((c) => c?.onRoad && alive(c));
      if (opp.length) {
        const o = this.rng.pick(opp);
        const [win, lose] = e.cell.mainItem.moneyValue >= o.mainItem.moneyValue ? [e.cell, o] : [o, e.cell];
        const prize = Math.max(0, trunc(lose.mainItem.moneyValue));
        r.log(`Королевская битва: «${this.name(win.mainItem.id)}» побеждает «${this.name(lose.mainItem.id)}» и забирает $${prize}`, 'kill');
        win.mainItem.moneyValue += prize;
        this.defer(() => { if (lose.mainItem && alive(lose)) this.removeItemFromCell(lose); });
      }
    }
    // PlotTwist («Комиксы»): каждый круг шар меняет цвет на случайный и разворачивается
    if (rules.includes('PlotTwist') && e.type === 'LoopCompleted') {
      for (const run of r.runners) if (run.isRunning()) {
        run.tagColored = this.palette.fromType('Random', this.palette.DEFAULT);
        run.runDirection = -run.dir;
        run.startDir = run.dir; // круги считаются и после разворота
      }
      r.log('Сюжетный поворот: шар сменил цвет и направление', 'phase');
    }
    // BloodMoon («Ночь кошмаров»): каждый круг луна окрашивает случайную сторону поля в цвет шара
    if (rules.includes('BloodMoon') && e.type === 'LoopCompleted') {
      const run = r.runners.find((x) => x.isRunning()) || r.runners[0];
      const color = run?.tagColored || this.palette.fromType('Random', this.palette.DEFAULT);
      const side = this.rng.pick(['SideUp', 'SideRight', 'SideDown', 'SideLeft']);
      for (const k of r.field.relative(0, side)) { const c = r.cells.get(k); if (c?.onRoad && c.mainItem) c.setTagColored(color); }
      r.log(`Кровавая луна: ${side} окрашена в ${color?.id || 'бесцветный'}`, 'phase');
    }
    // Sacrifice («Секта»): на запуске шара случайный неверующий приносится в жертву, его $ делится между верующими навсегда
    if (rules.includes('Sacrifice') && e.type === 'BallStart') {
      const faith = road().filter((c) => alive(c) && c.mainItem.hasTag('Faith'));
      const victims = road().filter((c) => alive(c) && !c.mainItem.hasTag('Faith'));
      if (faith.length && victims.length) {
        const v = this.rng.pick(victims);
        const share = Math.max(1, Math.floor(Math.max(0, v.mainItem.moneyValue) / faith.length));
        r.log(`Жертвоприношение: «${this.name(v.mainItem.id)}» — каждому верующему +$${share}`, 'kill');
        for (const f of faith) f.mainItem.moneyValue += share;
        this.removeItemFromCell(v);
      }
    }
    // Meteor («Научная фантастика»): шар остановился — метеорит падает: клетка и её соседи по треку срабатывают дважды
    if (rules.includes('Meteor') && e.type === 'BallStop' && e.cell) {
      const hit = [e.cell, ...r.field.relative(e.cell.coord, 'Near').map((k) => r.cells.get(k)).filter((c) => c?.onRoad)];
      for (const c of hit) for (let i = 0; i < 2; i++) c.activate();
      r.log(`Метеорит: срабатывают ${hit.length} клетки ×2`, 'phase');
    }
  }
  onEventBeginning(e) {
    if (this.v24) v24ArtifactEvent(this, e);
    this.v4RoundRule(e);
    if (this.roundRules().includes('TrafficLight') && e.type === 'LoopCompleted') {
      const run = (e.participants || []).find((p) => p instanceof Runner);
      if (run) run.tagColored = this.roundRules().includes('Monochrome') ? this.palette.fromType('Random', this.palette.MONO) : this.palette.fromType('Random', this.palette.DEFAULT);
      else this.roulette.log('TrafficLight не срабатывает: у события LoopCompleted нет шара (так в игре)');
    }
  }

  houseShopCharacters() {
    const field = [...this.roulette.cells.values()].filter(cell => cell.onRoad).map(cell => cell.mainItem);
    const decks = [this.deckPacks, this.tempDeckPacks, this.handDeck].flatMap(deck => deck?.items ?? []);
    return [...field, ...decks, ...this.nextItems, this.nextItem].filter(item =>
      item?.type === 'Card' && !item.settings.isBlocked && !this.isSilhouette(item.id));
  }

  ownedChelIds() {
    const ids = new Set();
    for (const c of this.roulette.cells.values()) if (c.onRoad && c.mainItem) ids.add(c.mainItem.id);
    for (const it of this.deckPacks?.items || []) ids.add(it.id);
    return ids;
  }
  ownedChelTags() {
    const tags = new Set();
    const add = (it) => { for (const t of it.getTags()) tags.add(t); };
    for (const c of this.roulette.cells.values()) if (c.onRoad && c.mainItem) add(c.mainItem);
    for (const it of this.deckPacks?.items || []) add(it);
    return tags;
  }

  // --- подсказки магазина (check_item_suggest / get_keywords)
  getKeywords() {
    const kw = new Set();
    const AT = ['BallStop', 'LoopCompleted', 'ColorChange', 'ItemOverheated', 'ItemActivated', 'ItemPlaced', 'ItemRemoved'];
    for (const it of this.handDeck.items) {
      if (!it.settings) continue;
      for (const t of it.settings.tags) kw.add(t);
      for (const m of it.settings.mechanics) { if (AT.includes(m.activator_type)) kw.add(m.activator_type); if (m.kind === 'SetColored') kw.add('RouletteMechanincsSetColored'); }
    }
    for (const it of this.deckPacks?.items || []) {
      kw.add(it.settings.id);
      for (const t of it.settings.tags) kw.add(t);
      for (const c of it.settings.possibleColors) kw.add(c);
      for (const m of it.settings.mechanics) { if (AT.includes(m.activator_type)) kw.add(m.activator_type); if (m.kind === 'SetColored') kw.add('RouletteMechanincsSetColored'); }
    }
    return kw;
  }
  checkItemSuggest(s, kw) {
    if (!s.mechanics) return false;
    for (const m of s.mechanics) {
      if (m.kind === 'Activate' && kw.has('ItemActivated')) return true;
      if (m.kind === 'SetColored' && (kw.has('RouletteMechanincsSetColored') || kw.has('ColorChange') || kw.has(m.new_color))) return true;
      if (m.kind === 'AddItem' && (kw.has('ItemPlaced') || kw.has('ItemRemoved') || kw.has(m.target_item_id))) return true;
      if (m.kind === 'AddValue' && (kw.has(m.bonus_target_color) || kw.has(m.bonus_target_tag))) return true;
      if (m.kind === 'AddTag') { if (kw.has(m.target_item_id)) return true; for (const t of m.new_tags) if (kw.has(t)) return true; }
      for (const id of m.use_target_ids || []) if (kw.has(id)) return true;
      for (const f of ['activator_tag', 'target_tag', 'activator_color', 'target_color']) if (m[f] !== undefined && kw.has(m[f])) return true;
    }
    return false;
  }
}

Pack.prototype.replaceFromPack = function replaceFromPack(p) {
  this.clear();
  Object.assign(this, {
    id: p.id, limitMax: p.limitMax, packCost: p.packCost, itemsToTake: p.itemsToTake, itemsTaken: p.itemsTaken,
    fillSources: p.fillSources, fillCount: p.fillCount, fillItemSetCost: p.fillItemSetCost, fillItemSetCount: p.fillItemSetCount,
    fillItemSetWeight: p.fillItemSetWeight, fillUseWeights: p.fillUseWeights, fillAllowDuplicates: p.fillAllowDuplicates,
    sourceOverride: new Map(p.sourceOverride),
  });
  for (const it of p.items) { this.items.push(it); it.deck = this; this.count.set(it, p.count.get(it)); }
};

function setColor(o, c) {
  if (o instanceof Item) o.setTagColored(c);
  else o.tagColored = c;
}
function sameArr(a, b) { return a.length === b.length && a.every((x, i) => x === b[i]); }

// ---- превью комбинаций (для подсказок и бота) ---------------------------------------------------
// Что произойдёт, если выстрелить в клетку `cell` и на её место встанет `item`:
// ReplaceItem проверяется после любого изменения поля, у каждого предмета срабатывает первое выполненное правило.
// Визуализация комбо из gun2 (gun_3d.gd, «REPLACE EFFECT»): пока игрок целится в клетку трека на стройке, на копии поля
// в эту клетку ставится следующий из очереди, и для каждой клетки по порядку проверяются все правила ReplaceItem
// (check_replace_rule_fufilled с fake = true). Сработавшее правило подменяет fake-предмет клетки результатом, проверка
// продолжается уже с ним. Если сама клетка прицела не превратилась, следующий в ней не показывается.
// Возвращает Map coord → id будущего персонажа (то, что в игре мигает поверх клетки).
// Накопленные навсегда $ персонажа, которые при превращении перейдут к результату (артефакт «Наследство»):
// деньги сверх базовых минус временные прибавки «до конца крутки».
export function inheritedMoney(game, item, cell = item?.parent) {
  if (!item || !game.hasArtefact('a_inheritance')) return 0;
  const temp = (cell?.durations || []).filter((d) => d.money && d.mainItem && d.item === item).reduce((a, d) => a + d.value, 0);
  return Math.max(0, Math.trunc(item.moneyValue - temp - (item.settings.moneyValue ?? 0) - (game.professionBonusMoney?.(item) || 0)));
}

export function recipeCarryMoney(game, item, cell) {
  if (game.v24) return game.hasArtefact('a_v24_inherit') ? v24PermanentMoney(item, cell) : 0;
  return game.originalComboRules ? item?.moneyValue ?? 0 : inheritedMoney(game, item, cell);
}

export function comboFakePreview(game, aimCell) {
  const out = new Map();
  if (!aimCell || !aimCell.onRoad || game.state !== STATE.Building || !game.nextItem || game.bullets <= 0) return out;
  const r = game.roulette;
  if (game.data.meta?.engine?.shotCombos) {
    for (const x of comboPreview(game, aimCell, game.nextItem)) out.set(x.at, x.to);
    return out;
  }
  const fake = new Map();
  for (const c of r.cells.values()) fake.set(c, c.mainItem?.settings.id ?? null);
  const up = game.shootUpgradeTarget(aimCell);
  if (game.canAbsorbNextItem(aimCell)) return out;
  const next = up || game.nextItem.settings.id;
  fake.set(aimCell, next);
  const idAt = (c) => fake.get(c);
  const replaced = new Set(); // в игре fake_item показывается, только если это новый экземпляр (fake_item != main_item)
  if (up) replaced.add(aimCell);
  for (const c of r.cells.values()) {
    for (const rule of game.data.replaceItems) {
      if (fake.get(c) != null && rule.itemToReplace === fake.get(c) && r.replaceRuleFulfilled(rule, c.coord, idAt)) { fake.set(c, rule.replacementItem); replaced.add(c); }
    }
  }
  for (const c of replaced) out.set(c.coord, fake.get(c));
  return out;
}

export function previewV26ShotCombo(game, cell) {
  if (!game.v26 || game.state !== STATE.Building || !cell?.onRoad || !game.bullets || !game.canShootCell(cell)) return null;
  return simulateSnapshot(game, sim => {
    const target = sim.roulette.cells.get(cell.coord);
    if (!sim.shootField(target) || sim.comboMultiplier <= game.comboMultiplier) return null;
    return { before: game.comboMultiplier, after: sim.comboMultiplier };
  });
}

export function comboPreview(game, cell, item) {
  if (game.tutorialPlacement || !cell || !item || !cell.onRoad) return [];
  const r = game.roulette;
  const rules = game.data.replaceItems.filter((x) => x.conditionTerm === 'Near' || x.conditionTerm === 'Anywhere');
  const near = (coord) => r.field.relative(coord, 'Near').map((c) => r.cells.get(c)).filter(Boolean);
  const idAt = (c) => (c.coord === cell.coord ? item.settings.id : c.mainItem?.settings.id);
  const fulfilled = (rule, coord) => {
    const around = rule.conditionTerm === 'Anywhere' ? [...r.cells.values()] : near(coord);
    let n = 0;
    for (const cond of rule.conditionItems) {
      const need = rule.conditionNums[rule.conditionItems.indexOf(cond)] ?? rule.conditionNum;
      for (const c of around) if (idAt(c) === cond && ++n >= need) return c;
    }
    return null;
  };
  const money = (id, from = null, recipe = true) => (game.data.items[id]?.moneyValue ?? 0)
    + (recipe ? recipeCarryMoney(game, from) : inheritedMoney(game, from));
  const out = [];
  // Мерж v13: цель превращается от выстрела партнёром (shot), соседи — от появившегося (особая механика соседа)
  if (game.data.meta?.engine?.shotCombos) {
    const old = cell.mainItem;
    const res = old ? game.shotComboResult(old, item) : null;
    if (res) out.push({ at: cell.coord, from: old.settings.id, with: item.settings.id, to: res, fromMoney: old.moneyValue, toMoney: money(res, old), gain: money(res, old) - old.moneyValue, shot: true });
    const placed = res || item.settings.id;
    for (const n of near(cell.coord)) {
      if (!n.mainItem || !n.onRoad) continue;
      const rule = game.data.replaceItems.find((x) => x.itemToReplace === n.mainItem.settings.id && x.conditionItems.includes(placed));
      if (rule) out.push({ at: n.coord, from: n.mainItem.settings.id, with: placed, to: rule.replacementItem, fromMoney: n.mainItem.moneyValue, toMoney: money(rule.replacementItem, n.mainItem), gain: money(rule.replacementItem, n.mainItem) - n.mainItem.moneyValue });
    }
    return out;
  }
  // правило shootUpgrade: выстрел тем же персонажем прокачивает цель
  const up = game.shootUpgradeTarget?.(cell, item);
  if (up) {
    const old = cell.mainItem;
    return [{ at: cell.coord, from: old.settings.id, with: item.settings.id, to: up, fromMoney: old.moneyValue, toMoney: money(up, old, false), gain: money(up, old, false) - old.moneyValue, upgrade: true }];
  }
  const selfRule = rules.find((x) => x.itemToReplace === item.settings.id && fulfilled(x, cell.coord));
  if (selfRule) {
    const via = fulfilled(selfRule, cell.coord);
    out.push({ at: cell.coord, from: item.settings.id, with: idAt(via), to: selfRule.replacementItem, fromMoney: item.moneyValue, toMoney: money(selfRule.replacementItem, item), gain: money(selfRule.replacementItem, item) - item.moneyValue });
  }
  for (const n of near(cell.coord)) {
    if (!n.mainItem || !n.onRoad) continue;
    const before = rules.find((x) => x.itemToReplace === n.mainItem.settings.id && x.conditionItems.some((c) => near(n.coord).some((m) => m.coord !== cell.coord && m.mainItem?.settings.id === c)));
    if (before) continue;
    const rule = rules.find((x) => x.itemToReplace === n.mainItem.settings.id && fulfilled(x, n.coord));
    if (rule && rule.conditionItems.includes(item.settings.id)) out.push({ at: n.coord, from: n.mainItem.settings.id, with: item.settings.id, to: rule.replacementItem, fromMoney: n.mainItem.moneyValue, toMoney: money(rule.replacementItem, n.mainItem), gain: money(rule.replacementItem, n.mainItem) - n.mainItem.moneyValue });
  }
  return out;
}

// Пары соседей одного цвета, которые сработают после остановки шара (та же проверка, что в roundEndBonusActivate).
// Возвращает Map: клетка → ожидаемая прибавка от пар с её участием.
export function colorPairs(game) {
  if (!game.colorCombosEnabled()) return new Map();
  const r = game.roulette;
  const value = (c) => Math.trunc(c.mainValue) + (c.mainItem ? Math.trunc(c.mainItem.moneyValue) : 0);
  const out = new Map();
  const add = (c, v) => out.set(c, (out.get(c) || 0) + v);
  for (const cell of r.cells.values()) {
    if (!cell.isValid() || !cell.onRoad || !cell.mainItem) continue;
    const pc = cell.mainItem.settings.possibleColors;
    if (pc.length === 1 && pc[0] === 'NoColor') continue;
    for (const tc of r.field.relative(cell.coord, 'Near')) {
      const t = r.cells.get(tc);
      if (!t.mainItem || !compareColor(cell.tagColored, t.tagColored, 'Same')) continue;
      const v = value(t) + value(cell);
      add(cell, v);
      add(t, v);
    }
  }
  return out;
}

// Теги персонажей, на которые «смотрит» домик (фильтры его механик); пусто — домик общий
const FIELD_TAGS_NAMES = new Set(['corner', 'Сorner', 'Corner', 'Road', 'Build', 'ProstoChel']); // ProstoChel — Силуэт: его считают, но домик не «для» него
// Персонажи, которых домик превращает, стоя рядом как партнёр по рецепту (ReplaceItem с домиком в NeededItem)
const transformsCache = new WeakMap();
export function houseTransforms(s, data) {
  let byHouse = transformsCache.get(data);
  if (!byHouse) {
    byHouse = new Map();
    for (const r of data.replaceItems) for (const c of r.conditionItems) if (data.items[c]?.type === 'House') (byHouse.get(c) || byHouse.set(c, []).get(c)).push(r.itemToReplace);
    transformsCache.set(data, byHouse);
  }
  return byHouse.get(s.id) || [];
}
// Сосед, от которого срабатывает домик (условие активатора): ActivatorPlace = Near с тегом, либо цель-сосед с тегом
// (TargetPlace = Near, TargetTag — «Завершение круга → Дает $ соседнему Фермеру»). Пусто — домику сосед не важен.
export function houseNeighborTags(s) {
  const out = new Set();
  for (const m of s.mechanics || []) {
    if (m.activator_place === 'Near' && m.activator_tag && !FIELD_TAGS_NAMES.has(m.activator_tag)) out.add(m.activator_tag);
    if (m.target_place === 'Near' && m.target_tag && !FIELD_TAGS_NAMES.has(m.target_tag)) out.add(m.target_tag);
  }
  return [...out];
}
// «Для кого» домик: теги персонажа-соседа в условии (ActivatorPlace = Near) и теги тех, кто получает эффект
// (TargetTag). Если таких нет — тема триггера (любой персонаж с тегом на поле) и то, что домик считает (BonusTargetTag).
export function houseFitTags(s) {
  const out = new Set();
  for (const m of s.mechanics || []) {
    if (m.activator_place === 'Near' && m.activator_tag && !FIELD_TAGS_NAMES.has(m.activator_tag)) out.add(m.activator_tag);
    if (m.target_tag && !FIELD_TAGS_NAMES.has(m.target_tag)) out.add(m.target_tag);
    for (const tag of m.target_tags_any ?? []) if (!FIELD_TAGS_NAMES.has(tag)) out.add(tag);
  }
  if (out.size) return [...out];
  return houseTags(s);
}
export function houseTags(s) {
  const out = new Set();
  for (const m of s.mechanics || []) {
    for (const tag of [m.activator_tag, m.target_tag, m.bonus_target_tag, ...(m.target_tags_any ?? [])]) {
      if (tag && !FIELD_TAGS_NAMES.has(tag)) out.add(tag);
    }
  }
  return [...out];
}

// Мерж v17 (engine.mechLinks): подсказка интерфейса при наведении — на кого потенциально может сработать механика
// предмета (targets) и кто её запускает или кого она считает («за каждого … рядом») (sources), если предмет стоит на клетке
// coord (null — не на поле: артефакт, предмет в магазине или колоде). Цели выбираются теми же функциями, что и при
// срабатывании (место, тег, цвет, знак, конкретный персонаж — например, только Силуэты), кроме случайного числа целей и
// шанса; случайный цвет («Random») не учитывается — его выбор тратит генератор забега. Только клетки с предметом, своя не
// в счёт. Запуск «проходом шара по себе», «на круге», «на остановке» — без линий. item — сам предмет, если он на поле.
const LINK_CELLS = ['Road', 'NotRoad', '', 'Card', 'House', 'ItemHeat', 'HeatLimit'];
export function mechLinks(game, mechs, coord = null, item = null, placement = null) {
  const r = game.roulette, f = r.field, ic = coord ?? NOCOORD;
  const color = item?.tagColored ?? (coord != null ? r.cells.get(coord)?.mainItem?.tagColored : null) ?? null;
  // предмет-зонд: стоит (или встал бы) на клетке coord
  const probe = item?.roulette ? item : { roulette: r, game, settings: placement, tagColored: color, parent: coord != null ? r.cells.get(coord) : null, hasCoord: () => coord != null, getCoord: () => coord };
  const noRandom = (m) => {
    const x = { ...m };
    for (const k of ['target_color', 'bonus_target_color', 'activator_color']) {
      if (x[k] === 'Random' || (!color && ['Same', 'NotSame'].includes(x[k]))) x[k] = '';
    }
    return x;
  };
  const filled = (cs) => cs.filter((c) => c !== coord && r.cells.get(c)?.mainItem);
  const byTag = (cs, tag) => (tag ? cs.filter((c) => r.cells.get(c)?.hasTag(tag)) : cs);
  const byId = (cs, id) => (id ? cs.filter((c) => { const it = r.cells.get(c)?.mainItem; return it && game.upgradeRoot(it.id) === id; }) : cs);
  const byUsage = (cs, u) => (u ? filterUsage(cs, u, r) : cs);
  const byColor = (cs, col) => (col ? filterColor(cs, color, col, r) : cs);
  const cellsOf = (type, place) => {
    const t = type === 'Card' ? 'Road' : type === 'House' ? 'NotRoad' : type;
    const cs = ['ItemHeat', 'HeatLimit'].includes(t) ? f.relative(ic, 'All') : f.relative(ic, t);
    return place ? intersects(cs, f.relative(ic, place)) : cs;
  };
  const targetsOf = (m) => {
    if (!LINK_CELLS.includes(m.target_type)) return [];
    const ids = targetIdsCoords(m, r);
    switch (m.kind) {
      case 'AddValue': return mainValueTargetCoords(m, probe, ids);
      case 'Activate': return activateTargetCoords(m, probe, ids, false);
      case 'SetColored': {
        const cells = simpleTargetCoords(m, probe);
        if (!placement?.v25House) return cells;
        const newColor = m.new_color === 'Same' ? color?.id : m.new_color;
        if (game.restoreNextMonochrome && !game.palette.MONO[newColor]) return [];
        return cells.filter(c => {
          const cell = r.cells.get(c);
          return game.v25RoadCharacter(cell) && cell.tagColored?.id !== newColor;
        });
      }
      case 'AddItem': return addItemTargetCoords(m, probe, m.item_mech !== 'поставить');
      case 'AddTag': {
        let cs = simpleTargetCoords(m, probe);
        if (m.target_item_id) cs = cs.filter((c) => r.cells.get(c)?.mainItem?.id === m.target_item_id);
        if (m.target_value_usage_type) cs = cs.filter((c) => r.cells.get(c)?.mainItem?.settings.usage === m.target_value_usage_type);
        return cs;
      }
      default: return [];
    }
  };
  const targets = new Set(), sources = new Set();
  for (const m0 of mechs) {
    const m = noRandom(m0);
    for (const c of filled(targetsOf(m))) targets.add(c);
    if (m.bonus_target_type && LINK_CELLS.includes(m.bonus_target_type)) {
      for (const c of filled(byColor(byTag(cellsOf(m.bonus_target_type, m.bonus_target_place), m.bonus_target_tag), m.bonus_target_color))) sources.add(c);
    }
    if (placement && m.condition_tag) {
      for (const c of filled(byTag(f.relative(ic, m.condition_place || 'Road'), m.condition_tag))) sources.add(c);
    }
    const narrowed = m.activator_richest || m.activator_tag || m.activator_item_id || m.use_activator_ids?.length ||
      m.activator_value_usage_type || m.activator_color || (m.activator_place && m.activator_place !== 'All');
    if (['BallPass', 'ItemActivated', 'ItemRemoved', 'ItemPlaced', 'Shot'].includes(m.activator_type) && m.activator_place !== 'MyPosition' && narrowed) {
      const t = m.activator_target_type && m.activator_target_type !== 'All' ? m.activator_target_type : 'All';
      const place = m.activator_place && m.activator_place !== 'All' ? m.activator_place : '';
      const candidates = filled(byColor(byUsage(byId(byTag(cellsOf(t, place), m.activator_tag), m.activator_item_id), m.activator_value_usage_type), m.activator_color));
      for (const c of candidates) {
        if (m.activator_richest && !richestRoadCharacter(game, r.cells.get(c))) continue;
        if (!m.use_activator_ids?.length || m.use_activator_ids.includes(r.cells.get(c).mainItem.id)) sources.add(c);
      }
    }
  }
  return { targets: [...targets], sources: [...sources].filter((c) => !targets.has(c)) };
}
