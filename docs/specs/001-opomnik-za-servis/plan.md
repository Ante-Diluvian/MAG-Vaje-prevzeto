# 001 Opomnik za servis: tehnični načrt

Načrt za [spec.md](spec.md). Pripravil ga je agent (Claude Code), pregleda in potrdi ga uporabnik.

## Pregled rešitve

```
Opomniki (stran /opomniki, samo VODJA)
  └─ VozilaService.opomniki()          httpResource → GET /api/vozila/opomniki
       └─ VoziloController.opomniki()  SecurityConfig: samo VODJA
            └─ OpomnikService.opomniki(danes)
                 ├─ VoziloRepository.findAll()
                 └─ DelovniNalogRepository.findAll()  → zadnji datum_odprtja po vozilu
```

Seznam se izračuna v novem servisu `OpomnikService` iz obstoječih tabel. Entitete in shema baze
ostanejo nespremenjene.

## Backend (`backend/delavnica-api`)

**DTO** `dto/OpomnikDto.java`:

```java
public record OpomnikDto(UUID voziloId, String registrska, String znamka, String model, String lastnik,
		String email, String telefon, LocalDate zadnjiNalog) {}
```

`lastnik` je `ime + " " + priimek`. Če vozilo nima lastnika, so `lastnik`, `email` in `telefon` `null`.

**Servis** `service/OpomnikService.java` (`@Service`, `@RequiredArgsConstructor`), odvisen od
`VoziloRepository` in `DelovniNalogRepository`:

- `public List<OpomnikDto> opomniki()` pokliče `opomniki(LocalDate.now())`.
- `List<OpomnikDto> opomniki(LocalDate danes)` je paketno dostopna, da jo testi kličejo s fiksnim datumom:
  1. `meja = danes.minusMonths(12)` (pravilo 1),
  2. iz `nalogi.findAll()` sestavi `Map<UUID, LocalDate>`: ID vozila → največji `datumOdprtja` (pravilo 4),
  3. za vsako vozilo iz `vozila.findAll()` vzame zadnji nalog; vozilo ostane, če datuma ni ali je
     `isBefore(meja)` (pravili 2 in 3; nalog točno na meji vozilo izloči),
  4. razvrsti s `Comparator.comparing(OpomnikDto::zadnjiNalog, nullsFirst(naturalOrder()))
     .thenComparing(OpomnikDto::registrska)` (pravilo 5),
  5. preslika v `OpomnikDto`.

**Kontroler**: v `VoziloController` nova metoda `@GetMapping("/opomniki")`, ki samo pokliče servis.
Pot `/opomniki` je dobesedna, zato ima prednost pred `/{id}` in se ne poskuša pretvoriti v UUID.

**Varnost**: v `SecurityConfig` pred pravilom `GET /api/**` doda
`.requestMatchers(HttpMethod.GET, "/api/vozila/opomniki").hasRole("VODJA")` (pravilo 6, SK4).
To je edina sprememba `SecurityConfig`, potrjena s specifikacijo.

## Frontend (`frontend/delavnica-web`)

- `core/models.ts`: vmesnik `Opomnik` z enakimi polji kot `OpomnikDto`
  (`telefon` in `zadnjiNalog` sta `string | null`).
- `core/api/vozila.service.ts`: metoda `opomniki()`, ki vrne
  ``httpResource<Opomnik[]>(() => `${this.url}/opomniki`, { defaultValue: [] })``, po vzoru `DeliService.predlog`.
- `features/opomniki/opomniki.ts` in `opomniki.html`: samostojna komponenta `Opomniki` s
  `<app-page-header>` in tabelo v `.panel`. Datum s `DatePipe` v obliki `d. M. yyyy`, pri `null`
  „Ni naloga“; v praznem seznamu vrstica `.empty` s sporočilom iz spec.
- `app.routes.ts`: pot `opomniki` z `canActivate: [vlogaGuard('VODJA')]` in `loadComponent`.
- `app.html`: povezava „Opomniki“ v bloku `@if (auth.jeVodja())`, za povezavo „Poročilo“.

## Testi

| Test | Datoteka | Kriteriji |
|---|---|---|
| vozilo brez naloga je na seznamu, `zadnjiNalog` je `null` | `service/OpomnikServiceTest` | SK1 |
| vozilo z nalogom, starejšim od 12 mesecev, je na seznamu z datumom zadnjega naloga | `OpomnikServiceTest` | SK1, SK2 |
| vozilo s starim in nedavnim nalogom ni na seznamu | `OpomnikServiceTest` | SK3 |
| vozilo z nedavnim obračunanim nalogom ni na seznamu (stanje ni pomembno) | `OpomnikServiceTest` | SK3 |
| nalog na mejni datum vozilo izloči, nalog dan prej ne | `OpomnikServiceTest` | SK5 |
| vrstni red: brez naloga, nato od najstarejšega | `OpomnikServiceTest` | SK6 |
| v DTO so lastnik, e-pošta in telefon | `OpomnikServiceTest` | SK2 |
| brez žetona 401, MEHANIK in STRANKA 403, VODJA 200 s seznamom | `controller/OpomnikApiTest` | SK4 |
| stran prikaže vrstice, datum zadnjega naloga in „Ni naloga“ | `features/opomniki/opomniki.spec.ts` | SK2 |
| prazen seznam pokaže sporočilo iz spec | `opomniki.spec.ts` | SK7 |

Testni podatki v servisnih testih nastanejo s `Podatki.vozilo(...)` in `Podatki.nalog(...)`. Nalogu se
datum nastavi s `setDatumOdprtja`, testi kličejo `opomniki(LocalDate.of(2026, 12, 4))`.
Povezava v meniju in preusmeritev za mehanika in stranko (del SK4) temeljita na obstoječem, že
testiranem `vlogaGuard` in bloku `jeVodja()`. Preverita se ročno v brskalniku.

## Uporaba skillov

- **`nova-api-tocka`** za backend: DTO, servis, kontroler, pravilo v `SecurityConfig`, oba testa iz
  predlog `ServisTest.java.tmpl` in `ApiTest.java.tmpl`, metoda v frontend servisu.
- **`nova-stran`** za frontend: stran, pot, povezava v meniju in test iz predlog `stran.*.tmpl`.

## Preverjanje

1. Backend: `./mvnw -B checkstyle:check test`.
2. Frontend: `npm run lint && npm run test:ci && npm run build`.
3. Ročno: lokalna baza (`DB_NAME=delavnica docker compose up -d db`), backend in `npm start`. Kot
   vodja odpri `/opomniki`, kot mehanik preveri, da povezave ni in da te `/opomniki` preusmeri.
4. PR iz `feature/001-opomnik-za-servis` v `main` (CI teče samo za PR-je v `main`). Stanje cevovoda
   preverim prek GitHub MCP.

## Odločitve in alternative

- **Izračun v Javi namesto agregatne poizvedbe.** Poizvedba
  `select v, max(n.datumOdprtja) ... group by v having ...` bi bila hitrejša pri velikem številu
  nalogov, vendar bi se pravila (meja, vozila brez naloga, razvrstitev) testirala samo z bazo.
  Izračun v servisu je enotsko testiran z Mockitom, kot `NalogService.getAll`, ki prav tako filtrira
  v Javi. Za velikost ene delavnice je to dovolj. Če bo nalogov veliko, se korak 2 zamenja s poizvedbo.
- **Nov servis `OpomnikService`** namesto razširitve `VoziloService`, ki deduje `CrudService` in ima
  en repozitorij. Tako ostanejo konstruktor in obstoječi testi `VoziloService` nespremenjeni.
- **`LocalDate.now()` prek preobremenjene metode** namesto novega zrna `Clock`. To ne zahteva
  spremembe konfiguracije, testi pa so vseeno deterministični.

## Tveganja

- Strežnik (Render) teče v UTC, zato je „danes“ okoli polnoči lahko dan drugačen kot v Sloveniji.
  Pri roku 12 mesecev je to zanemarljivo.
- `findAll()` nalogov se z rastjo baze upočasni (glej alternativo zgoraj).
