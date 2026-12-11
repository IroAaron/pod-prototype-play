// Visual impact only: these thresholds never affect the score.
export const MONEY_TIERS = [
  { min: 1, color: '#91ffc7', size: 24, holdMs: 180, riseMs: 150, fadeMs: 280, peak: 1.12 },
  { min: 10, color: '#86eaff', size: 32, holdMs: 300, riseMs: 160, fadeMs: 300, peak: 1.18 },
  { min: 100, color: '#ffe17b', size: 44, holdMs: 520, riseMs: 180, fadeMs: 340, peak: 1.24 },
  { min: 1000, color: '#f5b1ff', size: 60, holdMs: 800, riseMs: 220, fadeMs: 400, peak: 1.32 },
];

export function moneyProfile(value, tiers = MONEY_TIERS) {
  const amount = Math.abs(value);
  const tier = [...tiers].reverse().find(t => amount >= t.min) || tiers[0];
  return { ...tier, color: value < 0 ? '#ff7f91' : tier.color, duration: tier.riseMs + tier.holdMs + tier.fadeMs };
}

export function moneyFrames(profile) {
  const { riseMs, holdMs, duration, peak } = profile;
  return [
    { transform: 'translate(-50%,-15%) rotate(-5deg) scale(.35)', opacity: 0 },
    { transform: `translate(-50%,-85%) rotate(-5deg) scale(${peak})`, opacity: 1, offset: riseMs * .65 / duration },
    { transform: 'translate(-50%,-100%) rotate(-4deg) scale(1)', opacity: 1, offset: riseMs / duration },
    { transform: 'translate(-50%,-100%) rotate(-4deg) scale(1)', opacity: 1, offset: (riseMs + holdMs) / duration },
    { transform: 'translate(-50%,-170%) rotate(-3deg) scale(.85)', opacity: 0 },
  ];
}
