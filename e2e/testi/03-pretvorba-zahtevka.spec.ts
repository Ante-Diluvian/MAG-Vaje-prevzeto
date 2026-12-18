import {
  Api,
  VODJA,
  expect,
  imeInPriimek,
  odjava,
  odpriStran,
  oznaka,
  prijava,
  shraniOkno,
  stolpec,
  test,
  vrstica,
} from './pomocniki.ts';

// UZ-20 pretvorba zahtevka v nalog, UZ-06 odprt nalog, UZ-16 filter po registrski,
// mehanik vidi samo svoje naloge
test('vodja iz zahtevka ustvari nalog za mehanika, ki ga po prijavi najde med svojimi nalogi', async ({
  page,
  api,
}) => {
  const stranka = await api.ustvariUporabnika('STRANKA');
  const mehanik = await api.ustvariUporabnika('MEHANIK');
  const vozilo = await api.ustvariVozilo(stranka);
  const opis = `Motor ne vžge ${oznaka()}`;
  const strankaApi = await Api.prijava(stranka.email, stranka.geslo);
  await strankaApi.oddajZahtevek(vozilo, opis);
  await strankaApi.zapri();

  // vodja zahtevek pretvori v nalog in izbere mehanika
  await prijava(page, VODJA.email, VODJA.geslo);
  await odpriStran(page, 'Zahtevki');
  const zahtevek = vrstica(page, opis);
  await expect(stolpec(zahtevek, 4)).toHaveText('Oddan');
  await zahtevek.getByRole('button', { name: 'Ustvari nalog' }).click();
  await page
    .getByRole('dialog')
    .getByLabel('Mehanik')
    .selectOption({ label: imeInPriimek(mehanik) });
  await shraniOkno(page);
  await expect(stolpec(zahtevek, 4)).toHaveText('Pretvorjen');
  await expect(zahtevek.getByRole('button', { name: 'Ustvari nalog' })).toHaveCount(0);

  // nov nalog je med nalogi: odprt, dodeljen izbranemu mehaniku
  await odpriStran(page, 'Nalogi');
  await page.getByLabel('Registrska').fill(vozilo.registrska);
  await expect(page.getByRole('row')).toHaveCount(2); // glava in en nalog
  const nalog = vrstica(page, opis);
  await expect(stolpec(nalog, 2)).toHaveText(imeInPriimek(mehanik));
  await expect(stolpec(nalog, 4)).toHaveText('Odprt');

  // mehanik po prijavi vidi nalog (in samo svoje naloge)
  await odjava(page);
  await prijava(page, mehanik.email, mehanik.geslo);
  await expect(page.getByRole('row')).toHaveCount(2);
  await expect(stolpec(vrstica(page, opis), 4)).toHaveText('Odprt');
});
