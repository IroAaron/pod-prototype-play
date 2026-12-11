import { MONEY_TIERS, moneyProfile, moneyFrames } from './audience-money.js?v=6bf975576b';

// Presentation only. Score appears with its popup; the summary waits for FX.
export class GptEffects {
  constructor({ cell, wallet, changed, reduced, rate = 1, moneyTiers = MONEY_TIERS, scoreFlights = false }) {
    Object.assign(this, { cell, wallet, changed, reduced, rate, moneyTiers, scoreFlights });
    this.layer = document.createElement('div');
    this.layer.className = 'gpt-effects';
    this.layer.setAttribute('aria-hidden', 'true');
    document.body.append(this.layer);
    this.timers = new Set(); this.animations = new Set();
    this.displayed = 0; this.accounted = 0; this.pending = 0; this.round = null;
  }
  later(ms, fn) {
    const id = setTimeout(() => { this.timers.delete(id); if (!this.disposed) fn(); }, ms / this.rate);
    this.timers.add(id); return id;
  }
  node(cls, text = '') {
    const e = document.createElement('div'); e.className = cls; e.textContent = text;
    this.layer.append(e); return e;
  }
  point(at) {
    const r = this.cell(at)?.getBoundingClientRect() || this.wallet()?.getBoundingClientRect();
    return r ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, innerHeight / 2];
  }
  async animate(e, frames, ms, easing = 'cubic-bezier(.2,.75,.25,1)') {
    if (this.disposed) return;
    const a = e.animate(frames, { duration: (this.reduced() ? Math.min(ms, 90) : ms) / this.rate, easing, fill: 'forwards' });
    this.animations.add(a);
    try { await a.finished; } catch { /* a new run cancels old effects */ }
    this.animations.delete(a);
  }
  dispose() {
    this.disposed = true;
    for (const t of this.timers) clearTimeout(t);
    for (const a of this.animations) a.cancel();
    this.layer.remove();
  }
  // Sum the full event stream, not the capped decorative FX batch. Color-bonus
  // summaries repeat cell payouts and must never be counted a second time.
  accept(round, actual, events) {
    const payments = events.filter(e => e.value && (this.scoreFlights
      ? e.t === 'v24Payout' : ['cell', 'score', 'comboReward'].includes(e.t)));
    const total = payments.reduce((s, e) => s + e.value, 0);
    if (this.round !== round) {
      this.round = round; this.displayed = actual - total; this.accounted = this.displayed;
      this.pending = 0; this.celebrated = false; this.changed();
    }
    const other = actual - this.accounted - total;
    this.accounted = actual;
    if (this.scoreFlights) {
      if (other) this.credit(other, round);
      for (const e of payments) void this.flyPayment(e, round);
    } else {
      if (other) this.pay(other, null);
      for (const e of payments) if (e.t !== 'comboReward') this.pay(e.value, e.coord ?? e.item?.parent?.coord);
    }
  }
  credit(value, round) {
    if (this.disposed || this.round !== round) return;
    this.displayed += value; this.changed();
    const w = this.wallet();
    if (w) this.animate(w, [{ transform: 'scale(1)' }, { transform: 'scale(1.055)', offset: .35 }, { transform: 'scale(1)' }], 280);
  }
  async pay(value, at) {
    if (!value || this.disposed) return;
    const round = this.round; this.pending++;
    const popup = this.popup(value, at);
    this.credit(value, round);
    await popup;
    if (!this.disposed && this.round === round) { this.pending = Math.max(0, this.pending - 1); this.changed(); }
  }
  async popup(value, at, origin) {
    if (!value || this.disposed) return;
    const [x, y] = origin || this.point(at), profile = moneyProfile(value, this.moneyTiers);
    const e = this.node(`gpt-money ${value < 0 ? 'negative' : ''}`, `${value < 0 ? '−' : '+'}${Math.abs(value).toLocaleString('ru-RU')}$`);
    e.dataset.moneyTier = profile.min;
    Object.assign(e.style, { left: `${x}px`, top: `${y}px`, fontSize: `${profile.size}px`, color: profile.color });
    e.style.setProperty('--money-glow', profile.color);
    await this.animate(e, moneyFrames(profile), profile.duration);
    e.remove();
  }
  async flyPayment({ base, factor, value, coord }, round) {
    if (this.disposed || this.round !== round) return;
    if (this.reduced() || !this.cell(coord) || !this.wallet()) {
      this.credit(value, round);
      return;
    }
    this.pending++;
    const [x, y] = this.point(coord);
    const profile = moneyProfile(value, this.moneyTiers);
    const money = amount => `${amount < 0 ? '−' : '+'}$${Math.abs(amount).toLocaleString('ru-RU')}`;
    const e = this.node(`gpt-money gpt-money-flight${value < 0 ? ' negative' : ''}`, money(base));
    const multiplier = document.createElement('span');
    multiplier.className = 'gpt-money-multiplier';
    multiplier.textContent = ' ×' + factor.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
    e.append(multiplier);
    Object.assign(e.style, { left: `${x}px`, top: `${y}px`, fontSize: `${profile.size}px` });

    const rise = 125, hold = 65;
    const intro = moneyFrames({ ...profile, riseMs: rise, holdMs: hold, duration: rise + hold }).slice(0, 4);
    await this.animate(e, intro, rise + hold);
    const target = this.wallet()?.getBoundingClientRect();
    if (target && !this.disposed && this.round === round) {
      // Keep the expression anchored where it popped, then carry the credited amount to the score.
      e.textContent = money(value);
      const dx = target.left + target.width / 2 - x;
      const dy = target.top + target.height / 2 - y;
      await this.animate(e, [
        { transform: intro.at(-1).transform, opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) translate(-50%,-50%) scale(.36)`, opacity: .85 },
      ], 170, 'cubic-bezier(.45,.15,.9,.5)');
    }
    e.remove();
    if (!this.disposed && this.round === round) {
      this.pending--;
      this.credit(value, round);
    }
  }
  async bills(value, at, origin) {
    return this.pay(value, at);
  }
  async combo(at, index, reward = 0) {
    const [x, y] = this.point(at), e = this.node('gpt-combo', `КОМБО X${index}`);
    Object.assign(e.style, { left: `${x}px`, top: `${y - 30}px` });
    await this.animate(e, [
      { transform: 'translate(-50%,-20%) rotate(-14deg) scale(.25)', opacity: 0 },
      { transform: 'translate(-50%,-80%) rotate(-8deg) scale(1.2)', opacity: 1, offset: .3 },
      { transform: 'translate(-50%,-105%) rotate(-7deg) scale(1)', opacity: 1 },
    ], 380);
    if (this.disposed) return;
    await this.animate(e, [
      { transform: 'translate(-50%,-105%) rotate(-7deg) scale(1)', opacity: 1 },
      { transform: 'translate(-50%,-105%) rotate(-7deg) scale(1)', opacity: 1 },
    ], 100);
    if (this.disposed) return;
    if (reward) {
      e.textContent = `+${reward}$!`; e.classList.add('reward');
      await this.animate(e, [{ transform: 'translate(-50%,-105%) rotate(-7deg) scale(1.3)' }, { transform: 'translate(-50%,-125%) rotate(-5deg) scale(1)' }], 330);
      const flight = this.bills(reward, at, [x, y - 65]);
      await this.animate(e, [{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%,-170%) rotate(-5deg) scale(.7)' }], 300);
      e.remove(); await flight;
    } else {
      await this.animate(e, [{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%,-170%) rotate(-7deg) scale(.85)' }], 480);
      e.remove();
    }
  }
  particles(x, y, blood = false, count = 20) {
    if (this.reduced()) return;
    for (let i = 0; i < count; i++) {
      const e = this.node(blood ? 'gpt-blood' : 'gpt-confetti');
      e.style.left = `${x}px`; e.style.top = `${y}px`;
      if (!blood) e.style.background = ['#ffe37e', '#54f4b2', '#fff', '#9ba8ff'][i % 4];
      const a = Math.random() * Math.PI * 2, r = (blood ? 60 : 170) * (.45 + Math.random());
      this.animate(e, [{ opacity: 1, transform: 'translate(-50%,-50%) scale(1.3)' }, { opacity: 0, transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r + (blood ? 80 : 170)}px) rotate(${Math.random() * 600}deg) scale(.4)` }], 650 + Math.random() * 450).then(() => e.remove());
    }
  }
  celebrate(quota, earned = this.displayed) {
    if (this.celebrated || !(quota > 0 && earned >= quota)) return;
    this.celebrated = true;
    const w = this.wallet(), r = w?.getBoundingClientRect();
    if (!r) return;
    w.classList.add('gpt-quota-cleared');
    this.particles(r.left + r.width / 2, r.top + r.height / 2, false, 65);
    const e = this.node('gpt-quota-toast', 'КВОТА ЗАКРЫТА!');
    e.style.left = `${r.left + r.width / 2}px`; e.style.top = `${r.bottom + 20}px`;
    this.animate(e, [{ opacity: 0, transform: 'translate(-50%,0) scale(.6)' }, { opacity: 1, transform: 'translate(-50%,-15px) scale(1.08)', offset: .2 }, { opacity: 0, transform: 'translate(-50%,-55px) scale(1)' }], 1800).then(() => e.remove());
  }
  async shot(at, from, src) {
    const target = this.cell(at), r = target.getBoundingClientRect();
    const [x, y] = this.point(at);
    const victim = target.querySelector('.tile').cloneNode(true);
    victim.querySelectorAll('.fake,.swapbadge,.hintbadge').forEach((n) => n.remove());
    victim.classList.add('gpt-victim'); this.layer.append(victim);
    Object.assign(victim.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    target.classList.add('incoming'); this.particles(x, y, true, 18);
    await this.animate(victim, [
      { transform: 'translate(0,0) rotate(0deg)', opacity: 1, filter: 'sepia(1) saturate(6) hue-rotate(310deg)' },
      // Let the red impact register before the victim starts falling.
      { transform: 'translate(0,0) rotate(0deg)', opacity: 1, filter: 'sepia(1) saturate(6) hue-rotate(310deg)', offset: 100 / 430 },
      { transform: 'translate(15px,-18px) rotate(12deg)', opacity: 1, offset: 182.5 / 430 },
      { transform: 'translate(35px,180px) rotate(42deg)', opacity: 0, filter: 'sepia(1) saturate(6) hue-rotate(310deg)' },
    ], 430);
    victim.remove();
    if (this.disposed) return;
    const img = document.createElement('img'); img.className = 'gpt-projectile'; img.src = src || ''; this.layer.append(img);
    const start = from || r;
    Object.assign(img.style, { left: `${start.left}px`, top: `${start.top}px`, width: `${start.width}px`, height: `${start.height}px` });
    const dx = x - start.left - start.width / 2, dy = y - start.top - start.height / 2;
    await this.animate(img, [
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * .5}px,${dy * .5 - 65}px) scale(1.1)`, offset: .5 },
      { transform: `translate(${dx}px,${dy}px) scale(${r.width * .8 / start.width})`, opacity: 1 },
    ], 420);
    img.remove();
  }
}
