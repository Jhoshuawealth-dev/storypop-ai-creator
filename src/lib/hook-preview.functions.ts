import {createServerFn} from '@tanstack/react-start';
import {z} from 'zod';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {hookInput,hookCacheKey} from './hook-preview-rules';
import {ownedMediaPath} from './studio-rules';
export const startHookPreview=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>hookInput.parse(input)).handler(async({data,context})=>{
 const {startHookPreviewJob}=await import('./hook-submission.server');
 return startHookPreviewJob({data,context});
});
export const loadHookPreviews=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({hook:hookInput.shape.hook}).parse(input)).handler(async({data,context})=>{
 const keys=await Promise.all(['Male','Female'].map(g=>hookCacheKey(data.hook,g)));
 const {data:rows,error}=await context.supabase.from('studio_media').select('id,status').eq('user_id',context.userId).eq('kind','hook').in('item_key',keys);if(error)throw new Error('Could not load hook previews.');
 const {advanceHookPreview}=await import('./hook-preview.server');for(const row of rows??[])if(row.status==='processing')await advanceHookPreview(row.id,context.userId);
 const {data:fresh,error:readError}=await context.supabase.from('studio_media').select('id,status,settings,output_path,error').eq('user_id',context.userId).eq('kind','hook').in('item_key',keys);if(readError)throw new Error('Could not refresh previews.');
 return Promise.all((fresh??[]).map(async row=>{const gender=z.object({gender:z.enum(['Male','Female'])}).parse(row.settings).gender;let url:string|null=null;if(row.status==='completed'&&row.output_path&&ownedMediaPath(row.output_path,context.userId)){const signed=await context.supabase.storage.from('generated-videos').createSignedUrl(row.output_path,3600);url=signed.data?.signedUrl??null;}return {...row,gender,url};}));
});