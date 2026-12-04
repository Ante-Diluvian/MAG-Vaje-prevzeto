# 001 Opomnik za servis: naloge

Naloge iz [plan.md](plan.md), v vrstnem redu izvajanja. Naloga je končana, ko je njen kriterij „Končano,
ko“ preverjen. Backend (T1–T3) in frontend (T4–T7) sta neodvisna; frontend za ročni test potrebuje backend.

## Backend

- [x] **T1 Servis in enotski testi** · skill `nova-api-tocka` · SK1, SK2, SK3, SK5, SK6
  - `dto/OpomnikDto.java` (record iz načrta).
  - `service/OpomnikService.java`: `opomniki()` in paketno dostopna `opomniki(LocalDate danes)`.
  - `test/.../service/OpomnikServiceTest.java` iz predloge `ServisTest.java.tmpl`, s sedmimi primeri
    iz tabele testov v načrtu. Datum testov: `LocalDate.of(2026, 12, 4)`, meja `2025-12-04`.
  - Končano, ko: `./mvnw -B test -Dtest=OpomnikServiceTest` uspe in hook ne javi kršitev Checkstyla.

- [x] **T2 Endpoint, varnost in API test** · skill `nova-api-tocka` · SK4
  - `VoziloController`: polje `OpomnikService` in `@GetMapping("/opomniki")`.
  - `SecurityConfig`: `GET /api/vozila/opomniki` → `hasRole("VODJA")`, pred pravilom `GET /api/**`.
  - `test/.../controller/OpomnikApiTest.java` iz predloge `ApiTest.java.tmpl`: brez žetona 401,
    MEHANIK 403, STRANKA 403, VODJA 200 in JSON tabela.
  - Končano, ko: `./mvnw -B test -Dtest=OpomnikApiTest` uspe.

- [x] **T3 Preverjanje backenda**
  - Končano, ko: `./mvnw -B checkstyle:check test` uspe, vsi obstoječi testi so zeleni.

## Frontend

- [x] **T4 Model in servis** · skill `nova-api-tocka` (korak 4)
  - `core/models.ts`: vmesnik `Opomnik`.
  - `core/api/vozila.service.ts`: metoda `opomniki()` s `httpResource`.
  - Končano, ko: `npm run lint` uspe.

- [x] **T5 Stran, pot in meni** · skill `nova-stran` · SK2, SK4, SK7
  - `features/opomniki/opomniki.ts` in `opomniki.html` iz predlog `stran.ts.tmpl` in `stran.html.tmpl`:
    glava „Opomnik za servis“ s podnaslovom, tabela s petimi stolpci iz spec, `DatePipe` `d. M. yyyy`,
    „Ni naloga“ in sporočilo za prazen seznam.
  - `app.routes.ts`: pot `opomniki` z `vlogaGuard('VODJA')`.
  - `app.html`: povezava „Opomniki“ v bloku `jeVodja()` za „Poročilo“.
  - Končano, ko: hook ne javi napak Prettierja ali ESLinta.

- [x] **T6 Test strani** · skill `nova-stran` · SK2, SK7
  - `features/opomniki/opomniki.spec.ts` iz predloge `stran.spec.ts.tmpl`: vrstica z datumom
    zadnjega naloga, vrstica z „Ni naloga“, prazen seznam s sporočilom.
  - Končano, ko: test uspe.

- [x] **T7 Preverjanje frontenda**
  - Končano, ko: `npm run lint && npm run test:ci && npm run build` uspe.

## Integracija in oddaja

- [x] **T8 Ročni test v brskalniku** · SK1–SK4, SK7
  - Lokalna baza in backend, frontend z `npm start`.
  - Kot vodja: povezava „Opomniki“ je v meniju, tabela prikaže pričakovana vozila.
  - Kot mehanik: povezave ni, `/opomniki` preusmeri na začetno stran.
  - Končano, ko: oboje se ujema s spec. Rezultat se zapiše v opis PR-ja.

- [x] **T9 Dokumentacija in nauki**
  - V `spec.md` stanje „implementirano“, v tem dokumentu odkljukane naloge.
  - Če je bil med delom potreben poseg uporabnika, se pravilo, ki bi ga preprečilo, doda v
    `AGENTS.md` ali ustrezen skill (po potrditvi) in zapiše v dnevnik spodaj.

- [ ] **T10 Pull request**
  - Uporabnik commita in pusha vejo `feature/001-opomnik-za-servis`.
  - Agent prek GitHub MCP odpre PR v `main` z opisom: orodje in model, število popravkov in ročnih
    posegov, spremembe v `AGENTS.md` in skillih, kako sta bila uporabljena skilla, rezultat T8.
  - Agent prek GitHub MCP spremlja cevovod; če pade, prebere log in popravi.
  - Končano, ko: cevovod je zelen in uporabnik PR ročno pregleda.

## Dnevnik posegov

Vsak popravek agentovega dela ali ročni poseg uporabnika med specifikacijskim tokom. Izbira zgodbe in
potrditve spec, načrta in nalog niso posegi.

| # | Faza | Poseg | Kaj je bilo dodano v `AGENTS.md` ali skill |
|---|---|---|---|
| 1 | T8 | Docker ni tekel, zato agent ni mogel zagnati lokalne baze. Zagon zahteva `sudo`, ki je agentu prepovedan, zato ga je zagnal uporabnik. | `AGENTS.md`, razdelek „Ukazi“: Docker mora teči, agent ga ne zažene sam, ampak prosi uporabnika. |
| 2 | T9 | Agent je za `AGENTS.md` predlagal opombo o Dockerju in o zagonu na drugih vratih, ko je 8080 zaseden. Uporabnik je potrdil samo del o Dockerju. | Samo opomba iz posega 1. |
