package si.delavnica.api.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import si.delavnica.api.dto.OpomnikDto;
import si.delavnica.api.model.DelovniNalog;
import si.delavnica.api.model.DelovniNalog.Stanje;
import si.delavnica.api.model.Uporabnik;
import si.delavnica.api.model.Uporabnik.Vloga;
import si.delavnica.api.model.Vozilo;
import si.delavnica.api.repository.DelovniNalogRepository;
import si.delavnica.api.repository.VoziloRepository;

// Opomnik za servis (UZ-19): sprejemni kriteriji SK1, SK2, SK3, SK5 in SK6 iz docs/specs/001-opomnik-za-servis.
@ExtendWith(MockitoExtension.class)
class OpomnikServiceTest {

	private static final LocalDate DANES = LocalDate.of(2026, 12, 4);
	private static final LocalDate MEJA = LocalDate.of(2025, 12, 4);

	@Mock
	private VoziloRepository vozila;

	@Mock
	private DelovniNalogRepository nalogi;

	@InjectMocks
	private OpomnikService storitev;

	private final Uporabnik lastnik = Podatki.uporabnik(Vloga.STRANKA);
	private final Uporabnik mehanik = Podatki.uporabnik(Vloga.MEHANIK);

	private DelovniNalog nalog(Vozilo vozilo, LocalDate datumOdprtja, Stanje stanje) {
		var nalog = Podatki.nalog(vozilo, mehanik, stanje);
		nalog.setDatumOdprtja(datumOdprtja);
		return nalog;
	}

	private List<OpomnikDto> opomniki(List<Vozilo> vsaVozila, List<DelovniNalog> vsiNalogi) {
		when(vozila.findAll()).thenReturn(vsaVozila);
		when(nalogi.findAll()).thenReturn(vsiNalogi);
		return storitev.opomniki(DANES);
	}

	@Test
	void voziloBrezNalogaJeNaSeznamuBrezDatumaZadnjegaNaloga() {
		var vozilo = Podatki.vozilo(lastnik, "LJ 11-111");

		assertThat(opomniki(List.of(vozilo), List.of()))
				.singleElement()
				.satisfies(opomnik -> {
					assertThat(opomnik.voziloId()).isEqualTo(vozilo.getId());
					assertThat(opomnik.zadnjiNalog()).isNull();
				});
	}

	@Test
	void voziloZNalogiStarejsimiOd12MesecevJeNaSeznamuZDatumomZadnjegaNaloga() {
		var vozilo = Podatki.vozilo(lastnik, "LJ 11-111");
		var starejsi = nalog(vozilo, LocalDate.of(2024, 5, 10), Stanje.OBRACUNAN);
		var zadnji = nalog(vozilo, LocalDate.of(2025, 3, 14), Stanje.OBRACUNAN);

		assertThat(opomniki(List.of(vozilo), List.of(zadnji, starejsi)))
				.extracting(OpomnikDto::zadnjiNalog)
				.containsExactly(LocalDate.of(2025, 3, 14));
	}

	@Test
	void voziloZNedavnimNalogomNiNaSeznamuTudiCeImaStarejse() {
		var vozilo = Podatki.vozilo(lastnik, "LJ 11-111");
		var star = nalog(vozilo, LocalDate.of(2023, 1, 1), Stanje.OBRACUNAN);
		var nedaven = nalog(vozilo, LocalDate.of(2026, 6, 1), Stanje.ZAKLJUCEN);

		assertThat(opomniki(List.of(vozilo), List.of(star, nedaven))).isEmpty();
	}

	@Test
	void stanjeNedavnegaNalogaNeVplivaNaIzlocitev() {
		var odprt = Podatki.vozilo(lastnik, "LJ 11-111");
		var obracunan = Podatki.vozilo(lastnik, "LJ 22-222");

		assertThat(opomniki(List.of(odprt, obracunan), List.of(
				nalog(odprt, DANES, Stanje.ODPRT),
				nalog(obracunan, LocalDate.of(2026, 1, 15), Stanje.OBRACUNAN)))).isEmpty();
	}

	@Test
	void nalogNaMejniDatumVoziloIzlociNalogDanPrejNe() {
		var naMeji = Podatki.vozilo(lastnik, "LJ 11-111");
		var danPrej = Podatki.vozilo(lastnik, "LJ 22-222");

		assertThat(opomniki(List.of(naMeji, danPrej), List.of(
				nalog(naMeji, MEJA, Stanje.OBRACUNAN),
				nalog(danPrej, MEJA.minusDays(1), Stanje.OBRACUNAN))))
				.extracting(OpomnikDto::registrska)
				.containsExactly("LJ 22-222");
	}

	@Test
	void seznamJeRazvrscenOdVozilBrezNalogaDoNajstarejsegaServisa() {
		var brezNalogaB = Podatki.vozilo(lastnik, "MB 22-222");
		var brezNalogaA = Podatki.vozilo(lastnik, "CE 11-111");
		var lani = Podatki.vozilo(lastnik, "LJ 33-333");
		var predDvemaLetoma = Podatki.vozilo(lastnik, "KR 44-444");

		assertThat(opomniki(List.of(lani, brezNalogaB, predDvemaLetoma, brezNalogaA), List.of(
				nalog(lani, LocalDate.of(2025, 6, 1), Stanje.OBRACUNAN),
				nalog(predDvemaLetoma, LocalDate.of(2024, 6, 1), Stanje.OBRACUNAN))))
				.extracting(OpomnikDto::registrska)
				.containsExactly("CE 11-111", "MB 22-222", "KR 44-444", "LJ 33-333");
	}

	@Test
	void opomnikVsebujePodatkeVozilaInKontaktLastnika() {
		lastnik.setIme("Janez");
		lastnik.setPriimek("Novak");
		lastnik.setEmail("janez@example.com");
		lastnik.setTelefon("041 123 456");
		var vozilo = Podatki.vozilo(lastnik, "LJ 11-111");

		assertThat(opomniki(List.of(vozilo), List.of()))
				.containsExactly(new OpomnikDto(vozilo.getId(), "LJ 11-111", "VW", "Golf", "Janez Novak",
						"janez@example.com", "041 123 456", null));
	}
}
