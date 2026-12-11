// Each event replaces the ordinary pair with its own opportunity and obstacle.
// Goals still use the same short, visible local window; rewards affect all seats.
export const POKER_SPECIAL_BONUSES = Object.freeze({
  Marathon:[
    {id:'tailwind',name:'Попутный ветер',pos:true,test:'tags',tags:['Sport'],need:2,goal:'2 спортсмена',stat:'distance',art:'cheer'},
    {id:'cramp',name:'Судорога',pos:false,test:'filled',need:3,goal:'Заполните 3 места зрителями',stat:'distance',art:'cramp'},
  ],
  Monochrome:[
    {id:'alibi',name:'Алиби',pos:true,test:'color',need:3,goal:'3 зрителя на клетках одного цвета',stat:'money',art:'alibi'},
    {id:'interrogation',name:'Допрос',pos:false,test:'different',need:3,goal:'Поставьте 3 разные профессии',stat:'money',art:'interrogation'},
  ],
  WildWest:[
    {id:'bounty',name:'Награда за голову',pos:true,test:'tags',tags:['Criminal','Police','Military'],need:2,goal:'2 зрителя: преступники, полиция или военные',stat:'money',art:'bounty'},
    {id:'ambush',name:'Засада',pos:false,test:'filled',need:3,goal:'Заполните 3 места зрителями',stat:'money',art:'ambush'},
  ],
  Spotlight:[
    {id:'ovation',name:'Овации',pos:true,test:'tags',tags:['Art','Show business'],need:2,goal:'2 зрителя: искусство или шоу-бизнес',stat:'money',art:'stage'},
    {id:'retake',name:'Пересъёмка',pos:false,test:'different',need:3,goal:'Поставьте 3 разные профессии',stat:'distance',art:'retake'},
  ],
  RoyalRumble:[
    {id:'secondwind',name:'Второе дыхание',pos:true,test:'tags',tags:['Sport'],need:2,goal:'2 спортсмена',stat:'money',art:'secondwind'},
    {id:'clinch',name:'Клинч',pos:false,test:'tier',tier:2,need:2,goal:'Поставьте 2 зрителей T2 или выше',stat:'distance',art:'cramp'},
  ],
  PlotTwist:[
    {id:'hero',name:'Выход героя',pos:true,test:'tier',tier:3,need:1,goal:'Зритель T3 или выше',stat:'money',art:'hero'},
    {id:'crisis',name:'Кризис сюжета',pos:false,test:'different',need:3,goal:'Поставьте 3 разные профессии',stat:'money',art:'jinx'},
  ],
  BloodMoon:[
    {id:'dawn',name:'До рассвета',pos:true,test:'filled',need:3,goal:'Заполните 3 места зрителями',stat:'money',art:'dawn'},
    {id:'fear',name:'Паника',pos:false,test:'tier',tier:3,need:1,goal:'Поставьте зрителя T3 или выше',stat:'money',art:'fear'},
  ],
  Sacrifice:[
    {id:'blessing',name:'Благословение',pos:true,test:'tags',tags:['Faith'],need:2,goal:'2 зрителя с тегом «Вера»',stat:'money',art:'blessing'},
    {id:'curse',name:'Проклятие',pos:false,test:'different',need:3,goal:'Поставьте 3 разные профессии',stat:'distance',art:'curse'},
  ],
  Meteor:[
    {id:'warp',name:'Варп-разгон',pos:true,test:'tags',tags:['Science','Driver'],need:2,goal:'2 зрителя: наука или водители',stat:'distance',art:'cheer'},
    {id:'radiation',name:'Радиация',pos:false,test:'tier',tier:3,need:1,goal:'Поставьте зрителя T3 или выше',stat:'money',art:'radiation'},
  ],
});
export const pokerSpecialPair=game=>game.roundRules().map(rule=>POKER_SPECIAL_BONUSES[rule]).find(Boolean);
export function pokerSpecialDefinition(kind,pool) {
  const b=Object.values(POKER_SPECIAL_BONUSES).flat().find(b=>`event_${b.id}`===kind);if(!b)return null;
  const rate=(b.pos?(b.stat==='distance'?[8,10,12,15,18,20]:[10,12,15,18,20,25]):[5,6,8,10,12,15])[pool];
  const sign=b.pos?'+':'−',value=1+(b.pos?rate:-rate)/100;
  return {...b,range:3,pool,[b.stat]:value,icon:`${sign}${rate}%`,reward:b.stat==='money'?`Доход всех зрителей ${sign}${rate}%`:`Шар проходит на ${rate}% ${b.pos?'дальше':'меньше'}`};
}
