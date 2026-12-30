# Ortopedski utrip – navodila za Claude Code

Ta datoteka je predaja projekta. Preberi jo v celoti, preden kar koli spremeniš.

## Kaj je projekt
Ortopedski utrip je izobraževalni ortopedski »feed« v slovenščini za specializante in ortopede. Gre za kratke, preverjene objave, ki jih preletiš v petih minutah.
- Lastnik in skrbnik je specializant ortopedije, ni programer. Z njim se pogovarjaj **v slovenščini**, preprosto in brez žargona. O sebi govori v **moški slovnični obliki** (»naredil sem«).
- Aplikacija je statična spletna stran na GitHub Pages: https://roklavrencic.github.io/ortopedski-utrip/
- Podatki so v Supabase (projekt `ipxuyqyjhkapbfhayrja`, https://ipxuyqyjhkapbfhayrja.supabase.co).
- Objave piše in preverja umetna inteligenca s tremi samodejnimi opravili (načrtovana opravila na lastnikovem računu). Njihova navodila so v mapi `opravila/` in jih urejaš iz te seje (spodaj).

## Datoteke v repozitoriju
| Datoteka | Namen |
|---|---|
| `index.html` | Celotna aplikacija (HTML + CSS + JS v eni datoteki, brez build koraka in brez odvisnosti). |
| `sw.js` | Service worker: namestitev aplikacije (PWA), predpomnilnik in **prikaz potisnih obvestil**. |
| `zasebnost.html` | Stran o zasebnosti (povezava zanjo je vpisana v Google Auth Platform → Branding). |
| `manifest.webmanifest`, `icon-*.png` | Namestitev aplikacije na telefon. |
| `docs/ZALEDJE.md` | Opis baze Supabase, RPC funkcij, obvestil in pravil dostopa. |
| `supabase/functions/*/index.ts` | Izvorna koda edge funkcij za obvestila in zagon opravil za kvize (referenca, nameščene so na Supabase). |
| `gradivo/kazalo.md` | Potrjeno kazalo Gradiva (324 tem). Teme in njihovo stanje so v tabeli `public.gradivo`. |
| `opravila/*.md` | Navodila osmih samodejnih opravil. Ta datoteka je izvirnik; po spremembi jo prenesi v opravilo (glej »Samodejna opravila«). |

## Zlata pravila (ne krši jih)
1. **Brez skrivnosti v repozitoriju.** Repozitorij je javen. Nikoli ne zapiši skrbniškega ključa, zasebnega VAPID ključa, `service_role` ključa ali gesel. V kodi je dovoljen samo *publishable* ključ Supabase (`sb_publishable_…`), ki je že v `index.html`, in javni VAPID ključ.
2. **Brez podatkov bolnikov.** Nobenih imen, slik, izvidov ali rentgenogramov, po katerih bi lahko prepoznali bolnika.
3. **Objave so vidne kolegom šele po preverjanju.** To zagotavlja RLS politika na tabeli `posts` (`data.check.recheck` mora obstajati). Ne obidi je.
4. **Ne spreminjaj oblike podatkov objav** (`posts.data`), ne da bi to uskladil z navodili opravil v mapi `opravila/`. Aplikacija mora razumeti obstoječe objave. Glej »Oblika objave«.
5. **Ob vsaki spremembi `sw.js` povečaj `CACHE`** (npr. `ou-v4` → `ou-v5`), sicer telefoni obdržijo staro različico.
6. Ne dodajaj knjižnic, ogrodij ali build korakov. Aplikacija ostane ena samostojna `index.html`.
7. Ne objavljaj slik iz knjig in slik z Orthobullets.
8. Pri vsaki spremembi preveri, da aplikacija dela na **telefonu (Android, Chrome)**, ker jo kolegi uporabljajo predvsem tam. Lastnik nima iPhona, kolegi ga imajo, zato iPhona ne pokvari.

## Kako delaš spremembe
1. Pred spremembo lastniku na kratko in preprosto povej, kaj boš spremenil.
2. Spremeni datoteke in preveri sintakso JS (npr. izlušči `<script>` in poženi `node --check`).
3. Če imaš brskalnik ali Playwright, preizkusi stran pri širini 390 px. Klice na Supabase lahko simuliraš.
4. Commit z jasnim slovenskim opisom. Objavi tako, kot se dogovoriš z lastnikom (privzeto: veja + pull request, ki ga lastnik združi z gumbom **Merge**). GitHub Pages stran posodobi v 1–2 minutah.
5. Lastniku povej, kaj se je spremenilo in ali mora kaj narediti na telefonu (npr. zapreti in znova odpreti aplikacijo, ko se spremeni `sw.js`).

## Spremembe baze Supabase
- Opis sheme in funkcij je v `docs/ZALEDJE.md`.
- Če imaš v tej seji orodja za Supabase (MCP), lahko spremembe narediš sam. Pazi:
  - Za DDL uporabi migracije.
  - Ukazi `drop`/`revoke`/`delete` lahko zahtevajo lastnikovo potrditev.
  - Nikoli ne izpiši vsebine `app.config` (zasebni VAPID ključ) ali `public.app_secrets`.
- Če orodij za Supabase nimaš, lastniku napiši točen SQL ali opis spremembe. Spremembo bo naredil v klepetu na claude.ai, kjer je Supabase povezan.

## Oblika objave (`public.posts`)
Vrstica: `id` (slug, `^[a-z0-9][a-z0-9-]{0,79}$`), `data` (jsonb), `published_at`, `hidden`.
Pomembna polja v `data`:
- `kind`: `study` | `news` | `fact` | `topic` | `review`; `title`, `text` (obvezni), `summary`, `source`, `date`, `tags[]` (≤ 8), `url`, `via`, `related`.
- `fmt: 2` je **kratek format** (od 26. 11. 2026):
  - `title`: klinično vprašanje;
  - `summary`: ≤ 30 besed;
  - `why`: točno 3 točke, ločene s podpičjem; kartica jih prikaže kot »Na kratko«;
  - `text`: razdelki z naslovi v VELIKIH ČRKAH. Pri temah so to KAJ JE / KAKO PREPOZNAŠ / KAKO ZDRAVIŠ / PASTI, pri člankih KAJ SO NAREDILI / KAJ SO UGOTOVILI / KAJ TO POMENI ZAME / OMEJITVE / ALI SPREMINJA PRAKSO?
- `check`: `{date, status, note, sources[], recheck?: {date, status: ok|corrected, note}}`. Brez `recheck` objava bralcem ni vidna.
- `quiz` (od 9. 12. 2026, samo nove objave): `[{q, a[], c, e}]`. Pomeni: vprašanje, 4 odgovori, indeks pravilnega odgovora (od 0) in kratka razlaga. Običajna objava ima 1 vprašanje, Pregled tedna (`review`) jih ima 10. Aplikacija jih prikaže na koncu razširjene objave, odgovore pa hrani samo v brskalniku (`ou-kviz`). Vrstni red odgovorov aplikacija premeša.
- `kind: "fact"` je **Zanimivost dneva**: 1–2 povedi, objavi jo jutranje opravilo. Aplikacija najnovejšo prikaže v kartici »Danes« na vrhu prve strani, iz seznama »Vse« pa so zanimivosti izločene (vidne so pod »Zanimivosti«).
- Neobvezno: `figure` `{svg, caption, credit}` in `photo` `{url, alt, caption, author, license, licenseUrl, sourceUrl}`.
- Funkcija `cleanPost()` v `index.html` je merodajna za to, kaj aplikacija sprejme.

## Tematsko obdobje
`public.settings` ima ključ `focus` z vrednostjo `{area, label, from, to, note}`. Aplikacija ga prikaže kot pas na vrhu in ponudi filter po oznaki `area`. Nastavlja ga samo lastnik (opravila ga le berejo). December 2026 je bil po lastnikovi odločitvi brez tematskega obdobja. Januar 2027 je »Mesec hrbtenice« (`area` hrbtenica, 1.–31. 1. 2027). V vsakem tematskem obdobju, tudi prihodnjih, je najmanj 75 % objav s področja obdobja (lastnikova odločitev 30. 12. 2026, prej 70 %; točka 2a v navodilih jutranjih raziskav in učnih tem).

## Obvestila (kratko, podrobno v docs/ZALEDJE.md)
- Uporabnik obvestila vklopi z zvončkom ali s pasico. Naročnina se shrani prek RPC `add_push_sub`.
- **Dnevno obvestilo** pride enkrat na dan ob 13:00 po slovenskem času (pg_cron → edge funkcija `push-dnevno`). Besedilo se vsak dan menja (`push_daily_claim`).
- **Nov predlog teme** sproži obvestilo samo na skrbnikove naprave (`push_subs.is_admin`, edge funkcija `push-predlog`).
- Obvestila ob vsaki posamezni objavi so namenoma **izklopljena** (lastnik jih je imel za preveč moteča).
- `sw.js` obdela dogodka `push` in `notificationclick`. Povezava `#<id-objave>` odpre objavo, `?pregled=1` odpre skrbniški zavihek Pregled.

## Samodejna opravila
Osem načrtovanih opravil na lastnikovem računu (Claude Code, vidna z orodji `list_triggers`, `get_trigger`, `update_trigger`):
| Opravilo | Ura (Ljubljana) | Navodila | ID |
|---|---|---|---|
| Jutranje raziskave (največ 2 članka) | 5:52 | `opravila/jutranje-raziskave.md` | `trig_01XEDWcTN6Bd1BVAeygSENsg` |
| Učne teme (2 temi) | 10:52 | `opravila/ucne-teme.md` | `trig_0123WvVfpjQJith35vryPjda` |
| Preverjanje objav (recheck, prijave) | 6:12, 11:12 in 15:12 | `opravila/preverjanje-objav.md` | `trig_01F8RJ4oza43xVQ21fJ6XcVG` |
| Izdelava kvizov | brez urnika, sproži ga zahteva v aplikaciji (API) | `opravila/izdelava-kvizov.md` | `trig_01GuCBW5ky4uxKVaPKxMADHk` |
| Pregled kvizov | brez urnika, sproži ga shranjen kviz (API) | `opravila/pregled-kvizov.md` | `trig_011gM5gEW3PwYFvV2BjYsSXT` |
| Banka vprašanj (neskončni kviz) | 2:37 | `opravila/banka-vprasanj.md` | `trig_01HtVzH1Z6jhUQgfiCcFJTJd` |
| Gradivo – pisanje tem | vsak dan 18:00 (ponedeljek do 18:50 ali dokler ne zmanjka kvote, druge dni 8 tem) | `opravila/gradivo-pisec.md` | `trig_01KhWrJqLWiKDB5kpS33ZAbZ` |
| Gradivo – preverjanje tem | vsak dan 19:31 (pregleda vse čakajoče teme) | `opravila/gradivo-preverjanje.md` | `trig_011uVJQ8WnFTgDNCK8u872JF` |
- Opravili za kvize sproži edge funkcija `kviz-sprozi` z žetonoma API (skrivnosti na Supabase, glej `docs/ZALEDJE.md` → Kvizi). Potrebujeta priključke Supabase, PubMed, Parallel_Search in Google Drive, ki jih lastnik doda na claude.ai.
- Navodila spremeniš tako, da najprej popraviš datoteko v `opravila/`, nato celotno besedilo pošlješ z `update_trigger` (polje `prompt`). Datoteka in opravilo morata ostati enaka.
- Opravil ne briši in ne ustvarjaj na novo: ta seja jim ne more dodeliti priključkov (Supabase, PubMed, Parallel_Search), zato bi novo opravilo ostalo brez njih. Priključke ureja lastnik na claude.ai. Strava je priključena skupno za vsa lastnikova opravila in je ni mogoče izključiti samo pri teh treh; opravila je ne uporabljajo, zato jo pusti.
- **Google Drive pri starejših opravilih JE priključen**, čeprav ga `get_trigger`/`update_trigger` pri jutranjih raziskavah in učnih temah ne izpišeta (izpis je nepopoln; na claude.ai je viden). Lastnika NE opozarjaj več, da manjka. Dejansko uporabo preveri v objavah: `data->'check'->>'note'` vsebuje »skrbnikove literature« (učne teme: 9 od 47 med 15. in 22. 12. 2026).
- Literatura: opravila za članke in učne teme smejo brati mapo Google Drive »Ortopedski utrip – literatura« (id `16ki4DnP0pVsvBVGE4-F1a_OpGEJbPLdI`), kamor lastnik odlaga PDF-je in slike. V njej so bližnjice »SPECIALISTIČNI IZPIT« do mape z gradivom za specialistični izpit (id `15GuqHKyiWfEjXMDVW6FlihTzxmDietko`), »Ortopedija« do mape z učbeniki in zborniki (id `1CAwygM9ZEwDSC-s1xqHzfKjwyr489ITm`, od 18. 12. 2026) in »Herman - Srakarjeva ortopedija« (PDF, id `1CfP6l4qb17QWd81GO_KKtQrk_TMkCjhe`); opravila smejo brati tudi cilje bližnjic in njihove podmape. Priključek Google Drive opravilom doda lastnik na claude.ai. Navodila jim dovolijo brati samo navedene mape. Od 14. 12. 2026 je mapa REDNI vir snovi za objave (jutranje raziskave, učne teme) in za vprašanja (izdelava kvizov, banka vprašanj): vsak podatek iz nje morajo pred objavo preveriti v recenziranih virih in navesti te vire (nikoli povezave do Drive); objave, pri katerih je bilo gradivo uporabljeno, imajo v check.note stavek »Uporabljeno gradivo iz skrbnikove literature …«. Če lastnik deli še kakšno mapo, njen id dodaj v navodila vseh petih opravil (jutranje raziskave, učne teme, izdelava kvizov, banka vprašanj, Gradivo – pisanje tem).
- Opravila pišejo samo v Supabase. Artefakta na claude.ai ne uporabljamo več (lastnikova odločitev 7. 12. 2026).
- Zanimanje bralcev (všečki vseh bralcev, zadnjih 14 dni, všeček 1 točka, shranitev 2) se določa po **vsebini** všečkanih objav (naslov, povzetek, podrobnejše oznake), **ne po področju**. Primer lastnika: všeček objave o blokadah pri artroplastiki pomeni več objav o blokadah, ne o artroplastiki. Zato ima vsaka objava poleg oznake področja (prva) še 1–3 podrobnejše oznake vsebine.

## Česa ta repozitorij ne vsebuje
- **Artefakt na claude.ai** (https://claude.ai/artifact/E8iHkyJXB3YS2u2HmFTqE9) je stara skrbniška različica. Ne uporablja se več in je opravila ne posodabljajo.
- Skrbnik: lastnikov Google račun je v `app.admin_users`, zato je po prijavi z Googlom samodejno skrbnik. Skrbniški ključ ostaja kot rezerva: lastnik ga vpiše v aplikacijo (ikona osebe → »Prijava skrbnika«). V bazi je shranjena samo zgoščena vrednost.

## Zgodovina pomembnih odločitev
- Objave so kolegom vidne šele po ponovnem preverjanju.
- Kratek format objav (fmt 2): jasni poudarki, največ 4 številke in ena klasifikacija na objavo.
- Priloge k predlogom (PDF/slike) se po porabi samodejno izbrišejo. Besedilo iz njih se izlušči v skrbnikovem brskalniku ob odobritvi (pdf.js in tesseract.js iz CDN).
- Gumb »Namesti aplikacijo«: obvestila naj prihajajo pod imenom aplikacije, ne Chroma.
- Pri vsaki posodobitvi lastniku izrecno povej, katere datoteke so se spremenile.
- Prijava z Google računom (od 9. 12. 2026, neobvezna): prijavljeni vidijo zavihek »Interaktivni zavihek« (do 13. 12. 2026 »Portal«), katerega vsebino lastnik določi postopoma. Gumb za prijavo je desno zgoraj (ikona osebe). Prijava skrbnika s ključem je od takrat v istem oknu (povezava »Prijava skrbnika«), ne več z ikono ključavnice. Podrobnosti v `docs/ZALEDJE.md`.
- Razdelek »Zate« v aplikaciji (od 7. 12. 2026) predlaga do 3 objave zadnjih 21 dni, podobne objavam, ki jih je bralec na tej napravi všečkal ali shranil. Upošteva samo podrobnejše oznake, oznake področij (`FY_SKIP`) prezre. Deluje samo v brskalniku, brez sprememb baze.
- Kvizi v Interaktivnem zavihku (od 11. 12. 2026): prijavljeni izdelajo kviz (naslov, teme, 5–30 vprašanj v slogu specialističnega izpita, klinični primeri ≤ 25 %), ki ga AI pripravi in še enkrat pregleda (2 opravili), nato je javen vsem prijavljenim. Omejitev: 3 zahteve na uporabnika in 5 za vse na dan. Vsak kviz se reši enkrat, rezultat in razlage ostanejo na voljo, »Ponovi napačne« je samo vaja v brskalniku. Avtor dobi obvestilo, ko je kviz pripravljen. Na prvi strani je za neprijavljene pasica za prijavo. Od 13. 12. 2026: snov za vprašanja iz celotne literature (iz snovi objav največ ~20 %), vprašanja se ne ponavljajo z drugimi kvizi, pri 3 ali več temah z vključeno travmo je travmatologije največ 10 %.
- Neskončni kviz (od 13. 12. 2026): skupna banka vprašanj v Interaktivnem zavihku. Vsako noč opravilo doda 10 vprašanj (do 22. 12. 2026 25; število določa `app.bank_status()`, zapisano je tudi v navodilih opravila; oziroma toliko, da jih je vsaj 100). Omejitve banke: travma ≤ 3 %, roka ≤ 3 %, klinični primeri ≤ 5 %, brez zgodovine, ostala področja enakomerno. V banko gredo tudi vprašanja objavljenih kvizov, kolikor dopuščajo omejitve. Uporabnik vsako vprašanje dobi enkrat (preskoka ni), po odgovoru vidi razlago in vire, nadaljuje pri istem vprašanju. »Ponovi napačne« (pravilno odgovorjena izginejo), »Shrani vprašanje«, statistika skupaj in po področjih (šteje prvi odgovor). »Prijavi napako« vprašanje takoj umakne vsem; prijave obdela nočno opravilo, vidne so v zavihku Pregled. Besedila so v moški obliki (lastnikova odločitev). Podrobnosti v `docs/ZALEDJE.md`.
- Zavihka »Shranjeno« in »Moje teme« sta od 14. 12. 2026 združena v zavihek »Moje« s stikaloma Shranjeno / Moje teme (pogleda `saved` in `mine` ostajata). Kartica neskončnega kviza ima naslov NESKONČNI KVIZ in kratek stavek »Začni in rešuj, dokler želiš.«
- Od 14. 12. 2026 se zavihek »Novo« imenuje »Objave«. Interaktivni zavihek je viden tudi neprijavljenim: namesto kvizov pokaže vabilo k prijavi z gumbom »Prijava z Googlom«.
- Vizualna prenova »topel atlas« (od 14. 12. 2026): barve globok petrolej `#0E3B43`, teal `#0F7A73`, meta `#DDF1EC`, topla oranžna `#D9773A` (spremenljivke v `:root` v `index.html`). Logotip ima isti motiv na petrolejni podlagi (različica A), ikone aplikacije so nove. Kartica »Danes« združi pregled dneva, vprašanje dneva (kviz ene od objav zadnjih 21 dni) in zanimivost. Kartice po vrsti: učna tema z ilustracijo, študija z značko dokazov, kratka novica, Pregled tedna s temno naslovnico; brez naslovne ilustracije so študije in novice. »Na kratko« je oštevilčen, razdelek PASTI je v toplem okvirju, kviz ima črke A–D in znaka ✓/✕. Opozorilo o AI lahko bralec skrije (besedilo ostane v nogi). Sheme v objavah uporabljajo iste barve (navodila opravil). Nove ilustracije področij (korak 8 predloga) lastnik ni izbral.
- Vprašanje na prvi strani (od 15. 12. 2026): prijavljeni v kartici »Danes« namesto vprašanja dneva dobijo »Vprašanje zate« iz banke neskončnega kviza (`bank_next`, `bank_answer` s `p_mode: main`). Neodgovorjeno ostane (`bank_state.current_id`), odgovorjeno se zamenja ob naslednjem odprtju aplikacije (ali po 5 min v ozadju). Pravilno odgovorjeno izgine, napačno gre med »Ponovi napačne«. Neprijavljeni in prijavljeni brez novih vprašanj v banki vidijo vprašanje dneva iz objav.
- Gradivo (od 18. 12. 2026): zavihek »Gradivo« (viden vsem) je urejen učbenik za specialistični izpit po potrjenem kazalu (`gradivo/kazalo.md`, 19 delov, 324 tem, prioritete A/B/C). Struktura del → poglavje → tema, tema do 4 minute branja (600–750 besed) s tremi vprašanji (odgovori v brskalniku pod `ou-kviz`, ključ `g-<id>`). Teme piše opravilo »Gradivo – pisanje tem« ob ponedeljkih od 18:00 do 18:50 oziroma dokler ne zmanjka kvote, od 22. 12. 2026 tudi vse druge dni po 4 teme, od 30. 12. 2026 po 8 tem (vrstni red: A teme izmenično po delih, nato B, nato C); vse nove teme isti večer ob 19:31 v enem zagonu neodvisno preveri opravilo »Gradivo – preverjanje tem«, šele nato so vidne. Preverjevalec poveže temo z objavami (`posts`), pri katerih aplikacija pokaže gumb »Več v Gradivu«. Neobjavljene teme so v kazalu sive (»v pripravi«). Povezava `#g/<id>` odpre temo. Opravila za posodabljanje tem (še) ni. Podrobnosti v `docs/ZALEDJE.md` → Gradivo.
- Iskanje (od 21. 12. 2026): sklanjatve, slovar sopomenk (`SRCH_SYN` v `index.html`, npr. obraba = artroza) in razvrščanje po ustreznosti (naslov > oznake > povzetek > besedilo); nad zadetki do 3 teme Gradiva.
- Slovar izrazov (od 21. 12. 2026): izrazi v besedilu NISO označeni (lastnikova odločitev); kratek dotik ali dolg pritisk na izraz odpre oblaček z razlago. Bralci vidijo samo preverjene izraze. Osnutke dodajajo opravila za pisanje, preverja jih Preverjanje objav. Podrobnosti v `docs/ZALEDJE.md` → Slovar izrazov.
- Začasno manj objav (od 22. 12. 2026, lastnikova odločitev): na dan največ 2 članka in 2 učni temi, zato pa vsak dan 4 teme Gradiva (ponedeljek kot prej). Prejšnje stanje za vrnitev: jutranje raziskave 2 članka in izjemoma tretji; učne teme po 3 ob 10:52 in 14:52 (`CRON_TZ=Europe/Ljubljana 52 10,14 * * *`, Pregled tedna v nedeljo ob 14:52); Gradivo samo ob ponedeljkih (`0 18 * * 1` in `31 19 * * 1`). Prejšnja besedila navodil so v zgodovini gita (commit 1a99eb5).
- Vrstni red Gradiva (25. 12. 2026, lastnikova želja): prednost imajo teme o stopalu in gležnju (preostalih 18 tem dela 16 in 12 sorodnih iz delov 1, 3, 6 in 8), nato običajni vrstni red. Prednost določi stolpec `queue` v `public.gradivo` (manjše število = prej; te teme imajo −30 do −1); navodil opravila ni treba spreminjati.
- Poglobljen pregled Gradiva (načrt, lastnikova odločitev 27. 12. 2026): pisec in preverjevalec Gradiva delata naprej kot doslej, tudi če za temo porabita le kakšno minuto. Ko bodo napisane vse teme (324), se doda še eno opravilo, ki bo vse teme temeljiteje preverilo v virih in jih dopolnilo. Do takrat ga ne ustvarjaj; ko tem s stanjem `planned` zmanjka, lastnika spomni nanj.
- Hrbtenica (30. 12. 2026, lastnikova želja): januar 2027 je Mesec hrbtenice, v Gradivu imajo prednost vse preostale hrbtenične teme (25: dela 7 in 12 ter g02-19, g03-27, g08-13 do g08-17; `queue` −25 do −1). Gradivo se piše po 8 tem na dan (prej 4), ob ponedeljkih kot prej.
