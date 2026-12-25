import {createServer} from 'node:http'
import {readFileSync,mkdirSync} from 'node:fs'
import {randomUUID,timingSafeEqual} from 'node:crypto'
import {Store} from './store.js'
import {Sharing} from './sharing.js'
import {workouts,contributions,stravaToken} from './integrations.js'
import {dateKey,monday} from './public/core.js'

const env=process.env, port=Number(env.PORT||3270)
const origin=env.PUBLIC_ORIGIN
if(origin && (!env.TRACK_PASSWORD || env.TRACK_PASSWORD.length<16 || !origin.startsWith('https://') || new URL(origin).origin!==origin)) {
  throw Error('Use an HTTPS origin without trailing slash and a password of at least 16 characters.')
}
mkdirSync('data',{recursive:true})
const store=new Store(env.TRACK_DB||'data/track.sqlite')
const sharing=new Sharing(store)
const s=store.data
let oauth, busy=false

async function sync(week,type,connect) {
  const goal=store.week(week).find(g=>g.type===type)
  if(!goal) throw Error('Add a '+(type==='exercise'?'workout':'GitHub')+' goal for this week first.')
  let rows
  if(type==='github' && (s.github||connect) && env.GITHUB_TOKEN) {
    rows=await contributions(env.GITHUB_TOKEN,week,dateKey())
    s.github=true
  } else if(type==='exercise' && s.strava) {
    if(s.strava.expires*1000<Date.now()+60000) {
      s.strava=await stravaToken({grant_type:'refresh_token',refresh_token:s.strava.refresh})
      store.save()
    }
    rows=await workouts(s.strava.access,week,dateKey())
  } else throw Error('Connect your account first.')
  store.replaceSource(week,goal,rows)
}

async function body(req,limit=3600000) {
  if(req.headers['content-type']!=='application/json') throw Error('Expected JSON.')
  let raw=''
  req.setEncoding('utf8')
  for await(const chunk of req) {
    raw+=chunk
    if(raw.length>limit) throw Error('File too large.')
  }
  return JSON.parse(raw)
}

const files={'/':'index.html','/app.js':'app.js','/icons.js':'icons.js','/core.js':'core.js','/trends.js':'trends.js','/style.css':'style.css','/landscape.js':'landscape.js','/mark.svg':'mark.svg'}
const mime={html:'text/html',js:'text/javascript',css:'text/css',webp:'image/webp',svg:'image/svg+xml'}
const viewerFiles={'/share':'share.html','/share.js':'share.js','/style.css':'style.css','/mark.svg':'mark.svg'}
createServer(async(req,res)=>{
  const host=req.headers.host
  const allowed=origin ? host===new URL(origin).host : ['localhost:'+port,'127.0.0.1:'+port].includes(host)
  const base=origin||'http://'+host
  const reply=(status,x)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(x))}
  const redirect=location=>{res.writeHead(302,{location});res.end()}
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
  if(!allowed || (req.method!=='GET' && req.headers.origin!==base)) return reply(403,{error:'Invalid origin.'})
  try {
    const {pathname:path,searchParams:q}=new URL(req.url,base)
    if(req.method==='POST' && path==='/api/shared') {
      try {
        const result=sharing.read(await body(req,1024))
        if(result) return reply(200,result)
      } catch {}
      return reply(403,{error:'Check the link and code, or ask for a new invitation.'})
    }
    const viewerAsset=req.method==='GET' && Object.hasOwn(viewerFiles,path)
    if(!viewerAsset && env.TRACK_PASSWORD) {
      const expected=Buffer.from('Basic '+Buffer.from('track27:'+env.TRACK_PASSWORD).toString('base64'))
      const auth=Buffer.from(req.headers.authorization||'')
      if(auth.length!==expected.length || !timingSafeEqual(auth,expected)) {
        res.writeHead(401,{'WWW-Authenticate':'Basic realm="Track27"'})
        return res.end('Sign in to Track27.')
      }
    }
    if(viewerAsset || (req.method==='GET' && Object.hasOwn(files,path))) {
      const file=viewerAsset?viewerFiles[path]:files[path]
      res.setHeader('Content-Type',mime[file.split('.').pop()]+'; charset=utf-8')
      return res.end(readFileSync(new URL('./public/'+file,import.meta.url)))
    }
    if(req.method==='GET' && path==='/api/state') return reply(200,store.view(q.get('week')||undefined))
    if(req.method==='GET' && path.startsWith('/proof/')) {
      const photo=store.db.prepare('SELECT data FROM photos WHERE id=?').get(path.slice(7))
      if(!photo) return reply(404,{error:'Image unavailable.'})
      res.setHeader('Content-Type','image/jpeg')
      return res.end(photo.data)
    }
    if(req.method==='GET' && path==='/auth/strava/callback') {
      if(!oauth || q.get('state')!==oauth.id || oauth.until<Date.now() || !req.headers.cookie?.split('; ').includes('stravaState='+oauth.id)) return redirect('/?error=state#connections')
      oauth=null
      if(!q.get('code') || !q.get('scope')?.split(',').some(v=>['activity:read','activity:read_all'].includes(v))) return redirect('/?error=permission#connections')
      try {
        s.strava=await stravaToken({grant_type:'authorization_code',code:q.get('code')})
        store.save()
      } catch {return redirect('/?error=token#connections')}
      return redirect('/?connected=strava#connections')
    }
    if(req.method!=='POST' || !path.startsWith('/api/')) return reply(404,{error:'Not found.'})
    const b=await body(req)
    if(path==='/api/shares') return reply(200,{links:sharing.list(),local:!origin})
    if(path==='/api/shares/create') {
      const {token,code}=sharing.create(b.name)
      return reply(200,{link:base+'/share#'+token,code,local:!origin})
    }
    if(path==='/api/shares/revoke') {
      sharing.revoke(b.id)
      return reply(200,{links:sharing.list(),local:!origin})
    }
    if(busy) throw Error('A sync is in progress. Try again shortly.')
    const action=path.slice(5)
    if(action==='authorize') {
      if(!store.view().exerciseReady) throw Error('Configure Strava first.')
      oauth={id:randomUUID(),until:Date.now()+600000}
      res.setHeader('Set-Cookie','stravaState='+oauth.id+'; HttpOnly; SameSite=Lax; Max-Age=600; Path=/auth/strava'+(origin?'; Secure':''))
      const params=new URLSearchParams({client_id:env.STRAVA_CLIENT_ID,redirect_uri:base+'/auth/strava/callback',response_type:'code',scope:'activity:read_all',state:oauth.id})
      return reply(200,{redirect:'https://www.strava.com/oauth/authorize?'+params})
    }
    if(b.week) store.week(b.week)
    if(action==='sync') {
      busy=true
      try { await sync(b.week||monday(dateKey()),b.type,b.connect) } finally {busy=false}
    } else store.change(action,b)
    reply(200,store.view(b.week))
  } catch(e) {reply(400,{error:e.code?'Request failed. Check your settings.':e.message})}
}).listen(port,'127.0.0.1',function(){
  console.log('Track27 running at '+(origin||'http://localhost:'+port)+' (port '+this.address().port+')')
})
