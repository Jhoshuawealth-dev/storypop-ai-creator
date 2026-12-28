import {useState,useEffect} from 'react';
import {cn} from '@/lib/utils';
export function VideoPreviewPlayer({poster,className,src}:{src?:string|null;poster?:string;durationSeconds?:number;className?:string;autoPlay?:boolean}){
 const [failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[src]);
 return <div className={cn('relative overflow-hidden rounded-3xl bg-primary-deep shadow-card',className)}>
  {src&&!failed?<video key={src} src={src} poster={poster} controls playsInline preload="none" onError={()=>setFailed(true)} onLoadedData={()=>setFailed(false)} className="h-full w-full object-contain"/>:<div className="flex h-full min-h-40 flex-col items-center justify-center gap-3 bg-primary-soft p-5 text-center"><p className="font-semibold text-primary">{failed?'This video link could not be played. Refresh its link and try again.':'No rendered video yet. Generate a clip or finish rendering to preview it.'}</p>{poster&&<img src={poster} alt="Video cover — not a rendered preview" loading="lazy" className="max-h-48 rounded-xl object-contain"/>}</div>}
 </div>;
}
