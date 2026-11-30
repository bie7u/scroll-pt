// Nagrania do telefonów od znajomych (CALLS w index.html).
//   node tools/call_audio.js lista.json      -> zapisuje zdania bez nagrania jako [{key, text}] dla gen_audio.py
//   node tools/call_audio.js --keys          -> przepisuje AUDIO_KEYS w index.html na podstawie plików w audio/
// Pełny cykl: node tools/call_audio.js /tmp/l.json && python3 tools/gen_audio.py /tmp/l.json audio && node tools/call_audio.js --keys
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), file = path.join(root, 'index.html');
let html = fs.readFileSync(file, 'utf8');

// ten sam klucz co audioKey() w index.html
function hash(s) { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); }
const audioKey = text => 'a' + hash(text.replace(/…/g, '').trim()).toString(36);

if (process.argv[2] === '--keys') {
  const keys = fs.readdirSync(path.join(root, 'audio')).filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4)).sort();
  html = html.replace(/const AUDIO_KEYS = new Set\('[^']*'\.split\(','\)\);/, `const AUDIO_KEYS = new Set('${keys.join(',')}'.split(','));`);
  fs.writeFileSync(file, html);
  console.log('AUDIO_KEYS:', keys.length);
  process.exit(0);
}

const start = html.indexOf('const CL = '), end = html.indexOf('const AUTHORS = {');
const { CALLS, CALL_PICKUP, CALL_PICKUP_BAD, CALL_HUH } = new Function(html.slice(start, end) + '; return { CALLS, CALL_PICKUP, CALL_PICKUP_BAD, CALL_HUH };')();
const texts = new Set();
const add = l => l && texts.add(l.pt.replace(/…/g, '').trim());
[...CALL_PICKUP, ...CALL_PICKUP_BAD, ...CALL_HUH].forEach(add);
CALLS.forEach(k => k.steps.forEach(st => { add(st.q); st.opts.forEach(o => { add(o); add(o.re); }); }));
const have = new Set(fs.readdirSync(path.join(root, 'audio')).map(f => f.replace(/\.mp3$/, '')));
const missing = [...texts].map(text => ({ key: audioKey(text), text })).filter(x => !have.has(x.key));
fs.writeFileSync(process.argv[2] || 'call_audio.json', JSON.stringify(missing, null, 1));
console.log(`zdań: ${texts.size}, bez nagrania: ${missing.length}`);
