package si.delavnica.api.controller;

import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import si.delavnica.api.dto.NovZahtevekDto;
import si.delavnica.api.dto.PretvorbaDto;
import si.delavnica.api.dto.ZahtevekDto;
import si.delavnica.api.service.ZahtevekService;

// Zahtevki za servis (UZ-20). Pravice so v SecurityConfig: seznam STRANKA in VODJA, oddaja STRANKA, pretvorba VODJA.
@RestController
@RequestMapping("/api/zahtevki")
@RequiredArgsConstructor
public class ZahtevekController {

	private final ZahtevekService zahtevki;

	@GetMapping
	List<ZahtevekDto> getAll(@AuthenticationPrincipal Jwt jwt) {
		return zahtevki.getAll(jwt);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	ZahtevekDto oddaj(@RequestBody NovZahtevekDto zahtevek, @AuthenticationPrincipal Jwt jwt) {
		return zahtevki.oddaj(zahtevek, jwt);
	}

	@PostMapping("/{id}/nalog")
	@ResponseStatus(HttpStatus.CREATED)
	ZahtevekDto pretvori(@PathVariable UUID id, @RequestBody PretvorbaDto pretvorba) {
		return zahtevki.pretvori(id, pretvorba);
	}
}
