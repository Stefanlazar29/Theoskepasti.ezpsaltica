# Raport analiză — Konstantinou, *Teoria și practica muzicii bisericești* I (Iași 2012)

## Cifre exacte

- **Pagini:** 404 total (scan fără text util; pagina PDF = pagina tipărită în eșantionul verificat). Citite vizual detaliat, pagină cu pagină: **187/404** (68 anterior, 2026-12-25 + 119 noi în această sesiune; lista exactă în `manifest-partial.json`). Toate cele 404 pagini au fost parcurse pe 12 planșe de contact 6×6 pentru inventarul grafic. OCR pornit ca ajutor de căutare, oprit după 10 pagini (lent, fără română); nu a fost folosit ca sursă de extragere.
- **Capitole:** 11/11 capitole + 8/8 anexe + prefețe/bibliografie acoperite. Capitolele I–III citite integral pagină cu pagină (p. 29–100, cu excepții minore de pagini de exemple în III). Capitolele IV–XI: introducerile teoretice ale fiecărei secțiuni de glas citite detaliat (scară, mărturie, apihimă, trepte, cadențe, atracții); paginile de fraze caracteristice/exemple muzicale inventariate grupat, nu transcrise neumă cu neumă. Anexele I–IV: introduceri + structură din planșe; Anexa V teorie citită; Anexa VI p. 371–375 detaliat + restul din planșe; Anexa VII p. 383–387 detaliat + restul din planșe; Anexa VIII/bibliografie inventariate.
- **Articole:** 22 fișiere în `articole/`, **12344 cuvinte** total. Parafrazare în română cu citare (PDF/tip. p.), fără reproducere lungă.
- **Ilustrații:** 195 blocuri grafice inventariate (`inventar-ilustratii.md/.json`), 43 blocuri extrase în **29 fișiere SVG** (21 redesenări vectoriale de diagrame/tabele, 8 decupaje fidele base64). Fiecare SVG are `<title>` RO + `<desc>` cu pagină/capitol; XML valid verificat prin parsare (29/29).
- **Reguli/lecții:** 175 în `reguli-lectii.json` (KON-01..83 din 2026-12-25 + 92 noi), fiecare cu pagina sursă și subagentul Kratima potrivit.
- **Contradicții:** 14 puncte în `contradictii.md` (8 față de Theoreticon Mega, 6 interne/terminologie), semnalate explicit, fără rezolvare forțată.

## Limite oneste

- Exemplele muzicale și exercițiile (majoritatea paginilor 104–362) sunt inventariate ca blocuri pe secțiune, nu transcrise și nu reproduse: carte modernă protejată; pentru antrenare neumă-cu-neumă e nevoie de transcriere separată, cu drept de folosire clarificat de Stefan.
- Glifele roșii (mărturii, ftorale) sunt descrise funcțional în articole/reguli și păstrate vizual doar în decupajele SVG; nu sunt codificate ca semne Neanes aici.
- Scara Glasului I difonic de la Ke (p. 280) e marcată „de verificat” în SVG: maparea exactă a treptelor cere imagine mărită.
- Anexa V p. 369–370 și Anexa VI p. 376–382 sunt rezumate din planșe de contact, nu citite detaliat pagină cu pagină.
- Fără PDF-ul cărții în livrabile. Fără commit.

## Fișiere

- `articole/` (22 articole), `svg/` (29 SVG), `inventar-ilustratii.md`, `inventar-ilustratii.json`, `reguli-lectii.json`, `contradictii.md`, `manifest-partial.json`, `RAPORT.md`.
