import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Opomnik } from '../../core/models';
import { testniZeton } from '../../../testing/testni-zeton';
import { Opomniki } from './opomniki';

// Stran Opomnik za servis (UZ-19): sprejemna kriterija SK2 in SK7 iz docs/specs/001-opomnik-za-servis.
describe('Opomniki', () => {
  let streznik: HttpTestingController;

  const opomnik = (registrska: string, zadnjiNalog: string | null): Opomnik => ({
    voziloId: registrska,
    registrska,
    znamka: 'Škoda',
    model: 'Octavia',
    lastnik: 'Janez Novak',
    email: 'janez@example.com',
    telefon: '041 123 456',
    zadnjiNalog,
  });

  const vrstice = (element: HTMLElement) =>
    Array.from(element.querySelectorAll('tr'))
      .slice(1)
      .map((vrstica) =>
        Array.from(vrstica.querySelectorAll('td')).map((celica) =>
          celica.textContent?.replace(/\s+/g, ' ').trim(),
        ),
      );

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('token', testniZeton('VODJA'));
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    streznik = TestBed.inject(HttpTestingController);
  });

  afterEach(() => streznik.verify());

  it('prikaže vozilo, lastnika, kontakt in datum zadnjega naloga ali "Ni naloga"', async () => {
    const fixture = TestBed.createComponent(Opomniki);
    TestBed.tick(); // sproži zahtevo httpResource; whenStable() pred odgovorom bi čakal v nedogled

    streznik
      .expectOne('/api/vozila/opomniki')
      .flush([opomnik('CE 11-111', null), opomnik('LJ 12-345', '2025-03-14')]);
    await fixture.whenStable();

    expect(vrstice(fixture.nativeElement)).toEqual([
      ['CE 11-111', 'Škoda Octavia', 'Janez Novak', 'janez@example.com 041 123 456', 'Ni naloga'],
      ['LJ 12-345', 'Škoda Octavia', 'Janez Novak', 'janez@example.com 041 123 456', '14. 3. 2025'],
    ]);
  });

  it('brez vozil za opomnik pokaže sporočilo', async () => {
    const fixture = TestBed.createComponent(Opomniki);
    TestBed.tick();

    streznik.expectOne('/api/vozila/opomniki').flush([]);
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('.empty')?.textContent).toContain(
      'Vsa vozila so imela nalog v zadnjih 12 mesecih.',
    );
  });
});
