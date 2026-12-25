# Raport — Ionașcu, Teoria muzicii psaltice (Sophia, 2006), pentru subagenții Kratima

Analiză în sensul antrenării Theoreticon Mega: articole + ilustrații SVG + reguli/lecții cu pagina sursă. Pornit din materialul existent (`~/workspace/psaltic-corpus/incarcari-2026-12-25/`, partea Ionașcu: 65 reguli, 6 grupe de tabele, 19 termeni, 8 tipuri de exemple, ~55% acoperire), nu de la zero. Fără PDF-ul cărții în livrabile. Fără commit.

## Cifre exacte

- **Articole:** 22 (+ `articole/INDEX.md`), 5.026 de cuvinte. Capitole acoperite: **4/4**, plus frontispiciu/cuprins, dicționar/bibliografie și anexe.
- **Ilustrații inventariate:** 59 de unități grafice (32 prioritate înaltă, 23 medie, 4 scăzută).
- **SVG extrase:** 18 fișiere, acoperind 21 de unități inventariate; XML valid verificat prin parsare pentru toate cele 18. Tip: redesenare vectorială a structurii/valorilor (diagrame de scară, tabele, clasificări); niciun decupaj raster din scan și nicio glifă inventată — la mărturii celulele sunt marcate „glifă”.
- **Reguli/lecții:** 99 în `reguli-lectii.json` = 65 reguli anterioare cu paginare reverificată + 15 lecții noi din citirea acestei treceri + 19 termeni de glosar. Fiecare cu pagina tipărită, pagina PDF și subagentul Kratima potrivit (rol funcțional).
- **Contradicții:** 10 puncte în `contradictii.md`, verificate contra `theoreticon-mega/corpus-normativ.json` cu id-uri de regulă și paragrafe.

## Acoperire măsurată onest

- PDF: 155 de pagini, fiecare un spread de 2 pagini de carte; cartea PDF pp. 1–114 (tipărit 5–228), anexă Polielee PDF pp. 115–121, anexă Penticostar (notație dublă) PDF pp. 122–155 (tipărit 12–79, incomplet). Corespondență verificată vizual: PDF p. *n* = pagini tipărite 2*n* și 2*n*+1.
- **Inventariere vizuală: 155/155 spread-uri**, parcurse pe 8 planșe de contact randate în această trecere (inventar grafic complet, nu citire de text).
- **Citire detaliată anterioară:** ~85/155 spread-uri (~55%, eșantionare sistematică; lista exactă nu s-a păstrat).
- **Citire detaliată în această trecere:** 16 spread-uri la 150 dpi — PDF pp. 8, 41, 42, 48, 52, 53, 57, 64, 67, 70, 83, 84, 88, 100, 113, 114. Uniunea celor două citiri detaliate nu se adună orb, pentru că suprapunerea cu eșantionul anterior nu e reconstructibilă exact.
- Diagramele glasurilor V (carte p. 128) și VI (p. 135), lipsă din eșantionul anterior, au fost citite acum și redesenate.

## Corecții față de materialul anterior

1. Regula pentru carte p. 17 cita PDF p. 9; vizual e PDF p. 8 (spread pp. 16–17) — corectat în `reguli-lectii.json`, cu notă.
2. Granițele anexelor: anterior aproximativ 115–122 / 123–155; verificat Polielee PDF pp. 115–121, Penticostar PDF pp. 122–155.
3. Zo natural vs ifes și enarmonic vs diatonic III/VII au fost reverificate pe pagină (pp. 105, 115, 141) și contra Hrisant (§233, §237, §257–263, §362–363): sunt diferențe de strat teorie/practică și de model (varis), nu erori simple — vezi `contradictii.md`.

## Limite oneste

- Scan imagine fără strat text, cu watermark diagonal și margini uneori tăiate; neumele mici din tabele au încredere medie la citire. OCR nefolosit (fără română).
- Exercițiile, formulele de intonație și cadențele sunt inventariate pe glas/tact/treaptă finală, **nu transcrise neumă cu neumă**; blocurile de semne rămân prioritate pentru o trecere de transcriere dedicată.
- Dicționarul e citit eșantionat (19 termeni extrași anterior), nu integral (pp. 208–223).
- SVG-urile redesenează structura și valorile; forma exactă a glifelor (mărturii, ftorale) se citește din partitură/Neanes, nu din aceste scheme.
- Subagentul Kratima e indicat prin rol funcțional; numele oficiale ale celor 7 roluri din aplicație nu sunt confirmate în materialul citit aici.
- Anexele sunt din alte volume decât cartea Ionașcu și sunt etichetate ca atare; Penticostarul e incomplet în PDF.

## Fișiere

- `articole/` — 22 de articole + `INDEX.md`
- `svg/` — 18 SVG cu metadate (titlu RO, pagină tipărită, pagină PDF, capitol)
- `inventar-ilustratii.md` + `inventar-ilustratii.json` — 59 inventariate, 21 acoperite de SVG
- `reguli-lectii.json` — 99 reguli/lecții/glosar cu pagină sursă și subagent
- `contradictii.md` — 10 puncte vs Theoreticon Mega + note interne
- `manifest-partial.json` — gata de îmbinat în manifestul comun
- `RAPORT.md` — acest raport
