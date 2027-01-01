import {describe,it,expect} from 'vitest';
import {hookInput,hookCacheKey,hookPreviewEstimate,missingHookPresenters} from '../lib/hook-preview-rules';
import {resumeStep,draftTitle,hasDraftContent} from '../lib/draft-history';
import type {CreateDraft} from '../lib/store';
describe('resumable creation history',()=>{
 it('returns every real creation step including video settings',()=>{expect(resumeStep('/create/scenes')).toBe('/create/scenes');expect(resumeStep('/create/settings')).toBe('/create/settings');expect(resumeStep('/untrusted')).toBe('/create/idea');});
 it('names separate drafts from their own content',()=>{expect(draftTitle({idea:'Coffee launch'})).toBe('Coffee launch');expect(draftTitle({idea:'Shoe launch'})).toBe('Shoe launch');});
 it('does not save an empty new project but preserves partial ideas',()=>{const empty={idea:'',script:{hook:'',body:'',cta:''}} as CreateDraft;expect(hasDraftContent(empty)).toBe(false);expect(hasDraftContent({...empty,idea:'My half-written idea'})).toBe(true);expect(hasDraftContent({...empty,script:{hook:'An opening',body:'',cta:''}})).toBe(true);});
});
describe('automatic paid hook previews',()=>{
 it('automatically requests both missing presenters but never submits while paused',()=>{expect(missingHookPresenters([],true)).toEqual(['Male','Female']);expect(missingHookPresenters([],false)).toEqual([]);});
 it('does not auto-regenerate any previously saved presenter, including failed ones',()=>{expect(missingHookPresenters([{gender:'Male'}],true)).toEqual(['Female']);expect(missingHookPresenters([{gender:'Male'},{gender:'Female'}],true)).toEqual([]);});
 it('reuses unchanged hooks even after harmless whitespace changes',async()=>expect(await hookCacheKey('Buy  better coffee','Male')).toBe(await hookCacheKey(' Buy better coffee ','Male')));
 it('separates Male, Female and changed hook videos',async()=>{const male=await hookCacheKey('Buy better coffee','Male');expect(male).not.toBe(await hookCacheKey('Buy better coffee','Female'));expect(male).not.toBe(await hookCacheKey('Try our coffee','Male'));});
 it('bounds automatically submitted speech and rejects unsupported presenters',()=>{expect(hookInput.safeParse({hook:'Buy better coffee',gender:'Female'}).success).toBe(true);expect(hookInput.safeParse({hook:'x'.repeat(301),gender:'Male'}).success).toBe(false);expect(hookInput.safeParse({hook:'Buy better coffee',gender:'Unknown'}).success).toBe(false);expect(hookInput.safeParse({hook:Array(51).fill('one').join(' '),gender:'Male'}).success).toBe(false);});
 it('estimates both paid presenters, including speech cost',()=>expect(hookPreviewEstimate('one two three four five')).toBeCloseTo(0.40092));
});