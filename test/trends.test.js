import test from 'node:test'
import assert from 'node:assert/strict'
import {dailyHistory,weeklyHistory,examples,types,trackedTypes,totals} from '../public/core.js'
import {chartSeries} from '../public/trends.js'
import {Store} from '../store.js'

test('daily chart builds four cumulative lines through the last elapsed day',()=>{
  const week='2026-12-21',today='2026-12-24'
  const goals=trackedTypes.map(type=>({id:type,type,...types[type]}))
  const entries=examples(week,today)
  const points=dailyHistory({week,today,goals,entries})
  assert.deepEqual(points.map(p=>p.values.exercise.value),[0,1,1,1,2])
  assert.deepEqual(points.map(p=>p.values.study.value),[0,2,4,4,5.5])
  assert.equal(points.at(-1).values.steps.value,46252)
  assert.equal(points.at(-1).values.github.value,20)
  const {lines,step}=chartSeries(points)
  assert.equal(step,25)
  assert.equal(lines.length,4)
  assert.equal(lines[2].markers.at(-1).y,0)
  assert.ok(lines.every(line=>line.path.startsWith('M0 100L')&&line.markers.at(-1).x===100))
})

test('weekly chart uses historical targets, skips inactive periods and preserves overachievement',()=>{
  const week='2027-01-11'
  const goals=[
    {id:'a',type:'exercise',start:'2026-12-21',end:'2027-01-04',changes:[
      {week:'2026-12-21',target:1},{week:'2026-12-28',target:2}]},
    {id:'b',type:'exercise',start:week,changes:[{week,target:3}]}
  ]
  const points=weeklyHistory(week,goals,[
    {goal:'a',day:'2026-12-27',value:2},{goal:'a',day:'2026-12-28',value:1},
    {goal:'b',day:'2027-01-18',value:1}
  ])
  assert.equal(points.length,12)
  assert.deepEqual(points.slice(-4).map(p=>p.values.exercise),[
    {value:2,target:1},{value:1,target:2},undefined,{value:0,target:3}
  ])
  const {lines,step}=chartSeries(points)
  assert.equal(step,50)
  assert.equal(lines[0].path.match(/M/g).length,2)
  assert.equal(lines[0].markers[0].y,0)
})

test('chart matches dashboard totals and clears examples with the first real import',()=>{
  const db=new Store(':memory:')
  for(const demo of [true,false]){
    const state=db.view()
    assert.equal(state.demo,demo)
    const latest=state.history.at(-1)
    assert.deepEqual(latest.values,dailyHistory(state).at(-1).values)
    for(const g of totals(state.goals,state.entries).results){
      assert.equal(latest.values[g.type].value,g.value)
    }
    if(demo)db.change('steps',{goal:'steps',csv:'date,steps\n'+state.today+',6000'})
    else {
      assert.equal(latest.values.steps.value,6000)
      assert.equal(latest.values.github.value,0)
    }
  }
  db.db.close()
})
