import { describe, expect, it, vi } from 'vitest';
import { DelavnicaApi, NapakaApi, nastavitveIzOkolja } from './api.ts';

const nastavitve = { apiUrl: 'http://api', email: 'agent@delavnica.si', geslo: 'testno-geslo' };

const odgovor = (status: number, telo?: unknown) =>
  new Response(telo === undefined ? null : JSON.stringify(telo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('DelavnicaApi', () => {
  it('se pred prvim klicem prijavi in nato pošilja žeton', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(odgovor(200, { token: 'Z1' }))
      .mockResolvedValueOnce(odgovor(200, [{ id: 'n-1' }]))
      .mockResolvedValueOnce(odgovor(200, []));
    const api = new DelavnicaApi(nastavitve, fetchFn);

    expect(await api.get('/api/nalogi')).toEqual([{ id: 'n-1' }]);
    await api.get('/api/zahtevki');

    expect(fetchFn).toHaveBeenCalledTimes(3); // ena prijava za oba klica
    const [potPrijave, prijava] = fetchFn.mock.calls[0];
    expect(potPrijave).toBe('http://api/api/prijava');
    expect(JSON.parse(prijava?.body as string)).toEqual({
      email: 'agent@delavnica.si',
      geslo: 'testno-geslo',
    });
    expect(fetchFn.mock.calls[1][1]?.headers).toMatchObject({ Authorization: 'Bearer Z1' });
  });

  it('ob 401 se enkrat ponovno prijavi in zahtevo ponovi', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(odgovor(200, { token: 'star' }))
      .mockResolvedValueOnce(odgovor(401))
      .mockResolvedValueOnce(odgovor(200, { token: 'nov' }))
      .mockResolvedValueOnce(odgovor(202));
    const api = new DelavnicaApi(nastavitve, fetchFn);

    await api.post('/api/deli/d-1/narocilo', { kolicina: 2 });

    expect(fetchFn.mock.calls[3][1]?.headers).toMatchObject({ Authorization: 'Bearer nov' });
    expect(fetchFn.mock.calls[3][1]?.body).toBe('{"kolicina":2}');
  });

  it('napako backenda vrne s sporočilom iz servisa', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(odgovor(200, { token: 'Z1' }))
      .mockResolvedValueOnce(odgovor(409, { message: 'Zahtevek je že pretvorjen v nalog' }));
    const api = new DelavnicaApi(nastavitve, fetchFn);

    const napaka = await api.post('/api/zahtevki/z-1/nalog', {}).catch((e: unknown) => e);

    expect(napaka).toBeInstanceOf(NapakaApi);
    expect((napaka as NapakaApi).status).toBe(409);
    expect((napaka as NapakaApi).message).toContain('Zahtevek je že pretvorjen v nalog');
  });

  it('brez poverilnic ne kliče backenda', async () => {
    const fetchFn = vi.fn<typeof fetch>();
    const api = new DelavnicaApi({ apiUrl: 'http://api' }, fetchFn);

    await expect(api.get('/api/nalogi')).rejects.toThrow('DELAVNICA_AGENT_EMAIL');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('nastavitve prebere iz okolja, privzeti URL je lokalni backend', () => {
    expect(nastavitveIzOkolja({}).apiUrl).toBe('http://localhost:8080');
    expect(
      nastavitveIzOkolja({
        DELAVNICA_API_URL: 'https://api.primer.si/',
        DELAVNICA_AGENT_EMAIL: 'a@b.si',
        DELAVNICA_AGENT_GESLO: 'x',
      }),
    ).toEqual({ apiUrl: 'https://api.primer.si', email: 'a@b.si', geslo: 'x' });
  });
});
