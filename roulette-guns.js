// Ноль — смертельный патрон. Витрина показывает состав, но не порядок выстрелов.
export const rouletteGuns = [
  { id: 'ball', legend: 'Дальность шара, кл.', title: 'Шар', ammo: [4, 6, 8, 10, 14, 0], benefit: n => '+' + n + ' кл.', risk: 'Уничтожение шара' },
  { id: 'card', legend: 'Доход чела', title: 'Чел', ammo: [2, 2, 3, 5, 0, 0], benefit: n => 'Доход ×' + n, risk: 'Гибель чела', aim: 'Выбери чела' },
  { id: 'combo', legend: 'Множитель комбо', title: 'Комбо', ammo: [1, 2, 3, 0, 0, 0], benefit: n => '+' + n + ' к комбо', risk: 'Сброс до ×1' },
  { id: 'house', legend: 'Уровень домика', title: 'Домик', ammo: [1, 1, 2, 2, 0, 0], benefit: n => '+' + n + ' ур.', risk: 'Снос домика', aim: 'Выбери домик' },
];

export function nextGun(boss) {
  const spec = boss.draw.pop();
  return { ...spec, capacity: spec.ammo.length, ammo: [...spec.ammo], spent: [], result: boss.gun?.lost ? 'Шар уничтожен. Крутка пропущена.' : '' };
}
