# 002 Zahtevek za servis: naloge

Naloge iz [plan.md](plan.md), v vrstnem redu izvajanja. Naloga je končana, ko je njen kriterij „Končano,
ko“ preverjen. Skilli se dopolnijo najprej, da jih agent pri implementaciji že uporablja v novi obliki.

## Skilli

- [x] **T1 Dopolnitve skillov** · potrjeno s planom
  - `nova-api-tocka/SKILL.md`: pri entitetah dopolni `docs/03-podatkovni-model.md`; vnos za uporabnika
    preveri v servisu (`@Valid` vrne angleško sporočilo); test 404 iz predloge samo za servise z
    iskanjem po ID, sicer testi pravil.
  - `nova-stran/SKILL.md`: primer poti v obliki, kot jo pusti Prettier.
  - Končano, ko: spremembe so v skillih in zapisane v dnevniku spodaj.

## Backend

- [x] **T2 Entiteta, repozitorij in DTO-ji** · skill `nova-api-tocka` · pravilo 1
  - `model/Zahtevek.java`, `repository/ZahtevekRepository.java`, `dto/ZahtevekDto.java`,
    `dto/NovZahtevekDto.java`, `dto/PretvorbaDto.java`.
  - `docs/03-podatkovni-model.md`: entiteta, povezavi, diagram.
  - Končano, ko: hook ne javi kršitev Checkstyla, `./mvnw -B test -Dtest=DelavnicaApiApplicationTests`
    uspe (Hibernate na H2 ustvari tabelo).

- [x] **T3 Servis in enotski testi** · skill `nova-api-tocka` · SK1–SK6
  - `service/ZahtevekService.java`: `getAll`, `oddaj`, `pretvori` po načrtu.
  - `test/.../service/ZahtevekServiceTest.java` iz predloge `ServisTest.java.tmpl`, s primeri iz tabele
    testov v načrtu.
  - Končano, ko: `./mvnw -B test -Dtest=ZahtevekServiceTest` uspe.

- [x] **T4 Kontroler, varnost in API test** · skill `nova-api-tocka` · SK1, SK3, SK4, SK5, SK7
  - `controller/ZahtevekController.java`.
  - `SecurityConfig`: pravili za `GET` in `POST /api/zahtevki`.
  - `test/.../controller/ZahtevekApiTest.java` iz predloge `ApiTest.java.tmpl`: pravice (401, 403) in
    celoten potek na H2 (oddaja 201, pretvorba 201, ponovna pretvorba 409).
  - Končano, ko: `./mvnw -B test -Dtest=ZahtevekApiTest` uspe.

- [x] **T5 Preverjanje backenda**
  - Končano, ko: `./mvnw -B checkstyle:check test` uspe, vsi obstoječi testi so zeleni.

## Frontend

- [x] **T6 Model in servis** · skill `nova-api-tocka` (korak 4) · SK4
  - `core/models.ts`: `StanjeZahtevka`, `Zahtevek`.
  - `core/api/zahtevki.service.ts` in `zahtevki.service.spec.ts` (URL in telo za `pretvori`).
  - Končano, ko: test servisa uspe.

- [x] **T7 Stran, pot in meni** · skill `nova-stran` · SK8
  - `features/zahtevki/zahtevki.ts` in `zahtevki.html` iz predlog: tabela, obrazec za oddajo (stranka),
    obrazec za pretvorbo (vodja), stanje kot besedilo, prazen seznam.
  - `app.routes.ts`: pot `zahtevki` z `vlogaGuard('STRANKA', 'VODJA')`.
  - `app.html`: povezava „Zahtevki“ za „Računi“ v bloku `@if (vloga !== 'MEHANIK')`.
  - Končano, ko: hook ne javi napak Prettierja ali ESLinta.

- [x] **T8 Test strani** · skill `nova-stran` · SK8
  - `features/zahtevki/zahtevki.spec.ts` iz predloge: pogled stranke, pogled vodje, prazen seznam.
  - Končano, ko: test uspe.

- [x] **T9 Preverjanje frontenda**
  - Končano, ko: `npm run lint && npm run test:ci && npm run build` uspe.

## Integracija in oddaja

- [x] **T10 Ročni test v brskalniku** · SK1, SK3, SK4, SK8
  - Lokalna baza (Docker mora teči), backend in frontend.
  - Kot stranka: oddaj zahtevek za svoje vozilo, zahtevek je na seznamu kot „Oddan“.
  - Kot vodja: zahtevek je na seznamu s stranko, „Ustvari nalog“ z izbiro mehanika ga pretvori,
    nalog je na *Delovni nalogi*.
  - Kot mehanik: povezave ni, `/zahtevki` preusmeri.
  - Končano, ko: vse se ujema s spec. Rezultat se zapiše v opis PR-ja.

- [x] **T11 Dokumentacija in nauki**
  - V `spec.md` stanje „implementirano“, v tem dokumentu odkljukane naloge.
  - Kar je med delom manjkalo agentu, se po potrditvi doda v `AGENTS.md` ali skill in zapiše v dnevnik.

- [ ] **T12 Pull request**
  - Uporabnik commita in pusha vejo `feature/002-zahtevek-za-servis`.
  - Agent prek GitHub MCP odpre PR v `main` z opisom: orodje in model, število popravkov in ročnih
    posegov, kaj je bilo dopolnjeno v `AGENTS.md` in skillih ter zakaj, kako sta bila uporabljena
    skilla, rezultat T10.
  - Agent prek GitHub MCP preveri cevovod; če pade, prebere log in popravi.
  - Končano, ko: cevovod je zelen in uporabnik PR ročno pregleda.

## Dnevnik posegov

Vsak popravek agentovega dela ali ročni poseg uporabnika med specifikacijskim tokom. Izbira zgodbe in
potrditve spec, načrta in nalog niso posegi.

| # | Faza | Poseg | Kaj je bilo dodano v `AGENTS.md` ali skill |
|---|---|---|---|
| | | Med implementacijo ni bilo popravkov ali ročnih posegov uporabnika. | |

## Dopolnitve agenta

Spremembe `AGENTS.md` in skillov v tej veji in razlog zanje (za opis PR-ja).

| Datoteka | Sprememba | Zakaj |
|---|---|---|
| `.claude/skills/nova-api-tocka/SKILL.md` | Ob potrjeni novi entiteti dopolni `docs/03-podatkovni-model.md`. | Skill je dokumentacijo omenjal samo za branje, zato bi jo agent pri novi tabeli lahko izpustil. |
| `.claude/skills/nova-api-tocka/SKILL.md` | `@Valid` vrne angleško sporočilo; vnos, ki ga vidi uporabnik, preveri v servisu. | `NapakeHandler` napak validacije ne prevede, AGENTS.md pa zahteva sporočila v slovenščini. |
| `.claude/skills/nova-api-tocka/SKILL.md` | Test 404 iz predloge samo za servise z iskanjem po ID, sicer testi pravil. | Pri 001 (`OpomnikService`) predloga ni ustrezala, agent je test brez navodila odstranil. |
| `.claude/skills/nova-stran/SKILL.md` | Primer poti v obliki, kot jo pusti Prettier. | Pri 001 je hook po dodajanju enovrstične poti preoblikoval cel `app.routes.ts`, kar je povečalo diff. |
