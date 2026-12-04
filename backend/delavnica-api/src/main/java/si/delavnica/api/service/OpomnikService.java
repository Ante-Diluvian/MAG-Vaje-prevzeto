package si.delavnica.api.service;

import static java.util.Comparator.naturalOrder;
import static java.util.Comparator.nullsFirst;
import static java.util.Comparator.nullsLast;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import si.delavnica.api.dto.OpomnikDto;
import si.delavnica.api.model.DelovniNalog;
import si.delavnica.api.model.Vozilo;
import si.delavnica.api.repository.DelovniNalogRepository;
import si.delavnica.api.repository.VoziloRepository;

// Opomnik za servis (UZ-19): vozila, ki v zadnjih 12 mesecih niso imela naloga.
// Pravila so v docs/specs/001-opomnik-za-servis/spec.md.
@Service
@RequiredArgsConstructor
public class OpomnikService {

	static final int MESECEV_BREZ_SERVISA = 12;

	private final VoziloRepository vozila;
	private final DelovniNalogRepository nalogi;

	public List<OpomnikDto> opomniki() {
		return opomniki(LocalDate.now());
	}

	// Nalog, odprt na mejni datum ali kasneje, je nedaven in vozilo izloči ne glede na stanje naloga.
	// Vozila brez naloga so na začetku, nato od najdlje neservisiranega.
	List<OpomnikDto> opomniki(LocalDate danes) {
		var meja = danes.minusMonths(MESECEV_BREZ_SERVISA);
		Map<UUID, LocalDate> zadnjiNalog = nalogi.findAll().stream()
				.filter(n -> n.getDatumOdprtja() != null)
				.collect(Collectors.toMap(n -> n.getVozilo().getId(), DelovniNalog::getDatumOdprtja,
						(prvi, drugi) -> prvi.isAfter(drugi) ? prvi : drugi));

		return vozila.findAll().stream()
				.map(vozilo -> opomnik(vozilo, zadnjiNalog.get(vozilo.getId())))
				.filter(opomnik -> opomnik.zadnjiNalog() == null || opomnik.zadnjiNalog().isBefore(meja))
				.sorted(Comparator.comparing(OpomnikDto::zadnjiNalog, nullsFirst(naturalOrder()))
						.thenComparing(OpomnikDto::registrska, nullsLast(naturalOrder())))
				.toList();
	}

	private static OpomnikDto opomnik(Vozilo vozilo, LocalDate zadnjiNalog) {
		var lastnik = vozilo.getLastnik();
		if (lastnik == null) {
			return new OpomnikDto(vozilo.getId(), vozilo.getRegistrska(), vozilo.getZnamka(), vozilo.getModel(),
					null, null, null, zadnjiNalog);
		}
		return new OpomnikDto(vozilo.getId(), vozilo.getRegistrska(), vozilo.getZnamka(), vozilo.getModel(),
				lastnik.getIme() + " " + lastnik.getPriimek(), lastnik.getEmail(), lastnik.getTelefon(), zadnjiNalog);
	}
}
