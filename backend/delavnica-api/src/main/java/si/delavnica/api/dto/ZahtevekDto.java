package si.delavnica.api.dto;

import java.time.LocalDate;
import java.util.UUID;
import si.delavnica.api.model.Zahtevek.Stanje;

// Zahtevek za servis v odgovoru API-ja (UZ-20). vozilo je "znamka model", stranka je lastnik vozila.
public record ZahtevekDto(UUID id, UUID voziloId, String registrska, String vozilo, String stranka, String opis,
		Stanje stanje, LocalDate datumOddaje, UUID nalogId) {}
