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
