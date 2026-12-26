import {types,totals,monday,shift} from './core.js'
import {icon as i} from './icons.js'
import {landscape} from './landscape.js'
import {mountTrends} from './trends.js'

const $=s=>document.querySelector(s), modal=$('dialog')
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=v=>v.toLocaleString('en-US',{maximumFractionDigits:2})
const fmt=(day,opts={month:'short',day:'numeric'})=>new Date(day+'T12:00:00').toLocaleDateString('en-US',opts)
const btn=(action,content,cls='',id='',label='')=>`<button type="button" data-action="${action}" data-id="${id}" class="${cls}" ${label?'aria-label="'+esc(label)+'" title="'+esc(label)+'"':''}>${content}</button>`
const glyph=(type,name=type)=>`<span class="glyph ${type}">${i(name,23)}</span>`
const source=(type,name=types[type].source)=>`<span class="source">${i(({exercise:'strava',github:'gitmark',study:'timer',steps:'heart',custom:'photo'})[type],17)}${esc(name)}</span>`
let state, summary, current, filter='', art, toastTimer, offset=0
function toast(msg) {
  $('#toast').textContent=msg
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('#toast').textContent='',4200)
}
function error(e) {
  if(modal.open) $('.error').textContent=e.message
  else toast(e.message)
}
async function api(action='',data={}) {
  const response=await fetch('/api/'+(action||'state'+(data.week?'?week='+data.week:'')),action?{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
  }:{})
  const result=await response.json()
  if(result.error) throw Error(result.error)
  return result
}
async function load(week,action='',data={},message='') {
  state=await api(action,{...data,week})
  offset=state.now-Date.now()
  if(modal.open)modal.close()
  render()
  if(message)toast(message)
}
const save=(action,data,message)=>load(state.week,action,data,message)
const page=()=>['activity','connections'].includes(location.hash.slice(1))?location.hash.slice(1):'dashboard'
function render() {
  const {week,today,entries,goals,demo}=state
  current=week===monday(today)
  summary=totals(goals,entries)
  entries.sort((a,b)=>(b.day+b.time).localeCompare(a.day+a.time))
  const section=page()
  $('.head').innerHTML=`<a href="#dashboard" class="brand"><img src="/mark.svg" alt="">Track27</a>
    <nav>${['dashboard','activity','connections'].map(p=>`<a ${section===p?'aria-current="page"':''} href="#${p}">${i(p)}${p[0].toUpperCase()+p.slice(1)}</a>`).join('')}</nav>
    <div class="tools">${demo?btn('demo','Demo data','demo'):btn('sync',i('sync')+'Sync','sync')}
    ${btn('profile','<span>Z</span>'+i('down',15),'profile','','Profile and settings')}</div>`
  const end=shift(week,6)
  const dateRange=fmt(week)+(week.slice(0,4)!==end.slice(0,4)?', '+week.slice(0,4):'')+' – '+(end.slice(0,7)===week.slice(0,7)?Number(end.slice(-2)):fmt(end))+', '+end.slice(0,4)
  const picker=`<div class="picker">${btn('prev',i('left'),'','','Previous week')}${btn('date',i('calendar')+dateRange,'date','','Select week')}<button type="button" data-action="next" aria-label="Next week" ${current?'disabled':''}>${i('right')}</button></div>`
  const title=section==='dashboard'?(current?'This week':'Week in review'):section==='activity'?'Activity':'Connections'
  const cta=current?(section==='dashboard'?btn('new',i('plus',20)+'New goal','primary'):btn('log',i('plus',20)+'Log activity','primary')):btn('today','This week','primary')
  $('main').innerHTML=`<div class="title"><h1>${title}</h1>${section==='connections'?'':picker+cta}</div>
    ${state.timer?btn('timer',i('timer')+'Studying · <span class="elapsed"></span> · Finish session','ongoing'):''}
    ${section==='dashboard'?dashboard():section==='activity'?activity():connections()}`
  if($('.hero')){
    art??=landscape()
    $('.hero').prepend(art)
    mountTrends($('.trends'),state)
  }
  tick()
}
function dashboard(){
  const {results,percent,met}=summary
  const days=6-(new Date(state.today+'T12:00:00').getDay()+6)%7
  return `<section class="hero">
    <div class="ring" title="Average completion across your goals"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54"/>
    ${percent?'<circle class="arc" cx="60" cy="60" r="54" pathLength="100" stroke-dasharray="'+percent+' 100"/>':''}</svg>
    <strong>${percent}%</strong></div>
    <div class="summary"><h2>Weekly progress</h2><p>${met} of ${results.length} ${results.length===1?'goal':'goals'} completed</p>
    <span>${i('clock',16)}${!current?'Week ended':days===0?'Last day':days+(days===1?' day':' days')+' left'}</span></div></section>
    <div class="section goals-heading"><h2>Weekly goals</h2>
      ${current && results.length ? btn('targets',i('pencil',16)+'Edit targets','edit-targets'):''}</div>
    <div class="cards">${results.map(card).join('') || '<div class="empty">No goals for this week.</div>'}</div>
    ${penaltySummary()}
    <section class="list trends" aria-label="Progress over time"></section>
    <div class="section"><h2>Recent activity</h2><a href="#activity">View all ${i('arrow',17)}</a></div>
    ${list(state.entries.slice(0,5))}`
}
const usd=cents=>(cents/100).toLocaleString('en-US',{style:'currency',currency:'USD'})
function penaltySummary(){
  const {rateCents,totalCents}=state.penalties
  const status=rateCents?usd(rateCents)+' per missed goal this week':'Off · Set a rate per missed goal'
  return btn('penalty',`<span>All-time penalties<small>${status}</small></span>
    <strong>${usd(totalCents)}</strong>${i('right',18)}`,'list penalty-summary')
}
function penaltyDialog(){
  const {rateCents,totalCents,weeks}=state.penalties
  const history=weeks.map(({week,cents,missed})=>`<details class="penalty-week">
    <summary>Week of ${fmt(week,{dateStyle:'medium'})} · ${usd(cents*missed.length)}</summary>
    ${missed.map(g=>`<p>${esc(g.name)} · ${num(g.value)} / ${num(g.target)} ${esc(g.unit)} · ${usd(cents)}</p>`).join('')}
    </details>`).join('')
  const settings=state.demo?`<p>Start tracking to clear the sample activities and set a penalty. Your goals stay in place.</p>
      ${btn('track-penalty','Start tracking','primary wide')}`
    :current?`<form id="penalty">
      ${input('rate','USD per missed goal',(rateCents/100).toFixed(2),'type="number" inputmode="decimal" min="0" max="1000000" step="0.01"')}
      <p>Changes apply from this week forward. Set $0 to turn penalties off.</p>
      ${submit('Save rate')}</form>`
    :btn('edit-penalty','Go to this week to edit rate','outline wide')
  dialog('Weekly penalties',`<p>Each Monday, the total increases for every goal missed the previous week. Updated proof can change past totals. No money is transferred.</p>
    ${settings}<h3 class="sub">All-time total · ${usd(totalCents)}</h3>
    ${history||'<p>No penalties from completed weeks.</p>'}`)
}
function card(g) {
  const done=g.ratio===1
  const percent=Math.min(done?100:99,Math.round(100*g.ratio))
  const content=`<div class="cardTop">${glyph(g.type)}<h3>${esc(g.name)}</h3></div>
    <div class="metric"><strong>${num(g.value)}</strong><span>/ ${num(g.target)} ${esc(g.unit)}</span></div>
    <div class="bar"><div style="width:${g.ratio*100}%"></div></div>
    <div class="bottom">${source(g.type)}${done?'<span class="done">'+i('check',13)+'Met</span>':'<b>'+percent+'%</b>'}</div>`
  return `<article class="${g.type}">${btn('detail',content,'card',g.id)}${current?btn('menu',i('dots',20),'more',g.id,'Manage '+g.name):''}</article>`
}
function list(rows) {
  return '<div class="list">'+(rows.map(e=>{
    const g=summary.results.find(g=>g.id===e.goal)
    const when=e.day===state.today?'Today':e.day===shift(state.today,-1)?'Yesterday':fmt(e.day)
    const time=e.time?new Date(e.day+'T'+e.time).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):''
    const src=e.source==='Photo proof'?'custom':g.type
    const proof=e.source==='Photo proof'?'Attached':e.source==='Step import'?'Imported':e.source==='Focus timer'?'Timed':'Verified'
    const count=e.value===1 && g.type!=='custom'?g.unit.slice(0,-1):g.unit
    return btn('proof',`${glyph(g.type,e.title==='Morning run'?'run':g.type)}<div class="rowName"><b>${esc(e.title)}</b><small>${num(e.value)} ${esc(count)}</small></div>
      ${source(src,e.source)}<span class="when">${when}${time?', '+time:''}</span>
      <span class="proof ${proof}">${i(proof==='Verified'?'badge':proof==='Timed'?'timer':proof==='Attached'?'photo':'check',16)}${proof}</span>${i('right',17)}`,'row',e.id)
  }).join('') || '<div class="empty">No activity yet.'+(current?btn('log','Log activity','outline'):'')+'</div>')+'</div>'
}
function activity(){
  return '<div class="filters">'+[{id:'',name:'All goals'},...state.goals].map(g=>btn('filter',esc(g.name),filter===g.id?'selected':'',g.id)).join('')+'</div>'+
    list(state.entries.filter(e=>!filter||filter===e.goal))
}
function connections(){
  const desc={exercise:'Count recorded workouts from Strava. Manual entries are excluded.',github:'Sync daily totals from your GitHub contribution calendar.',study:'Record study time with the built-in timer.',steps:'Import daily totals from a CSV file or attach a screenshot.'}
  return `<div class="list connections">${Object.keys(desc).map(type=>{
    const service=['exercise','github'].includes(type)
    const g=state.goals.find(x=>x.type===type)
    const connected=service && state[type]
    const last=state.lastSync?.[type]
    return `<div class="connection">${glyph(type)}<div><h3>${types[type].source}</h3><p>${desc[type]}</p>
    ${connected?'<small>Connected'+(last?' · Last synced '+new Date(last).toLocaleString():'')+'</small>':''}</div>
    <div class="actions">${connected?btn('disconnect','Disconnect','',type):''}
    ${!current?btn('today','This week','outline'):!g?btn('new','Add goal','outline',type):service?btn(connected?'sync':'connect',connected?'Sync now':'Connect','outline',type):btn(type==='study'?'timer':'steps',type==='study'?'Open timer':'Import','outline',g.id)}</div></div>`
  }).join('')}</div>`
}
function dialog(title,html) {
  modal.innerHTML=`<div class="modalHead"><h2 id="modal-title">${esc(title)}</h2>${btn('close',i('x',22),'close','','Close')}</div>${html}<div class="error" role="alert"></div>`
  if(!modal.open) modal.showModal()
  modal.scrollTop=0
}
const submit=label=>'<button class="primary wide">'+label+'</button>'
function editTargets(){
  const rows=state.goals.map(g=>{
    const hours=g.type==='study'
    const increment=hours?0.5:g.type==='steps'?1000:1
    return `<div class="quota-row ${g.type}">
      <label for="quota-${g.id}">${glyph(g.type)}<span>${esc(g.name)}<small>${esc(g.unit)} per week</small></span></label>
      <div class="stepper">
        ${btn('decrease',i('minus'),'',g.id,'Decrease '+g.name+' by '+num(increment))}
        <input id="quota-${g.id}" name="${g.id}" type="number" required value="${g.target}"
          data-increment="${increment}" inputmode="${hours?'decimal':'numeric'}"
          min="${hours?'0.01':'1'}" step="${hours?'0.01':'1'}" max="10000000">
        ${btn('increase',i('plus'),'',g.id,'Increase '+g.name+' by '+num(increment))}
      </div>
    </div>`
  }).join('')
  dialog('Edit weekly targets',`<form id="targets">
    <p>Changes apply from this week forward. Your recorded activity stays the same.</p>
    <div>${rows}</div>
    <div class="quota-actions">${btn('close','Cancel','outline')}${submit('Save targets')}</div>
  </form>`)
}
const input=(name,title,value='',attrs='')=>`<label>${title}<input name="${name}" value="${esc(value)}" required ${attrs}></label>`
function edit(g,type=g?.type||'custom') {
  const t=types[type]
  const choices=Object.entries(types).filter(([k])=>k==='custom'||!state.goals.some(x=>x.type===k))
  dialog(g?'Edit goal':'New goal',`<form id="goal" data-id="${g?.id||''}">
    ${g?'':'<label>Tracker<select name="type">'+choices.map(([k,v])=>'<option value="'+k+'" '+(k===type?'selected':'')+'>'+v.name+'</option>').join('')+'</select></label>'}
    ${input('name','Goal name',g?.name||(type==='custom'?'':t.name),'maxlength="30" placeholder="e.g. Read books"')}
    ${input('target','Weekly target'+(type==='custom'?'':' ('+t.unit+')'),g?.target||t.target,'type="number" max="10000000" min="'+(type==='study'?'0.01" step="0.01':'1')+'"')}
    ${type==='custom'?input('unit','Unit',g?.unit||t.unit,'maxlength="16"'):''}
    <p>Proof comes from ${type==='custom'?'a photo or screenshot':t.source}. Changes apply from this week forward.</p>
    ${submit(g?'Save changes':'Create goal')}</form>`)
}
function options(g,detail){
  const type=g.type
  const rows=state.entries.filter(e=>e.goal===g.id)
  const service=['exercise','github'].includes(type)
  dialog(g.name,`<p>${num(g.value)} of ${num(g.target)} ${esc(g.unit)} · ${g.ratio===1?'Goal met':'In progress'}</p>
    <div class="stack">
    ${service?(state[type]?btn('sync','Sync '+types[type].source,'primary',type):current?btn('connect','Connect '+types[type].source,'primary',type):''):''}
    ${current?(type==='study'?btn('timer',i('timer')+'Focus timer','primary',g.id):type==='steps'?btn('steps','Import steps','primary',g.id):'')+
      (!service?btn('photo',i('photo')+'Add photo proof','outline',g.id):'')+
      btn('edit','Edit goal','outline',g.id)+(!detail?btn('archive','Archive goal','danger',g.id):''):''}</div>
    ${detail?'<h3 class="sub">Evidence for this week</h3>'+list(rows):btn('detail','View evidence','wide',g.id)}`)
}
function timer(){
  if(state.timer) {
    dialog('Focus timer','<p>'+esc(state.timer.title)+'</p><strong class="elapsed"></strong><p>Save between 1 minute and 12 hours. Time counts toward the day you started.</p>'+btn('stop','Save session','primary wide')+btn('discard','Discard session','wide danger'))
    tick()
  } else dialog('Focus timer','<form id="start">'+input('title','What are you studying?','Study session','maxlength="50"')+'<p>The timer keeps running if you close this tab. Save the session when you finish.</p>'+submit('Start timer')+'</form>')
}
function tick(){
  if(!state?.timer)return
  const n=Math.max(0,Math.floor((Date.now()+offset-state.timer.start)/1000))
  document.querySelectorAll('.elapsed').forEach(el=>el.textContent=[Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':'))
}
setInterval(tick,1000)

function proof(e){
  const g=state.goals.find(g=>g.id===e.goal)
  dialog(e.title,`<p>${fmt(e.day)} · ${esc(g.name)} · ${num(e.value)} ${esc(g.unit)}</p>
  ${source(e.photo?'custom':g.type,e.source)}
  ${e.demo?'<p>Example activity for the demo. No personal data was used.</p>'+btn('demo','Start tracking','primary wide'):`
  <p>${esc(e.detail||'Personal evidence. The amount is self-reported.')}</p>
  ${e.photo?'<img class="preview" alt="Photo evidence" src="/proof/'+e.photo+'">':''}
  ${e.url?'<a class="primary wide" target="_blank" rel="noopener" href="'+esc(e.url)+'">View on '+e.source+' ↗</a>':btn('remove','Remove activity','danger wide',e.id)}`}`)
}
async function photo(file) {
  const image=await createImageBitmap(file).catch(()=>{throw Error('Choose a supported image such as JPG or PNG.')})
  const k=Math.min(1,1600/Math.max(image.width,image.height))
  const c=document.createElement('canvas')
  c.width=image.width*k;c.height=image.height*k
  c.getContext('2d').drawImage(image,0,0,c.width,c.height)
  image.close()
  return c.toDataURL('image/jpeg',.84).split(',')[1]
}
async function connect(type){
  const strava=type==='exercise'
  const name=types[type].source
  if(!state[type+'Ready']) return dialog('Connect '+name,`<p>Set up ${name} in your Track27 project first.</p>
    <ol><li>${strava?'<a href="https://www.strava.com/settings/api" target="_blank" rel="noopener">Create a Strava application ↗</a> with callback domain <code>'+esc(location.hostname)+'</code>.':'<a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Create a GitHub token ↗</a> for your account with read access.'}</li>
    <li>Copy <code>.env.example</code> to <code>.env</code> and set ${strava?'<code>STRAVA_CLIENT_ID</code> and <code>STRAVA_CLIENT_SECRET</code>':'<code>GITHUB_TOKEN</code>'}.</li>
    <li>Restart Track27, reload, then choose Connect.</li></ol>${btn('close','Got it','primary wide')}`)
  if(strava) location.assign((await api('authorize')).redirect)
  else await save('sync',{type,connect:true},'GitHub connected')
}
async function sync(type,auto=false) {
  const services=['exercise','github'].filter(k=>state[k] && (!type||type===k) && state.goals.some(g=>g.type===k))
  if(!services.length) {
    if(!auto) {modal.close();location.hash='connections'}
    return
  }
  if(!auto)toast('Syncing…')
  const week=state.week
  const errors=[]
  for(const type of services) {
    try {
      const updated=await api('sync',{week,type})
      if(state.week===week){state=updated;render()}
    } catch(e){errors.push(e.message)}
  }
  if(!auto)modal.close()
  if(errors.length || !auto)toast(errors.join(' ')||'Activity synced')
}
async function act(action,id) {
  const {week,today,goals}=state
  const g=summary.results.find(g=>g.id===id)
  switch(action) {
    case 'close':return modal.close()
    case 'today':case 'prev':case 'next':
      filter=''
      return load(action==='today'?undefined:shift(week,action==='prev'?-7:7))
    case 'date':return dialog('Choose a week','<form id="date">'+input('day','Pick any day in the week',week,'type="date" max="'+today+'"')+submit('Show week')+'</form>'+btn('today','This week','wide'))
    case 'demo':return dialog('Demo data','<p>You’re viewing sample activities. Start tracking to clear the examples and keep your goals. Saving real activity or syncing an account also clears the examples.</p>'+btn('clear','Start tracking','primary wide'))
    case 'clear':return save('clear-demo',{},'Ready to track your goals')
    case 'profile':return dialog('Your tracker','<p>Weeks run Monday through Sunday in '+esc(state.zone)+'. Weekly progress averages all goals, each capped at 100%.</p><p>Your goals and evidence are stored on this server.</p>'+(state.demo?btn('demo','Manage demo data','primary wide'):'')+'<a href="#connections" class="wide outline" data-action="close">Manage connections</a>')
    case 'filter':filter=id;return render()
    case 'proof':return proof(state.entries.find(e=>e.id===id))
    case 'log':return dialog('Log activity','<p>Choose a goal to add proof or sync its source.</p><div class="stack">'+goals.map(g=>btn('detail',glyph(g.type)+esc(g.name)+i('right'),'outline',g.id)).join('')+btn('new','New goal','primary')+'</div>')
    case 'new':return edit(null,id||'custom')
    case 'edit':return edit(g)
    case 'targets':return editTargets()
    case 'penalty':return penaltyDialog()
    case 'track-penalty':await load(undefined,'clear-demo');return penaltyDialog()
    case 'edit-penalty':await load();return penaltyDialog()
    case 'increase':case 'decrease':{
      const field=document.getElementById('quota-'+id)
      const value=Number.isFinite(field.valueAsNumber)?field.valueAsNumber:g.target
      const delta=Number(field.dataset.increment)*(action==='increase'?1:-1)
      field.value=Math.min(Number(field.max),Math.max(Number(field.min),Math.round((value+delta)*100)/100))
      return
    }
    case 'detail':case 'menu':return options(g,action==='detail')
    case 'archive':return dialog('Archive '+g.name+'?','<p>This hides the goal and its activity from this week forward. Earlier weeks are preserved.</p>'+btn('confirmArchive','Archive goal','primary wide',id))
    case 'confirmArchive':return save('archive',{goal:id},'Goal archived')
    case 'timer':return timer()
    case 'discard':return dialog('Discard session?',btn('stopCancel','Discard time','primary wide')+btn('timer','Keep studying','wide'))
    case 'stopCancel':case 'stop':return save('stop',{start:state.timer.start,cancel:action==='stopCancel'},action==='stop'?'Study session saved':'Session discarded')
    case 'steps':return dialog('Import daily steps',`<form id="steps" data-id="${id}"><p>Upload a CSV with one total per day from ${g.start} through today. Matching dates replace earlier imports.</p><pre>date,steps\n${today},8560</pre><label>Step file<input type="file" name="file" accept=".csv,text/csv" required></label>${submit('Import steps')}</form>${btn('photo','Use a screenshot instead','wide',id)}`)
    case 'photo':return dialog('Add photo proof',`<form id="photo" data-id="${id}">
      ${input('title','Activity',g.name,'maxlength="50"')}${input('day','Date',today,'type="date" min="'+week+'" max="'+today+'"')}
      ${input('value','Amount ('+esc(g.unit)+')',g.type==='steps'?'':1,'type="number" min="'+(g.type==='study'?'0.01" step="0.01':'1')+'"')}
      <label>Photo or screenshot<input type="file" name="file" accept="image/*" required></label>
      <p>Attachments are personal evidence. The amount is self-reported.</p>${submit('Save activity')}</form>`)
    case 'remove':return dialog('Remove this activity?','<p>The entry and any attached evidence will be deleted.</p>'+btn('confirmRemove','Remove','primary wide',id))
    case 'confirmRemove':return save('remove',{id},'Activity removed')
    case 'connect':return connect(id)
    case 'sync':return sync(id)
    case 'disconnect':return dialog('Disconnect '+types[id].source+'?','<p>Stops sync and keeps existing activities. To revoke access, also remove authorization with the provider.</p>'+btn('confirmDisconnect','Disconnect','primary wide',id))
    case 'confirmDisconnect':return save('disconnect',{type:id},'Disconnected')
  }
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-action]')
  if(e.target===modal){
    const r=modal.getBoundingClientRect()
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)modal.close()
  }
  if(!b)return
  if(!b.closest('.stepper'))b.disabled=true
  try {await act(b.dataset.action,b.dataset.id)}
  catch(err){error(err)}
  finally {b.disabled=false}
})
modal.addEventListener('change',e=>{if(e.target.name==='type')edit(null,e.target.value)})
modal.addEventListener('submit',async e=>{
  e.preventDefault()
  const f=e.target, b=f.querySelector('.primary')
  if(b.disabled)return
  b.disabled=true
  const data=Object.fromEntries(new FormData(f))
  try{
    if(f.id==='date'){filter='';await load(monday(data.day));return}
    if(f.id==='penalty'){
      const rate=Number(data.rate),cents=Math.round(rate*100)
      if(cents/100!==rate)throw Error('Enter up to two decimal places.')
      await save('penalty',{cents},cents?'Penalty rate saved':'Penalties turned off')
      return
    }
      if(f.id==='targets'){
        const targets={}
        for(const g of state.goals){
          const value=Number(data[g.id])
          if(value!==g.target)targets[g.id]=value
        }
        if(!Object.keys(targets).length)return modal.close()
        await save('targets',{targets},'Weekly targets updated')
        return
      }
    data.goal=f.dataset.id
    if(f.id==='start')data.goal=state.goals.find(g=>g.type==='study').id
    if(data.target)data.target=Number(data.target)
    if(data.value)data.value=Number(data.value)
    if(data.file){
      if(f.id==='steps')data.csv=await data.file.text()
      else data.image=await photo(data.file)
      delete data.file
    }
    if(f.id==='goal')filter=''
    await save(f.id,data,({start:'Timer started',goal:'Goal saved',steps:'Steps imported',photo:'Activity saved'})[f.id])
  }catch(err){error(err)}finally{b.disabled=false}
})
window.addEventListener('hashchange',async()=>{
  modal.close()
  filter=''
  if(page()==='connections'&&!current)await load()
  else render()
  window.scrollTo(0,0)
})
async function init(){
  await load()
  const params=new URLSearchParams(location.search)
  if(params.has('error'))toast('Strava authorization failed. Check your access settings.')
  if(location.search)history.replaceState({},'',location.pathname+location.hash)
  await sync('',true)
}
async function refreshDate(){
  if(!state || modal.open || document.hidden)return
  const now=new Date(Date.now()+offset)
  if(now.toLocaleDateString('sv-SE',{timeZone:state.zone})!==state.today){
    try {
      const rollover=current
      await load(rollover?undefined:state.week)
      if(rollover)await sync('',true)
    } catch(e){error(e)}
  }
}
setInterval(refreshDate,60000)
document.addEventListener('visibilitychange',refreshDate)
init().catch(e=>{$('main').textContent=e.message+' Reload to retry.'})

