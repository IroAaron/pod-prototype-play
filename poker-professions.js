// Permanent house upgrades belong to a profession, not to one temporary spectator.
const change = (value, amount, usage) => Math.trunc(
  usage === 'multiplication' ? value * amount : usage === 'division' ? value / amount :
  usage === 'subtraction' ? value - amount : usage === 'setter' ? amount : value + amount);

export class ProfessionBonuses {
  constructor(game) { this.game = game; this.byProfession = new Map(); }
  spectators() {
    const g = this.game;
    return [...new Set([
      ...g.spectatorPools().flatMap(d => d.items), g.nextItem, ...g.nextItems,
      ...[...g.roulette.cells.values()].filter(c => c.onRoad).map(c => c.mainItem),
    ].filter(it => it?.type === 'Card' && !g.isSilhouette(it.id)))];
  }
  matches(it, house, m) {
    const root = this.game.upgradeRoot(it.id);
    if (m.target_item_id && root !== this.game.upgradeRoot(m.target_item_id)) return false;
    if (m.use_target_ids?.length && !m.use_target_ids.some(id => this.game.upgradeRoot(id) === root)) return false;
    if (m.target_tag && !it.hasTag(m.target_tag)) return false;
    if (m.target_value_usage_type && it.settings.usage !== m.target_value_usage_type) return false;
    const color = m.target_color, own = house.tagColored?.id, target = it.tagColored?.id;
    if (color === 'Same' && own !== target || color === 'NotSame' && own === target) return false;
    if (color && !['Any', 'Same', 'NotSame', 'Random'].includes(color) && color !== target) return false;
    return m.kind !== 'AddValue' || m.target_value_type === 'MoneyValue' || it.mainValueEnabled;
  }
  apply(it, from = null) {
    if (it?.type !== 'Card') return 0;
    const root = this.game.upgradeRoot(it.id), ops = this.byProfession.get(root) || [];
    let applied = it.pokerProfessionApplied?.root === root ? it.pokerProfessionApplied.count : 0;
    let money = 0;
    for (const op of ops.slice(applied)) {
      if (op.kind === 'tags') {
        const added = op.tags.filter(t => !it.tags.includes(t));
        const gained = added.filter(t => !it.hasTag(t));
        it.tags.push(...added);
        if (from && gained.length && it.parent) this.game.roulette.fx({ t: 'tag', from, coord: it.parent.coord, item: it, tags: gained });
      } else {
        const key = op.money ? 'moneyValue' : 'mainValue', before = it[key];
        it[key] = change(before, op.amount, op.usage);
        const delta = it[key] - before;
        if (op.money) { money += delta; it.pokerProfessionMoney = (it.pokerProfessionMoney || 0) + delta; }
        if (from && delta && it.parent) this.game.roulette.fx({ t: 'buff', from, coord: it.parent.coord, value: delta, money: op.money });
      }
    }
    it.pokerProfessionApplied = { root, count: ops.length };
    return money;
  }
  grant(house, m, effect) {
    const all = this.spectators();
    const roots = new Set(all.filter(it => this.matches(it, house, m)).map(it => this.game.upgradeRoot(it.id)));
    for (const root of roots) {
      const ops = this.byProfession.get(root) || [];
      if (effect.kind === 'tags' && effect.tags.every(t => ops.some(op => op.kind === 'tags' && op.tags.includes(t)))) continue;
      ops.push(effect); this.byProfession.set(root, ops);
    }
    let money = 0;
    for (const it of all) {
      const onField = !!it.parent;
      const delta = this.apply(it, onField ? house : null);
      if (onField) money += delta;
    }
    house.successAdd += money;
    if (money) this.game.onMechStat?.(house, 'money', money, m);
    this.game.roulette.log(`«${this.game.name(house.id)}»: усилено профессий ${roots.size}`, 'buff');
    return true;
  }
}
