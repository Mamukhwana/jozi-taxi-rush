// In-game calendar. The earnings ledger and leaderboard keep South African time.
export function season(trips,cleared=0){
  const quarter=Math.floor(trips/200)
  const day=Math.floor(trips*90/200)
  return {quarter,month:1+Math.floor(day/30),day:1+day%30,
    next:(quarter+1)*200-trips,due:quarter>cleared}
}
export function picket(game,dt){
  if(!game.strike||game.strike.checked||game.walker||game.washing||game.towing)return
  const {p,target:t}=game
  const parked=Math.abs(p.x-t.x)<12&&Math.abs(p.z-t.z)<4.2&&Math.abs(p.v)<.9
  game.strike.wait=parked?(game.strike.wait||0)+dt:0
  if(game.strike.wait>=4){
    game.strike.checked=true
    game.events.push({name:'strikeEnd'})
  }
}
