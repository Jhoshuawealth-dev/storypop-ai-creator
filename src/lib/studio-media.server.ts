import {z} from 'zod';
import {falStatus,falResult,downloadFalMedia,mediaUrl} from './fal.server';
import {isFalMediaUrl} from './fal-models';
const requestSchema=z.object({request_id:z.string(),status_url:z.string(),response_url:z.string()});
export async function advanceStudioMedia(id:string,userId:string){
 const {supabaseAdmin:admin}=await import('@/integrations/supabase/client.server');
 const {data:row}=await admin.from('studio_media').select('*').eq('id',id).eq('user_id',userId).in('status',['processing','saving']).maybeSingle();
 if(!row)return;
 const request=requestSchema.parse(row.request);
 let payload:unknown;
 try {if((await falStatus(request)).status!=='COMPLETED')return;payload=await falResult(request);}catch(e){await admin.from('studio_media').update({status:'failed',error:e instanceof Error?e.message:'Rendering failed.'}).eq('id',id).eq('status','processing');return;}
 const {data:lock}=await admin.from('studio_media').update({status:'saving'}).eq('id',id).eq('user_id',userId).eq('status','processing').select('id').maybeSingle();
 if(!lock && row.status!=='saving')return;
 try {
  const url=row.kind==='compose'?z.object({video_url:z.string().refine(isFalMediaUrl)}).parse(payload).video_url:mediaUrl(payload,'video');
  const blob=await downloadFalMedia(url,100*1024*1024);const path=`${userId}/studio/${id}/video.mp4`;
  const {error}=await admin.storage.from('generated-videos').upload(path,blob,{contentType:'video/mp4',upsert:true});if(error)throw new Error('Could not save the clip.');
  await admin.from('studio_media').update({status:'completed',output_path:path,error:null}).eq('id',id).eq('status','saving');
 }catch(e){await admin.from('studio_media').update({status:'failed',error:e instanceof Error?e.message:'Could not save clip.'}).eq('id',id).eq('status','saving');}
}
