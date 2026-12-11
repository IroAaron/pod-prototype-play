// Pure geometry shared by the model, muzzle flash and laser.
export function gunAim(target, pivot, muzzleOffset) {
  const direction = Math.atan2(target.y - pivot.y, target.x - pivot.x);
  const angle = direction - Math.atan2(muzzleOffset.y, muzzleOffset.x);
  const c = Math.cos(angle), s = Math.sin(angle);
  return { angle: angle * 180 / Math.PI, muzzle: { x: pivot.x + muzzleOffset.x * c - muzzleOffset.y * s, y: pivot.y + muzzleOffset.x * s + muzzleOffset.y * c } };
}
