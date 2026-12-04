package si.delavnica.api.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import si.delavnica.api.model.Zahtevek;
import java.util.List;
import java.util.UUID;

public interface ZahtevekRepository extends JpaRepository<Zahtevek, UUID> {
	List<Zahtevek> findByVoziloLastnikId(UUID lastnikId);
}
