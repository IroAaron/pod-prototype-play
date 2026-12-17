const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));

export function createTutorialSpotlight() {
  const layer = document.createElement('div');
  layer.className = 'tutorial-focus';
  const hole = document.createElement('div');
  hole.className = 'tutorial-hole';
  hole.setAttribute('aria-hidden', 'true');
  const finger = document.createElement('span');
  finger.className = 'tutorial-finger';
  finger.setAttribute('aria-hidden', 'true');
  layer.append(hole, finger);
  let anchor = null;
  let geometry = '';

  function show(target, boundary, host, coach) {
    let rect = target.getBoundingClientRect();
    const viewport = window.visualViewport;
    const vx = viewport?.offsetLeft ?? 0, vy = viewport?.offsetTop ?? 0;
    const vw = viewport?.width ?? document.documentElement.clientWidth;
    const vh = viewport?.height ?? document.documentElement.clientHeight;
    const clip = boundary?.getBoundingClientRect() ?? { left: vx, top: vy, right: vx + vw, bottom: vy + vh };
    const left = Math.max(vx, clip.left), top = Math.max(vy, clip.top);
    const right = Math.min(vx + vw, clip.right), bottom = Math.min(vy + vh, clip.bottom);
    const scale = clamp(1 / (viewport?.scale || 1), 1, 3);
    const margin = 8 * scale, gap = 39 * scale, fingerSize = 34 * scale;
    if (target !== anchor && (rect.top >= bottom - 24 || rect.bottom <= top + 24)) {
      target.scrollIntoView({ block: 'center', inline: 'nearest' });
      rect = target.getBoundingClientRect();
    }
    anchor = target;
    const x = Math.max(left, rect.left - 4), y = Math.max(top, rect.top - 4);
    const endX = Math.min(right, rect.right + 4), endY = Math.min(bottom, rect.bottom + 4);
    if (endX - x < 12 || endY - y < 12) return false;
    if (layer.parentElement !== host) host.append(layer);
    if (coach.parentElement !== layer) layer.append(coach);
    const width = Math.min(290 * scale, right - left - 2 * margin);
    layer.style.setProperty('--tutorial-scale', scale);
    layer.style.setProperty('--tutorial-width', width + 'px');
    const coachHeight = coach.offsetHeight;
    const above = bottom - endY < gap + coachHeight && y - top > bottom - endY;
    const center = (x + endX) / 2;
    const coachX = clamp(center - coach.offsetWidth / 2, left + margin, right - margin - coach.offsetWidth);
    const coachY = clamp(above ? y - gap - coachHeight : endY + gap, top + margin, bottom - margin - coachHeight);
    const fingerY = clamp(above ? y - fingerSize : endY, top, bottom - fingerSize);
    const next = [x, y, endX, endY, center, coachX, coachY, fingerY, above].join('|');
    if (geometry !== next) {
      geometry = next;
      layer.toggleAttribute('data-above', above);
      Object.assign(hole.style, { left: x + 'px', top: y + 'px', width: endX - x + 'px', height: endY - y + 'px' });
      Object.assign(finger.style, { left: center + 'px', top: fingerY + 'px' });
      Object.assign(coach.style, { left: coachX + 'px', top: coachY + 'px' });
    }
    return true;
  }

  function hide(resetAnchor = true) {
    if (resetAnchor) anchor = null;
    geometry = '';
    layer.remove();
  }
  return { show, hide };
}
