/** Verified fal endpoints. LivePortrait requires driving video, not speech audio. */
export const FAL_MODELS = {
  voice: 'fal-ai/kokoro/american-english',
  avatar: 'heygen/avatar-6/image-to-video',
  transcribe: 'fal-ai/whisper',
  trim: 'fal-ai/workflow-utilities/trim-video',
} as const;

export const kokoroVoices = [
  { id: 'am_adam', name: 'Adam', gender: 'Male', style: 'Warm', sample: 'Welcome to Storypop. Let me tell you a story.' },
  { id: 'am_michael', name: 'Michael', gender: 'Male', style: 'Clear', sample: 'Here is a simple idea worth sharing.' },
  { id: 'am_echo', name: 'Echo', gender: 'Male', style: 'Conversational', sample: 'Hey, I found something you need to see.' },
  { id: 'af_heart', name: 'Heart', gender: 'Female', style: 'Friendly', sample: 'Okay, so I tried this and loved the result.' },
  { id: 'af_sarah', name: 'Sarah', gender: 'Female', style: 'Natural', sample: 'Here is how to make your next story stand out.' },
  { id: 'af_bella', name: 'Bella', gender: 'Female', style: 'Warm', sample: 'Let me show you something special.' },
] as const;

const legacyVoices: Record<string, string> = {
  david: 'am_adam', mark: 'am_michael', john: 'am_echo',
  sarah: 'af_sarah', ava: 'af_heart', lola: 'af_bella',
};
export function kokoroVoice(id: string): string {
  const voice = legacyVoices[id] ?? id;
  return kokoroVoices.some((v) => v.id === voice) ? voice : 'af_heart';
}

export function spokenScript(script: { hook?: string | undefined; body?: string | undefined; cta?: string | undefined }): string {
  return [script.hook, script.body, script.cta].filter((part) => part?.trim()).join('\n\n').trim();
}

/** Only provider-owned media can be downloaded by the server. Never follow redirects. */
export function isFalMediaUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      (url.hostname === 'fal.media' || url.hostname.endsWith('.fal.media'));
  } catch { return false; }
}

export function isFalQueueUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.origin === 'https://queue.fal.run' && !url.username && !url.password &&
      /^\/(fal-ai\/kokoro|heygen\/avatar-6|fal-ai\/whisper|fal-ai\/workflow-utilities|fal-ai\/ffmpeg-api|minimax\/h3-max-turbo)\/requests\/[a-zA-Z0-9_-]+(\/status|\/cancel)?$/.test(url.pathname);
  } catch { return false; }
}
/** Language-specific Kokoro endpoints verified against fal documentation. */
export function speechConfig(language: string, voiceId: string) {
  if(language==='English')return {model:FAL_MODELS.voice,voice:kokoroVoice(voiceId)};
  const localized:Record<string,{model:string;voice:string}>={French:{model:'fal-ai/kokoro/french',voice:'ff_siwis'},Spanish:{model:'fal-ai/kokoro/spanish',voice:'ef_dora'},Italian:{model:'fal-ai/kokoro/italian',voice:'if_sara'},Portuguese:{model:'fal-ai/kokoro/brazilian-portuguese',voice:'pf_dora'}};
  const config=localized[language];
  if(!config)throw new Error('This voice language is not supported by the configured Kokoro models. Choose English, French, Spanish, Italian or Portuguese.');
  return config;
}
