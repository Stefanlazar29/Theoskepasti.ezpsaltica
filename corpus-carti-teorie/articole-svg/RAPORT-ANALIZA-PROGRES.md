# Raport de analiză a progresului — celelalte cărți de teorie

26 decembrie 2026. Analiză în sensul antrenării Theoreticon Mega: articole în română pe capitole (parafrazare citată cu pagina, fără reproducere lungă), ilustrații extrase grafic ca SVG, reguli/lecții cu pagina sursă, contradicții semnalate. Fără PDF-urile cărților în livrabile. Commitul automat îl dă agentul principal.

## Cifre per carte

| Carte | Pagini | Citit detaliat | Articole | Cuvinte | Ilustrații inventariate | SVG extrase | Reguli/lecții | Contradicții |
|---|---|---|---|---|---|---|---|---|
| Konstantinou I (Iași 2012) | 404 | 187/404 (68 anterior + 119 noi); toate 404 pe planșe de contact | 22 | 12.344 | 195 blocuri | 43 blocuri în 29 SVG (21 redesenări, 8 decupaje fidele) | 175 | 14 |
| Ionașcu (Sophia 2006) | 155 spread-uri | inventariere 155/155; detaliat anterior ~85 + 16 recitite acum | 22 + index | 5.026 | 59 unități | 21 unități în 18 SVG (toate redesenări) | 99 | 10 |
| Tabele psaltice | 7 | 7/7 verificat vizual | 7 + index | 1.936 | 11 blocuri | 7/7 tabele + subtabel în 9 SVG (0 decupaje) | 33 | 10 |
| **Total** | **566** | — | **51 + indexuri** | **19.306** | **265** | **56 SVG** | **307** | **34** |

## Acoperire

- **Konstantinou**: 11/11 capitole + 8/8 anexe. Cap. I–III integral; Cap. IV–XI introducerile teoretice per glas (scară/mărturie/apihimă/trepte/cadențe/atracții), exemplele inventariate grupat, netranscrise neumă cu neumă (carte modernă protejată).
- **Ionașcu**: 4/4 capitole + frontispiciu, dicționar/bibliografie, anexe (Polielee PDF 115–121, Penticostar PDF 122–155, incomplet). Diagramele glasurilor V și VI, lipsă anterior, citite și redesenate. Exercițiile inventariate, netranscrise neumă cu neumă; dicționarul eșantionat (19 termeni).
- **Tabele psaltice**: 7/7 secțiuni, 135 intrări + subtabel 8–15 trepte. Glifele compuse și scaunele mărturiilor codificate schematic în SVG (declarat în fișiere), nu facsimil.

## Contradicții semnalate (34 puncte)

Fiecare carte are `contradictii.md` cu puncte verificate contra corpusului Theoreticon Mega. Exemple: oxia 11 vs 10 semne vocalice; stratul Karas (kliton/spathi/zygos) absent din Theoreticon; semiton cromatic dur 6 vs 7; fthora nu comută automat genul; Zo natural vs ifes; enarmonic vs diatonic la III/VII; mărturii rând unic vs arhetipuri §101–§111; Ni=Do fix vs relativ.

## Limite oneste

- Konstantinou și Ionașcu sunt scanuri: citirea detaliată nu e integrală (187/404, respectiv ~55% + recitiri); inventarierea grafică e integrală pe planșe de contact.
- Exemplele muzicale nu sunt transcrise neumă cu neumă; glifele roșii descrise funcțional, păstrate vizual doar în decupaje.
- Rolurile de subagent din reguli/lecții sunt etichete funcționale, de confirmat la importul în Kratima.
- Rămân de extras: Konstantinou 152 blocuri, Ionașcu 38 unități (prioritate medie/scăzută), pentru ciclurile următoare.

## Fișiere

- `manifest.json` — manifest comun gata de import în Kratima (Figurine + articole vii + memorie activă).
- Per carte (`konstantinou/`, `ionascu/`, `tabele-psaltice/`): `articole/`, `svg/`, `inventar-ilustratii.md/.json`, `reguli-lectii.json`, `contradictii.md`, `manifest-partial.json`, `RAPORT.md`.
