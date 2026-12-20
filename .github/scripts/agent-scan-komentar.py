import json
import os
import sys
from collections import Counter
from pathlib import Path

SKILLI = Path('.claude/skills')
SPREJETO = Path('.github/agent-scan-sprejeto.json')
KONFIGURACIJA = ('.mcp.json', '.github/mcp.json', '.claude/settings.json')
RESNO = ('critical', 'high')


def preberi(pot):
    return json.loads(Path(pot).read_text(encoding='utf-8'))


def skilli(podatki):
    pregledanih = podatki['summary']['total_skills_scanned']
    if pregledanih < len(list(SKILLI.rglob('SKILL.md'))):
        raise ValueError('niso bili pregledani vsi skilli')
    najdbe = [
        {
            'stopnja': n['severity'].lower(),
            'datoteka': os.path.join(os.path.relpath(skill['skill_path']), n['file_path'] or 'SKILL.md'),
            'vrstica': n['line_number'],
            'najdba': n['title'],
            'dokaz': n['rule_id'],
        }
        for skill in podatki['results']
        for n in skill['findings']
    ]
    return f'skilli: {pregledanih}', najdbe


def nastavitve(podatki):
    pregledanih = podatki['summary']['filesScanned']
    if pregledanih == 0:
        raise ValueError('ni bila pregledana nobena datoteka')
    # AgentShield neveljaven JSON tiho preskoči
    for pot in filter(os.path.exists, KONFIGURACIJA):
        try:
            preberi(pot)
        except ValueError as napaka:
            raise ValueError(f'{pot} ni veljaven JSON') from napaka
    najdbe = [
        {
            'stopnja': n['severity'],
            'datoteka': n['file'],
            'vrstica': n.get('line'),
            'najdba': n['title'],
            'dokaz': n.get('evidence', ''),
        }
        for n in podatki['findings']
    ]
    return f'datoteke: {pregledanih}', najdbe


def kljuc(najdba):
    # brez vrstice, da premik besedila v datoteki ne naredi nove najdbe
    return najdba['datoteka'], najdba['najdba'], najdba['dokaz']


def opis(najdba):
    mesto = najdba['datoteka'] + (f":{najdba['vrstica']}" if najdba['vrstica'] else '')
    return f"- **{najdba['stopnja'].capitalize()}** `{mesto}`: {' '.join(najdba['najdba'].split())}"


def main(pot_skilli, pot_nastavitve):
    sprejete = Counter({kljuc(s): s['stevilo'] for s in preberi(SPREJETO)})
    vrstice, nove, ostale, napake = [], [], [], []
    for naziv, orodje, pot, razcleni in (
        ('Skilli', 'Cisco Skill Scanner', pot_skilli, skilli),
        ('MCP, nastavitve, hooki, navodila', 'AgentShield', pot_nastavitve, nastavitve),
    ):
        try:
            obseg, najdbe = razcleni(preberi(pot))
        except (OSError, ValueError, KeyError, TypeError) as napaka:
            napake.append(f'- {orodje}: pregled ni uspel ({type(napaka).__name__}: {napaka})')
            vrstice.append(f'| {naziv} | {orodje} | ni uspelo | | | |')
            continue
        resne = [n for n in najdbe if n['stopnja'] in RESNO]
        manjse = [n for n in najdbe if n['stopnja'] not in RESNO]
        nepregledane = []
        for n in resne:
            if sprejete[kljuc(n)] > 0:
                sprejete[kljuc(n)] -= 1
            else:
                nepregledane.append(n)
        vrstice.append(
            f'| {naziv} | {orodje} | {obseg} | {len(nepregledane)} | {len(resne) - len(nepregledane)} | {len(manjse)} |'
        )
        nove += nepregledane
        ostale += manjse

    uspeh = not nove and not napake
    print(f"## Pregled konfiguracije agenta: {'brez novih resnih tveganj' if uspeh else 'najdena tveganja ali napake'}\n")
    print('| Pregled | Orodje | Pregledano | Nova resna tveganja | Sprejeta resna | Manjša |')
    print('| --- | --- | --- | --- | --- | --- |')
    print(*vrstice, sep='\n')
    if nove:
        print('\n### Nova resna tveganja\n', *map(opis, nove), sep='\n')
    if napake:
        print('\n### Napake pri pregledu\n', *napake, sep='\n')
    if ostale:
        print('\n<details><summary>Manjša tveganja (Medium, Low, Info)</summary>\n', *map(opis, ostale), '\n</details>', sep='\n')
    print(
        f'\nPreverjanje pade ob novem tveganju High ali Critical ali če pregled ne uspe. Že pregledane najdbe z razlogi '
        f'so v `{SPREJETO}`. Strežniki MCP niso bili zagnani niti kontaktirani.'
    )
    if os.environ.get('ZAGON_URL'):
        print(f"\n[Dnevnik zagona]({os.environ['ZAGON_URL']})")
    return 0 if uspeh else 1


if __name__ == '__main__':
    sys.exit(main(*sys.argv[1:]))
