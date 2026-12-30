import type { CreateDraft } from './store';
export const creationSteps = ['/create/idea','/create/script','/create/scenes','/create/character','/create/voice','/create/style','/create/settings','/create/generating','/create/result'] as const;
export function resumeStep(step: string) {
  return creationSteps.find(s => s === step) ?? '/create/idea';
}
export function hasDraftContent(draft: CreateDraft) {
  return !!(draft.idea.trim() || draft.topic?.trim() || draft.productUrl?.trim() || draft.script.hook.trim() || draft.script.body.trim());
}
export function draftTitle(draft: Partial<CreateDraft>) {
  return (draft.post?.title || draft.idea || draft.script?.hook || draft.topic || draft.productUrl || 'Untitled video').slice(0,100);
}