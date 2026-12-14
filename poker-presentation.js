import { AudienceGun } from './audience-gun.js?v=afac59df88';
import { GptEffects } from './audience-effects.js?v=afac59df88';

// Reuses the audience pistol, red hit/fall, particles and incremental money popups.
export class PokerPresentation {
  constructor({ game, cells, sprite, hover, hand, rate }) {
    Object.assign(this, { game, cells, sprite, hover, hand, rate });
    this.abort = new AbortController();
    this.gun = new AudienceGun('assets/audience/gun/gun.gltf');
    this.gun.root.hidden = true;
    this.resize = new ResizeObserver(() => document.body.style.setProperty('--poker-toolbar-height', `${document.querySelector('.topbar').getBoundingClientRect().height}px`));
    this.resize.observe(document.querySelector('.topbar'));
    this.fx = new GptEffects({ cell: at => this.cells.get(at)?.el,
      wallet: () => document.querySelector('.quota'), changed: () => {},
      reduced: () => matchMedia('(prefers-reduced-motion: reduce)').matches, rate: rate() });
    this.pointer = [innerWidth / 2, innerHeight / 2];
    document.addEventListener('pointermove', e => { this.pointer = [e.clientX, e.clientY]; if (this.gun.root.parentElement === document.body) this.gun.aim(...this.pointer); }, { signal: this.abort.signal });
  }
  sync() {
    const g = this.game, phase = g.poker.phase;
    const active = g.state === 'Building' && (phase === 'shoot' || phase === 'hit' || (phase === 'merge' && g.poker.armed));
    const dock = document.querySelector('.poker-gun-dock');
    const mount = active ? document.body : dock;
    if (mount && this.gun.root.parentElement !== mount) { mount.append(this.gun.root); if (active) this.gun.aim(...this.pointer); }
    this.gun.root.hidden = !mount;
    if (!active && dock) this.gun.rotator.style.transform = 'rotate(-12deg)';
    this.gun.mode(active);
    const aim = active && !this.hand() && g.canShootCell(this.hover());
    this.gun.targeting(aim);
    this.fx.rate = this.rate();
    document.body.classList.toggle('poker-aim', !!aim);
    const affected = this.hover()?.bonus ? new Set(g.bonusRange(this.hover()).map(c => c.coord)) : new Set();
    for (const [coord, d] of this.cells) d.el.classList.toggle('poker-bonus-target', affected.has(coord));
  }
  async fly(event, returning = false) {
    const target = this.cells.get(event.coord)?.el, source = this.sprite(event.key);
    if (!target || !source) return;
    const queue = event.queueUid && document.querySelector(`[data-poker-queue="${event.queueUid}"]`);
    const deck = (event.fromCoord != null ? this.cells.get(event.fromCoord)?.el : event.house ? document.querySelector('#right') : queue || document.querySelector('.deck-panel'))?.getBoundingClientRect();
    if (queue) queue.classList.add('poker-queue-departing');
    const t = target.getBoundingClientRect();
    const origin = returning ? t : deck || { left: innerWidth / 2, top: innerHeight / 2, width: 56, height: 56 };
    const dest = returning ? deck || t : t;
    const size = Math.min(t.width, t.height) * .85;
    const e = document.createElement('img'); e.src = source; e.alt = ''; e.className = 'poker-flying-card';
    const x = origin.left + origin.width / 2, y = origin.top + origin.height / 2;
    const dx = dest.left + dest.width / 2 - x, dy = dest.top + dest.height / 2 - y;
    Object.assign(e.style, { left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px` });
    this.fx.layer.append(e);
    if (!returning) target.classList.add('poker-arriving');
    await this.fx.animate(e, [
      { transform: 'translate(-50%,-50%) rotate(-15deg) scale(.45)', opacity: 0 },
      { transform: `translate(calc(-50% + ${dx * .6}px),calc(-50% + ${dy * .6 - 35}px)) rotate(5deg) scale(1.15)`, opacity: 1, offset: .65 },
      { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) rotate(0) scale(${returning ? .3 : 1})`, opacity: returning ? 0 : 1 },
    ], returning ? 450 : 340);
    e.remove(); target.classList.remove('poker-arriving');
    if (queue) queue.classList.remove('poker-queue-departing');
    if (!returning && !this.fx.disposed) {
      await this.fx.animate(target.querySelector('.tile'), [{ scale: '.85', filter: 'brightness(2)' }, { scale: '1', filter: 'brightness(1)' }], 220);
    }
  }
  async hit(event) {
    const target = this.cells.get(event.coord)?.el;
    if (!target) return;
    this.gun.fire();
    const t = target.getBoundingClientRect(), victim = target.querySelector('.tile').cloneNode(true);
    victim.classList.add('poker-victim');
    Object.assign(victim.style, { left: `${t.left}px`, top: `${t.top}px`, width: `${t.width}px`, height: `${t.height}px` });
    this.fx.layer.append(victim); target.classList.add('poker-victim-hidden');
    this.fx.particles(t.left + t.width / 2, t.top + t.height / 2, true, 18);
    await this.fx.animate(victim, [
      { transform: 'translate(0,0) rotate(0)', opacity: 1, filter: 'sepia(1) saturate(6) hue-rotate(310deg)' },
      { transform: 'translate(0,0) rotate(0)', opacity: 1, filter: 'sepia(1) saturate(6) hue-rotate(310deg)', offset: .23 },
      { transform: 'translate(15px,-18px) rotate(12deg)', opacity: 1, offset: .43 },
      { transform: 'translate(35px,180px) rotate(42deg)', opacity: 0, filter: 'sepia(1) saturate(6) hue-rotate(310deg)' },
    ], 430);
    victim.remove(); target.classList.remove('poker-victim-hidden');
  }
  accept(event) {
    if(event.t==='pokerHouseMove') {void this.fly(event);return true;}
    if (event.t === 'pokerDeal' || event.t === 'pokerIncoming') { void this.fly(event); return true; }
    if (event.t === 'pokerReturn') { void this.fly(event, true); return true; }
    if (event.t === 'pokerShot') { void this.hit(event); return true; }
    if (event.t === 'swap' && event.combo) void this.fx.combo(event.coord, event.pokerCombo || 1);
    if (event.value && ['cell', 'score'].includes(event.t)) {
      void this.fx.popup(event.value, event.coord ?? event.item?.parent?.coord); return true;
    }
    return false;
  }
  dispose() {
    this.resize.disconnect();
    this.abort.abort(); this.gun.dispose(); this.fx.dispose();
    document.body.classList.remove('poker-aim');
  }
}
