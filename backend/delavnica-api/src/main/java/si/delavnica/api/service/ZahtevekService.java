package si.delavnica.api.service;

import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import si.delavnica.api.dto.NovZahtevekDto;
import si.delavnica.api.dto.PretvorbaDto;
import si.delavnica.api.dto.ZahtevekDto;
import si.delavnica.api.model.DelovniNalog;
import si.delavnica.api.model.Uporabnik;
import si.delavnica.api.model.Uporabnik.Vloga;
import si.delavnica.api.model.Zahtevek;
import si.delavnica.api.model.Zahtevek.Stanje;
import si.delavnica.api.repository.VoziloRepository;
import si.delavnica.api.repository.ZahtevekRepository;

// Zahtevek za servis (UZ-20): stranka ga odda, vodja ga pretvori v delovni nalog.
// Pravila so v docs/specs/002-zahtevek-za-servis/spec.md.
@Service
@RequiredArgsConstructor
public class ZahtevekService {

	// najprej oddani, nato pretvorjeni; znotraj stanja od najnovejšega
	private static final Comparator<Zahtevek> VRSTNI_RED = Comparator.comparing(Zahtevek::getStanje)
			.thenComparing(Zahtevek::getDatumOddaje, Comparator.nullsLast(Comparator.reverseOrder()));

	private final ZahtevekRepository zahtevki;
	private final VoziloRepository vozila;
	private final NalogService nalogi;

	public List<ZahtevekDto> getAll(Jwt jwt) {
		var seznam = Zeton.vloga(jwt) == Vloga.STRANKA
				? zahtevki.findByVoziloLastnikId(Zeton.uporabnikId(jwt))
				: zahtevki.findAll();
		return seznam.stream().sorted(VRSTNI_RED).map(ZahtevekService::dto).toList();
	}

	// Vnos se preveri tu (ne z @Valid), da stranka vidi slovensko sporočilo. Tuje vozilo je 404 kot neobstoječe.
	public ZahtevekDto oddaj(NovZahtevekDto vnos, Jwt jwt) {
		if (vnos.voziloId() == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Izberi vozilo");
		}
		if (vnos.opis() == null || vnos.opis().isBlank()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Opis težave ne sme biti prazen");
		}
		var strankaId = Zeton.uporabnikId(jwt);
		var vozilo = vozila.findById(vnos.voziloId())
				.filter(v -> v.getLastnik() != null && v.getLastnik().getId().equals(strankaId))
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vozilo ne obstaja"));

		var zahtevek = new Zahtevek();
		zahtevek.setVozilo(vozilo);
		zahtevek.setOpis(vnos.opis().trim());
		return dto(zahtevki.save(zahtevek));
	}

	// Nalog odpre obstoječi NalogService (preveri mehanika, stanje ODPRT, današnji datum).
	// Zahtevek se označi šele, ko nalog nastane; ob napaki se transakcija razveljavi.
	@Transactional
	public ZahtevekDto pretvori(UUID id, PretvorbaDto vnos) {
		var zahtevek = zahtevki.findById(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Zahtevek ne obstaja"));
		if (zahtevek.getStanje() == Stanje.PRETVORJEN) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Zahtevek je že pretvorjen v nalog");
		}
		if (vnos.mehanikId() == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Izberi mehanika");
		}

		var mehanik = new Uporabnik();
		mehanik.setId(vnos.mehanikId());
		var nalog = new DelovniNalog();
		nalog.setVozilo(zahtevek.getVozilo());
		nalog.setMehanik(mehanik);
		nalog.setOpis(zahtevek.getOpis());

		zahtevek.setNalog(nalogi.ustvari(nalog));
		zahtevek.setStanje(Stanje.PRETVORJEN);
		return dto(zahtevki.save(zahtevek));
	}

	private static ZahtevekDto dto(Zahtevek zahtevek) {
		var vozilo = zahtevek.getVozilo();
		var lastnik = vozilo.getLastnik();
		return new ZahtevekDto(zahtevek.getId(), vozilo.getId(), vozilo.getRegistrska(),
				vozilo.getZnamka() + " " + vozilo.getModel(),
				lastnik == null ? null : lastnik.getIme() + " " + lastnik.getPriimek(),
				zahtevek.getOpis(), zahtevek.getStanje(), zahtevek.getDatumOddaje(),
				zahtevek.getNalog() == null ? null : zahtevek.getNalog().getId());
	}
}
