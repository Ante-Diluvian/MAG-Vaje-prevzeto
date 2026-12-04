import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { UporabnikiService } from '../../core/api/uporabniki.service';
import { VozilaService } from '../../core/api/vozila.service';
import { ZahtevkiService } from '../../core/api/zahtevki.service';
import { AuthService } from '../../core/auth.service';
import { StanjeZahtevka, Zahtevek } from '../../core/models';
import { odpriObrazec } from '../../shared/obrazec-dialog/obrazec-dialog';
import { PageHeader } from '../../shared/page-header/page-header';

const prazenZahtevek = { voziloId: '', opis: '' };
const praznaPretvorba = { mehanikId: '' };

// Stran Zahtevki za servis (UZ-20): stranka odda zahtevek za svoje vozilo, vodja ga pretvori v nalog.
// Mehanik strani nima (vlogaGuard in SecurityConfig).
@Component({
  imports: [DatePipe, MatButtonModule, PageHeader],
  templateUrl: './zahtevki.html',
})
export class Zahtevki {
  private api = inject(ZahtevkiService);
  private vozilaApi = inject(VozilaService);
  private uporabnikiApi = inject(UporabnikiService);
  private dialog = inject(MatDialog);
  private auth = inject(AuthService);

  protected readonly jeVodja = this.auth.jeVodja;
  protected readonly jeStranka = computed(() => this.auth.vloga() === 'STRANKA');
  protected readonly zahtevki = this.api.seznam();
  protected readonly oznakeStanja: Record<StanjeZahtevka, string> = {
    ODDAN: 'Oddan',
    PRETVORJEN: 'Pretvorjen',
  };

  // stranka izbira med svojimi vozili (backend ji vrne samo njena), vodja med mehaniki
  private readonly vozila = this.vozilaApi.seznam(this.jeStranka);
  protected readonly voziloMoznosti = computed(() =>
    this.vozila
      .value()
      .map((v) => ({ vrednost: v.id, oznaka: `${v.registrska} (${v.znamka} ${v.model})` })),
  );
  private readonly uporabniki = this.uporabnikiApi.seznam(this.jeVodja);
  protected readonly mehaniki = computed(() =>
    this.uporabniki
      .value()
      .filter((u) => u.vloga === 'MEHANIK')
      .map((u) => ({ vrednost: u.id, oznaka: `${u.ime} ${u.priimek}` })),
  );

  private modelZahtevek = signal({ ...prazenZahtevek });
  protected readonly obrazecZahtevek = form(this.modelZahtevek, (pot) => {
    required(pot.voziloId);
    required(pot.opis);
  });

  private modelPretvorba = signal({ ...praznaPretvorba });
  protected readonly obrazecPretvorba = form(this.modelPretvorba, (pot) => {
    required(pot.mehanikId);
  });

  protected async oddaj() {
    const shranjeno = await odpriObrazec(this.dialog, {
      naslov: 'Nov zahtevek za servis',
      obrazec: this.obrazecZahtevek,
      polja: [
        {
          kljuc: 'voziloId',
          oznaka: 'Vozilo',
          moznosti: this.voziloMoznosti,
          placeholder: 'Izberi vozilo',
        },
        { kljuc: 'opis', oznaka: 'Opis težave' },
      ],
      shrani: () => this.api.ustvari(this.modelZahtevek()),
    });
    this.obrazecZahtevek().reset({ ...prazenZahtevek });
    if (shranjeno) this.zahtevki.reload();
  }

  protected async ustvariNalog(zahtevek: Zahtevek) {
    const shranjeno = await odpriObrazec(this.dialog, {
      naslov: `Nalog za ${zahtevek.registrska}`,
      obrazec: this.obrazecPretvorba,
      polja: [
        {
          kljuc: 'mehanikId',
          oznaka: 'Mehanik',
          moznosti: this.mehaniki,
          placeholder: 'Izberi mehanika',
        },
      ],
      shrani: () => this.api.pretvori(zahtevek.id, this.modelPretvorba().mehanikId),
    });
    this.obrazecPretvorba().reset({ ...praznaPretvorba });
    if (shranjeno) this.zahtevki.reload();
  }
}
