import {describe,it,expect} from 'vitest';
import {brollInput,ownedMediaPath,ratios,srtFromCues,estimatedCues,postOrigin,readiness,postingTimeEvidence,studioResultSchema,transcriptCues,validateStudioVariants} from '../lib/studio-rules';
import {isFalQueueUrl,speechConfig} from '../lib/fal-models';
import type {Project,ScheduledPost} from '../lib/catalog';
const post:ScheduledPost={id:'post',title:'Video',date:'2026-12-25',time:'10:00',platform:'YouTube',status:'published'};
const project:Project={id:'project',title:'Video',durationSeconds:30,createdAt:'2026-12-25',status:'completed',origin:'storypop'};
describe('B-roll and export rules',()=>{
 it('uses silent low-cost 480p draft with safety enabled',()=>expect(brollInput('Coffee beans',5,'9:16',true)).toEqual({prompt:'Coffee beans',duration:5,aspect_ratio:'9:16',resolution:'480P',generate_audio:false,enable_safety_checker:true}));
 it('uses 768p for a final B-roll clip',()=>expect(brollInput('Coffee beans',5,'1:1',false).resolution).toBe('768P'));
 it('clamps short clips to the documented two to fifteen second range',()=>{expect(brollInput('x',1,'9:16',true).duration).toBe(2);expect(brollInput('x',90,'9:16',true).duration).toBe(15);});
 it('exports platform ratios at even codec-compatible dimensions',()=>{expect(ratios['9:16']).toEqual([1080,1920]);expect(ratios['4:5']).toEqual([1080,1350]);expect(ratios['1:1']).toEqual([1080,1080]);expect(ratios['16:9']).toEqual([1920,1080]);});
 it('accepts only paths belonging to this user',()=>{expect(ownedMediaPath('alice/studio/clip.mp4','alice')).toBe(true);for(const path of ['bob/a.mp4','alice2/a.mp4','alice/../bob/a.mp4','alice/https://evil','alice/..\\bob'])expect(ownedMediaPath(path,'alice')).toBe(false);});
 it('allows only known provider queue roots',()=>{expect(isFalQueueUrl('https://queue.fal.run/minimax/h3-max-turbo/requests/job/status')).toBe(true);expect(isFalQueueUrl('https://queue.fal.run/fal-ai/ffmpeg-api/requests/job')).toBe(true);expect(isFalQueueUrl('https://evil.test/minimax/h3-max-turbo/requests/job')).toBe(false);expect(isFalQueueUrl('https://queue.fal.run/minimax/unknown/requests/job')).toBe(false);});
});
describe('Subtitle output',()=>{
 it('exports proper SRT timestamps and edited dialogue',()=>expect(srtFromCues([{start:0,end:1.5,text:'Hello creator'},{start:61,end:62,text:'Next line'}])).toBe('1\n00:00:00,000 --> 00:00:01,500\nHello creator\n\n2\n00:01:01,000 --> 00:01:02,000\nNext line\n'));
 it('does not export empty or reversed subtitle cues',()=>expect(srtFromCues([{start:2,end:1,text:'bad'},{start:0,end:1,text:'  '}])).toBe(''));
 it('makes estimated timing span exactly the chosen duration',()=>{const cues=estimatedCues('one two three four five six seven eight',30);expect(cues).toHaveLength(2);expect(cues[0]?.start).toBe(0);expect(cues[1]?.end).toBe(30);});
 it('does not create subtitle content for empty scripts',()=>expect(estimatedCues('',30)).toEqual([]));
});
describe('Honest publishing and measurement',()=>{
 it('does not mark manually uploaded posts as manually CREATED content',()=>expect(postOrigin({...post,delivery:'manual',projectId:project.id},[project])).toBe('storypop'));
 it('leaves old unattributed posts unknown',()=>expect(postOrigin(post,[project])).toBe('unknown'));
 it('honors explicit creator corrections of source',()=>expect(postOrigin({...post,origin:'manual',projectId:project.id},[project])).toBe('manual'));
 it('does not pass video readiness just because there is a script',()=>{const checks=readiness({title:'title',description:'description',hasVideo:false,hasCover:false,hasCaptions:false,hook:'hook'});expect(checks.find(c=>c.label==='Video rendered')?.passed).toBe(false);expect(checks.filter(c=>c.passed)).toHaveLength(3);});
 it('does not invent a best posting time from missing performance data',()=>expect(postingTimeEvidence([post])).toContain('No best time is known yet'));
 it('only compares measured and repeated time slots',()=>{const rows=Array.from({length:5},(_,i)=>({...post,id:String(i),time:i<3?'10:30':'18:00',stats:{views:i<3?100:500,likes:1,comments:0,shares:0}}));expect(postingTimeEvidence(rows)).toContain('18:00 (2 posts)');});
 it('rejects virality guarantees disguised as a score of 100',()=>expect(studioResultSchema.safeParse({title:'Quality',summary:'Estimate',score:100,checks:[],variants:[]}).success).toBe(false));
});

describe('Localized narration and structured variants',()=>{
 it('selects supported localized Kokoro models',()=>{expect(speechConfig('Spanish','david')).toEqual({model:'fal-ai/kokoro/spanish',voice:'ef_dora'});expect(speechConfig('French','sarah').voice).toBe('ff_siwis');expect(speechConfig('Italian','john').voice).toBe('if_sara');expect(speechConfig('Portuguese','ava').voice).toBe('pf_dora');});
 it('does not silently narrate German as English',()=>expect(()=>speechConfig('German','david')).toThrow('not supported'));
 it('preserves the selected English voice',()=>expect(speechConfig('English','david').voice).toBe('am_adam'));
 it('uses clip-relative transcript timing and drops outside segments',()=>expect(transcriptCues([{start:4,end:6,text:'a'},{start:6,end:9,text:'b'},{start:10,end:12,text:'c'}],5,10)).toEqual([{start:0,end:1,text:'a'},{start:1,end:4,text:'b'}]));
 const variant={label:'A',title:'title',hook:'hook',body:'body',cta:'cta',caption:'',hashtags:[],cover:''};
 const base={title:'Options',summary:'',score:null,checks:[],variants:[variant]};
 it('requires exactly three hooks',()=>{expect(()=>validateStudioVariants('hooks',base)).toThrow();expect(validateStudioVariants('hooks',{...base,variants:[variant,variant,variant]}).variants).toHaveLength(3);});
 it('requires exactly four platform packs',()=>{expect(()=>validateStudioVariants('repurpose',base)).toThrow();expect(validateStudioVariants('repurpose',{...base,variants:[variant,variant,variant,variant]}).variants).toHaveLength(4);});
 it('requires one translation',()=>expect(validateStudioVariants('translate',base).variants).toHaveLength(1));
 it('does not accept winner scripts shorter than thirty seconds',()=>expect(()=>validateStudioVariants('winner',{...base,variants:[variant,variant,variant]})).toThrow('thirty seconds'));
});
