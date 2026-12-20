import {
  Api,
  VODJA,
  expect,
  odjava,
  odpriStran,
  oznaka,
  prijava,
  stolpec,
  test,
  vrstica,
} from './pomocniki.ts';

// UZ-11 izdaja računa, UZ-14 označitev plačila, UZ-13 stranka vidi svoje račune
test('vodja izda račun za zaključen nalog in ga označi kot plačanega, stranka ga vidi med svojimi računi', async ({
  page,
  api,
}) => {
  const stranka = await api.ustvariUporabnika('STRANKA');
  const mehanik = await api.ustvariUporabnika('MEHANIK');
  const vozilo = await api.ustvariVozilo(stranka);
  const del = await api.ustvariDel(30, 10);
  const opis = `Menjava zavornih ploščic ${oznaka()}`;
  const { id: nalogId } = await api.ustvariNalog(vozilo, mehanik, opis);

  // mehanik je nalog opravil: 2 dela po 30 € in 2 uri dela
  const mehanikApi = await Api.prijava(mehanik.email, mehanik.geslo);
  await mehanikApi.dodajDel(nalogId, del, 2);
  await mehanikApi.posodobiNalog(nalogId, {
    stanje: 'ZAKLJUCEN',
    opisDela: 'Zamenjane ploščice spredaj',
    ureDela: 2,
  });
  await mehanikApi.zapri();
  const znesek = '160 €'; // 2 × 30 € + 2 h × 50 €/h, prvi račun stranke je brez popusta

  // vodja izda račun
  await prijava(page, VODJA.email, VODJA.geslo);
  await page.getByLabel('Registrska').fill(vozilo.registrska);
  const nalog = vrstica(page, opis);
  await expect(stolpec(nalog, 4)).toHaveText('Zaključen');
  await nalog.click();
  const podrobnosti = page.locator('section');
  await podrobnosti.getByRole('button', { name: 'Izdaj račun' }).click();
  await expect(stolpec(nalog, 4)).toHaveText('Obračunan');
  await expect(podrobnosti.getByRole('button', { name: 'Izdaj račun' })).toHaveCount(0);

  // račun je med računi, vodja ga označi kot plačanega
  await odpriStran(page, 'Računi');
  const racun = vrstica(page, vozilo.registrska);
  await expect(stolpec(racun, 2)).toHaveText(opis);
  await expect(stolpec(racun, 3)).toHaveText(znesek);
  await racun.getByRole('button', { name: 'Označi kot plačan' }).click();
  await expect(stolpec(racun, 4)).toHaveText('Da');

  // stranka po prijavi vidi svoj račun kot plačan, brez možnosti spreminjanja
  await odjava(page);
  await prijava(page, stranka.email, stranka.geslo);
  await odpriStran(page, 'Računi');
  await expect(page.getByRole('row')).toHaveCount(2); // glava in en račun
  const racunStranke = vrstica(page, vozilo.registrska);
  await expect(stolpec(racunStranke, 3)).toHaveText(znesek);
  await expect(stolpec(racunStranke, 4)).toHaveText('Da');
  await expect(page.getByRole('button', { name: 'Označi kot plačan' })).toHaveCount(0);
});
