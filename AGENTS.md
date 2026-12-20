# AGENTS.md

Navodila za agente (Claude Code ipd.) v projektu Mehanična delavnica: Angular frontend, Spring Boot
backend, baza CockroachDB. Koda, komentarji, testi in dokumentacija so v slovenščini.

## Ukazi

Backend (`backend/delavnica-api`, JDK 25 ali novejši):

```bash
./mvnw -B checkstyle:check            # lint (Checkstyle, checkstyle.xml)
./mvnw -B test                        # testi (JUnit, baza H2, profil "test") + pokritost JaCoCo
./mvnw -B -DskipTests package         # gradnja jar
./mvnw spring-boot:run                # zagon na :8080, potrebuje bazo (glej spodaj)
```

Baza za lokalni zagon (iz korena repozitorija): `DB_NAME=delavnica docker compose up -d db`.
Docker mora teči; agent ga ne zažene sam (`sudo` je prepovedan), zato prosi uporabnika.
Celoten backend v Dockerju: `DB_NAME=delavnica docker compose up --build`.

Frontend (`frontend/delavnica-web`, Node 24+):

```bash
npm ci                                # namestitev odvisnosti
npm start                             # ng serve na :4200, /api gre prek proxy.conf.json na :8080
npm run lint                          # ESLint (angular-eslint)
npm run test:ci                       # testi (Vitest) + pokritost, brez watch načina
npm run build                         # gradnja v dist/delavnica-web/browser
npx prettier --write <datoteke>       # formatiranje
```

E2E testi (`e2e`, Playwright, [README](e2e/README.md)); aplikacija mora teči, backend in frontend:

```bash
npm ci && npx playwright install chromium   # namestitev (brskalnik enkrat)
npm test                              # 5 tokov v brskalniku; E2E_URL, E2E_API_URL za druga vrata
npm run lint                          # tsc in Prettier
```

Analiza kode (MegaLinter, `.mega-linter.yml`, iz korena repozitorija; slika ima ~11 GB, prvič se prenese):

```bash
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$HOME/.m2:/tmp/.m2:ro" -v "$PWD:/tmp/lint" \
  ghcr.io/oxsecurity/megalinter-cupcake:v10.2.0   # spremembe glede na main; vse: -e VALIDATE_ALL_CODEBASE=true
```

Poročila so v `megalinter-reports/`. Trivy potrebuje odvisnosti backenda v `~/.m2` (enkrat `./mvnw dependency:resolve`).

Swagger: http://localhost:8080/swagger-ui/index.html. Testni račun ob prvem zagonu: `vodja@delavnica.si`
(geslo iz `ZACETNI_VODJA_GESLO`, lokalno privzeto `vodja123`).

## Struktura

```
backend/delavnica-api/src/main/java/si/delavnica/api/
  controller/   REST kontrolerji (/api/...), tanki, samo kličejo servis
  service/      poslovna logika; CrudService je osnova za CRUD, NalogDostop omeji stranko
  repository/   Spring Data JPA repozitoriji
  model/        JPA entitete (BaseEntity z UUID id); iz njih Hibernate ustvari tabele
  dto/          Java recordi za odgovore in zahteve
  config/       SecurityConfig (JWT, vloge, CORS), obravnava napak, OpenAPI
backend/delavnica-api/src/test/   testi; service/Podatki.java ustvarja testne podatke
frontend/delavnica-web/src/app/
  core/         AuthService, guardi, interceptorji, models.ts (tipi)
  core/api/     servisi za REST vire (dedujejo CrudService)
  features/     strani, ena mapa na stran (nalogi, vozila, deli, racuni, uporabniki, porocilo, prijava)
  shared/       skupne komponente (obrazec-dialog, page-header, status-badge) in pipe
frontend/delavnica-web/src/testing/   pomožne funkcije za teste (testniZeton)
e2e/testi/      E2E testi (Playwright), en tok na datoteko; pomocniki.ts: priprava podatkov prek API-ja
docs/           zasnova, podatkovni model, user stories, wireframes, ADR, specifikacije
deploy/, docker-compose.yml, db/, .github/workflows/   namestitev in CI/CD
.mega-linter.yml, .github/linters/   MegaLinter in pravila linterjev (ESLint, PMD, jscpd, Semgrep)
```

## Dokumentacija: kdaj jo prebrati

- `docs/05-uporabniske-zgodbe.md`: pred vsako novo funkcionalnostjo ali spremembo obnašanja. Zgodbe so
  označene `UZ-xx` s sprejemnimi kriteriji.
- `docs/specs/NNN-<ime>/` (`spec.md`, `plan.md`, `tasks.md`): pri delu na funkcionalnosti, ki ima
  specifikacijo. Najprej spec, nato plan, nato naloge.
- `docs/03-podatkovni-model.md`: pred spreminjanjem entitet ali DTO-jev.
- `docs/05-wireframes.md` in `docs/wireframes/`: pred novo stranjo ali spremembo videza.
- `docs/adr/`: pred spremembo arhitekture, knjižnic ali načina dela (npr. avtentikacija, baza). Nova
  odločitev = nov ADR po `docs/adr/adr-template.md` z naslednjo številko.
- `docs/04-arhitektura-in-tehnoloski-sklad.md`, `docs/07-pregled-projekta.md`: pregled arhitekture
  in tega, kaj je že implementirano.
- Po združitvi pull requesta v `main` ali pred odprtjem PR-ja: skill `pregled-skladnosti` primerja spremembe
  s specifikacijo, zgodbami, podatkovnim modelom in ADR-ji (samo branje, povzetek v klepetu).

## Konvencije

Splošno:
- Imena razredov, metod, spremenljivk, testov in komentarji so v slovenščini (`ustvari`, `izbrisi`,
  `NalogService`, `jeVodja`). Šumnike v imenih kode izpusti (`izbrisi`, ne `izbriši`).
- Commiti: `tip: kratek opis v slovenščini` (`feat`, `fix`, `test`, `docs`, `ci`, `chore`, `refactor`).

Backend:
- Zamik s tabulatorji, vrstica največ 150 znakov (Checkstyle).
- Lombok: entitete `@Getter @Setter`, kontrolerji in servisi `@RequiredArgsConstructor`.
- Poti REST v množini: `/api/vozila`, `/api/nalogi`, `/api/deli`, `/api/racuni`, `/api/uporabniki`.
- Napake vračaj z `ResponseStatusException` (400 neveljaven vnos, 404 ne obstaja, 409 konflikt), sporočilo
  v slovenščini; frontend ga pokaže uporabniku.
- Pravice: pravila po vlogah v `SecurityConfig`, omejitve na lastne podatke stranke v servisu.
- Testi: JUnit 5 + Mockito + AssertJ. Servisi kot enotski testi (`@InjectMocks`), varnost in API z
  MockMvc (`@SpringBootTest @AutoConfigureMockMvc @ActiveProfiles("test")`). Ime testa opiše obnašanje,
  npr. `dodajDelZavrneKolicinoVecjoOdZaloge`.

Frontend:
- Angular 22: samostojne komponente, zoneless, signali, `inject()`, signal forms
  (`@angular/forms/signals`), Angular Material.
- Datoteke brez pripone `.component`: `features/vozila/vozila.ts` + `vozila.html`, razred `Vozila`.
- Komponente ne kličejo `HttpClient` neposredno: klic gre prek servisa v `core/api/` z relativno potjo
  `/api/...` (URL backenda doda `apiUrlInterceptor`).
- Prettier (širina 100, enojni narekovaji, 2 presledka), selektorji s predpono `app`.
- Testi: Vitest, `*.spec.ts` ob datoteki, TestBed in `HttpTestingController`, žeton prek `testniZeton()`.

E2E (`e2e/`):
- En uporabniški tok na test v `testi/NN-<tok>.spec.ts`; ime testa opiše tok in končni rezultat.
- Korake, ki jih test preverja, izvedi v brskalniku; ostale podatke pripravi prek `Api` v `pomocniki.ts`
  z enolično `oznaka()`, da so testi neodvisni od obstoječih podatkov.
- Elemente išči po vlogi in oznaki (`getByRole`, `getByLabel`), ne po razredih CSS.

Analiza kode (MegaLinter ob vsakem PR v `main`, pravila v `.github/linters/`):
- Brez bližnjic, ki jih Semgrep zavrne (`semgrep-bliznjice.yml`): prazen `catch` brez komentarja z razlogom,
  `UnsupportedOperationException` ali izjema „not implemented“/„TODO“, `test.only`/`test.skip`/`xit`/`@Disabled`,
  utišana pravila (`eslint-disable`, `@ts-ignore`, `@SuppressWarnings`, `NOPMD`, `CHECKSTYLE:OFF`).
- Najdbo popravi v kodi; pravil v `.github/linters/` in `.mega-linter.yml` ne spreminjaj brez potrditve.

Pregled konfiguracije agenta (`.github/workflows/agent-scan.yml`, Cisco Skill Scanner in AgentShield):
- Teče ob PR v `main`, ko se spremenijo `.claude/`, `.mcp.json`, `AGENTS.md` ali `CLAUDE.md`; strežnikov MCP ne
  zažene. Rezultat je komentar k PR.
- Novo najdbo High ali Critical odpravi. Če je lažna, jo z razlogom dodaj v `.github/agent-scan-sprejeto.json`,
  vendar samo s potrditvijo uporabnika.
- Skilli lokalno: `uvx --from cisco-ai-skill-scanner==2.3.3 skill-scanner scan-all .claude/skills --recursive`.
  AgentShield poženi na kopiji datotek agenta kot v workflowu, ne na celem repozitoriju.

## Pred oddajo spremembe

1. Za vsak del, ki si ga spremenil, poženi lint in teste z zgornjimi ukazi (backend:
   `./mvnw -B checkstyle:check test`; frontend: `npm run lint && npm run test:ci`). Če nisi prepričan,
   poženi oboje. Če sprememba vpliva na stran ali tok iz `e2e/README.md`, poženi še E2E teste (`e2e`:
   `npm run lint && npm test`) in jih po potrebi posodobi.
2. Nova logika ima teste. Obstoječih testov ne briši in ne oslabi, da bi prešli.
3. V povzetku navedi, katere ukaze si pognal in ali so uspeli. Ne trdi, da deluje, če nisi preveril.

## Brez izrecne potrditve uporabnika ne spreminjaj

- `.github/workflows/` (CI/CD) in `deploy/`, `docker-compose.yml`, `db/`, `Dockerfile`-i.
- Konfiguracij okolja: `application.yml`, `application-test.yml`, `public/env.js`, `proxy.conf.json`,
  datoteke `.env` in skrivnosti (teh ne beri in ne izpisuj).
- Entitet v `model/`: Hibernate iz njih sam spreminja tabele (ADR 0005), zato je to migracija baze.
- Odvisnosti: `pom.xml`, `package.json`, `package-lock.json`.
- Pravil linterjev: `checkstyle.xml`, `eslint.config.js` (napako popravi v kodi, ne v pravilih).
- `SecurityConfig` (pravice po vlogah) in nastavitev agenta (`AGENTS.md`, `CLAUDE.md`, `.claude/`).
- Brez potrditve ne izvajaj `git push`, ne spreminjaj zgodovine in ne commitaj na `main`.

## Varovala (`.claude/settings.json`, `.claude/hooks/`)

- Po vsakem `Edit`/`Write` hook `formatiraj-in-preveri.sh` formatira datoteko v `frontend/.../src`
  s Prettierjem in jo preveri z ESLintom, za Javo v `backend/.../src` požene Checkstyle. Če vrne
  napake, jih takoj popravi v kodi. Hook ne nadomesti testov iz razdelka „Pred oddajo spremembe“.
- `deny`: branje in urejanje `.env`/`.env.*`, branje zasebnih ključev (`*.pem`, `*.key`, `*.p12`,
  `*.jks`, `id_rsa*`, `~/.ssh/`), `rm -rf`, `sudo`, `git push --force`/`-f`, `git reset --hard`.
- Hook `varuh-ukazov.sh` pred vsakim ukazom v lupini ujame še različice, ki jih `deny` ne
  (`rm -r -f`, `git push origin +main`, `cat .env`, `printenv`, `echo $..._TOKEN`). Blokiranega
  ukaza ne obidi z drugim zapisom, ampak prosi uporabnika, naj ga požene sam.
- `ask`: datoteke iz zgornjega seznama, `git push`, `git rebase`, `git commit --amend` in
  `npm install` zahtevajo potrditev. `allow`: lint, testi, gradnja in Prettier tečejo brez vprašanja.

## MCP (`.mcp.json`)

- `github`: oddaljeni strežnik GitHub MCP (repozitorij, PR-ji, Actions, issue-ji) za
  `prevzeto/MAG-Vaje-prevzeto`. Uporabi ga za stanje cevovoda po pushu, branje logov padlega
  joba in odprtje PR-ja z opisom (`gh` ni nameščen).
- Žeton je v okoljski spremenljivki `GITHUB_PERSONAL_ACCESS_TOKEN`. Nikoli ga ne zapiši v datoteko,
  ne izpiši in ne pošlji naprej. Če manjka, prosi uporabnika, naj ga nastavi.
- Združevanje PR-jev in spreminjanje datotek prek API-ja (`merge_pull_request`, `push_files` …) je v
  `deny`; ustvarjanje PR-jev, vej in komentarjev zahteva potrditev.
- `delavnica`: lastni strežnik v `mcp-server/` (stdio, Node 24+, [README](mcp-server/README.md)) nad
  API-jem aplikacije. Branje: `seznam_nalogov`, `opomniki_za_servis`, `seznam_zahtevkov`,
  `seznam_mehanikov`, `predlog_narocila`; pisanje (v `ask`): `pretvori_zahtevek_v_nalog`, `naroci_del`;
  vir `delavnica://podatkovni-model`. Uporabi ga za pregled ali spremembo podatkov v aplikaciji
  (npr. preverjanje nove funkcionalnosti), ne za spremembe kode. Backend mora teči.
- Strežnik se prijavi z ločenim računom agenta (VODJA) iz `DELAVNICA_API_URL`, `DELAVNICA_AGENT_EMAIL`
  in `DELAVNICA_AGENT_GESLO` (okolje ali `mcp-server/.env`, ki ga ne beri). Ko spremeniš endpoint, ki ga
  orodje kliče, posodobi `mcp-server/src/streznik.ts` in poženi `cd mcp-server && npm run lint && npm test`.
