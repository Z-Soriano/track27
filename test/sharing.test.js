import test from 'node:test'
import assert from 'node:assert/strict'
import {Worker} from 'node:worker_threads'
import {once} from 'node:events'
import {request} from 'node:http'
import {Store} from '../store.js'
import {Sharing} from '../sharing.js'

test('invitations store only a digest and grant current aggregate access independently',t=>{
  const store=new Store(':memory:')
  t.after(()=>store.db.close())
  const sharing=new Sharing(store)
  assert.throws(()=>sharing.create(' '))
  const a=sharing.create(' Alex ')
  const b=sharing.create('Jo')
  const rows=JSON.stringify(store.db.prepare('SELECT * FROM shares').all())
  for(const secret of [a.token,b.token,a.code,b.code])assert.ok(!rows.includes(secret))
  assert.equal(sharing.read({token:a.token,code:b.code}),null)
  assert.equal(sharing.read(a).demo,true)
  store.change('clear-demo',{})
  store.data.entries.push({day:store.view().today,goal:'exercise',value:2,photo:'private',title:'private'})
  store.data.strava={access:'private'}
  store.data.penalty='private'
  const view=sharing.read(a)
  assert.deepEqual(Object.keys(view).sort(),['demo','goals','met','percent','week'])
  assert.deepEqual(view.goals[0],{name:'Exercise',unit:'workouts',target:3,value:2,ratio:(2+1e-10)/3})
  assert.ok(!JSON.stringify(view).includes('private'))
  sharing.revoke(a.id)
  assert.equal(sharing.read(a),null)
  assert.deepEqual(sharing.read(b),view)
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
  for(const path of ['/share','/share.js','/style.css','/mark.svg'])assert.equal((await call(path)).status,200)
  const invite=JSON.parse((await call('/api/shares/create',{name:'Alex'},true)).raw)
  assert.ok(invite.link.startsWith(origin+'/share#'))
  const credentials={token:invite.link.split('#')[1],code:invite.code}
  for(const path of ['/','/api/state','/proof/example','/auth/strava/callback'])assert.equal((await call(path)).status,401)
  for(const path of ['/api/clear-demo','/api/shares','/api/shares/create','/api/shares/revoke','/api/authorize'])
    assert.equal((await call(path,credentials)).status,401)
  assert.equal((await call('/api/shared',credentials,false,'https://other.example')).status,403)
  assert.equal((await call('/api/shared',{token:credentials.token})).status,403)
  const result=await call('/api/shared',credentials)
  assert.equal(result.status,200)
  assert.equal(JSON.parse(result.raw).demo,true)
  const {links}=JSON.parse((await call('/api/shares',{},true)).raw)
  assert.deepEqual(Object.keys(links[0]).sort(),['id','name'])
  await call('/api/shares/revoke',{id:links[0].id},true)
  assert.equal((await call('/api/shared',credentials)).status,403)
})
