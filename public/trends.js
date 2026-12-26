import {dailyHistory,trackedTypes,types} from './core.js'

const fmtNumber = new Intl.NumberFormat('en-US',{maximumFractionDigits:2})
const fmtDate = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric'})
const fmtDay = new Intl.DateTimeFormat('en-US',{weekday:'short'})
const asDate = day=>new Date(day+'T12:00:00')
const pct = metric=>100*metric.value/metric.target
let chosenRange

export function chartSeries(points) {
  const x = index=>100*index/(points.length-1)
  const maximum = Math.max(100,...points.flatMap(p=>Object.values(p.values).map(pct)))
  const step = 25*Math.ceil(maximum/100)
  const lines = trackedTypes.map(type=>{
    let path = '', connected = false
    const markers = []
    points.forEach(({values},index)=>{
      if (!values[type]) {
        connected = false
        return
      }
      const y = 100-25*pct(values[type])/step
      path += (connected?'L':'M')+x(index)+' '+y
      markers.push({index,x:x(index),y})
      connected = true
    })
    return {type,path,markers}
  })
  return {step,lines}
}

export function mountTrends(root,state) {
  const weeks = state.history
  const hasHistory = weeks.slice(0,-1).some(p=>Object.keys(p.values).length)
  const range = chosenRange ?? (hasHistory ? 8 : 0)
  const points = range ? weeks.slice(-range) : (state.daily ?? dailyHistory(state))
  const last = points.length-1
  const {lines,step} = chartSeries(points)
  const xLabels = points.map(({day},index)=>{
    const label = !day ? 'Start' : (range ? fmtDate : fmtDay).format(asDate(day))
    const sparse = range>=8 && index!==0 && index!==last && (index%3!==0 || last-index<2)
    return `<span class="x-label${sparse?' sparse':''}" style="left:${100*index/last}%">${label}</span>`
  }).join('')
  const grid = [0,1,2,3,4].map(n=>`<div class="gridline" style="bottom:${25*n}%">
    <span>${fmtNumber.format(step*n)}%</span></div>`).join('')
  const curves = lines.map(({type,path})=>path ?
    `<path class="${type}" d="${path}" vector-effect="non-scaling-stroke"/>` : '').join('')
  const dots = lines.map(({type,markers})=>markers.map(({index,x,y})=>
    `<i class="point ${type}" data-point="${index}" style="left:${x}%;top:${y}%"></i>`
  ).join('')).join('')
  const legend = trackedTypes.map(type=>`<div class="${type}">
    <span>${types[type].name}</span><strong></strong></div>`).join('')
  const empty = !lines.some(line=>line.markers.length)
  const hint = empty ? 'No goals tracked during this period.' :
    (range && !hasHistory ? 'Only one week tracked so far. Choose Daily to see progress within the week.' : '')
  root.innerHTML = `
    <div class="trend-heading">
      <h2>Progress over time</h2>
      <select aria-label="Chart time range">
        ${[0,4,8,12].map(n=>`<option value="${n}" ${range===n?'selected':''}>${n?n+' weeks':'Daily'}</option>`).join('')}
      </select>
    </div>
    <p class="trend-caption">${range?'Weekly totals':'Running totals'} as a percentage of each weekly target</p>
    ${hint?`<p class="trend-note">${hint}</p>`:''}
    <div class="plot" role="slider" aria-label="${range?'Explore weeks':'Explore days'}" tabindex="0"
         aria-valuemin="0" aria-valuemax="${last}">
      <div aria-hidden="true">${grid}${xLabels}
        <div class="guide"></div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">${curves}</svg>
        ${dots}
      </div>
    </div>
    <div class="trend-details"><b></b><div class="trend-legend">${legend}</div></div>`

  const select = root.querySelector('select')
  select.onchange = ()=>{
    chosenRange = Number(select.value)
    mountTrends(root,state)
    root.querySelector('select').focus({preventScroll:true})
  }
  const plot = root.querySelector('.plot')
  let active
  function show(index) {
    index = Math.max(0,Math.min(last,index))
    if(index===active)return
    active = index
    const {day,values} = points[index]
    const label = day ? (range?'Week of ':'Through ')+fmtDate.format(asDate(day)) : 'Start of week'
    const descriptions = [label]
    root.querySelector('.trend-details b').textContent = label
    plot.querySelector('.guide').style.left = 100*index/last+'%'
    plot.querySelectorAll('.point').forEach(el=>el.classList.toggle('active',Number(el.dataset.point)===index))
    for(const type of trackedTypes) {
      const metric = values[type]
      const text = metric ? fmtNumber.format(metric.value)+' / '+fmtNumber.format(metric.target)+' '+types[type].unit : 'Not tracked'
      root.querySelector('.trend-legend .'+type+' strong').textContent = text
      descriptions.push(types[type].name+' '+text+(metric?' ('+fmtNumber.format(pct(metric))+'%)':''))
    }
    plot.setAttribute('aria-valuenow',index)
    plot.setAttribute('aria-valuetext',descriptions.join(', '))
  }
  function pointer(event) {
    const bounds = plot.getBoundingClientRect()
    show(Math.round((event.clientX-bounds.left)/bounds.width*last))
  }
  plot.onpointerdown = plot.onpointermove = pointer
  plot.onkeydown = event=>{
    const positions = {ArrowLeft:active-1,ArrowDown:active-1,ArrowRight:active+1,ArrowUp:active+1,Home:0,End:last}
    if(Object.hasOwn(positions,event.key)){
      event.preventDefault()
      show(positions[event.key])
    }
  }
  show(last)
}
