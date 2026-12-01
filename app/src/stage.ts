// Stage display (confidence monitor) for singers and the preacher: current slide, next slide, clock, message.
import '@fontsource/montserrat/500.css';
import '@fontsource/montserrat/600.css';
import '@fontsource/montserrat/700.css';
import type { Msg } from './projector';

const $ = (id: string) => document.getElementById(id)!;
const bc = new BroadcastChannel('breezecast');
bc.onmessage = e => {
  const m = e.data as Msg;
  if (m.type !== 'live') return;
  const t = m.black ? null : m.live?.text;
  $('item').textContent = t ? `${t.title} · ${t.label}` : m.black ? 'Black' : 'No text on screen';
  $('nowText').textContent = t?.body ?? '';
  $('nextTag').textContent = m.next ? `NEXT · ${m.next.label.toUpperCase()}` : 'NEXT';
  $('nextText').textContent = m.next?.text ?? '—';
  $('msg').hidden = !m.message;
  $('msgText').textContent = m.message;
};
bc.postMessage({ type: 'hello' });

const tick = () => { const d = new Date(); $('clock').textContent = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
tick(); setInterval(tick, 5000);
document.addEventListener('dblclick', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
