import {useState} from 'react';
import {useServerFn} from '@tanstack/react-start';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {toast} from 'sonner';
import {runStudioAction,loadStudioResults} from '@/lib/studio.functions';
import type {studioActions,StudioResult} from '@/lib/studio-rules';
import {useApp} from '@/lib/store';
import {Button} from '@/components/ui/button';
import {creationError} from '@/lib/creation-rules';
type Language="English"|"French"|"Spanish"|"German"|"Italian"|"Portuguese";
type Action=typeof studioActions[number];
type Variant=StudioResult['variants'][number];
const labels:Record<Action,string>={hooks:'Generate 3 hooks',translate:'Translate script','clip-score':'Assess clip quality',headlines:'Generate 3 headlines','title-cover':'Assess title & cover',repurpose:'Create platform pack',winner:'Make 3 winner variations'};
export function StudioActionPanel({actions,itemKey,source,context='',onApply}:{actions:Action[];itemKey:string;source:string;context?:string;onApply?:(v:Variant,action:Action,language:Language)=>void}){
 const {isAuthenticated,user}=useApp();const qc=useQueryClient();const run=useServerFn(runStudioAction);const load=useServerFn(loadStudioResults);
 const [language,setLanguage]=useState<Language>('Spanish');
 const [current,setCurrent]=useState<{action:Action;result:StudioResult;language:Language}|null>(null);
 const key=['studio-results',user.email,itemKey];
 const history=useQuery({queryKey:key,queryFn:()=>load({data:{itemKey}}),enabled:isAuthenticated});
 const mutation=useMutation({mutationFn:(vars:{data:{action:Action;itemKey:string;source:string;context:string;language:Language}})=>run(vars),onSuccess:(r,v)=>{if(!r.ok)toast.error(r.error);if('result' in r && r.result)setCurrent({action:v.data.action,result:r.result,language:v.data.language});void qc.invalidateQueries({queryKey:key});},onError:e=>toast.error(creationError(e))});
 const saved=history.data?.find(r=>actions.includes(r.action as Action));
 const shown=current??(saved?{action:saved.action as Action,result:saved.result,language:saved.language}:null);
 return <section className="mt-4 space-y-3 rounded-2xl border border-border bg-card p-4 shadow-card">
  <h2 className="font-display text-base font-bold">Creative assistant</h2>
  <p className="text-xs text-muted-foreground">Uses your source and saved Brain. Results save privately. Scores are editorial estimates, not predictions.</p>
  {actions.includes('translate') && <label className="block text-sm font-semibold">Translation language<select aria-label="Translation language" className="mt-1 w-full rounded-xl border border-border bg-background p-2" value={language} onChange={e=>setLanguage(e.target.value as typeof language)}>{['English','French','Spanish','German','Italian','Portuguese'].map(l=><option key={l}>{l}</option>)}</select><span className="mt-1 block text-xs text-muted-foreground">Translate first, then select the matching voice language. Kokoro supports English, French, Spanish, Italian and Portuguese. German is text-only.</span></label>}
  <div className="flex flex-wrap gap-2">{actions.map(action=><Button key={action} variant="outline" disabled={!isAuthenticated||source.trim().length<5||mutation.isPending} loading={mutation.isPending&&mutation.variables?.data.action===action} onClick={()=>mutation.mutate({data:{action,itemKey,source,context,language}})}>{labels[action]}</Button>)}</div>
  {!isAuthenticated&&<p className="text-xs">Sign in to generate and save results.</p>}
  {history.isError&&<Button variant="ghost" onClick={()=>void history.refetch()}>Retry saved results</Button>}
  {shown&&<div className="space-y-3" aria-live="polite"><h3 className="font-bold">{shown.result.title}</h3><p className="text-sm text-muted-foreground">{shown.result.summary}</p>{shown.result.score!==null&&<p className="font-bold text-primary">Editorial quality: {shown.result.score}/99</p>}{shown.result.checks.map(c=><p key={c.label} className="text-sm"><strong>{c.label}: {c.score}/99</strong> — {c.reason}</p>)}<div className="grid gap-3">{shown.result.variants.map((v,i)=><article key={i} className="space-y-2 rounded-xl bg-muted p-3"><p className="text-xs font-bold text-primary">{v.label}</p>{v.title&&<h4 className="font-bold">{v.title}</h4>}{v.hook&&<p className="font-semibold">{v.hook}</p>}{v.body&&<p className="whitespace-pre-wrap text-sm">{v.body}</p>}{v.caption&&<p className="whitespace-pre-wrap text-sm">{v.caption}</p>}{v.cta&&<p className="text-sm">{v.cta}</p>}{v.hashtags.length>0&&<p className="text-xs text-primary">{v.hashtags.join(' ')}</p>}{v.cover&&<p className="text-sm">Cover direction: {v.cover}</p>}<div className="flex gap-2"><Button variant="ghost" onClick={()=>{void navigator.clipboard.writeText([v.title,v.hook,v.body,v.caption,v.cta,v.hashtags.join(' '),v.cover].filter(Boolean).join('\n\n'));toast.success('Copied');}}>Copy</Button>{onApply&&<Button variant="outline" onClick={()=>onApply(v,shown.action,shown.language)}>Use this option</Button>}</div></article>)}</div></div>}
  {!!history.data?.length&&<details><summary className="text-xs font-bold text-primary">Saved history ({history.data.length})</summary>{history.data.filter(r=>actions.includes(r.action as Action)).map(r=><button key={r.id} className="mt-2 block text-left text-sm" onClick={()=>setCurrent({action:r.action as Action,result:r.result,language:r.language})}>{r.result.title} · {new Date(r.created_at).toLocaleDateString()}</button>)}</details>}
 </section>;
}
