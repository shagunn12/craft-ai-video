import React from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Audio} from '@remotion/media';
import {captions, duration, sceneStarts} from './timeline';
import {palette, Label, Puddle, WaterSurface, Takeaway, ease} from './Scenes';
const headings=['A SMALL QUESTION','LOOK A LITTLE CLOSER','THE BIG PICTURE','NOW YOU KNOW'];
const titles=[['Where does','a puddle go?'],['Small molecules.','Constant motion.'],['Little by little,','the puddle shrinks.'],['It didn’t vanish.','It evaporated.']];
const subtitles=['The everyday magic of evaporation.','From the water surface into the air.','Fewer molecules remain in the liquid.','Liquid water becomes water vapour.'];
export const Video:React.FC=()=>{
 const frame=useCurrentFrame();const {fps}=useVideoConfig();const time=frame/fps;
 const scene=sceneStarts.findLastIndex(start=>time>=start);const local=time-sceneStarts[scene];
 const current=captions.find((group,i)=>time>=group[0].start && time<(captions[i+1]?.[0].start??duration));
 return <AbsoluteFill style={{backgroundColor:palette.background}}>
  <Audio src={staticFile('narration.mp3')}/>
  <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position:'absolute',inset:0}}>
   <circle cx={85} cy={101} r={13} fill={palette.orange}/>
   <Label x={116} y={90} size={38} bold>craft</Label><Label x={218} y={95} size={21} color={palette.muted} bold>AI VIDEO</Label>
   <text x={1008} y={100} textAnchor="end" dominantBaseline="central" fontFamily="Arial" fontSize={23} fontWeight={700} fill={palette.muted}>EVERYDAY SCIENCE</text>
   <line x1={72} y1={153} x2={1008} y2={153} stroke="#D7DDD5" strokeWidth={2}/>
   <Label x={76} y={219} size={25} color={palette.orange} bold>{`0${scene+1}  /  ${headings[scene]}`}</Label>
   {titles[scene].map((line,j)=><text key={line} x={72} y={381+j*119} fontFamily="Georgia" fontWeight={700} fontSize={line.length>17?85:96} fill={palette.ink}>{line}</text>)}
   <Label x={76} y={555} size={31} color={palette.muted}>{subtitles[scene]}</Label>
   {scene===0?<Puddle time={time}/>:scene===1?<WaterSurface time={time}/>:scene===2?<Puddle time={time} shrink={ease(local/3)} shrinking/>:<Takeaway time={time}/>}
   <Label x={72} y={1798} size={22} color={palette.muted} bold>A LITTLE CURIOSITY. A CLEARER WORLD.</Label>
   <text x={1008} y={1814} textAnchor="end" fill={palette.muted} fontFamily="Arial" fontSize={22}>{`${String(Math.floor(time)).padStart(2,'0')} / ${String(Math.round(duration)).padStart(2,'0')}`}</text>
   <rect x={72} y={1850} width={936} height={8} rx={4} fill="#DCE2D9"/>
   <rect x={72} y={1850} width={Math.max(8,936*time/duration)} height={8} rx={4} fill={palette.orange}/>
  </svg>
  {current && <div style={{position:'absolute',top:1610,left:'50%',transform:'translate(-50%,-50%)',maxWidth:884,width:'max-content',boxSizing:'border-box',padding:'18px 26px',borderRadius:22,background:palette.ink,color:'white',fontFamily:'Arial',fontSize:49,fontWeight:700,lineHeight:'64px',textAlign:'center'}}>
   {current.map((word,i)=><React.Fragment key={`${word.start}-${i}`}><span style={{background:time>=word.start&&time<=word.end?'#F0B96C':'transparent',color:time>=word.start&&time<=word.end?palette.ink:'white',borderRadius:9,padding:'5px 6px',margin:'0 -6px',boxDecorationBreak:'clone'}}>{word.text}</span>{i<current.length-1?' ':''}</React.Fragment>)}
  </div>}
 </AbsoluteFill>;
};
