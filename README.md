# Scroll PT

Nauka portugalskiego (europejskiego, pt-PT) od zera w formie przewijanego feedu, jak Reels/Instagram.

- jeden ekran = jedna karta (CSS scroll-snap), nieskończony feed
- przełącznik tłumaczeń 🇵🇱 polski / 🇬🇧 angielski (cały interfejs)
- posty fikcyjnych autorów: słówka, quizy, ciekawostki, scenki-filmiki z lektorem
- działy: powitania, grzeczności, przedstawianie się, być (osoby + odmiana ser i estar), ratunkowe zwroty, liczby (1–10 i system do 1000), kawiarnia, jedzenie i picie, miasto,
  restauracja, transport (Navegante, metro, elétrico), podróż, apteka i nagłe sytuacje, przymiotniki, czasowniki, przyimki miejsca, dni tygodnia, słowa czasu, czas przeszły (pretérito perfeito),
  przyszłość (ir + bezokolicznik, tak jak mówi się w Portugalii)
- przy każdym słówku osobny post ze zdaniem A1/A2 (słowo podświetlone, wymowa zapisana „po polsku” w `SENT_SAY`,
  lektor, tłumaczenie do odsłonięcia)
- czasowniki: po zdaniu post z tabelką odmiany przez osoby (`CONJ`: formy, wymowa, tłumaczenie; końcówki regularnych
  podświetlone, wiersz odtwarza nagranie „eu quero”), wzór końcówek -ar/-er na początku działu i quiz „nós + ter = ?”
- liczby jako system: ściągi z zasadami + karty „złóż liczbę z klocków” + quiz z losowymi liczbami 1–1000
- słuchanie: karty „Ze słuchu” (całe zdanie bez tekstu, tempo ×1,12, 🐢 ×0,75), scenki w tempie ulicy (`fast: true`)
- telefony od znajomych: co 8–12 kart dzwoni Inês, Tiago albo Marta i pyta o proste rzeczy (`CALLS` w `index.html`).
  Rozmowa „na żywo”: po pytaniu mikrofon włącza się sam (rozpoznawanie mowy pt-PT w przeglądarce, potrzebny internet),
  a gotowe odpowiedzi są ukryte do 💡. Cisza → „Estás aí?”, „pode repetir / mais devagar / como?” albo 🐢 → powtórka
  wolniej. Za odpowiedź z głowy najwięcej XP. Bez mikrofonu odpowiadasz palcem. Głos brzmi jak w słuchawce (filtr pasma
  telefonicznego i cichy szum linii). Rozmowa pojawia się dopiero, gdy znasz słowo z jej `req`.
- lektor: Telma (ElevenLabs, akcent z Portugalii) czyta słówka, zdania, odmianę i liczby (`audio/telma/<klucz>.mp3`,
  lista `NARR_KEYS`). Scenki-filmiki mają dwa głosy: osoba A = Rodrigo, osoba B = Telma (`SCENE_VOICES`). Stare nagrania
  gTTS w `audio/` zostają jako zapas, gdy nowe się nie wczyta. Nowe teksty: w konsoli przeglądarki
  `copy(JSON.stringify(narrMissing()))` → zapisz do pliku → `python3 tools/gen_el.py plik.json` → `node tools/call_audio.js --keys`
  (najpierw nagranie gTTS: `narrMissing()` bierze tylko teksty, które już mają nagranie w `audio/`)
- głosy postaci w rozmowach: ElevenLabs, akcent z Portugalii (Inês = Claudia, Marta = Telma, Tiago = Rodrigo,
  ty = Paulo; `CALL_VOICES` w `index.html`, identyfikatory w `tools/gen_el.py`). Pliki w `audio/call/`. Klucz API
  w `~/.config/elevenlabs/key`, nigdy w repozytorium. Po dodaniu kwestii:
  `node tools/call_audio.js /tmp/l.json && python3 tools/gen_audio.py /tmp/l.json audio` (zapasowy lektor),
  `node tools/call_audio.js --el /tmp/e.json && python3 tools/gen_el.py /tmp/e.json`, na koniec `node tools/call_audio.js --keys`
- system powtórek (przegródki): powtórki na dziś przed nowym materiałem, limit nowych słówek dziennie (domyślnie 10)
- powtórki w komentarzach: wpisujesz odpowiedź po portugalsku, sprawdzanie toleruje brak akcentów i literówki
- XP, combo, streak, cel dnia, skrzynki z nagrodami, rzadkie karty

Całość w jednym pliku `index.html`, bez budowania. Demo: https://bie7u.github.io/scroll-pt/

## Zdjęcia i filmiki

- `img/` – zdjęcia do słówek i działów z Wikimedia Commons (wolne licencje). Autor i licencja są w `PHOTOS` w `index.html`
  i wyświetlają się na karcie. Klucz to id słowa (np. `cafe:3`), `U:<dział>`, `rare:<słowo>` albo `gen<N>` (ogólne zdjęcia z Portugalii dla quizów,
  ciekawostek i skrzynek). Post bez własnego zdjęcia dostaje losowe ogólne.
- `video/pastelaria.mp4` – **przykładowy** filmik: trzy zdjęcia z Commons + syntetyczny głos pt-PT. Do podmiany na
  prawdziwe nagranie.

### Jak dodać własne nagranie

1. Nagraj pionowo (9:16), 15–30 s, w ciszy, z 1–2 s zapasu na początku i końcu. Bez wypalonych napisów.
2. Skompresuj: `ffmpeg -i nagranie.mov -vf scale=720:-2 -c:v libx264 -crf 26 -c:a aac -b:a 96k -movflags +faststart video/nazwa.mp4`
3. W `VIDEOS` w `index.html` ustaw `src: 'video/nazwa.mp4'` i dla każdej kwestii w `lines` podaj `start` i `end` w sekundach.
   Napisy PT/PL/EN aplikacja nakłada sama, więc działa przełącznik języka.
4. Każda nagrana osoba musi wyrazić zgodę na publikację wizerunku.

## System powtórek

Postęp zapisuje się w `localStorage` przeglądarki (klucz `scroll-pt-v2`), więc tylko na tym jednym urządzeniu.
Każde słowo ma kartotekę w `S.srs`:

```js
"cafe:4": { box: 3, due: "2026-11-27", lapses: 1, last: "2026-11-20" }
```

- `box` 1–6 = przegródka; następna powtórka za 1, 3, 7, 14, 30, 90 dni.
- Ocena: zła odpowiedź → przegródka 1 (jutro); dobra po namyśle (> 6 s) → bez zmian; dobra szybko → +1;
  komentarz bezbłędnie (z akcentami) → +2. Awans najwyżej raz dziennie i tylko po terminie.
- Samo rozpoznanie (quiz PT → PL) nie podnosi słowa powyżej przegródki 3. Dalej trzeba umieć je przypomnieć:
  quiz PL → PT, odsłuch albo komentarz.
- Pozycja w planie opiera się na znanych słowach: nowy dział wstawiony w środek trafia do użytkownika jako
  następny, a przerobione działy są pomijane (`planRedundant`, `syncPlan`).
- Rano: słowa z `due <= dziś` (max 40, najpierw najsłabsze) lecą jako powtórki, zanim pojawi się nowy materiał.
- Synchronizacja między urządzeniami wymaga logowania i bazy (np. Supabase/Firebase). Kartotekę da się przenieść 1:1.

## Konta użytkowników (Supabase)

Bez konfiguracji aplikacja zapisuje postęp tylko w przeglądarce. Z Supabase każdy użytkownik loguje się e-mailem
i hasłem, a postęp (cały stan aplikacji, w tym kartoteka powtórek) zapisuje się w tabeli `progress`.

1. Załóż projekt na https://supabase.com (darmowy plan).
2. SQL Editor → wklej `supabase/schema.sql` → Run. Tworzy tabelę i reguły RLS (każdy widzi tylko swój wiersz).
3. Authentication → Sign In / Providers → Email: włączony. Na czas testów wyłącz „Confirm email”
   (darmowy Supabase wysyła tylko kilka maili na godzinę).
4. Authentication → URL Configuration → Site URL: `https://bie7u.github.io/scroll-pt/`.
5. Project Settings → API: skopiuj **Project URL** i klucz **anon / publishable** i wpisz w `index.html`:
   `const CLOUD = window.SCROLL_PT_CLOUD || { url: '…', key: '…' };`

Klucz anon jest publiczny z założenia (trafia do przeglądarki). Bezpieczeństwo zapewniają reguły RLS.
**Nigdy** nie wpisuj tu klucza `service_role`.

Zachowanie:
- Pierwsze logowanie przejmuje postęp zrobiony wcześniej bez konta na tym telefonie.
- Zapis do chmury 1,5 s po każdej zmianie i przy zamknięciu/zminimalizowaniu aplikacji.
- Po powrocie do aplikacji sprawdza, czy inne urządzenie nie zapisało nowszego postępu (wygrywa nowszy).
- Bez internetu postęp zapisuje się na telefonie i trafia do chmury przy następnym udanym zapisie.

## Tryb korepetytora (pilotaż)

Zdjęcia w tle: nauczyciel wybiera je przy dodawaniu zdania (wyszukiwarka Wikimedia Commons, wolne licencje,
autor i licencja widoczne na karcie ucznia). Panel szuka rzeczy ze zdania („umbrella”, nie „borrow”), najpierw wśród zdjęć
oznaczonych na Commons jako dobrej jakości. Zdania bez zdjęcia dostają neutralne zdjęcie z puli `img/cls*.jpg`.
Kolumna `group_items.photo` jest w `supabase/klasa.sql` (`add column if not exists`, więc skrypt można uruchomić ponownie).

Nauczyciel wpisuje zdania z lekcji w panelu `nauczyciel.html`, a uczniowie dostają je w feedzie jako karty
z powtórkami (te same przegródki co słówka). Uczeń dołącza linkiem `index.html?join=KOD` i sam zakłada konto.
Podgląd bez konta: `index.html?demo=klasa`.

Jednorazowa konfiguracja:
1. SQL Editor → wklej `supabase/klasa.sql` → Run. Tworzy grupy, zdania, reguły RLS i kubełek `tts` na nagrania.
2. Nauczyciel zakłada zwykłe konto w appce, potem w SQL Editor:
   `insert into public.teachers (user_id) select id from auth.users where email = 'adres@nauczyciela';`
3. Lektor (opcjonalnie; bez niego zdania czyta głos telefonu): Edge Functions → Deploy a new function →
   Via Editor → nazwa `tts` → wklej `supabase/functions/tts/index.ts` → Deploy. Potem Edge Functions → Secrets →
   `ELEVENLABS_API_KEY` = klucz ElevenLabs. Klucz jest tylko na serwerze, nigdy w repo ani w appce.
   Głosy: George (brytyjski) i Sarah (amerykański); zmiana przez sekrety `VOICE_EN_GB` / `VOICE_EN_US`.
   Limit: 300 nagrań dziennie na nauczyciela (`TTS_DAILY_LIMIT`).


Języki uczniów: nauczyciel pisze tylko po angielsku, a zdania tłumaczą się na język ojczysty każdego ucznia.
Grupa ma język domyślny (`groups.native_lang`), uczeń może mieć własny (`group_members.native_lang`): wybiera go przy
dołączaniu, nauczyciel może go zmienić na liście uczniów. Tłumaczenia są w `group_items.translations`
(`{"it": "…", "pl": "…"}`). Tłumaczy Chrome na komputerze nauczyciela (wbudowane Translator API:
za darmo, bez klucza); w innych przeglądarkach nauczyciel wpisuje tłumaczenie ręcznie. Gdy dojdzie nowy język, brakujące
tłumaczenia dopisuje panel, kiedy nauczyciel go otworzy; do tego czasu uczeń nie widzi zdania. Lista języków: `LANGS` w `nauczyciel.html` i `NATIVE` w `index.html` (muszą być takie same).
Menu appki jest po polsku albo angielsku: uczeń z innym językiem niż polski dostaje angielskie.
Po zmianie `klasa.sql` najpierw uruchom skrypt w Supabase, dopiero potem publikuj stronę.

Panel ma trzy zakładki: Words (dodawanie i lista dodanych), Invite (link, język grupy, nowa grupa), Statistics (każdy uczeń osobno).

Od słowa do zdania: korepetytor nie ma czasu na szukanie, więc na start widzi tylko pole na słowo, gotową kartę (zdanie,
tłumaczenie, jedno domyślne zdjęcie) i „Add”. Enter szuka, drugi Enter dodaje; nagranie i spóźnione zdjęcie dochodzą w tle.
Język słowa (angielski albo język uczniów) panel rozpoznaje sam. Reszta jest w „More options”.
„Many words”: lista słówek (po jednym w wierszu, do 40 naraz) → panel dobiera zdanie do każdego → „Add all”. Nieznalezione
zostają w polu. Wiersz `zdanie | tłumaczenie | słowo` dodaje własne zdanie.
Słowo tłumaczy Chrome, zdania są z Tatoeby
(`api.tatoeba.org`, za darmo, bez klucza, CC BY 2.0). Autor zapisuje się w `group_items.source` i jest podpisany na karcie
ucznia; dopóki w bazie nie ma tej kolumny (`klasa.sql`), dodawanie działa, ale bez podpisu.

Statystyki ucznia w panelu (panel jest po angielsku): czas, obejrzane karty, aktywne dni, trafność, zdania nauczone / w nauce /
niewidziane / do powtórki dziś. Appka zapisuje je w `progress.state.use` i liczy tylko naukę ze zdań z grupy (`track`
w `index.html`). Czas rośnie, gdy appka jest na ekranie i była dotykana w ostatniej minucie. „Learned” = przegródka 3 lub wyżej.

Kto co widzi (RLS, testy w Postgresie przy dodawaniu): nauczyciel tylko swoje grupy, ich zdania i postęp
swoich uczniów (odczyt); uczeń zdania swojej grupy i te przypisane do niego; obcy nic. Grupę może założyć
tylko osoba z tabeli `teachers`. Dołączyć można wyłącznie kodem (funkcja `join_group`).

W appce: `S.course` = `'pt'` albo `'class'`; zdania mają id `t:<uuid>`, więc powtórki obu kursów się nie mieszają.
Przełącznik kursu jest w panelu dnia (📚), gdy konto należy do grupy. Nowe zdania appka dociąga przy powrocie do niej.

## Aplikacja na telefonie (PWA)

- `manifest.webmanifest` + `icons/`: instalacja na ekranie głównym, pełny ekran, ikona i nazwa „Scroll PT”.
- `sw.js` (service worker): strona najpierw z sieci (zawsze świeża wersja), bez internetu z pamięci; zdjęcia, ikony
  i biblioteka logowania z pamięci z odświeżaniem w tle. Supabase, YouTube i wideo idą zawsze z sieci.
  Przy zmianie listy plików w `SHELL` podbij `VERSION`.
- Poradnik instalacji (`openInstallGuide`): przycisk 📲 na górnym pasku i na ekranie logowania, zakładki iPhone / Android / komputer.
  Znika w zainstalowanej appce. Przy dołączaniu z linku nauczyciela go nie ma: najpierw konto, potem instalacja.
- Android/Chrome: przycisk „Zainstaluj” (zdarzenie `beforeinstallprompt`). iPhone: instrukcja
  „Udostępnij → Do ekranu początkowego” (Apple nie pozwala instalować jednym kliknięciem).
- Na iPhonie zainstalowana aplikacja ma osobną pamięć od Safari: postęp bez konta nie przechodzi, dlatego
  po instalacji trzeba się zalogować.

## Lektor (nagrania)

Lektor odtwarza pliki `audio/<klucz>.mp3` (portugalski z Portugalii, wygenerowane gTTS z `lang='pt', tld='pt'`),
a nie syntezator mowy telefonu, który na wielu Androidach milczy albo nie ma portugalskiego głosu.
Klucz to `'a' + hash(tekst)` w base36 (funkcja `audioKey`), lista dostępnych kluczy jest w `AUDIO_KEYS`.
Liczby i inne złożenia grają z klocków (słowo po słowie). Gdy brakuje nagrania, awaryjnie mówi syntezator.

Po dodaniu nowych słówek lub zdań trzeba dograć brakujące nagrania:
1. zebrać frazy (`ALL[].pt`, `ALL[].ex[0]`, `RARES[].pt`, kwestie `VIDEOS`) z kluczami `audioKey(...)` do JSON,
2. `python tools/gen_audio.py frazy.json audio` (pomija istniejące pliki),
3. dopisać nowe klucze do `AUDIO_KEYS` w `index.html`.
Docelowo nagrania można podmienić na głos prawdziwego lektora pod tymi samymi nazwami plików.
