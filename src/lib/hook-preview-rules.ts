import {z} from 'zod';
export const hookInput=z.object({hook:z.string().trim().min(3).max(300).refine(s=>s.split(/\s+/).length<=50,'Keep the preview hook under 50 words.'),gender:z.enum(['Male','Female']),retry:z.boolean().default(false)});
export function hookPreviewEstimate(hook:string){return Math.max(2,hook.trim().split(/\s+/).filter(Boolean).length/2.5)*0.2+hook.length*0.00004;}
export function missingHookPresenters(rows:{gender:string}[],enabled:boolean){return enabled?(['Male','Female'] as const).filter(gender=>!rows.some(row=>row.gender===gender)):[];}
export async function hookCacheKey(hook:string,gender:string){
 const normalized=hook.trim().replace(/\s+/g,' ');
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(`english-presenter-v1:${gender}:${normalized}`));
 return `hook:${Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')}`;
}