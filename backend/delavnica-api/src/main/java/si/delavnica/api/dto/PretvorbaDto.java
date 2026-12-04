package si.delavnica.api.dto;

import java.util.UUID;

// Pretvorba zahtevka v delovni nalog (vodja): mehanik, ki mu bo nalog dodeljen.
public record PretvorbaDto(UUID mehanikId) {}
