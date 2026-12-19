import json
import os
import sys

PRAG = 600
STOPNJE = [(1000, 'Critical'), (600, 'High'), (300, 'Medium'), (0, 'Low')]
# ni napaka: strežnik ni bil zagnan, pot ne obstaja, datoteka ni konfiguracija MCP
PRICAKOVANO = {'user_declined', 'file_not_found', 'unknown_config'}


def stopnja(ocena):
    return next(ime for meja, ime in STOPNJE if ocena >= meja)


def komentar(podatki):
    vrstice, tveganja = [], []
    napake = {}  # sporočilo -> poti ali komponente, da se enaka napaka izpiše enkrat
    for odziv in podatki.get('scan_path_responses', []):
        pot = odziv.get('path', '')
        if (odziv.get('error') or {}).get('category') not in PRICAKOVANO | {None}:
            napake.setdefault(odziv['error'].get('message'), []).append(pot)
        for vrsta, kljuc in (('MCP', 'server_risks'), ('skill', 'skill_risks')):
            for komp in odziv.get(kljuc, []):
                ime, napaka = komp.get('name'), komp.get('error') or {}
                najdbe = komp.get('risk_indexes') or {}
                for tveganje, podrobno in najdbe.items():
                    tveganja.append((podrobno.get('score', 0), ime, tveganje, podrobno))
                if najdbe:
                    najvisja = max(p.get('score', 0) for p in najdbe.values())
                    izid = f'⚠tveganja: {len(najdbe)}, najvišje {stopnja(najvisja)} ({najvisja})'
                elif napaka.get('category') == 'user_declined':
                    izid = '⏸ni zagnan (samodejni zagon strežnikov MCP je izklopljen)'
                elif napaka:
                    izid = f"{napaka.get('message')}"
                    if napaka.get('category') not in PRICAKOVANO:
                        napake.setdefault(napaka.get('message'), []).append(ime)
                else:
                    izid = 'brez tveganj'
                vrstice.append(f'| `{ime}` | {vrsta} | `{pot}` | {izid} |')

    resna = [t for t in tveganja if t[0] >= PRAG]
    uspeh = not resna and not napake
    besedilo = [
        '## Pregled konfiguracije agenta: brez resnih tveganj'
        if uspeh
        else '## Pregled konfiguracije agenta: najdena tveganja ali napake',
        '',
        *(
            ['| Komponenta | Vrsta | Datoteka | Izid |', '| --- | --- | --- | --- |', *vrstice]
            if vrstice
            else ['Snyk ni vrnil rezultatov za nobeno komponento.']
        ),
    ]
    if tveganja:
        besedilo += ['', '### Tveganja', '']
        for ocena, ime, tveganje, podrobno in sorted(tveganja, key=lambda t: -t[0]):
            mesta = ', '.join(
                f"{m['start']['path']}:{m['start'].get('line', '')}".rstrip(':')
                for m in podrobno.get('locations', [])
            )
            besedilo.append(
                f'- **{ime}** · `{tveganje}` · {stopnja(ocena)} ({ocena}): {podrobno.get("evidence", "")}'
                + (f' ({mesta})' if mesta else '')
            )
    if napake:
        besedilo += ['', '### Napake pri pregledu', '']
        for sporocilo, kje in napake.items():
            besedilo.append(f"- {sporocilo} ({', '.join(f'`{k}`' for k in kje)})")
    besedilo += [
        '',
        f'Preverjanje pade pri tveganju z oceno vsaj {PRAG} (High, Critical) ali napaki. '
        'Strežniki MCP niso bili zagnani niti kontaktirani.',
    ]
    return '\n'.join(besedilo), uspeh


def main(pot):
    zagon = os.environ.get('ZAGON_URL')
    noga = f'\n\n[Dnevnik zagona]({zagon})' if zagon else ''
    try:
        with open(pot, encoding='utf-8') as datoteka:
            podatki = json.load(datoteka)
    except (OSError, ValueError):
        print(
            '## Pregled konfiguracije agenta se ni izvedel\n\nSnyk Agent Scan ni vrnil rezultatov v '
            'JSON. Preveri, ali je nastavljen GitHub Secret `SNYK_TOKEN` in ali ni dosežena dnevna '
            'omejitev pregledov.' + noga
        )
        return 1
    besedilo, uspeh = komentar(podatki)
    print(besedilo + noga)
    return 0 if uspeh else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1]))
