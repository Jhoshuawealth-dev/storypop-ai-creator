import {describe,it,expect,vi,beforeEach} from 'vitest';
const mocks=vi.hoisted(()=>({read:vi.fn(),claim:vi.fn(),submit:vi.fn(),update:vi.fn(),insert:vi.fn()}));
vi.mock('@tanstack/react-start',()=>({createServerFn:()=>({middleware(){return this;},inputValidator(){return this;},handler(fn:unknown){return fn;}})}));
vi.mock('@/integrations/supabase/auth-middleware',()=>({requireSupabaseAuth:{}}));
vi.mock('../lib/fal.server',()=>({submitFal:mocks.submit,FalError:class FalError extends Error{}}));
vi.mock('../lib/hook-preview.server',()=>({avatarBlob:()=>new Blob(['portrait'],{type:'image/jpeg'}),presenterPortrait:()=>''}));
vi.mock('@/integrations/supabase/client.server',()=>({supabaseAdmin:{from:()=>({insert:mocks.insert,update:(data:unknown)=>{mocks.update(data);return {eq(){return this;},select(){return this;},maybeSingle:mocks.claim,then(resolve:(v:unknown)=>unknown){return Promise.resolve({error:null}).then(resolve);}};}}),storage:{from:()=>({upload:async()=>({error:null})})}}}));
import {startHookPreviewJob} from '../lib/hook-submission.server';
const invoke=startHookPreviewJob as unknown as (input:{data:{hook:string;gender:'Male';retry:boolean};context:{userId:string;supabase:unknown}})=>Promise<{id:string}>;
const context={userId:'owner',supabase:{from:()=>({select(){return this;},eq(){return this;},maybeSingle:mocks.read})}};
describe('paid hook submission orchestration',()=>{
 beforeEach(()=>{vi.clearAllMocks();});
 it('returns a cached completed preview without submitting any paid models',async()=>{
  mocks.read.mockResolvedValue({data:{id:'cached',status:'completed'},error:null});expect(await invoke({data:{hook:'Buy better coffee',gender:'Male',retry:false},context})).toEqual({id:'cached'});expect(mocks.submit).not.toHaveBeenCalled();expect(mocks.insert).not.toHaveBeenCalled();
 });
 it('does not resubmit an in-progress or uncertain preview',async()=>{
  for(const status of ['starting','processing','saving']){mocks.read.mockResolvedValue({data:{id:'active',status},error:null});expect((await invoke({data:{hook:'Buy better coffee',gender:'Male',retry:false},context})).id).toBe('active');}expect(mocks.submit).not.toHaveBeenCalled();
 });
 it('does not automatically retry a failed paid preview',async()=>{
  mocks.read.mockResolvedValue({data:{id:'failed',status:'failed'},error:null});await invoke({data:{hook:'Buy better coffee',gender:'Male',retry:false},context});expect(mocks.submit).not.toHaveBeenCalled();
 });
 it('allows a paid retry only after atomically claiming a failed preview',async()=>{
  mocks.read.mockResolvedValue({data:{id:'retry',status:'failed'},error:null});mocks.claim.mockResolvedValue({data:{id:'retry'},error:null});mocks.submit.mockResolvedValue({request_id:'new-voice',status_url:'status',response_url:'result'});
  expect((await invoke({data:{hook:'Buy better coffee',gender:'Male',retry:true},context})).id).toBe('retry');expect(mocks.submit).toHaveBeenCalledExactlyOnceWith('fal-ai/kokoro/american-english',{prompt:'Buy better coffee',voice:'am_adam',speed:1,enable_safety_checker:true});
 });
 it('losing a concurrent retry claim cannot submit another paid voice',async()=>{
  mocks.read.mockResolvedValue({data:{id:'retry',status:'failed'},error:null});mocks.claim.mockResolvedValue({data:null,error:null});await invoke({data:{hook:'Buy better coffee',gender:'Male',retry:true},context});expect(mocks.submit).not.toHaveBeenCalled();
 });
 it('fails closed when saved-preview lookup fails',async()=>{
  mocks.read.mockResolvedValue({data:null,error:{message:'offline'}});await expect(invoke({data:{hook:'Buy better coffee',gender:'Male',retry:false},context})).rejects.toThrow('No render started');expect(mocks.submit).not.toHaveBeenCalled();
 });
});