const root=id=>id.replace(/_[123]$/,'_1');

// A proof of a connection, not just a tag match. A bridge has exactly two
// recipes and names the missing ingredient. Nothing implies it is already owned.
export function pokerSynergies(game,settings) {
  if(settings.type!=='Card'||!game.data.pokerRecipes)return [];
  const candidate=root(settings.id),own=new Set(game.deckPacks.items.map(it=>root(it.id)));
  const recipes=game.data.pokerRecipes,out=[],seen=new Set();
  const add=(path,leaves)=>{
    if(!leaves.includes(candidate)||!leaves.some(k=>k!==candidate&&own.has(k)))return;
    const missing=[...new Set(leaves.filter(k=>k!==candidate&&!own.has(k)))];
    if(missing.length>1)return;
    const key=path.map(r=>`${r.a}:${r.b}:${r.z}`).join('|');if(seen.has(key))return;seen.add(key);
    out.push({path,missing,owned:[...new Set(leaves.filter(k=>k!==candidate&&own.has(k)))],rank:missing.length*10+path.length});
  };
  for(const r of recipes) {
    add([r],[r.a,r.b]);
    for(const second of recipes) {
      if(second.a===r.z)add([r,second],[r.a,r.b,second.b]);
      if(second.b===r.z)add([r,second],[r.a,r.b,second.a]);
    }
  }
  return out.sort((a,b)=>a.rank-b.rank||(game.data.items[b.path.at(-1).z]?.pokerTier||0)-(game.data.items[a.path.at(-1).z]?.pokerTier||0)).slice(0,3);
}
