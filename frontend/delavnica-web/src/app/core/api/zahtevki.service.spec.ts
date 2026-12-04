import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ZahtevkiService } from './zahtevki.service';

// Klici API-ja za zahtevke (UZ-20): pot in telo zahteve.
describe('ZahtevkiService', () => {
  let servis: ZahtevkiService;
  let streznik: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servis = TestBed.inject(ZahtevkiService);
    streznik = TestBed.inject(HttpTestingController);
  });

  afterEach(() => streznik.verify());

  it('oddaja pošlje POST /api/zahtevki z vozilom in opisom', () => {
    servis.ustvari({ voziloId: 'v-1', opis: 'Cvili' }).subscribe();

    const zahteva = streznik.expectOne('/api/zahtevki');
    expect(zahteva.request.method).toBe('POST');
    expect(zahteva.request.body).toEqual({ voziloId: 'v-1', opis: 'Cvili' });
    zahteva.flush({});
  });

  it('pretvori pošlje POST /api/zahtevki/{id}/nalog z izbranim mehanikom', () => {
    servis.pretvori('z-1', 'm-1').subscribe();

    const zahteva = streznik.expectOne('/api/zahtevki/z-1/nalog');
    expect(zahteva.request.method).toBe('POST');
    expect(zahteva.request.body).toEqual({ mehanikId: 'm-1' });
    zahteva.flush({});
  });
});
