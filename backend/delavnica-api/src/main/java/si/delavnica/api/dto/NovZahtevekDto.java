package si.delavnica.api.dto;

import java.util.UUID;

// Oddaja zahtevka za servis (stranka). Vnos preveri ZahtevekService, da so sporočila v slovenščini.
public record NovZahtevekDto(UUID voziloId, String opis) {}
