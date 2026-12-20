---
name: pregled-skladnosti
description: Pregled skladnosti sprememb iz pull requesta (ali veje, commita) s specifikacijami (docs/specs/), uporabniškimi zgodbami, podatkovnim modelom in arhitekturnimi odločitvami (ADR, docs/adr/). Uporabi po združitvi pull requesta v main, pred odprtjem PR-ja ali ko uporabnik prosi za pregled skladnosti, npr. "preveri PR #6 glede na specifikacijo in ADR-je".
---

# Pregled skladnosti s specifikacijami in ADR-ji

Pregled je samo za branje: kode, dokumentacije in testov ne spreminjaj in ne commitaj. Rezultat je
kratek povzetek v klepetu po obliki iz koraka 5. Popravke samo predlagaj; izvede jih razvijalec ali
agent v ločeni nalogi, ko uporabnik to potrdi.

## 1. Določi spremembe

Glede na to, kaj je podano:

- **Združen PR (številka N)**: poišči merge commit in primerjaj z njegovim prvim staršem.
  ```bash
  git fetch origin main                                  # če lokalni main ni posodobljen
  m=$(git log origin/main --merges --format=%H --grep "#N " -1)
  git diff --stat "$m^1" "$m" && git diff "$m^1" "$m"
  git log --format="%h %s" "$m^1..$m^2"                  # commiti PR-ja (veja, UZ-xx, spec)
  ```
  Če PR ni bil združen z merge commitom (squash), poišči commit z `(#N)` v sporočilu. Opis PR-ja in
  seznam datotek dobiš tudi prek GitHub MCP (`pull_request_read`, `get`, `get_files`).
- **Zadnja združitev v main**: `m=$(git log origin/main --merges --format=%H -1)`, nato kot zgoraj.
- **Veja pred PR-jem**: `git diff --stat main...HEAD` in `git diff main...HEAD`.

Spremenjene datoteke razvrsti: backend (`controller`, `service`, `model`, `dto`, `config`), frontend
(`features`, `core`), testi, dokumentacija, CI in nastavitve agenta. Generiranih datotek
(`package-lock.json`) ne pregleduj vrstico za vrstico.

## 2. Poišči dokumentacijo, s katero primerjaš

| Vir | Kdaj | Kaj preveriš |
|---|---|---|
| `docs/specs/NNN-*/spec.md` | spremembe funkcionalnosti | Obseg, Pravila, Vmesnik API, Uporabniški vmesnik, sprejemni kriteriji SK1… |
| `docs/specs/NNN-*/plan.md`, `tasks.md` | ista specifikacija | načrtovane datoteke, pravice, testi; stanje nalog |
| `docs/05-uporabniske-zgodbe.md` | vedno, ko je navedena zgodba `UZ-xx` | sprejemni kriteriji zgodbe |
| `docs/03-podatkovni-model.md` | spremembe v `model/` ali `dto/` | entitete, polja, relacije, stanja |
| `docs/adr/NNNN-*.md` | vedno | ali sprememba nasprotuje sprejeti odločitvi ali uvaja novo brez ADR |
| `AGENTS.md` | vedno | konvencije in datoteke, ki se ne spreminjajo brez potrditve |

Specifikacijo poveži prek imena veje (`feature/002-...`), naslova ali opisa PR-ja, oznake `UZ-xx` v
commitih ali vsebine sprememb. Če spremembe ne pripadajo nobeni specifikaciji ali zgodbi, to zapiši.

Teme ADR-jev (preberi celoten ADR, ko se ga sprememba dotika):

| ADR | Odločitev | Tipično odstopanje |
|---|---|---|
| 0001 | ločen Angular frontend in Spring Boot REST API; poslovna pravila in varnost samo na strežniku | pravilo (stanje, zaloga, obračun) ali preverjanje pravic samo v frontendu |
| 0002 | Spring Boot: Web, Data JPA, Security, springdoc | drugo ogrodje ali knjižnica namesto teh (npr. ročni JDBC) |
| 0003 | CockroachDB prek gonilnika PostgreSQL, brez posebnosti v kodi | SQL ali funkcija, vezana na eno bazo ali je CockroachDB ne podpira |
| 0004 | UUID iz `BaseEntity` (`GenerationType.UUID`) | entiteta brez `BaseEntity`, številčni ali zaporedni ID |
| 0005 | Hibernate `ddl-auto=update`, brez migracij (začasno) | ročne migracije ali SQL skripte brez novega ADR; preimenovanje ali brisanje stolpca, ki ga Hibernate ne izvede |
| 0006 | en JWT z ID-jem in vlogo, gesla v BCrypt, brez sej | seje, osveževalni žetoni, geslo brez BCrypt |
| 0007 | baza in backend v Dockerju (`docker-compose.yml`), frontend z `ng serve` | drugačen lokalni zagon ali namestitev brez novega ADR |

## 3. Preveri

Za vsak vir iz koraka 2:

1. **Sprejemni kriteriji**: za vsak SKn ali kriterij zgodbe poišči kodo, ki ga izpolni, in test, ki
   ga preverja (ime testa). Kriterij brez kode je odstopanje, kriterij brez testa delno odstopanje.
2. **Pravila in API**: poti, metode, telesa, statusne kode in sporočila napak primerjaj s
   specifikacijo; pravice primerjaj s `SecurityConfig` in omejitvami v servisu.
3. **Podatkovni model**: nova ali spremenjena polja morajo biti v `docs/03-podatkovni-model.md`.
4. **ADR-ji**: sprememba ne sme nasprotovati sprejetemu ADR-ju. Nova arhitekturna ali tehnološka
   odločitev (knjižnica, storitev, način avtentikacije, baza) brez novega ADR-ja je odstopanje.
5. **Obseg**: spremembe, ki jih specifikacija ne omenja ali jih izrecno izključuje („Izven obsega“).
6. **Dokumentacija**: stanje v `spec.md` in naloge v `tasks.md` ustrezajo temu, kar je narejeno.

Vsako ugotovitev podpri z dokazom: pot in vrstica v kodi (`pot/Datoteka.java:42`, vrstica iz
`git diff` ali `grep -n`) ter oznaka zahteve (npr. `spec 002 SK5`, `UZ-20 kriterij 3`, `ADR 0005`).
Ne ugibaj: kar ni zapisano ali je zapisano dvoumno, ni odstopanje, ampak nejasnost (korak 4).

## 4. Razvrsti ugotovitve

- **Odstopanje**: koda nasprotuje zapisani zahtevi ali ADR-ju, ali zahteva ni izpolnjena.
- **Delno**: zahteva je izpolnjena, manjka pa test ali posodobljena dokumentacija.
- **Ni mogoče presoditi**: dokumentacija o tem molči, je nejasna ali si nasprotuje. Napiši, kaj
  manjka, in predlagaj dopolnitev dokumentacije.
- **Skladno**: naštej samo na kratko (kateri kriteriji in ADR-ji so preverjeni).

## 5. Povzetek

Največ ena stran, v slovenščini, po tej obliki:

```markdown
## Pregled skladnosti: PR #N <naslov>

Spremembe: <število> datotek (<merge commit ali razpon>). Primerjano z: spec NNN (SK1–SKn),
UZ-xx, docs/03, ADR 0001–0007, AGENTS.md.
Izid: <a> odstopanj, <b> delnih, <c> nejasnosti.

### Odstopanja
1. **<kratek opis>**
   - Mesto: `pot/Datoteka.java:42`
   - Zahteva: spec NNN SKn / UZ-xx kriterij k / ADR NNNN: "<kratek citat>"
   - Predlagani popravek: <konkretno, kaj spremeniti in kje>

### Delno
(enaka oblika)

### Ni mogoče presoditi
- **<tema>**: <kaj manjka ali je nejasno v dokumentaciji> (`<mesto>`). Predlog: <dopolnitev dokumentacije>.

### Skladno
- <kriteriji, pravila in ADR-ji, ki so izpolnjeni, v eni ali dveh vrsticah>
```

Če ni odstopanj, to jasno napiši v vrstici „Izid“ in razdelke brez vsebine izpusti.

## 6. Issue (samo na zahtevo)

Če uporabnik želi, iz povzetka odpri issue prek GitHub MCP (`issue_write`, zahteva potrditev):
naslov `Neskladnost s specifikacijo: PR #N <naslov>`, telo je povzetek iz koraka 5. Brez
odstopanj in nejasnosti issue ne odpri.
