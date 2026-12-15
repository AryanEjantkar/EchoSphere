import Papa from 'papaparse'
export const platforms=['Spotify','Apple Music','YouTube Music','Amazon Music','SoundCloud','Deezer','TIDAL','Pandora','Qobuz','Audiomack','Bandcamp','Napster','JioSaavn','Gaana','Hungama Music','Last.fm','ListenBrainz','Local music library','JSON listening-history import','CSV listening-history import','M3U/M3U8 playlist import','Manual playlist creation']
export type Song={genre?:string,artist:string,title:string,album:string,isrc:string,time:number,source:string}
export const norm=(s:string)=>s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ')
export function song(r:any,source:string):Song[]{
 const m=r?.track_metadata??r
 const str=(x:any)=>typeof x==='string'?x.trim():''
 const artist=str(m?.artist||m?.artist_name||m?.artistName||m?.master_metadata_album_artist_name)
 const title=str(m?.title||m?.track||m?.track_name||m?.trackName||m?.master_metadata_track_name)
 const t=r?.listened_at||r?.timestamp||r?.ts||r?.endTime
 const time=!t?0:/^\d+$/.test(String(t))?Number(t)*(Number(t)<1e11?1000:1):Date.parse(r.endTime?t.replace(' ','T')+'Z':t)
 const code=str(m?.isrc||m?.ISRC||m?.additional_info?.isrc).replace(/-/g,'').toUpperCase()
 return artist&&title&&Number.isFinite(new Date(time).getTime())?[{artist,title,genre:str(m?.genre||m?.additional_info?.genre),time,album:str(m.album||m.release_name||m.master_metadata_album_album_name),isrc:/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(code)?code:'',source}]:[]
}
export function parse(input:string,name:string,source:string){
 let rows:any[]
 if(/json$/i.test(name)){const j=JSON.parse(input); rows=j.payload?.listens??j.listens??j.tracks??j}
 else if(/csv$/i.test(name)) rows=Papa.parse(input,{header:true,transformHeader:h=>['Genre','Artist','Title','Track','Album','Timestamp'].includes(h)?h.toLowerCase():h}).data
 else {
 rows=[]
 let tag=''
 for(let l of input.split(/\r?\n/).map(l=>l.trim())){
 if(l.startsWith('#EXTINF:')) tag=l.slice(l.indexOf(',')+1)
 else if(l&&!l.startsWith('#')){
 const [artist,...rest]=(tag||l.split(/[\\/]/).pop()!.replace(/\.\w+$/,'')).split(' - ')
 rows.push({artist:rest.length?artist:'Unknown artist',title:rest.length?rest.join(' - '):artist});tag=''
 }}}
 if(!Array.isArray(rows))throw Error('Expected a JSON array of tracks.')
 return rows.flatMap(r=>song(r,source))
}
export function group(rows:Song[]){
 const codes=new Map<string,Set<string>>()
 const key=(r:Song)=>JSON.stringify([norm(r.artist),norm(r.title)])
 for(const r of rows)if(r.isrc){const k=key(r);if(!codes.has(k))codes.set(k,new Set);codes.get(k)!.add(r.isrc)}
 const groups=new Map<string,Song&{sources:Set<string>,times:Set<number>,albums:Map<string,string>}>()
 for(const r of rows){
 const k=key(r),ids=codes.get(k),id=r.isrc||(ids?.size===1?[...ids][0]:k)
 if(!groups.has(id))groups.set(id,{...r,sources:new Set,times:new Set,albums:new Map})
 const g=groups.get(id)!
 if(!g.genre&&r.genre)g.genre=r.genre; g.sources.add(r.source)
 if(r.time)g.times.add(Math.floor(r.time/1000))
 if(r.album)g.albums.set(norm(r.album),r.album)
 }
 return [...groups.values()].sort((a,b)=>b.times.size-a.times.size)
}
export const demo=['Beach House|Space Song|Depression Cherry','Beach House|Myth|Bloom','M83|Midnight City|Hurry Up, We’re Dreaming','M83|Wait|Hurry Up, We’re Dreaming','ODESZA|A Moment Apart|A Moment Apart','Daft Punk|Voyager|Discovery','Daft Punk|Veridis Quo|Discovery','The Weeknd|Starboy|Starboy','SZA|Saturn|Saturn','Coldplay|Yellow|Parachutes','Coldplay|Sparks|Parachutes','Tame Impala|Borderline|The Slow Rush','Frank Ocean|Pink + White|Blonde','Lorde|Ribs|Pure Heroine','Arctic Monkeys|505|Favourite Worst Nightmare','Kavinsky|Nightcall|OutRun'].flatMap((s,i)=>{const [artist,title,album]=s.split('|');return Array.from({length:25-i},(_,j)=>song({artist,title,album,genre:['Dream Pop','Dream Pop','Electronic','Electronic','Electronic','Electronic','Electronic','R&B','R&B','Alternative','Alternative','Alternative','R&B','Dream Pop','Alternative','Electronic'][i],timestamp:1700000000+i*32000+j*864000},'Demo')[0])})

