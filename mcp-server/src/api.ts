// Odjemalec za REST API backenda Mehanične delavnice.
// Prijavi se z računom agenta iz okoljskih spremenljivk prek obstoječe /api/prijava, žeton hrani
// samo v pomnilniku in se ob 401 (potečen žeton) enkrat ponovno prijavi.

export interface Nastavitve {
  apiUrl: string;
  email?: string;
  geslo?: string;
}

// Kar strežnik MCP potrebuje od API-ja (v testih se zamenja s ponaredkom).
export interface Api {
  get<T>(pot: string): Promise<T>;
  post<T>(pot: string, telo: unknown): Promise<T>;
}

// Napaka, ki jo vrne backend; sporočilo je v slovenščini (ResponseStatusException).
export class NapakaApi extends Error {
  readonly status: number;

  constructor(status: number, sporocilo: string) {
    super(status ? `Backend je zavrnil zahtevo (${status}): ${sporocilo}` : sporocilo);
    this.status = status;
  }
}

export function nastavitveIzOkolja(okolje: NodeJS.ProcessEnv = process.env): Nastavitve {
  return {
    apiUrl: (okolje.DELAVNICA_API_URL || 'http://localhost:8080').replace(/\/+$/, ''),
    email: okolje.DELAVNICA_AGENT_EMAIL,
    geslo: okolje.DELAVNICA_AGENT_GESLO,
  };
}

export class DelavnicaApi implements Api {
  private readonly nastavitve: Nastavitve;
  private readonly fetchFn: typeof fetch;
  private zeton: string | null = null;

  constructor(nastavitve: Nastavitve, fetchFn: typeof fetch = fetch) {
    this.nastavitve = nastavitve;
    this.fetchFn = fetchFn;
  }

  get<T>(pot: string): Promise<T> {
    return this.zahteva<T>('GET', pot);
  }

  post<T>(pot: string, telo: unknown): Promise<T> {
    return this.zahteva<T>('POST', pot, telo);
  }

  private async prijava(): Promise<string> {
    const { apiUrl, email, geslo } = this.nastavitve;
    if (!email || !geslo) {
      throw new NapakaApi(
        0,
        'Manjkata okoljski spremenljivki DELAVNICA_AGENT_EMAIL in DELAVNICA_AGENT_GESLO (glej mcp-server/README.md)',
      );
    }
    const odgovor = await this.fetchFn(`${apiUrl}/api/prijava`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, geslo }),
    });
    if (!odgovor.ok) {
      throw new NapakaApi(
        odgovor.status,
        odgovor.status === 401
          ? 'prijava agenta ni uspela, preveri DELAVNICA_AGENT_EMAIL in DELAVNICA_AGENT_GESLO'
          : await sporocilo(odgovor),
      );
    }
    const { token } = (await odgovor.json()) as { token: string };
    this.zeton = token;
    return token;
  }

  private async zahteva<T>(metoda: string, pot: string, telo?: unknown, ponovi = true): Promise<T> {
    const zeton = this.zeton ?? (await this.prijava());
    const odgovor = await this.fetchFn(`${this.nastavitve.apiUrl}${pot}`, {
      method: metoda,
      headers: {
        Authorization: `Bearer ${zeton}`,
        ...(telo === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: telo === undefined ? undefined : JSON.stringify(telo),
    });
    if (odgovor.status === 401 && ponovi) {
      this.zeton = null; // žeton je potekel (velja 8 ur), prijavi se znova
      return this.zahteva<T>(metoda, pot, telo, false);
    }
    if (!odgovor.ok) {
      throw new NapakaApi(odgovor.status, await sporocilo(odgovor));
    }
    const besedilo = await odgovor.text();
    return (besedilo ? JSON.parse(besedilo) : undefined) as T;
  }
}

// Spring Boot vrne napako kot { status, error, message, ... }; message je sporočilo iz servisa.
async function sporocilo(odgovor: Response): Promise<string> {
  try {
    const telo = (await odgovor.json()) as { message?: string; error?: string };
    return telo.message || telo.error || odgovor.statusText;
  } catch {
    return odgovor.statusText || 'neznana napaka';
  }
}
