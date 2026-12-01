// Records the Program output (+ a chosen microphone / audio interface) to a file on disk.
// Shortcut: MediaRecorder; the Tauri build uses WebCodecs + FFmpeg (TRD §3.8).
import { programStream } from './compositor';

export const rec = $state({
  state: 'idle' as 'idle' | 'recording' | 'paused',
  seconds: 0,
  fileName: '',
  format: '',
  level: 0, // mic level 0–1 for the meter
  error: '',
  micId: '' as string, // '' = no audio
  quality: 'standard' as 'standard' | 'high',
});

let recorder: MediaRecorder | null = null;
let mic: MediaStream | null = null;
let timer = 0, analyser: AnalyserNode | null = null, audioCtx: AudioContext | null = null;

const FORMATS = [
  { mime: 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', ext: 'mp4' },
  { mime: 'video/mp4', ext: 'mp4' },
  { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
  { mime: 'video/webm', ext: 'webm' },
];

export async function listMics(): Promise<MediaDeviceInfo[]> {
  const all = await navigator.mediaDevices.enumerateDevices();
  return all.filter(d => d.kind === 'audioinput');
}

export async function startRecording() {
  if (recorder) return;
  rec.error = '';
  const fmt = FORMATS.find(f => MediaRecorder.isTypeSupported(f.mime));
  if (!fmt) { rec.error = 'This browser cannot record video.'; return; }
  const d = new Date(), p = (n: number) => String(n).padStart(2, '0'); // local time, not UTC
  const name = `service-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${fmt.ext}`;

  // Stream straight to disk when the browser allows, so a 2-hour service never piles up in memory.
  let writer: FileSystemWritableFileStream | null = null;
  if ('showSaveFilePicker' in window) {
    try {
      const handle = await (window as unknown as { showSaveFilePicker: (o: object) => Promise<FileSystemFileHandle> })
        .showSaveFilePicker({ suggestedName: name, types: [{ description: 'Video', accept: { [fmt.mime.split(';')[0]]: ['.' + fmt.ext] } }] });
      writer = await handle.createWritable();
    } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }

  if (rec.micId) {
    try {
      mic = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: rec.micId }, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      audioCtx = new AudioContext();
      analyser = audioCtx.createAnalyser();
      audioCtx.createMediaStreamSource(mic).connect(analyser);
    } catch (e) { rec.error = 'Microphone unavailable — recording video only.'; mic = null; }
  }

  const stream = new MediaStream([...programStream.getVideoTracks().map(t => t.clone()), ...(mic?.getAudioTracks() ?? [])]);
  const chunks: Blob[] = [];
  let queue = Promise.resolve();
  recorder = new MediaRecorder(stream, { mimeType: fmt.mime, videoBitsPerSecond: rec.quality === 'high' ? 6_000_000 : 3_000_000, audioBitsPerSecond: 160_000 });
  recorder.ondataavailable = e => {
    if (!e.data.size) return;
    if (writer) { const w = writer; queue = queue.then(() => w.write(e.data)); } else chunks.push(e.data);
  };
  recorder.onstop = async () => {
    stream.getTracks().forEach(t => t.stop());
    mic?.getTracks().forEach(t => t.stop()); mic = null;
    audioCtx?.close(); audioCtx = null; analyser = null;
    clearInterval(timer);
    try {
      if (writer) { await queue; await writer.close(); }
      else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(chunks, { type: fmt.mime }));
        a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      }
    } catch (e) { rec.error = 'Could not finish saving the recording: ' + (e as Error).message; }
    recorder = null; rec.state = 'idle'; rec.level = 0;
  };
  recorder.start(1000);
  rec.state = 'recording'; rec.seconds = 0; rec.fileName = name; rec.format = fmt.ext.toUpperCase();
  const buf = new Uint8Array(1024);
  let last = performance.now(), ms = 0; // wall-clock based: timers are throttled when the window is covered
  timer = window.setInterval(() => {
    const now = performance.now();
    if (rec.state === 'recording') ms += now - last;
    last = now;
    rec.seconds = Math.floor(ms / 1000);
    if (analyser) { analyser.getByteTimeDomainData(buf); let p = 0; for (const v of buf) p = Math.max(p, Math.abs(v - 128)); rec.level = p / 128; }
  }, 250);
}

export function togglePause() {
  if (!recorder) return;
  if (rec.state === 'recording') { recorder.pause(); rec.state = 'paused'; }
  else { recorder.resume(); rec.state = 'recording'; }
}

export function stopRecording() { recorder?.stop(); }

export const clock = (s: number) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':');
