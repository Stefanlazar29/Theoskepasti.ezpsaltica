# Raport de analiză — antrenarea subagenților din Theoreticon Mega (SVG + articole)

Data: 26 decembrie 2026. Sursa: *Θεωρητικόν Μέγα τῆς Μουσικῆς*, Hrisant din Madytos, Trieste 1832, 306 pagini PDF studiate integral anterior (corpus normativ 1.664 reguli, 794 termeni). Antrenarea în sensul lui Stefan: **importul de SVG-uri și crearea de articole — traducerea textului și extragerea grafică a ilustrațiilor**. Lucrare împărțită la 4 subagenți (ilustrații; Cărțile I–II; Cărțile III–V; Partea a II-a istorică), coordonată și verificată central.

## Cifre exacte

| Livrabil | Rezultat |
|---|---|
| Ilustrații inventariate în carte | **70 de blocuri grafice** (33 prioritate înaltă, 29 medie, 8 scăzută; 31 semne, 17 tabele, 17 diagrame, 4 viniete, 1 chironomie-text) |
| SVG-uri extrase | **24** (34% din inventar; prioritățile cerute acoperite) |
| — redesenare vectorială | 3 (scara diatonică §18, sinteza sistemelor, scara celor opt glasuri §299) |
| — decupaj încorporat în SVG | 21 (fidel, cu metadate pagină+paragraf) |
| Articole în română | **62 + 3 indexuri, 48.692 cuvinte** |
| Acoperire text | **100%**: Partea I §1–462 integral, Partea a II-a §1–84, frontispiciu/prolog/cuprins, errata, subscriitori |
| Reguli din corpus legate în articole | ~1.640 referințe de id-uri (601 Cărțile I–II, 746 III–V, 297 Partea a II-a+frontispiciu) |
| Manifest de import Kratima | `manifest.json` (articole + SVG + surse) |

## Ilustrațiile extrase (24)

Scara diatonică διαπασῶν §18 · semne cantitative §27 · pinax sinteza semnelor §42 · paralaghie diatonică §45 · pandoura/monocord §§63–65 · τροχός §68 + pinax §73 · sinteza sistemelor (τριφωνία/τροχός/διαπασῶν) · martirii diatonice §111 (2 tabele) · semne calitative §129 · exemplu ritmic §183 · scări cromatice §245 · scări enarmonice/mixte §262 · sistem pentacordal §293 · scara celor opt glasuri §299 · apihime glasuri 1–2 §§309–310 · martirii/fthore §325 · pinax glasuri-martirii §376 · fthora pe scară §380 · fthore pe scări §382 · chironomie §208 (text) · tetracorduri antice §221 · rapoarte de intervale §228. Fiecare cu `<title>` RO și `<desc>` cu pagina PDF/tipărită + paragraful; XML valid verificat, decupaje verificate vizual.

## Articolele (62)

- **Cărțile I–II: 27 articole** (12+15 capitole, §1–216, 15.158 cuvinte).
- **Cărțile III–V: 26 articole** (§217–462, 21.758 cuvinte; cele opt glasuri câte un articol).
- **Partea a II-a + frontispiciu: 9 articole** (§1–84 istoric, errata, subscriitori, 11.396 cuvinte).
Traducere de lucru/parafrazare în română, cu citarea paginii și paragrafului, termeni grecești, legături la reguli și la SVG-uri. Fără reproducere lungă cuvânt cu cuvânt.

## Ce rămâne

- **46 de unități grafice neextrase** (mai ales medie/scăzută). Următoarele candidate: apihimele glasurilor III–plagal IV, scările cromatice Γ/Δ, paralaghia cromatică continuă, exemplul notație veche/nouă (PDF 287).
- Vectorizarea completă a celor 21 de decupaje (acum raster în SVG, ~15,8 MB total) — de făcut treptat, unde datele sunt sigure; la mărire mare se vede rezoluția randării.
- Errata (PDF 298) de aplicat punctual la citarea teoriei; articolele o semnalează, nu o rescriu automat.

## Limite oneste

1. **Chironomia nu are ilustrații în carte** (§§208–214 e numai text). SVG-ul 22 păstrează definiția tipărită și spune asta; figurine chironomice cer altă sursă.
2. Glife mici de martirii/fthore/apihime descrise funcțional în articole, marcate „de verificat pe original”, nu inventate; diagrama rotită PDF 144 greu lizibilă; PDF 257 pătată de cerneală.
3. Redesenările vectoriale verificate pe coordonate/date față de original, nu pe randare SVG→PNG (fără renderer pe mașină) — de privit o dată în browser la import.
4. Unitatea de numărare a ilustrațiilor e blocul grafic; neumele singulare din proză sunt grupate per capitol.
5. Poziționările fine Neanes nu sunt atribuite cărții; contradicțiile interne (tabelul §376 cu 7 rânduri pentru 8 glasuri, isonuri multiple pe glas) sunt semnalate în articole.

## Import și commit

`manifest.json` e gata de import în Kratima (Figurine + articole vii + memoria activă). SVG-urile și articolele sunt text (MD/JSON/SVG) și intră în snapshot-ul GitHub; PDF-ul cărții NU se urcă. Atenție la mărime: svg/ ≈ 15,8 MB din cauza decupajelor încorporate — commitul poate cere împărțire în mai multe părți, ca precedentul 413. Commitul îl face agentul principal, împreună cu acest raport.
