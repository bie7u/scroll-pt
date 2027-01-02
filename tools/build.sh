#!/usr/bin/env bash
# Paczka Scrollekcji do wgrania na Cloudflare Pages (projekt "scrollekcja-app", adres app.scrollekcja.pl).
# Bez portugalskich nagrań i zdjęć: Scrollekcja ich nie używa.  Użycie: tools/build.sh KATALOG_WYJŚCIOWY
set -euo pipefail
cd "$(dirname "$0")/.."; out="$1"; mkdir -p "$out/img" "$out/audio" "$out/icons"
cp index.html nauczyciel.html sw.js manifest.webmanifest "$out/"; cp icons/*.png "$out/icons/"; cp img/cls*.jpg "$out/img/"
unlock=$(node -e "const s=require('fs').readFileSync('index.html','utf8');const h=s.match(/(const hash = [^\n]+|function hash\([\s\S]*?\n\})/)[0];console.log(eval('(()=>{'+h+';return \"a\"+hash(\"e\").toString(36)})()'))")
cp "audio/$unlock.mp3" "$out/audio/"   # cichy plik odblokowujący dźwięk na iPhonie
