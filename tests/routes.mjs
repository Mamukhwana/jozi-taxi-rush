import assert from 'node:assert/strict'
import {edges,stops,angle,dist,route,instructions,freshTaxi} from '../dist/roads.js'
for (const e of edges) {
  const p={x:(e.a.x+e.b.x)*.5,z:(e.a.z+e.b.z)*.5,yaw:angle(e.a,e.b)}
  for (const dest of stops) {
    const r=route(p,dest)
    assert.ok(r&&r.pts.length>=2&&Number.isFinite(r.len))
    assert.ok(dist(r.pts.at(-1),dest)<.1)
    const hint=instructions(p,r)
    assert.ok(Number.isFinite(hint.d))
  }
}
for(let x=460;x<554;x+=.5){
  const p={...freshTaxi(),x}
  const r=route(p,stops[0])
  assert.equal(instructions(p,r).action,'stop')
}
console.log(edges.length*stops.length,'valid road and stop combinations')
