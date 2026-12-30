# Curriculum de programare pentru Qwen local Kratima — 10 limbaje

Cererea lui Stefan (26 decembrie 2026): „Sa-l invati pe modelul local DIEZ limbaj
de programare si sa ii dai accesul sa aiba capacitatea de a-si scrie propriul cod
pentru a se imbunatati cu acordul creatorului.”

## Ce s-a construit

**400 de exemple** conversaționale, câte **40 per limbaj** (32 antrenare + 8 test,
fără suprapunere între seturi), în formatul existent al pachetului
(`messages` system/user/assistant + `meta`), compatibil cu
`date/antrenare.jsonl` și cu antrenarea de noapte pe subseturi
(`qwen-direct/antreneaza_qwen.py`).

| Limbaj | Total | Antrenare | Test | Verificare soluții |
|---|---|---|---|---|
| TypeScript | 40 | 32 | 8 | rulat cu bun 40/40 (fără typecheck tsc) |
| JavaScript | 40 | 32 | 8 | rulat cu node 40/40 |
| Python | 40 | 32 | 8 | rulat cu python3 40/40, ieșire comparată exact |
| Rust | 40 | 32 | 8 | manual — rustc lipsește |
| Go | 40 | 32 | 8 | manual — go lipsește |
| C++ | 40 | 32 | 8 | compilat+rulat g++ 40/40 |
| C# | 40 | 32 | 8 | manual — dotnet lipsește |
| Java | 40 | 32 | 8 | manual — javac lipsește |
| SQL | 40 | 32 | 8 | rulat sqlite3 40/40, ieșire comparată exact |
| Bash/PowerShell | 40 | 32 | 8 | Bash rulat 20/20; PowerShell manual — pwsh lipsește |

**Total: 320 antrenare + 80 test.** Verificate prin rulare efectivă: **220/400**.
Restul de 180 sunt verificate manual (sintaxă idiomatică), marcate cinstit în
`meta.verificat="manual-fara-compilator"` — de recompilat când compilatoarele
vor fi disponibile.

## Tipuri de exemple

Amestec per limbaj: `explica` (cod real Kratima din staging — client/server
TypeScript, scripturi Python, migrații SQL Drizzle, `exporta_gguf.sh`),
`scrie` (funcții în domeniu psaltic: neume, glasuri, martirii, paginație, ison),
`corecteaza` (bug → patch testat), `exercitiu` (cu soluție), `traduce`
(între limbaje). Fiecare răspuns: explicație scurtă în română simplă + cod.
Regula de lucru e în system prompt și în exemple: patch mic → test →
**acordul creatorului Stefan** → abia apoi aplicare. Fără cod protejat copiat:
doar codul propriu Kratima (fragmente scurte) și exemple scrise pentru curriculum.

## Fișiere

- `antrenare-programare.jsonl` (320) și `test-programare.jsonl` (80) — unificate
- `fragmente/<limbaj>.jsonl` — cele 10 fragmente sursă
- `evaluare-programare.json` — cifre per limbaj (tipuri, verificare, lungime răspuns)
- `unifica_evalueaza.py` — validează, unifică, evaluează; dacă există
  `raspunsuri-model.jsonl` (răspunsurile modelului pe test, în ordine),
  calculează scor de suprapunere per limbaj
- `genereaza.py`, `genereaza_python_sql.py` — generatoarele reproductibile
  pentru C++/C# și Python/SQL (verifică înainte de scriere)

## Cum intră în antrenarea de noapte

Exemplele se adaugă subseturilor de noapte alături de cele 2.637 psaltice:
`cat programare/antrenare-programare.jsonl >> date/antrenare.jsonl` (sau lot
separat, ca să nu dilueze psaltica — recomandat lot separat, alternând nopțile).
Testul de programare (80) rămâne neatins, ca evaluarea per limbaj să fie cinstită.

## Limite cinstite

- 40 de exemple/limbaj e un început de curriculum, nu stăpânirea limbajului:
  modelul învață formatul, idiomurile de bază și domeniul psaltic în cod.
  Creșterea vine din patch-urile reale propuse, testate și aprobate de Stefan,
  care devin exemple noi.
- Rust/Go/C#/Java/PowerShell necompilate aici — posibil erori mărunte de
  sintaxă; marcate ca atare, nu prezentate ca verificate.
- Capacitatea de a-și scrie codul rămâne în regimul stabilit: propune,
  echipa/ciclul testează, evaluarea decide, Stefan aprobă. Modelul nu își
  modifică singur codul în producție.
