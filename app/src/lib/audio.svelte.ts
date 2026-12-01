// Audio mixer: each microphone / audio interface is a channel with gain, mute and a meter.
// Channels sum into a master bus with a limiter; the master feeds the recording.
// Shortcut: Web Audio in the main window; Stream/Hall routing and sync delay come with the desktop build.
import * as db from './db';
import { uid } from './types';

export interface Channel {
  id: string; deviceId: string; label: string;
  gain: number;   // 0–2 (1 = 0 dB)
  muted: boolean;
  level: number;  // 0–1 peak, for the meter
  ok: boolean;    // device opened
  stream?: MediaStream; gainNode?: GainNode; analyser?: AnalyserNode;
}

export const mixer = $state({ channels: [] as Channel[], master: 1, masterLevel: 0, limiter: true });

let ctx: AudioContext | null = null;
let masterGain: GainNode, limiter: DynamicsCompressorNode, dest: MediaStreamAudioDestinationNode, masterAnalyser: AnalyserNode;

function ensure() {
  if (ctx) return ctx;
  ctx = new AudioContext();
  masterGain = ctx.createGain();
  limiter = ctx.createDynamicsCompressor();
  Object.assign(limiter, {}); limiter.threshold.value = -6; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.003; limiter.release.value = 0.15;
  masterAnalyser = ctx.createAnalyser();
  dest = ctx.createMediaStreamDestination();
  masterGain.connect(limiter).connect(masterAnalyser).connect(dest);
  return ctx;
}

const save = () => db.put('kv', mixer.channels.map(c => ({ id: c.id, deviceId: c.deviceId, label: c.label, gain: c.gain, muted: c.muted })), 'audio');

export async function listMics(): Promise<MediaDeviceInfo[]> {
  let all = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
  if (all.length && !all[0].label) { // labels need permission once
    try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach(t => t.stop()); } catch { return all; }
    all = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
  }
  return all.filter(d => d.deviceId !== 'communications');
}

async function open(c: Channel) {
  const ac = ensure();
  if (ac.state === 'suspended') await ac.resume().catch(() => {});
  try {
    c.stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: c.deviceId }, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const src = ac.createMediaStreamSource(c.stream);
    c.gainNode = ac.createGain(); c.analyser = ac.createAnalyser(); c.analyser.fftSize = 512;
    src.connect(c.analyser); src.connect(c.gainNode).connect(masterGain);
    apply(c); c.ok = true;
  } catch { c.ok = false; }
}

function apply(c: Channel) { if (c.gainNode) c.gainNode.gain.value = c.muted ? 0 : c.gain; }

export async function addChannel(deviceId: string, label: string) {
  if (mixer.channels.some(c => c.deviceId === deviceId)) return;
  mixer.channels.push({ id: uid(), deviceId, label, gain: 1, muted: false, level: 0, ok: false });
  await open(mixer.channels[mixer.channels.length - 1]);
  await save();
}
export async function removeChannel(id: string) {
  const c = mixer.channels.find(x => x.id === id);
  c?.stream?.getTracks().forEach(t => t.stop()); c?.gainNode?.disconnect();
  mixer.channels = mixer.channels.filter(x => x.id !== id);
  await save();
}
export function setGain(id: string, g: number) { const c = mixer.channels.find(x => x.id === id); if (c) { c.gain = g; apply(c); save(); } }
export function toggleMute(id: string) { const c = mixer.channels.find(x => x.id === id); if (c) { c.muted = !c.muted; apply(c); save(); } }
export function setMaster(g: number) { mixer.master = g; if (ctx) masterGain.gain.value = g; }
export function setLimiter(on: boolean) { mixer.limiter = on; if (ctx) limiter.ratio.value = on ? 20 : 1; }

/** Re-open saved channels (permission was given before, so no prompt). */
export async function restoreChannels() {
  const saved = await db.get<Omit<Channel, 'level' | 'ok'>[]>('kv', 'audio');
  if (!saved?.length || mixer.channels.length) return;
  mixer.channels = saved.map(s => ({ ...s, level: 0, ok: false }));
  for (const c of mixer.channels) await open(c);
}

/** The mixed audio for recording, or null when there are no channels. */
export function mixStream(): MediaStream | null { return ctx && mixer.channels.some(c => c.ok) ? dest.stream : null; }

const peak = (a: AnalyserNode, buf: Uint8Array<ArrayBuffer>) => { a.getByteTimeDomainData(buf); let p = 0; for (const v of buf) p = Math.max(p, Math.abs(v - 128)); return p / 128; };
const buf = new Uint8Array(512);
setInterval(() => {
  if (!ctx) return;
  for (const c of mixer.channels) if (c.analyser) c.level = c.muted ? 0 : Math.min(1, peak(c.analyser, buf) * c.gain);
  mixer.masterLevel = peak(masterAnalyser, buf);
}, 100);

/** 0–1 level → dBFS text. */
export const dbText = (g: number) => g <= 0.001 ? '−∞' : `${(20 * Math.log10(g)).toFixed(0)} dB`;
