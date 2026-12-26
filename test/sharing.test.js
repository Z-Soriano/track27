import test from 'node:test'
import assert from 'node:assert/strict'
import {Worker} from 'node:worker_threads'
import {once} from 'node:events'
import {request} from 'node:http'
import {Store} from '../store.js'
import {Sharing} from '../sharing.js'
import {shift} from '../public/core.js'

test('the reusable link exposes daily and weekly totals and chart data without records',t=>{
  const store=new Store(':memory:')
  t.after(()=>store.db.close())
  const sharing=new Sharing(store)
  const token=sharing.create()
  assert.equal(sharing.create(),token)
  assert.equal(sharing.read({token:'a'.repeat(43)}),null)
  assert.equal(sharing.read({token}).demo,true)
  store.change('clear-demo',{})
  const {today,week}=store.view()
  store.data.entries.push({day:today,goal:'exercise',value:2,photo:'private',title:'private'})
  const earlier=today>week
  if(earlier)store.data.entries.push({day:shift(today,-1),goal:'exercise',value:1})
  store.data.strava={access:'private'}
  store.data.penalty='private'
  const view=sharing.read({token})
  assert.deepEqual(Object.keys(view).sort(),['daily','demo','goals','history','met','percent','today','week'])
  assert.equal(view.goals[0].todayValue,2)
  assert.equal(view.goals[0].value,earlier?3:2)
  assert.equal(view.daily.at(-1).values.exercise.value,view.goals[0].value)
  assert.equal(view.history.at(-1).values.exercise.value,view.goals[0].value)
  assert.ok(!JSON.stringify(view).includes('private'))
  assert.ok(!JSON.stringify(view).includes(token))
  sharing.revoke()
  assert.equal(sharing.read({token}),null)
  assert.notEqual(sharing.create(),token)
})

test('public origin allows only viewer assets and authenticated progress outside owner login',{timeout:15000},async t=>{
  const host='track.example'
  const origin='https://'+host
  const password='example-test-password'
  const server=new Worker(new URL('../server.js',import.meta.url),{
    env:{...process.env,PORT:'0',PUBLIC_ORIGIN:origin,TRACK_PASSWORD:password,TRACK_DB:':memory:'},
    stdout:true
  })
  t.after(()=>server.terminate())
  const [line]=await once(server.stdout,'data')
  const port=Number(/port (\d+)/.exec(line)[1])
  const call=(path,data,owner=false,from=origin)=>new Promise((resolve,reject)=>{
    const headers={host,origin:from,'content-type':'application/json'}
    if(owner)headers.authorization='Basic '+Buffer.from('track27:'+password).toString('base64')
    const req=request({hostname:'127.0.0.1',port,path,method:data?'POST':'GET',headers},res=>{
      let raw=''
      res.setEncoding('utf8')
      res.on('data',chunk=>raw+=chunk)
      res.on('end',()=>resolve({status:res.statusCode,raw}))
    })
    req.on('error',reject)
    req.end(JSON.stringify(data))
  })
  for(const path of ['/share','/share.js','/trends.js','/core.js','/style.css','/mark.svg'])assert.equal((await call(path)).status,200)
  const invite=JSON.parse((await call('/api/shares/create',{},true)).raw)
  assert.ok(invite.link.startsWith(origin+'/share#'))
  const credentials={token:invite.link.split('#')[1]}
  for(const path of ['/','/api/state','/proof/example','/auth/strava/callback'])assert.equal((await call(path)).status,401)
  for(const path of ['/api/clear-demo','/api/targets','/api/penalty','/api/shares/create','/api/shares/revoke','/api/authorize'])
    assert.equal((await call(path,credentials)).status,401)
  assert.equal((await call('/api/shared',credentials,false,'https://other.example')).status,403)
  assert.equal((await call('/api/shared',{})).status,403)
  const result=await call('/api/shared',credentials)
  assert.equal(result.status,200)
  assert.equal(JSON.parse(result.raw).demo,true)
  assert.equal('code' in invite,false)
  assert.equal(JSON.parse((await call('/api/shares/create',{},true)).raw).link,invite.link)
  assert.equal((await call('/api/shares/revoke',{},true)).status,200)
  assert.equal((await call('/api/shared',credentials)).status,403)
})
