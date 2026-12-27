import {createServerFn} from '@tanstack/react-start';
import {z} from 'zod';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {brollInput,ownedMediaPath,ratios} from './studio-rules';
const mediaInput=z.object({itemKey:z.string().min(1).max(200),kind:z.enum(['broll','resize','trim','compose']),prompt:z.string().max(5000).default(''),duration:z.number().min(2).max(600).default(5),ratio:z.enum(['9:16','1:1','4:5','16:9']).default('9:16'),draft:z.boolean().default(true),sourcePath:z.string().max(500).default(''),start:z.number().min(0).max(36000).default(0),paths:z.array(z.string().max(500)).max(20).default([]),durations:z.array(z.number().min(1).max(600)).max(20).default([]),mode:z.enum(['crop','pad']).default('pad')});
export const startStudioMedia=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((i:unknown)=>mediaInput.parse(i)).handler(async({data,context})=>{
 const {supabaseAdmin:admin}=await import('@/integrations/supabase/client.server');
 const {submitFal}=await import('./fal.server');
 if(data.kind==='broll' && (data.prompt.trim().length<5 || data.ratio==='4:5')) throw new Error('Add a visual prompt and use 9:16, 1:1 or 16:9 for B-roll.');
 const paths=data.kind==='compose'?data.paths:[data.sourcePath];
 if(data.kind!=='broll' && (!paths.length || paths.some(p=>!ownedMediaPath(p,context.userId)))) throw new Error('Choose a video saved to your own account.');
 if(data.kind==='compose' && (data.paths.length!==data.durations.length || data.paths.length<2)) throw new Error('Choose at least two clips with durations.');
 const {data:existing}=await context.supabase.from('studio_media').select('id').eq('user_id',context.userId).eq('item_key',data.itemKey).in('status',['starting','processing','saving']).maybeSingle();
 if(existing)return {id:existing.id};
 const {data:row,error}=await admin.from('studio_media').insert({user_id:context.userId,item_key:data.itemKey,kind:data.kind,prompt:data.prompt,settings:data,status:'starting'}).select('id').single();
 if(error)throw new Error('A render is already running or could not be saved. Refresh its status before trying again.');
 let submitted=false;
 try {
  let model='minimax/h3-max-turbo/text-to-video';let input:Record<string,unknown>=brollInput(data.prompt,data.duration,data.ratio,data.draft);
  if(data.kind!=='broll'){
   const urls:string[]=[];
   for(const path of paths){ const {data:s,error:e}=await admin.storage.from('generated-videos').createSignedUrl(path,86400);if(e||!s)throw new Error('Could not read the saved clip.');urls.push(s.signedUrl); }
   if(data.kind==='resize'){const [width,height]=ratios[data.ratio];model='fal-ai/workflow-utilities/scale-video';input={video_url:urls[0],width,height,mode:data.mode};}
   if(data.kind==='trim'){model='fal-ai/workflow-utilities/trim-video';input={video_url:urls[0],start_time:data.start,end_time:data.start+data.duration};}
   if(data.kind==='compose'){model='fal-ai/ffmpeg-api/compose';let time=0;input={tracks:[{id:'visual',type:'video',keyframes:urls.map((url,i)=>{const d=(data.durations[i]??5)*1000;const key={url,timestamp:time,duration:d};time+=d;return key;})}]};}
  }
  submitted=true;
  const request=await submitFal(model,input);
  const {error:e}=await admin.from('studio_media').update({request,status:'processing'}).eq('id',row.id).eq('status','starting');
  if(e)throw new Error('The provider may be rendering, but its status could not be saved. Do not start another render.');
  return {id:row.id};
 }catch(e){const message=e instanceof Error?e.message:'Could not start rendering.';const {FalError}=await import('./fal.server');const certain=!submitted || e instanceof FalError;await admin.from('studio_media').update({status:certain?'failed':'starting',error:certain?message:'Provider status is uncertain. Do not resubmit; check your fal.ai requests.'}).eq('id',row.id);throw new Error(message);}
});
export const loadStudioMedia=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((i:unknown)=>z.object({itemKey:z.string().min(1).max(200)}).parse(i)).handler(async({data,context})=>{
 const {data:rows,error}=await context.supabase.from('studio_media').select('*').eq('user_id',context.userId).eq('item_key',data.itemKey).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(10);
 if(error)throw new Error('Could not load saved clips.');
 const {advanceStudioMedia}=await import('./studio-media.server');
 for(const row of rows??[]) if(['processing','saving'].includes(row.status)) await advanceStudioMedia(row.id,context.userId);
 const {data:fresh,error:readError}=await context.supabase.from('studio_media').select('id,kind,prompt,status,output_path,error,created_at,settings').eq('user_id',context.userId).eq('item_key',data.itemKey).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(10);
 if(readError)throw new Error('Could not refresh clips.');
 const result=[];
 for(const row of fresh??[]){let url:string|null=null;if(row.output_path && ownedMediaPath(row.output_path,context.userId)){const signed=await context.supabase.storage.from('generated-videos').createSignedUrl(row.output_path,3600);url=signed.data?.signedUrl??null;} result.push({...row,url});}
 return result;
});
