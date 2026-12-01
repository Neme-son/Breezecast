// Records the Program output with the audio mixer's master to a file on disk, and remembers each recording.
// Shortcut: MediaRecorder; the Tauri build uses WebCodecs + FFmpeg (TRD §3.8).
import * as db from './db';
import { programStream } from './compositor.svelte';
import { mixStream } from './audio.svelte';
import { toast } from './ui.svelte';
import { uid } from './types';
import { invoke, isTauri } from '@tauri-apps/api/core';

export const rec = $state({
  state: 'idle' as 'idle' | 'recording' | 'paused',
  seconds: 0,
  fileName: '',
  format: '',
  error: '',
  quality: 'standard' as 'standard' | 'high',
});

export interface Recording { id: string; name: string; date: number; seconds: number; size: number; format: string; title: string; path?: string } // path: desktop app (FFmpeg) recordings
export const recordings = $state({ list: [] as Recording[] });
export async function loadRecordings() { recordings.list = (await db.get<Recording[]>('kv', 'recordings')) ?? []; }
const saveList = () => db.put('kv', $state.snapshot(recordings.list), 'recordings');

/** Opens a saved recording (asks for permission again if the browser needs it). */
export async function openRecording(id: string): Promise<File | null> {
  const h = await db.get<FileSystemFileHandle>('kv', 'rec:' + id);
  if (!h) return null;
  const perm = h as unknown as { queryPermission?: (o: object) => Promise<string>; requestPermission?: (o: object) => Promise<string> };
  if (perm.queryPermission && (await perm.queryPermission({ mode: 'read' })) !== 'granted') await perm.requestPermission?.({ mode: 'read' });
  try { return await h.getFile(); } catch { return null; }
}
export async function forgetRecording(id: string) {
  recordings.list = recordings.list.filter(r => r.id !== id);
  await db.del('kv', 'rec:' + id); await saveList();
}

let recorder: MediaRecorder | null = null;
let timer = 0;

const FORMATS = [
  { mime: 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', ext: 'mp4' },
  { mime: 'video/mp4', ext: 'mp4' },
  { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
  { mime: 'video/webm', ext: 'webm' },
];

export async function startRecording(title = 'Service') {
  if (recorder) return;
  rec.error = '';
  const fmt = FORMATS.find(f => MediaRecorder.isTypeSupported(f.mime));
  if (!fmt) { rec.error = 'This browser cannot record video.'; toast('err', 'Recording is not available', rec.error); return; }
  const d = new Date(), p = (n: number) => String(n).padStart(2, '0'); // local time, not UTC
  const name = `service-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${fmt.ext}`;

  // Desktop app: chunks go to FFmpeg, which writes a crash-safe MP4 to Videos\BreezeCast (no save dialog).
  const desktop = isTauri();
  if (desktop) {
    try { await invoke<string>('rec_start', { name: name.replace(/\.webm$/, '.mp4'), copy: fmt.ext === 'mp4' }); }
    catch (e) { rec.error = String(e); toast('err', 'Recording could not start', rec.error); return; }
  }

  // Browser: stream straight to disk when allowed, so a 2-hour service never piles up in memory.
  let writer: FileSystemWritableFileStream | null = null, handle: FileSystemFileHandle | null = null;
  if (!desktop && 'showSaveFilePicker' in window) {
    try {
      handle = await (window as unknown as { showSaveFilePicker: (o: object) => Promise<FileSystemFileHandle> })
        .showSaveFilePicker({ suggestedName: name, types: [{ description: 'Video', accept: { [fmt.mime.split(';')[0]]: ['.' + fmt.ext] } }] });
      writer = await handle.createWritable();
    } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }

  const audio = mixStream();
  if (!audio) toast('warn', 'Recording without sound', 'Add a microphone or desk feed in the Audio mixer to record sound.');
  const stream = new MediaStream([...programStream.getVideoTracks().map(t => t.clone()), ...(audio?.getAudioTracks().map(t => t.clone()) ?? [])]);
  const chunks: Blob[] = [];
  let queue = Promise.resolve(), bytes = 0, failed = '';
  recorder = new MediaRecorder(stream, { mimeType: fmt.mime, videoBitsPerSecond: rec.quality === 'high' ? 6_000_000 : 3_000_000, audioBitsPerSecond: 160_000 });
  recorder.ondataavailable = e => {
    if (!e.data.size) return;
    bytes += e.data.size;
    if (desktop) {
      const blob = e.data; // keep order: each chunk waits for the previous one
      queue = queue.then(async () => { if (!failed) await invoke('rec_chunk', new Uint8Array(await blob.arrayBuffer())); })
        .catch(err => { failed = String(err); recorder?.stop(); });
    } else if (writer) { const w = writer; queue = queue.then(() => w.write(e.data)); } else chunks.push(e.data);
  };
  recorder.onstop = async () => {
    stream.getTracks().forEach(t => t.stop());
    clearInterval(timer);
    try {
      let path: string | undefined;
      if (desktop) {
        await queue;
        const saved = await invoke<{ path: string; size: number }>('rec_stop');
        path = saved.path; bytes = saved.size;
        if (failed) toast('warn', 'Recording stopped early', failed);
      } else if (writer) { await queue; await writer.close(); }
      else if (!desktop) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(chunks, { type: fmt.mime }));
        a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      }
      const r: Recording = { id: uid(), name: path ? path.split(/[\/]/).pop()! : handle?.name ?? name, date: d.getTime(), seconds: rec.seconds, size: bytes, format: path ? 'MP4' : fmt.ext.toUpperCase(), title, path };
      recordings.list.unshift(r);
      if (handle) await db.put('kv', handle, 'rec:' + r.id);
      await saveList();
      toast('ok', 'Recording saved', `${r.name} · ${(bytes / 1048576).toFixed(0)} MB`);
    } catch (e) { rec.error = 'Could not finish saving the recording: ' + (e as Error).message; toast('err', 'Recording not saved', rec.error); }
    recorder = null; rec.state = 'idle';
  };
  recorder.start(1000);
  rec.state = 'recording'; rec.seconds = 0; rec.fileName = name; rec.format = fmt.ext.toUpperCase();
  let last = performance.now(), ms = 0; // wall-clock based: timers are throttled when the window is covered
  timer = window.setInterval(() => {
    const now = performance.now();
    if (rec.state === 'recording') ms += now - last;
    last = now;
    rec.seconds = Math.floor(ms / 1000);
  }, 250);
}

export function togglePause() {
  if (!recorder) return;
  if (rec.state === 'recording') { recorder.pause(); rec.state = 'paused'; }
  else { recorder.resume(); rec.state = 'recording'; }
}

export function stopRecording() { recorder?.stop(); }

export const clock = (s: number) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':');
