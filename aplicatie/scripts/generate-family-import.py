#!/usr/bin/env python3
"""Generează pachetul de import al celor patru familii antrenate simultan.

Surse (numai citire; PDF-urile cărților nu intră în pachet):
- ~/workspace/psaltic-corpus/theoreticon-mega/articole-svg/
- ~/workspace/psaltic-corpus/carti-teorie/articole-svg/{konstantinou,ionascu}/
- ~/workspace/psaltic-corpus/cantari-liturgice/ (vocabular Neanes + exemple
  regenerate; setul-test pagina % 10 == 0 rămâne neatins)

Ieșiri, importate de server/src/training.ts și aplicate automat la
următorul ciclu de 30 de minute, fără aprobare:
- server/src/family-import-data.json (articole, reguli, contradicții,
  vocabular, tipare agregate, metadate SVG)
- server/src/family-svg-data-{1..4}.json (corpurile SVG, împărțite)

SVG-urile mari au decupaje raster încorporate. Pentru Kratima, rasterul
e redus la cel mult 1600 px și cuantizat adaptiv la 4 niveluri de gri
relativ la fundalul local, apoi WebP lossless în interiorul SVG-ului:
textul/diagramele rămân lizibile, iar pachetul scade de la ~39 MB la
câțiva MB. Metadatele păstrează mărimea și hash-ul originalului.
"""
import base64
import collections
import hashlib
import io
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
CORPUS = Path(sys.argv[1] if len(sys.argv) > 1
              else Path.home() / "workspace/psaltic-corpus")
OUT_DATA = ROOT / "server/src/family-import-data.json"
SVG_PARTS = 4
VERSION = "2026-12-26-familii-v2"


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def title_of_markdown(text, fallback):
    for line in text.splitlines():
        if line.startswith("# "):
            return line[2:].strip()
    return fallback


def page_hint(text):
    """Mențiune concisă de pagină/paragraf, fără a duplica explicația."""
    head = " ".join(text.splitlines()[:12])
    patterns = [
        r"§§?[0-9–\- ]+,?\s*PDF\s*[0-9, /\-]+?(?:/\s*tipărit\s*[0-9, /\-]+)?(?=\.|;|$)",
        r"(?:Cap\.|capitol:)\s*[^.;]{0,45}?PDF/tip\.\s*p\.\s*[0-9\-–]+",
        r"PDF/tip\.\s*p\.\s*[0-9\-–]+",
        r"p\.\s*tipărită\s*[0-9\-–]+,?\s*PDF\s*p\.\s*[0-9\-–]+",
        r"tipărită\s*[0-9\-–]+;\s*pagina PDF\s*[0-9\-–]+",
        r"PDF\s*[0-9, /\-]+?(?:/\s*tipărit\s*[0-9, /\-]+)?(?=\.|;|$)",
        r"(?:Pagini|pp\.|p\.)\s*[0-9\-–,/ ]+",
        r"§§?[0-9–\-]+",
    ]
    for pattern in patterns:
        match = re.search(pattern, head)
        if match:
            return re.sub(r"\s+", " ", match.group(0)).strip(" -*.,;")[:90]
    return ""

def infer_agent(text, default="corpus"):
    t = text.lower()
    rules = [
        (("apihim", "martiri", "mărturi"), "martirii"),
        (("fthor", "ftor", "hroai", "nenano", "zigos", "kliton", "spathi"),
         "fthore-hroai"),
        (("ison", "dominant"), "ison-dominanti"),
        (("ritm", "timp", "tact", "argon", "agog"), "ritm-timpi"),
        (("cromatic", "glasul 2", "glas ii", "plagal 2", "plagal ii"),
         "glasuri-cromatice"),
        (("scară", "scari", "scări", "tetracord", "interval", "sistem",
          "trohos", "roata"), "scari-morii"),
        (("glas", "ehos", "ihos"), "glasuri-diatonice"),
        (("cadenț", "cadent"), "cadente"),
        (("gorgon", "klasma"), "gorgon-klasma"),
        (("semn", "semiograf", "notație", "notatie", "sintez"),
         "semne-compuse"),
        (("text", "silab", "ortograf"), "text"),
        (("structur", "fraz", "capitol", "cuprins", "index"), "structura"),
    ]
    for needles, agent in rules:
        if any(n in t for n in needles):
            return agent
    return default


def optimize_svg(svg):
    """Reduce decupajele raster încorporate; vectorul rămâne neatins."""
    def repl(match):
        raw = base64.b64decode(match.group(2))
        image = Image.open(io.BytesIO(raw)).convert("L")
        image.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
        arr = np.asarray(image).astype(np.int16)
        background = np.asarray(
            image.filter(ImageFilter.BoxBlur(20))).astype(np.int16)
        delta = background - arr
        levels = np.where(
            delta > 55, 0,
            np.where(delta > 28, 85,
                     np.where(delta > 12, 170, 255))).astype(np.uint8)
        out = io.BytesIO()
        Image.fromarray(levels).save(out, "WEBP", lossless=True, method=4)
        return "data:image/webp;base64," + base64.b64encode(
            out.getvalue()).decode("ascii")

    optimized = re.sub(
        r"data:image/([^;]+);base64,([A-Za-z0-9+/=]+)", repl, svg)
    # Fără scripturi sau referințe externe în Figurine.
    assert "<script" not in optimized.lower()
    assert not re.search(r'(?:href|xlink:href)=["\'](?!data:|#)', optimized)
    return optimized


def svg_title_desc(svg, fallback):
    title = re.search(r"<title>(.*?)</title>", svg, re.S)
    desc = re.search(r"<desc>(.*?)</desc>", svg, re.S)
    clean = lambda value: re.sub(r"\s+", " ", re.sub(
        r"<[^>]+>", "", value or "")).strip()
    return clean(title.group(1)) if title else fallback, \
        clean(desc.group(1)) if desc else ""


def collect_articles(family, folder, manifest_articles=None):
    by_file = {}
    for item in manifest_articles or []:
        if isinstance(item, dict) and item.get("fisier"):
            by_file[Path(item["fisier"]).name] = item
    articles = []
    for path in sorted(folder.glob("*.md")):
        body = path.read_text(encoding="utf-8")
        meta = by_file.get(path.name, {})
        title = meta.get("titlu") or title_of_markdown(
            body, path.stem.replace("-", " "))
        articles.append({
            "id": f"{family}:{path.stem}",
            "family": family,
            "file": path.name,
            "title": title,
            "body": body,
            "page": page_hint(body),
            "agent": infer_agent(f"{title} {path.stem}"),
            "index": bool(meta.get("index")) or "INDEX" in path.name,
            "words": len(body.split()),
        })
    return articles


def collect_svgs(family, folder, manifest_svgs=None):
    by_file = {}
    for item in manifest_svgs or []:
        if isinstance(item, dict) and item.get("fisier"):
            by_file[Path(item["fisier"]).name] = item
        elif isinstance(item, str):
            by_file[Path(item).name] = {}
    items = []
    for path in sorted(folder.glob("*.svg")):
        original = path.read_text(encoding="utf-8", errors="ignore")
        meta = by_file.get(path.name, {})
        title, desc = svg_title_desc(
            original, meta.get("titlu") or path.stem.replace("-", " "))
        title = meta.get("titlu") or title
        explanation = meta.get("sursa") or desc
        optimized = optimize_svg(original)
        items.append({
            "id": f"{family}:{path.stem}",
            "family": family,
            "file": path.name,
            "title": title,
            "page": page_hint(f"{title} {explanation}"),
            "explanation": explanation,
            "agent": infer_agent(f"{title} {path.stem}", "scari-morii"),
            "method": meta.get("metoda") or meta.get("tip") or "svg",
            "inventoryId": meta.get("id_inventar") or "",
            "originalBytes": len(original.encode("utf-8")),
            "optimizedBytes": len(optimized.encode("utf-8")),
            "originalHash": hashlib.sha256(
                original.encode("utf-8")).hexdigest()[:16],
            "svg": optimized,
        })
    return items


def parse_contradictions(family, path, source_label):
    text = path.read_text(encoding="utf-8")
    items = []
    # Konstantinou: puncte numerotate; Ionașcu: secțiuni numerotate.
    pattern = re.compile(
        r"^(?:##\s+)?(\d+)\.\s+(?:\*\*)?(.+?)(?:\*\*)?\s*$", re.M)
    matches = list(pattern.finditer(text))
    for index, match in enumerate(matches):
        start = match.end()
        end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
        body = text[start:end].strip()
        # La Konstantinou corpul e pe același rând, după titlul bold.
        if not body:
            line = text[match.start():text.find("\n", match.start())]
            body = re.sub(r"^\d+\.\s+\*\*.+?\*\*\s*", "", line).strip()
        title = re.sub(r"\s+", " ", match.group(2)).strip(" *")
        items.append({
            "id": f"{family}-contradictie-{match.group(1)}",
            "family": family,
            "title": title[:240],
            "body": (body or title)[:6000],
            "citation": source_label,
            "contradictionWith": "Theoreticon Mega / stratul celeilalte surse "
                                 "(diferență semnalată, nerezolvată forțat)",
        })
    return items


def map_konstantinou_agent(row):
    agent = row.get("subagent_kratima", "")
    category = row.get("categorie", "")
    text = f"{category} {row.get('regula', '')}".lower()
    if agent == "glasuri":
        return "glasuri-cromatice" if any(
            x in text for x in ("cromatic", "nenano", "glasul ii", "plagal ii")) \
            else "glasuri-diatonice"
    return {
        "expresie-hironomica": "asezare-neume",
        "ritm-timp": "ritm-timpi",
        "didactica-antrenare": "citire-carti",
        "scari-intervale": "scari-morii",
        "apihime": "martirii-initiale",
        "sintaxa-neumatica": "sintaxa",
        "ftorale-alteratii": "fthore-hroai",
        "martirii": "martirii",
        "asezare-ortografie": "asezare",
    }.get(agent, infer_agent(text))


def map_ionascu_agent(row):
    agent = row.get("subagent_kratima", "")
    text = f"{row.get('categorie', '')} {row.get('text_parafrazat', '')}".lower()
    if agent == "glasuri / scări":
        return "glasuri-cromatice" if any(
            x in text for x in ("cromatic", "nenano", "glas5", "glas 5",
                                "glas7", "glas vii")) else "scari-morii"
    return {
        "verificare teorie": "contradictii",
        "verificare teorie / stil": "contradictii",
        "ritm / tact": "ritm-timpi",
        "transcriere / sintaxă neumatică": "sintaxa",
        "sintaxă neumatică / stil": "semne-compuse",
        "glasuri / structură-fraze": "structura",
        "structură / fraze": "structura",
        "ison / verificare": "ison-dominanti",
        "diortosire / stil": "corpus",
    }.get(agent, infer_agent(text))


def page_label(values):
    if isinstance(values, list):
        return ", ".join(str(v) for v in values)
    return "" if values is None else str(values)


def liturgy_patterns():
    base = CORPUS / "cantari-liturgice"
    specs = {
        "sintaxa": ("exemple-sintaxa-neanes.jsonl", 82066, 8032),
        "cadente": ("exemple-cadente-neanes.jsonl", 9437, 956),
        "martirii": ("exemple-martirii-neanes.jsonl", 5959, 618),
        "text": ("exemple-silaba-neuma-neanes.jsonl", 90694, 8931),
        "secvente": ("secvente-neanes.jsonl", 7191, 717),
    }
    domains = {}
    for domain, (filename, total, test_total) in specs.items():
        counter = collections.Counter()
        weighted = collections.Counter()
        pages = {}
        train = test = 0
        with (base / filename).open(encoding="utf-8") as handle:
            for line in handle:
                row = json.loads(line)
                assert (row["pagina"] % 10 == 0) == (row["set"] == "test")
                if row["set"] == "test":
                    test += 1
                    continue
                train += 1
                weight = float(row.get("incredere_minima")
                               or row.get("incredere_token") or 0.5)
                if domain == "sintaxa":
                    context = [x for x in row.get("baza_context") or [] if x]
                    target = row.get("baza_tinta") or row.get("tinta")
                    if not context or not target:
                        continue
                    pattern = f"{' → '.join(context[-2:])} → {target}"
                elif domain == "cadente":
                    formula = [x for x in row.get("formula_baza") or [] if x]
                    if len(formula) < 2:
                        continue
                    pattern = (f"cadență pe {row.get('nota_martirie') or 'notă neidentificată'}: "
                               f"{' → '.join(formula[-4:])}")
                elif domain == "martirii":
                    pattern = (f"{row.get('coloana_curenta') or 'martirie'} "
                               f"(nota {row.get('nota') or 'neidentificată'}"
                               f"{', dedusă' if row.get('nota_dedusa') else ''}; "
                               f"după {row.get('coloana_precedenta') or 'început'}, "
                               f"înainte de {row.get('coloana_urmatoare') or 'sfârșit'})")
                elif domain == "text":
                    if row.get("tip") == "melisma":
                        pattern = f"melismă pe {row.get('baza_neanes') or row.get('neuma')}"
                    else:
                        pattern = (f"silaba «{row.get('silaba')}» pe "
                                   f"{row.get('baza_neanes') or row.get('neuma')}")
                else:
                    tokens = [c.get("token_neanes") for c in row.get("coloane", [])
                              if c.get("token_neanes")]
                    if len(tokens) < 3:
                        continue
                    pattern = " → ".join(tokens[:8])
                    weight = min([float(c.get("incredere_token") or 0.5)
                                  for c in row.get("coloane", [])] or [0.5])
                counter[pattern] += 1
                weighted[pattern] += weight
                pages.setdefault(pattern, row["pagina"])
        assert train + test == total and test == test_total, (
            domain, train, test, total, test_total)
        top = sorted(counter, key=lambda p: (-weighted[p], -counter[p], p))[:72]
        domains[domain] = {
            "train": train,
            "testExcluded": test,
            "patterns": [{
                "pattern": pattern,
                "count": counter[pattern],
                "weighted": round(weighted[pattern], 1),
                "page": pages[pattern],
            } for pattern in top],
        }
    return domains


def main():
    th_root = CORPUS / "theoreticon-mega/articole-svg"
    th_manifest = read_json(th_root / "manifest.json")
    kon_root = CORPUS / "carti-teorie/articole-svg/konstantinou"
    kon_manifest = read_json(kon_root / "manifest-partial.json")
    ion_root = CORPUS / "carti-teorie/articole-svg/ionascu"
    ion_manifest = read_json(ion_root / "manifest-partial.json")
    lit_root = CORPUS / "cantari-liturgice"
    mapping = read_json(lit_root / "mapare-fonturi-bz-mk.json")
    stats = read_json(lit_root / "statistici-neanes.json")

    articles = []
    articles += collect_articles(
        "theoreticon", th_root / "articole", th_manifest["lista_articole"])
    articles += collect_articles(
        "konstantinou", kon_root / "articole", kon_manifest["articole"])
    articles += collect_articles(
        "ionascu", ion_root / "articole", ion_manifest["lista_articole"])

    svgs = []
    svgs += collect_svgs("theoreticon", th_root / "svg",
                         th_manifest["lista_svg"])
    svgs += collect_svgs("konstantinou", kon_root / "svg",
                         kon_manifest["svg"])
    svgs += collect_svgs("ionascu", ion_root / "svg",
                         ion_manifest["lista_svg"])

    kon_rules_raw = read_json(kon_root / "reguli-lectii.json")["reguli"]
    ion_rules_raw = read_json(ion_root / "reguli-lectii.json")["reguli_lectii"]
    rules = []
    for row in kon_rules_raw:
        rules.append({
            "id": row["id"], "family": "konstantinou",
            "agent": map_konstantinou_agent(row),
            "kind": "regula", "category": row.get("categorie", ""),
            "title": f"{row['id']} · {row.get('categorie', 'regula')}",
            "body": row.get("regula", ""),
            "page": page_label(row.get("pagina_tiparita")),
            "pdfPage": page_label(row.get("pagina_pdf")),
            "confidence": row.get("incredere_citire", ""),
            "note": row.get("nota", ""),
            "citation": "Konstantinou, Teoria și practica muzicii "
                        "bisericești I (Iași, 2012)",
        })
    for row in ion_rules_raw:
        kind = {"regulă": "regula", "lecție nouă": "lectie",
                "glosar": "termen"}.get(row.get("tip"), "regula")
        rules.append({
            "id": row["id"], "family": "ionascu",
            "agent": map_ionascu_agent(row),
            "kind": kind, "category": row.get("categorie", ""),
            "title": f"{row['id']} · {row.get('categorie', 'regula')}",
            "body": row.get("text_parafrazat", ""),
            "page": page_label(row.get("pagina_tiparita")),
            "pdfPage": page_label(row.get("pagina_pdf")),
            "confidence": row.get("incredere_citire", ""),
            "note": row.get("nota_paginare") or "",
            "citation": "Ionașcu, Teoria muzicii psaltice "
                        "(Sophia, București, 2006)",
        })

    contradictions = []
    contradictions += parse_contradictions(
        "konstantinou", kon_root / "contradictii.md",
        "Konstantinou I vs. Theoreticon Mega (contradicții semnalate)")
    contradictions += parse_contradictions(
        "ionascu", ion_root / "contradictii.md",
        "Ionașcu (2006) vs. Theoreticon Mega (contradicții semnalate)")

    vocabulary = []
    for entry in mapping["intrari"]:
        neanes = entry.get("neanes") or {}
        vocabulary.append({
            "font": entry.get("font", ""),
            "code": entry.get("cod", ""),
            "key": entry.get("tasta", ""),
            "frequency": entry.get("frecventa", 0),
            "nameRo": entry.get("neuma_ro", ""),
            "nameGreek": entry.get("neuma_grecesc", ""),
            "category": entry.get("categorie", ""),
            "confidence": entry.get("incredere", ""),
            "tokenConfidence": entry.get("incredere_token")
                               or neanes.get("incredere_token") or 0,
            "neanesType": neanes.get("tip") or "",
            "neanesBase": neanes.get("cantitativ") or "",
            "simpleSigns": neanes.get("semne_simple") or [],
            "modifiers": neanes.get("modificatori") or {},
            "attachment": neanes.get("atasare") or "",
            "interval": neanes.get("interval"),
            "alternatives": neanes.get("alternative") or [],
            "method": neanes.get("metoda") or "",
        })

    families = [
        {
            "id": "theoreticon", "label": "Theoreticon Mega",
            "source": "Hrisant din Madytos, Trieste 1832; manifest "
                      "theoreticon-mega/articole-svg/manifest.json",
            "summary": "71 SVG acoperă 70/70 unități ilustrate; "
                       "62 articole traduse + 3 indexuri.",
            "progressLabel": "70/70 unități ilustrate",
            "progressPercent": 100,
            "articlesTotal": 65, "articlesCore": 62,
            "svgTotal": 71, "rulesTotal": 0, "contradictionsTotal": 0,
            "scoreLabel": "acoperire ilustrații 70/70 (100%); "
                          "il-057 parțial, eșantion 7/24 pagini",
            "scoreBefore": None, "scoreAfter": 100,
        },
        {
            "id": "konstantinou", "label": "Konstantinou I",
            "source": "Georgios N. Konstantinou, Teoria și practica "
                      "muzicii bisericești I, Iași 2012",
            "summary": "260/404 pagini citite vizual detaliat; 209 reguli; "
                       "37 SVG; 68/195 blocuri grafice extrase.",
            "progressLabel": "260/404 pagini detaliat · 68/195 blocuri",
            "progressPercent": round(260 / 404 * 100, 1),
            "articlesTotal": 24, "articlesCore": 24,
            "svgTotal": 37, "rulesTotal": 209,
            "contradictionsTotal": sum(
                1 for c in contradictions if c["family"] == "konstantinou"),
            "scoreLabel": "pagini detaliat 260/404; blocuri extrase 68/195; "
                          "inventar pe planșe de contact 404/404",
            "scoreBefore": None, "scoreAfter": round(260 / 404 * 100, 1),
            "sourceSlug": "konstantinou-teoria-practica-1",
            "pagesProcessed": 260, "pagesTotal": 404,
        },
        {
            "id": "ionascu", "label": "Ionașcu",
            "source": "Stelian Ionașcu, Teoria muzicii psaltice "
                      "(Sophia, București, 2006)",
            "summary": "48 SVG acoperă schematic 59/59 unități; "
                       "136 reguli/lecții/termeni; 22 articole + index.",
            "progressLabel": "59/59 unități grafice schematic",
            "progressPercent": 100,
            "articlesTotal": 23, "articlesCore": 22,
            "svgTotal": 48, "rulesTotal": 136,
            "contradictionsTotal": sum(
                1 for c in contradictions if c["family"] == "ionascu"),
            "scoreLabel": "unități grafice 59/59; transcrierea neumă cu "
                          "neumă a exercițiilor rămâne parțială",
            "scoreBefore": None, "scoreAfter": 100,
            "sourceSlug": "ionascu-teoria-muzicii-psaltice",
            "pagesProcessed": 155, "pagesTotal": 155,
        },
        {
            "id": "cantari-liturgice", "label": "Cântări liturgice · Neanes",
            "source": "Antologia Luca, 812 pagini; "
                      "cantari-liturgice/MANIFEST-IMPORT-KRATIMA.md",
            "summary": "305 intrări BZ/MK traduse în vocabular Neanes; "
                       "baza cantitativă 35 → 21; martirii cu notă "
                       "identificată la 96,3% din coloane; exemple "
                       "regenerate, set-test neatins.",
            "progressLabel": "305 intrări · bază 21 · martirii 96,3%",
            "progressPercent": 100,
            "articlesTotal": 0, "articlesCore": 0,
            "svgTotal": 0, "rulesTotal": 0, "contradictionsTotal": 0,
            "scoreLabel": "set-test neatins: bază Neanes top-3 72,02% "
                          "față de baza veche 73,52%; token Neanes "
                          "top-3 58,68% față de 58,85%. Vocabularul intră "
                          "paralel pentru citire/copie și transfer spre "
                          "datele lui Stefan; modelul vechi nu e înlocuit "
                          "cât scorul pe acest corpus e mai mic.",
            "scoreBefore": 73.52, "scoreAfter": 72.02,
            "sourceSlug": "louka-liturghier-grec",
            "pagesProcessed": 812, "pagesTotal": 812,
        },
    ]

    # Verificări dure față de manifestele/raportul celor patru familii.
    assert th_manifest["svg_extrase"] == 71
    assert th_manifest["unitati_ilustratii_acoperite"] == 70
    assert kon_manifest["pagini_citite_vizual_detaliat"] == 260
    assert kon_manifest["reguli_total"] == 209
    assert kon_manifest["svg_total"] == 37
    assert kon_manifest["inventar_extrase"] == 68
    assert kon_manifest["inventar_blocuri"] == 195
    assert ion_manifest["svg_extrase"] == 48
    assert ion_manifest["unitati_acoperite_de_svg"] == 59
    assert ion_manifest["reguli_lectii_total"] == 136
    assert len(vocabulary) == 305
    assert stats["vocabular_coloana_neanes"] == 1991
    assert len([a for a in articles if a["family"] == "theoreticon"]) == 65
    assert len([a for a in articles if a["family"] == "konstantinou"]) == 24
    assert len([a for a in articles if a["family"] == "ionascu"]) == 23
    assert len(svgs) == 156 and len(rules) == 345

    svg_metadata = [{k: v for k, v in item.items() if k != "svg"}
                    for item in svgs]
    data = {
        "version": VERSION,
        "generated": "2026-12-26",
        "families": families,
        "articles": articles,
        "rules": rules,
        "contradictions": contradictions,
        "vocabulary": vocabulary,
        "liturgyNeanes": {
            "stats": stats,
            "domains": liturgy_patterns(),
            "manifest": "cantari-liturgice/MANIFEST-IMPORT-KRATIMA.md",
        },
        "svgMetadata": svg_metadata,
    }
    OUT_DATA.write_text(json.dumps(
        data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # Corpurile SVG împărțite echilibrat, pentru commituri separate.
    parts = [[] for _ in range(SVG_PARTS)]
    totals = [0] * SVG_PARTS
    for item in sorted(svgs, key=lambda x: -x["optimizedBytes"]):
        index = totals.index(min(totals))
        parts[index].append({"id": item["id"], "svg": item["svg"]})
        totals[index] += item["optimizedBytes"]
    for index, part in enumerate(parts, start=1):
        out = ROOT / f"server/src/family-svg-data-{index}.json"
        out.write_text(json.dumps(
            {"version": VERSION, "items": part},
            ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"scris {out} ({out.stat().st_size} octeți, {len(part)} SVG)")

    print(f"scris {OUT_DATA} ({OUT_DATA.stat().st_size} octeți)")
    print(f"articole={len(articles)} reguli={len(rules)} "
          f"contradictii={len(contradictions)} vocabular={len(vocabulary)} "
          f"svg={len(svgs)}")
    print("svg original/optimizat:",
          sum(x["originalBytes"] for x in svgs),
          sum(x["optimizedBytes"] for x in svgs))


if __name__ == "__main__":
    main()
