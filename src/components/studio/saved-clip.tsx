import {useServerFn} from '@tanstack/react-start';
import {useQuery} from '@tanstack/react-query';
import {getEditorVideo} from '@/lib/editor.functions';
import {useApp} from '@/lib/store';
import {VideoPreviewPlayer} from '@/components/ui/video-player';
import {Button} from '@/components/ui/button';
export function SavedClip({path}:{path:string}){
 const {isAuthenticated,user}=useApp();const load=useServerFn(getEditorVideo);
 const query=useQuery({queryKey:['saved-clip',user.email,path],queryFn:()=>load({data:{path}}),enabled:isAuthenticated});
 return <div className="mt-3"><p className="mb-2 text-xs font-bold text-primary">Selected B-roll</p><VideoPreviewPlayer src={query.data?.url??null} className="aspect-video w-full"/><Button variant="ghost" onClick={()=>void query.refetch()}>Refresh selected clip link</Button></div>;
}
