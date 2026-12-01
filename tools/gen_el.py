# Nagrania głosami postaci z ElevenLabs (portugalski z Portugalii).
# Użycie: python3 tools/gen_el.py lista.json   (lista z: node tools/call_audio.js --el lista.json)
# Klucz API: ~/.config/elevenlabs/key (poza repozytorium). Pliki: audio/<dir>/<file>.mp3 (dir: call = rozmowy i scenki, telma = lektor)
import json, os, sys, time, urllib.request, urllib.error

VOICES = {                      # biblioteka ElevenLabs, akcent pt-PT
    'claudia': 'JGnWZj684pcXmK2SxYIv',   # Inês
    'telma':   'uCBtvwOYi5Uhd2jayHfq',   # Marta
    'rodrigo': 'A6CfBSp8JazAJyTxRmON',   # Tiago
    'paulo':   'aLFUti4k8YKvtQGXv0UO',   # ty (twoje odpowiedzi)
    # Telma = też lektor całej aplikacji (audio/telma) i osoba B w scenkach; Rodrigo = osoba A
}
key = open(os.path.expanduser('~/.config/elevenlabs/key')).read().strip()
items = json.load(open(sys.argv[1]))
audio = os.path.join(os.path.dirname(__file__), '..', 'audio')
done = fail = 0
for it in items:
    out = os.path.join(audio, it.get('dir', 'call')); os.makedirs(out, exist_ok=True)
    f = os.path.join(out, it['file'] + '.mp3')
    if os.path.exists(f) and os.path.getsize(f) > 1000: done += 1; continue
    body = json.dumps({'text': it['text'], 'model_id': 'eleven_multilingual_v2', 'language_code': 'pt'}).encode()
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{VOICES[it['voice']]}?output_format=mp3_44100_64"
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, body, {'xi-api-key': key, 'Content-Type': 'application/json'})
            data = urllib.request.urlopen(req, timeout=60).read()
            open(f, 'wb').write(data); done += 1; break
        except urllib.error.HTTPError as e:
            msg = e.read()[:200]
            if e.code in (401, 402, 403): print('STOP', e.code, msg, flush=True); sys.exit(1)   # klucz / limit
            time.sleep(3 + 3 * attempt)
        except Exception:
            time.sleep(3 + 3 * attempt)
    else:
        fail += 1; print('FAIL', it['voice'], it['text'], flush=True)
print('done', done, 'fail', fail)
