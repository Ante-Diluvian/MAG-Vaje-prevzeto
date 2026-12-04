# 001 Opomnik za servis: specifikacija

| | |
|---|---|
| Zgodba | [UZ-19 Opomnik za servis](../../05-uporabniske-zgodbe.md#uz-19-opomnik-za-servis) |
| Funkcionalnost | F10 (opomnik za servis) iz [02-funkcionalnosti-in-obseg.md](../../02-funkcionalnosti-in-obseg.md) |
| Vloga | Vodja |
| Stanje | implementirano (veja `feature/001-opomnik-za-servis`) |

## Problem

Delavnica ima evidenco vozil in nalogov, nima pa pregleda nad vozili, ki že dolgo niso bila na
servisu. Vodja zato ne ve, katere stranke bi bilo smiselno poklicati in jih povabiti na servis.

> Kot vodja želim videti vozila, ki že več kot 12 mesecev niso imela naloga, da stranke opomnim na servis.

## Obseg

V obsegu:
- izračun seznama vozil za opomnik v backendu in nov API, dostopen samo vodji,
- nova stran „Opomnik za servis“ v frontendu s povezavo v meniju za vodjo,
- podatki, ki jih vodja potrebuje za klic stranke: lastnik, e-pošta, telefon in datum zadnjega naloga.

Izven obsega:
- pošiljanje obvestil (e-pošta, SMS) in označevanje, da je bila stranka že opomnjena,
- nastavljiv rok (12 mesecev je fiksen),
- celotna zgodovina servisov posameznega vozila (drugi del F10).

## Pravila

1. **Mejni datum** je današnji datum strežnika minus 12 koledarskih mesecev (npr. 4. 12. 2026 → 4. 12. 2025).
2. **Nedaven nalog** je nalog, katerega `datum_odprtja` je enak mejnemu datumu ali kasnejši.
   Stanje naloga ni pomembno: tudi odprt ali obračunan nalog šteje.
3. Vozilo je na seznamu, če **nima nobenega nedavnega naloga**. To vključuje vozila, ki nimajo
   nobenega naloga.
4. **Zadnji nalog** vozila je največji `datum_odprtja` med vsemi njegovimi nalogi; če naloga ni, je prazen.
5. **Razvrstitev**: najprej vozila brez naloga (po registrski številki), nato po datumu zadnjega
   naloga naraščajoče, torej najprej vozila, ki so najdlje brez servisa.
6. Seznam lahko pokliče **samo vodja**.

## Vmesnik API

`GET /api/vozila/opomniki` vrne seznam vozil po zgornjih pravilih:

```json
[
  {
    "voziloId": "uuid",
    "registrska": "LJ 12-345",
    "znamka": "Škoda",
    "model": "Octavia",
    "lastnik": "Janez Novak",
    "email": "janez@example.com",
    "telefon": "041 123 456",
    "zadnjiNalog": "2025-03-14"
  }
]
```

`zadnjiNalog` je `null`, če vozilo nima naloga, `telefon` je `null`, če ga lastnik nima.
Odgovori: 200 za vodjo, 401 brez žetona, 403 za mehanika in stranko.

## Uporabniški vmesnik

- Nova stran na poti `/opomniki` z naslovom „Opomnik za servis“ in podnaslovom
  „Vozila brez naloga v zadnjih 12 mesecih“.
- V meniju je povezava „Opomniki“ samo za vodjo. Mehanik ali stranka, ki ročno odpre `/opomniki`,
  je preusmerjen kot pri drugih straneh samo za vodjo.
- Tabela ima stolpce: Registrska, Vozilo (znamka in model), Lastnik, Kontakt (e-pošta in telefon),
  Zadnji nalog (datum v obliki `d. M. yyyy` ali „Ni naloga“).
- Če je seznam prazen, tabela pokaže „Vsa vozila so imela nalog v zadnjih 12 mesecih.“
- Videz sledi obstoječim stranem (glava strani, panel s tabelo, globalni razredi iz `styles.scss`).

## Sprejemni kriteriji

| # | Kriterij | Iz UZ-19 |
|---|---|---|
| SK1 | Seznam vsebuje vozila, ki v zadnjih 12 mesecih niso imela naloga, vključno z vozili brez naloga. | 1 |
| SK2 | Vsaka vrstica prikazuje registrsko številko, znamko, model in lastnika, poleg tega še kontakt in datum zadnjega naloga oziroma „Ni naloga“. | 2 |
| SK3 | Vozilo z nalogom, mlajšim od 12 mesecev, ni na seznamu, tudi če ima še starejše naloge in ne glede na stanje naloga. | 3 |
| SK4 | Mehanik in stranka dobita pri klicu API-ja 403, brez žetona 401. Povezave v meniju ne vidita, pot `/opomniki` ju preusmeri. | 4 |
| SK5 | Meja: vozilo z nalogom, odprtim točno na mejni datum, ni na seznamu; vozilo, katerega zadnji nalog je bil odprt dan pred mejnim datumom, je. | — |
| SK6 | Vrstni red: najprej vozila brez naloga, nato po datumu zadnjega naloga od najstarejšega. | — |
| SK7 | Pri praznem seznamu stran pokaže „Vsa vozila so imela nalog v zadnjih 12 mesecih.“ | — |

## Omejitve in nefunkcionalne zahteve

- Brez sprememb entitet v `model/` in sheme baze: seznam se izračuna iz obstoječih podatkov
  (`vozilo`, `delovni_nalog.datum_odprtja`).
- Potrebna je ena sprememba `SecurityConfig`: pravilo, da `GET /api/vozila/opomniki` sme klicati samo
  `VODJA`. S potrditvijo te specifikacije uporabnik potrdi tudi to spremembo.
- Testi: enotski testi servisa za pravila 1–5 (vključno z mejo), API test za 200/401/403, test strani
  v frontendu (prikaz vrstic, „Ni naloga“, prazen seznam).
- Lint in testi backenda in frontenda morajo uspeti lokalno in v CI.
