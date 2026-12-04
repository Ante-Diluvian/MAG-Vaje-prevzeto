import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it, vi } from 'vitest';
import { NapakaApi, type Api } from './api.ts';
import { ustvariStreznik } from './streznik.ts';

// Strežnik se preizkusi s pravim odjemalcem MCP prek prenosa v pomnilniku; API backenda je ponaredek.

const ZAHTEVEK = '1f0e4a5b-7c2d-4e8f-9a1b-2c3d4e5f6a7b';
const MEHANIK = '2a1b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';

// odgovori: pot GET → telo odgovora; POST vrne prazen objekt
function ponarejenApi(odgovori: Record<string, unknown> = {}) {
  return {
    get: vi.fn(async (pot: string): Promise<unknown> => odgovori[pot] ?? []),
    post: vi.fn(async (_pot: string, _telo: unknown): Promise<unknown> => ({})),
  };
}

async function povezi(api: ReturnType<typeof ponarejenApi>) {
  const [zaOdjemalca, zaStreznik] = InMemoryTransport.createLinkedPair();
  const odjemalec = new Client({ name: 'test', version: '1.0.0' });
  const streznik = ustvariStreznik(api as Api); // ponaredek vrača unknown namesto generičnega T
  await Promise.all([streznik.connect(zaStreznik), odjemalec.connect(zaOdjemalca)]);
  return odjemalec;
}

const besedilo = (rezultat: Awaited<ReturnType<Client['callTool']>>) =>
  (rezultat.content as { type: string; text: string }[])[0].text;

describe('strežnik MCP delavnica', () => {
  it('ponuja 7 orodij z opisom in shemo, 2 od njih spreminjata podatke', async () => {
    const { tools } = await (await povezi(ponarejenApi())).listTools();

    expect(tools.map((orodje) => orodje.name).sort()).toEqual([
      'naroci_del',
      'opomniki_za_servis',
      'predlog_narocila',
      'pretvori_zahtevek_v_nalog',
      'seznam_mehanikov',
      'seznam_nalogov',
      'seznam_zahtevkov',
    ]);
    for (const orodje of tools) {
      expect(orodje.description?.length).toBeGreaterThan(40);
      expect(orodje.inputSchema.type).toBe('object');
    }
    const pisanje = tools.filter((orodje) => orodje.annotations?.readOnlyHint === false);
    expect(pisanje.map((orodje) => orodje.name).sort()).toEqual([
      'naroci_del',
      'pretvori_zahtevek_v_nalog',
    ]);
  });

  it('seznam_nalogov pošlje filtre v poizvedbi', async () => {
    const api = ponarejenApi();
    const odjemalec = await povezi(api);

    await odjemalec.callTool({
      name: 'seznam_nalogov',
      arguments: { stanje: 'ODPRT', registrska: ' LJ 12 ' },
    });

    expect(api.get).toHaveBeenCalledWith('/api/nalogi?stanje=ODPRT&registrska=LJ+12');
  });

  it('seznam_zahtevkov vrne samo zahtevke v izbranem stanju', async () => {
    const api = ponarejenApi({
      '/api/zahtevki': [
        { id: 'z-1', stanje: 'ODDAN' },
        { id: 'z-2', stanje: 'PRETVORJEN' },
      ],
    });

    const rezultat = await (
      await povezi(api)
    ).callTool({ name: 'seznam_zahtevkov', arguments: { stanje: 'ODDAN' } });

    expect(JSON.parse(besedilo(rezultat))).toEqual([{ id: 'z-1', stanje: 'ODDAN' }]);
  });

  it('seznam_mehanikov vrne samo mehanike s številom odprtih nalogov', async () => {
    const api = ponarejenApi({
      '/api/uporabniki': [
        { id: 'm-1', ime: 'Miha', priimek: 'Novak', email: 'm@d.si', vloga: 'MEHANIK' },
        { id: 's-1', ime: 'Ana', priimek: 'Kos', email: 'a@d.si', vloga: 'STRANKA' },
      ],
      '/api/nalogi': [
        { mehanik: 'Miha Novak', stanje: 'ODPRT' },
        { mehanik: 'Miha Novak', stanje: 'V_DELU' },
        { mehanik: 'Miha Novak', stanje: 'OBRACUNAN' },
      ],
    });

    const rezultat = await (await povezi(api)).callTool({ name: 'seznam_mehanikov' });

    expect(JSON.parse(besedilo(rezultat))).toEqual([
      { id: 'm-1', ime: 'Miha Novak', email: 'm@d.si', odprtiNalogi: 2 },
    ]);
  });

  it('pretvori_zahtevek_v_nalog pošlje izbranega mehanika', async () => {
    const api = ponarejenApi();

    await (
      await povezi(api)
    ).callTool({
      name: 'pretvori_zahtevek_v_nalog',
      arguments: { zahtevekId: ZAHTEVEK, mehanikId: MEHANIK },
    });

    expect(api.post).toHaveBeenCalledWith(`/api/zahtevki/${ZAHTEVEK}/nalog`, {
      mehanikId: MEHANIK,
    });
  });

  it('neveljaven UUID zavrne brez klica backenda', async () => {
    const api = ponarejenApi();

    const rezultat = await (
      await povezi(api)
    ).callTool({
      name: 'pretvori_zahtevek_v_nalog',
      arguments: { zahtevekId: 'ni-uuid', mehanikId: MEHANIK },
    });

    expect(rezultat.isError).toBe(true);
    expect(besedilo(rezultat)).toContain('Input validation error');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('naroci_del zavrne količino 0 in sprejme 3', async () => {
    const api = ponarejenApi();
    const odjemalec = await povezi(api);

    const zavrnjen = await odjemalec.callTool({
      name: 'naroci_del',
      arguments: { delId: ZAHTEVEK, kolicina: 0 },
    });
    await odjemalec.callTool({ name: 'naroci_del', arguments: { delId: ZAHTEVEK, kolicina: 3 } });

    expect(zavrnjen.isError).toBe(true);
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith(`/api/deli/${ZAHTEVEK}/narocilo`, { kolicina: 3 });
  });

  it('napako backenda vrne kot isError s sporočilom', async () => {
    const api = ponarejenApi();
    api.post.mockRejectedValueOnce(new NapakaApi(409, 'Zahtevek je že pretvorjen v nalog'));

    const rezultat = await (
      await povezi(api)
    ).callTool({
      name: 'pretvori_zahtevek_v_nalog',
      arguments: { zahtevekId: ZAHTEVEK, mehanikId: MEHANIK },
    });

    expect(rezultat.isError).toBe(true);
    expect(besedilo(rezultat)).toContain('(409): Zahtevek je že pretvorjen v nalog');
  });

  it('vir podatkovni-model vsebuje model iz docs/03 in pravila za orodja', async () => {
    const odjemalec = await povezi(ponarejenApi());

    const { resources } = await odjemalec.listResources();
    const { contents } = await odjemalec.readResource({ uri: 'delavnica://podatkovni-model' });
    const vsebina = (contents[0] as { text: string }).text;

    expect(resources.map((vir) => vir.uri)).toEqual(['delavnica://podatkovni-model']);
    expect(vsebina).toContain('**Zahtevek**');
    expect(vsebina).toContain('## Pravila za uporabo orodij');
  });
});
