import {useEffect,useMemo,useRef,useState} from 'react'
import {Vector3} from 'three'
import {group,norm,type Song} from './music'
import {Icon} from './Icon'
import {Plus,Minus,Check,Download} from 'lucide-react'
function hash(s:string){let n=0;for(const c of s)n=(31*n+c.charCodeAt(0))>>>0;return n}
export default function Universe({rows,demoMode,playlist,add,isolated=false}:{isolated?:boolean,rows:Song[],demoMode:boolean,playlist:Song[],add:(songs:Song[])=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),zoom=useRef(1)
 const [source,filter]=useState(''),[month,date]=useState(''),[focus,pick]=useState(0),[star,mode]=useState(false),[query,search]=useState('')
 const sources=[...new Set(rows.map(r=>r.source))]
 const months=[...new Set(rows.filter(r=>r.time).map(r=>new Date(r.time).toISOString().slice(0,7)))].sort()
 const tracks=useMemo(()=>group(rows.filter(r=>(!source||source===r.source)&&(!month||r.time&&new Date(r.time).toISOString().slice(0,7)<=month)&&norm(r.artist+' '+r.title).includes(norm(query)))),[source,month,rows,query])
 const track=tracks[focus],related=tracks.filter(t=>norm(t.artist)===norm(track?.artist||''))
 function choose(i:number,s=false){pick(i);mode(s)}
 useEffect(()=>{
 const c=canvas.current!,ctx=c.getContext('2d')!
 const artists=new Map<string,number[]>()
 tracks.forEach((t,i)=>{const k=norm(t.artist);if(!artists.has(k))artists.set(k,[]);artists.get(k)!.push(i)})
 const systems=[...artists].sort(([a],[b])=>hash(a)-hash(b)).map(([key,ids],i)=>{
 const a=i*2.4,r=Math.sqrt(i)*155
 return {ids,h:hash(key)%360,pos:new Vector3(r*Math.cos(a),r*Math.sin(a)*.8,(hash(key)%150)-75)}
 })
 const active=systems.find(s=>s.ids.includes(focus))
 const shown=[...systems.slice(0,80)]
 if(active&&!shown.includes(active))shown.push(active)
 let x=0,y=0,drag=false,moved=false,angle=0,tilt=0,id=0,time=0,last=0
 const hits:{u:number,v:number,i:number,s:boolean}[]=[]
 c.onpointerdown=e=>{drag=true;moved=false;x=e.clientX;y=e.clientY;c.setPointerCapture(e.pointerId)}
 c.onpointermove=e=>{if(drag){angle+=(e.clientX-x)*.008;tilt+=(e.clientY-y)*.008;moved||=Math.abs(e.clientX-x)+Math.abs(e.clientY-y)>2;x=e.clientX;y=e.clientY}}
 c.onpointerup=e=>{drag=false;if(!moved){const hit=hits.filter(h=>Math.hypot(h.u-e.offsetX,h.v-e.offsetY)<22).pop();if(hit)choose(hit.i,hit.s)}}
 c.onwheel=e=>{e.preventDefault();zoom.current=Math.max(.2,Math.min(6,zoom.current*Math.exp(-.001*e.deltaY)))}
 const ax=new Vector3(1,0,0),ay=new Vector3(0,1,0),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
 function draw(now:number){
 id=requestAnimationFrame(draw)
 if(now-last<30)return
 if(!drag&&!reduce)time+=Math.min(50,now-last)*.00009
 last=now
 const w=c.clientWidth,h=c.clientHeight,d=Math.min(2,devicePixelRatio)
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);hits.length=0
 const scale=Math.min(w,h)/Math.max(290,330*Math.sqrt(Math.min(12,shown.length)))*zoom.current
 for(const {ids,h:color,pos} of shown){
 const v=pos.clone().sub(active?.pos||new Vector3()).applyAxisAngle(ay,angle+time*.1).applyAxisAngle(ax,tilt)
 const k=scale*1400/Math.max(450,1400+v.z*scale)
 const u=w/2+v.x*k,b=h/2+v.y*k
 if(u< -150||u>w+150||b< -150||b>h+150)continue
 function orb(a:number,b:number,r:number,hue:number,i:number,s:boolean){
 const g=ctx.createRadialGradient(a-r*.3,b-r*.3,0,a,b,r)
 g.addColorStop(0,'white');g.addColorStop(.52,'hsl('+hue+' 95% 70%)');g.addColorStop(1,'hsl('+hue+' 85% '+(s?61:21)+'%)')
 ctx.shadowBlur=s?32:10;ctx.shadowColor='hsl('+hue+' 100% 62%)';ctx.fillStyle=g;ctx.beginPath();ctx.arc(a,b,r,0,7);ctx.fill();ctx.shadowBlur=0
 if(s?star&&ids.includes(focus):!star&&i===focus){ctx.strokeStyle='white';ctx.beginPath();ctx.arc(a,b,r+5,0,7);ctx.stroke()}
 hits.push({u:a,v:b,i,s})
 }
 const size=Math.max(6,Math.min(32,15*k))
 orb(u,b,size,color,ids[0],true)
 const planets=ids.slice(0,18);if(ids.includes(focus)&&!planets.includes(focus))planets.push(focus)
 planets.forEach((i,j)=>{
 const r=(42+j*9)*k,a=time/(1+j*.3)+j*2.4+color
 ctx.strokeStyle='#e6dfff35';ctx.beginPath();ctx.ellipse(u,b,r,r*.7,0,0,7);ctx.stroke()
 orb(u+Math.cos(a)*r,b+Math.sin(a)*r*.7,Math.max(4,Math.min(17,k*(5+Math.log1p(tracks[i].times.size)))),(color+80+j*34)%360,i,false)
 })
 ctx.textAlign='center';ctx.fillStyle='white';ctx.font='14px Outfit';ctx.fillText(tracks[ids[0]].artist,u,b+size+21)
 }}
 id=requestAnimationFrame(draw);return ()=>cancelAnimationFrame(id)
 },[tracks,focus,star])
 const listed=(t:Song)=>t.isrc||t.recordingId||JSON.stringify([norm(t.artist),norm(t.title)])
 const included=track&&playlist.some(t=>listed(t)===listed(track))
 return <article><div className="filters">
 <input placeholder="Find artist or song" value={query} onChange={e=>{search(e.target.value);choose(0)}}/>
 <select aria-label="Platform" value={source} onChange={e=>{filter(e.target.value);choose(0)}}><option value="">{demoMode?'Demo universe':'All platforms'}</option>{sources.map(s=><option key={s}>{s}</option>)}</select>
 {!!months.length&&<select aria-label="Listening timeline" value={month} onChange={e=>{date(e.target.value);choose(0)}}><option value="">All time</option>{months.map(m=><option key={m} value={m}>Through {m}</option>)}</select>}
 </div>
 <div className="space"><canvas ref={canvas}/><div className="tools"><button className="round" aria-label="Zoom in" onClick={()=>zoom.current=Math.min(6,zoom.current*1.25)}><Plus/></button>Drag to rotate · Select a star or planet<button className="round" aria-label="Zoom out" onClick={()=>zoom.current=Math.max(.2,zoom.current*.8)}><Minus/></button></div></div>
 <aside className="panel">{track?<><small>{star?'ARTIST STAR':'SONG PLANET'}</small><h2>{star?track.artist:track.title}</h2>
 {star?<p>{related.length} songs</p>:<><button onClick={()=>mode(true)}>{track.artist}</button><p>{[...track.albums.values()].join(', ')}</p></>}
 <div className="icons">{[...new Set((star?related:[track]).flatMap(t=>[...t.sources]))].map(s=><span key={s} title={s}>{isolated||s==="Hungama Music"?s:<Icon name={s}/>}</span>)}</div>
 {!isolated&&<p>{(star?related:[track]).reduce((n,t)=>n+t.times.size,0)} recorded plays</p>}
 {!isolated&&!star&&<button className="primary" onClick={()=>add(included?playlist.filter(t=>listed(t)!==listed(track)):[...playlist,track])}>{included?<Check/>:<Plus/>}{included?'Remove from playlist':'Add to playlist'}</button>}
 </>:<p>No matches</p>}
 {!!playlist.length&&<a download="EchoSphere.csv" href={'data:text/csv;charset=utf-8,'+encodeURIComponent('artist,title,album,isrc\n'+playlist.map(t=>[t.artist,t.title,t.album,t.isrc].map(x=>'"'+x.replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\n'))}><Download size={16}/> Export playlist ({playlist.length})</a>}
 <small>{star?'ARTIST SONGS':'SONGS'} · {star?related.length:tracks.length}</small><div className="songs">{tracks.map((t,i)=>!star||related.includes(t)?<button key={i} onClick={()=>choose(i)}>{t.title} · {t.artist}</button>:null)}</div>
 </aside></article>
}


