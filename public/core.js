export const types = {
  exercise: {name:'Exercise', unit:'workouts', target:3, source:'Strava'},
  study: {name:'Study', unit:'hours', target:10, source:'Focus timer'},
  github: {name:'GitHub', unit:'contributions', target:20, source:'GitHub'},
  steps: {name:'Steps', unit:'steps', target:70000, source:'Step import'},
  custom: {name:'Custom', unit:'sessions', target:3, source:'Photo proof'}
}
export function dateKey(d = new Date()) {
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-')
}
export function shift(day, n) {
  const d = new Date(day+'T12:00:00')
  d.setDate(d.getDate()+n)
  return dateKey(d)
}
export function monday(day) {
  return shift(day, -(new Date(day+'T12:00:00').getDay()+6)%7)
}
export function goalsAt(goals, week) {
  return goals.filter(g=>g.start<=week && (!g.end || g.end>week)).map(g=>({
    ...g,...g.changes.findLast(c=>c.week<=week)
  }))
}
export function totals(goals, entries) {
  const results = goals.map(g=>{
    const value = entries.filter(e=>e.goal===g.id).reduce((sum,e)=>sum+e.value,0)
    const ratio = Math.min(1,(value+1e-10)/g.target)
    return {...g,value,ratio}
  })
  return {results, met: results.filter(g=>g.ratio===1).length,
    percent: Math.min(results.every(g=>g.ratio===1)?100:99, Math.round(100*results.reduce((n,g)=>n+g.ratio,0)/(results.length||1)))}
}

export const trackedTypes = ['exercise','study','github','steps']

// Keep uncapped values so an extra workout remains visible above the target.
function trendPoint(day, goals, entries) {
  const values = {}
  for (const goal of goals) {
    if (!trackedTypes.includes(goal.type)) continue
    const value = entries.reduce((sum,e)=>e.goal===goal.id ? sum+e.value : sum,0)
    values[goal.type] = {value,target:goal.target}
  }
  return {day,values}
}

export function weeklyHistory(week, goals, entries) {
  const first = shift(week,-77)
  const end = shift(week,6)
  const buckets = new Map()
  for (const entry of entries) {
    if (entry.day<first || entry.day>end) continue
    const key = monday(entry.day)
    if (!buckets.has(key)) buckets.set(key,[])
    buckets.get(key).push(entry)
  }
  return Array.from({length:12},(_,index)=>{
    const day = shift(first,index*7)
    return trendPoint(day,goalsAt(goals,day),buckets.get(day)||[])
  })
}

export function dailyHistory({week,today,goals,entries}) {
  const points = [trendPoint(null,goals,[])]
  for (let n=0;n<7;n++) {
    const day = shift(week,n)
    if (day>today) break
    points.push(trendPoint(day,goals,entries.filter(e=>e.day>=week && e.day<=day)))
  }
  return points
}
export function examples(week,today) {
  const rows = [
    ['exercise','Evening ride',1,0,'17:35'],['study','Deep work',2,0,'15:10'],
    ['steps','Daily steps',10720,0,'20:25'],['github','GitHub contributions',6,0,'18:10'],
    ['steps','Daily steps',12402,1,'19:00'],['study','Study session',2,1,'13:00'],
    ['github','GitHub contributions',5,1,'17:45'],['steps','Daily steps',14200,2,'19:40'],
    ['github','GitHub contributions',9,2,'20:30'],['steps','Daily steps',8930,3,'08:00'],
    ['study','Study session',1.5,3,'09:00'],['exercise','Morning run',1,3,'10:24']
  ]
  return rows.map(([goal,title,value,n,time],i)=>({goal,title,value,id:'demo'+i,day:[shift(week,n),today].sort()[0],time,
    source:types[goal].source, demo:true}))
}
