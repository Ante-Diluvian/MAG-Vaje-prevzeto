# 002 Zahtevek za servis: specifikacija

| | |
|---|---|
| Zgodba | [UZ-20 Zahtevek za servis](../../05-uporabniske-zgodbe.md#uz-20-zahtevek-za-servis) |
| Funkcionalnost | F14 iz [02-funkcionalnosti-in-obseg.md](../../02-funkcionalnosti-in-obseg.md) |
| Vloga | Stranka (odda), Vodja (pretvori v nalog) |
| Stanje | implementirano (veja `feature/002-zahtevek-za-servis`) |

## Problem

Stranka danes ne more sama sporočiti, da njeno vozilo potrebuje servis. Pokliče delavnico, vodja pa
nalog odpre ročno. Ko vodja stranko opomni na servis ([001](../001-opomnik-za-servis/spec.md)), stranka
v aplikaciji nima kam odgovoriti.

> Kot stranka želim oddati zahtevek za servis svojega vozila, da vodja zanj odpre delovni nalog.

## Obseg

V obsegu:
- nova entiteta `Zahtevek` in tabela `zahtevek` v bazi,
- API za oddajo zahtevka (stranka), seznam zahtevkov (stranka in vodja) in pretvorbo v nalog (vodja),
- nova stran „Zahtevki“ za stranko in vodjo.

Izven obsega:
- preklic ali urejanje zahtevka s strani stranke in zavrnitev s strani vodje,
- želeni termin, obvestila stranki (e-pošta),
- dostop mehanika do zahtevkov (mehanik dobi nalog, ko ga vodja ustvari).

## Pravila

1. Zahtevek ima vozilo, opis težave, stanje (`ODDAN` | `PRETVORJEN`), datum oddaje in, ko je
   pretvorjen, povezavo na nastali delovni nalog.
2. **Oddaja**: samo stranka in samo za svoje vozilo. Opis ne sme biti prazen ali samo presledki.
   Nov zahtevek dobi stanje `ODDAN` in današnji datum. Tuje ali neobstoječe vozilo vrne 404, prazen
   opis 400; v obeh primerih zahtevek ne nastane.
3. **Seznam**: vodja vidi vse zahtevke, stranka samo zahtevke za svoja vozila, mehanik nobenega (403).
   Vrstni red: najprej `ODDAN`, nato `PRETVORJEN`, znotraj stanja od najnovejšega datuma oddaje.
4. **Pretvorba**: samo vodja, za zahtevek v stanju `ODDAN`, z izbranim mehanikom. Nastane delovni
   nalog z vozilom in opisom iz zahtevka, izbranim mehanikom, stanjem `ODPRT` in današnjim datumom
   odprtja (enako kot pri ročnem odpiranju naloga). Zahtevek dobi stanje `PRETVORJEN` in povezavo na nalog.
5. Pretvorba že pretvorjenega zahtevka vrne 409, neobstoječega 404, z uporabnikom, ki ni mehanik, pa 400.
   V vseh primerih nalog ne nastane in zahtevek ostane nespremenjen.

## Vmesnik API

| Metoda in pot | Vloga | Telo | Odgovor |
|---|---|---|---|
| `GET /api/zahtevki` | STRANKA, VODJA | — | 200, seznam zahtevkov |
| `POST /api/zahtevki` | STRANKA | `{ "voziloId": "uuid", "opis": "Cvili pri zaviranju" }` | 201, nov zahtevek |
| `POST /api/zahtevki/{id}/nalog` | VODJA | `{ "mehanikId": "uuid" }` | 201, posodobljen zahtevek |

Zahtevek v odgovoru:

```json
{
  "id": "uuid",
  "voziloId": "uuid",
  "registrska": "LJ 12-345",
  "vozilo": "Škoda Octavia",
  "stranka": "Janez Novak",
  "opis": "Cvili pri zaviranju",
  "stanje": "ODDAN",
  "datumOddaje": "2026-12-04",
  "nalogId": null
}
```

Napake: 400 neveljaven vnos ali uporabnik ni mehanik, 401 brez žetona, 403 napačna vloga,
404 vozilo ali zahtevek ne obstaja (ali je tuj), 409 zahtevek je že pretvorjen. Sporočila so v slovenščini.

## Uporabniški vmesnik

- Nova stran na poti `/zahtevki` z naslovom „Zahtevki za servis“. Povezava „Zahtevki“ v meniju je
  vidna stranki in vodji, mehaniku ne; mehanik, ki ročno odpre `/zahtevki`, je preusmerjen.
- **Stranka**: gumb „Nov zahtevek“ odpre okno z izbiro med njenimi vozili in poljem za opis težave.
  Gumb „Shrani“ je onemogočen, dokler polji nista izpolnjeni. Tabela prikaže njene zahtevke: datum
  oddaje, vozilo (registrska, znamka in model), opis in stanje.
- **Vodja**: tabela vseh zahtevkov z dodatnim stolpcem Stranka. Pri zahtevku v stanju `ODDAN` je
  gumb „Ustvari nalog“, ki odpre okno z izbiro mehanika. Po pretvorbi se stanje v tabeli spremeni v
  „Pretvorjen“, gumb izgine, nalog pa je na strani *Delovni nalogi*.
- Stanje se prikaže z besedilom „Oddan“ ali „Pretvorjen“. Prazen seznam: „Ni zahtevkov.“
- Napake strežnika (npr. 409) se prikažejo kot pri drugih obrazcih.

## Sprejemni kriteriji

| # | Kriterij | Iz UZ-20 |
|---|---|---|
| SK1 | Stranka odda zahtevek za svoje vozilo z opisom; zahtevek ima stanje `ODDAN` in današnji datum in je na njenem seznamu. | 1 |
| SK2 | Prazen opis vrne 400, tuje ali neobstoječe vozilo 404; zahtevek ne nastane. | 1 |
| SK3 | Vodja vidi vse zahtevke, stranka samo svoje. Mehanik pri klicu seznama dobi 403. | 2 |
| SK4 | Vodja iz zahtevka `ODDAN` ustvari nalog z izbranim mehanikom: nalog ima vozilo in opis zahtevka, stanje `ODPRT` in današnji datum; zahtevek je `PRETVORJEN` in povezan z nalogom. | 3 |
| SK5 | Pretvorba že pretvorjenega zahtevka vrne 409; drug nalog ne nastane. | 4 |
| SK6 | Pretvorba z uporabnikom, ki ni mehanik, vrne 400, neobstoječega zahtevka 404; zahtevek ostane `ODDAN`. | — |
| SK7 | Pravice: oddaja samo STRANKA, pretvorba samo VODJA (drugače 403), brez žetona 401. | 2 |
| SK8 | Stran: stranka in vodja vidita povezavo in tabelo po opisu zgoraj, mehanik povezave ne vidi in je s `/zahtevki` preusmerjen; prazen seznam pokaže „Ni zahtevkov.“ | — |

## Omejitve in nefunkcionalne zahteve

- **Sprememba baze**: nova entiteta v `model/` in s tem nova tabela `zahtevek` (stolpci `id`,
  `vozilo_id`, `opis`, `stanje`, `datum_oddaje`, `nalog_id`). Hibernate jo ustvari sam (ADR 0005),
  tudi v produkcijski bazi ob naslednjem deployu. Obstoječe tabele se ne spremenijo.
- **Sprememba `SecurityConfig`**: pravila za `GET` (STRANKA, VODJA) in `POST /api/zahtevki` (STRANKA);
  pretvorba ostane pod obstoječim privzetim pravilom za VODJO.
- S potrditvijo te specifikacije uporabnik potrdi obe spremembi.
- `docs/03-podatkovni-model.md` se dopolni z novo entiteto, povezavama in diagramom.
- Testi: enotski testi servisa za pravila 2–5, API testi za pravice in kode napak, test strani
  v frontendu (prikaz za stranko in vodjo, gumb samo pri `ODDAN`, prazen seznam).
- Lint in testi backenda in frontenda morajo uspeti lokalno in v CI.
