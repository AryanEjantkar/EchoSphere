import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parse,group,platforms} from './app/music.ts'
test('22 sources',()=>assert.equal(new Set(platforms).size,22))
test('Spotify, CSV same event and unique repeat',()=>{
 const s=parse('[{"master_metadata_album_artist_name":"AB","master_metadata_track_name":"CD","ts":"2020-01-01T00:00:00Z"}]','a.json','Spotify')
 const t=parse('artist,title,timestamp\nab,cd,1577836800\nab,cd,1577836801','a.csv','Other')
 const [g]=group([...s,...t,...s]);assert.equal(g.times.size,2);assert.equal(g.sources.size,2)
})
test('ISRC aliases and conflicts',()=>{
 const t=parse('artist,title,isrc\na,b,USABC2400001\na,c,USABC2400001\na,b,USABC2400002','a.csv','test')
 assert.equal(group(t).length,2)
})
test('playlist does not imply play',()=>{
 const [g]=group(parse('#EXTM3U\n#EXTINF:34,Artist - Title\na.mp3','a.m3u8','local'))
 assert.equal(g.title,'Title');assert.equal(g.times.size,0)
})
test('nested listens',()=>assert.equal(parse('{"payload":{"listens":[{"track_metadata":{"artist_name":"B","track_name":"A"},"listened_at":123}]}}','a.json','ListenBrainz')[0].time,123000))
test('genre metadata survives deduplication without attributing plays',()=>{
 const rows=parse('artist,title,genre\nA,B,\nA,B,Jazz','a.csv','CSV')
 const [g]=group(rows)
 assert.equal(g.genre,'Jazz')
 assert.equal(g.times.size,0)
})
test('cross-platform observations preserve both sources but count only one play',()=>{
 const json='[{"artist":"Band","title":"Song","genre":"House","timestamp":1710000000}]'
 const tracks=group(['A','B'].flatMap(s=>parse(json,'a.json',s)))
 assert.equal(tracks.length,1)
 assert.equal(tracks[0].sources.size,2)
 assert.equal(tracks[0].times.size,1)
})
test('supported export metadata, missing fields and non-events',()=>{
 const [apple]=parse('Artist Name,Track Description,Event Start Timestamp,Event Type\nExample,Orbit,2025-03-05T12:34:56Z,PLAY\nExample,Orbit,2025-03-05T12:35:00Z,SKIP','apple.csv','Apple Music')
 assert.equal(apple.time,Date.parse('2025-03-05T12:34:56Z'))
 assert.equal(parse('Artist Name,Song Title,Date Played\nA,B,2024-01-02T10:00:00Z','a.csv','Amazon Music')[0].title,'B')
 const watch={title:'Watched Track',header:'YouTube Music',titleUrl:'https://music.youtube.com/watch?v=example',time:'2025-01-01T00:00:00Z',subtitles:[{name:'Artist - Topic'}]}
 const songs=parse(JSON.stringify([watch,{...watch,subtitles:[]},{...watch,title:'Searched for X'}]),'watch-history.json','YouTube Music')
 assert.deepEqual(songs.map(t=>t.artist),['Artist'])
 const scrobble={artist:{'#text':'A'},album:{'#text':'C'},name:'Song',date:{uts:'1700000000'}}
 const recent=parse(JSON.stringify({recenttracks:{track:[scrobble,{...scrobble,'@attr':{nowplaying:'true'}}]}}),'last.json','Last.fm')
 assert.equal(recent.length,1);assert.equal(recent[0].time,1700000000000)
 assert.equal(parse('[{"artistName":"A","trackName":"B","msPlayed":0}]','spotify.json','Spotify').length,0)
})
test('unambiguous recording and artist identifiers bridge independent metadata',()=>{
 const mb='12345678-1234-1234-1234-123456789012'
 const rows=parse(JSON.stringify([{artist:'A',title:'B',artist_mbid:mb,recording_mbid:mb,isrc:'USABC2400001',timestamp:1700000000},{artist:'Alias',title:'Alternate',artist_mbid:mb,recording_mbid:mb,timestamp:1700000000},{artist:'Alias',artist_mbid:mb,title:'Other'}]),'a.json','JSON')
 const groups=group(rows)
 assert.equal(groups.length,2);assert.equal(groups[0].times.size,1)
 assert.deepEqual(groups.map(g=>g.artist),['A','A'])
})
test('all 22 sources can preserve user metadata without adding plays',()=>{
 for(const source of platforms){
 const [g]=group(parse('artist,title\nA,B','x.csv',source))
 assert.equal(g.times.size,0);assert(g.sources.has(source))
 }
})

test('offline MusicBrainz route contract with isolated HTTP fixtures',async t=>{
 const {readFileSync}=await import('node:fs')
 const {stripTypeScriptTypes}=await import('node:module')
 const {NextRequest}=await import('next/server.js')
 const {createHash}=await import('node:crypto')
 const source=stripTypeScriptTypes(readFileSync('app/api/identity/route.ts','utf8'))
 .replace('"next/server"',JSON.stringify(import.meta.resolve('next/server.js')))
 .replace('process.env.MUSICBRAINZ_CLIENT_ID','"test-id"').replace('process.env.MUSICBRAINZ_CLIENT_SECRET','"test-only"')
 const route=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
 const origin='http://127.0.0.1:3100'
 const req=(params,cookie='',method='POST')=>new NextRequest(origin+'/api/identity?'+params,{method,headers:{host:'127.0.0.1:3100',origin,cookie}})
 const cookie=res=>res.headers.get('set-cookie').split(';')[0]
 const start=await route.POST(req('action=start'))
 const url=new URL(start.headers.get('location'))
 assert.equal(url.origin,'https://musicbrainz.org')
 assert.equal(url.searchParams.get('scope'),'profile')
 assert.equal(url.searchParams.get('access_type'),'online')
 assert.match(start.headers.get('set-cookie'),/HttpOnly/i)
 const calls=[]
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
 const endpoint=url.split('/').pop()
 calls.push(endpoint)
 if(endpoint==='token'){
 const hash=createHash('sha256').update(opts.body.get('code_verifier')).digest('base64url')
 assert.equal(hash,new URL(start.headers.get('location')).searchParams.get('code_challenge'))
 return Response.json({access_token:'fixture-only'})
 }
 if(endpoint==='userinfo')return Response.json({sub:'fixture'})
 if(endpoint==='revoke')return Response.json({})
 throw Error('Unexpected request')
 })
 const finish=await route.GET(req('code=fixture&state='+url.searchParams.get('state'),cookie(start),'GET'))
 assert.deepEqual(calls,['token','userinfo','revoke'])
 assert.equal(finish.headers.get('location'),origin+'/#identity-ready')
 const data=await route.POST(req('action=consume',cookie(finish)))
 assert.deepEqual(await data.json(),{user:'fixture'})
 assert.equal((await route.POST(req('action=consume',cookie(finish)))).status,401)
})
