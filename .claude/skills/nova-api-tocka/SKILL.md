---
name: nova-api-tocka
description: Dodajanje nove ali spremembe obstoječe REST končne točke v backendu (Spring Boot, /api/...) skupaj s pravicami, testi in klicem v frontend servisu. Uporabi, ko naloga zahteva nov endpoint, novo poizvedbo ali poslovno pravilo v backendu, npr. "dodaj API za ...", "backend naj vrne ...", ali ko naloga iz docs/specs/ vsebuje spremembo API-ja.
---

# Nova API končna točka

Postopek za backend v `backend/delavnica-api`. Paket je `si.delavnica.api`, poti so v nadaljevanju
relativne nanj (`controller/`, `service/` ...).

## 1. Določi pogodbo

Iz uporabniške zgodbe (`docs/05-uporabniske-zgodbe.md`) ali specifikacije (`docs/specs/`) zapiši:
metodo in pot, telo zahteve, odgovor, vloge (MEHANIK, STRANKA, VODJA) in napake (400/404/409).

- Pot je v množini in sodi pod obstoječi vir, če se nanaša nanj: `/api/nalogi/{id}/racun`, ne `/api/racunNaloga`.
- Nov vir dobi nov kontroler `<Vir>Controller` z `@RequestMapping("/api/<mnozina>")`.

## 2. Implementacija

1. **DTO** (če odgovor ali zahteva ni kar entiteta): `record` v `dto/`, npr.
   `public record DodajDelDto(UUID delId, @Min(1) int kolicina) {}`.
   V kontrolerju ga sprejmi z `@RequestBody @Valid`. Napaka `@Valid` vrne 400 s privzetim angleškim
   sporočilom Springa (`NapakeHandler` ga ne prevede). Če mora uporabnik videti razlog (npr. prazen
   opis v obrazcu), vnos preveri v servisu z `ResponseStatusException` in slovenskim sporočilom.
2. **Repozitorij**: izpeljana poizvedba (`findByVoziloLastnikId`) ali JPQL z `@Query`.
   Posodobitve z `@Modifying @Transactional`.
3. **Servis**: vsa logika je tu, kontroler samo kliče servis.
   - Napake: `throw new ResponseStatusException(HttpStatus.CONFLICT, "Na zalogi je samo 3 kosov")`.
     Sporočilo je v slovenščini, ker ga frontend pokaže uporabniku.
   - Prijavljeni uporabnik: `Zeton.uporabnikId(jwt)`, `Zeton.vloga(jwt)` (jwt dobi kontroler z
     `@AuthenticationPrincipal Jwt jwt`).
   - Nalogi: dostop vedno prek `NalogDostop` (`vidni(jwt)`, `poisci(id, jwt)`), ki tujim vrne 404.
   - Enostaven CRUD: servis deduje `CrudService<T>` (getAll, getById, ustvari, posodobi, izbrisi).
4. **Kontroler**: metode brez `public`, `@ResponseStatus(HttpStatus.CREATED)` za POST, ki ustvari,
   `NO_CONTENT` za DELETE.
5. **Pravice** v `config/SecurityConfig.java`. Privzeto velja:
   - GET `/api/**` za vse prijavljene (omejitev na lastne podatke naredi servis),
   - POST, PUT in DELETE samo VODJA, razen izrecno naštetih pravil.
   Če nova točka potrebuje drugačno pravilo, predlagaj spremembo in počakaj na potrditev
   uporabnika (AGENTS.md). Ne odpiraj dostopa širše, kot ga zahteva zgodba.
6. **Entitete** (`model/`): nov stolpec ali tabela je sprememba baze (Hibernate `ddl-auto: update`).
   Predlagaj jo in počakaj na potrditev. Po potrditvi dopolni še `docs/03-podatkovni-model.md`
   (opis entitete, povezave in diagram mermaid), da dokumentacija ostane enaka kodi.

## 3. Testi

Predloge imajo oznake `__Ime__`, ki jih zamenjaš (npr. `__Servis__` → `RacunService`). Za vsako točko
napiši oboje:

- **Enotski test servisa** po predlogi [predloge/ServisTest.java.tmpl](predloge/ServisTest.java.tmpl):
  `src/test/java/si/delavnica/api/service/<Servis>Test.java`. Testne entitete in žeton ustvari s
  `Podatki` (`uporabnik`, `vozilo`, `nalog`, `del`, `postavka`, `zeton`). Pokrij uspešen primer in
  vsako napako, ki jo servis vrže. Test `neobstojecZapisVrne404` iz predloge velja za servise z
  iskanjem po ID (`CrudService.getById`, `findById`); pri servisu brez tega ga zamenjaj s testi pravil.
- **API test** po predlogi [predloge/ApiTest.java.tmpl](predloge/ApiTest.java.tmpl):
  `src/test/java/si/delavnica/api/controller/<Vir>ApiTest.java`. Preveri, da točka zavrne
  neprijavljenega (401) in vlogo brez pravic (403) ter vrne pravilen status za dovoljeno vlogo.
  Teče na H2 (profil `test`), zato podatke, ki jih potrebuje, ustvari prek repozitorija v testu.

Imena testov opišejo obnašanje: `izdajRacunZavrneNalogKiNiZakljucen`.

## 4. Frontend

- Tip odgovora dodaj v `frontend/delavnica-web/src/app/core/models.ts`.
- Klic dodaj v servis `core/api/<vir>.service.ts`. Pot je relativna (`${this.url}/${id}/racun`),
  branje seznamov prek `httpResource`, spremembe prek `this.http.post/put/delete`.
- Test servisa ali komponente: glej skill `nova-stran`.

## 5. Preveri

```bash
cd backend/delavnica-api && ./mvnw -B checkstyle:check test
cd frontend/delavnica-web && npm run lint && npm run test:ci   # če si spremenil frontend
```

Ročno lahko točko preizkusiš v Swaggerju (http://localhost:8080/swagger-ui/index.html), ko teče backend.
