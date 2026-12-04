# 002 Zahtevek za servis: tehnični načrt

Načrt za [spec.md](spec.md). Pripravil ga je agent (Claude Code), pregleda in potrdi ga uporabnik.

## Pregled rešitve

```
Zahtevki (stran /zahtevki, STRANKA in VODJA)
  └─ ZahtevkiService (CrudService)        GET/POST /api/zahtevki, POST /api/zahtevki/{id}/nalog
       └─ ZahtevekController               SecurityConfig: GET STRANKA+VODJA, POST STRANKA, pretvorba VODJA
            └─ ZahtevekService
                 ├─ ZahtevekRepository      nova tabela zahtevek
                 ├─ VoziloRepository        lastništvo vozila pri oddaji
                 └─ NalogService.ustvari()  obstoječe odpiranje naloga (preverjanje mehanika, stanje ODPRT)
```

## Backend (`backend/delavnica-api`)

**Entiteta** `model/Zahtevek.java` (`@Entity @Getter @Setter`, deduje `BaseEntity`):

```java
public enum Stanje { ODDAN, PRETVORJEN }
@NotNull @ManyToOne private Vozilo vozilo;
@NotBlank private String opis;
@Enumerated(EnumType.STRING) private Stanje stanje = Stanje.ODDAN;
private LocalDate datumOddaje = LocalDate.now();
@OneToOne private DelovniNalog nalog;   // null, dokler zahtevek ni pretvorjen
```

Hibernate ustvari tabelo `zahtevek` s stolpci iz spec (in `created_at`, `updated_at` iz `BaseEntity`).

**Repozitorij** `repository/ZahtevekRepository.java`: `List<Zahtevek> findByVoziloLastnikId(UUID lastnikId)`.

**DTO-ji** v `dto/`:
- `ZahtevekDto(UUID id, UUID voziloId, String registrska, String vozilo, String stranka, String opis,
  Zahtevek.Stanje stanje, LocalDate datumOddaje, UUID nalogId)` za odgovore,
- `NovZahtevekDto(UUID voziloId, String opis)` za oddajo,
- `PretvorbaDto(UUID mehanikId)` za pretvorbo.

Vnos se preveri v servisu (ne z `@Valid`), ker obstoječi `NapakeHandler` napak validacije ne prevede
in bi frontend dobil privzeto angleško sporočilo Springa.

**Servis** `service/ZahtevekService.java` (`@Service`, `@RequiredArgsConstructor`):
- `getAll(Jwt jwt)`: vodja `findAll()`, stranka `findByVoziloLastnikId(Zeton.uporabnikId(jwt))`.
  Razvrsti po `stanje` (`ODDAN` pred `PRETVORJEN`), nato po `datumOddaje` padajoče (pravilo 3).
- `oddaj(NovZahtevekDto, Jwt)`: brez vozila 400 „Izberi vozilo“; prazen ali presledki 400
  „Opis težave ne sme biti prazen“; vozilo poišče z `findById` in ga obdrži samo, če je lastnik
  prijavljeni uporabnik, sicer 404 „Vozilo ne obstaja“. Shrani zahtevek z obrezanim opisom (pravilo 2).
- `pretvori(UUID id, PretvorbaDto, Jwt)` z `@Transactional`: neobstoječ zahtevek 404, stanje
  `PRETVORJEN` 409 „Zahtevek je že pretvorjen v nalog“, brez mehanika 400 „Izberi mehanika“. Nato
  sestavi `DelovniNalog` (vozilo in opis iz zahtevka, mehanik z ID) in pokliče `NalogService.ustvari`,
  ki že vrne 400, če uporabnik ni mehanik, in nastavi `ODPRT` ter današnji datum. Šele po uspehu
  nastavi zahtevku `PRETVORJEN` in `nalog` (pravili 4 in 5).
- Pretvorba v `ZahtevekDto` (stranka = ime in priimek lastnika vozila).

**Kontroler** `controller/ZahtevekController.java` z `@RequestMapping("/api/zahtevki")`:
`GET` (seznam), `POST` (`CREATED`, oddaja), `POST /{id}/nalog` (`CREATED`, pretvorba). Samo kliče servis.

**Varnost** (`SecurityConfig`), pred pravilom `GET /api/**` oziroma `anyRequest`:

```java
.requestMatchers(HttpMethod.GET, "/api/zahtevki").hasAnyRole("STRANKA", "VODJA")
.requestMatchers(HttpMethod.POST, "/api/zahtevki").hasRole("STRANKA")
```

`POST /api/zahtevki/{id}/nalog` ostane pod `anyRequest().hasRole("VODJA")`.

**Dokumentacija**: `docs/03-podatkovni-model.md` dobi entiteto Zahtevek, povezavi
(Vozilo 1 : N Zahtevek, Zahtevek 0..1 : 1 DelovniNalog) in tabelo v diagramu.

## Frontend (`frontend/delavnica-web`)

- `core/models.ts`: `StanjeZahtevka = 'ODDAN' | 'PRETVORJEN'` in vmesnik `Zahtevek` (polja iz `ZahtevekDto`).
- `core/api/zahtevki.service.ts`: `ZahtevkiService extends CrudService<Zahtevek>` z `url = '/api/zahtevki'`;
  oddaja je podedovani `ustvari(...)`, nova metoda `pretvori(id, mehanikId)` pošlje
  `POST ${url}/${id}/nalog` s telesom `{ mehanikId }`.
- `features/zahtevki/zahtevki.ts` in `zahtevki.html`:
  - `zahtevki = api.seznam()`, `jeVodja` iz `AuthService`, `jeStranka = vloga() === 'STRANKA'`.
  - Stranka: `VozilaService.seznam(jeStranka)` (backend stranki vrne samo njena vozila) za spustni
    seznam; signal form `{ voziloId, opis }` z `required` na obeh poljih; gumb „Nov zahtevek“ odpre
    `odpriObrazec` in po uspehu pokliče `zahtevki.reload()`.
  - Vodja: mehaniki iz `UporabnikiService.seznam(jeVodja)`; obrazec `{ mehanikId }`; gumb
    „Ustvari nalog“ samo pri `stanje === 'ODDAN'`, po uspehu `reload()`.
  - Tabela: Datum (`d. M. yyyy`), Vozilo (`.plate` in znamka z modelom), Stranka (samo vodja), Opis,
    Stanje („Oddan“/„Pretvorjen“ iz preslikave v komponenti), akcije (samo vodja); prazen seznam
    „Ni zahtevkov.“
- `app.routes.ts`: pot `zahtevki` z `vlogaGuard('STRANKA', 'VODJA')`.
- `app.html`: povezava „Zahtevki“ za „Računi“ v novem bloku `@if (vloga !== 'MEHANIK')`.

`StatusBadge` ostane nespremenjen, ker sprejema samo stanja naloga.

## Testi

| Test | Datoteka | Kriteriji |
|---|---|---|
| stranka odda zahtevek za svoje vozilo: `ODDAN`, današnji datum, obrezan opis, shranjen | `service/ZahtevekServiceTest` | SK1 |
| prazen opis in manjkajoče vozilo vrneta 400, tuje in neobstoječe vozilo 404, nič se ne shrani | `ZahtevekServiceTest` | SK2 |
| vodja dobi vse, stranka samo svoje (klic `findByVoziloLastnikId`); vrstni red po pravilu 3 | `ZahtevekServiceTest` | SK3 |
| pretvorba pokliče `NalogService.ustvari` z vozilom, opisom in mehanikom ter označi zahtevek | `ZahtevekServiceTest` | SK4 |
| pretvorba pretvorjenega 409, neobstoječega 404, brez mehanika 400; nalog se ne ustvari | `ZahtevekServiceTest` | SK5, SK6 |
| napaka iz `NalogService.ustvari` (ni mehanik) pusti zahtevek `ODDAN` | `ZahtevekServiceTest` | SK6 |
| brez žetona 401; mehanik GET 403; vodja POST oddaje 403; stranka in mehanik pretvorba 403 | `controller/ZahtevekApiTest` | SK3, SK7 |
| celoten potek na H2: stranka odda (201), vodja vidi in pretvori (201, nalog `ODPRT`), druga pretvorba 409 | `ZahtevekApiTest` | SK1, SK4, SK5 |
| `pretvori` pošlje `POST /api/zahtevki/{id}/nalog` z `{ mehanikId }` | `core/api/zahtevki.service.spec.ts` | SK4 |
| stranka: tabela brez stolpca Stranka, gumb „Nov zahtevek“, brez „Ustvari nalog“ | `features/zahtevki/zahtevki.spec.ts` | SK8 |
| vodja: stolpec Stranka, „Ustvari nalog“ samo pri `ODDAN` | `zahtevki.spec.ts` | SK8 |
| prazen seznam pokaže „Ni zahtevkov.“ | `zahtevki.spec.ts` | SK8 |

Potek na H2 v API testu uporabi repozitorije za pripravo stranke, mehanika in vozila, žeton pa nastavi
s pravim `subject` (ID stranke), da servis prepozna lastnika. Tako se preverijo tudi preslikava nove
entitete, `@OneToOne` na nalog in pravila v `SecurityConfig`.

## Uporaba skillov

- **`nova-api-tocka`** za backend: entiteta (po potrditvi v spec), repozitorij, DTO-ji, servis,
  kontroler, pravila v `SecurityConfig`, oba testa iz predlog, frontend servis.
- **`nova-stran`** za frontend: stran z obrazcema v oknu, pot, meni in test iz predloge.

## Dopolnitve skillov (predlog, potrebna potrditev)

Pri 001 in med pisanjem tega načrta so se pokazale tri vrzeli v skillih. Popravil bi jih v tej veji
in jih navedel v PR:

1. `nova-api-tocka`, korak „Entitete“: ob novi entiteti ali stolpcu dopolni še
   `docs/03-podatkovni-model.md`. Skill to zdaj omeni samo za branje, zato bi agent dokumentacijo izpustil.
2. `nova-api-tocka`, korak „Testi“: predloga `ServisTest` predpostavlja `CrudService.getById`; za
   servis brez iskanja po ID naj se test 404 zamenja s testi pravil (pri 001 je bil odstranjen).
   Dodati še opombo, da `@Valid` vrne angleško sporočilo, zato naj se vnos za uporabnika preveri v servisu.
3. `nova-stran`, korak „Pot“: Prettier vrstico poti iz primera razbije na več vrstic (in ob prvem
   urejanju preoblikuje cel `app.routes.ts`), zato naj bo primer že v obliki, kot jo pusti Prettier.

## Preverjanje

1. Backend: `./mvnw -B checkstyle:check test`.
2. Frontend: `npm run lint && npm run test:ci && npm run build`.
3. Ročno (Docker mora teči): kot stranka oddaj zahtevek, kot vodja ga pretvori v nalog in preveri, da je
   nalog na *Delovni nalogi*; kot mehanik preveri, da povezave ni.
4. PR iz `feature/002-zahtevek-za-servis` v `main`, cevovod prek GitHub MCP.

## Odločitve in alternative

- **Ponovna uporaba `NalogService.ustvari`** namesto lastnega ustvarjanja naloga: pravila za nov nalog
  (samo mehanik, stanje `ODPRT`, datum) ostanejo na enem mestu.
- **Preverjanje vnosa v servisu** namesto `@Valid` (glej zgoraj); alternativa bi bila razširitev
  `NapakeHandler`, kar bi spremenilo obnašanje obstoječih endpointov.
- **Stanje kot besedilo** namesto razširitve `StatusBadge`: zahtevek ima samo dve stanji, deljena
  komponenta in njeni testi ostanejo nespremenjeni.
- **Ime `Zahtevek`** sledi spec. V `config/` že obstaja `ZahtevekLogFilter`, kjer „zahtevek“ pomeni
  zahtevo HTTP; razreda sta v različnih paketih in se ne prekrivata.

## Tveganja

- Ob deployu Hibernate v produkcijski bazi ustvari tabelo `zahtevek`. Sprememba je samo dodajanje;
  obstoječi podatki se ne spremenijo.
- Pretvorba in označitev zahtevka sta v eni transakciji; če `NalogService.ustvari` vrže napako, se
  zahtevek ne spremeni.
