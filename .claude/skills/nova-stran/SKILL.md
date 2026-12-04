---
name: nova-stran
description: Dodajanje nove strani ali komponente v Angular frontend (frontend/delavnica-web) s potjo, povezavo v meniju, servisom za API, obrazcem v dialogu in testom. Uporabi, ko naloga zahteva nov zaslon, novo tabelo ali obrazec, spremembo menija ali novo deljeno komponento, npr. "dodaj stran za ...", "prikaži seznam ...", "obrazec za ...".
---

# Nova stran ali komponenta

Poti so relativne na `frontend/delavnica-web/src/app/`. Predloge imajo oznake `__Ime__`, ki jih zamenjaš:

| Oznaka | Primer |
|---|---|
| `__ime__` | `vozila` (mapa in datoteke) |
| `__Ime__` | `Vozila` (razred) |
| `__naslov__` | `Vozila` (naslov strani) |
| `__Servis__` / `__servis__` | `VozilaService` / `vozila` (datoteka `core/api/vozila.service.ts`) |
| `__pot__` | `/api/vozila` |

## 1. Preden začneš

- Preberi zgodbo (`docs/05-uporabniske-zgodbe.md` ali `docs/specs/`) in wireframe (`docs/05-wireframes.md`,
  `docs/wireframes/`): kdo stran vidi, kaj prikazuje in katere akcije ima.
- Preveri, ali backend točka že obstaja. Če ne, jo najprej dodaj po skillu `nova-api-tocka`.

## 2. Stran

1. Ustvari `features/__ime__/__ime__.ts` in `__ime__.html` po predlogah
   [predloge/stran.ts.tmpl](predloge/stran.ts.tmpl) in [predloge/stran.html.tmpl](predloge/stran.html.tmpl).
   Komponenta strani nima selektorja; razred je brez pripone (`Vozila`, ne `VozilaComponent`).
2. Pot v `app.routes.ts` (v `children` pod `authGuard`), naloži se lenobno. Zapiši jo v obliki, kot jo
   pusti Prettier (hook datoteko po urejanju formatira):
   ```ts
   {
     path: '__ime__',
     canActivate: [vlogaGuard('VODJA')],
     loadComponent: () => import('./features/__ime__/__ime__').then((m) => m.__Ime__),
   },
   ```
   `vlogaGuard` izpusti, če stran vidijo vse vloge. Guard je samo za uporabnika, pravo zaščito naredi backend.
3. Povezava v meniju `app.html`, znotraj ustreznega `@if` (`auth.jeOsebje()` za mehanika in vodjo,
   `auth.jeVodja()` samo za vodjo):
   `<a mat-button routerLink="/__ime__" routerLinkActive="active">__naslov__</a>`

## 3. Podatki in akcije

- Servis v `core/api/__servis__.service.ts` deduje `CrudService<T>` in ima samo `protected readonly url = '__pot__'`
  ter dodatne metode za posebne klice. Tip `T` dodaj v `core/models.ts`.
- Seznam: `protected readonly seznam = this.api.seznam();` (to je `httpResource`; v predlogi `seznam.value()`).
  Če ga sme naložiti samo določena vloga: `this.api.seznam(this.auth.jeVodja)`. Po spremembi pokliči
  `this.seznam.reload()`.
- Obrazec: signal form in skupni dialog, kot v `features/vozila/vozila.ts`:
  ```ts
  private model = signal({ ...prazno });
  protected readonly obrazec = form(this.model, (pot) => { required(pot.naziv); min(pot.cena, 0); });
  const shranjeno = await odpriObrazec(this.dialog, {
    naslov: 'Nov zapis', obrazec: this.obrazec,
    polja: [{ kljuc: 'naziv', oznaka: 'Naziv' }, { kljuc: 'cena', oznaka: 'Cena', tip: 'number' }],
    shrani: () => this.api.ustvari(this.model()),
  });
  this.obrazec().reset({ ...prazno });
  if (shranjeno) this.seznam.reload();
  ```
  Spustni seznam: polje z `moznosti: () => [{ vrednost, oznaka }]`.
- Napak strežnika ne obravnavaj sam: `authInterceptor` sporočilo z backenda pokaže v snackbaru.

## 4. Videz

- Naslov in gumbi: `<app-page-header naslov="...">` (gumbi so vsebina komponente).
- Globalni razredi iz `styles.scss`: `.panel` (okvir tabele), `.number` (desna poravnava številk),
  `.actions` (gumbi v vrstici), `.empty` (prazen seznam), `.plate` (registrska), `.form-row`, `.clickable`, `.selected`.
- Stanje naloga prikaži s `<app-status-badge [stanje]="...">`.
- Deljena komponenta gre v `shared/<ime>/<ime>.ts`: `selector: 'app-<ime>'`,
  `changeDetection: ChangeDetectionStrategy.OnPush`, vhodi z `input()` / `input.required()`.

## 5. Test

Po predlogi [predloge/stran.spec.ts.tmpl](predloge/stran.spec.ts.tmpl) ustvari `features/__ime__/__ime__.spec.ts`:
komponento ustvari s TestBed, odgovor API-ja podtakni s `HttpTestingController` in preveri, kaj se izriše.
Za prijavljenega uporabnika nastavi `localStorage.setItem('token', testniZeton('VODJA'))` (iz `src/testing/`).
Za servise z dodatnimi metodami preveri URL in telo zahteve (glej `core/auth.service.spec.ts`).

## 6. Preveri

```bash
cd frontend/delavnica-web
npx prettier --write src/app/features/__ime__ src/app/app.routes.ts src/app/app.html
npm run lint && npm run test:ci
```

Videz preveri še v brskalniku (`npm start`, backend mora teči na :8080).
