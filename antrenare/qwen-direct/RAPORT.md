# Antrenare Qwen direct — Kratima, 26 decembrie 2026

## Ce s-a rulat efectiv
- **Model**: Qwen3-0.6B (596M parametri), bază înghețată bf16, **LoRA r=8** (3,9M parametri antrenabili, 0,65%), CPU, batch 4, secvență ≤256, lr 2e-4 OneCycle, loss doar pe răspuns.
- **Date**: subset de 600 din cele 2.637 de exemple text/structură Kratima (amestecate, seed 42). Testul de 245 a rămas neatins; evaluarea înainte/după pe primele 60.
- **Computer**: 4 nuclee (cotă efectivă ~1,5), 7,8 GiB RAM (limită cgroup 6 GiB), fără GPU NVIDIA. Verificat din nou la pornire.

## Rezultat măsurat (test neatins, 60 de exemple)
| | Loss | Perplexitate |
|---|---|---|
| Qwen3-0.6B bază | 3,8724 | 48,06 |
| + adaptor LoRA (pasul 50, ~200 de exemple văzute) | **2,3819** | **10,83** |

Loss de antrenare: 4,13 (pas 1) → 3,97 (10) → 3,57 (20) → 3,09 (30) → 2,60 (40) → 2,38 (50) → 1,95 (90).
Eșantioanele generate sunt în `evaluare-partial.json`: adaptorul răspunde scurt, în formatul Kratima, cu citare — dar citările sunt încă inventate la acest stadiu (ex. [TM-101-01] în loc de [TM-081-217]). Formatul se învață repede; exactitatea cere mai multe date/pași.

## Zidul întâlnit, exact
- Ritm: **~30 s/pas** (batch 4), adică ~7,5 s/exemplu. Cei 600 de exemple = ~75 de minute; toate cele 2.637, o epocă = **~5,5 ore**; 3 epoci = ~16 ore.
- **Memorie**: la pasul ~95 procesul a fost omorât OOM (RSS 5,9 GB, limita 6 GiB). Adaptorul salvat la pasul 50 a supraviețuit și e cel evaluat mai sus. Cauza: activări batch 4 fără gradient checkpointing + fragmentare. Remediu local: batch 2 + checkpointing + salvare la 25 de pași (mai lent cu ~30%).
- Qwen3-VL (citire imagine→structură) **nu încape** aici: 2B/4B cu encoder vizual + activări pe imagini depășește memoria și timpul CPU cu un ordin de mărime. Setul de 1.465 de perechi rămâne pregătit pentru GPU.

## Ce deblochează
- **GPU închiriat** (fără acordul lui Stefan nu s-a cheltuit nimic și nu s-au încărcat date extern): un GPU de 16–24 GB (ex. A10/3090/4090) antrenează Qwen3-0.6B/1.7B pe toate cele 2.637 de exemple în minute și Qwen3-VL-4B QLoRA pe perechile imagine→structură în ~1–3 ore. Cost orientativ cunoscut din pachet: **5–30 €/rulare**.
- Local, fără bani: rulări de noapte pe subseturi de ~600 de exemple, cu batch 2, acumulând adaptorul — fezabil, dar lent.

## Livrabile
- `adaptor-lora-partial/` — adaptorul LoRA de la pasul 50 (15 MB), încărcabil peste Qwen3-0.6B.
- `antreneaza_qwen.py`, `evalueaza_adaptor.py` — scripturile rulării.
- `antrenare.log`, `evaluare-partial.json` — jurnalul și măsurătorile.
- `model-qwen3-0.6b/` (1,5 GB) și `venv/` (1,3 GB) sunt locale, nu pentru commit.

## Noaptea 27 decembrie 2026 — lot programare (alternare)
- Pornire: `adaptor-lora-partial/` (pasul 50 psaltic), neatins. Candidat separat
  `adaptor-candidat-2026-12-27-programare/`, salvat la fiecare 10 pași.
- Date: 160 din 320 exemple programare (16/limbaj, seed 20261227; restul 160
  rămân pentru următoarea noapte de programare, `--offset 160`). Audit înainte:
  0 duplicate, 0 suprapunere train/test, eșantion manual verificat corect.
- Regim: batch 2 + gradient checkpointing (remediul OOM), lr 8e-5 OneCycle,
  seq ≤320, 80 de pași, 16,7 s/pas, RSS max 3,92 GB — fără OOM.
- **Evaluare pe teste neatinse, integral (80 programare + 245 psaltice):**

  | | Înainte | După |
  |---|---|---|
  | Programare ppl | 8,60 | **6,14** (−28,6%) |
  | Psaltic ppl | 10,31 | 10,56 (+2,4%, uitare ușoară) |

- Eșantioane: programarea nu mai inventează citări TM, dar explicațiile rămân
  vagi; psaltic citările rămân inventate și un eșantion neagă greșit regula
  („Diesis nu se privesc numai pe coardă"). Formatul e învățat, exactitatea nu.
- Decizie supervizare: candidat **promovat** în `adaptor-lora-curent/` (câștig
  mare pe lot, uitare mică, recuperabilă la noaptea psaltică următoare);
  adaptorul vechi rămâne intact pentru revenire.
- Corecții: 6/160 exemple de antrenare erau trunchiate la 320 de tokeni —
  scriptul `continua_noapte.py` le scoate acum din antrenare. Următoarea noapte:
  lot psaltic din `adaptor-lora-curent`, apoi programare `--offset 160`.
- Detalii: `rezultate-noapte-2026-12-27.json`, `antrenare-noapte-2026-12-27.log`.
  Adaptorul (15 MB binar) rămâne local, nu intră în commit.
- Commit: staging pregătit (`antrenare/qwen-direct/` + `antrenare/programare/RAPORT.md`,
  manifest `kratima-qwen-noapte-20261227.paths0`), dar push-ul nu s-a aplicat:
  serviciul s-a repornit de două ori în timpul lui, head remote verificat
  neschimbat (`5612b06aa196286e0e97c0d5ef7995b174e01766`). De reluat la aprobarea lui Stefan.

## Noaptea 28 decembrie 2026 — lot psaltic + replay programare
- Pornire: `adaptor-lora-curent/` (după noaptea de programare), neatins.
  Candidat separat `adaptor-candidat-2026-12-28-psaltic/`, salvat la 10 pași.
- Date: 128 psaltice (seed 20261228, offset 0 din 2.637) + 32 replay
  programare deja antrenate contra uitării = 160; 4 trunchiate la 320 tokeni
  scoase, 78 de pași batch 2 + gradient checkpointing, lr 8e-5,
  15,7 s/pas, RSS max 3,77 GB — fără OOM. Audit înainte: 0 duplicate,
  0 suprapunere întrebare/răspuns între antrenare și testele neatinse.
- **Evaluare pe teste neatinse, integral (245 psaltice + 80 programare):**

  | | Înainte | După |
  |---|---|---|
  | Psaltic ppl | 10,56 | **9,14** (−13,4%) |
  | Programare ppl | 6,14 | 6,16 (+0,3%, replay-ul a ținut uitarea) |

- Eșantioane răspândite (prog test 0/40, psaltic test 0/120), cu audit
  automat de citări: conținutul psaltic s-a corectat („Intervalul pa:Pa =
  1:½"), dar citarea rămâne inventată ([TM-111-02] în loc de [TM-081-217]);
  1 citare inventată înainte, 1 după. Eșantionul de glosar repetă variantele
  termenului — datele de glosar (715, dintre care 240 cu definiții multiple
  concatenate cu „;") învață ecoul, de curățat/stratificat la loturile viitoare.
- Decizie supervizare, după poarta stabilită înainte de antrenare (ppl
  psaltic în scădere + regresie programare ≤5% + fără citări inventate):
  ppl trece ambele domenii, citările nu — candidatul rămâne **separat,
  nepromovat** în `adaptor-lora-curent/`; linia de antrenare continuă din
  candidat ca să nu se piardă câștigul, `curent` rămâne rezerva de revenire.
  Modelul nu e de încredere pentru citări TM la acest stadiu.
- Corecții în `continua_noapte.py`: replay din domeniul opus (programare și,
  adăugat acum, `--replay-psaltic` pentru noaptea următoare), eșantioane
  răspândite în test, audit automat al citărilor inventate, data raportului
  automată. Următoarea noapte: programare `--offset 160` (128 noi) +
  `--replay-psaltic 32`, pornind din candidatul din 28 decembrie.
- Detalii: `rezultate-noapte-2026-12-28.json`,
  `antrenare-noapte-2026-12-28.log`. Adaptorul (15 MB binar) rămâne local.
