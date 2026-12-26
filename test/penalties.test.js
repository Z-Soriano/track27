import test from 'node:test'
import assert from 'node:assert/strict'
import {Store} from '../store.js'
import {monday,dateKey,shift} from '../public/core.js'

const week=monday(dateKey())
const previous=shift(week,-7)

test('penalties start off, reject demo, stale and invalid edits, and persist in cents',t=>{
  const db=new Store(':memory:')
  t.after(()=>db.db.close())
  const set=cents=>db.change('penalty',{week,cents})
  assert.deepEqual(db.view().penalties,{rateCents:0,totalCents:0,weeks:[]})
  assert.throws(()=>set(100),/Start tracking/)
  db.change('clear-demo',{})
  assert.throws(()=>db.change('penalty',{week:previous,cents:50}),/Refresh/)
  for(const cents of [-1,0.1,null,'40',100000001])assert.throws(()=>set(cents))
  set(250)
  set(29)
  const saved=JSON.parse(db.db.prepare('SELECT json FROM state WHERE id=1').get().json)
  assert.deepEqual(saved.penaltyRates,[{week,cents:29}])
  assert.deepEqual(db.view().penalties,{rateCents:29,totalCents:0,weeks:[]})
})

test('closed weeks use their own rates, active goals and quotas, even outside trend history',t=>{
  const db=new Store(':memory:')
  t.after(()=>db.db.close())
  const first=shift(week,-98),second=shift(first,7)
  db.data.goals=[
    {id:'a',type:'custom',start:shift(first,-7),end:previous,changes:[
      {week:first,name:'Books',target:1,unit:'books'},
      {week:second,name:'Reading',target:2,unit:'books'}]},
    {id:'b',type:'study',start:second,changes:[{week:second,name:'Study',target:1,unit:'hours'}]}
  ]
  db.data.entries=[{goal:'a',day:shift(first,6),value:1},{goal:'a',day:second,value:1},
    {goal:'b',day:previous,value:1,demo:true},{goal:'b',day:week,value:1}]
  db.data.penaltyRates=[{week:first,cents:29},{week:shift(second,7),cents:0},{week:previous,cents:101}]
  assert.equal(db.view().penalties.totalCents,0)
  db.change('clear-demo',{})
  db.change('penalty',{week,cents:0})
  const result=db.view().penalties
  assert.equal(result.totalCents,159)
  assert.equal(result.rateCents,0)
  assert.deepEqual(result.weeks.map(row=>[row.week,row.missed.map(g=>g.name)]),
    [[previous,['Study']],[second,['Reading','Study']]])
  assert.deepEqual(db.view(first).penalties,result)
})

test('late imports, replacements and removals recalculate once per missed goal',t=>{
  const db=new Store(':memory:')
  t.after(()=>db.db.close())
  const steps=db.data.goals.find(g=>g.type==='steps')
  steps.start=steps.changes[0].week=previous
  db.data.penaltyRates=[{week:previous,cents:500}]
  db.change('clear-demo',{})
  const total=()=>db.view().penalties.totalCents
  assert.equal(total(),500)
  const upload=value=>db.change('steps',{goal:steps.id,csv:'date,steps\n'+previous+','+value})
  upload(69999)
  assert.equal(total(),500)
  upload(70000)
  assert.equal(total(),0)
  db.change('remove',{id:db.data.entries[0].id})
  assert.equal(total(),500)
  assert.equal(total(),500)
})
