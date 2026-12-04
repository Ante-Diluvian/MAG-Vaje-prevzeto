import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { Api } from './api.ts';
import { podatkovniModel } from './viri.ts';

// Strežnik MCP "delavnica": orodja in vir nad obstoječim REST API-jem backenda.
// Vhod vsakega orodja preveri shema zod; ob neveljavnem vhodu ali napaki backenda SDK vrne
// rezultat z isError in sporočilom, backend pa se pri neveljavnem vhodu sploh ne pokliče.

const STANJA_NALOGA = ['ODPRT', 'V_DELU', 'ZAKLJUCEN', 'OBRACUNAN'] as const;
const STANJA_ZAHTEVKA = ['ODDAN', 'PRETVORJEN'] as const;

interface Nalog {
  id: string;
  registrska: string;
  vozilo: string;
  mehanik: string;
  opis: string;
  stanje: (typeof STANJA_NALOGA)[number];
  ureDela: number;
  datumOdprtja: string;
}

interface Uporabnik {
  id: string;
  email: string;
  ime: string;
  priimek: string;
  vloga: string;
}

interface Zahtevek {
  stanje: (typeof STANJA_ZAHTEVKA)[number];
}

interface PredlogNarocila {
  del: { id: string; sifra: string; naziv: string; zaloga: number; minZaloga: number };
  manjka: number;
}

const json = (podatki: unknown) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(podatki, null, 2) }],
});

const BRANJE = { readOnlyHint: true, openWorldHint: false };
const PISANJE = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};

export function ustvariStreznik(api: Api): McpServer {
  const streznik = new McpServer(
    { name: 'delavnica', version: '1.0.0' },
    {
      instructions:
        'Orodja kličejo REST API Mehanične delavnice z računom agenta (vloga VODJA). Pravila in ' +
        'podatkovni model so v viru delavnica://podatkovni-model. Orodji pretvori_zahtevek_v_nalog in ' +
        'naroci_del spremenita podatke; ID-je zanju dobiš z orodji za branje.',
    },
  );

  // --- branje ---

  streznik.registerTool(
    'seznam_nalogov',
    {
      title: 'Seznam delovnih nalogov',
      description:
        'Vrne delovne naloge delavnice: ID, datum odprtja, registrsko številko, vozilo, mehanika, ' +
        'opis težave, stanje in ure dela. Filtri so neobvezni in se lahko kombinirajo.',
      inputSchema: {
        stanje: z.enum(STANJA_NALOGA).optional().describe('Samo nalogi v tem stanju'),
        registrska: z
          .string()
          .trim()
          .min(1)
          .max(20)
          .optional()
          .describe('Del registrske številke, npr. "LJ 12"; velike in male črke niso pomembne'),
        strankaId: z.uuid().optional().describe('Samo nalogi vozil te stranke (ID uporabnika)'),
      },
      annotations: BRANJE,
    },
    async ({ stanje, registrska, strankaId }) => {
      const parametri = new URLSearchParams();
      if (stanje) parametri.set('stanje', stanje);
      if (registrska) parametri.set('registrska', registrska);
      if (strankaId) parametri.set('strankaId', strankaId);
      const nalogi = await api.get<Nalog[]>(`/api/nalogi${parametri.size ? `?${parametri}` : ''}`);
      return json(
        nalogi.map(({ id, datumOdprtja, registrska, vozilo, mehanik, opis, stanje, ureDela }) => ({
          id,
          datumOdprtja,
          registrska,
          vozilo,
          mehanik,
          opis,
          stanje,
          ureDela,
        })),
      );
    },
  );

  streznik.registerTool(
    'opomniki_za_servis',
    {
      title: 'Opomnik za servis',
      description:
        'Vrne vozila, ki v zadnjih 12 mesecih niso imela naloga (UZ-19), z lastnikom, e-pošto, ' +
        'telefonom in datumom zadnjega naloga (null, če ga ni bilo). Najprej vozila brez naloga.',
      annotations: BRANJE,
    },
    async () => json(await api.get('/api/vozila/opomniki')),
  );

  streznik.registerTool(
    'seznam_zahtevkov',
    {
      title: 'Zahtevki za servis',
      description:
        'Vrne zahtevke strank za servis (UZ-20): ID, vozilo, stranko, opis težave, stanje, datum ' +
        'oddaje in ID naloga, če je zahtevek že pretvorjen. Najprej oddani, nato od najnovejšega.',
      inputSchema: {
        stanje: z.enum(STANJA_ZAHTEVKA).optional().describe('Samo zahtevki v tem stanju'),
      },
      annotations: BRANJE,
    },
    async ({ stanje }) => {
      const zahtevki = await api.get<Zahtevek[]>('/api/zahtevki');
      return json(stanje ? zahtevki.filter((zahtevek) => zahtevek.stanje === stanje) : zahtevki);
    },
  );

  streznik.registerTool(
    'seznam_mehanikov',
    {
      title: 'Mehaniki',
      description:
        'Vrne mehanike (ID, ime, e-pošta) in število njihovih nalogov v stanju ODPRT ali V_DELU, ' +
        'da lahko nalog dodeliš manj zasedenemu mehaniku.',
      annotations: BRANJE,
    },
    async () => {
      const [uporabniki, nalogi] = await Promise.all([
        api.get<Uporabnik[]>('/api/uporabniki'),
        api.get<Nalog[]>('/api/nalogi'),
      ]);
      return json(
        uporabniki
          .filter((uporabnik) => uporabnik.vloga === 'MEHANIK')
          .map(({ id, ime, priimek, email }) => ({
            id,
            ime: `${ime} ${priimek}`,
            email,
            odprtiNalogi: nalogi.filter(
              (nalog) =>
                nalog.mehanik === `${ime} ${priimek}` &&
                (nalog.stanje === 'ODPRT' || nalog.stanje === 'V_DELU'),
            ).length,
          })),
      );
    },
  );

  streznik.registerTool(
    'predlog_narocila',
    {
      title: 'Predlog naročila delov',
      description:
        'Vrne rezervne dele z zalogo pod minimalno (ID dela, šifra, naziv, zaloga, minimalna ' +
        'zaloga) in manjkajočo količino. ID dela potrebuješ za orodje naroci_del.',
      annotations: BRANJE,
    },
    async () => {
      const predlog = await api.get<PredlogNarocila[]>('/api/deli/predlog-narocila');
      return json(
        predlog.map(({ del, manjka }) => ({
          delId: del.id,
          sifra: del.sifra,
          naziv: del.naziv,
          zaloga: del.zaloga,
          minZaloga: del.minZaloga,
          manjka,
        })),
      );
    },
  );

  // --- pisanje ---

  streznik.registerTool(
    'pretvori_zahtevek_v_nalog',
    {
      title: 'Pretvori zahtevek v delovni nalog',
      description:
        'Iz oddanega zahtevka za servis ustvari delovni nalog (stanje ODPRT, vozilo in opis iz ' +
        'zahtevka) in ga dodeli izbranemu mehaniku. Zahtevek dobi stanje PRETVORJEN. Spremeni ' +
        'podatke; že pretvorjen zahtevek vrne 409, uporabnik, ki ni mehanik, pa 400.',
      inputSchema: {
        zahtevekId: z.uuid().describe('ID zahtevka v stanju ODDAN (iz seznam_zahtevkov)'),
        mehanikId: z.uuid().describe('ID mehanika (iz seznam_mehanikov)'),
      },
      annotations: PISANJE,
    },
    async ({ zahtevekId, mehanikId }) =>
      json(await api.post(`/api/zahtevki/${zahtevekId}/nalog`, { mehanikId })),
  );

  streznik.registerTool(
    'naroci_del',
    {
      title: 'Naroči rezervni del',
      description:
        'Naroči rezervni del pri dobavitelju; zaloga dela se poveča za naročeno količino. ' +
        'Spremeni podatke in ni idempotentno: vsak klic naroči znova.',
      inputSchema: {
        delId: z.uuid().describe('ID rezervnega dela (iz predlog_narocila)'),
        kolicina: z.number().int().min(1).max(1000).describe('Naročena količina, od 1 do 1000'),
      },
      annotations: PISANJE,
    },
    async ({ delId, kolicina }) => {
      await api.post(`/api/deli/${delId}/narocilo`, { kolicina });
      return json({
        sporocilo: `Naročenih ${kolicina} kosov, zaloga dela je povečana.`,
        delId,
        kolicina,
      });
    },
  );

  // --- vir ---

  streznik.registerResource(
    'podatkovni-model',
    'delavnica://podatkovni-model',
    {
      title: 'Podatkovni model in pravila delavnice',
      description:
        'Entitete, povezave in diagram iz docs/03-podatkovni-model.md ter vloge, stanja in ' +
        'poslovna pravila, ki veljajo za orodja tega strežnika.',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: 'text/markdown', text: await podatkovniModel() }],
    }),
  );

  return streznik;
}
