import {dateKey,shift} from './public/core.js'

async function request(url, options, label) {
  let r
  try {
    r = await fetch(url,{...options, signal:AbortSignal.timeout(15000)})
  } catch {
    throw Error(label+' is unreachable. Check your connection and retry.')
  }
  if (!r.ok) throw Error(label+' returned '+r.status+'. Check access and try again.')
  return r.json()
}
export async function stravaToken(fields) {
  const body = new URLSearchParams({client_id:process.env.STRAVA_CLIENT_ID,
    client_secret:process.env.STRAVA_CLIENT_SECRET,...fields})
  const token = await request('https://www.strava.com/oauth/token',{method:'POST',body},'Strava')
  if (!token.access_token || !token.refresh_token) throw Error('Unable to authorize Strava.')
  return {access:token.access_token, refresh:token.refresh_token, expires:token.expires_at}
}

export async function workouts(access,week,today) {
  const epoch = day=>new Date(day+'T00:00:00').getTime()/1000
  const rows = []
  for(let page=1;;page++) {
    const params = new URLSearchParams({after:epoch(week)-1,before:epoch(shift(week,7)),page,per_page:100})
    const list = await request('https://www.strava.com/api/v3/athlete/activities?'+params,
      {headers:{Authorization:'Bearer '+access}},'Strava')
    if (!list.length) break
    for(const a of list) {
      const start = new Date(a.start_date)
      const day = dateKey(start)
      if (a.manual !== false || !a.id || !(a.elapsed_time>0) || !(day>=week && day<=today && day<shift(week,7)) || start>Date.now()) continue
      rows.push({id:'strava'+a.id,day,time:start.toTimeString().slice(0,5),title:a.name||a.type||'Workout',source:'Strava',
        value:1,url:'https://www.strava.com/activities/'+a.id,detail:a.type+' · '+Math.ceil(a.elapsed_time/60)+' min'})
    }
    if(list.length<100) break
  }
  return rows
}

export async function contributions(token,week,today) {
  const query = `query($from:DateTime!, $to:DateTime!) {
    viewer { login contributionsCollection(from:$from,to:$to) {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    } }
  }`
  const variables = {from:week+'T00:00:00Z',to:shift(week,6)+'T23:59:59Z'}
  const res = await request('https://api.github.com/graphql',{method:'POST',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','User-Agent':'Track27'},
    body:JSON.stringify({query,variables})},'GitHub')
  const user = res.data?.viewer
  if(res.errors || !user) throw Error('GitHub could not read your contribution calendar. Check token permissions.')
  return user.contributionsCollection.contributionCalendar.weeks.flatMap(w=>w.contributionDays)
    .filter(d=>d.date>=week && d.date<shift(week,7) && d.date<=today && d.contributionCount>0)
    .map(d=>({id:'github'+d.date,day:d.date,time:'',source:'GitHub',value:d.contributionCount,
      title:'GitHub contributions',detail:'@'+user.login+' · Daily contribution calendar',
      url:'https://github.com/'+user.login+'?tab=overview&from='+d.date+'&to='+d.date}))
}
