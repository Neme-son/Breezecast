// Minimal RTF → plain text: keeps paragraphs and line breaks, drops everything else.
// Treats input as untrusted: no objects, pictures or field links are followed.

const SKIP_DESTINATIONS = new Set([
  'fonttbl', 'colortbl', 'stylesheet', 'info', 'pict', 'object', 'header', 'footer', 'footnote',
  'listtable', 'listoverridetable', 'rsidtbl', 'generator', 'xmlnstbl', 'themedata', 'datastore', 'latentstyles',
]);
const cp1252 = new TextDecoder('windows-1252');

/** Returns paragraphs; line breaks inside a paragraph are '\n'. */
export function rtfToParagraphs(rtf: string): string[] {
  const paras: string[] = [];
  let cur = '';
  const stack: boolean[] = [];
  let skip = false, ucSkip = 1, pendingSkip = 0, groupStart = false;
  const out = (s: string) => {
    if (skip) return;
    if (pendingSkip > 0) { pendingSkip--; return; }
    cur += s;
  };

  for (let i = 0; i < rtf.length; i++) {
    const c = rtf[i];
    if (c === '{') { stack.push(skip); groupStart = true; continue; }
    if (c === '}') { skip = stack.pop() ?? false; groupStart = false; continue; }
    if (c === '\r' || c === '\n') continue;
    if (c !== '\\') { out(c); groupStart = false; continue; }

    const n = rtf[i + 1];
    if (n === '\\' || n === '{' || n === '}') { out(n); i++; groupStart = false; continue; }
    if (n === "'") { out(cp1252.decode(Uint8Array.of(parseInt(rtf.substr(i + 2, 2), 16) || 32))); i += 3; continue; }
    if (n === '*') { if (groupStart) skip = true; i++; continue; }
    if (n === '~') { out(' '); i++; continue; }
    if (n === '_') { out('-'); i++; continue; }
    if (!/[a-zA-Z]/.test(n ?? '')) { i++; continue; } // other control symbols

    const m = /^([a-zA-Z]+)(-?\d+)? ?/.exec(rtf.slice(i + 1, i + 40))!;
    const word = m[1], arg = m[2] === undefined ? undefined : Number(m[2]);
    i += m[0].length;
    if (groupStart && SKIP_DESTINATIONS.has(word)) skip = true;
    groupStart = false;
    if (skip) continue;
    switch (word) {
      case 'par': paras.push(cur); cur = ''; break;
      case 'line': cur += '\n'; break;
      case 'tab': cur += ' '; break;
      case 'uc': ucSkip = arg ?? 1; break;
      case 'u': cur += String.fromCharCode(arg! < 0 ? arg! + 65536 : arg!); pendingSkip = ucSkip; break;
    }
  }
  if (cur) paras.push(cur);
  return paras.map(p => p.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).join('\n').trim());
}
