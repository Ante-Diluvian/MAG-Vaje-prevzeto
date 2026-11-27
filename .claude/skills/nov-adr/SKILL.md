---
name: nov-adr
description: Pisanje novega arhitekturnega zapisa odločitve (ADR) v docs/adr/ po predlogi projekta. Uporabi, ko se sprejme ali spremeni arhitekturna ali tehnološka odločitev (nova knjižnica ali storitev, avtentikacija, baza, namestitev, struktura projekta), ko sprememba nasprotuje obstoječemu ADR-ju ali ko uporabnik prosi za ADR.
---

# Nov ADR

ADR-ji so v `docs/adr/`, oštevilčeni `NNNN-kratek-opis.md`, napisani v slovenščini po predlogi
`docs/adr/adr-template.md` (MADR). Primeri: `0005-hibernate-ustvari-tabele.md`, `0006-preprost-jwt-brez-osvezevanja.md`.

## 1. Preveri obstoječe

Preberi naslove v `docs/adr/` in ADR-je, ki se dotikajo iste teme. Če nova odločitev spremeni staro,
to v novem ADR-ju napiši v razdelku „Kontekst in problem“, na konec starega pa dodaj vrstico
`Nadomeščeno z [NNNN](NNNN-....md).`

## 2. Ustvari datoteko

```bash
.claude/skills/nov-adr/nov-adr.sh "Frontend na Cloudflare Pages, backend na Render"
```

Skripta vzame naslednjo zaporedno številko, iz naslova naredi ime datoteke (brez šumnikov), kopira
predlogo z vpisanim naslovom in izpiše pot do nove datoteke. Naslov naj pove problem in izbrano
rešitev, ne samo temo („Hibernate ustvari tabele“, ne „Baza“).

## 3. Izpolni razdelke

Zamenjaj vse oznake `{...}` v predlogi. Piši kratko, kot obstoječi ADR-ji (okoli 20 vrstic):

- **Kontekst in problem**: dva ali trije stavki, zakaj je odločitev potrebna in na kateri del sistema vpliva.
- **Obravnavane možnosti**: vsaj dve resnični možnosti, vsaka v svoji alineji.
- **Odločitev**: `Izbrana možnost: "<naziv>", ker <utemeljitev>.` Utemeljitev se sklicuje na
  dejanske omejitve projekta (npr. brezplačni paket, obstoječi sklad, znanje ekipe).
- **Posledice**: vsaj ena alineja `Dobro, ker ...` in vsaj ena `Slabo, ker ...`. Slabe posledice
  napiši pošteno, ker so razlog, da se odločitev kasneje lahko spremeni.

Ne izmišljuj si dejstev. Kar ne veš (npr. zakaj je ekipa nekaj izbrala), vprašaj uporabnika.

## 4. Zaključi

- V datoteki ne sme ostati nobena oznaka `{...}` ali `…` iz predloge:
  `grep -nE '\{|…' docs/adr/NNNN-*.md` ne vrne ničesar.
- Če odločitev vpliva na ukaze, strukturo ali pravila za agenta, posodobi tudi `AGENTS.md`
  (po potrditvi uporabnika).
