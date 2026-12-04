import { Injectable } from '@angular/core';
import { Zahtevek } from '../models';
import { CrudService } from './crud.service';

// Zahtevki za servis (UZ-20): oddaja (stranka) je podedovani ustvari(), pretvorba v nalog (vodja) pretvori().
@Injectable({ providedIn: 'root' })
export class ZahtevkiService extends CrudService<Zahtevek> {
  protected readonly url = '/api/zahtevki';

  pretvori(id: string, mehanikId: string) {
    return this.http.post<Zahtevek>(`${this.url}/${id}/nalog`, { mehanikId });
  }
}
