import {createFileRoute,Link} from '@tanstack/react-router';
import {useEffect,useState,useRef} from 'react';
import {useServerFn} from '@tanstack/react-start';
import {useQuery} from '@tanstack/react-query';
import {CoverPicker} from '@/components/cover-picker';
import {FlowShell} from '@/components/layout/app-shell';
import {Button} from '@/components/ui/button';
import {VideoPreviewPlayer} from '@/components/ui/video-player';
import {getRenderedProject} from '@/lib/editor.functions';
import {pageHead} from '@/lib/seo';
import {useApp} from '@/lib/store';
import {formatDuration,type Scene} from '@/lib/catalog';
export const Route=createFileRoute('/create/result')({validateSearch:(s:Record<string,unknown>):{project?:string}=>typeof s['project']==='string'?{project:s['project']}:{},head:pageHead('Video Result','Preview your saved cloud video and prepare it for publishing.'),component:VideoResult});
function VideoResult(){
 const {project:requested}=Route.useSearch();const {draft,projects,addProject,updateProject,isAuthenticated,user,updateDraft,syncStatus}=useApp();const [id,setId]=useState(requested??'');const [ready,setReady]=useState(false);const saved=useRef('');
 const load=useServerFn(getRenderedProject);
 useEffect(()=>{setId(requested??draft.projectId??sessionStorage.getItem('storypop:last-project')??'');setReady(true);},[requested,draft.projectId]);
 const query=useQuery({queryKey:['rendered-project',user.email,id],queryFn:()=>load({data:{id}}),enabled:isAuthenticated&&ready,staleTime:10*60*1000});const video=query.data;
 const project=projects.find(p=>p.id===video?.id);
 useEffect(()=>{
  if(!video?.url||saved.current===video.id||syncStatus!=='saved')return;
  saved.current=video.id;
  sessionStorage.setItem('storypop:last-project',video.id);sessionStorage.setItem('storypop:editor-project',video.id);
  const script=video.script&&typeof video.script==='object'&&!Array.isArray(video.script)?video.script:null;
  const parsedScript={hook:typeof script?.['hook']==='string'?script['hook']:'',body:typeof script?.['body']==='string'?script['body']:'',cta:typeof script?.['cta']==='string'?script['cta']:''};
  const scenes:Scene[]=Array.isArray(video.scenes)?video.scenes.flatMap(s=>s&&typeof s==='object'&&!Array.isArray(s)&&typeof s['id']==='string'?[{id:s['id'],title:String(s['title']??''),description:String(s['description']??''),durationSeconds:Number(s['durationSeconds']??5),...(typeof s['brollPath']==='string'?{brollPath:s['brollPath']}:{}),...(typeof s['brollSeconds']==='number'?{brollSeconds:s['brollSeconds']}:{}),...(typeof s['voiceover']==='string'?{voiceover:s['voiceover']}: {})}]:[]):[];
  if(!projects.some(p=>p.id===video.id))addProject({id:video.id,title:video.title,durationSeconds:video.duration,createdAt:video.createdAt,status:'completed',videoPath:video.path,origin:'storypop',script:parsedScript,scenes});
  updateDraft({script:parsedScript,scenes,duration:video.duration});
 },[video,projects,addProject,updateDraft,syncStatus]);
 return <FlowShell title="Video Result" backTo="/create/settings"><h1 className="mt-5 font-display text-xl font-bold">{video?.url?'Your video is ready':query.isPending?'Loading your saved video…':'No rendered video yet'}</h1><p className="mt-2 text-sm text-muted-foreground">{video?.url?'This link is refreshed from private account storage, not a temporary browser-only preview.':'A script is not a video. Generate B-roll in Scene Planner or complete the character and voice render first.'}</p><VideoPreviewPlayer src={video?.url??null} {...(project?.thumb?{poster:project.thumb}:video?.thumbnail?{poster:video.thumbnail}:{})} className="mt-4 aspect-[9/16] w-full"/>{query.isError&&<Button className="mt-3" onClick={()=>void query.refetch()}>Retry video link</Button>}{video?.url&&<><h2 className="mt-4 font-bold">{video.title}</h2><p className="text-sm text-muted-foreground">{formatDuration(video.duration)}</p><div className="mt-4 grid grid-cols-2 gap-3"><Link to="/editor"><Button fullWidth variant="outline">Edit video</Button></Link><Link to="/editor/export"><Button fullWidth>Download</Button></Link></div><CoverPicker videoUrl={video.url} projectId={video.id} {...(project?.thumb?{value:project.thumb}:{})} onChange={thumb=>updateProject(video.id,{thumb})}/><Link to="/publish" className="mt-4 block"><Button fullWidth>Prepare publishing</Button></Link></>}{!video?.url&&!query.isPending&&<Link to="/create/scenes" className="mt-4 block"><Button fullWidth>Review scenes & generate footage</Button></Link>}</FlowShell>;
}
