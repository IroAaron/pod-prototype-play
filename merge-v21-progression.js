// Longer profession branches use existing characters; no time locks on recipes.
export function configureMergeProgression(data, recipes, resolve) {
  const changes = [
    ['Судья', 'Продажный коп', 'Адвокат'],
    ['Судья', 'Старик', 'Адвокат'],
    ['Миллиардер', 'Судья', 'Меценат'],
    ['Крестный отец', 'Миллиардер', 'Рейдер'],
    ['Киллер', 'Крестный отец', 'Робот'],
    ['Суперзлодей', 'Киллер', 'Космонавт'],
    ['Космонавт', 'Пилот', 'Робот'],
    ['Супергерой', 'Космонавт', 'Каратист'],
  ];
  for (const [result, source, partner] of changes) {
    const match = recipes.filter(r => r.to === resolve(result));
    const r = match.find(r => r.from === resolve(source)) || match[0];
    Object.assign(r, { source, partner, from: resolve(source), with: resolve(partner), progression: true });
  }
  recipes.push({ row: 'progression_hero', source:'Космонавт', partner:'Меценат', result:'Супергерой', from:resolve('Космонавт'),with:resolve('Меценат'),to:resolve('Супергерой'), approved:true,progression:true });
  recipes.push({ row: 'progression_robot', source:'Ученый', partner:'Сумасшедший', result:'Робот', from:resolve('Ученый'),with:resolve('Сумасшедший'),to:resolve('Робот'), approved:true,progression:true });
  recipes.push({ row: 'progression_raider', source:'Гангстер', partner:'Маньяк', result:'Рейдер', from:resolve('Гангстер'),with:resolve('Маньяк'),to:resolve('Рейдер'), approved:true,progression:true });
  // Compute the shortest legal construction depth, considering both ingredients
  // and alternative recipes. A source cannot bypass its construction in packs.
  const outputs=new Set(recipes.map(r=>r.to));
  const depth=Object.fromEntries(Object.values(data.items).filter(s=>s.type==='Card').map(s=>[s.id,outputs.has(s.id)?Infinity:0]));
  for(let pass=0;pass<recipes.length;pass++)for(const r of recipes)depth[r.to]=Math.min(depth[r.to],1+Math.max(depth[r.from],depth[r.with]));
  for(const r of recipes) {
    if(!Number.isFinite(depth[r.to]))throw new Error(`Unreachable V21 progression: ${r.result}`);
    r.level=depth[r.to];
  }
  return depth;
}
