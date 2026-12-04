export type Vloga = 'MEHANIK' | 'STRANKA' | 'VODJA';
export type Stanje = 'ODPRT' | 'V_DELU' | 'ZAKLJUCEN' | 'OBRACUNAN';

export interface Uporabnik {
  id: string;
  email: string;
  ime: string;
  priimek: string;
  telefon?: string;
  vloga: Vloga;
}

export interface Vozilo {
  id: string;
  lastnik: Uporabnik;
  znamka: string;
  model: string;
  letnik: number;
  registrska: string;
}

// Vozilo brez naloga v zadnjih 12 mesecih (UZ-19). zadnjiNalog je datum ISO ali null.
export interface Opomnik {
  voziloId: string;
  registrska: string;
  znamka: string;
  model: string;
  lastnik: string | null;
  email: string | null;
  telefon: string | null;
  zadnjiNalog: string | null;
}

export type StanjeZahtevka = 'ODDAN' | 'PRETVORJEN';

// Zahtevek stranke za servis (UZ-20). nalogId je ID naloga, ko vodja zahtevek pretvori.
export interface Zahtevek {
  id: string;
  voziloId: string;
  registrska: string;
  vozilo: string;
  stranka: string | null;
  opis: string;
  stanje: StanjeZahtevka;
  datumOddaje: string;
  nalogId: string | null;
}

export interface PredlogNarocila {
  del: RezervniDel;
  manjka: number;
}

export interface RezervniDel {
  id: string;
  sifra: string;
  naziv: string;
  cena: number;
  zaloga: number;
  minZaloga: number;
}

export interface DelovniNalog {
  id: string;
  vozilo: Vozilo;
  mehanik: Uporabnik;
  opis: string;
  opisDela?: string;
  stanje: Stanje;
  ureDela: number;
  datumOdprtja: string;
}

export interface PostavkaNaloga {
  id: string;
  del: string;
  kolicina: number;
  cena: number;
}

// nalog za prikaz: vozilo, mehanik in postavke so že združeni (NalogDto)
export interface Nalog {
  id: string;
  registrska: string;
  vozilo: string;
  mehanik: string;
  opis: string;
  opisDela?: string;
  stanje: Stanje;
  ureDela: number;
  datumOdprtja: string;
  postavke: PostavkaNaloga[];
}

export interface Racun {
  id: string;
  nalog: DelovniNalog;
  znesek: number;
  datum: string;
  placan: boolean;
}

export interface Porocilo {
  prihodekPoMesecih: { leto: number; mesec: number; prihodek: number }[];
  prodaniDeli: { naziv: string; kolicina: number }[];
  opravljeneUre: number;
  profit: number;
}
