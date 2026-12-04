package si.delavnica.api.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import si.delavnica.api.model.Uporabnik;
import si.delavnica.api.model.Uporabnik.Vloga;
import si.delavnica.api.model.Vozilo;
import si.delavnica.api.repository.UporabnikRepository;
import si.delavnica.api.repository.VoziloRepository;

// Zahtevki za servis (UZ-20) s pravo varnostno konfiguracijo in bazo H2 (profil "test"):
// pravice (SK3, SK7) in celoten potek od oddaje do naloga (SK1, SK4, SK5).
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ZahtevekApiTest {

	private static final String POT = "/api/zahtevki";

	@Autowired
	private MockMvc mvc;

	@Autowired
	private UporabnikRepository uporabniki;

	@Autowired
	private VoziloRepository vozila;

	// uporabnik z dano vlogo, kot ga iz zahtevka "vloga" ustvari SecurityConfig
	private static JwtRequestPostProcessor prijavljen(String vloga, UUID id) {
		return jwt().jwt(zeton -> zeton.subject(id.toString()).claim("vloga", vloga))
				.authorities(new SimpleGrantedAuthority("ROLE_" + vloga));
	}

	private static JwtRequestPostProcessor prijavljen(String vloga) {
		return prijavljen(vloga, UUID.randomUUID());
	}

	private Uporabnik shraniUporabnika(Vloga vloga) {
		var uporabnik = new Uporabnik();
		uporabnik.setEmail(UUID.randomUUID() + "@test.si");
		uporabnik.setIme("Testni");
		uporabnik.setPriimek(vloga.name());
		uporabnik.setVloga(vloga);
		return uporabniki.save(uporabnik);
	}

	@Test
	void brezZetonaVrne401() throws Exception {
		mvc.perform(get(POT)).andExpect(status().isUnauthorized());
	}

	@Test
	void mehanikNeVidiZahtevkov() throws Exception {
		mvc.perform(get(POT).with(prijavljen("MEHANIK"))).andExpect(status().isForbidden());
	}

	@Test
	void vodjaNeMoreOddatiZahtevka() throws Exception {
		mvc.perform(post(POT).with(prijavljen("VODJA")).contentType(MediaType.APPLICATION_JSON).content("{}"))
				.andExpect(status().isForbidden());
	}

	@Test
	void strankaInMehanikNeMoretaPretvoritiZahtevka() throws Exception {
		for (var vloga : new String[] {"STRANKA", "MEHANIK"}) {
			mvc.perform(post(POT + "/" + UUID.randomUUID() + "/nalog").with(prijavljen(vloga))
					.contentType(MediaType.APPLICATION_JSON).content("{}"))
					.andExpect(status().isForbidden());
		}
	}

	@Test
	void strankaOddaZahtevekVodjaGaPretvoriVNalogDrugaPretvorbaVrne409() throws Exception {
		var stranka = shraniUporabnika(Vloga.STRANKA);
		var mehanik = shraniUporabnika(Vloga.MEHANIK);
		var vozilo = new Vozilo();
		vozilo.setLastnik(stranka);
		vozilo.setZnamka("Škoda");
		vozilo.setModel("Octavia");
		vozilo.setLetnik(2018);
		vozilo.setRegistrska("LJ ZAH-01");
		vozilo = vozila.save(vozilo);
		var vodja = prijavljen("VODJA");

		// stranka odda zahtevek
		var odgovor = mvc.perform(post(POT).with(prijavljen("STRANKA", stranka.getId()))
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"voziloId\":\"" + vozilo.getId() + "\",\"opis\":\"Cvili pri zaviranju\"}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.stanje").value("ODDAN"))
				.andExpect(jsonPath("$.datumOddaje").value(LocalDate.now().toString()))
				.andReturn().getResponse().getContentAsString();
		String id = JsonPath.read(odgovor, "$.id");

		// stranka in vodja ga vidita
		mvc.perform(get(POT).with(prijavljen("STRANKA", stranka.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.id == '" + id + "')]").exists());
		mvc.perform(get(POT).with(vodja))
				.andExpect(jsonPath("$[?(@.id == '" + id + "')].stranka").value("Testni STRANKA"));

		// vodja ga pretvori v nalog
		var pretvorba = "{\"mehanikId\":\"" + mehanik.getId() + "\"}";
		var pretvorjen = mvc.perform(post(POT + "/" + id + "/nalog").with(vodja)
						.contentType(MediaType.APPLICATION_JSON).content(pretvorba))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.stanje").value("PRETVORJEN"))
				.andReturn().getResponse().getContentAsString();
		String nalogId = JsonPath.read(pretvorjen, "$.nalogId");
		assertThat(nalogId).isNotNull();

		// nalog ima vozilo in opis zahtevka ter je odprt
		mvc.perform(get("/api/nalogi/" + nalogId).with(vodja))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.stanje").value("ODPRT"))
				.andExpect(jsonPath("$.opis").value("Cvili pri zaviranju"))
				.andExpect(jsonPath("$.registrska").value("LJ ZAH-01"))
				.andExpect(jsonPath("$.datumOdprtja").value(LocalDate.now().toString()));

		// druge pretvorbe ni
		mvc.perform(post(POT + "/" + id + "/nalog").with(vodja)
						.contentType(MediaType.APPLICATION_JSON).content(pretvorba))
				.andExpect(status().isConflict());
	}
}
