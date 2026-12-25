#!/usr/bin/env python3
"""Evaluare obiectivă pe setul-test neatins.
Măsoară: reguli citate corect %, martirii %, silabe/diortosire %.
Compară modelul nou cu cel vechi; instalează doar dacă e mai bun."""
import argparse, json, re

def scor_raspuns(asteptat, primit):
    """Suprapunere de cuvinte-cheie + prezența citării de regulă."""
    cit = re.findall(r'TM-[\w-]+', asteptat)
    cit_ok = all(c in primit for c in cit) if cit else None
    cuvinte = set(re.findall(r'\w{4,}', asteptat.lower()))
    if not cuvinte:
        return 0.0, cit_ok
    gasite = sum(1 for c in cuvinte if c in primit.lower())
    return gasite / len(cuvinte), cit_ok

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--test', default='test/test.jsonl')
    ap.add_argument('--raspunsuri', required=True,
                    help='JSONL cu {"raspuns": "..."} în aceeași ordine ca testul')
    args = ap.parse_args()
    test = [json.loads(l) for l in open(args.test)]
    rasp = [json.loads(l)['raspuns'] for l in open(args.raspunsuri)]
    assert len(test) == len(rasp), 'Număr diferit de răspunsuri față de test!'
    pe_cat = {}
    for ex, r in zip(test, rasp):
        cat = ex['meta'].get('categorie', '?')
        asteptat = ex['messages'][-1]['content']
        s, cit = scor_raspuns(asteptat, r)
        pe_cat.setdefault(cat, []).append((s, cit))
    total, n = 0.0, 0
    for cat, vals in sorted(pe_cat.items()):
        medie = sum(v[0] for v in vals) / len(vals)
        citari = [v[1] for v in vals if v[1] is not None]
        cit_txt = f", citări corecte {sum(citari)}/{len(citari)}" if citari else ""
        print(f"{cat}: {medie*100:.1f}% ({len(vals)} exemple){cit_txt}")
        total += sum(v[0] for v in vals); n += len(vals)
    print(f"\nTOTAL: {total/n*100:.1f}% pe {n} exemple de test")
    print("Regula Kratima: modelul nou se instalează DOAR dacă totalul e mai mare decât al celui vechi.")

if __name__ == '__main__':
    main()
