# Mehanična delavnica

[![CI/CD](https://github.com/prevzeto/MAG-Vaje-prevzeto/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/prevzeto/MAG-Vaje-prevzeto/actions/workflows/ci-cd.yml)

Aplikacija za mehanične delavnice: delovni nalogi, rezervni deli, računi in evidenca strank. Vloge: mehanik, stranka, vodja delavnice.

## Nameščena aplikacija

- Aplikacija: https://prevzeto.pages.dev
- API in Swagger: https://delavnica-api-latest.onrender.com/swagger-ui/index.html

Backend teče na brezplačni instanci Render, ki po 15 minutah brez prometa zaspi. Prva zahteva po tem traja minuto ali dve.

## Sestava

| Mapa | Vsebina |
|---|---|
| `frontend/delavnica-web` | Angular odjemalec |
| `backend/delavnica-api` | Spring Boot REST API (JWT, Swagger) |
| `db` | Dockerfile za CockroachDB |
| `docker-compose.yml` | zažene bazo in backend |
| `e2e` | E2E testi glavnih uporabniških tokov v brskalniku, Playwright ([README](e2e/README.md)) |
| `mcp-server` | MCP strežnik, prek katerega agent uporablja API aplikacije ([README](mcp-server/README.md)) |
| `docs` | zasnova (01–04), uporabniške zgodbe in wireframes (05), arhitekturne odločitve (`adr/`), specifikacije (`specs/`) |
| `AGENTS.md`, `CLAUDE.md`, `.claude/`, `.mcp.json` | nastavitve za agentno programiranje (glej spodaj) |

## Zagon

1. Baza in backend:
   ```bash
   docker compose up --build
   ```
   - API in Swagger: http://localhost:8080/swagger-ui/index.html
   - Konzola baze: http://localhost:8081
   - SQL: vrata 26257
2. Frontend:
   ```bash
   cd frontend/delavnica-web
   npm install
   ng serve
   ```
   Aplikacija je na http://localhost:4200.

## CI/CD

Cevovod [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) (GitHub Actions) se zažene ob vsakem pull requestu v `main` in ob vsakem pushu na `main`.

| Faza | Kaj naredi |
|---|---|
| `lint` | Preveri slog kode: Checkstyle za backend in ESLint za frontend. Ob napaki cevovod pade. |
| `build` | Zgradi backend jar in frontend `dist` (odvisnosti Maven in npm so predpomnjene) ter ju shrani kot artefakta. |
| `test` | Zažene teste backenda (JUnit, baza H2) in frontenda (Vitest) ter shrani poročili o pokritosti kot artefakta. |
| `e2e` | Samo ob pull requestu v `main`, ko uspe `build`. Zgrajeno aplikacijo zažene z bazo CockroachDB in v brskalniku (Playwright) preveri 5 glavnih uporabniških tokov ([e2e](e2e/README.md)). Če test pade, pade job; videoposnetki padlih testov se naložijo kot artefakt `e2e-posnetki`. Rezultati s povezavami do posnetkov in poročila HTML se objavijo kot komentar k pull requestu. |
| `megalinter` | Samo ob pull requestu v `main`. [MegaLinter](https://megalinter.io) ([`.mega-linter.yml`](.mega-linter.yml), pravila v [`.github/linters/`](.github/linters/)) pregleda spremenjene datoteke: kakovost kode (ESLint za TypeScript, PMD za Javo: nedosegljiva koda, obravnava izjem, neuporabljena koda, kompleksnost), bližnjice agentov in varnost (Semgrep: prazen `catch`, nedokončana implementacija, preskočeni testi, utišana pravila; pravila za Javo, TypeScript, JWT, OWASP Top 10 in skrivnosti), podvojeno kodo v celem projektu (jscpd, prag 5 %) in znane ranljivosti odvisnosti frontenda in backenda (Trivy, HIGH in CRITICAL). Če katero preverjanje najde napako, job pade. Rezultate objavi kot komentar k pull requestu, poročila shrani kot artefakt `megalinter-porocila`. |
| `deploy` | Samo ob pushu na `main`, ko uspejo `lint`, `build` in `test`. Iz artefaktov namesti backend na Render (slika prek GHCR) in frontend na Cloudflare Pages, nato preveri, da sta dosegljiva. |

`build` in `test` tečeta vzporedno, ko uspe `lint`, `e2e` pa po `build` vzporedno s `test`. `megalinter` teče od začetka vzporedno z ostalimi. Pull requesta v `main` ni mogoče združiti, dokler `lint`, `build` in `test` ne uspejo.

### Pregled konfiguracije agenta

Ločen workflow [`.github/workflows/agent-scan.yml`](.github/workflows/agent-scan.yml) teče ob pull requestu v `main` samo, ko se spremenijo datoteke, s katerimi je nastavljen agent: `.claude/` (skilli, nastavitve, hooki), `.mcp.json`, `.github/mcp.json`, `AGENTS.md` ali `CLAUDE.md`. Skille in njihove skripte pregleda [Cisco Skill Scanner](https://github.com/cisco-ai-defense/skill-scanner) (prompt injection, nevarni prenosi, zlonamerna koda), konfiguracijo MCP, nastavitve in hooke pa [AgentShield](https://github.com/affaan-m/agentshield). Oba tečeta na runnerju brez računa in žetona, strežnikov MCP ne zaženeta. Rezultat se objavi kot komentar k pull requestu, job pade ob novem tveganju High ali Critical ali če pregled ne uspe. Že pregledane najdbe so z razlogi zapisane v [`.github/agent-scan-sprejeto.json`](.github/agent-scan-sprejeto.json).

## Agentno programiranje

Repozitorij je pripravljen za delo z agentom **[Claude Code](https://claude.com/claude-code)** (Anthropic). Prva funkcionalnost, ki jo je agent razvil po specifikacijskem toku, je [opomnik za servis](docs/specs/001-opomnik-za-servis/) ([PR #4](https://github.com/prevzeto/MAG-Vaje-prevzeto/pull/4)), z modelom Claude Opus 5.5.

### Zagon

1. Namesti Claude Code (CLI ali namizna aplikacija Claude, zavihek Code) in se prijavi.
2. Za strežnik GitHub MCP ustvari [fine-grained žeton](https://github.com/settings/personal-access-tokens/new), omejen na ta repozitorij:
   Pull requests „Read and write“, Actions, Issues in Contents „Read-only“. Shrani ga v okoljsko spremenljivko
   `GITHUB_PERSONAL_ACCESS_TOKEN`, ne v datoteko v repozitoriju:
   - za CLI v terminalu: `export GITHUB_PERSONAL_ACCESS_TOKEN=...` v `~/.zshenv` ali `~/.bashrc`,
   - za namizno aplikacijo, zagnano iz menija: vrstica `GITHUB_PERSONAL_ACCESS_TOKEN=...` v
     `~/.config/environment.d/github-mcp.conf`, nato ponovna prijava.
3. V korenu repozitorija zaženi `claude` ali mapo odpri v aplikaciji. Claude Code sam prebere navodila, skille,
   nastavitve in strežnik MCP. V seji `/mcp` pokaže, ali je strežnik `github` povezan.
4. Za lokalni zagon aplikacije in testov morajo biti nameščeni JDK 25+, Node 24+, Docker in `jq` (uporabljajo ga hooki).

Primeri nalog za agenta: „Implementiraj naloge iz `docs/specs/001-opomnik-za-servis/tasks.md`“,
„Dodaj stran za …“ (agent uporabi skill `nova-stran`) ali neposredno `/nova-api-tocka`. Po združitvi
pull requesta v `main`: „Preveri skladnost PR #6 s specifikacijo in ADR-ji“ ali `/pregled-skladnosti`.

### Datoteke agenta

| Datoteka | Namen |
|---|---|
| [`AGENTS.md`](AGENTS.md) | Navodila za agenta: ukazi za lint, teste in zagon, struktura, kdaj prebrati katero dokumentacijo, konvencije, pravila pred oddajo, datoteke, ki jih brez potrditve ne sme spreminjati, varovala in MCP. |
| [`CLAUDE.md`](CLAUDE.md) | Vsebuje samo `@AGENTS.md`, da Claude Code naloži skupna navodila. |
| [`.claude/skills/nova-api-tocka/`](.claude/skills/nova-api-tocka/SKILL.md) | Skill za nov endpoint v backendu: DTO, servis, kontroler, pravice in predlogi za enotski in API test. |
| [`.claude/skills/nova-stran/`](.claude/skills/nova-stran/SKILL.md) | Skill za novo stran v frontendu: komponenta, pot, meni, servis in predloga za test strani. |
| [`.claude/skills/nov-adr/`](.claude/skills/nov-adr/SKILL.md) | Skill za nov arhitekturni zapis odločitve s skripto, ki ustvari naslednjo številko ADR iz predloge. |
| [`.claude/skills/pregled-skladnosti/`](.claude/skills/pregled-skladnosti/SKILL.md) | Skill za pregled sprememb iz pull requesta glede na specifikacije, uporabniške zgodbe, podatkovni model in ADR-je: povzetek z mestom v kodi, zahtevo in predlaganim popravkom za vsako odstopanje ter označenimi nejasnostmi v dokumentaciji. |
| [`.claude/settings.json`](.claude/settings.json) | Dovoljenja: `deny` (branje `.env` in zasebnih ključev, `rm -rf`, `sudo`, `git push --force`, združevanje PR-jev prek MCP), `ask` (zaščitene datoteke, `git push`, ustvarjanje PR-jev), `allow` (lint, testi, gradnja). Prijava hookov in odobritev strežnika MCP. |
| [`.claude/hooks/formatiraj-in-preveri.sh`](.claude/hooks/formatiraj-in-preveri.sh) | Hook po vsakem urejanju datoteke: Prettier in ESLint za frontend, Checkstyle za backend. Napake vrne agentu, da jih takoj popravi. |
| [`.claude/hooks/varuh-ukazov.sh`](.claude/hooks/varuh-ukazov.sh) | Hook pred vsakim ukazom v lupini: blokira različice nevarnih ukazov in branje skrivnosti, ki jih pravila `deny` ne ujamejo. |
| [`.mcp.json`](.mcp.json) | Strežnika MCP: oddaljeni GitHub MCP (repozitorij, PR-ji, Actions, issue-ji; žeton iz okoljske spremenljivke) in lokalni `delavnica`. |
| [`mcp-server/`](mcp-server/README.md) | Lastni strežnik MCP `delavnica` (TypeScript, stdio): 7 orodij za branje in pisanje nad API-jem aplikacije in vir s podatkovnim modelom. Prijavi se z ločenim računom agenta iz okoljskih spremenljivk. |
| [`docs/specs/`](docs/specs/) | Specifikacijski tok za vsako funkcionalnost: `spec.md` (zahteve in sprejemni kriteriji), `plan.md` (tehnični načrt), `tasks.md` (naloge in dnevnik posegov). |

### Specifikacijski tok

1. **Specifikacija**: zahteve in sprejemni kriteriji v `docs/specs/NNN-<ime>/spec.md`, ki jih potrdi razvijalec.
2. **Načrt**: agent napiše `plan.md`, razvijalec ga pregleda in po potrebi popravi.
3. **Naloge**: agent načrt razdeli na naloge v `tasks.md`, vsako s kriterijem končanosti.
4. **Implementacija**: agent izvede naloge s testi in pred oddajo sam požene lint in teste.
5. **Pull request**: v `main`, cevovod mora biti zelen, razvijalec PR ročno pregleda. Opis PR-ja navaja
   orodje in model, število popravkov in ročnih posegov ter spremembe v `AGENTS.md` ali skillih.

## Dokumentacija

- [01 Zasnova rešitve](docs/01-zasnova-resitve.md)
- [02 Funkcionalnosti in obseg](docs/02-funkcionalnosti-in-obseg.md)
- [03 Podatkovni model](docs/03-podatkovni-model.md)
- [04 Arhitektura in tehnološki sklad](docs/04-arhitektura-in-tehnoloski-sklad.md)
- [05 Uporabniške zgodbe](docs/05-uporabniske-zgodbe.md)
- [05 Wireframes](docs/05-wireframes.md)
- [07 Pregled projekta](docs/07-pregled-projekta.md)
- [Arhitekturne odločitve (ADR)](docs/adr/)
- [Specifikacije funkcionalnosti](docs/specs/)
