import { readFile } from 'node:fs/promises';

// Vir delavnica://podatkovni-model: podatkovni model iz docs/03-podatkovni-model.md (ostane enak
// dokumentaciji, ki jo skill nova-api-tocka posodablja) in pravila, ki jih agent potrebuje za orodja.

const DOKUMENT = new URL('../../docs/03-podatkovni-model.md', import.meta.url);

export const PRAVILA = `## Pravila za uporabo orodij

- Agent je v backend prijavljen z ločenim računom z vlogo VODJA: vidi vse naloge, zahtevke in dele.
- Vloge: MEHANIK vidi in ureja samo naloge, dodeljene njemu; STRANKA vidi samo svoja vozila, naloge,
  račune in zahtevke; VODJA vidi vse, odpira naloge, pretvarja zahtevke, naroča dele in izdaja račune.
- Stanja naloga: ODPRT → V_DELU → ZAKLJUCEN → OBRACUNAN. OBRACUNAN nastane samo z izdajo računa.
- Zahtevek za servis: ODDAN → PRETVORJEN. Pretvorba ustvari nalog z vozilom in opisom zahtevka,
  izbranim mehanikom (vloga MEHANIK, sicer 400), stanjem ODPRT in današnjim datumom. Že pretvorjen
  zahtevek vrne 409.
- Opomnik za servis: vozila brez naloga v zadnjih 12 mesecih (tudi vozila brez naloga), najprej
  tista brez naloga, nato od najdlje neservisiranega.
- Predlog naročila: deli z zalogo pod minimalno; manjka = minimalna zaloga − zaloga. Naročilo dela
  takoj poveča zalogo za naročeno količino.
- Račun: vsota (količina × cena) postavk + ure dela × 50 €; stranka z vsaj 4 prejšnjimi računi dobi
  10 % popusta.
- Napake backenda so v slovenščini: 400 neveljaven vnos, 403 ni pravic, 404 ne obstaja, 409 konflikt.
`;

export async function podatkovniModel(dokument: URL = DOKUMENT): Promise<string> {
  try {
    return `${await readFile(dokument, 'utf8')}\n${PRAVILA}`;
  } catch {
    return `# Podatkovni model\n\nDatoteka docs/03-podatkovni-model.md ni dosegljiva.\n\n${PRAVILA}`;
  }
}
