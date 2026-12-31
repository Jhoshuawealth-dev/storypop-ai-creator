import {useEffect,useRef} from 'react';
import {useServerFn} from '@tanstack/react-start';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {toast} from 'sonner';
import malePortrait from '@/assets/male-presenter.jpg?inline';
import femalePortrait from '@/assets/female-presenter.jpg?inline';
import {startHookPreview,loadHookPreviews} from '@/lib/hook-preview.functions';
import {hookInput,hookPreviewEstimate} from '@/lib/hook-preview-rules';
import {useApp} from '@/lib/store';
import {VideoPreviewPlayer} from '@/components/ui/video-player';
import {Button} from '@/components/ui/button';
export function HookPreviews({hook}:{hook:string}){
 const {draft,updateDraft,isAuthenticated,user,characters,addCharacter}=useApp();const qc=useQueryClient();const load=useServerFn(loadHookPreviews);const start=useServerFn(startHookPreview);
 const key=['hook-previews',user.email,hook];const valid=hookInput.shape.hook.safeParse(hook);const attempts=useRef(new Set<string>());
 const query=useQuery({queryKey:key,queryFn:()=>load({data:{hook}}),enabled:isAuthenticated&&valid.success,refetchInterval:q=>q.state.data?.some(r=>r.status==='processing')?4000:false});
 const mutation=useMutation({mutationFn:start,onSettled:()=>{void qc.invalidateQueries({queryKey:key});},onError:e=>toast.error(e instanceof Error?e.message:'Could not start hook preview.')});
 const enabled=draft.automaticHookPreviews!==false;
 useEffect(()=>{
  if(!enabled||!query.isSuccess||!isAuthenticated||!valid.success)return;
  for(const gender of ['Male','Female'] as const){const attempt=`${hook}:${gender}`;if(attempts.current.has(attempt)||query.data.some(r=>r.gender===gender))continue;attempts.current.add(attempt);mutation.mutate({data:{hook,gender,retry:false}});}
 },[enabled,query.isSuccess,query.data,isAuthenticated,hook,valid.success,mutation.mutate]);
 const choose=(gender:'Male'|'Female')=>{
  const style=`Storypop hook presenter — ${gender}`;let character=characters.find(c=>c.style===style);
  if(!character){character={id:crypto.randomUUID(),name:`${gender} presenter`,style,voice:gender==='Male'?'Adam':'Heart',image:gender==='Male'?malePortrait:femalePortrait,videos:0,created:new Date().toISOString()};addCharacter(character);}
  updateDraft({hookPresenter:gender,characterId:character.id,voiceId:gender==='Male'?'am_adam':'af_heart',voiceLanguage:'English'});toast.success(`${gender} presenter selected for your video`);
 };
 return <section aria-label="Male and Female hook previews" className="space-y-3"><h3 className="font-display text-lg font-bold">Choose your hook presenter</h3><p className="text-sm text-muted-foreground">Two fresh AI videos speak your actual hook in English. Original synthetic presenters; not sample footage. Voice creation runs first, then lip-sync video.</p><p className="rounded-xl bg-primary-soft p-3 text-xs text-primary">Automatic paid previews are {enabled?'on':'paused'}. Estimated pair: ${hookPreviewEstimate(hook).toFixed(2)} (1080p at $0.10/second per video plus speech). Actual cost follows audio length. Unchanged hooks reuse saved previews; editing the hook creates a new paid pair. Pausing does not cancel requests already submitted.</p><Button variant="outline" onClick={()=>updateDraft({automaticHookPreviews:!enabled})}>{enabled?'Pause automatic previews':'Enable automatic previews'}</Button>
 {!valid.success&&<p role="alert" className="text-sm">Add a hook of 3–300 characters, up to 50 words, before previewing.</p>}{!isAuthenticated&&<p>Sign in to create and save previews.</p>}{query.isError&&<Button variant="outline" onClick={()=>void query.refetch()}>Retry preview status</Button>}
 <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{(['Male','Female'] as const).map(gender=>{const row=query.data?.find(r=>r.gender===gender);const selected=draft.hookPresenter===gender;return <article key={gender} className={`space-y-2 rounded-2xl border p-3 ${selected?'border-primary bg-primary-soft':'border-border bg-card'}`} aria-label={`${gender} hook preview`}><h4 className="font-bold">{gender}{selected?' · Selected':''}</h4>{row?.url?<VideoPreviewPlayer src={row.url} className="aspect-[2/3] w-full"/>:<div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-muted"><img src={gender==='Male'?malePortrait:femalePortrait} alt={`${gender} synthetic presenter portrait`} width={512} height={768} className="h-full w-full object-cover"/><span className="absolute inset-x-0 bottom-0 bg-card/95 p-3 text-xs font-bold" aria-live="polite">{row?.status==='failed'?'Preview failed':row?.status==='starting'||row?.status==='saving'?'Checking provider status':row?.status==='processing'?'Generating voice / video…':enabled?'Preparing your preview…':'Automatic preview paused'}</span></div>}<p aria-live="polite" className="text-xs text-muted-foreground">{row?.error??(row?.url?'Your hook preview is ready.':query.isPending?'Loading saved previews…':'Saved to your account as it progresses.')}</p>{row?.status==='failed'&&<Button variant="outline" loading={mutation.isPending} onClick={()=>mutation.mutate({data:{hook,gender,retry:true}})}>Retry {gender} preview (paid)</Button>}{row&&['starting','saving'].includes(row.status)&&<Button variant="ghost" onClick={()=>void query.refetch()}>Check {gender} status</Button>}<Button fullWidth variant={selected?'primary':'outline'} disabled={!row?.url} onClick={()=>choose(gender)}>Use {gender} presenter</Button></article>;})}</div></section>;
}