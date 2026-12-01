// Live streaming to YouTube / Facebook (desktop app). Encodes the Live output with the mixer's sound
// and hands one-second chunks to Rust, where FFmpeg sends them over RTMPS.
import * as db from './db';
import { programStream } from './compositor.svelte';
import { mixStream } from './audio.svelte';
import { clock } from './recorder.svelte';
import { toast } from './ui.svelte';
import { invoke } from '@tauri-apps/api/core';

export type Platform = 'youtube' | 'facebook';
export const PLATFORMS: Platform[] = ['youtube', 'facebook'];

export const live = $state({ state: 'idle' as 'idle' | 'starting' | 'live', seconds: 0, targets: [] as Platform[] });

/** Stream keys live in their own kv entry, outside SETTINGS, so they never go into backup files. */
export const streamCfg = $state({
  youtube: { on: true, key: '' },
  facebook: { on: false, key: '' },
  kbps: 3500,
});
export async function loadStreamCfg() {
  const v = await db.get<typeof streamCfg>('kv', 'stream');
  if (v) { Object.assign(streamCfg.youtube, v.youtube); Object.assign(streamCfg.facebook, v.facebook); streamCfg.kbps = v.kbps ?? 3500; }
}
export const saveStreamCfg = () => db.put('kv', $state.snapshot(streamCfg), 'stream');

const FORMATS = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
let mr: MediaRecorder | null = null;
let timer = 0;

export async function goLive(): Promise<boolean> {
  if (mr) return true;
  const targets = PLATFORMS.filter(p => streamCfg[p].on && streamCfg[p].key.trim()).map(p => ({ service: p, key: streamCfg[p].key.trim() }));
  if (!targets.length) { toast('warn', 'Add a stream key', 'Turn on YouTube or Facebook and paste its stream key.'); return false; }
  const mime = FORMATS.find(f => MediaRecorder.isTypeSupported(f));
  if (!mime) { toast('err', 'Streaming is not available', 'This PC cannot encode video.'); return false; }

  live.state = 'starting';
  try { await invoke('stream_start', { targets, copy: mime.startsWith('video/mp4') }); }
  catch (e) { live.state = 'idle'; toast('err', 'Could not go live', String(e)); return false; }

  const audio = mixStream();
  if (!audio) toast('warn', 'Streaming without sound', 'Add a microphone or desk feed in the Audio mixer.');
  const stream = new MediaStream([...programStream.getVideoTracks().map(t => t.clone()), ...(audio?.getAudioTracks().map(t => t.clone()) ?? [])]);
  // A keyframe every 2 s is what YouTube and Facebook ask for.
  mr = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: streamCfg.kbps * 1000, audioBitsPerSecond: 160_000, videoKeyFrameIntervalDuration: 2000 } as MediaRecorderOptions);
  let queue = Promise.resolve(), failed = '';
  mr.ondataavailable = e => {
    if (!e.data.size) return;
    const blob = e.data; // keep order: each chunk waits for the previous one
    queue = queue.then(async () => { if (!failed) await invoke('stream_chunk', new Uint8Array(await blob.arrayBuffer())); })
      .catch(err => { failed = String(err); mr?.stop(); });
  };
  mr.onstop = async () => {
    stream.getTracks().forEach(t => t.stop());
    clearInterval(timer);
    await queue;
    try { await invoke('stream_stop'); } catch (e) { if (!failed) failed = String(e); }
    if (failed) toast('err', 'The stream stopped', failed);
    else toast('ok', 'Stream ended', `Live for ${clock(live.seconds)}`);
    mr = null; live.state = 'idle'; live.targets = [];
  };
  mr.start(1000);
  live.state = 'live'; live.seconds = 0; live.targets = targets.map(t => t.service);
  let last = performance.now(), ms = 0; // wall clock: timers are throttled when the window is covered
  timer = window.setInterval(() => { const now = performance.now(); ms += now - last; last = now; live.seconds = Math.floor(ms / 1000); }, 250);
  return true;
}

export function endStream() { mr?.stop(); }
