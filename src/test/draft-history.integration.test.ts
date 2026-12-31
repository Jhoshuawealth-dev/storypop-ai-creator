import {createClient} from '@supabase/supabase-js';
import {describe,it,expect} from 'vitest';
const token=process.env['STORYPOP_SECURITY_TEST_ACCESS_TOKEN'];
describe.skipIf(!token)('owner-private resumable drafts',()=>{
 it('keeps two separate drafts, rejects stale writes and hides them from signed-out users',async()=>{
  const owner=process.env['STORYPOP_SECURITY_TEST_USER_ID']!;
  const db=createClient(process.env['SUPABASE_URL']!,process.env['SUPABASE_PUBLISHABLE_KEY']!,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:`Bearer ${token}`}}});
  const ids=[crypto.randomUUID(),crypto.randomUUID()];
  try{
   for(const [index,id] of ids.entries()){const result=await db.rpc('save_creation_draft',{draft_id:id,payload:{idea:`Check ${index}`},resume_step:'/create/scenes',saved_at:'2030-01-02T00:00:00Z'});expect(result.error).toBeNull();}
   expect((await db.rpc('save_creation_draft',{draft_id:ids[0],payload:{idea:'stale'},resume_step:'/create/idea',saved_at:'2030-01-01T00:00:00Z'})).error).toBeNull();
   const read=await db.from('creation_drafts').select('id,draft,step').in('id',ids);expect(read.error).toBeNull();expect(read.data).toHaveLength(2);expect(read.data?.find(r=>r.id===ids[0])?.draft).toEqual({idea:'Check 0'});expect(read.data?.find(r=>r.id===ids[0])?.step).toBe('/create/scenes');
   const anon=createClient(process.env['SUPABASE_URL']!,process.env['SUPABASE_PUBLISHABLE_KEY']!,{auth:{persistSession:false}});const hidden=await anon.from('creation_drafts').select('id').in('id',ids);expect(hidden.data?.length??0).toBe(0);
   const denied=await db.from('creation_drafts').insert({id:crypto.randomUUID(),user_id:crypto.randomUUID(),draft:{}});expect(denied.error?.code).toBe('42501');
   const own=await db.from('creation_drafts').select('user_id').in('id',ids);expect(own.data?.every(r=>r.user_id===owner)).toBe(true);
  }finally{expect((await db.from('creation_drafts').delete().in('id',ids)).error).toBeNull();}
 });
});