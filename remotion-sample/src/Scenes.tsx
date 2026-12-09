import React from 'react';
import {escapeAt, vapourAt} from './timeline';
export const palette = {background:'#F6F2E9',ink:'#183C42',muted:'#667B7C',orange:'#D95635',aqua:'#75C9CD',blue:'#258B9D'};
const {ink,muted,orange,aqua,blue} = palette;
export const ease = (v:number) => {const x=Math.max(0,Math.min(1,v));return x*x*(3-2*x);};
export const Label: React.FC<{x:number;y:number;children:React.ReactNode;size?:number;color?:string;bold?:boolean;center?:boolean}> = ({x,y,children,size=30,color=ink,bold=false,center=false}) => <text x={x} y={y} fill={color} fontFamily="Arial" fontSize={size} fontWeight={bold?700:400} dominantBaseline={center?'central':'hanging'} textAnchor={center?'middle':'start'}>{children}</text>;
const Molecule = ({x,y,r=15,color=blue}:{x:number;y:number;r?:number;color?:string}) => <g><circle cx={x} cy={y} r={r} fill={color}/><circle cx={x-r*.05} cy={y-r*.35} r={r*.25} fill="#BFE8E7"/></g>;
const Arrow = ({x,y,xx,yy}:{x:number;y:number;xx:number;yy:number}) => {
  const angle=Math.atan2(yy-y,xx-x);
  return <g stroke={orange} strokeWidth={5}><line x1={x} y1={y} x2={xx} y2={yy}/><polygon stroke="none" fill={orange} points={`${xx},${yy} ${xx-18*Math.cos(angle-.5)},${yy-18*Math.sin(angle-.5)} ${xx-18*Math.cos(angle+.5)},${yy-18*Math.sin(angle+.5)}`}/></g>;
};
const Card = ({fill='#E7EEEA'}:{fill?:string}) => <rect x={88} y={625} width={904} height={715} rx={42} fill={fill}/>;
export const Puddle = ({time,shrink=0,shrinking=false}:{time:number;shrink?:number;shrinking?:boolean}) => {
 const rx=350*(1-.48*shrink), ry=140*(1-.48*shrink);
 return <g>
  <Card fill="#E9ECE4"/>
  <defs><clipPath id="paving"><rect x={88} y={625} width={904} height={715} rx={42}/></clipPath></defs>
  <g clipPath="url(#paving)" stroke="#D2D9D0" strokeWidth={3}>
   {[880,1040,1200].map(y=><line key={y} x1={90} y1={y} x2={990} y2={y}/>)}
   {[230,540,850].map(x=><line key={x} x1={x} y1={625} x2={x} y2={1340}/>)}
  </g>
  <ellipse cx={540} cy={1021} rx={350} ry={140} fill="none" stroke="#9CABA4" strokeWidth={4}/>
  <ellipse cx={540} cy={1021} rx={rx} ry={ry} fill={aqua} stroke={blue} strokeWidth={5}/>
  {[0,1,2].map(i=>{
   const r=35+((time*17+i*39)%130), a=195*Math.PI/180,b=335*Math.PI/180;
   return <path key={i} d={`M ${540+r*1.7*Math.cos(a)} ${1021+r*.5*Math.sin(a)} A ${r*1.7} ${r*.5} 0 0 1 ${540+r*1.7*Math.cos(b)} ${1021+r*.5*Math.sin(b)}`} fill="none" stroke="#BCE3DE" strokeWidth={4}/>;
  })}
  <circle cx={819} cy={729} r={44} fill="#E8AC4A"/>
  {Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;return <line key={i} x1={819+58*Math.cos(a)} y1={729+58*Math.sin(a)} x2={819+76*Math.cos(a)} y2={729+76*Math.sin(a)} stroke="#E8AC4A" strokeWidth={5}/>;})}
  {shrinking ? <>
   {Array.from({length:8},(_,i)=>{const p=(time*.32+i*.17)%1;return <Molecule key={i} x={330+i*58+Math.sin(p*5+i)*16} y={952-p*240} r={7+4*(1-p)}/>;})}
   <Label x={130} y={1240} size={28} color={muted}>Earlier water level</Label>
   <line x1={395} y1={1257} x2={850} y2={1165} stroke={muted} strokeWidth={2}/>
  </> : <Label x={540} y={1220} center>A puddle on sealed ground</Label>}
 </g>;
};
export const WaterSurface = ({time}:{time:number}) => {
 const points=Array.from({length:226},(_,i)=>{const x=90+i*4;return `${x},${960+Math.sin(x/65+time*2)*6}`;}).join(' ');
 return <g>
  <Card/>
  <defs><clipPath id="surface"><rect x={88} y={625} width={904} height={715} rx={42}/></clipPath></defs>
  <g clipPath="url(#surface)"><rect x={89} y={960} width={902} height={380} fill="#B4DDD7"/><polyline points={points} fill="none" stroke={blue} strokeWidth={5}/></g>
  <Label x={130} y={684} size={26} color={muted} bold>AIR</Label>
  <Label x={130} y={1268} size={26} bold>LIQUID WATER</Label>
  {Array.from({length:28},(_,i)=><Molecule key={i} x={140+(i%7)*130+Math.sin(time*2+i*2)*14} y={1030+Math.floor(i/7)*58+Math.cos(time*2.4+i)*12} r={13}/>)}
  {time>escapeAt && <>
   {Array.from({length:6},(_,i)=>{const p=Math.max(0,time-escapeAt-i*.56);if(!p)return null;const travel=(p%4)/4;return <Molecule key={i} x={300+i*93+Math.sin(travel*4+i)*22} y={1020-travel*310} r={14} color={orange}/>;})}
   <Arrow x={811} y={960} xx={811} yy={810}/>
   <Label x={790} y={770} center size={28} color={orange} bold>escape</Label>
  </>}
  {time>vapourAt && <Label x={390} y={816} center size={25} bold>WATER VAPOUR</Label>}
 </g>;
};
export const Takeaway = ({time}:{time:number}) => <g>
 <Card/>
 {Array.from({length:12},(_,i)=><Molecule key={i} x={210+(i%4)*44+Math.sin(time+i)*3} y={960+Math.floor(i/4)*43+Math.cos(time+i)*3} r={13}/>)}
 {Array.from({length:9},(_,i)=><Molecule key={i} x={680+(i%3)*85+Math.sin(time+i)*13} y={818+Math.floor(i/3)*105+Math.cos(time+i)*12} r={13} color={orange}/>)}
 <Arrow x={435} y={1007} xx={604} yy={1007}/>
 <Label x={280} y={1165} center size={29} bold>LIQUID</Label>
 <Label x={766} y={1165} center size={29} bold>VAPOUR</Label>
 <Label x={540} y={1275} center size={32}>Same water. A different form.</Label>
</g>;
