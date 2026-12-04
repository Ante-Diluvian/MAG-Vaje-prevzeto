package si.delavnica.api.dto;

import java.time.LocalDate;
import java.util.UUID;

// Vrstica opomnika za servis (UZ-19). zadnjiNalog je null, če vozilo še ni imelo naloga.
public record OpomnikDto(UUID voziloId, String registrska, String znamka, String model, String lastnik,
		String email, String telefon, LocalDate zadnjiNalog) {}
