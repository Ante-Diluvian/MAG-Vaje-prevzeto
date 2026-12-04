import { httpResource } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Opomnik, Vozilo } from '../models';
import { CrudService } from './crud.service';

@Injectable({ providedIn: 'root' })
export class VozilaService extends CrudService<Vozilo> {
  protected readonly url = '/api/vozila';

  // Opomnik za servis (UZ-19), API ga dovoli samo vodji.
  opomniki() {
    return httpResource<Opomnik[]>(() => `${this.url}/opomniki`, { defaultValue: [] });
  }
}
