# MCP strežnik Mehanične delavnice

Strežnik [MCP](https://modelcontextprotocol.io) `delavnica` omogoča kodirnemu agentu (npr. Claude Code),
da aplikacijo **uporablja**: bere naloge, opomnike, zahtevke in zalogo ter pretvarja zahtevke v naloge
in naroča dele. Napisan je v TypeScriptu z uradnim SDK-jem
[`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol/typescript-sdk), sheme in
validacija vhoda so v [zod](https://zod.dev).

```
Claude Code ──stdio──▶ mcp-server (node src/index.ts) ──HTTP + JWT──▶ backend /api/... ──▶ CockroachDB
```

Strežnik teče lokalno (transport stdio; zažene ga agent iz [`.mcp.json`](../.mcp.json)) in kliče
obstoječi REST API backenda, lokalnega ali nameščenega na Renderju. Backend zanj ni spremenjen.

## Poverilnice

Strežnik se v backend prijavi z **ločenim uporabniškim računom agenta** prek obstoječe
`POST /api/prijava`. Račun ima vlogo `VODJA`, ker orodja berejo podatke vseh strank in pretvarjajo
zahtevke. Žeton JWT hrani samo v pomnilniku in se ob poteku (401) sam ponovno prijavi.

| Spremenljivka | Pomen | Privzeto |
|---|---|---|
| `DELAVNICA_API_URL` | URL backenda | `http://localhost:8080` |
| `DELAVNICA_AGENT_EMAIL` | e-pošta računa agenta | — (obvezno) |
| `DELAVNICA_AGENT_GESLO` | geslo računa agenta | — (obvezno) |

Strežnik jih bere samo iz okoljskih spremenljivk. Lahko so v okolju ali v datoteki `mcp-server/.env`,
ki jo Node naloži z `--env-file-if-exists`. Spremenljivke iz okolja imajo prednost pred datoteko. `.env`
je v `.gitignore`, agentu pa je branje `.env` prepovedano v `.claude/settings.json`. Če poverilnic ni,
se strežnik vseeno zažene, vsako orodje pa vrne napako z navodilom.

## Zagon

1. Node 24 ali novejši (TypeScript teče neposredno, brez prevajanja) in odvisnosti:
   ```bash
   cd mcp-server && npm ci
   ```
2. Račun agenta: v aplikaciji kot vodja na strani *Uporabniki* dodaj uporabnika, npr.
   `agent@delavnica.si`, z vlogo `VODJA` in močnim geslom. Za produkcijo ga ustvari v nameščeni
   aplikaciji, za lokalni razvoj v lokalni.
3. Ustvari `mcp-server/.env` (ali nastavi spremenljivke v okolju):
   ```
   DELAVNICA_API_URL=http://localhost:8080
   DELAVNICA_AGENT_EMAIL=agent@delavnica.si
   DELAVNICA_AGENT_GESLO=...
   ```
   Za nameščen backend: `DELAVNICA_API_URL=https://delavnica-api-latest.onrender.com` (prvi klic po
   mirovanju traja minuto ali dve, ker brezplačna instanca zaspi).
4. Claude Code strežnik zažene sam iz `.mcp.json` v korenu repozitorija (strežnik je odobren v
   `enabledMcpjsonServers`). Po spremembi `.mcp.json` ali `.env` začni novo sejo; v seji `/mcp`
   pokaže, ali je `delavnica` povezan.
5. Ročni zagon (za preverjanje ali drug odjemalec MCP): `npm start`. Strežnik bere protokol s stdin
   in piše na stdout, sporočila za človeka na stderr. Za interaktivno preizkušanje:
   `npx @modelcontextprotocol/inspector node --env-file-if-exists=.env src/index.ts`.

Preverjanje kode:

```bash
npm run lint    # tsc (strog način) + Prettier
npm test        # Vitest: odjemalec API s ponarejenim fetch, strežnik s pravim odjemalcem MCP v pomnilniku
```

## Orodja

Vsako orodje ima opis za agenta in shemo zod. Neveljaven vhod (npr. ID, ki ni UUID, ali količina 0)
SDK zavrne z `isError` še pred klicem backenda. Napake backenda (400, 404, 409) vrne kot `isError`
s slovenskim sporočilom iz servisa.

| Orodje | Vrsta | Argumenti | Kaj naredi | Backend |
|---|---|---|---|---|
| `seznam_nalogov` | branje | `stanje?`, `registrska?` (1–20 znakov), `strankaId?` (UUID) | delovni nalogi s filtri | `GET /api/nalogi` |
| `opomniki_za_servis` | branje | — | vozila brez naloga v zadnjih 12 mesecih s kontaktom lastnika (UZ-19) | `GET /api/vozila/opomniki` |
| `seznam_zahtevkov` | branje | `stanje?` (`ODDAN`, `PRETVORJEN`) | zahtevki strank za servis (UZ-20) | `GET /api/zahtevki` |
| `seznam_mehanikov` | branje | — | mehaniki in število njihovih nalogov v stanju `ODPRT` ali `V_DELU` | `GET /api/uporabniki`, `GET /api/nalogi` |
| `predlog_narocila` | branje | — | deli pod minimalno zalogo z manjkajočo količino | `GET /api/deli/predlog-narocila` |
| `pretvori_zahtevek_v_nalog` | **pisanje** | `zahtevekId` (UUID), `mehanikId` (UUID) | iz oddanega zahtevka ustvari nalog in ga dodeli mehaniku | `POST /api/zahtevki/{id}/nalog` |
| `naroci_del` | **pisanje** | `delId` (UUID), `kolicina` (1–1000) | naroči del, zaloga se poveča | `POST /api/deli/{id}/narocilo` |

Orodja za branje imajo oznako `readOnlyHint`, orodji za pisanje pa `readOnlyHint: false` in
`idempotentHint: false`. V `.claude/settings.json` sta orodji za pisanje v `ask`, zato Claude Code pred
vsakim klicem vpraša uporabnika.

`seznam_mehanikov` šteje naloge po imenu mehanika, ker API nalogov vrača samo ime. Dva mehanika z
enakim imenom in priimkom bi imela skupno število.

## Vir

| URI | Vsebina |
|---|---|
| `delavnica://podatkovni-model` | Markdown: entitete, povezave in diagram iz [`docs/03-podatkovni-model.md`](../docs/03-podatkovni-model.md) (bere se ob vsakem branju, zato je vedno enak dokumentaciji) in pravila za orodja: vloge, stanja naloga in zahtevka, opomnik, predlog naročila, obračun računa, kode napak. |

## Primer uporabe z agentom

Naloga za Claude Code (v seji, kjer je strežnik `delavnica` povezan):

> Pretvori vse oddane zahtevke za servis v delovne naloge. Vsakega dodeli mehaniku z najmanj odprtimi
> nalogi in na koncu povzemi, kaj si naredil.

Izvedba v Claude Code (Claude Opus 5.5) na lokalnem backendu, 4. 12. 2026:

| # | Klic | Rezultat |
|---|---|---|
| 1 | vir `delavnica://podatkovni-model` | model in pravila: pretvorba zahteva mehanika, zahtevek gre iz `ODDAN` v `PRETVORJEN` |
| 2 | `seznam_zahtevkov` `{ "stanje": "ODDAN" }` | 2 zahtevka za LJ ZAH-77: „Lučka za motor sveti“, „Menjava zimskih pnevmatik“ |
| 3 | `seznam_mehanikov` | Marko Drugi ima 2 odprta naloga, oba Miha Mehanik po 5 |
| 4 | `pretvori_zahtevek_v_nalog` (1. zahtevek, Marko Drugi) | potrjeno v Claude Code; zahtevek `PRETVORJEN`, nov `nalogId` |
| 5 | `pretvori_zahtevek_v_nalog` (2. zahtevek, Marko Drugi; ima zdaj 3, še vedno najmanj) | potrjeno; zahtevek `PRETVORJEN`, nov `nalogId` |
| 6 | `seznam_nalogov` `{ "registrska": "ZAH-77", "stanje": "ODPRT" }` | oba nova naloga sta `ODPRT`, dodeljena Marku Drugemu, z opisom iz zahtevka |
| 7 | `pretvori_zahtevek_v_nalog` (1. zahtevek še enkrat) | `isError`: „Backend je zavrnil zahtevo (409): Zahtevek je že pretvorjen v nalog“ |

Povzetek agenta: oba oddana zahtevka sta pretvorjena v delovna naloga v stanju `ODPRT` in dodeljena
Marku Drugemu, ki je imel najmanj odprtih nalogov. Ponovna pretvorba je zavrnjena s 409, zato zahtevka
ni mogoče pretvoriti dvakrat. Klica 4 in 5 sta zahtevala potrditev, ker sta pisalni orodji v `ask`.
Klic 7 je bil namenoma ponovljen, da pokaže obravnavo napake backenda.
