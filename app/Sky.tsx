'use client'
import {useRef,useEffect} from 'react'
export default function Sky(){
 const canvas=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
 const c=canvas.current!,ctx=c.getContext('2d')!
 let frame=0,x=0,y=0,last=0
 const stars=Array.from({length:600},()=>[Math.random(),Math.random(),Math.random()])
 function move(e:PointerEvent){x=e.clientX/innerWidth-.5;y=e.clientY/innerHeight-.5}
 function draw(t:number){
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)frame=requestAnimationFrame(draw)
 if(t-last<32)return
 last=t
 if(c.width!==innerWidth||c.height!==innerHeight){c.width=innerWidth;c.height=innerHeight}
 ctx.clearRect(0,0,c.width,c.height)
 for(let [a,b,z] of stars){
 z=(z+1-t*.000012%1)%1
 const k=1/(.4+z),u=c.width*(.5+(a-.5)*k)+x*k*13,v=c.height*(.5+(b-.5)*k)+y*k*13
 ctx.fillStyle='rgba(225,231,255,'+Math.sin(z*Math.PI)*(.62+.36*Math.sin(a*100+t*.002))+')'
 ctx.beginPath();ctx.arc(u,v,k*.82,0,7);ctx.fill()
 }}
 frame=requestAnimationFrame(draw);window.addEventListener('pointermove',move)
 return ()=>{cancelAnimationFrame(frame);window.removeEventListener('pointermove',move)}
 },[])
 return <canvas className="sky" ref={canvas}/>
}
