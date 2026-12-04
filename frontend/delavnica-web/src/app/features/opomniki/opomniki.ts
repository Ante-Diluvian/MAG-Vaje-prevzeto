import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { VozilaService } from '../../core/api/vozila.service';
import { PageHeader } from '../../shared/page-header/page-header';

// Stran Opomnik za servis (UZ-19): vozila brez naloga v zadnjih 12 mesecih, da jih vodja povabi na servis.
// Vidi jo samo vodja (vlogaGuard in SecurityConfig).
@Component({
  imports: [DatePipe, PageHeader],
  templateUrl: './opomniki.html',
})
export class Opomniki {
  protected readonly opomniki = inject(VozilaService).opomniki();
}
