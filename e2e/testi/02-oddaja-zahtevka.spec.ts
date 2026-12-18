import {
  expect,
  odpriStran,
  oznaka,
  prijava,
  shraniOkno,
  stolpec,
  test,
  vrstica,
} from './pomocniki.ts';

// UZ-20: stranka odda zahtevek za servis svojega vozila
test('stranka odda zahtevek za servis in ga po osvežitvi strani najde med svojimi zahtevki', async ({
  page,
  api,
}) => {
  const stranka = await api.ustvariUporabnika('STRANKA');
  const vozilo = await api.ustvariVozilo(stranka);
  const opis = `Cvili zadnja zavora ${oznaka()}`;

  await prijava(page, stranka.email, stranka.geslo);
  await odpriStran(page, 'Zahtevki');
  await expect(page.getByText('Ni zahtevkov.')).toBeVisible();

  await page.getByRole('button', { name: 'Nov zahtevek' }).click();
  const okno = page.getByRole('dialog');
  await okno
    .getByLabel('Vozilo')
    .selectOption({ label: `${vozilo.registrska} (${vozilo.znamka} ${vozilo.model})` });
  await okno.getByLabel('Opis težave').fill(opis);
  await shraniOkno(page);
  await expect(vrstica(page, opis)).toBeVisible();

  // zahtevek je shranjen na strežniku: po osvežitvi je še vedno na seznamu in čaka na vodjo
  await page.reload();
  await expect(page).toHaveURL(/\/zahtevki$/);
  await expect(page.getByRole('row')).toHaveCount(2); // glava in en zahtevek
  const zahtevek = vrstica(page, opis);
  await expect(zahtevek).toContainText(vozilo.registrska);
  await expect(stolpec(zahtevek, 3)).toHaveText('Oddan');
});
