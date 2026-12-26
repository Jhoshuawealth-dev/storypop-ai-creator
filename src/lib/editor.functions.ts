import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
export const getEditorVideo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ path: z.string().min(1).max(2000) }).parse(input))
  .handler(async ({ data, context }) => {
    if (!data.path.startsWith(`${context.userId}/`) || data.path.includes(".."))
      throw new Error("Video not found.");
    const { data: signed, error } = await context.supabase.storage
      .from("generated-videos")
      .createSignedUrl(data.path, 3600);
    if (error || !signed) throw new Error("Could not open this video. Please retry.");
    return { url: signed.signedUrl };
  });
export const generatePostCaption = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ script: z.string().min(1).max(12000), platform: z.string().max(100) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { creatorJson, brainContext, aiFailure } = await import("./creator-ai.server");
    try {
      const brain = await brainContext(context.supabase, context.userId);
      const result = z
        .object({
          description: z.string().max(3000),
          hashtags: z.array(z.string().max(100)).max(10),
          cta: z.string().max(1000),
        })
        .parse(
          await creatorJson(
            `Return ONLY JSON {"description":string,"hashtags":[string],"cta":string}. Write accurate, searchable publishing metadata for this script, without unsupported claims. ${brain}\nPlatform:${data.platform}\nScript:${data.script}`,
          ),
        );
      return { ok: true as const, result };
    } catch (error) {
      return { ok: false as const, error: aiFailure(error) };
    }
  });

export const getRenderedProject = createServerFn({method:'POST'})
 .middleware([requireSupabaseAuth])
 .inputValidator((i:unknown)=>z.object({id:z.string().max(200).default('')}).parse(i))
 .handler(async({data,context})=>{
  let query=context.supabase.from('projects').select('id,title,script,scenes,duration_seconds,video_path,thumbnail_path,status,created_at').eq('user_id',context.userId);
  if(data.id && /^[0-9a-f-]{36}$/i.test(data.id))query=query.eq('id',data.id);
  else if(data.id) {
   const {data:library,error}=await context.supabase.from('user_library').select('projects').eq('user_id',context.userId).maybeSingle();
   if(error)throw new Error('Could not load project.');
   const rows=Array.isArray(library?.projects)?library.projects:[];
   const found=rows.find(p=>p&&typeof p==='object'&&!Array.isArray(p)&&p['id']===data.id);
   if(!found || typeof found!=='object' || Array.isArray(found))return null;
   const path=typeof found['videoPath']==='string'?found['videoPath']:null;
   if(!path || !path.startsWith(`${context.userId}/`) || path.includes('..'))return null;
   const signed=await context.supabase.storage.from('generated-videos').createSignedUrl(path,3600);
   return {id:data.id,title:String(found['title']??'Untitled video'),path,url:signed.data?.signedUrl??null,thumbnail:null,duration:Number(found['durationSeconds']??30),script:found['script']??null,scenes:found['scenes']??null,createdAt:String(found['createdAt']??'')};
  }else query=query.not('video_path','is',null).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(1);
  const {data:row,error}=await query.maybeSingle();if(error)throw new Error('Could not load rendered project.');
  if(!row?.video_path || !row.video_path.startsWith(`${context.userId}/`) || row.video_path.includes('..'))return null;
  const signed=await context.supabase.storage.from('generated-videos').createSignedUrl(row.video_path,3600);
  const thumb=row.thumbnail_path?.startsWith(`${context.userId}/`)?await context.supabase.storage.from('generated-videos').createSignedUrl(row.thumbnail_path,3600):null;
  return {id:row.id,title:row.title,path:row.video_path,url:signed.data?.signedUrl??null,thumbnail:thumb?.data?.signedUrl??null,duration:row.duration_seconds,script:row.script,scenes:row.scenes,createdAt:row.created_at};
 });
