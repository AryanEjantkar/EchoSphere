'use client'
import {useEffect,useState,useRef} from 'react'
import {ArrowUpRight,ChevronRight,Search,X,Plus,Check,Music,FileMusic,Library,Disc3,ArrowRight,Headphones,AudioLines,VolumeX,ChevronDown} from 'lucide-react'
import {platforms as p,parse,song,merge,publicListens,demo,type Song} from './music'
import '@fontsource/outfit/700.css'
import Sky from './Sky'
import dynamic from 'next/dynamic'
const Universe=dynamic(()=>import('./Universe'),{ssr:false})
import {Account} from './Spotify'
import {Icon} from './Icon'

const hints:Record<number,string>={
 0:'Select Spotify streaming history or extended history JSON. ',
 1:'Apple CSV needs Artist Name and Song Name or Track Description. Dated plays need Event Start Timestamp. ',
 2:'Takeout JSON accepts English Watched entries from YouTube Music with an artist Topic channel. Other videos are skipped. ',
 3:'Amazon direct access is restricted. Use CSV with Artist Name, Song Title and optionally Date Played. ',
 15:'Import a personal Last.fm recenttracks JSON or compatible CSV. No live Last.fm API access. '
}
function status(i:number){
 if(i===2)return 'YouTube · Read only or optional file import'
 if(i===0)return 'Spotify account · Read only'
 if(i===16)return 'Live public profile · ListenBrainz'
 if(i===18||i===19)return 'Local listening-history import'
 if(i>=17)return i===21?'Manual playlist':'Local library or playlist import'
 return hints[i]?'Import only · No direct account connection':'Direct access unsupported · Generic files only'
}
export default function Home(){
 const [rows,set]=useState<Song[]>([]),[active,select]=useState(-1),[q,search]=useState(''),[more,expand]=useState(false),[view,show]=useState(''),[error,fail]=useState(''),[busy,wait]=useState(false),[sound,mute]=useState(false)
 const audio=useRef<AudioContext|null>(null),dialog=useRef<HTMLDialogElement>(null)
 const sources=[...new Set(rows.map(r=>r.source))]
 const [notice,notify]=useState('')
 const [authReady,ready]=useState(false)
 useEffect(()=>{
 let stored:Song[]=[]
 try{stored=JSON.parse(localStorage.echo||'[]');set(stored)}catch{fail('Unable to open saved music.')}
 const hash=location.hash
 if(hash==='#listenbrainz'){history.replaceState(null,'',location.pathname);open(16)}
 if(hash==='#google'){history.replaceState(null,'',location.pathname);open(2)}
 if(hash.startsWith('#spotify-')){history.replaceState(null,'',location.pathname);open(0);notify(hash==='#spotify-open'?'':hash.slice(9))}
 if(hash==='#identity-error'||hash==='#identity-ready'){
 history.replaceState(null,'',location.pathname)
 if(hash==='#identity-error')fail('Identity verification failed or was canceled. Check MusicBrainz grants before retrying.')
 else{
 wait(true)
 open(16)
 fetch('/api/identity?action=consume',{method:'POST'}).then(async res=>{
 if(!res.ok)throw Error('Sign-in expired. Please try again.')
 const profile=await res.json()
 const incoming=await publicListens(profile.user,true)
 if(!incoming.length)throw Error('No dated listens were returned for this account.')
 close();save(merge(stored,incoming))
 }).catch(e=>fail(e.message)).finally(()=>wait(false))
 }
 }
 return ()=>{audio.current?.close()}
 },[])

 function save(next:Song[]){
 set(next)
 try{localStorage.echo=JSON.stringify(next)}catch{fail('Browser storage full. Changes are available for this session only.')}
 }
 async function enter(){
 const linked=localStorage.getItem('echo.refresh')
 if(linked?.startsWith('ListenBrainz · ')&&sources.includes(linked)){
 wait(true)
 try{
 const latest=await publicListens(linked.slice('ListenBrainz · '.length))
 if(latest.length&&latest[0].source===linked&&localStorage.getItem('echo.refresh')===linked)save(merge(rows,latest))
 }catch{if(!confirm('ListenBrainz refresh failed. Open the last saved universe?'))return}finally{wait(false)}
 }
 show('mine')
 }
 function open(i:number){fail('');notify('');select(i);if(i===16)fetch("/api/identity?action=status",{cache:"no-store"}).then(r=>r.json()).then(d=>ready(d.ready===true)).catch(()=>ready(false));dialog.current?.showModal()}
 function close(){dialog.current?.close();select(-1)}
 function toggle(){
 if(sound){audio.current?.close();mute(false);return}
 const a=new AudioContext();audio.current=a
 for(const f of [110,164.81,220,277.18,329.63,440.3]){
 const o=a.createOscillator(),g=a.createGain();o.frequency.value=f;g.gain.value=0;g.gain.linearRampToValueAtTime(.013,a.currentTime+2);o.connect(g).connect(a.destination);o.start()
 }mute(true)
 }
 async function add(form:HTMLFormElement){
 const data=new FormData(form),label=String(data.get('label')||'').trim(),source=p[active]+(label?' · '+label:'')
 wait(true);fail('')
 try{
 let incoming:Song[]=[]
 if(active===21)incoming=song(Object.fromEntries(data),source)
 else if(active===16){
 incoming=await publicListens(String(data.get('user')))
 if(!incoming.length)throw Error('No dated listens yet. Check your ListenBrainz profile after playing music and try again.')
 const linked=incoming[0].source
 if(data.has('sync'))localStorage.setItem('echo.refresh',linked)
 else if(localStorage.getItem('echo.refresh')===linked)localStorage.removeItem('echo.refresh')
 }else for(const file of data.getAll('file') as File[]){
 if(active===17){
 const {parseBlob}=await import('music-metadata')
 try{const {common:m}=await parseBlob(file,{skipCovers:true});incoming.push(...song({artist:m.artist||'Unknown artist',title:m.title||file.name,genre:m.genres?.[0],album:m.album,isrc:m.isrcs?.[0]},source))}catch{throw Error('Cannot read audio metadata for '+file.name)}
 }else incoming.push(...parse(await file.text(),file.name,source))
 }
 if(!incoming.length)throw Error('No usable songs found. Check the format and include artist and title.')
 close();save(merge(rows,incoming))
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
 {sources.length>0&&<div className="profiles">{sources.map(s=><button className="pill" key={s} disabled={busy} aria-label={'Remove '+s} onClick={()=>{if(confirm('Disconnect and remove saved music from '+s+'?')){if(localStorage.getItem('echo.refresh')===s)localStorage.removeItem('echo.refresh');save(rows.filter(r=>r.source!==s))}}}>{s}<X size={14}/></button>)}<button className="primary" disabled={busy} onClick={enter}>Create {sources.length>1?'combined ':''}universe <ArrowRight size={18}/></button></div>}
 {active<0&&error&&<p>{error}</p>}
 <button className="local" onClick={()=>open(17)}><Library size={18}/> Import local music <ChevronRight size={15}/></button>
 </main>}
 <dialog ref={dialog} onCancel={e=>{if(busy)e.preventDefault();else select(-1)}}>
 {active>=0&&<form key={active} onSubmit={e=>{e.preventDefault();add(e.currentTarget)}}>
 <button className="dismiss" type="button" disabled={busy} onClick={close}><X/></button>
 <Icon name={p[active]}/><h2>{p[active]}</h2><small>{status(active)}</small>
 {active===0&&<Account notice={notice} free={()=>open(16)}/>}
 {active===2&&<>
 <small>Read liked videos, private playlists and channel details in local memory for up to 24 hours. Activity requires separate consent.</small>
 <button className="primary" type="button" onClick={()=>{const form=document.createElement('form');form.method='post';form.action='/api/auth/google/start';document.body.appendChild(form);form.submit();form.remove()}}>Connect Google Account</button>
 <a className="pill" href="/youtube">Open YouTube library &amp; activity</a>
 <small>By connecting you agree to the <a href="https://www.youtube.com/t/terms">YouTube Terms</a>. See <a href="https://policies.google.com/privacy">Google Privacy</a>. Disconnect in the library to clear access.</small>
 </>}
 {active===21?<><input name="artist" required placeholder="Artist"/><input name="title" required placeholder="Track title"/><input name="album" placeholder="Album (optional)"/><input name="genre" placeholder="Genre (optional)"/></>:active===16?<><p>Free listening history · no file required</p>
 <p>ListenBrainz publishes your listening history. If you are comfortable with that, sign in there with MusicBrainz and enable Spotify submissions. Play a few songs, then enter your ListenBrainz username here.</p>
 <a className="pill" href="https://listenbrainz.org/add-data/" target="_blank" rel="noreferrer">Set up ListenBrainz ↗</a>
 <small>Loads up to 100 recent public listens from all connected services. No private Spotify library access. Loading a profile does not verify ownership.</small>
 {authReady?<><button type="button" className="pill" disabled={busy} onClick={()=>{const form=document.createElement('form');form.action='/api/identity?action=start';form.method='POST';document.body.append(form);form.submit()}}>Verify with MusicBrainz</button><small>One-time identity check. EchoSphere immediately requests token revocation. Sign in again to update a verified snapshot.</small></>:<small>Optional MusicBrainz sign-in is not configured. Public profiles work without signing in.</small>}
 <input name="user" required placeholder="ListenBrainz username" defaultValue={sources.find(s=>s.startsWith('ListenBrainz · ')&&!s.includes('Signed in · '))?.slice('ListenBrainz · '.length)||''}/>
 <label style={{display:'flex',alignItems:'center',gap:8}}><input style={{width:18,height:18}} type="checkbox" name="sync"/>Refresh this profile when I open my universe</label></>:<>
 <p>{active===17?'Select audio files to read tags on this device.':active===20?'Use #EXTINF labels or Artist - Title filenames.':((hints[active]|| (active<17?'No direct connection. Use a compatible file you own. ':''))+'JSON and CSV need artist and title. Optional fields include timestamp, genre, album and ISRC.')}</p>
 {active<16&&<input name="label" maxLength={48} placeholder="Account label (optional)"/>}
 <input name="file" required multiple type="file" accept={active===17?'audio/*':active===18?'.json':active===19?'.csv':active===20?'.m3u,.m3u8':'.json,.csv,.m3u,.m3u8'}/>
 </>}
 {error&&<p role="alert">{error}</p>}
 <button className="primary" disabled={busy}>{busy?'Loading…':active===21?'Add song':active===16?'Load public profile':'Import music'}<ArrowRight size={18}/></button>
 <small>{active===0?'Only optional file imports are saved in this browser.':'Music metadata is saved in this browser.'}</small></form>}</dialog></>
}




