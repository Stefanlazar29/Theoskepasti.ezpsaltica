# RAPORT — Tabele psaltice (articole + SVG + reguli pentru subagenții Kratima)

Generat 2026-12-26. Sursa: `~/workspace/user/files/Tabele-psaltica.pdf` (7 pagini A4, autor PDF „Krys”, 2011). Pornit din materialul existent `~/workspace/psaltic-corpus/incarcari-2026-12-25/` (parti/03-tabele.json/.md, articole/tabele-psaltica.md) și verificat vizual pagină cu pagină pe randări noi (toate cele 7 pagini citite direct, ca imagini, în această trecere). Model de livrabil: Theoreticon Mega articole-svg.

## Cifre exacte
- Pagini acoperite: **7/7**; secțiuni: **7**; intrări: **135** (T1=8, T2=10, T3=11, T4=57, T5=13, T6=15, T7=13) + subtabel rar 8–15 trepte: **8 rânduri** (p. 4).
- Articole: **7 + 1 INDEX** în `articole/`, total **1936 cuvinte** (parafrazare citată cu pagina, fără reproducere lungă).
- SVG: **9** în `svg/` (T4 împărțit pe pagini: 04a p.2=23 intrări, 04b p.3=28, 04c p.4=6+8 rare), toate cu titlu RO + pagină + secțiune în `<title>/<desc>/<metadata>`, XML valid verificat programatic (parse la generare), randate PNG cu cairosvg și verificate vizual față de original (02, 03, 04a, 06 citite ca imagini față de original; toate 9 randate PNG fără eroare).
- Blocuri inventariate: **11** (7 tabele + 1 subtabel + 3 note marginale); extrase în SVG: 7/7 tabele + subtabelul; notele în articole/note SVG. Decupaje încorporate: **0**.
- Reguli/lecții: **33** în `reguli-lectii.json` (21 reguli parafrazate cu pagina + 12 lecții derivate), fiecare cu subagentul Kratima potrivit.
- Contradicții: **10 puncte** + interne, în `contradictii.md` (vs. Theoreticon Mega corpus-normativ.json, Konstantinou, Ionașcu).
- `manifest-partial.json`: gata de îmbinat în manifestul comun.

## Limite oneste
- Glifele compuse (T4, T5) și scaunele mărturiilor (T2) sunt **codificate/schițate schematic** în SVG (direcție+trepte+culoare), declarat în fiecare fișier: componentele nu sunt numite în sursă, iar un facsimil vectorial ar falsifica forma. Semnele simple/temporale/hironomice sunt redesenate după forma văzută, dar nu sunt glifele fontului original (font privat, fără Unicode) și nu înlocuiesc maparea Neanes.
- Exemplele grafice din coloanele 3–4 ale temporalelor sunt numărate, nu transcrise neumă cu neumă (ca în extracția anterioară).
- Roșul nu e explicat global în sursă; înregistrat ca dată, nu interpretat.
- Rolurile de subagent din reguli-lectii.json: „Sintaxă neumatică” și „Structură/fraze” sunt atestate în memoria proiectului; celelalte (Martirii/scări, Ritm/temporale, Expresie/hironomice, Transcriere/OCR, Diortosire) sunt etichete funcționale propuse pentru rutare — de confirmat la îmbinare.
- Contradicțiile cu Konstantinou/Ionașcu se sprijină pe extracțiile existente (68/404 pagini Konstantinou, ~55% Ionașcu), nu pe recitirea integrală a acelor cărți.
- Fără PDF în livrabile. Fără commit.
