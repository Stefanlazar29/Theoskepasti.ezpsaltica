#!/usr/bin/env python3
"""Generează datele de antrenare Kratima din sursele reale ale lui Stefan.
Nu inventează perechi: fiecare exemplu poartă sursa. Rulabil oricând pentru regenerare."""
import json, csv, os, random, collections, shutil

random.seed(42)
HOME = os.path.expanduser('~')
OUT = os.path.join(HOME, 'workspace/kratima-antrenare')
SYS = ("Ești modelul psaltic Kratima, administrator fidel Theoreticon Mega "
       "(Hrisant din Madytos, Trieste 1832). Răspunzi în română simplă, citezi regula și pagina, "
       "nu inventezi semne sau martirii; ce e nesigur marchezi «de verificat psaltic».")

def conv(user, assistant, meta):
    return {"messages": [{"role": "system", "content": SYS},
                          {"role": "user", "content": user},
                          {"role": "assistant", "content": assistant}],
            "meta": meta}

rules = json.load(open(f'{HOME}/workspace/psaltic-corpus/theoreticon-mega/corpus-normativ.json'))
glosar = list(csv.DictReader(open(f'{HOME}/workspace/psaltic-corpus/theoreticon-mega/glosar-teorie.csv')))

# Împărțire deterministă: ~10% din reguli + glosar merg în setul-test, niciodată la antrenare
idx = list(range(len(rules))); random.shuffle(idx)
test_rule_idx = set(idx[:166])
gidx = list(range(len(glosar))); random.shuffle(gidx)
test_gl_idx = set(gidx[:79])

train, test = [], []
cats = collections.Counter()

for i, r in enumerate(rules):
    cit = f"[{r['id']}, PDF {r['pagina_pdf']}, tipărit {r['pagina_tiparita']}, §{r['paragraf']}]"
    q = f"Ce spune Theoreticon Mega despre: {r['titlu']}?"
    a = f"{r['regula']} {cit}"
    if r.get('exceptii') and r['exceptii'] != '—':
        a += f" Excepții: {r['exceptii']}"
    if r.get('conflicte_neanes') and r['conflicte_neanes'] != '—':
        a += f" Atenție, diferență față de Neanes/practica modernă: {r['conflicte_neanes']}"
    if r['incredere'] == 'mica':
        a += " (citire nesigură în scan — de verificat psaltic)"
    ex = conv(q, a, {"sursa": "theoreticon-mega", "categorie": r['categorie'],
                     "id": r['id'], "incredere": r['incredere']})
    (test if i in test_rule_idx else train).append(ex)
    if i not in test_rule_idx: cats[f"reguli-{r['categorie']}"] += 1

    # exemplu de verificare în editor, doar unde regula cere acțiune
    if r['actiune_editor'] in ('refuza', 'avertizeaza') and i not in test_rule_idx:
        train.append(conv(
            f"Verifică în partitură situația: {r['titlu']}. Ce faci?",
            f"{'Refuz combinația' if r['actiune_editor']=='refuza' else 'Avertizez și propun corectarea'}: "
            f"{r['regula']} {cit}",
            {"sursa": "theoreticon-mega", "categorie": "verificare-editor", "id": r['id']}))
        cats['verificare-editor'] += 1

for i, g in enumerate(glosar):
    ex = conv(f"Ce înseamnă termenul psaltic «{g['termen_grec']}» ({g['transliterare']})?",
              f"{g['echivalent_roman']}: {g['definitie_scurta']} "
              f"[glosar Theoreticon Mega, PDF {g['pagini_pdf']}]",
              {"sursa": "glosar-theoreticon", "categorie": "glosar"})
    (test if i in test_gl_idx else train).append(ex)
    if i not in test_gl_idx: cats['glosar'] += 1

# Reguli de așezare ale lui Stefan (din partiturile și imaginile lui de referință)
asezare = [
    ("Unde stă gorgonul?", "Gorgonul stă deasupra semnului de bază, aliniat la componenta purtătoare. "
     "Sub semn doar la oligonul fără sprijin dedesubt și la kentemata singură. [regula lui Stefan, din partiturile-model]"),
    ("Ce distanță las între neume?", "Standard 2 mm de la o neumă la alta, reglabil; la justify spațiul crește egal, minimul de 2 mm se păstrează."),
    ("Unde stă klasma?", "Klasma stă deasupra pe semnele simple (ison, oligon, apostrof, elafron, hamili) și dedesubt pe petasti și compușii înalți/descendenți; niciodată pe kentemata."),
    ("Unde stă argonul?", "Argonul stă numai pe oligon cu kentemata dedesubt."),
    ("Cum se așază o neumă compusă?", "Parte cu parte, fără suprapuneri: semnul de bază, temporalele în partea lor, heteronul sub grup, vareia deasupra spre stânga, fthora și martiria lângă grup fără să acopere neuma."),
]
for q, a in asezare:
    train.append(conv(q, a, {"sursa": "reguli-stefan", "categorie": "asezare"}))
    cats['asezare'] += 1

# Perechi de fraze diortosire reale (inventar corpus, Axion)
fraze = [
    ("Ἄξιόν ἐστιν ὡς ἀληθῶς μακαρίζειν σε τὴν Θεοτόκον",
     "Vrednică ești cu adevărat să te fericim, Născătoare de Dumnezeu"),
    ("τὴν ἀειμακάριστον καὶ παναμώμητον καὶ μητέρα τοῦ Θεοῦ ἡμῶν",
     "Cea pururi fericită și prea nevinovată și Maica Dumnezeului nostru"),
    ("τὴν τιμιωτέραν τῶν Χερουβὶμ καὶ ἐνδοξοτέραν ἀσυγκρίτως τῶν Σεραφίμ",
     "Ceea ce ești mai cinstită decât Heruvimii și mai mărită fără de asemănare decât Serafimii"),
    ("τὴν ἀδιαφθόρως Θεὸν Λόγον τεκοῦσαν",
     "care fără stricăciune pe Dumnezeu Cuvântul ai născut"),
    ("τὴν ὄντως Θεοτόκον, σὲ μεγαλύνομεν",
     "pe tine, cea cu adevărat Născătoare de Dumnezeu, te mărim"),
]
for gr, ro in fraze:
    train.append(conv(f"Diortosește fraza grecească: «{gr}»",
                      f"«{ro}» — alinierea se face pe fraza melodică și cadență, nu cuvânt cu cuvânt.",
                      {"sursa": "inventar-corpus-axion", "categorie": "diortosire"}))
    cats['diortosire'] += 1

# Imagine -> structură: DOAR perechea reală existentă (Axion Stanitsas: 3 imagini -> .byzx de lucru)
img_dir = f'{HOME}/workspace/user/media_library/image'
perechi = []
for fn in ['axion_nasterii_stanitsas.png', 'axion_nasterii_stanitsas_2.png', 'axion_nasterii_stanitsas_3.png']:
    p = os.path.join(img_dir, fn)
    if os.path.exists(p):
        perechi.append({"imagine": f"imagini/{fn}",
                        "structura": "structuri/Axionul-Nasterii-Stanitsas-glas1-argos.byzx",
                        "stare": "versiune de lucru, de verificat psaltic de Stefan",
                        "sarcina": "Transcrie pagina în căsuțe structurate (semn de bază, temporale, silabă, martirii)."})
os.makedirs(f'{OUT}/date/imagini', exist_ok=True)
os.makedirs(f'{OUT}/date/structuri', exist_ok=True)
for fn in os.listdir(img_dir):
    if fn.startswith(('axion_', 'Glas_3')):
        shutil.copy(os.path.join(img_dir, fn), f'{OUT}/date/imagini/{fn}')
shutil.copy(f'{HOME}/workspace/axion-stanitsas/Axionul-Nasterii-Stanitsas-glas1-argos.byzx',
            f'{OUT}/date/structuri/')

random.shuffle(train); random.shuffle(test)
with open(f'{OUT}/date/antrenare.jsonl', 'w') as f:
    for ex in train: f.write(json.dumps(ex, ensure_ascii=False) + '\n')
with open(f'{OUT}/test/test.jsonl', 'w') as f:
    for ex in test: f.write(json.dumps(ex, ensure_ascii=False) + '\n')
with open(f'{OUT}/date/imagine-structura.jsonl', 'w') as f:
    for p in perechi: f.write(json.dumps(p, ensure_ascii=False) + '\n')

raport = {"antrenare_total": len(train), "test_total": len(test),
          "imagine_structura": len(perechi), "pe_categorii": dict(cats)}
json.dump(raport, open(f'{OUT}/raport-acoperire.json', 'w'), ensure_ascii=False, indent=2)
print(json.dumps(raport, ensure_ascii=False, indent=2))
