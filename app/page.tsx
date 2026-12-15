'use client'
import {useEffect,useState,useRef} from 'react'
import {ArrowUpRight,ChevronRight,Search,X,Plus,Check,Music,FileMusic,Library,Disc3,ArrowRight,Headphones,AudioLines,VolumeX,ChevronDown} from 'lucide-react'
import {platforms as p,parse,song,demo,type Song} from './music'
import '@fontsource/outfit/700.css'
import Sky from './Sky'
import dynamic from 'next/dynamic'
const Universe=dynamic(()=>import('./Universe'),{ssr:false})
import {Icon} from './Icon'
function status(i:number){
 if(i===16)return 'Direct connection available'
 if(i===0||i===18||i===19)return 'Listening-history import available'
 if(i>=17)return i===21?'Create a playlist':'Playlist import available'
 if([1,2,4,5,6,15].includes(i))return 'Planned integration'
 return 'Currently unsupported'
}
export default function Home(){
 const [rows,set]=useState<Song[]>([]),[active,select]=useState(-1),[q,search]=useState(''),[more,expand]=useState(false),[view,show]=useState(''),[error,fail]=useState(''),[busy,wait]=useState(false),[sound,mute]=useState(false)
 const audio=useRef<AudioContext|null>(null),dialog=useRef<HTMLDialogElement>(null)
 const sources=[...new Set(rows.map(r=>r.source))]
 useEffect(()=>{try{set(JSON.parse(localStorage.echo||'[]'))}catch{fail('Unable to open saved music.')}return ()=>{audio.current?.close()}},[])
 function save(next:Song[]){
 set(next)
 try{localStorage.echo=JSON.stringify(next)}catch{fail('Browser storage full. Changes are available for this session only.')}
 }
 function open(i:number){fail('');select(i);dialog.current?.showModal()}
 function close(){dialog.current?.close();select(-1)}
 function toggle(){
 if(sound){audio.current?.close();mute(false);return}
 const a=new AudioContext();audio.current=a
 for(const f of [110,164.81,220,277.18,329.63,440.3]){
 const o=a.createOscillator(),g=a.createGain();o.frequency.value=f;g.gain.value=0;g.gain.linearRampToValueAtTime(.013,a.currentTime+2);o.connect(g).connect(a.destination);o.start()
 }mute(true)
 }
 async function add(form:HTMLFormElement){
 const data=new FormData(form),source=p[active]
 wait(true);fail('')
 try{
 let incoming:Song[]=[]
 if(active===21)incoming=song(Object.fromEntries(data),source)
 else if(active===16){
 const user=String(data.get('user')).trim()
 const res=await fetch('https://api.listenbrainz.org/1/user/'+encodeURIComponent(user)+'/listens?count=100',{signal:AbortSignal.timeout(15000)})
 if(!res.ok)throw Error(res.status===404?'Profile not found.':'ListenBrainz unavailable. Try again later.')
 incoming=(await res.json()).payload.listens.flatMap((r:any)=>song(r,source+' · '+user))
 }else for(const file of data.getAll('file') as File[]){
 if(active===17){
 const {parseBlob}=await import('music-metadata')
 try{const {common:m}=await parseBlob(file,{skipCovers:true});incoming.push(...song({artist:m.artist||'Unknown artist',title:m.title||file.name,genre:m.genres?.[0],album:m.album,isrc:m.isrcs?.[0]},source))}catch{throw Error('Cannot read audio metadata for '+file.name)}
 }else incoming.push(...parse(await file.text(),file.name,source))
 }
 if(!incoming.length)throw Error('No usable songs found. Check the format and include artist and title.')
 const all=new Map([...rows,...incoming].map(r=>[JSON.stringify(r),r]))
 close();save([...all.values()])
 }catch(e){fail(e instanceof Error?e.message:'Could not read music.')}finally{wait(false)}
 }
 const list=p.map((name,i)=>({name,i})).filter(({name,i})=>q?name.toLowerCase().includes(q.toLowerCase()):more||i<6)
 return <>{!view&&<Sky/>}<header className={view ? undefined : "landing-tools"}>{view && <button className="brand" onClick={()=>{show('');search('');expand(false)}}><video src="/brand.mp4" poster="/logo.jpg" muted autoPlay playsInline loop/>EchoSphere</button>}
 <div className="tools"><button className="round" aria-label="Toggle ambient sound" aria-pressed={sound} onClick={toggle}>{sound?<AudioLines/>:<VolumeX/>}</button><button className="pill" onClick={()=>show(view?'':'demo')}>{view?'Music profiles':'Explore demo'}<ArrowUpRight size={17}/></button></div></header>
 {view?<Universe key={view} rows={view==='demo'?demo:rows} demoMode={view==='demo'}/>:<main>
 <button className="emblem" aria-label="Reset platform search" onClick={()=>{search('');expand(false)}}><video src="/brand.mp4" poster="/logo.jpg" muted autoPlay playsInline loop/></button>
 <h1>EchoSphere</h1><p className="tagline">Your Music. Your Universe.</p>
 <p>Choose your music profiles to create your personal 3D universe.</p>
 <section className="selector">
 <label className="search"><Search size={19}/><input aria-label="Search music platforms" placeholder="Search music platforms" value={q} onChange={e=>search(e.target.value)}/>{q&&<button onClick={()=>search('')}><X size={18}/></button>}</label>
 <div className="grid">{list.map(({name,i})=><button className="platform" key={name} onClick={()=>open(i)}><Icon name={name}/>{name}{sources.some(s=>s.split(' · ')[0]===name)?<Check className="end"/>:<ChevronRight className="end" size={16}/>}</button>)}</div>
 {!list.length&&<p>No platforms found</p>}
 {!q&&<button className="more" onClick={()=>expand(!more)}>{more?'Show fewer':'More Music Platforms'} <ChevronDown size={17} style={{transform:more?'rotate(180deg)':''}}/></button>}
 </section>
 {sources.length>0&&<div className="profiles">{sources.map(s=><button className="pill" key={s} aria-label={'Remove '+s} onClick={()=>{if(confirm('Remove all music from '+s+'?'))save(rows.filter(r=>r.source!==s))}}>{s}<X size={14}/></button>)}<button className="primary" onClick={()=>show('mine')}>Create {sources.length>1?'combined ':''}universe <ArrowRight size={18}/></button></div>}
 {active<0&&error&&<p>{error}</p>}
 <button className="local" onClick={()=>open(17)}><Library size={18}/> Import local music <ChevronRight size={15}/></button>
 </main>}
 <dialog ref={dialog} onCancel={e=>{if(busy)e.preventDefault();else select(-1)}}>
 {active>=0&&<form key={active} onSubmit={e=>{e.preventDefault();add(e.currentTarget)}}>
 <button className="dismiss" type="button" disabled={busy} onClick={close}><X/></button>
 <Icon name={p[active]}/><h2>{p[active]}</h2><small>{status(active)}</small>
 {active===21?<><input name="artist" required placeholder="Artist"/><input name="title" required placeholder="Track title"/><input name="album" placeholder="Album (optional)"/><input name="genre" placeholder="Genre (optional)"/></>:active===16?<><p>Load the latest 100 public listens by username. This is read-only and does not verify ownership.</p><input name="user" required placeholder="ListenBrainz username"/></>:<>
 <p>{active===17?'Select audio files to read their tags on this device.':active===0?'Select Spotify Extended Streaming History JSON, or a compatible CSV or M3U playlist.':active===20?'Use #EXTINF labels or Artist - Title filenames.':(active<17?'Direct access is unavailable. Label your own compatible file with this service. ':'')+'Use JSON objects in an array or CSV rows with artist, title, genre, album, timestamp and isrc. Only artist and title are required.'}</p>
 <input name="file" required multiple type="file" accept={active===17?'audio/*':active===18?'.json':active===19?'.csv':active===20?'.m3u,.m3u8':'.json,.csv,.m3u,.m3u8'}/>
 </>}
 {error&&<p role="alert">{error}</p>}
 <button className="primary" disabled={busy}>{busy?'Loading…':active===21?'Add song':active===16?'Load public profile':'Import music'}<ArrowRight size={18}/></button>
 <small>Music metadata is saved in this browser.</small></form>}</dialog></>
}




