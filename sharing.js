import {createHash,randomBytes,randomUUID} from 'node:crypto'
import {totals} from './public/core.js'

// Both secrets are random. Never persist either credential or expose it in the owner list.
const digest=(token,code)=>createHash('sha256').update(token+'.'+code).digest('hex')

export class Sharing {
  constructor(store) {
    this.store=store
    this.db=store.db
    this.db.exec('CREATE TABLE IF NOT EXISTS shares(id TEXT PRIMARY KEY, name TEXT, digest TEXT UNIQUE)')
  }
  list() {
    return this.db.prepare('SELECT id,name FROM shares ORDER BY rowid DESC').all()
  }
  create(name) {
    if(typeof name!=='string' || !name.trim() || name.trim().length>50) throw Error('Enter a recipient name up to 50 characters.')
    const token=randomBytes(32).toString('base64url')
    const code=randomBytes(16).toString('base64url')
    const id=randomUUID()
    this.db.prepare('INSERT INTO shares(id,name,digest) VALUES(?,?,?)').run(id,name.trim(),digest(token,code))
    return {id,token,code}
  }
  revoke(id) {
    this.db.prepare('DELETE FROM shares WHERE id=?').run(id)
  }
  read({token,code}) {
    if(typeof token!=='string' || typeof code!=='string' || token.length!==43 || code.length!==22) return null
    if(!this.db.prepare('SELECT 1 FROM shares WHERE digest=?').get(digest(token,code))) return null
    const {week,demo,goals,entries}=this.store.view()
    const {percent,met,results}=totals(goals,entries)
    return {week,demo,percent,met,goals:results.map(({name,unit,target,value,ratio})=>({name,unit,target,value,ratio}))}
  }
}
