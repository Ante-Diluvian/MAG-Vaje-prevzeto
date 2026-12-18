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

// UZ-07 sprememba stanja, UZ-08 opravljeno delo in ure, UZ-09 del na nalogu zmanjša zalogo
test('mehanik na nalog doda del, vpiše opravljeno delo in ga zaključi, zaloga dela se zmanjša', async ({
  page,
  api,
}) => {
  const stranka = await api.ustvariUporabnika('STRANKA');
  const mehanik = await api.ustvariUporabnika('MEHANIK');
  const vozilo = await api.ustvariVozilo(stranka);
  const del = await api.ustvariDel(30, 10);
  const opis = `Redni servis ${oznaka()}`;
  await api.ustvariNalog(vozilo, mehanik, opis);

  await prijava(page, mehanik.email, mehanik.geslo);
  await vrstica(page, opis).click();
  const podrobnosti = page.locator('section');
  await expect(podrobnosti).toContainText(`Težava: ${opis}`);

  // del iz kataloga na nalog
  await podrobnosti.getByRole('button', { name: 'Dodaj del' }).click();
  const okno = page.getByRole('dialog');
  await okno.getByLabel('Rezervni del').selectOption({ label: `${del.naziv} (zaloga 10)` });
  await okno.getByLabel('Količina').fill('3');
  await shraniOkno(page);
  const postavka = vrstica(podrobnosti, del.naziv);
  await expect(stolpec(postavka, 1)).toHaveText('3');
  await expect(stolpec(postavka, 2)).toHaveText('30 €');

  // opravljeno delo, ure in zaključek
  await podrobnosti.getByLabel('Stanje').selectOption('ZAKLJUCEN');
  await podrobnosti.getByLabel('Opis opravljenega dela').fill('Zamenjano olje in oljni filter');
  await podrobnosti.getByLabel('Ure dela').fill('2');
  await podrobnosti.getByRole('button', { name: 'Shrani' }).click();
  await expect(stolpec(vrstica(page, opis), 4)).toHaveText('Zaključen');

  // po osvežitvi so podatki shranjeni
  await page.reload();
  const nalog = vrstica(page, opis);
  await expect(stolpec(nalog, 4)).toHaveText('Zaključen');
  await nalog.click();
  await expect(podrobnosti.getByLabel('Opis opravljenega dela')).toHaveValue(
    'Zamenjano olje in oljni filter',
  );
  await expect(podrobnosti.getByLabel('Ure dela')).toHaveValue('2');
  await expect(stolpec(vrstica(podrobnosti, del.naziv), 1)).toHaveText('3');

  // zaloga v katalogu se je zmanjšala za porabljeno količino
  await odpriStran(page, 'Rezervni deli');
  await expect(stolpec(vrstica(page, del.sifra), 3)).toHaveText('7');
});
