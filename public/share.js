const form=document.querySelector('#unlock')
const refresh=document.querySelector('#refresh')
const display=document.querySelector('section')
const error=document.querySelector('.error')
const input=form.querySelector('input')
const number=value=>value.toLocaleString(undefined,{maximumFractionDigits:2})

function show({week,percent,met,goals,demo}) {
  const date=new Date(week+'T12:00:00').toLocaleDateString(undefined,{dateStyle:'medium'})
  const summary=document.createElement('p')
  summary.textContent=`${demo?'Demo data · ':''}Week of ${date} · ${percent}% complete · ${met} of ${goals.length} goals met`
  display.append(summary)
  for(const {name,value,target,unit,ratio} of goals) {
    const row=document.createElement('article')
    const label=document.createElement('h2')
    label.textContent=name
    const progress=document.createElement('progress')
    progress.setAttribute('aria-label',name)
    progress.value=ratio
    const count=document.createElement('p')
    count.textContent=`${number(value)} / ${number(target)} ${unit}${ratio===1?' · Met':''}`
    row.append(label,count,progress)
    display.append(row)
  }
}

async function unlock(event) {
  event.preventDefault()
  const button=event.submitter||refresh
  button.disabled=true
  error.textContent=''
  display.replaceChildren()
  try {
    const response=await fetch('/api/shared',{
      method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({token:location.hash.slice(1),code:input.value.trim()})
    })
    const data=await response.json()
    if(!response.ok) {
      error.textContent=data.error
      form.hidden=false
      refresh.hidden=true
      input.select()
      return
    }
    show(data)
    form.hidden=true
    refresh.hidden=false
  } catch {error.textContent='Unable to load progress. Try again.'}
  finally {button.disabled=false}
}
form.addEventListener('submit',unlock)
refresh.addEventListener('click',unlock)
window.addEventListener('hashchange',()=>location.reload())
