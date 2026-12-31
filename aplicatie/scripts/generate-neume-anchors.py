#!/usr/bin/env python3
"""Generează client/src/neumeAnchors.ts din ancorele GPOS ale fontului
Neanes încorporat (client/src/assets/Neanes.otf).

Fiecare semn ajutător cu avans zero (gorgon, klasma, apli/dipli,
heteron, fthora, diesis/yfesis, indicator de ison, rădăcina martiriei,
numărul de măsură) are în font o ancoră de clasă; fiecare semn de bază
are ancora corespunzătoare. Deplasarea semnului față de originea bazei
este (ancora_bază − ancora_semn) pe x și −(ancora_bază − ancora_semn)
pe y (y de ecran, pozitiv în jos), în em. Fără aceste ancore, semnele
puse la procente din lățimea celulei plutesc dezorganizat față de
componenta purtătoare — defectul semnalat de Stefan la 26 dec 2026.

Rulează după schimbarea fontului:
  python3 scripts/generate-neume-anchors.py
"""
import json
import re
from pathlib import Path

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
FONT = ROOT / "client/src/assets/Neanes.otf"
NEUMES = ROOT / "client/src/neumes.ts"
OUT = ROOT / "client/src/neumeAnchors.ts"

font = TTFont(FONT)
cmap = font.getBestCmap()
upem = font["head"].unitsPerEm
subtable = font["GPOS"].table.LookupList.Lookup[0].SubTable[0]
mark_index = {name: i for i, name in enumerate(subtable.MarkCoverage.glyphs)}
base_index = {name: i for i, name in enumerate(subtable.BaseCoverage.glyphs)}


def offset(base_glyph: str, mark_glyph: str):
    if base_glyph not in base_index or mark_glyph not in mark_index:
        return None
    mark_record = subtable.MarkArray.MarkRecord[mark_index[mark_glyph]]
    base_anchor = subtable.BaseArray.BaseRecord[
        base_index[base_glyph]
    ].BaseAnchor[mark_record.Class]
    if base_anchor is None:
        return None
    return [
        round((base_anchor.XCoordinate - mark_record.MarkAnchor.XCoordinate) / upem, 3),
        round(-(base_anchor.YCoordinate - mark_record.MarkAnchor.YCoordinate) / upem, 3),
    ]


# Bazele cantitative: numele din catalogul Kratima -> codepoint, citite
# din tabela QUANTITATIVE_TABLE din neumes.ts, plus aliasurile folosite
# în fișierele lui Stefan.
text = NEUMES.read_text(encoding="utf-8")
bases = {}
for name, hexcode in re.findall(r'\["([A-Za-z]+)", "(E[0-9A-F]{3})",', text):
    bases[name] = int(hexcode, 16)
aliases = {
    "RunningElafron": "RunningElaphron",
    # Numele inventate vechi, pe aceeași glifă ca enum-ul Neanes.
    "OligonPlusKentemataBelow": "KentemataPlusOligon",
    "OligonPlusKentimaPlusHypsiliRight":
        "OligonPlusHypsiliPlusKentimaHorizontal",
    "OligonPlusKentimaPlusHypsiliMiddle":
        "OligonPlusHypsiliPlusKentimaVertical",
    "PetastiPlusKentimaPlusHypsiliRight":
        "PetastiPlusHypsiliPlusKentimaHorizontal",
    "PetastiPlusKentimaPlusHypsiliMiddle":
        "PetastiPlusHypsiliPlusKentimaVertical",
    "OligonPlusKentimaPlusKentemata": "OligonKentimaMiddleKentimata",
    "OligonPlusHypsiliRightPlusKentemata":
        "OligonPlusKentemataPlusHypsiliRight",
    "OligonPlusHypsiliLeftPlusKentemata":
        "OligonPlusKentemataPlusHypsiliLeft",
    "PetastiPlusIson": "PetastiWithIson",
    "PetastiPlusHamili": "PetastiHamili",
    "PetastiPlusKentima": "PetastiPlusKentimaAbove",
    "ApostrophosPlusSyndesmos": "DoubleApostrophos",
    "Cross": None,
    "Breath": None,
}
for alias, target in aliases.items():
    if target and target in bases:
        bases[alias] = bases[target]
    elif alias == "Cross":
        bases[alias] = 0xE0C0
    elif alias == "Breath":
        bases[alias] = 0xE0C1

# Martiriile: nota e baza, rădăcina și fthora sunt semnele ancorate.
# Octava completă: note joase E130–E136, de bază E137–E13D, înalte
# E13E–E144 (Ni înalt, Vu jos…), fiecare cu ancorele ei GPOS.
for note, hexcode in [
    ("ZoLow", 0xE130), ("NiLow", 0xE131), ("PaLow", 0xE132),
    ("VuLow", 0xE133), ("GaLow", 0xE134), ("DiLow", 0xE135),
    ("KeLow", 0xE136),
    ("Zo", 0xE137), ("Ni", 0xE138), ("Pa", 0xE139), ("Vu", 0xE13A),
    ("Ga", 0xE13B), ("Di", 0xE13C), ("Ke", 0xE13D),
    ("ZoHigh", 0xE13E), ("NiHigh", 0xE13F), ("PaHigh", 0xE140),
    ("VuHigh", 0xE141), ("GaHigh", 0xE142), ("DiHigh", 0xE143),
    ("KeHigh", 0xE144),
]:
    bases[f"Martyria{note}"] = hexcode
bases["MartyriaThi"] = bases["MartyriaDi"]

# Semnele ajutătoare randate peste bază (avans zero în font).
mark_codepoints = (
    list(range(0xE0A1, 0xE0A8))          # psifiston..endofonon
    + [0xF006, 0xF007]                   # psifiston înclinat, heteron legat lung
    + list(range(0xE128, 0xE130))        # tempo deasupra martiriei (agogi*Above)
    + [0xE0B0, 0xE0B1]                   # ifen sus/jos
    + list(range(0xE0D0, 0xE0D7))        # klasma, apli..koronis
    + list(range(0xE0F0, 0xE0FF))        # gorgon..triargon
    + list(range(0xE100, 0xE10B))        # gorgon secundar (componenta a doua)
    + list(range(0xE150, 0xE15C))        # rădăcini de martirie Below
    + list(range(0xE170, 0xE17C))        # rădăcini Above (note joase)
    + list(range(0xE190, 0xE1A0))        # fthore deasupra
    + list(range(0xE1A0, 0xE1C0))        # fthore secundare + terțiare
    + list(range(0xE1C0, 0xE1D0))        # fthore dedesubt
    + list(range(0xE1F0, 0xE210))        # diesis/yfesis + geniki, secundare/terțiare
    + list(range(0xE220, 0xE227))        # numere de măsură 2-8
    + [0xE261, 0xE262]                   # ison Di jos, Ke jos
    + list(range(0xE263, 0xE26C))        # indicatori de ison + Ga jos
)

table = {}
for base_name, base_cp in sorted(bases.items()):
    base_glyph = cmap.get(base_cp)
    if not base_glyph:
        continue
    entry = {}
    for mark_cp in mark_codepoints:
        mark_glyph = cmap.get(mark_cp)
        if not mark_glyph:
            continue
        value = offset(base_glyph, mark_glyph)
        if value is not None:
            entry[format(mark_cp, "X")] = value
    if entry:
        table[base_name] = entry

# Limitele de cerneală ale semnelor ajutătoare (em, față de originea
# semnului): [stânga, jos, dreapta, sus] cu y de font (pozitiv în sus).
# Din ele se calculează rezerva laterală a celulei, ca fthora lată,
# yfesisul din dreapta sau rădăcina martiriei să nu acopere vecinul.
charstrings = font["CFF "].cff.topDictIndex[0].CharStrings
ink = {}
for mark_cp in mark_codepoints + [0xE0A0, 0xE0C0, 0xE0C1]:
    glyph = cmap.get(mark_cp)
    if not glyph:
        continue
    bounds = charstrings[glyph].calcBounds(charstrings)
    ink[format(mark_cp, "X")] = [round(v / upem, 3) for v in bounds]

body = json.dumps(table, ensure_ascii=False, separators=(",", ":"))
ink_body = json.dumps(ink, ensure_ascii=False, separators=(",", ":"))
OUT.write_text(
    "// Generat de scripts/generate-neume-anchors.py din ancorele GPOS\n"
    "// ale fontului Neanes încorporat — nu edita manual.\n"
    "// Pentru fiecare bază (neumă cantitativă sau Martyria<Notă>) și\n"
    "// fiecare semn ajutător (cheia = codepoint hex), deplasarea\n"
    "// semnului față de originea bazei, în em: [x, y] cu y pozitiv\n"
    "// în jos. Așa stă fiecare parte a grupului compus pe componenta\n"
    "// purtătoare, ca în fișierele Neanes ale lui Stefan.\n"
    "export const MARK_ANCHOR_OFFSETS: Record<\n"
    "  string, Record<string, readonly [number, number]>\n"
    f"> = {body};\n"
    "\n"
    "// Cerneala semnului ajutător față de originea lui, în em:\n"
    "// [stânga, jos, dreapta, sus], y de font pozitiv în sus.\n"
    "export const MARK_INK_BOUNDS: Record<\n"
    "  string, readonly [number, number, number, number]\n"
    f"> = {ink_body};\n",
    encoding="utf-8",
)
print(f"{OUT}: {len(table)} baze, "
      f"{sum(len(v) for v in table.values())} ancore")
