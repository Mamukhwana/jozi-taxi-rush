import assert from 'node:assert/strict'
import {activity,activityControl} from '../dist/activity.js'
const data={key:crypto.randomUUID(),nickname:'Secret',business:'Private'},v=[]
const client=activity(data,async(k,p)=>v.push({k,p}))
const game={time:0,hits:0,streetTotal:0,p:{kind:'siyaya',x:1123,z:1234}}
client.flush(game);client.update(game)
assert.equal(v.length,0)
assert.ok(!activityControl(data).includes('checked'))
data.sharePlay=true
client.flush(game)
game.time=37;game.streetTotal++;game.hits++
client.update(game)
assert.equal(v.length,1)
game.time=40
client.update(game)
client.flush(game,'paused');client.flush(game,'paused')
client.flush(game)
assert.equal(v.length,4)
assert.equal(v[1].p.street,1);assert.equal(v[1].p.crashes,1)
assert.equal(v[2].p.mode,'paused');assert.equal(v[3].p.seconds,40)
assert.equal(v[3].p.session,v[0].p.session)
assert.deepEqual(Object.keys(v[1].p).sort(),['key','session','seq','seconds','mode','model','street','crashes'].sort())
data.sharePlay=false;client.reset()
game.time=250;game.hits++
client.update(game);client.flush(game)
assert.equal(v.length,4)
data.sharePlay=true;client.flush(game)
assert.equal(v[4].p.seconds,0);assert.equal(v[4].p.crashes,0)
assert.notEqual(v[4].p.session,v[0].p.session)
console.log('Optional play stats, pause, thirty-day notice, whitelisted fields and opt-out passed.')
