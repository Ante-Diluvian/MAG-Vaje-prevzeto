import { expect, request, test as osnova } from '@playwright/test';
import type { APIRequestContext, Locator, Page } from '@playwright/test';

// URL backenda za pripravo podatkov. Lokalno gre /api prek proxyja frontenda, v CI neposredno na :8080.
const URL_API = process.env.E2E_API_URL ?? process.env.E2E_URL ?? 'http://localhost:4200';

// Začetni vodja (DelavnicaApiApplication). Geslo je ZACETNI_VODJA_GESLO backenda, lokalno privzeto.
export const VODJA = {
  email: 'vodja@delavnica.si',
  geslo: process.env.E2E_VODJA_GESLO ?? 'vodja123',
};

// Geslo uporabnikov, ki jih ustvarijo testi
const GESLO = 'e2e-geslo-123';

export type Vloga = 'STRANKA' | 'MEHANIK' | 'VODJA';

export interface Uporabnik {
  id: string;
  ime: string;
  priimek: string;
  email: string;
  geslo: string;
  vloga: Vloga;
}

export interface Vozilo {
  id: string;
  znamka: string;
  model: string;
  registrska: string;
}

export interface Del {
  id: string;
  sifra: string;
  naziv: string;
  cena: number;
  zaloga: number;
}

// Enolična oznaka, da se podatki testov ne prekrivajo, tudi ob ponovnem zagonu na isti bazi.
export function oznaka() {
  const nakljucno = Math.floor(Math.random() * 1296).toString(36);
  return `${Date.now().toString(36)}${nakljucno}`.toUpperCase();
}

export const imeInPriimek = (u: Uporabnik) => `${u.ime} ${u.priimek}`;

// Klici REST API-ja za pripravo podatkov, ki jih test ne preverja v brskalniku.
export class Api {
  private http: APIRequestContext;

  private constructor(http: APIRequestContext) {
    this.http = http;
  }

  static async prijava(email: string, geslo: string) {
    const prijava = await request.newContext({ baseURL: URL_API });
    const odgovor = await prijava.post('/api/prijava', { data: { email, geslo } });
    expect(odgovor.ok(), `prijava ${email} v API (${URL_API})`).toBe(true);
    const { token } = (await odgovor.json()) as { token: string };
    await prijava.dispose();
    const http = await request.newContext({
      baseURL: URL_API,
      extraHTTPHeaders: { Authorization: `Bearer ${token}` },
    });
    return new Api(http);
  }

  private async poslji<T>(metoda: 'post' | 'put', pot: string, telo: object): Promise<T> {
    const odgovor = await this.http[metoda](pot, { data: telo });
    if (!odgovor.ok()) {
      throw new Error(
        `${metoda.toUpperCase()} ${pot}: ${odgovor.status()} ${await odgovor.text()}`,
      );
    }
    return (await odgovor.json()) as T;
  }

  async ustvariUporabnika(vloga: Vloga): Promise<Uporabnik> {
    const o = oznaka();
    const podatki = {
      ime: vloga === 'MEHANIK' ? 'Marko' : 'Eva',
      priimek: `E2E ${o}`,
      email: `${vloga.toLowerCase()}.${o.toLowerCase()}@e2e.si`,
      geslo: GESLO,
      telefon: '',
      vloga,
    };
    const { id } = await this.poslji<{ id: string }>('post', '/api/uporabniki', podatki);
    return { id, ...podatki };
  }

  async ustvariVozilo(lastnik: Uporabnik): Promise<Vozilo> {
    const podatki = {
      znamka: 'Škoda',
      model: 'Octavia',
      letnik: 2017,
      registrska: `E2E ${oznaka()}`,
    };
    const telo = { ...podatki, lastnik: { id: lastnik.id } };
    const { id } = await this.poslji<{ id: string }>('post', '/api/vozila', telo);
    return { id, ...podatki };
  }

  async ustvariDel(cena: number, zaloga: number): Promise<Del> {
    const o = oznaka();
    const podatki = { sifra: `E2E-${o}`, naziv: `Oljni filter ${o}`, cena, zaloga, minZaloga: 1 };
    const { id } = await this.poslji<{ id: string }>('post', '/api/deli', podatki);
    return { id, ...podatki };
  }

  async ustvariNalog(vozilo: Vozilo, mehanik: Uporabnik, opis: string) {
    const telo = { opis, vozilo: { id: vozilo.id }, mehanik: { id: mehanik.id } };
    return this.poslji<{ id: string }>('post', '/api/nalogi', telo);
  }

  async dodajDel(nalogId: string, del: Del, kolicina: number) {
    await this.poslji('post', `/api/nalogi/${nalogId}/postavke`, { delId: del.id, kolicina });
  }

  async posodobiNalog(
    nalogId: string,
    telo: { stanje: string; opisDela: string; ureDela: number },
  ) {
    await this.poslji('put', `/api/nalogi/${nalogId}`, telo);
  }

  async oddajZahtevek(vozilo: Vozilo, opis: string) {
    await this.poslji('post', '/api/zahtevki', { voziloId: vozilo.id, opis });
  }

  async zapri() {
    await this.http.dispose();
  }
}

// `api`: dostop do API-ja kot vodja, za pripravo podatkov pred korakom v brskalniku.
export const test = osnova.extend<{ api: Api }>({
  // Playwright zahteva destrukturiranje prvega argumenta, tudi če je prazen
  api: async ({}, uporabi) => {
    const api = await Api.prijava(VODJA.email, VODJA.geslo);
    await uporabi(api);
    await api.zapri();
  },
});

export { expect };

// --- koraki v brskalniku ---

export async function prijava(page: Page, email: string, geslo: string) {
  await page.goto('/prijava');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Geslo').fill(geslo);
  await page.getByRole('button', { name: 'Prijava' }).click();
  // po prijavi aplikacija odpre začetno stran z nalogi
  await expect(page).toHaveURL(/\/nalogi$/);
}

export async function odjava(page: Page) {
  await page.getByRole('button', { name: 'Odjava' }).click();
  await expect(page).toHaveURL(/\/prijava$/);
}

export async function odpriStran(page: Page, povezava: string) {
  await page.getByRole('navigation').getByRole('link', { name: povezava, exact: true }).click();
}

// Vrstica tabele, ki vsebuje besedilo (npr. registrsko številko ali opis)
export function vrstica(obmocje: Page | Locator, besedilo: string) {
  return obmocje.getByRole('row').filter({ hasText: besedilo });
}

export function stolpec(vrsta: Locator, indeks: number) {
  return vrsta.getByRole('cell').nth(indeks);
}

// Okno z obrazcem (ObrazecDialog): Shrani in počakaj, da se zapre (shranjevanje je uspelo).
export async function shraniOkno(page: Page) {
  const okno = page.getByRole('dialog');
  await okno.getByRole('button', { name: 'Shrani' }).click();
  await expect(okno).toBeHidden();
}
