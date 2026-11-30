# Ortopedski utrip – navodila za Claude Code

Ta datoteka je predaja projekta. Preberi jo v celoti, preden kar koli spremeniš.

## Kaj je projekt
Ortopedski utrip je izobraževalni ortopedski »feed« v slovenščini za specializante in ortopede. Gre za kratke, preverjene objave, ki jih preletiš v petih minutah.
- Lastnik in skrbnik je specializant ortopedije, ni programer. Z njim se pogovarjaj **v slovenščini**, preprosto in brez žargona. O sebi govori v **moški slovnični obliki** (»naredil sem«).
- Aplikacija je statična spletna stran na GitHub Pages: https://roklavrencic.github.io/ortopedski-utrip/
- Podatki so v Supabase (projekt `ipxuyqyjhkapbfhayrja`, https://ipxuyqyjhkapbfhayrja.supabase.co).
- Objave piše in preverja umetna inteligenca s tremi samodejnimi opravili, ki tečejo na claude.ai, ne v tem repozitoriju (spodaj).

## Datoteke v repozitoriju
| Datoteka | Namen |
|---|---|
| `index.html` | Celotna aplikacija (HTML + CSS + JS v eni datoteki, brez build koraka in brez odvisnosti). |
| `sw.js` | Service worker: namestitev aplikacije (PWA), predpomnilnik in **prikaz potisnih obvestil**. |
| `manifest.webmanifest`, `icon-*.png` | Namestitev aplikacije na telefon. |
| `docs/ZALEDJE.md` | Opis baze Supabase, RPC funkcij, obvestil in pravil dostopa. |
| `supabase/functions/*/index.ts` | Izvorna koda edge funkcij za obvestila (referenca, nameščene so na Supabase). |

## Zlata pravila (ne krši jih)
1. **Brez skrivnosti v repozitoriju.** Repozitorij je javen. Nikoli ne zapiši skrbniškega ključa, zasebnega VAPID ključa, `service_role` ključa ali gesel. V kodi je dovoljen samo *publishable* ključ Supabase (`sb_publishable_…`), ki je že v `index.html`, in javni VAPID ključ.
2. **Brez podatkov bolnikov.** Nobenih imen, slik, izvidov ali rentgenogramov, po katerih bi lahko prepoznali bolnika.
3. **Objave so vidne kolegom šele po preverjanju.** To zagotavlja RLS politika na tabeli `posts` (`data.check.recheck` mora obstajati). Ne obidi je.
4. **Ne spreminjaj oblike podatkov objav** (`posts.data`), ne da bi to uskladil z opravili na claude.ai. Aplikacija mora razumeti obstoječe objave. Glej »Oblika objave«.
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
- Neobvezno: `figure` `{svg, caption, credit}` in `photo` `{url, alt, caption, author, license, licenseUrl, sourceUrl}`.
- Funkcija `cleanPost()` v `index.html` je merodajna za to, kaj aplikacija sprejme.

## Tematsko obdobje
`public.settings` ima ključ `focus` z vrednostjo `{area, label, from, to, note}`. Aplikacija ga prikaže kot pas na vrhu in ponudi filter po oznaki `area`. December 2026: »Mesec športnih poškodb« (`športne poškodbe`).

## Obvestila (kratko, podrobno v docs/ZALEDJE.md)
- Uporabnik obvestila vklopi z zvončkom ali s pasico. Naročnina se shrani prek RPC `add_push_sub`.
- **Dnevno obvestilo** pride enkrat na dan ob 13:00 po slovenskem času (pg_cron → edge funkcija `push-dnevno`). Besedilo se vsak dan menja (`push_daily_claim`).
- **Nov predlog teme** sproži obvestilo samo na skrbnikove naprave (`push_subs.is_admin`, edge funkcija `push-predlog`).
- Obvestila ob vsaki posamezni objavi so namenoma **izklopljena** (lastnik jih je imel za preveč moteča).
- `sw.js` obdela dogodka `push` in `notificationclick`. Povezava `#<id-objave>` odpre objavo, `?pregled=1` odpre skrbniški zavihek Pregled.

## Česa ta repozitorij ne vsebuje
- **Različica na claude.ai** (artefakt »Ortopedski utrip«, https://claude.ai/artifact/E8iHkyJXB3YS2u2HmFTqE9) je ločena skrbniška različica s klepetom »Ortoped« in nalaganjem gradiva. Ureja se samo na claude.ai.
- **Samodejna opravila** (načrtovana opravila na claude.ai): »Jutranje raziskave« (5:52), »Učne teme« (10:52 in 14:52) in »Preverjanje objav« (6:12, 11:12 in 15:12). Pišejo in preverjajo objave v Supabase. Njihova navodila se urejajo na claude.ai, ne tukaj.
- Skrbniški ključ: lastnik ga vpiše v aplikacijo z ikono ključavnice. V bazi je shranjena samo zgoščena vrednost.

## Zgodovina pomembnih odločitev
- Objave so kolegom vidne šele po ponovnem preverjanju.
- Kratek format objav (fmt 2): jasni poudarki, največ 4 številke in ena klasifikacija na objavo.
- Priloge k predlogom (PDF/slike) se po porabi samodejno izbrišejo. Besedilo iz njih se izlušči v skrbnikovem brskalniku ob odobritvi (pdf.js in tesseract.js iz CDN).
- Gumb »Namesti aplikacijo«: obvestila naj prihajajo pod imenom aplikacije, ne Chroma.
- Pri vsaki posodobitvi lastniku izrecno povej, katere datoteke so se spremenile.
