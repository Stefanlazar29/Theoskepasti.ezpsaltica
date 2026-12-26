#!/usr/bin/env python3
"""Agregă manifestul imagine→structură pentru Kratima.

Sursa locală: ~/workspace/kratima-antrenare/citire-generare/
(perechi.jsonl + RAPORT.md). Imaginile (~520 MB) rămân local; în
aplicație intră doar inventarul, împărțirea antrenare/test, încrederea
ca pondere și metricile structurii de test. Niciun conținut de test nu
e pus în memorii de antrenare; testul dă doar numărători/scoruri.
Scorul de test de aici e acoperirea structurii verificabile pentru
copia randabilă, nu acuratețea unui model de citire — aceea se măsoară
în Kratima din predicții înghețate comparate cu copii verificate.
"""
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = Path(sys.argv[1] if len(sys.argv) > 1 else
            Path.home() / "workspace/kratima-antrenare/citire-generare")
OUT = ROOT / "server/src/reading-dataset-data.json"
VERSION = "2026-12-26-citire-generare-v1"


def pct(ok, total):
    return round(ok / total * 1000) / 10 if total else None


def neanes_elements(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(data.get("staff"), dict):
        return data["staff"].get("elements", [])
    elements = []
    for section in data.get("sections", []):
        for line in section.get("lines", []):
            elements.extend(line.get("elements", []))
    return elements


def element_type(element):
    return str(element.get("elementType") or element.get("type") or "").lower()


rows = [json.loads(line) for line in
        (BASE / "perechi.jsonl").read_text(encoding="utf-8").splitlines()
        if line.strip()]
assert len(rows) == 1465, len(rows)
assert sum(not r.get("augmentare") for r in rows) == 827
assert sum(bool(r.get("augmentare")) for r in rows) == 638

# Pagina-scan fără note și augmentările ei nu pot antrena/evalua.
usable = [r for r in rows if r.get("note_pagina") != 0]
excluded = [r for r in rows if r.get("note_pagina") == 0]
assert len(excluded) == 5, [r["id"] for r in excluded]

by_source = {}
for source in sorted({r["sursa"] for r in usable}):
    items = [r for r in usable if r["sursa"] == source]
    by_source[source] = {
        "pairs": len(items),
        "originals": sum(not r.get("augmentare") for r in items),
        "augmented": sum(bool(r.get("augmentare")) for r in items),
        "train": sum(r["set"] == "antrenare" for r in items),
        "test": sum(r["set"] == "test" for r in items),
        "confidenceMean": round(
            sum(float(r["incredere"]) for r in items) / len(items), 4),
    }

works = []
for work in sorted({r.get("lucrare") for r in usable
                    if r["sursa"] == "neanes-stefan"}):
    items = [r for r in usable if r.get("lucrare") == work]
    originals = [r for r in items if not r.get("augmentare")]
    works.append({
        "id": work,
        "title": originals[0].get("titlu", work),
        "pages": len(originals),
        "notes": sum(int(r.get("note_pagina") or 0) for r in originals),
        "split": originals[0]["set"],
        "pairs": len(items),
    })

# Metrici structură pe originale, separat antrenare/test. Augmentările
# păstrează structura sursei și nu umflă numărătorile de elemente.
metrics = {}
for split in ("antrenare", "test"):
    neanes = {"pages": 0, "notes": 0, "martyriae": 0, "syllables": 0,
              "renderOk": 0, "renderTotal": 0}
    cache = {}
    for row in usable:
        if (row["sursa"] != "neanes-stefan" or row["set"] != split
                or row.get("augmentare")):
            continue
        if row["structura"] not in cache:
            cache[row["structura"]] = neanes_elements(BASE / row["structura"])
        start, end = row["elemente_pagina"]
        elements = cache[row["structura"]][start:end + 1]
        neanes["pages"] += 1
        for element in elements:
            kind = element_type(element)
            if kind == "note":
                neanes["notes"] += 1
                neanes["renderTotal"] += 2
                if element.get("quantitativeNeume") or element.get("q"):
                    neanes["renderOk"] += 1
                if element.get("lyrics"):
                    neanes["syllables"] += 1
                if (element.get("lyrics") or element.get("isMelisma")
                        or element.get("melismaWidth")
                        or str(element.get("quantitativeNeume") or "")
                        .lower() in ("stavros", "breath", "cross")):
                    neanes["renderOk"] += 1
            elif kind in ("martyria", "modekey"):
                neanes["martyriae"] += 1
                neanes["renderTotal"] += 1
                if element.get("note") or element.get("martyria"):
                    neanes["renderOk"] += 1
    liturgy = {"pages": 0, "rows": 0, "columns": 0, "baseColumns": 0,
               "syllableColumns": 0, "martyriaColumns": 0,
               "martyriaNoteColumns": 0, "elements": 0,
               "confidenceWeighted": 0.0}
    for row in usable:
        if (row["sursa"] == "neanes-stefan" or row["set"] != split
                or row.get("augmentare")):
            continue
        data = json.loads((BASE / row["structura"]).read_text(
            encoding="utf-8"))
        liturgy["pages"] += 1
        for line in data.get("randuri", []):
            liturgy["rows"] += 1
            for column in line.get("coloane", []):
                liturgy["columns"] += 1
                if column.get("baza_cantitativa"):
                    liturgy["baseColumns"] += 1
                if column.get("silaba"):
                    liturgy["syllableColumns"] += 1
                if any(e.get("categorie") == "martirie"
                       for e in column.get("elemente", [])):
                    liturgy["martyriaColumns"] += 1
                    if column.get("nota_martirie"):
                        liturgy["martyriaNoteColumns"] += 1
                for element in column.get("elemente", []):
                    liturgy["elements"] += 1
                    liturgy["confidenceWeighted"] += (
                        1.0 if element.get("incredere") == "sigur"
                        else 0.5 if element.get("incredere") == "probabil"
                        else 0.0)
    liturgy["confidenceMean"] = round(
        liturgy["confidenceWeighted"] / liturgy["elements"], 4) \
        if liturgy["elements"] else None
    liturgy["confidenceWeighted"] = round(liturgy["confidenceWeighted"], 1)
    # Acoperire structură verificabilă: Neanes exact (1,0), liturgice
    # ponderate cu încrederea medie pe elemente. Componentele rămân
    # separate, ca martiriile/silabele să nu fie ascunse într-un total.
    conf = liturgy["confidenceMean"] or 0
    neume_ok = neanes["notes"] + liturgy["baseColumns"] * conf
    neume_total = neanes["notes"] + liturgy["baseColumns"]
    martyria_ok = neanes["martyriae"] + liturgy["martyriaNoteColumns"]
    martyria_total = neanes["martyriae"] + liturgy["martyriaColumns"]
    syllable_ok = neanes["syllables"] + liturgy["syllableColumns"] * conf
    syllable_total = neanes["syllables"] + liturgy["syllableColumns"]
    metrics[split] = {
        "neanes": neanes,
        "liturgy": liturgy,
        "structureScore": {
            "neumePercent": pct(neume_ok, neume_total),
            "neumeOk": round(neume_ok, 1), "neumeTotal": neume_total,
            "martyriaPercent": pct(martyria_ok, martyria_total),
            "martyriaOk": martyria_ok, "martyriaTotal": martyria_total,
            "syllablePercent": pct(syllable_ok, syllable_total),
            "syllableOk": round(syllable_ok, 1),
            "syllableTotal": syllable_total,
            "overallPercent": pct(
                neume_ok + martyria_ok + syllable_ok,
                neume_total + martyria_total + syllable_total),
            "renderPercent": pct(neanes["renderOk"], neanes["renderTotal"]),
            "renderOk": neanes["renderOk"],
            "renderTotal": neanes["renderTotal"],
        },
    }

augmentations = Counter(str(r.get("augmentare") or "original")
                        for r in usable)
data = {
    "version": VERSION,
    "manifest": "~/workspace/kratima-antrenare/citire-generare/perechi.jsonl",
    "report": "~/workspace/kratima-antrenare/citire-generare/RAPORT.md",
    "imagesLocalMb": 520,
    "pairsTotal": len(rows),
    "pairsUsable": len(usable),
    "pairsExcluded": len(excluded),
    "excludedReason": "axion-glas-2-theodosopoulos-p03 e pagină-scan "
                      "înglobată, note_pagina 0; exclusă cu augmentările ei",
    "originals": sum(not r.get("augmentare") for r in usable),
    "augmented": sum(bool(r.get("augmentare")) for r in usable),
    "trainPairs": sum(r["set"] == "antrenare" for r in usable),
    "testPairs": sum(r["set"] == "test" for r in usable),
    "bySource": by_source,
    "works": works,
    "augmentations": dict(sorted(augmentations.items())),
    "train": metrics["antrenare"],
    "test": metrics["test"],
    "limits": [
        "Imaginile (~520 MB) rămân local; în Kratima intră manifestul "
        "agregat, nu imaginile.",
        "Neanes Stefan: structură exactă, încredere 1,0; împărțire pe "
        "lucrări, nu pe pagini.",
        "Cântări liturgice: încredere medie 0,771 ca pondere, nu filtru; "
        "fthorele doar pe familie; tokenii compuși cer mapare spre Neanes "
        "la generare.",
        "Augmentările de test servesc evaluării pe imagini degradate, nu "
        "antrenării.",
        "Scorul de structură pe test nu e acuratețea modelului de citire; "
        "aceea se măsoară din predicții înghețate vs copii verificate.",
    ],
}
OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1),
               encoding="utf-8")
print(f"scris {OUT} ({OUT.stat().st_size} octeți)")
print(json.dumps({k: data[k] for k in
                  ("pairsTotal", "pairsUsable", "trainPairs", "testPairs")},
                 ensure_ascii=False))
print("test structure", json.dumps(data["test"]["structureScore"],
                                   ensure_ascii=False))
print("train neanes/lit", data["train"]["neanes"], data["train"]["liturgy"])
