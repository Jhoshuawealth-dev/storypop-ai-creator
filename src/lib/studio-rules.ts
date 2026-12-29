import { z } from 'zod';
import type { Project, ScheduledPost } from './catalog';
export const studioActions = ['hooks', 'translate', 'clip-score', 'headlines', 'title-cover', 'repurpose', 'winner'] as const;
export const studioResultSchema = z.object({
  title: z.string().max(200), summary: z.string().max(2000),
  score: z.number().min(0).max(99).nullable(),
  checks: z.array(z.object({ label: z.string().max(100), score: z.number().min(0).max(99), reason: z.string().max(1000) })).max(10),
  variants: z.array(z.object({ label: z.string().max(100), title: z.string().max(200), hook: z.string().max(2000), body: z.string().max(12000), cta: z.string().max(1000), caption: z.string().max(3000), hashtags: z.array(z.string().max(100)).max(10), cover: z.string().max(1000) })).max(8),
});
export type StudioResult = z.infer<typeof studioResultSchema>;
export const ratios = { '9:16': [1080,1920], '1:1': [1080,1080], '4:5': [1080,1350], '16:9': [1920,1080] } as const;
export function brollInput(prompt: string, duration: number, ratio: string, draft: boolean) {
  return { prompt, duration: Math.min(15,Math.max(2,duration)), aspect_ratio: ratio, resolution: draft ? '480P' : '768P', generate_audio: false, enable_safety_checker: true };
}
export function ownedMediaPath(path: string, owner: string) {
  return path.startsWith(`${owner}/`) && !path.includes('..') && !path.includes('\\') && !path.includes('://');
}
export type Cue = { start: number; end: number; text: string };
const stamp = (seconds: number) => { const ms = Math.round(Math.max(0,seconds)*1000); return `${String(Math.floor(ms/3600000)).padStart(2,'0')}:${String(Math.floor(ms/60000)%60).padStart(2,'0')}:${String(Math.floor(ms/1000)%60).padStart(2,'0')},${String(ms%1000).padStart(3,'0')}`; };
export function srtFromCues(cues: Cue[]) { return cues.filter(c=>c.end>c.start && c.text.trim()).map((c,i)=>`${i+1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.text.trim()}\n`).join('\n'); }
export function estimatedCues(text: string, duration: number): Cue[] {
  const words=text.trim().split(/\s+/).filter(Boolean); const cues:Cue[]=[];
  for(let i=0;i<words.length;i+=6) cues.push({start:i/words.length*duration,end:Math.min(i+6,words.length)/words.length*duration,text:words.slice(i,i+6).join(' ')});
  return cues;
}
export function postOrigin(post: ScheduledPost, projects: Project[]) {
  return post.origin ?? (post.projectId ? projects.find(p=>p.id===post.projectId)?.origin ?? 'unknown' : 'unknown');
}
export function readiness(input: { title: string; description: string; hasVideo: boolean; hasCover: boolean; hasCaptions: boolean; hook: string }) {
  return [{label:'Video rendered',passed:input.hasVideo},{label:'Title added',passed:!!input.title.trim()},{label:'Description added',passed:!!input.description.trim()},{label:'Cover chosen',passed:input.hasCover},{label:'Subtitles prepared',passed:input.hasCaptions},{label:'Opening hook added',passed:!!input.hook.trim()}];
}
export function postingTimeEvidence(posts: ScheduledPost[]) {
  const valid=posts.filter(p=>p.status==='published' && p.stats && p.stats.views>0 && /^\d{2}:\d{2}$/.test(p.time));
  if(valid.length<5) return 'Log at least five published posts with views and posting times before comparing time slots. No best time is known yet.';
  const slots=new Map<string,{sum:number;count:number}>();
  for(const p of valid){const h=p.time.slice(0,2); const v=slots.get(h)??{sum:0,count:0}; v.sum+=p.stats!.views;v.count++;slots.set(h,v);}
  const best=[...slots].filter(([,v])=>v.count>=2).sort((a,b)=>b[1].sum/b[1].count-a[1].sum/a[1].count)[0];
  return best?`Your highest average logged views occurred around ${best[0]}:00 (${best[1].count} posts). Small sample; test again in the same timezone. This is not a prediction.`:'More repeated time slots are needed. Log at least two posts in a slot before comparing it.';
}

export function transcriptCues(chunks:Cue[],start:number,end:number):Cue[]{
 return chunks.filter(c=>c.end>start&&c.start<end).map(c=>({start:Math.max(0,c.start-start),end:Math.min(end-start,c.end-start),text:c.text})).filter(c=>c.end>c.start);
}
export function validateStudioVariants(action:typeof studioActions[number],result:StudioResult){
 const count=action==='translate'?1:action==='repurpose'?4:action==='clip-score'?null:3;
 if(count!==null&&result.variants.length!==count)throw new Error(`Expected ${count} options.`);
 if(action==='winner'&&result.variants.some(v=>[v.hook,v.body,v.cta].join(' ').trim().split(/\s+/).length<75))throw new Error('Each winner script must be at least thirty seconds.');
 return result;
}
