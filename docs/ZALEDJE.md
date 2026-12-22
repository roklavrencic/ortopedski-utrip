# Zaledje: Supabase

Projekt: `ipxuyqyjhkapbfhayrja`. Stanje: 30. 11. 2026.

Dostop iz aplikacije poteka samo s *publishable* ključem (vloga `anon`). Vse pisanje gre prek RPC funkcij `security definer`, ki preverjajo vhod. Bralec nima računa: naprava ima naključni žeton (`localStorage` `ou-zeton`), baza hrani le njegovo zgoščeno vrednost (`app.tok` = sha256).

## Tabele
| Tabela | Stolpci | Dostop za `anon` |
|---|---|---|
| `posts` | id, data jsonb, published_at, hidden, created_at, updated_at | SELECT, kadar `not hidden and (data->'check' ? 'recheck' or published_at < '2026-11-16 07:00 UTC')` |
| `settings` | key, value jsonb, updated_at | SELECT vse (ključ `focus`) |
| `comments` | id, post_id, author_name, body, token_hash, hidden, created_at | SELECT `not hidden` |
| `signals` | post_id, token_hash, kind (`like`/`save`), created_at | samo prek RPC |
| `reports` | id, post_id, author_name, body, token_hash, status (`open`/`fixed`/`rejected`), resolution, created_at, resolved_at | samo prek RPC |
| `suggestions` | id, author_name, topic, details, links[], token_hash, status (`review`/`approved`/`declined`/`done`), review_note, published_post_id, created_at, updated_at, files_deleted | samo prek RPC |
| `suggestion_files` | id, suggestion_id (fk, cascade), n, name, mime, size, data bytea, text, created_at | samo prek RPC |
| `push_subs` | endpoint (pk), p256dh, auth, created_at, last_seen, off_at, is_admin | brez (RLS, ni politik) |
| `push_log` | post_id (pk), created_at, sent_at | brez; ključi oblike `<id objave>`, `dnevno-YYYY-MM-DD`, `predlog-<uuid>` |
| `app_secrets` | name, hash | brez; `admin` = sha256 skrbniškega ključa |
| `app.config` | key, value | shema `app` ni dostopna `anon`; hrani `vapid_public`, `vapid_private` (**skrivnost**) in `dnevno_zdaj` |

## RPC funkcije za bralce (`anon`)
- `post_stats()` vrne število všečkov in komentarjev na objavo.
- `set_signal(p_post, p_kind, p_on, p_token)` zabeleži všeček ali shranitev.
- `add_comment(p_post, p_name, p_body, p_token)` in `delete_comment(p_id, p_token)`: omejitev 3 na minuto in 50 na dan.
- `add_report(p_post, p_name, p_body, p_token)` in `my_reports(p_token)` za prijavo napake.
- `add_suggestion(p_name, p_topic, p_details, p_links[], p_token)` in `my_suggestions(p_token)` za predlog teme.
- `add_suggestion_file(p_token, p_suggestion, p_name, p_mime, p_b64)` za prilogo:
  - največ 5 prilog, vsaka do 4,5 MB, skupno do 150 MB;
  - dovoljeni so JPEG, PNG, WEBP in PDF (preveri se glava PDF);
  - priloge je mogoče dodajati le 30 minut po oddaji predloga.
- `add_push_sub(p_endpoint, p_p256dh, p_auth)` in `remove_push_sub(p_endpoint)` za naročnino na obvestila. Odjava naročnine ne izbriše, ampak nastavi `off_at`.

## Prijava uporabnikov (Supabase Auth, od 9. 12. 2026)
- Neobvezna prijava z Google računom. Aplikacija kliče Auth REST API neposredno (brez knjižnice): `/auth/v1/settings` (ali je Google vklopljen), `/auth/v1/authorize?provider=google` (implicitni tok, žetoni se vrnejo v delu naslova za `#`), `/auth/v1/user`, `/auth/v1/token?grant_type=refresh_token` in `/auth/v1/logout`. Seja je v brskalniku pod ključem `ou-seja`.
- Prijavljen uporabnik vidi zavihek **Portal** (Interaktivni portal). Brez prijave aplikacija deluje kot prej.
- Ko je uporabnik prijavljen, aplikacija vsem klicem baze doda njegov žeton (`Authorization: Bearer`). Vloga `authenticated` ima enake pravice branja kot `anon`. Če baza žeton zavrne (401), aplikacija sejo pozabi in klic ponovi brez nje.
- Skrbnik z Google računom: tabela `app.admin_users(user_id)` (dostopna samo lastniku baze). `app.is_admin(p_key)` vrne true, če je ključ pravilen **ali** če je `auth.uid()` v `app.admin_users`. Vse skrbniške RPC funkcije zato delujejo tudi brez ključa (`p_key` = null), ko je skrbnik prijavljen z Googlom. Skrbnika dodaš z `insert into app.admin_users (user_id) select id from auth.users where email = '<e-naslov>';`.
- `delete_my_account()` (samo `authenticated`, security definer): izbriše vrstico v `auth.users` za `auth.uid()`.
- Nastavitve, ki jih uredi lastnik: v Google Cloud OAuth odjemalec (Web application) z Authorized JavaScript origin `https://roklavrencic.github.io` in redirect URI `https://ipxuyqyjhkapbfhayrja.supabase.co/auth/v1/callback`; v Supabase Authentication → Providers → Google (Client ID in Client secret) ter URL Configuration (Site URL in Redirect URL `https://roklavrencic.github.io/ortopedski-utrip/`). Client secret je samo v Supabase, nikoli v repozitoriju.

## RPC funkcije za skrbnika (prvi argument je `p_key`, preverja ga `app.is_admin`)
- `admin_check`
- `admin_suggestions`: vključuje seznam prilog in ob klicu izbriše porabljene priloge.
- `admin_set_suggestion(p_id, p_status, p_note)`
- `admin_file(p_id)` vrne prilogo v base64.
- `admin_set_file_text(p_id, p_text)` shrani izluščeno besedilo priloge.
- `admin_reports` in `admin_set_report(p_id, p_status, p_note)`
- `admin_hide_comment(p_id)`
- `admin_push_sub(p_endpoint)` označi skrbnikovo napravo za obvestila o predlogih.

## Funkcije samo za `service_role` (kličejo jih edge funkcije)
Pravica `execute` je odvzeta vlogam `public`, `anon` in `authenticated` (migracija `revoke_push_functions_from_public`, 30. 11. 2026). Te funkcije vračajo zasebni VAPID ključ, zato jih ne smeš znova odpreti za javnost.
- `push_daily_claim(p_force)`:
  - vrne besedilo dnevnega obvestila in seznam naročnin;
  - deluje le ob 13. uri po slovenskem času (ali ko je `app.config.dnevno_zdaj` enak današnjemu datumu) in le enkrat na dan, kar beleži `push_log`;
  - upošteva objave, vidne bralcem, iz zadnjih 24 ur.
- `push_suggestion_claim(p_id)` pripravi obvestilo o predlogu samo za `is_admin`.
- `push_claim(p_post)` je stara funkcija za obvestilo ob posamezni objavi, trenutno se ne uporablja.
- `push_gone(p_endpoints[])` označi neveljavne naročnine (404/410).

## Sprožilci in časovnik
- `posts` → `purge_files_posts` (`app.purge_trigger`) izbriše porabljene priloge predlogov.
- `posts` → `push_on_visible` le zabeleži objavo v `push_log`. Obvestila ob posamezni objavi so izklopljena.
- `suggestions` → `purge_files_sugg` (ob UPDATE) za brisanje prilog.
- `suggestions` → `push_on_suggestion` (ob INSERT) prek `net.http_post` pokliče edge funkcijo `push-predlog`.
- pg_cron `dnevno-obvestilo` z urnikom `0 11,12 * * *` (UTC) pokliče `push-dnevno`. Funkcija sama preveri, ali je ura 13 po slovenskem času, zato deluje v zimskem in poletnem času.

## Edge funkcije (vse z `verify_jwt = false`, varnost je v SQL funkcijah)
- `push-dnevno`: dnevno obvestilo.
- `push-predlog`: obvestilo skrbniku o novem predlogu.
- `push-objava`: obvestilo za posamezno objavo, trenutno se ne kliče.
- `push-test`: testni ostanek, vedno vrne 410.

Funkcije uporabljajo `npm:web-push@3.6.7` in `SUPABASE_SERVICE_ROLE_KEY` iz okolja. VAPID ključa preberejo iz `app.config` prek `*_claim` funkcij. Javni VAPID ključ je tudi v `index.html` (konstanta `VAPID`). Če ga zamenjaš, se morajo vsi uporabniki znova naročiti.

## Kvizi (od 11. 12. 2026)
Prijavljeni uporabniki v Portalu izdelajo kviz (naslov, teme, 5–30 vprašanj) in rešujejo kvize vseh uporabnikov. Vsak kviz reši samo enkrat, pravilne odgovore, razlage in vire vidi po oddaji.

Tabele (RLS vklopljen, `anon` in `authenticated` nimata neposrednega dostopa, vse gre prek RPC):
- `public.quizzes`: `id`, `owner_id`, `title` (3–80), `areas[]`, `n` (5–30), `status` (`queued` → `generating` → `review` → `reviewing` → `published`, ali `rejected`/`failed`), `reason`, `note`, časi (`created_at`, `claimed_at`, `published_at`, `gen_fired_at`, `review_fired_at`).
- `public.quiz_questions`: `quiz_id`, `n` (od 1), `kind` (`fact`/`case`), `area`, `q`, `a[4]`, `c` (0–3), `e`, `sources` (jsonb `[{label,url}]`).
- `public.quiz_attempts`: `quiz_id`, `user_id`, `answers int[]` (indeks po `n`, −1 = brez odgovora), `score`, `total`.
- `push_subs.user_id`: naprava prijavljenega uporabnika (za obvestilo avtorju).
- `settings` ključ `kvizi` = `{"dnevno_vsi":5,"dnevno_uporabnik":3}` (omejitev zahtev na dan po slovenskem času).

RPC za prijavljene (`authenticated`): `quiz_request(p_title,p_areas,p_n)`, `quiz_list()`, `quiz_get(p_id)` (brez `c`/`e`/virov, dokler uporabnik kviza ne reši), `quiz_submit(p_id,p_answers)`, `link_push_sub(p_endpoint)`.

Funkcije za opravili (samo `postgres`): `app.quiz_claim('queued'|'review')`, `app.quiz_save(p_id,p_questions,'review'|'published',p_note)` (preveri obliko: 4 odgovori, viri https brez Drive, klinični primeri ≤ 25 %, pri 3 ali več temah z vključeno travmo največ 10 % vprašanj z `area = travma`), `app.quiz_reject(p_id,p_reason,'rejected'|'failed')`, `app.quiz_areas()`, `app.quiz_limits()`.

Samo `service_role`: `quiz_fire_claim(p_kind)` (označi en čakajoči kviz kot sprožen), `quiz_push_claim(p_id)` (enkratno obvestilo avtorju, ključ `kviz-<id>` v `push_log`).

Potek: sprožilec `quiz_on_change` ob statusu `queued` ali `review` pokliče edge funkcijo `kviz-sprozi`, ta prek API sprožilca zažene opravilo **Izdelava kvizov** ali **Pregled kvizov**. Ob `published`/`rejected`/`failed` pokliče `push-kviz`, ki pošlje obvestilo na naprave avtorja (povezava `?kviz=<id>`). Varovalka pg_cron `kvizi-varovalka` (vsakih 20 minut) ponovno sproži, če kviz čaka že več kot 2 uri.

Žetona API sprožilcev sta skrivnosti edge funkcij `KVIZ_IZDELAVA_TOKEN` in `KVIZ_PREGLED_TOKEN` (Supabase → Edge Functions → Secrets). Ustvari ju lastnik na claude.ai/code/routines (opravilo → Edit → Trigger → API → Generate token). Nikoli ju ne zapiši v repozitorij.

## Banka vprašanj – neskončni kviz (od 13. 12. 2026)
Skupna banka vprašanj za vse prijavljene. Tabele (RLS vklopljen, `anon`/`authenticated` brez neposrednega dostopa):
- `bank_questions`: `id`, `kind` (`fact`|`case`), `area`, `q`, `a[4]`, `c` (0–3), `e`, `sources`, `status` (`active`|`reported`|`removed`), `quiz_id`/`quiz_n` (če je vprašanje iz navadnega kviza), `note`.
- `bank_progress`: napredek uporabnika (`first_correct` = prvi odgovor, šteje v statistiko; `wrong_open` = na seznamu »Ponovi napačne«; `saved`).
- `bank_state`: trenutno vprašanje uporabnika (nadaljevanje pri istem vprašanju).
- `bank_reports`: prijave napak (`open`|`fixed`|`removed`|`dismissed`). Prijavljeno vprašanje se takoj umakne vsem (`status = reported`).

RPC za prijavljene: `bank_next(p_exclude, p_n)` (do 10 neodgovorjenih vprašanj brez pravilnega odgovora, trenutno vprašanje je prvo; izloči odgovorjena in vprašanja iz kvizov, ki jih je uporabnik že reševal), `bank_answer(p_id, p_ans, 'main'|'retry', p_next)`, `bank_wrong()`, `bank_saved()`, `bank_save(p_id, p_on)`, `bank_stats()`, `bank_report(p_id, p_note)` (največ 10 na dan). Skrbnik: `admin_bank_reports(p_key)` (zavihek Pregled).

Funkcije za opravilo (samo `postgres`): `app.bank_status()` (`need` = 10 (do 22. 12. 2026 25) ali toliko, da je aktivnih vsaj 100; `max_new_travma/roka/case`), `app.bank_add(p_questions, p_note)` (1–30 vprašanj, zavrne cel paket, če bi bila presežena omejitev), `app.bank_limits_msg()` (travma ≤ 3 %, roka ≤ 3 %, klinični primeri ≤ 5 % banke), `app.bank_import()` (uvoz vprašanj objavljenih kvizov, samo dokler so omejitve izpolnjene; sproži ga tudi sprožilec `bank_on_quiz` ob objavi kviza), `app.bank_reports_open()`, `app.bank_resolve(p_question_id, 'fixed'|'removed'|'dismissed', p_question, p_note)`.

Banko vsako noč (2:37) dopolni opravilo **Banka vprašanj** (`opravila/banka-vprasanj.md`), ki najprej obdela prijave napak.

## Gradivo (od 18. 12. 2026)
Učbenik za specialistični izpit po potrjenem kazalu (`gradivo/kazalo.md`). Migraciji `gradivo_tabela_in_funkcije` in `gradivo_kazalo_324_tem`.
- Tabela `public.gradivo` (RLS vklopljen, `anon`/`authenticated` brez neposrednega dostopa): `id` (`gPP-NN`, del in zaporedna številka), `part`, `part_title`, `chapter`, `ord`, `queue` (vrstni red pisanja: A izmenično po delih, nato B, nato C), `title`, `priority` (A/B/C), `status` (`planned` → `writing` → `written` → `reviewing` → `published`), `data` (jsonb teme), `note` (opomba pisca), `review_note`, `attempts`, časovni žigi.
- Oblika `data`: `{title, summary, sections: [{h, t}] (3–12), key: [3–5], quiz: [3 × {q, a[4], c, e}], sources: [≥ 2 × {label, url https}], figure?, posts: [id objav], review: {date, status, note}}`. Besedilo `sections` + `key` ima 450–950 besed. `app.gradivo_check(data)` vrne opis napake ali null (brez povezav do Drive, SVG brez skript in zunanjih virov, ≤ 15360 znakov).
- RPC za vse (`anon`, `authenticated`): `gradivo_index()` (vse teme; pri objavljenih še `summary`, `posts`, `updated`), `gradivo_get(p_id)` (samo objavljena tema).
- Funkcije za opravili (samo `postgres`): `app.gradivo_status()`, `app.gradivo_next()` (prevzame naslednjo temo; `writing`, starejši od 3 ur, se vrne v `planned`), `app.gradivo_save(p_id, p_data, p_note)` (→ `written`), `app.gradivo_release(p_id, p_reason)` (nazaj v `planned`, na konec vrste +50), `app.gradivo_claim_review()` (→ `reviewing`; po 3 urah se vrne), `app.gradivo_review(p_id, 'ok'|'corrected'|'rejected', p_data, p_posts, p_note)` (`rejected` vrne temo piscu z opombo, sicer → `published` in shrani povezane objave).
- Opravili: **Gradivo – pisanje tem** (vsak dan ob 18:00: ponedeljek do 18:50 oziroma dokler ne zmanjka kvote, druge dni 4 teme) in **Gradivo – preverjanje tem** (vsak dan ob 19:31, pregleda vse čakajoče teme, tudi zaostale iz prejšnjih dni).

## Slovar izrazov (od 21. 12. 2026)
Kratke razlage strokovnih izrazov. Izrazi v besedilu niso označeni; bralec z dotikom ali dolgim pritiskom na izraz odpre oblaček. Migracija `slovar_izrazov`.
- Tabela `public.slovar` (RLS vklopljen, `anon`/`authenticated` brez neposrednega dostopa): `id`, `term` (imenovalnik ednine), `forms[]` (sopomenke in kratice; kratice z velikimi črkami se ujemajo samo točno), `expl` (20–320 znakov), `area`, `status` (`draft` → `reviewing` → `published` | `rejected`), `sources` (jsonb), `added_by`, `note`, `review_note`, časovni žigi. Edinstven `lower(term)`.
- RPC za vse: `slovar_list()` vrne `[{t, f, e}]` samo za `published`. Aplikacija ga hrani v `ou-slovar` (osveži na 6 ur).
- Funkcije za opravila (samo `postgres`): `app.slovar_add(term, expl, forms, area, by, note)` (vrne null, če izraz ali sopomenka že obstaja), `app.slovar_claim(limit)` (→ `reviewing`; po 3 urah se vrne), `app.slovar_review(id, 'ok'|'corrected'|'rejected', sources, note, term?, expl?, forms?)`, `app.slovar_status()`.
- Osnutke dodajajo opravila Jutranje raziskave (≤ 3 na objavo), Učne teme (≤ 3) in Gradivo – pisanje tem (≤ 5 na temo); preverja jih Preverjanje objav (do 40 na zagon). Začetni nabor 191 izrazov (`added_by = 'zacetni-nabor'`).
- V aplikaciji: `glWrap()` ovije najdene izraze v `<span class="gl">` (brez vidne oznake) v besedilu objave, »Na kratko«, povzetku in v temah Gradiva. Sklanjatve: koren besede (`sStem`) + do 3 dodatne črke.

## Razširitve
`pgcrypto`, `pg_net`, `pg_cron`.
