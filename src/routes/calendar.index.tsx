import {createFileRoute,Link} from '@tanstack/react-router';
import {zodValidator,fallback} from '@tanstack/zod-adapter';
import {z} from 'zod';
import {CalendarPlus,CalendarX} from 'lucide-react';
import {AppShell} from '@/components/layout/app-shell';
import {Button} from '@/components/ui/button';
import {EmptyState,StatusBadge} from '@/components/ui/feedback';
import {Thumb} from '@/components/ui/avatar';
import {pageHead} from '@/lib/seo';
import {cn} from '@/lib/utils';
import {useApp} from '@/lib/store';
import {StudioActionPanel} from '@/components/studio/action-panel';
import {postingTimeEvidence} from '@/lib/studio-rules';
export const Route=createFileRoute('/calendar/')({validateSearch:zodValidator(z.object({tab:fallback(z.string(),'Scheduled').optional(),month:fallback(z.string(),'').optional(),day:fallback(z.string(),'').optional()})),head:pageHead('Content Calendar','Plan, move and repurpose your video posts.'),component:CalendarScreen});
const tabs=['Drafts','Scheduled','Published'] as const;const weekdays=['M','T','W','T','F','S','S'];
function CalendarScreen(){
 const search=Route.useSearch();const navigate=Route.useNavigate();const {posts,projects,updatePost,updatePost_Draft}=useApp();
 const tab=tabs.find(t=>t===search.tab)??'Scheduled';
 const today=new Date();const month=/^\d{4}-\d{2}$/.test(search.month??'')&&Number(search.month?.slice(5))>=1&&Number(search.month?.slice(5))<=12?new Date(`${search.month}-01T12:00:00`):new Date(today.getFullYear(),today.getMonth(),1,12);
 const key=`${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,'0')}`;const days=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();const offset=(month.getDay()+6)%7;
 const selected=search.day?.startsWith(key)?search.day:'';
 const visible=posts.filter(p=>p.status===(tab==='Drafts'?'draft':tab==='Published'?'published':'scheduled')&&(!selected||p.date===selected));
 const moveMonth=(delta:number)=>{const next=new Date(month.getFullYear(),month.getMonth()+delta,1);void navigate({search:prev=>({...prev,month:`${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,'0')}`,day:''})});};
 const reschedule=(id:string,date:string)=>{const post=posts.find(p=>p.id===id);if(post&&post.status!=='published')updatePost(id,{date});};
 return <AppShell title="Calendar"><section className="mt-4 rounded-3xl bg-card p-4 shadow-card"><div className="flex items-center justify-between gap-2"><button aria-label="Previous month" onClick={()=>moveMonth(-1)} className="p-2 font-bold text-primary">‹</button><h1 className="font-display text-base font-bold">{month.toLocaleDateString('en',{month:'long',year:'numeric'})}</h1><button aria-label="Next month" onClick={()=>moveMonth(1)} className="p-2 font-bold text-primary">›</button></div><p className="mt-1 text-xs text-muted-foreground">Select a day to filter. Drag an unpublished post onto a day, or use its date field on mobile.</p><div className="mt-3 grid grid-cols-7 gap-1 text-center">{weekdays.map((d,i)=><span key={i} className="text-xs text-muted-foreground">{d}</span>)}{Array.from({length:offset},(_,i)=><span key={`blank${i}`}/>)}{Array.from({length:days},(_,i)=>i+1).map(day=>{const date=`${key}-${String(day).padStart(2,'0')}`;const count=posts.filter(p=>p.date===date).length;return <button key={date} aria-label={`Show posts on ${date}`} onClick={()=>void navigate({search:prev=>({...prev,day:prev.day===date?'':date})})} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();reschedule(e.dataTransfer.getData('text/plain'),date);}} className={cn('flex aspect-square flex-col items-center justify-center rounded-lg text-xs',selected===date?'bg-primary text-primary-foreground':count?'bg-primary-soft text-primary':'text-foreground')}>{day}{count>0&&<span className="text-[9px]">{count} post{count===1?'':'s'}</span>}</button>;})}</div></section>
 <div className="mt-5 grid grid-cols-3 gap-1 rounded-full bg-muted p-1">{tabs.map(t=><button key={t} className={cn('h-9 rounded-full text-sm font-bold',tab===t?'bg-card text-primary shadow-card':'text-muted-foreground')} onClick={()=>void navigate({search:prev=>({...prev,tab:t})})}>{t}</button>)}</div>
 {selected&&<Button variant="ghost" onClick={()=>void navigate({search:prev=>({...prev,day:''})})}>Clear day filter</Button>}
 {!visible.length?<EmptyState icon={CalendarX} title={`No ${tab.toLowerCase()} yet`} description="Schedule a video and it will appear here." actionLabel="Schedule a post" actionTo="/calendar/schedule"/>:<div className="mt-4 space-y-3">{visible.map(p=><article key={p.id} draggable={p.status!=='published'} onDragStart={e=>e.dataTransfer.setData('text/plain',p.id)} className="space-y-2 rounded-2xl bg-card p-3 shadow-card"><Link to={p.status==='published'?'/calendar/published':'/calendar/publishing'} className="flex gap-3"><Thumb {...(p.thumb?{src:p.thumb}:{})} alt={p.title} className="h-16 w-14 rounded-xl"/><div className="min-w-0"><p className="truncate font-bold">{p.title}</p><p className="text-xs text-muted-foreground">{p.platform} · {p.date} {p.time}</p><StatusBadge status={p.status}/></div></Link>{p.status!=='published'&&<label className="block text-xs font-semibold">Move date<input aria-label={`Move date for ${p.title}`} type="date" value={p.date} onChange={e=>e.target.value&&reschedule(p.id,e.target.value)} className="ml-2 rounded border border-border bg-background p-1"/></label>}</article>)}</div>}
 <section className="mt-4 rounded-xl bg-primary-soft p-3 text-xs text-primary">{postingTimeEvidence(posts)}</section>
 {projects.length>0&&<details className="mt-4"><summary className="font-bold text-primary">Repurpose a saved video</summary>{projects.map(p=><StudioActionPanel key={p.id} actions={['repurpose']} itemKey={`pack:${p.id}`} source={JSON.stringify({title:p.title,script:p.script})} onApply={v=>updatePost_Draft({title:v.title,description:v.caption,hashtags:v.hashtags,cta:v.cta})}/>)}</details>}
 <Link to="/calendar/schedule" className="mt-5 block"><Button size="lg" fullWidth><CalendarPlus className="h-4 w-4"/>Schedule Post</Button></Link></AppShell>;
}
