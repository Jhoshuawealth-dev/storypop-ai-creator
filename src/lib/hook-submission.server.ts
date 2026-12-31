import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '@/integrations/supabase/types';
import type {z} from 'zod';
import {hookInput,hookCacheKey} from './hook-preview-rules';
export async function startHookPreviewJob({data,context}:{data:z.infer<typeof hookInput>;context:{userId:string;supabase:SupabaseClient<Database>}}){
 const key=await hookCacheKey(data.hook,data.gender);
 const {supabaseAdmin:admin}=await import('@/integrations/supabase/client.server');
 const {submitFal,FalError}=await import('./fal.server');const {avatarBlob,presenterPortrait}=await import('./hook-preview.server');const {FAL_MODELS}=await import('./fal-models');
 const existing=await context.supabase.from('studio_media').select('id,status').eq('user_id',context.userId).eq('item_key',key).eq('kind','hook').maybeSingle();if(existing.error)throw new Error('Could not check saved previews. No render started.');
 let id=existing.data?.id;
 if(existing.data && !(data.retry&&existing.data.status==='failed'))return {id:existing.data.id};
 if(id){const {data:claimed,error}=await admin.from('studio_media').update({status:'starting',error:null}).eq('id',id).eq('user_id',context.userId).eq('status','failed').select('id').maybeSingle();if(error||!claimed)return {id};}
 else{
  const {data:row,error}=await admin.from('studio_media').insert({user_id:context.userId,item_key:key,kind:'hook',prompt:data.hook,status:'starting',settings:{gender:data.gender}}).select('id').single();
  if(error||!row){const duplicate=await context.supabase.from('studio_media').select('id').eq('item_key',key).eq('user_id',context.userId).maybeSingle();if(duplicate.data)return {id:duplicate.data.id};throw new Error('Could not reserve your preview. No render started.');}id=row.id;
 }
 let submitting=false;
 try{
  const image=avatarBlob(presenterPortrait(data.gender));const avatarPath=`${context.userId}/studio/${id}/presenter.jpg`;
  const {error}=await admin.storage.from('generated-videos').upload(avatarPath,image,{contentType:'image/jpeg',upsert:true});if(error)throw new Error('Could not save the presenter portrait.');
  submitting=true;const request=await submitFal(FAL_MODELS.voice,{prompt:data.hook,voice:data.gender==='Male'?'am_adam':'af_heart',speed:1,enable_safety_checker:true});
  const {error:saveError}=await admin.from('studio_media').update({status:'processing',request,settings:{gender:data.gender,phase:'voice',avatarPath},error:null}).eq('id',id).eq('status','starting');if(saveError)throw new Error('Voice may be generating but its status could not be saved. Do not retry.');
 }catch(e){const certain=!submitting||e instanceof FalError;await admin.from('studio_media').update({status:certain?'failed':'starting',error:certain?(e instanceof Error?e.message:'Could not start preview.'):'Provider status is uncertain. Do not retry; check your fal.ai requests.'}).eq('id',id).eq('status','starting');throw new Error(e instanceof Error?e.message:'Could not start preview.');}
 return {id};
}
