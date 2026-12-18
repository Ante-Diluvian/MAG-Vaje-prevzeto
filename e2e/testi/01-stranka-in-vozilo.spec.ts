import {
  VODJA,
  expect,
  odjava,
  odpriStran,
  oznaka,
  prijava,
  shraniOkno,
  stolpec,
  test,
  vrstica,
} from './pomocniki.ts';

// UZ-01 prijava, UZ-02 omejitev po vlogi, UZ-03 dodajanje stranke, UZ-04 vozilo stranki,
// UZ-12 stranka vidi svoja vozila
test('vodja doda stranko in njeno vozilo, stranka po prijavi vidi samo svoje vozilo in omejen meni', async ({
  page,
}) => {
  const o = oznaka();
  const stranka = {
    ime: 'Eva',
    priimek: `Novak ${o}`,
    email: `eva.${o.toLowerCase()}@e2e.si`,
    geslo: 'e2e-geslo-123',
  };
  const registrska = `E2E ${o}`;

  await prijava(page, VODJA.email, VODJA.geslo);

  // vodja doda stranko
  await odpriStran(page, 'Uporabniki');
  await page.getByRole('button', { name: 'Dodaj uporabnika' }).click();
  const okno = page.getByRole('dialog');
  await okno.getByLabel('Ime', { exact: true }).fill(stranka.ime);
  await okno.getByLabel('Priimek').fill(stranka.priimek);
  await okno.getByLabel('Email').fill(stranka.email);
  await okno.getByLabel('Geslo').fill(stranka.geslo);
  await okno.getByLabel('Vloga').selectOption('STRANKA');
  await shraniOkno(page);
  await expect(stolpec(vrstica(page, stranka.email), 3)).toHaveText('STRANKA');

  // vodja stranki doda vozilo
  await odpriStran(page, 'Vozila');
  await page.getByRole('button', { name: 'Dodaj vozilo' }).click();
  await okno.getByLabel('Lastnik').selectOption({ label: `${stranka.ime} ${stranka.priimek}` });
  await okno.getByLabel('Znamka').fill('Renault');
  await okno.getByLabel('Model').fill('Clio');
  await okno.getByLabel('Letnik').fill('2018');
  await okno.getByLabel('Registrska številka').fill(registrska);
  await shraniOkno(page);
  await expect(stolpec(vrstica(page, registrska), 3)).toHaveText(
    `${stranka.ime} ${stranka.priimek}`,
  );

  // stranka se prijavi: meni brez strani za osebje, med vozili samo njeno, brez urejanja
  await odjava(page);
  await prijava(page, stranka.email, stranka.geslo);
  await expect(page.getByRole('navigation').getByRole('link')).toHaveText([
    'Nalogi',
    'Vozila',
    'Računi',
    'Zahtevki',
  ]);
  await odpriStran(page, 'Vozila');
  await expect(page.getByRole('row')).toHaveCount(2); // glava in eno vozilo
  await expect(vrstica(page, registrska)).toContainText('Renault Clio');
  await expect(page.getByRole('button', { name: 'Dodaj vozilo' })).toHaveCount(0);

  // stran samo za vodjo jo vrne na začetno stran
  await page.goto('/uporabniki');
  await expect(page).toHaveURL(/\/nalogi$/);
});
