# E2E testi

Testi glavnih uporabniških tokov Mehanične delavnice v brskalniku, s [Playwright](https://playwright.dev)
(Chromium). Vsak test izvede več povezanih korakov, kot bi jih naredil uporabnik, in na koncu preveri
rezultat, pogosto tudi po osvežitvi strani ali ponovni prijavi z drugo vlogo.

| Test                    | Tok                                                                                                                                                        | Zgodbe              |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| `01-stranka-in-vozilo`  | Vodja doda stranko in njeno vozilo. Stranka se prijavi, vidi samo svoje vozilo in meni brez strani za osebje, stran za vodjo jo vrne na začetek.           | UZ-01–04, UZ-12     |
| `02-oddaja-zahtevka`    | Stranka odda zahtevek za servis in ga po osvežitvi strani najde med svojimi zahtevki v stanju Oddan.                                                       | UZ-20               |
| `03-pretvorba-zahtevka` | Vodja iz zahtevka ustvari nalog za mehanika. Zahtevek je Pretvorjen, nalog najde s filtrom po registrski, mehanik ga po prijavi vidi med svojimi nalogi.   | UZ-20, UZ-06, UZ-16 |
| `04-delo-na-nalogu`     | Mehanik na nalog doda del, vpiše opravljeno delo in ure ter nalog zaključi. Po osvežitvi so podatki shranjeni, zaloga dela v katalogu je manjša.           | UZ-07–09            |
| `05-racun`              | Vodja izda račun za zaključen nalog (znesek 2 × 30 € + 2 h × 50 €/h) in ga označi kot plačanega. Stranka ga po prijavi vidi med svojimi računi kot plačan. | UZ-11, UZ-13, UZ-14 |

## Testni podatki

V sveži bazi obstaja samo začetni vodja (`vodja@delavnica.si`). Vsak test si podatke, ki jih ne preverja
v brskalniku (stranka, mehanik, vozilo, del, nalog), ustvari prek REST API-ja z enolično oznako
(`testi/pomocniki.ts`). Testi so zato neodvisni in jih lahko večkrat poženeš tudi na bazi, ki že ima podatke.

## Lokalni zagon

Aplikacija mora teči (baza, backend, frontend, glej [README](../README.md#zagon)).

```bash
cd e2e
npm ci
npx playwright install chromium     # enkrat, ~130 MB
npm test                            # vsi testi, brez okna brskalnika
npx playwright test --headed        # z oknom brskalnika
npm run porocilo                    # poročilo HTML zadnjega zagona
npm run lint                        # tsc in Prettier
```

| Spremenljivka     | Privzeto                     | Pomen                                                                     |
| ----------------- | ---------------------------- | ------------------------------------------------------------------------- |
| `E2E_URL`         | `http://localhost:4200`      | frontend                                                                  |
| `E2E_API_URL`     | `E2E_URL`                    | backend za pripravo podatkov (lokalno gre `/api` prek proxyja `ng serve`) |
| `E2E_VODJA_GESLO` | lokalno privzeto geslo vodje | geslo `vodja@delavnica.si` (`ZACETNI_VODJA_GESLO` backenda)               |

Ko test pade, so videoposnetek, posnetek zaslona in sled (`npx playwright show-trace …`) v mapi
`rezultati/`, poročilo HTML pa v `porocilo/`.

## V cevovodu

Job `E2E` v [`.github/workflows/ci-cd.yml`](../.github/workflows/ci-cd.yml) teče ob vsakem pull
requestu v `main`, ko uspe `build`:

1. zažene bazo CockroachDB iz `docker-compose.yml`, backend jar in zgrajen frontend iz artefaktov
   (`serve`, `env.js` kaže na backend), torej enako postavitev kot ob namestitvi,
2. preveri kodo testov (`npm run lint`) in zažene teste; če kateri pade, pade job,
3. naloži artefakta `e2e-posnetki` (videoposnetki padlih testov, samo ob padcu) in `e2e-porocilo`
   (poročilo HTML),
4. s skripto `komentar.ts` sestavi povzetek (izid in trajanje vsakega testa, napaka padlega testa,
   povezave do posnetkov in poročila) in ga objavi kot komentar k pull requestu. Vsak zagon doda nov
   komentar, da ostanejo vidni tudi izidi prejšnjih zagonov.

GitHub ne omogoča, da bi video prek API-ja vstavili neposredno v komentar, zato komentar vsebuje povezavo
do artefakta (ZIP z `video.webm` za vsak padel test).
