import {mountTrends} from './trends.js'

const $=selector=>document.querySelector(selector)
const refresh=$('#refresh')
const display=$('#viewer-progress')
const status=$('#viewer-status')
const number=new Intl.NumberFormat(undefined,{maximumFractionDigits:2})
const date=new Intl.DateTimeFormat(undefined,{dateStyle:'medium'})
const formatDate=day=>date.format(new Date(day+'T12:00:00'))

function goalCard(goal,weekly) {
  const card=document.createElement('article')
  card.className=goal.type
  const name=document.createElement('h3')
  name.textContent=goal.name
  const amount=document.createElement('p')
  amount.textContent=weekly
    ? `${number.format(goal.value)} / ${number.format(goal.target)} ${goal.unit}${goal.ratio===1?' · Met':''}`
    : `${number.format(goal.todayValue)} ${goal.unit}`
  card.append(name,amount)
  if(weekly) {
    const progress=document.createElement('progress')
    progress.setAttribute('aria-label',goal.name)
    progress.value=goal.ratio
    card.append(progress)
  }
  return card
}

function show(state) {
  const {week,today,demo,goals,met,percent}=state
  status.textContent=demo?'Demo data':''
  $('#today-date').textContent=formatDate(today)
  $('#week-summary').textContent=`Week of ${formatDate(week)} · ${percent}% complete · ${met} of ${goals.length} goals met`
  for(const [target,weekly] of [[$('#today-goals'),false],[$('#weekly-goals'),true]]) {
    if(goals.length)target.replaceChildren(...goals.map(goal=>goalCard(goal,weekly)))
    else target.textContent='No goals tracked this week.'
  }
  mountTrends($('.trends'),state)
  display.hidden=false
}

async function loadProgress() {
  refresh.disabled=true
  status.textContent='Loading progress…'
  try {
    const response=await fetch('/api/shared',{
      method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({token:location.hash.slice(1)})
    })
    const data=await response.json()
    if(!response.ok)throw Error(data.error)
    show(data)
  } catch(error) {
    display.hidden=true
    status.textContent=error.message==='Failed to fetch'?'Unable to load progress. Try again.':error.message
  } finally {
    refresh.disabled=false
  }
}

refresh.addEventListener('click',loadProgress)
window.addEventListener('hashchange',()=>location.reload())
loadProgress()
