package si.delavnica.api.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;
import java.time.LocalDate;

// Zahtevek stranke za servis vozila (UZ-20). Vodja ga pretvori v delovni nalog.
@Entity
@Getter
@Setter
public class Zahtevek extends BaseEntity {

	public enum Stanje { ODDAN, PRETVORJEN }

	@NotNull
	@ManyToOne
	private Vozilo vozilo;

	@NotBlank
	private String opis;

	@Enumerated(EnumType.STRING)
	private Stanje stanje = Stanje.ODDAN;

	private LocalDate datumOddaje = LocalDate.now();

	// nalog, ki je nastal ob pretvorbi; dokler je zahtevek ODDAN, je null
	@OneToOne
	private DelovniNalog nalog;
}
