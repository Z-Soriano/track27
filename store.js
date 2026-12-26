import {DatabaseSync} from 'node:sqlite'
import {penalties} from './penalties.js'
import {randomUUID,createHash} from 'node:crypto'
import {types,goalsAt,dateKey,shift,monday,examples,weeklyHistory} from './public/core.js'

function check(ok,msg='Invalid request.') { if(!ok) throw Error(msg) }
function validDay(day) {
  return typeof day==='string' && /^\d{4}-\d\d-\d\d$/.test(day) && shift(day,0)===day
}
function label(v,len=50) {
  check(typeof v==='string' && v.trim() && v.trim().length<=len,'Enter a name up to '+len+' characters.')
  return v.trim()
}
function quantity(n,type) {
  const fractionalHours=type==='study' && Math.round(n*100)/100===n
  check(n>0 && n<=10000000 && (Number.isInteger(n) || fractionalHours), 'Enter a valid positive amount.')
  return n
}
function setGoalVersion(goal,change) {
  goal.changes=goal.changes.filter(c=>c.week!==change.week).concat(change)
}
function seed() {
  const week=monday(dateKey())
  const goals = Object.entries(types).filter(([k])=>k!=='custom').map(([id,t])=>({
    id,type:id,start:week,changes:[{week,name:t.name,unit:t.unit,target:t.target}]
  }))
  return {goals,entries:[],demo:true,github:false}
}
export class Store {
  constructor(file) {
    this.db=new DatabaseSync(file)
    this.db.exec('CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY, json TEXT); CREATE TABLE IF NOT EXISTS photos(id TEXT PRIMARY KEY, data BLOB)')
    this.data=JSON.parse(this.db.prepare('SELECT json FROM state WHERE id=1').get()?.json || 'null') || seed()
    this.save()
  }
  save() {
    this.db.prepare('INSERT OR REPLACE INTO state VALUES(1,?)').run(JSON.stringify(this.data))
  }
  week(week) {
    check(validDay(week) && monday(week)===week && week<=dateKey(),'Choose a current or previous week.')
    return goalsAt(this.data.goals,week)
  }
  view(week=monday(dateKey())) {
    const {demo,entries,timer,github,strava,lastSync}=this.data
    const goals=this.week(week)
    const today=dateKey()
    const records=demo ? examples(monday(today),today) : entries
    return {week,today,now:Date.now(),zone:Intl.DateTimeFormat().resolvedOptions().timeZone,
      history:weeklyHistory(week,this.data.goals,records),
      penalties:penalties(this.data,monday(today)),
      goals,timer,demo,github:!!(github&&process.env.GITHUB_TOKEN),exercise:!!strava,lastSync,
      githubReady:!!process.env.GITHUB_TOKEN,exerciseReady:!!(process.env.STRAVA_CLIENT_ID && process.env.STRAVA_CLIENT_SECRET),
      entries:records.filter(e=>monday(e.day)===week && goals.some(g=>g.id===e.goal))}
  }
  replaceSource(week,goal,rows) {
    const s=this.data
    check(this.week(week).some(g=>g.id===goal.id),'Goal changed. Please refresh.')
    s.entries=s.entries.filter(e=>e.goal!==goal.id || monday(e.day)!==week || e.source!==types[goal.type].source)
    s.entries.push(...Array.from(new Map(rows.map(e=>[e.id,{...e,goal:goal.id}])).values()))
    s.demo=false
    s.lastSync={...s.lastSync,[goal.type]:Date.now()}
    this.save()
  }
  change(action,b) {
    const s=this.data, today=dateKey(),week=monday(today)
    const goals=this.week(week)
    const g=goals.find(g=>g.id===b.goal)
    const time=new Date().toTimeString().slice(0,5)
    const add=e=>{s.entries.push({id:randomUUID(),...e});s.demo=false}
    switch(action) {
      case 'clear-demo': s.demo=false; break
      case 'penalty': {
        check(!s.demo,'Start tracking before setting a penalty.')
        check(b.week===week,'Refresh your dashboard to change this week’s penalty.')
        const {cents}=b
        check(Number.isInteger(cents) && cents>=0 && cents<=100000000,'Enter $0 to $1,000,000 with up to two decimal places.')
        s.penaltyRates=(s.penaltyRates||[]).filter(rate=>rate.week!==week).concat({week,cents})
        break
      }
      case 'targets': {
        check(b.week===week,'The week changed. Refresh your dashboard before editing targets.')
        check(b.targets && typeof b.targets==='object' && !Array.isArray(b.targets))
        // Validate the whole form before replacing any weekly versions.
        const changes=Object.entries(b.targets).map(([id,value])=>{
          const active=goals.find(x=>x.id===id)
          check(active,'A goal has changed. Refresh your dashboard and try again.')
          const {name,unit,type}=active
          return [s.goals.find(x=>x.id===id),{week,name,unit,target:quantity(value,type)}]
        })
        for(const [goal,change] of changes)setGoalVersion(goal,change)
        break
      }
      case 'goal': {
        const type=g?.type || b.type
        check(Object.hasOwn(types,type) && (!b.goal || g))
        check(g || type==='custom' || !goals.some(x=>x.type===type),'That tracker already has a goal. Edit it instead.')
        const unit=type==='custom'?label(b.unit,16):types[type].unit
        const change={week,name:label(b.name,30),target:quantity(b.target,type),unit}
        if(g) {
          const goal=s.goals.find(x=>x.id===g.id)
          setGoalVersion(goal,change)
        } else s.goals.push({id:randomUUID(),type,start:week,changes:[change]})
        break
      }
      case 'archive':
        check(g)
        check(s.timer?.goal!==g.id,'Stop your timer first.')
        s.goals.find(x=>x.id===g.id).end=week
        break
      case 'start':
        check(g?.type==='study' && !s.timer,'Check your active study timer.')
        s.timer={start:Date.now(),goal:g.id,title:label(b.title)}
        s.demo=false
        break
      case 'stop': {
        const t=s.timer
        check(t && t.start===b.start,'Refresh to see the current timer.')
        if(!b.cancel) {
          const minutes=Math.floor((Date.now()-t.start)/60000)
          check(minutes>=1 && minutes<=720,'Sessions must last between 1 minute and 12 hours.')
          const start=new Date(t.start)
          add({goal:t.goal,day:dateKey(start),time:start.toTimeString().slice(0,5),value:minutes/60,title:t.title,source:'Focus timer',detail:minutes+' minutes timed'})
        }
        delete s.timer
        break
      }
      case 'photo': {
        check(g && validDay(b.day) && b.day>=week && b.day<=today,'Choose a day this week.')
        check(!['github','exercise'].includes(g.type),'Use the connected source to verify this goal.')
        const value=quantity(b.value,g.type),title=label(b.title)
        const bytes=Buffer.from(b.image||'','base64')
        check(bytes.length>100 && bytes.length<=2500000 && bytes.subarray(0,3).toString('hex')==='ffd8ff','Attach a JPEG photo or screenshot.')
        const photo=createHash('sha256').update(bytes).digest('hex')
        check(!s.entries.some(e=>e.photo===photo),'This image is already used as proof.')
        check(g.type!=='steps' || !s.entries.some(e=>e.goal===g.id && e.day===b.day),'Steps already recorded. Remove the previous entry first.')
        this.db.prepare('INSERT OR REPLACE INTO photos VALUES(?,?)').run(photo,bytes)
        add({photo,goal:g.id,title,day:b.day,time:b.day===today?time:'',source:'Photo proof',value})
        break
      }
      case 'steps': {
        check(g?.type==='steps' && typeof b.csv==='string')
        const lines=b.csv.trim().split(/\r?\n/)
        check(/^date,steps$/i.test(lines.shift()) && lines.length>0,'Use a date,steps header and at least one daily total.')
        const seen=new Set()
        const list=lines.map(line=>{
          const [day,n]=line.trim().split(',')
          check(/^\d{4}-\d\d-\d\d,\d+$/.test(line.trim()) && validDay(day) && day<=today && day>=g.start && !seen.has(day),
            'Use one row per date from '+g.start+' through today.')
          check(!s.entries.some(e=>e.goal===g.id && e.day===day && e.photo),'Remove the step photo on '+day+' first.')
          seen.add(day)
          return {goal:g.id,day,time:'',title:'Daily steps',source:'Step import',value:quantity(Number(n),'steps'),detail:line.trim()}
        })
        s.entries=s.entries.filter(e=>e.goal!==g.id || !seen.has(e.day))
        list.forEach(add)
        break
      }
      case 'remove': {
        const e=s.entries.find(e=>e.id===b.id)
        check(e && !e.url)
        s.entries=s.entries.filter(x=>x!==e)
        if(e.photo) this.db.prepare('DELETE FROM photos WHERE id=?').run(e.photo)
        break
      }
      case 'disconnect':
        check(['exercise','github'].includes(b.type))
        if(b.type==='exercise') delete s.strava
        else s.github=false
        break
      default: throw Error('Unknown action.')
    }
    this.save()
  }
}
