#!/usr/bin/env python3
"""Agregă exemplele extrase din antologia cântărilor liturgice
(~/workspace/psaltic-corpus/cantari-liturgice/, Apostolul Luca, 812 p.)
în server/src/liturgy-data.json: loturi de câte 50 de pagini pentru
importul la ciclurile de 30 de minute în memoria activă.

Reguli (din RAPORT-ANALIZA-PROGRES.md):
- setul-test = paginile %10==0, marcat set="test": NU intră la
  antrenare; servește doar măsurării scorului înainte/după.
- încrederea mapării fonturilor BZ/MK (sigur 54,22%, probabil
  45,77%) e pondere, nu filtru: sigur=1,0, probabil=0,5.
- fiecare tipar păstrat poartă pagina sursă a primei apariții.
Scorurile pe lot sunt cumulate și măsurate pe setul-test neatins:
sintaxă = top-3 trigramă pe baza cantitativă (backoff bigramă/
unigramă); cadențe/martirii/text = acoperirea tiparelor de test în
antrenarea importată până la lot; formatare = rânduri de test cu
dx_median în ±20% din mediana importată.
"""
import json, statistics, sys
from collections import Counter, defaultdict
from pathlib import Path

SRC = Path(sys.argv[1] if len(sys.argv) > 1
           else Path.home() / "workspace/psaltic-corpus/cantari-liturgice")
OUT = Path(__file__).resolve().parent.parent / "server/src/liturgy-data.json"
BATCH_PAGES, TOTAL_PAGES, W_PROBABIL = 50, 812, 0.5
DOMAINS = ["sintaxa", "cadente", "martirii", "text", "formatare"]
FILES = {"sintaxa": "exemple-sintaxa.jsonl", "cadente": "exemple-cadente.jsonl",
         "martirii": "exemple-martirii.jsonl", "text": "exemple-silaba-neuma.jsonl",
         "formatare": "exemple-formatare.jsonl"}
EXPECTED = {"sintaxa": (82066, 8032), "cadente": (9437, 956),
            "martirii": (16254, 1695), "text": (99600, 9768),
            "formatare": (7191, 717)}

def weight(conf): return 1.0 if conf == "sigur" else W_PROBABIL

def row_conf(domain, r):
    if domain == "sintaxa": return r.get("incredere_minima", "probabil")
    if domain == "cadente": return r.get("incredere_minima", "probabil")
    if domain == "formatare":
        cs = [e.get("incredere") for c in r.get("coloane", [])
              for e in c.get("elemente", [])]
        return "sigur" if cs and cs.count("sigur") * 2 >= len(cs) else "probabil"
    return r.get("incredere", "probabil")

def pattern(domain, r):
    """(cheie tipar pentru acoperire, text lizibil) sau None."""
    if domain == "sintaxa":
        ctx = [c for c in (r.get("baza_context") or []) if c]
        tgt = r.get("baza_tinta")
        if not ctx or not tgt: return None
        return ("|".join(ctx[-2:] + [tgt]),
                f"{' → '.join(ctx[-2:])} → {tgt}")
    if domain == "cadente":
        baza = [b for b in (r.get("formula_baza") or []) if b]
        if len(baza) < 2: return None
        nota = r.get("nota_martirie") or "fără notă"
        return (f"{nota}|{' '.join(baza[-3:])}",
                f"cadență pe {nota}: {' → '.join(baza[-4:])}")
    if domain == "martirii":
        et = r.get("eticheta_normalizata") or r.get("token") or "martirie"
        nota, zona = r.get("nota") or "fără notă", r.get("zona") or "?"
        return (f"{et}|{nota}|{zona}",
                f"{et} (nota {nota}, {zona} de rând; "
                f"după {r.get('baza_precedenta') or '—'}, "
                f"înainte de {r.get('baza_urmatoare') or '—'})")
    if domain == "text":
        if r.get("tip") == "melisma":
            n = r.get("melisma_lungime_rulare")
            return (f"melisma|{n}", f"melismă de {n} coloane pe "
                    f"{r.get('baza_cantitativa') or r.get('neuma') or 'neumă'}")
        syl, baza = r.get("silaba_curata"), r.get("baza_cantitativa")
        if not syl or not baza: return None
        return (f"{syl}|{baza}", f"silaba «{syl}» pe {baza}")
    # formatare: rândul ca tipar de spațiere
    dx = r.get("dx_median_pt")
    if dx is None: return None
    return (f"dx|{round(dx)}|{r.get('n_coloane')}",
            f"rând de {r.get('n_coloane')} coloane, dx median "
            f"{dx:.1f} pt, lățime {r.get('latime_rand_pt', 0):.0f} pt")

rows = {}
for d, fn in FILES.items():
    rows[d] = [json.loads(l) for l in (SRC / fn).open(encoding="utf-8")]
    test = sum(1 for r in rows[d] if r["set"] == "test")
    assert (len(rows[d]), test) == EXPECTED[d], (d, len(rows[d]), test)
    assert all((r["pagina"] % 10 == 0) == (r["set"] == "test")
               for r in rows[d]), d

mapare = json.loads((SRC / "mapare-fonturi-bz-mk.json").read_text("utf-8"))
acop = mapare["acoperire"]

# --- modele cumulate pentru scorul măsurat pe setul-test ---
tri, bi, uni = defaultdict(Counter), defaultdict(Counter), Counter()
seen = {d: set() for d in DOMAINS}          # chei de tipar importate
dx_train = []                                # dx_median importate
test_rows = {d: [r for r in rows[d] if r["set"] == "test"] for d in DOMAINS}

def syntax_top3():
    ok = tot = 0
    for r in test_rows["sintaxa"]:
        ctx = [c for c in (r.get("baza_context") or []) if c]
        tgt = r.get("baza_tinta")
        if len(ctx) < 2 or not tgt: continue
        cand = tri.get(tuple(ctx[-2:])) or bi.get(ctx[-1]) or uni
        if not cand: continue
        tot += 1
        ok += tgt in [k for k, _ in cand.most_common(3)]
    return round(ok / tot * 100, 2) if tot else 0.0, tot

def coverage(domain):
    keys = [p[0] for r in test_rows[domain]
            if (p := pattern(domain, r)) is not None]
    if not keys: return 0.0, 0
    return round(sum(k in seen[domain] for k in keys) / len(keys) * 100, 2), len(keys)

def format_score():
    if not dx_train: return 0.0, 0
    med = statistics.median(dx_train)
    vals = [r["dx_median_pt"] for r in test_rows["formatare"]
            if r.get("dx_median_pt") is not None]
    ok = sum(abs(v - med) <= 0.2 * med for v in vals)
    return round(ok / len(vals) * 100, 2), len(vals)

LABELS = {
    "sintaxa": "predicție top-3 a bazei următoare, pe paginile-test %10==0",
    "cadente": "acoperire: formule de cadență de test văzute la antrenare",
    "martirii": "acoperire: martirii de test (etichetă+notă+poziție) văzute",
    "text": "acoperire: perechi silabă–bază de test văzute la antrenare",
    "formatare": "rânduri de test cu dx median în ±20% din mediana importată",
}
def scores_now():
    s, n = syntax_top3(); out = {"sintaxa": (s, n)}
    for d in ("cadente", "martirii", "text"): out[d] = coverage(d)
    out["formatare"] = format_score()
    return out

batches, prev_scores = [], None
for start in range(1, TOTAL_PAGES + 1, BATCH_PAGES):
    end = min(start + BATCH_PAGES - 1, TOTAL_PAGES)
    counts, patterns, score_pages = {}, {}, set()
    for d in DOMAINS:
        in_range = [r for r in rows[d] if start <= r["pagina"] <= end]
        train = [r for r in in_range if r["set"] != "test"]
        agg = {}
        sigur = probabil = 0
        wsum = 0.0
        for r in train:
            score_pages.add(r["pagina"])
            conf = row_conf(d, r); w = weight(conf); wsum += w
            sigur += conf == "sigur"; probabil += conf != "sigur"
            p = pattern(d, r)
            if p:
                e = agg.setdefault(p[0], {"pattern": p[1], "count": 0,
                                          "weighted": 0.0, "page": r["pagina"]})
                e["count"] += 1; e["weighted"] += w
                seen[d].add(p[0])
            if d == "sintaxa":
                ctx = [c for c in (r.get("baza_context") or []) if c]
                tgt = r.get("baza_tinta")
                if tgt:
                    uni[tgt] += w
                    if ctx: bi[ctx[-1]][tgt] += w
                    if len(ctx) >= 2: tri[tuple(ctx[-2:])][tgt] += w
            if d == "formatare" and r.get("dx_median_pt") is not None:
                dx_train.append(r["dx_median_pt"])
        counts[d] = {"examples": len(train), "weighted": round(wsum, 1),
                     "sigur": sigur, "probabil": probabil,
                     "testExcluded": len(in_range) - len(train)}
        top = sorted(agg.values(), key=lambda e: -e["weighted"])[:14]
        for e in top: e["weighted"] = round(e["weighted"], 1)
        patterns[d] = top
    now = scores_now()
    batches.append({
        "index": len(batches), "pageStart": start, "pageEnd": end,
        "scorePages": len(score_pages), "counts": counts,
        "patterns": patterns,
        "scores": {d: {"before": prev_scores[d][0] if prev_scores else 0.0,
                       "after": now[d][0], "testSamples": now[d][1],
                       "label": LABELS[d]} for d in DOMAINS},
    })
    prev_scores = now

# scorul «înainte» al primului lot e 0: nimic importat încă.
meta = {
    "source": "antologia grecească a cântărilor liturgice (Apostolul Luca), "
              "~/workspace/psaltic-corpus/cantari-liturgice/",
    "pages": TOTAL_PAGES, "batchPages": BATCH_PAGES,
    "scorePages": len({r["pagina"] for d in DOMAINS for r in rows[d]
                       if r["set"] != "test"}),
    "testPages": len({r["pagina"] for d in DOMAINS for r in rows[d]
                      if r["set"] == "test"}),
    "confidence": {"sigurPct": acop["sigur"]["procent_caractere"],
                   "probabilPct": acop["probabil"]["procent_caractere"],
                   "weightSigur": 1.0, "weightProbabil": W_PROBABIL},
    "totals": {d: {"train": len(rows[d]) - EXPECTED[d][1],
                   "test": EXPECTED[d][1]} for d in DOMAINS},
}
meta["trainTotal"] = sum(v["train"] for v in meta["totals"].values())
meta["testTotal"] = sum(v["test"] for v in meta["totals"].values())
OUT.write_text(json.dumps({"meta": meta, "batches": batches},
                          ensure_ascii=False, separators=(",", ":")),
               encoding="utf-8")
print(json.dumps(meta, ensure_ascii=False, indent=1))
for b in batches:
    ex = sum(c["examples"] for c in b["counts"].values())
    te = sum(c["testExcluded"] for c in b["counts"].values())
    print(f"lot {b['index']+1}: p.{b['pageStart']}-{b['pageEnd']} "
          f"exemple={ex} testExclus={te} "
          + " ".join(f"{d}={b['scores'][d]['before']}->{b['scores'][d]['after']}"
                     for d in DOMAINS))
print("scris", OUT, OUT.stat().st_size, "octeți")
