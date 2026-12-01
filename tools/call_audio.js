// Nagrania do telefonów od znajomych (CALLS w index.html).
//   node tools/call_audio.js lista.json      -> zdania bez nagrania lektora (gTTS) jako [{key, text}] dla gen_audio.py
//   node tools/call_audio.js --el lista.json -> kwestie bez nagrania głosem postaci jako [{voice, file, text}] dla gen_el.py
//   node tools/call_audio.js --keys          -> przepisuje AUDIO_KEYS, CALL_AUDIO i NARR_KEYS w index.html według plików w audio/
// Pełny cykl:
//   node tools/call_audio.js /tmp/l.json && python3 tools/gen_audio.py /tmp/l.json audio
//   node tools/call_audio.js --el /tmp/e.json && python3 tools/gen_el.py /tmp/e.json
//   node tools/call_audio.js --keys
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), file = path.join(root, 'index.html');
let html = fs.readFileSync(file, 'utf8');

// ten sam klucz co audioKey() w index.html
function hash(s) { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); }
const clean = text => text.replace(/…/g, '').trim();
const audioKey = text => 'a' + hash(clean(text)).toString(36);
const mp3s = dir => fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4)).sort() : [];

if (process.argv[2] === '--keys') {
  const keys = mp3s(path.join(root, 'audio')), calls = mp3s(path.join(root, 'audio', 'call')), narr = mp3s(path.join(root, 'audio', 'telma'));
  html = html.replace(/const NARR_KEYS = new Set\('[^']*'\.split\(','\)\);/, `const NARR_KEYS = new Set('${narr.join(',')}'.split(','));`);
  html = html.replace(/const AUDIO_KEYS = new Set\('[^']*'\.split\(','\)\);/, `const AUDIO_KEYS = new Set('${keys.join(',')}'.split(','));`);
  html = html.replace(/const CALL_AUDIO = new Set\('[^']*'\.split\(','\)\);/, `const CALL_AUDIO = new Set('${calls.join(',')}'.split(','));`);
  fs.writeFileSync(file, html);
  console.log('AUDIO_KEYS:', keys.length, 'CALL_AUDIO:', calls.length, 'NARR_KEYS:', narr.length);
  process.exit(0);
}

const start = html.indexOf('const CL = '), end = html.indexOf('const AUTHORS = {');
const D = new Function(html.slice(start, end) + '; return { CALLS, CALL_PICKUP, CALL_PICKUP_BAD, CALL_HUH, CALL_THERE, CALL_AGAIN, CALL_VOICES };')();

// kto co mówi: dzwoniący (pytania, reakcje, "Hã?", "Estás aí?") i ty (odpowiedzi)
const byVoice = {};                  // głos -> Set zdań
const add = (who, l) => { if (!l) return; const v = D.CALL_VOICES[who]; (byVoice[v] = byVoice[v] || new Set()).add(clean(l.pt)); };
[...D.CALL_PICKUP, ...D.CALL_PICKUP_BAD].forEach(l => add('me', l));
D.CALLS.forEach(k => {
  [...D.CALL_HUH, ...D.CALL_THERE, ...D.CALL_AGAIN].forEach(l => add(k.who, l));
  k.steps.forEach(st => { add(k.who, st.q); st.opts.forEach(o => { add('me', o); add(k.who, o.re); }); });
});

if (process.argv[2] === '--el') {
  const have = new Set(mp3s(path.join(root, 'audio', 'call')));
  const out = [];
  for (const [voice, texts] of Object.entries(byVoice))
    for (const text of texts) { const f = voice + '-' + audioKey(text); if (!have.has(f)) out.push({ voice, file: f, text }); }
  fs.writeFileSync(process.argv[3] || 'call_el.json', JSON.stringify(out, null, 1));
  console.log(`kwestii bez nagrania głosem postaci: ${out.length}, znaków: ${out.reduce((a, x) => a + x.text.length, 0)}`);
  process.exit(0);
}

// zwykły lektor (zapas, gdy nagranie postaci się nie wczyta)
const texts = new Set(Object.values(byVoice).flatMap(s => [...s]));
const have = new Set(mp3s(path.join(root, 'audio')));
const missing = [...texts].map(text => ({ key: audioKey(text), text })).filter(x => !have.has(x.key));
fs.writeFileSync(process.argv[2] || 'call_audio.json', JSON.stringify(missing, null, 1));
console.log(`zdań: ${texts.size}, bez nagrania: ${missing.length}`);
