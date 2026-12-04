import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { StanjeZahtevka, Vloga, Zahtevek } from '../../core/models';
import { testniZeton } from '../../../testing/testni-zeton';
import { Zahtevki } from './zahtevki';

// Stran Zahtevki za servis (UZ-20): sprejemni kriterij SK8 iz docs/specs/002-zahtevek-za-servis.
describe('Zahtevki', () => {
  let streznik: HttpTestingController;

  const zahtevek = (id: string, stanje: StanjeZahtevka): Zahtevek => ({
    id,
    voziloId: 'v-1',
    registrska: 'LJ 12-345',
    vozilo: 'Škoda Octavia',
    stranka: 'Janez Novak',
    opis: 'Cvili pri zaviranju',
    stanje,
    datumOddaje: '2026-12-04',
    nalogId: stanje === 'PRETVORJEN' ? 'n-1' : null,
  });

  const prijavi = (vloga: Vloga) => {
    localStorage.clear();
    localStorage.setItem('token', testniZeton(vloga));
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    streznik = TestBed.inject(HttpTestingController);
  };

  // stran naloži zahtevke, stranka še svoja vozila, vodja še uporabnike (mehanike)
  const odpri = async (zahtevki: Zahtevek[], dodatnaPot: string) => {
    const fixture = TestBed.createComponent(Zahtevki);
    TestBed.tick(); // sproži zahteve httpResource; whenStable() pred odgovorom bi čakal v nedogled

    streznik.expectOne('/api/zahtevki').flush(zahtevki);
    streznik.expectOne(dodatnaPot).flush([]);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  const besedila = (element: HTMLElement, izbirnik: string) =>
    Array.from(element.querySelectorAll(izbirnik)).map((e) =>
      e.textContent?.replace(/\s+/g, ' ').trim(),
    );

  afterEach(() => streznik.verify());

  it('stranka vidi svoje zahtevke in gumb "Nov zahtevek", brez stolpca Stranka in pretvorbe', async () => {
    prijavi('STRANKA');
    const stran = await odpri([zahtevek('z-1', 'ODDAN')], '/api/vozila');

    expect(besedila(stran, 'th')).toEqual(['Datum', 'Vozilo', 'Opis', 'Stanje']);
    expect(besedila(stran, 'td')).toEqual([
      '4. 12. 2026',
      'LJ 12-345 Škoda Octavia',
      'Cvili pri zaviranju',
      'Oddan',
    ]);
    expect(besedila(stran, 'button')).toEqual(['Nov zahtevek']);
  });

  it('vodja vidi stranko in "Ustvari nalog" samo pri oddanem zahtevku', async () => {
    prijavi('VODJA');
    const stran = await odpri(
      [zahtevek('z-1', 'ODDAN'), zahtevek('z-2', 'PRETVORJEN')],
      '/api/uporabniki',
    );

    expect(besedila(stran, 'th')).toContain('Stranka');
    const vrstice = Array.from(stran.querySelectorAll('tr')).slice(1);
    expect(besedila(vrstice[0], 'td')).toContain('Janez Novak');
    expect(besedila(vrstice[0], 'button')).toEqual(['Ustvari nalog']);
    expect(besedila(vrstice[1], 'td')).toContain('Pretvorjen');
    expect(besedila(vrstice[1], 'button')).toEqual([]);
    expect(besedila(stran, 'button')).not.toContain('Nov zahtevek');
  });

  it('brez zahtevkov pokaže sporočilo', async () => {
    prijavi('VODJA');
    const stran = await odpri([], '/api/uporabniki');

    expect(stran.querySelector('.empty')?.textContent).toContain('Ni zahtevkov.');
  });
});
