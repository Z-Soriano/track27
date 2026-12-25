import test from 'node:test'
import assert from 'node:assert/strict'
import {Store} from '../store.js'
import {dateKey,monday,shift,totals,goalsAt} from '../public/core.js'
import {workouts,contributions} from '../integrations.js'
const today=dateKey(), week=monday(today)
const fresh=()=>new Store(':memory:')

test('changing several targets preserves activity and historical quotas',()=>{
  const db=fresh()
  const previous=shift(week,-7)
  for(const g of db.data.goals){
    g.start=previous
    g.changes[0].week=previous
  }
  const before=db.view()
  const targets={exercise:2,study:5.25,github:21,steps:46252}
  db.change('targets',{week,targets})
  const after=db.view()
  assert.deepEqual(after.entries,before.entries)
  assert.equal(totals(after.goals,after.entries).met,3)
  for(const goal of after.goals){
    assert.equal(goal.target,targets[goal.id])
    assert.equal(after.history.at(-1).values[goal.type].target,goal.target)
    assert.equal(after.history.at(-2).values[goal.type].target,before.history.at(-2).values[goal.type].target)
  }
  db.change('targets',{week,targets:{steps:84531}})
  assert.equal(db.view().history.at(-1).values.steps.target,84531)
  assert.equal(db.data.goals.find(g=>g.id==='steps').changes.length,2)
  assert.equal(goalsAt(db.data.goals,shift(week,7)).find(g=>g.id==='github').target,21)
  db.db.close()
})

test('invalid target edits fail as a group and cannot rewrite previous weeks',()=>{
  const db=fresh()
  const before=db.view().goals
  for(const invalid of [{steps:0},{github:2.25},{study:1.001},{unknown:5},{steps:-1}]){
    assert.throws(()=>db.change('targets',{week,targets:{exercise:10,...invalid}}))
  }
  assert.throws(()=>db.change('targets',{week:shift(week,-7),targets:{steps:50000}}))
  assert.deepEqual(db.view().goals,before)
  db.db.close()
})

test('ISO weeks and target history',()=>{
  assert.equal(monday('2027-01-03'),'2026-12-28')
  const g={start:week,changes:[{week,target:3},{week:shift(week,7),target:6}],end:shift(week,14)}
  assert.equal(goalsAt([g],week)[0].target,3)
  assert.equal(goalsAt([g],shift(week,7))[0].target,6)
  assert.equal(goalsAt([g],shift(week,14)).length,0)
  const {percent,met}=totals([{id:1,target:3},{id:2,target:5}],[{goal:1,value:8}])
  assert.deepEqual([percent,met],[50,1])
})
test('real activity replaces demo, import is idempotent and rejects bad dates',()=>{
  const db=fresh()
  assert.equal(db.view().demo,true)
  const csv='date,steps\r\n'+today+',10000'
  const steps=csv=>db.change('steps',{goal:'steps',csv})
  steps(csv);steps(csv)
  assert.equal(db.view().demo,false)
  assert.equal(db.view().entries.length,1)
  assert.throws(()=>steps(csv+'\n'+today+',100'))
  assert.throws(()=>steps(csv+'\n'+shift(today,1)+',100'))
  assert.equal(db.view().entries[0].value,10000)
  steps(csv+'0')
  assert.equal(db.view().entries[0].value,100000)
})
test('timer only accepts server elapsed minutes, saves once',()=>{
  const db=fresh()
  db.change('start',{goal:'study',title:'Reading'})
  assert.throws(()=>db.change('stop',{start:db.data.timer.start,value:10}))
  const start=db.data.timer.start-=1800000
  db.change('stop',{start})
  assert.throws(()=>db.change('stop',{start}))
  assert.equal(db.data.entries[0].value,.5)
})
test('custom goals require proof, prohibit repeats and support removal',()=>{
  const db=fresh()
  db.change('goal',{type:'custom',name:'Read',target:2,unit:'books'})
  const goal=db.view().goals.at(-1).id
  const b={goal,title:'Read',value:1,day:today}
  assert.throws(()=>db.change('photo',b))
  b.image=Buffer.concat([Buffer.from('ffd8ff','hex'),Buffer.alloc(512)]).toString('base64')
  assert.throws(()=>db.change('photo',{...b,goal:'exercise'}))
  db.change('photo',b)
  assert.throws(()=>db.change('photo',b))
  db.change('remove',{id:db.view().entries[0].id})
  assert.equal(db.view().entries.length,0)
  db.change('archive',{goal})
  assert.equal(db.view().goals.length,4)
})
test('Strava uses recorded workouts only, updates without duplicates',async t=>{
  const started=new Date(week+'T00:00:00').toISOString()
  const activity={id:11,manual:false,start_date:started,elapsed_time:900,type:'Run'}
  t.mock.method(globalThis,'fetch',async()=>Response.json([activity,activity,{...activity,id:12,manual:true}]))
  const rows=await workouts('test',week,today)
  const db=fresh()
  for(let i=0;i<2;i++)db.replaceSource(week,db.week(week)[0],rows)
  assert.deepEqual(db.view().entries.map(e=>e.id),['strava11'])
  db.replaceSource(week,db.week(week)[0],[])
  assert.equal(db.view().entries.length,0)
})
test('GitHub calendar uses authenticated viewer and filters dates',async t=>{
  const contributionDays=[week,shift(week,-1),shift(week,7)].map(date=>({date,contributionCount:4}))
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    assert.match(JSON.parse(opts.body).query,/viewer/)
    return Response.json({data:{viewer:{login:'test',contributionsCollection:{contributionCalendar:{weeks:[{contributionDays}]}}}}})
  })
  const rows=await contributions('test',week,today)
  assert.equal(rows.length,1)
  assert.equal(rows[0].value,4)
})
