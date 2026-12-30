import {createServerFn} from '@tanstack/react-start';
import {z} from 'zod';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
export const loadCreationHistory=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({offset:z.number().int().min(0).default(0)}).parse(input)).handler(async({data,context})=>{
 const {data:rows,error}=await context.supabase.from('creation_drafts').select('id,draft,step,updated_at').eq('user_id',context.userId).eq('status','draft').order('updated_at',{ascending:false}).order('id',{ascending:false}).range(data.offset,data.offset+19);
 if(error)throw new Error('Could not load project history. Please retry.');return rows??[];
});