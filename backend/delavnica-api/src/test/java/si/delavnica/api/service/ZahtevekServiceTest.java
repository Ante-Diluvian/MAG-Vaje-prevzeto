package si.delavnica.api.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import si.delavnica.api.dto.NovZahtevekDto;
import si.delavnica.api.dto.PretvorbaDto;
import si.delavnica.api.dto.ZahtevekDto;
import si.delavnica.api.model.DelovniNalog;
import si.delavnica.api.model.Uporabnik;
import si.delavnica.api.model.Uporabnik.Vloga;
import si.delavnica.api.model.Vozilo;
import si.delavnica.api.model.Zahtevek;
import si.delavnica.api.model.Zahtevek.Stanje;
import si.delavnica.api.repository.VoziloRepository;
import si.delavnica.api.repository.ZahtevekRepository;

// Zahtevek za servis (UZ-20): sprejemni kriteriji SK1–SK6 iz docs/specs/002-zahtevek-za-servis.
@ExtendWith(MockitoExtension.class)
class ZahtevekServiceTest {

	@Mock
	private ZahtevekRepository zahtevki;

	@Mock
	private VoziloRepository vozila;

	@Mock
	private NalogService nalogi;

	@InjectMocks
	private ZahtevekService storitev;

	private final Uporabnik stranka = Podatki.uporabnik(Vloga.STRANKA);
	private final Uporabnik vodja = Podatki.uporabnik(Vloga.VODJA);
	private final Vozilo vozilo = Podatki.vozilo(stranka, "LJ 11-111");

	private static Zahtevek zahtevek(Vozilo vozilo, Stanje stanje, LocalDate datumOddaje, String opis) {
		var zahtevek = new Zahtevek();
		zahtevek.setId(UUID.randomUUID());
		zahtevek.setVozilo(vozilo);
		zahtevek.setStanje(stanje);
		zahtevek.setDatumOddaje(datumOddaje);
		zahtevek.setOpis(opis);
		return zahtevek;
	}

	private static void pricakujStatus(Runnable klic, HttpStatus status) {
		assertThatThrownBy(klic::run)
				.isInstanceOfSatisfying(ResponseStatusException.class,
						napaka -> assertThat(napaka.getStatusCode()).isEqualTo(status));
	}

	// --- oddaja (SK1, SK2) ---

	@Test
	void strankaOddaZahtevekZaSvojeVozilo() {
		when(vozila.findById(vozilo.getId())).thenReturn(Optional.of(vozilo));
		when(zahtevki.save(any())).thenAnswer(klic -> klic.getArgument(0));

		var oddan = storitev.oddaj(new NovZahtevekDto(vozilo.getId(), "  Cvili pri zaviranju  "), Podatki.zeton(stranka));

		assertThat(oddan.stanje()).isEqualTo(Stanje.ODDAN);
		assertThat(oddan.datumOddaje()).isEqualTo(LocalDate.now());
		assertThat(oddan.opis()).isEqualTo("Cvili pri zaviranju");
		assertThat(oddan.voziloId()).isEqualTo(vozilo.getId());
		assertThat(oddan.stranka()).isEqualTo("Ime Priimek");
		assertThat(oddan.nalogId()).isNull();
	}

	@Test
	void prazenOpisJeZavrnjen() {
		pricakujStatus(() -> storitev.oddaj(new NovZahtevekDto(vozilo.getId(), "   "), Podatki.zeton(stranka)),
				HttpStatus.BAD_REQUEST);
		verify(zahtevki, never()).save(any());
	}

	@Test
	void oddajaBrezVozilaJeZavrnjena() {
		pricakujStatus(() -> storitev.oddaj(new NovZahtevekDto(null, "Cvili"), Podatki.zeton(stranka)),
				HttpStatus.BAD_REQUEST);
		verify(zahtevki, never()).save(any());
	}

	@Test
	void zahtevekZaTujeVoziloVrne404() {
		var tujeVozilo = Podatki.vozilo(Podatki.uporabnik(Vloga.STRANKA), "MB 22-222");
		when(vozila.findById(tujeVozilo.getId())).thenReturn(Optional.of(tujeVozilo));

		pricakujStatus(() -> storitev.oddaj(new NovZahtevekDto(tujeVozilo.getId(), "Cvili"), Podatki.zeton(stranka)),
				HttpStatus.NOT_FOUND);
		verify(zahtevki, never()).save(any());
	}

	@Test
	void zahtevekZaNeobstojeceVoziloVrne404() {
		var id = UUID.randomUUID();
		when(vozila.findById(id)).thenReturn(Optional.empty());

		pricakujStatus(() -> storitev.oddaj(new NovZahtevekDto(id, "Cvili"), Podatki.zeton(stranka)), HttpStatus.NOT_FOUND);
		verify(zahtevki, never()).save(any());
	}

	// --- seznam (SK3) ---

	@Test
	void vodjaVidiVseZahtevke() {
		when(zahtevki.findAll()).thenReturn(List.of(zahtevek(vozilo, Stanje.ODDAN, LocalDate.now(), "Cvili")));

		assertThat(storitev.getAll(Podatki.zeton(vodja))).hasSize(1);
		verify(zahtevki, never()).findByVoziloLastnikId(any());
	}

	@Test
	void strankaVidiSamoZahtevkeZaSvojaVozila() {
		when(zahtevki.findByVoziloLastnikId(stranka.getId()))
				.thenReturn(List.of(zahtevek(vozilo, Stanje.ODDAN, LocalDate.now(), "Cvili")));

		assertThat(storitev.getAll(Podatki.zeton(stranka))).extracting(ZahtevekDto::opis).containsExactly("Cvili");
		verify(zahtevki, never()).findAll();
	}

	@Test
	void seznamImaNajprejOddaneNatoPretvorjeneOdNajnovejsega() {
		when(zahtevki.findAll()).thenReturn(List.of(
				zahtevek(vozilo, Stanje.ODDAN, LocalDate.of(2026, 11, 1), "oddan star"),
				zahtevek(vozilo, Stanje.PRETVORJEN, LocalDate.of(2026, 12, 1), "pretvorjen nov"),
				zahtevek(vozilo, Stanje.ODDAN, LocalDate.of(2026, 12, 3), "oddan nov"),
				zahtevek(vozilo, Stanje.PRETVORJEN, LocalDate.of(2026, 10, 1), "pretvorjen star")));

		assertThat(storitev.getAll(Podatki.zeton(vodja)))
				.extracting(ZahtevekDto::opis)
				.containsExactly("oddan nov", "oddan star", "pretvorjen nov", "pretvorjen star");
	}

	// --- pretvorba (SK4, SK5, SK6) ---

	@Test
	void pretvorbaUstvariNalogZVozilomInOpisomZahtevkaTerGaOznaci() {
		var zahtevek = zahtevek(vozilo, Stanje.ODDAN, LocalDate.now(), "Cvili pri zaviranju");
		var mehanikId = UUID.randomUUID();
		when(zahtevki.findById(zahtevek.getId())).thenReturn(Optional.of(zahtevek));
		when(nalogi.ustvari(any())).thenAnswer(klic -> {
			DelovniNalog nalog = klic.getArgument(0);
			nalog.setId(UUID.randomUUID());
			return nalog;
		});
		when(zahtevki.save(any())).thenAnswer(klic -> klic.getArgument(0));

		var pretvorjen = storitev.pretvori(zahtevek.getId(), new PretvorbaDto(mehanikId));

		var nalog = ArgumentCaptor.forClass(DelovniNalog.class);
		verify(nalogi).ustvari(nalog.capture());
		assertThat(nalog.getValue().getVozilo()).isSameAs(vozilo);
		assertThat(nalog.getValue().getOpis()).isEqualTo("Cvili pri zaviranju");
		assertThat(nalog.getValue().getMehanik().getId()).isEqualTo(mehanikId);
		assertThat(pretvorjen.stanje()).isEqualTo(Stanje.PRETVORJEN);
		assertThat(pretvorjen.nalogId()).isEqualTo(nalog.getValue().getId());
	}

	@Test
	void pretvorbaZePretvorjenegaZahtevkaVrne409() {
		var zahtevek = zahtevek(vozilo, Stanje.PRETVORJEN, LocalDate.now(), "Cvili");
		when(zahtevki.findById(zahtevek.getId())).thenReturn(Optional.of(zahtevek));

		pricakujStatus(() -> storitev.pretvori(zahtevek.getId(), new PretvorbaDto(UUID.randomUUID())), HttpStatus.CONFLICT);
		verify(nalogi, never()).ustvari(any());
	}

	@Test
	void pretvorbaNeobstojecegaZahtevkaVrne404() {
		var id = UUID.randomUUID();
		when(zahtevki.findById(id)).thenReturn(Optional.empty());

		pricakujStatus(() -> storitev.pretvori(id, new PretvorbaDto(UUID.randomUUID())), HttpStatus.NOT_FOUND);
		verify(nalogi, never()).ustvari(any());
	}

	@Test
	void pretvorbaBrezMehanikaVrne400() {
		var zahtevek = zahtevek(vozilo, Stanje.ODDAN, LocalDate.now(), "Cvili");
		when(zahtevki.findById(zahtevek.getId())).thenReturn(Optional.of(zahtevek));

		pricakujStatus(() -> storitev.pretvori(zahtevek.getId(), new PretvorbaDto(null)), HttpStatus.BAD_REQUEST);
		verify(nalogi, never()).ustvari(any());
		assertThat(zahtevek.getStanje()).isEqualTo(Stanje.ODDAN);
	}

	@Test
	void zahtevekOstaneOddanCeUporabnikNiMehanik() {
		var zahtevek = zahtevek(vozilo, Stanje.ODDAN, LocalDate.now(), "Cvili");
		when(zahtevki.findById(zahtevek.getId())).thenReturn(Optional.of(zahtevek));
		when(nalogi.ustvari(any()))
				.thenThrow(new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nalog je mogoče dodeliti samo mehaniku"));

		pricakujStatus(() -> storitev.pretvori(zahtevek.getId(), new PretvorbaDto(stranka.getId())), HttpStatus.BAD_REQUEST);
		assertThat(zahtevek.getStanje()).isEqualTo(Stanje.ODDAN);
		assertThat(zahtevek.getNalog()).isNull();
		verify(zahtevki, never()).save(any());
	}
}
