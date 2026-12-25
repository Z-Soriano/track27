import {goalsAt,monday,shift,totals} from './public/core.js'

// Rebuild from proof so late imports and removals also correct past weeks.
export function penalties({goals,entries,demo,penaltyRates=[]},currentWeek) {
  const result={rateCents:0,totalCents:0,weeks:[]}
  if(demo || !penaltyRates.length)return result
  const first=penaltyRates[0].week
  const buckets=new Map()
  for(const entry of entries){
    if(entry.demo || entry.day<first || entry.day>=currentWeek)continue
    const week=monday(entry.day)
    if(!buckets.has(week))buckets.set(week,[])
    buckets.get(week).push(entry)
  }
  result.rateCents=penaltyRates.findLast(rate=>rate.week<=currentWeek)?.cents??0
  for(let week=shift(currentWeek,-7);week>=first;week=shift(week,-7)){
    const {cents}=penaltyRates.findLast(rate=>rate.week<=week)
    if(!cents)continue
    const {results}=totals(goalsAt(goals,week),buckets.get(week)||[])
    const missed=results.filter(g=>g.ratio<1).map(({name,value,target,unit})=>({name,value,target,unit}))
    if(!missed.length)continue
    result.weeks.push({week,cents,missed})
    result.totalCents+=missed.length*cents
  }
  return result
}
