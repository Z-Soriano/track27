import {randomBytes,timingSafeEqual} from 'node:crypto'
import {dailyHistory,totals} from './public/core.js'

export class Sharing {
  constructor(store) {
    this.store=store
    this.db=store.db
    this.db.exec('CREATE TABLE IF NOT EXISTS progress_link(id INTEGER PRIMARY KEY CHECK(id=1), token TEXT NOT NULL)')
  }
  token() {
    return this.db.prepare('SELECT token FROM progress_link WHERE id=1').get()?.token
  }
  create() {
    // Keep one reusable link so copying again does not break previously shared links.
    this.db.prepare('INSERT OR IGNORE INTO progress_link VALUES(1,?)').run(randomBytes(32).toString('base64url'))
    return this.token()
  }
  revoke() {
    this.db.prepare('DELETE FROM progress_link WHERE id=1').run()
  }
  read({token}) {
    if(typeof token!=='string' || !/^[A-Za-z0-9_-]{43}$/.test(token))return null
    const expected=this.token()
    if(!expected || !timingSafeEqual(Buffer.from(token),Buffer.from(expected)))return null

    const state=this.store.view()
    const {week,today,demo,goals,entries,history}=state
    const {percent,met,results}=totals(goals,entries)
    const todayTotals=totals(goals,entries.filter(entry=>entry.day===today)).results
    return {
      week,today,demo,percent,met,history,daily:dailyHistory(state),
      goals:results.map(({name,type,unit,target,value,ratio},index)=>({
        name,type,unit,target,value,ratio,todayValue:todayTotals[index].value
      }))
    }
  }
}
