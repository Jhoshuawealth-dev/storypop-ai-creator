import {useState} from 'react';
import {useNavigate} from '@tanstack/react-router';
import {useServerFn} from '@tanstack/react-start';
import {useQuery} from '@tanstack/react-query';
import {useApp,type CreateDraft} from '@/lib/store';
import {loadCreationHistory} from '@/lib/draft-history.functions';
import {draftTitle,resumeStep} from '@/lib/draft-history';
import {Button} from '@/components/ui/button';
export function DraftHistory(){
 const {user,isAuthenticated,resumeDraft,draftSaveStatus,retryDraftSave}=useApp();const navigate=useNavigate();const load=useServerFn(loadCreationHistory);const [offset,setOffset]=useState(0);
 const query=useQuery({queryKey:['creation-history',user.email,offset,draftSaveStatus],queryFn:()=>load({data:{offset}}),enabled:isAuthenticated});
 return <section className="mt-6 space-y-3" aria-label="Unfinished projects"><h2 className="font-display text-lg font-bold">Pick up where you left off</h2><p className="text-xs text-muted-foreground">Each creation is saved separately to your account. {draftSaveStatus==='saving'?'Saving your draft…':draftSaveStatus==='error'?'Your latest changes are not saved.':draftSaveStatus==='loading'?'Restoring your draft…':'Changes saved.'}</p>
 {query.isPending&&isAuthenticated&&<p className="text-sm">Loading history…</p>}{query.isError&&<Button variant="outline" onClick={()=>void query.refetch()}>Retry project history</Button>}
 {draftSaveStatus==='error'&&<Button variant="outline" onClick={retryDraftSave}>Retry draft save</Button>}
 {query.data?.length===0&&<p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">Your unfinished videos will appear here automatically.</p>}
 {query.data?.map(row=>{const saved=row.draft as unknown as CreateDraft;return <article key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-card p-4 shadow-card"><div className="min-w-0"><h3 className="truncate font-bold">{draftTitle(saved)}</h3><p className="text-xs text-muted-foreground">{resumeStep(row.step).split('/').pop()} · {new Date(row.updated_at).toLocaleDateString()}</p></div><Button variant="outline" aria-label={`Resume ${draftTitle(saved)}`} onClick={()=>{resumeDraft({...saved,studioId:row.id});const to=resumeStep(row.step);void navigate({to,search:to==='/create/result'&&saved.projectId?{project:saved.projectId}:{}});}}>Resume</Button></article>;})}
 <div className="flex justify-between">{offset>0&&<Button variant="ghost" onClick={()=>setOffset(Math.max(0,offset-20))}>Previous drafts</Button>}{query.data?.length===20&&<Button variant="ghost" onClick={()=>setOffset(offset+query.data!.length)}>More drafts</Button>}</div></section>;
}