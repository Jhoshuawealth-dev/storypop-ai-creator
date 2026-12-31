import malePortrait from '@/assets/male-presenter.jpg?inline';
import femalePortrait from '@/assets/female-presenter.jpg?inline';
import {z} from 'zod';
import {avatarBlob} from './cloud-generation.server';
import {FAL_MODELS} from './fal-models';
import {downloadFalMedia,falStatus,falResult,mediaUrl,submitFal,FalError} from './fal.server';
export function presenterPortrait(gender:'Male'|'Female'){return gender==='Male'?malePortrait:femalePortrait;}
const stateSchema=z.object({phase:z.enum(['voice','avatar']),avatarPath:z.string(),audioPath:z.string().optional(),gender:z.enum(['Male','Female'])});
const requestSchema=z.object({request_id:z.string(),status_url:z.string(),response_url:z.string()});
export async function advanceHookPreview(id:string,userId:string){
 const {supabaseAdmin:admin}=await import('@/integrations/supabase/client.server');
 const {data:row}=await admin.from('studio_media').select('*').eq('id',id).eq('user_id',userId).eq('kind','hook').eq('status','processing').maybeSingle();if(!row)return;
 const request=requestSchema.parse(row.request);const state=stateSchema.parse(row.settings);
 let payload:unknown;
 try {if((await falStatus(request)).status!=='COMPLETED')return;payload=await falResult(request);}catch(e){
  if(e instanceof FalError && e.status!==429 && e.status<500)await admin.from('studio_media').update({status:'failed',error:e.message}).eq('id',id).eq('status','processing');
  return;
 }
 const {data:lock,error}=await admin.from('studio_media').update({status:'saving'}).eq('id',id).eq('user_id',userId).eq('status','processing').select('id').maybeSingle();if(error||!lock)return;
 let submitting=false;
 try {
  const bucket=admin.storage.from('generated-videos');
  if(state.phase==='voice'){
   const audio=await downloadFalMedia(mediaUrl(payload,'audio'),20*1024*1024);const audioPath=`${userId}/studio/${id}/hook.wav`;
   const {error:uploadError}=await bucket.upload(audioPath,audio,{contentType:'audio/wav',upsert:true});if(uploadError)throw new Error('Could not save the hook voice.');
   const image=await bucket.createSignedUrl(state.avatarPath,86400);const speech=await bucket.createSignedUrl(audioPath,86400);if(!image.data||!speech.data)throw new Error('Could not prepare presenter media.');
   submitting=true;
   const next=await submitFal(FAL_MODELS.avatar,{image_url:image.data.signedUrl,audio_url:speech.data.signedUrl,resolution:'1080p',enable_safety_checker:true,motion_expressiveness:'less'});
   const {error:saveError}=await admin.from('studio_media').update({status:'processing',request:next,settings:{...state,phase:'avatar',audioPath},error:null}).eq('id',id).eq('status','saving');
   if(saveError)throw new Error('The presenter render may have started, but its status could not be saved. Do not retry.');
  }else{
   const video=await downloadFalMedia(mediaUrl(payload,'video'),100*1024*1024);const path=`${userId}/studio/${id}/video.mp4`;
   const {error:uploadError}=await bucket.upload(path,video,{contentType:'video/mp4',upsert:true});if(uploadError)throw new Error('Could not save the hook preview.');
   const {error:saveError}=await admin.from('studio_media').update({status:'completed',output_path:path,error:null}).eq('id',id).eq('status','saving');if(saveError)throw new Error('Could not finish saving your preview.');
  }
 }catch(e){
  const certain=!submitting||e instanceof FalError;
  await admin.from('studio_media').update({status:certain?'failed':'saving',error:certain?(e instanceof Error?e.message:'Preview failed.'):'Provider status is uncertain. Do not retry; check your fal.ai requests.'}).eq('id',id).eq('status','saving');
 }
}
export {avatarBlob};