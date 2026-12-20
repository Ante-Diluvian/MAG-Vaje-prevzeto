// Iz rezultatov Playwrighta (rezultati.json) sestavi komentar za pull request v Markdownu.
// Job E2E ga ob vsakem zagonu objavi kot nov komentar: node komentar.ts > komentar.md
// Povezave iz okolja: POSNETKI_URL (videoposnetki padlih testov), POROCILO_URL (poročilo HTML), ZAGON_URL.
import { existsSync, readFileSync } from 'node:fs';
import type { JSONReport, JSONReportSpec, JSONReportSuite } from '@playwright/test/reporter';

const { POSNETKI_URL, POROCILO_URL, ZAGON_URL } = process.env;
const datoteka = new URL('./rezultati.json', import.meta.url);

const testi = (suite: JSONReportSuite): JSONReportSpec[] => [
  ...suite.specs,
  ...(suite.suites ?? []).flatMap(testi),
];
const rezultati = (test: JSONReportSpec) => test.tests.flatMap((t) => t.results);

const vrstice: string[] = [];

if (!existsSync(datoteka)) {
  vrstice.push(
    '## E2E testi se niso izvedli',
    '',
    'Napaka pred zagonom testov, glej dnevnik zagona.',
  );
} else {
  const vsi = (JSON.parse(readFileSync(datoteka, 'utf8')) as JSONReport).suites.flatMap(testi);
  const padli = vsi.filter((test) => !test.ok);

  vrstice.push(
    padli.length
      ? `## E2E testi: padlo ${padli.length} od ${vsi.length}`
      : `## E2E testi: uspešnih vseh ${vsi.length}`,
    '',
    '| Test | Izid | Trajanje |',
    '| --- | --- | --- |',
  );
  for (const test of vsi) {
    const ms = rezultati(test).reduce((vsota, r) => vsota + r.duration, 0);
    vrstice.push(
      `| ${test.title} | ${test.ok ? '✅ uspel' : '❌ padel'} | ${(ms / 1000).toFixed(1)} s |`,
    );
  }

  // napaka padlega testa: prvih 12 vrstic, brez barvnih kod terminala
  for (const test of padli) {
    const napaka = rezultati(test).find((r) => r.error)?.error?.message ?? '';
    const kratka = napaka
      .replace(/\u001b\[[0-9;]*m/g, '')
      .split('\n')
      .slice(0, 12)
      .join('\n');
    vrstice.push('', `**${test.title}**`, '```', kratka, '```');
  }
  if (padli.length && POSNETKI_URL) {
    vrstice.push('', `Videoposnetki padlih testov: [e2e-posnetki](${POSNETKI_URL})`);
  }
}

const povezave = [
  POROCILO_URL && `[Poročilo HTML](${POROCILO_URL})`,
  ZAGON_URL && `[Zagon](${ZAGON_URL})`,
];
vrstice.push('', povezave.filter(Boolean).join(' · '));

console.log(vrstice.join('\n'));
