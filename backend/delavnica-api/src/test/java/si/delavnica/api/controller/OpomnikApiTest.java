package si.delavnica.api.controller;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

// Pravice za /api/vozila/opomniki (UZ-19, SK4) s pravo varnostno konfiguracijo in bazo H2 (profil "test").
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OpomnikApiTest {

	private static final String POT = "/api/vozila/opomniki";

	@Autowired
	private MockMvc mvc;

	// uporabnik z dano vlogo, kot ga iz zahtevka "vloga" ustvari SecurityConfig
	private static JwtRequestPostProcessor prijavljen(String vloga) {
		return jwt().jwt(zeton -> zeton.subject(UUID.randomUUID().toString()).claim("vloga", vloga))
				.authorities(new SimpleGrantedAuthority("ROLE_" + vloga));
	}

	@Test
	void brezZetonaVrne401() throws Exception {
		mvc.perform(get(POT)).andExpect(status().isUnauthorized());
	}

	@Test
	void mehanikNeMoreVidetiOpomnikov() throws Exception {
		mvc.perform(get(POT).with(prijavljen("MEHANIK"))).andExpect(status().isForbidden());
	}

	@Test
	void strankaNeMoreVidetiOpomnikov() throws Exception {
		mvc.perform(get(POT).with(prijavljen("STRANKA"))).andExpect(status().isForbidden());
	}

	@Test
	void vodjaDobiSeznamOpomnikov() throws Exception {
		mvc.perform(get(POT).with(prijavljen("VODJA")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$").isArray());
	}
}
