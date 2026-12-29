import {createClient} from '@supabase/supabase-js';
import {describe,it,expect} from 'vitest';
const token=process.env['STORYPOP_SECURITY_TEST_ACCESS_TOKEN'];
describe.skipIf(!token)('private Creator Studio policies',()=>{
 const client=()=>createClient(process.env['SUPABASE_URL']!,process.env['SUPABASE_PUBLISHABLE_KEY']!,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:`Bearer ${token}`}}});
 it('saves and removes only results created by this check',async()=>{
  const db=client();const owner=process.env['STORYPOP_SECURITY_TEST_USER_ID']!;let id:string|undefined;
  try{
   const row=await db.from('studio_results').insert({user_id:owner,item_key:`check-${crypto.randomUUID()}`,action:'hooks',input:{},result:{title:'Policy check',summary:'',score:null,checks:[],variants:[]}}).select('id').single();
   expect(row.error).toBeNull();id=row.data?.id;expect(id).toBeTruthy();
   const read=await db.from('studio_results').select('id').eq('id',id!).single();expect(read.data?.id).toBe(id);
   const anonymous=createClient(process.env['SUPABASE_URL']!,process.env['SUPABASE_PUBLISHABLE_KEY']!,{auth:{persistSession:false}});
   const hidden=await anonymous.from('studio_results').select('id').eq('id',id!);expect(hidden.data?.length??0).toBe(0);
  }finally{if(id)expect((await db.from('studio_results').delete().eq('id',id)).error).toBeNull();}
 });
 it('rejects result attribution to another owner',async()=>{
  const denied=await client().from('studio_results').insert({user_id:crypto.randomUUID(),item_key:'policy-denied',action:'hooks',input:{},result:{}});expect(denied.error?.code).toBe('42501');
 });
 it('prevents browser clients forging completed media',async()=>{
  const denied=await client().from('studio_media').insert({user_id:process.env['STORYPOP_SECURITY_TEST_USER_ID']!,item_key:'policy-denied',kind:'broll',status:'completed',output_path:'other-owner/video.mp4'});expect(denied.error?.code).toBe('42501');
 });
});
