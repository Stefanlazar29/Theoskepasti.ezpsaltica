# Tabele psaltica — extracție structurată pentru Kratima

- Sursă: `~/workspace/user/files/Tabele-psaltica.pdf` — 7 pagini A4, titlu PDF „Tabele psaltica”, autor „Krys”, creat 2011-12-23 (metadate).
- Statut: Sursă normativă avizată academic (conform clarificării lui Stefan, 25.12.2026): teoria și stilul neumelor intră automat în corpusul normativ/de antrenare Kratima, fără poartă de confirmare. Încrederea marchează DOAR siguranța citirii paginii, nu valabilitatea regulii.
- Metodă: pdfinfo + pdftotext -layout (text românesc bun, glife neumice în font privat = caractere fără sens) + randare pdftoppm 200dpi și citire vizuală integrală, pagină cu pagină (7/7), cu crop mărit pentru mărturii (p.1) și hironomice (p.7).
- Total: **7 secțiuni/tabele, 135 intrări** (T1=8, T2=10, T3=11, T4=57+8 rar, T5=13, T6=15, T7=13), 21 reguli, 16 termeni de glosar.
- Limite: Glifele neumice nu au echivalent Unicode în PDF; compusele sunt identificate prin relație+interval+culoare, nu prin cod de glifă — legarea la Neanes se face după aceste chei. Exemplele grafice din coloanele 3–4 (temporale) și variantele 8–15 trepte sunt numărate, nu transcrise neumă cu neumă. Culoarea roșu nu e explicată global în sursă; e înregistrată ca atare.

## T1 · 1. Denumirea treptelor (p. 1)
- Tip/coloane: listă (fără chenar) | Coloane: scriere latinească; scriere grecească (inițială majusculă); scriere grecească (minusculă); corespondență muzică apuseană
- Încredere citire: mare

| ordine | latina | greaca_majuscula | greaca_minuscula | apusean | pagina |
|---|---|---|---|---|---|
| 1 | NI | Νη | νη | Do | 1 |
| 2 | PA | Πα | πα | Re | 1 |
| 3 | VU | Βου | βου | Mi | 1 |
| 4 | GA | Γα | γα | Fa | 1 |
| 5 | DI | Δι | δι | Sol | 1 |
| 6 | KE | Κε | κε | La | 1 |
| 7 | ZO | Ζω | ζω | Si | 1 |
| 8 | NI (octavă) | Νη | νη | Do | 1 |

## T2 · 2. Mărturiile scărilor diatonice (p. 1)
- Tip/coloane: rând unic de mărturii (fără chenar); NU sunt tabele separate pe glasuri/scări | Coloane: treaptă (dedesubt, latină); literă deasupra (=treapta); scaunul treptei (dedesubtul literei)
- Încredere citire: mare pentru trepte/ordine; medie pentru transcrierea grafică a scaunelor (font psaltic vechi, fără echivalent Unicode sigur)
- Neclaritate: Scaunele sunt descrise grafic, nu codificate Unicode; pentru Kratima se leagă de glifele Neanes după treaptă, nu după descriere.
- Neclaritate: Zo, = Zo grav (virgulă jos); Zo'/Ni'/Pa' = octava superioară (apostrof).

| ordine | treapta | litera_deasupra | scaun_descriere_grafica | pagina |
|---|---|---|---|---|
| 1 | Zo, | ζ | semn ondulat orizontal (scaun) | 1 |
| 2 | Ni | ν | scaun tip α/„d” cu cârlig | 1 |
| 3 | Pa | π | scaun tip q | 1 |
| 4 | Vu | β (formă mică, ca 6) | scaun tip λ/χ | 1 |
| 5 | Ga | γ (formă ca Γ mic) | scaun tip „n” dublu | 1 |
| 6 | Di | Δ cu două puncte dedesubt | scaun tip α/„d” cu cârlig | 1 |
| 7 | Ke | χ cu două puncte dedesubt | scaun tip q | 1 |
| 8 | Zo' | ζ' | scaun tip λ/χ | 1 |
| 9 | Ni' | ν' | scaun tip „n” dublu | 1 |
| 10 | Pa' | π' | scaun tip q | 1 |

## T3 · 3. Semne vocalice (sau intervalice) simple (p. 1)
- Tip/coloane: tabel cu chenar, 6 coloane (Ascendente: Semn|Denumire|Salt/Interval; Descendente: Semne|Denumire|Salt/Interval) + rând Ison pe toată lățimea | Coloane: direcție; denumire; trepte (semnat: + asc / − desc); interval; funcție/notă; culoare în sursă
- Încredere citire: mare
- Neclaritate: Nu există semn simplu descendent de 3 trepte (cvartă) în tabel.

| directie | denumire | trepte | interval | functie | culoare | pagina |
|---|---|---|---|---|---|---|
| neutru | Ison | 0 | primă | Menține sunetul arătat de caracterul/mărturia precedentă; nu urcă, nu coboară. | negru | 1 |
| ascendent | Oligon | 1 | secundă | Neaccentuat; de obicei pe silabă consonantă. | negru | 1 |
| ascendent | Oxia | 1 | secundă | Semn eliminat de sistima nouă (notat cu roșu). | roșu | 1 |
| ascendent | Petasti | 1 | secundă | Accentuat; numai pe consoană; precede semn descendent. | negru | 1 |
| ascendent | Două chendime | 1 | secundă | Neaccentuate; pe prelungire de vocală. | negru | 1 |
| ascendent | Chendima | 2 | terță | Apare doar sprijinită sau combinată. | negru | 1 |
| ascendent | Ipsili | 4 | cvintă | Apare doar sprijinit sau combinat. | negru | 1 |
| descendent | Epstrof [sic; altundeva: epistrof] | -1 | secundă |  | negru | 1 |
| descendent | Iporoi | -2 | secundă+secundă (1+1) | Pe prelungire de vocală. | negru | 1 |
| descendent | Elafron | -2 | terță |  | negru | 1 |
| descendent | Hamili | -4 | cvintă |  | negru | 1 |

## T4 · 4. Semne vocalice (sau intervalice) compuse (sprijinite, combinate, înlănțuite) (p. 2, 3, 4)
- Tip/coloane: tabel cu chenar 6 coloane (Ascendente: Semn|Relație|Salt/Interval; Descendente: Semne|Relație|Salt/Interval), precedat de 3 rânduri de primă; la p.4 subtabel rar 8–15 trepte (3 coloane, fără titluri) | Coloane: pagină; direcție; relație; trepte; interval; funcție/notă; culoare în sursă
- Încredere citire: mare pentru relație/interval/note; medie pentru identitatea componentelor fiecărei glife compuse (nu sunt numite în sursă; variantele negru/roșu/petasti se disting grafic)
- Neclaritate: Semnele compuse nu au denumiri proprii în sursă, doar relație (sprijinite/combinate/înlănțuite).
- Neclaritate: Roșul nu e explicat global; explicit doar oxia = eliminată de sistima nouă (p.1). Nu se presupune că tot roșul = eliminat.
- Neclaritate: Subtabelul 8–15 trepte: direcțiile coloanelor deduse, nu etichetate (încredere medie).

| pagina | directie | relatie | trepte | interval | functie | culoare |
|---|---|---|---|---|---|---|
| 2 | neutru | Sprijinite | 0 | primă | Menține sunetul; accentuat, pe consoană; precede semn descendent (variantă petasti). | negru |
| 2 | neutru | Sprijinite | 0 | primă | Menține sunetul (variantă oligon). | negru |
| 2 | neutru | Sprijinite | 0 | primă | Menține sunetul (variantă oxia). | roșu |
| 2 | ascendent | Combinate | +2 | terță | Accentuat, pe consoană; precede semn descendent. | negru |
| 2 | descendent | Sprijinite | -1 | secundă | Accentuat, pe consoană. | negru |
| 2 | ascendent | Sprijinite | +2 | terță |  | negru |
| 2 | descendent | Sprijinite | -1 | secundă |  | roșu |
| 2 | ascendent | Sprijinite | +2 | terță |  | roșu |
| 2 | descendent | Sprijinite | -1 | secundă |  | roșu |
| 2 | ascendent | Sprijinite | +2 | terță | De regulă precede semn descendent. | negru |
| 2 | descendent | Sprijinite | -2 | terță | Accentuat, pe consoană. | negru |
| 2 | ascendent | Srijinite [sic = Sprijinite] | +2 | terță | De regulă precede semn descendent. | roșu |
| 2 | descendent | Sprijinite | -2 | terță |  | negru |
| 2 | ascendent | Înlănțuire | +1+1 | secundă+secundă | Sunetul 2 pe prelungire de vocală. | negru |
| 2 | descendent | Sprijinite | -2 | terță |  | roșu |
| 2 | ascendent | Înlănțuire | +1+1 | secundă+secundă | Sunetul 2 pe prelungire de vocală. | roșu |
| 2 | descendent | Înlănțuire | -1-1 | secundă+secundă | Prima notă într-o bătaie cu nota dinaintea ei. | negru |
| 2 | ascendent | Combinate+Sprijinite | +2+1 | terță+secundă |  | negru |
| 2 | descendent | Sprijinite+Înlănțuite | -1-1 | secundă+secundă | Ca rândul de deasupra; a 2-a notă are accent. | roșu |
| 2 | ascendent | Combinate+Sprijinite | +2+1 | terță+secundă |  | roșu |
| 2 | descendent | Sprijinite | -1-1 | secundă+secundă |  | roșu |
| 2 | ascendent | Înlănțuire | +1+1 | secundă+secundă | Sunetul 1 pe prelungire de vocală. | negru |
| 2 | descendent | Sprijinite | -1-1 | secundă+secundă |  | roșu |
| 3 | ascendent | Înlănțuire | +1+1 | secundă+secundă | Sunetul 1 pe prelungire de vocală. | roșu |
| 3 | descendent | Sprijinite | -1-1 | secundă+secundă |  | roșu |
| 3 | ascendent | Combinate | +3 | cvartă |  | negru |
| 3 | descendent | Combinate | -3 | cvartă |  | negru |
| 3 | ascendent | Combinate | +3 | cvartă |  | roșu |
| 3 | descendent | Combinate+Sprijinite | -3 | cvartă |  | roșu |
| 3 | ascendent | Combinate | +3 | cvartă | Accentuat, pe consoană; precede semn descendent. | negru |
| 3 | descendent | Combinate+Sprijinite | -3 | cvartă |  | roșu |
| 3 | ascendent | Sprijinite | +4 | cvintă |  | negru |
| 3 | descendent | Combinate+Sprijinite | -3 | cvartă | Accentuat, pe consoană. | roșu |
| 3 | ascendent | Sprijinite | +4 | cvintă |  | roșu |
| 3 | descendent | Sprijinite | -4 | cvintă |  | roșu |
| 3 | ascendent | Sprijinite | +4 | cvintă | Accentuat, pe consoană; precede semn descendent. | negru |
| 3 | descendent | Sprijinite | -4 | cvintă |  | roșu |
| 3 | ascendent | Combinate | +5 | sextă |  | negru |
| 3 | descendent | Sprijinite | -4 | cvintă | Accentuat, pe consoană. | roșu |
| 3 | ascendent | Combinate | +5 | sextă |  | roșu |
| 3 | descendent | Combinate | -5 | sextă |  | negru |
| 3 | ascendent | Combinate | +5 | sextă | Accentuat, pe consoană; precede semn descendent. | negru |
| 3 | descendent | Combinate+Sprijinite | -5 | sextă | Accentuat, pe consoană; petastiul poate fi înlocuit cu oligon sau oxia. | roșu |
| 3 | ascendent | Combinate+Înlănțuite | +5+1 | sextă+secundă |  | roșu |
| 3 | descendent | Combinate | -6 | septimă |  | negru |
| 3 | ascendent | Combinate+Înlănțuite | +5+1 | sextă+secundă |  | roșu |
| 3 | descendent | Combinate+Sprijinite | -6 | septimă | Accentuat, pe consoană; petastiul poate fi înlocuit cu oligon sau oxia. | roșu |
| 3 | ascendent | Sprijinite+Combinate | +6 | septimă |  | negru |
| 3 | descendent | Combinate | -7 | octavă |  | negru |
| 3 | ascendent | Sprijinite+Combinate | +6 | septimă |  | roșu |
| 3 | descendent | Combinate+Sprijinite | -7 | octavă | Accentuat, pe consoană; petastiul poate fi înlocuit cu oligon sau oxia. | roșu |
| 4 | ascendent | Sprijinite+Combinate | +6 | septimă | Accentuat, pe consoană; precede semn descendent. | negru |
| 4 | ascendent | Combinate+Sprijinite+Înlănțuite | +6+1 | septimă+secundă |  | roșu |
| 4 | ascendent | Sprijinite+Combinate+Înlănțuite | +6+1 | septimă+secundă |  | roșu |
| 4 | ascendent | Combinate | +7 | octavă |  | negru |
| 4 | ascendent | Combinate | +7 | octavă |  | roșu |
| 4 | ascendent | Combinate | +7 | octavă | Accentuat, pe consoană; precede semn descendent. | negru |

Subtabel rar 8–15 trepte (p.4):

- 8 trepte: 3 variante asc. / 1 desc. 
- 9 trepte: 3 variante asc. / 2 desc. 
- 10 trepte: 3 variante asc. / 1 desc. 
- 11 trepte: 3 variante asc. / 1 desc. 
- 12 trepte: 3 variante asc. / 1 desc. 
- 13 trepte: 2 variante asc. / 0 desc. Descendent: 3 hamili suprapuși cu epistrof sub ei.
- 14 trepte: 2 variante asc. / 0 desc. Descendent: 3 hamili suprapuși cu elafron sub ei.
- 15 trepte: 1 variante asc. / 0 desc. Descendent: 3 hamili suprapuși cu elafron combinat cu epistrof sub ei.

## T5 · 5. Semne vocalice compuse ascendent și descendent (sau invers) în același timp (p. 5)
- Tip/coloane: tabel 4 coloane fără titluri (Semn|Efect|Semn|Efect); stânga 7 rânduri, dreapta 6 rânduri | Coloane: efect (succesiune de salturi); variante grafice; culoare
- Încredere citire: mare pentru efecte; medie pentru componentele glifelor (nenumite)
- Neclaritate: Stânga: câte 2 variante (negru + roșu). Dreapta (5–10 desc.): câte 1 variantă, toate roșii.

| pagina | efect | variante_grafice | culoare |
|---|---|---|---|
| 5 | Menține +1 ascendent | 2 | negru+roșu |
| 5 | 1 descendent +1 ascendent | 2 | negru+roșu |
| 5 | 2 descendent +1 ascendent | 2 | negru+roșu |
| 5 | 1+1 descendent +1 ascendent | 2 | negru+roșu |
| 5 | 1+1 descendent (prima într-o bătaie cu nota precedentă) +1 ascendent | 2 | negru+roșu |
| 5 | 3 descendent +1 ascendent | 2 | negru+roșu |
| 5 | 4 descendent +1 ascendent | 2 | negru+roșu |
| 5 | 5 descendent +1 ascendent | 1 | roșu |
| 5 | 6 descendent +1 ascendent | 1 | roșu |
| 5 | 7 descendent +1 ascendent | 1 | roșu |
| 5 | 8 descendent +1 ascendent | 1 | roșu |
| 5 | 9 descendent +1 ascendent | 1 | roșu |
| 5 | 10 descendent +1 ascendent | 1 | roșu |

## T6 · 6. Semnele temporale (p. 5, 6)
- Tip/coloane: tabel 4 coloane fără titluri (Semn|Denumire+funcție|Exemplu|Exemplu); coloanele 3–4 = exemple grafice nenumite | Coloane: denumire; funcție; nr. exemple grafice în coloanele 3–4; culoare
- Încredere citire: mare pentru denumiri/funcții; medie pentru citirea exemplelor grafice compuse
- Neclaritate: Exemplele din coloanele 3–4 nu au legendă; sunt înregistrate doar ca număr, nu transcrise neumă cu neumă.

| pagina | denumire | functie | exemple_grafice | culoare |
|---|---|---|---|---|
| 5 | Gorgon | 2 semne într-o bătaie; notat pe al 2-lea sunet. | 2 | negru |
| 5 | Digorgon | 3 semne într-o bătaie; notat pe al 2-lea sunet. | 2 | negru |
| 5 | Trigorgon | 4 semne într-o bătaie; notat pe al 2-lea sunet. | 2 | negru |
| 5 | Clasma | Dublează durata notei pe care e notată. | 2 | negru |
| 6 | Apli | Adaugă 1 bătaie notei. | 2 | negru |
| 6 | Dipli | Adaugă 2 bătăi notei. | 2 | negru |
| 6 | Tripli | Adaugă 3 bătăi notei. | 0 | negru |
| 6 | Argonul | Cele 2 semne dinainte: într-o bătaie; semnul purtător prelungit +1 timp. | 2 | negru |
| 6 | Trimiargonul | Cele 2 semne dinainte: într-o bătaie; purtătorul prelungit +2 timpi. | 2 | roșu |
| 6 | Diargonul | Cele 2 semne dinainte: într-o bătaie; purtătorul prelungit +3 timpi. | 0 | roșu |
| 6 | Pauză (varia + gorgon + punct) | Pauză de 1/2 timp. | 0 | negru |
| 6 | Pauză (varia + punct) | Pauză de 1 timp. | 0 | negru |
| 6 | Pauză (varia + 2 puncte) | Pauză de 2 timpi. | 0 | negru |
| 6 | Pauză (varia + 3 puncte) | Pauză de 3 timpi. | 0 | negru |
| 6 | Împărțire inegală a timpului (gorgon/digorgon/trigorgon cu 1–2 puncte) | Semnul vocalic de lângă semnul temporal: durată dublă (1 punct) / triplă (2 puncte) față de celelalte din grup. Exemple: ison 2/3 + oligon 1/3; oligon 2/4 + 2 isoane câte 1/4. | 2 | negru |

## T7 · 6 (duplicat în sursă). Elemente de expresie muzicală (semne hironomice) — semne pe care se fac ornamente muzicale (p. 7)
- Tip/coloane: tabel 3 coloane (Semn|Denumire|Categorie, cu celule de categorie comasate) | Coloane: denumire; categorie; culoare
- Încredere citire: mare
- Neclaritate: Numerotarea secțiunii repetă „6.” (ca semnele temporale) — eroare de numerotare în sursă, nu de conținut.

| pagina | denumire | categorie | culoare |
|---|---|---|---|
| 7 | Petasti | semn vocalic | negru |
| 7 | Psifiston | semn consonantic, fără valoare temporală | negru |
| 7 | Varia | semn consonantic, fără valoare temporală | negru |
| 7 | Omalon | semn consonantic, fără valoare temporală | negru |
| 7 | Antichenoma | semn consonantic, fără valoare temporală | negru |
| 7 | Eteron | semn consonantic, fără valoare temporală | negru |
| 7 | Isaki | semn vocalic | roșu |
| 7 | Oxia | semn vocalic | roșu |
| 7 | Țakisma | semn temporal | roșu |
| 7 | Piesma | semn cu aspect consonantic | roșu |
| 7 | Tromikon | semn cu aspect consonantic | roșu |
| 7 | Ekstrepton | semn cu aspect consonantic | roșu |
| 7 | Lighisma | semn cu aspect consonantic | roșu |

## Reguli (parafrazate, cu pagina sursă)

- (p.1) Notele ascendente se citesc de jos în sus, cele descendente de sus în jos.
- (p.1) La mărturie, litera de sus arată treapta, dedesubt e scaunul treptei.
- (p.1) Isonul menține sunetul precedent (primă).
- (p.1) Oligon: +1 neaccentuat, de obicei silabă consonantă; petasti: +1 accentuat, numai pe consoană, precede descendent; două chendime: +1 neaccentuat pe prelungire de vocală.
- (p.1) Oxia (+1) e semn eliminat de sistima nouă, dar apare ca variantă în tabelele compuse și hironomice.
- (p.1) Chendima (+2) și ipsili (+4) apar numai sprijinite sau combinate.
- (p.1) Iporoi: 1+1 descendent pe prelungire de vocală.
- (p.2) Compusele de primă sprijinite mențin sunetul; varianta petasti e accentuată, pe consoană, precede descendent.
- (p.2) În înlănțuiri 1+1 ascendente, sunetul pe prelungire de vocală e al 2-lea sau 1-ul, după poziția chendimelor (două variante distincte).
- (p.2) Înlănțuirea descendentă 1+1 (epistrof+elafron): prima notă într-o bătaie cu precedenta; varianta sprijinit-înlănțuită accentuează a 2-a notă.
- (p.5) De regulă, în epistrof lipit de elafron: epistroful pe prelungire de vocală, elafronul pe silabă nouă; epistroful cu nota dinainte într-o bătaie.
- (p.4) Semnele principale pe care se sprijină/combină celelalte: oligon, oxia, petasti.
- (p.4) Există și alte compuse intervalice, mai rar întâlnite (8–15 trepte).
- (p.3) La compuse descendente mari (5/6/7 trepte, accentuate), petastiul poate fi înlocuit cu oligon sau oxia.
- (p.5) Gorgon/digorgon/trigorgon: 2/3/4 semne într-o bătaie, notate pe al 2-lea sunet.
- (p.5) Clasma dublează durata; apli/dipli/tripli adaugă 1/2/3 bătăi.
- (p.6) Argon/trimiargon/diargon: 2 semnele dinainte într-o bătaie, purtătorul +1/+2/+3 timpi.
- (p.6) Pauze: varia+punct(e) = 1/2 (cu gorgon), 1, 2, 3 timpi; peste 3 timpi se adaugă până la 5–6 puncte după varia (rar).
- (p.6) Împărțire inegală: punct lângă gorgon/digorgon/trigorgon → semnul vocalic vecin durată dublă; 2 puncte → triplă.
- (p.6) Există subdiviziuni mai fine decât trigorgonul; foarte rare.
- (p.7) Ornamentele (hironomice) se fac pe semnele din tabelul p.7, clasificate vocalic/consonantic/temporal/aspect consonantic.

## Glosar

- **treaptă** (p.1): poziție în scară (Ni, Pa, Vu, Ga, Di, Ke, Zo); saltul se măsoară în trepte
- **scaun (al treptei)** (p.1): semnul de sub litera mărturiei
- **mărturie** (p.1): literă + scaun, arată treapta
- **semn vocalic / intervalic** (p.1): semn care dă saltul (intervalul)
- **primă/secundă/terță/cvartă/cvintă/sextă/septimă/octavă** (p.1): 0/1/2/3/4/5/6/7 trepte
- **sprijinite** (p.2): compus pe semn principal (oligon/oxia/petasti)
- **combinate** (p.2): semne combinate într-un salt unic
- **înlănțuite/înlănțuire** (p.2): două salturi succesive (ex. 1+1) într-un semn compus
- **prelungire de vocală** (p.1): sunet pe vocala prelungită, fără silabă nouă
- **silabă consonantă / pe consoană** (p.1): sunet pe silabă nouă cu consoană
- **sistima nouă** (p.1): sistemul nou (hrisantic) care a eliminat oxia
- **bătaie / timp** (p.5): unitate de durată
- **semn temporal** (p.5): semn care modifică durata
- **semn consonantic** (p.7): fără valoare temporală, de expresie
- **hironomic** (p.7): de expresie/ornament
- **varia** (p.6): semn consonantic; cu puncte dă pauze

## Contradicții / neconcordanțe interne semnalate

- Numerotare duplicată: „6. Semnele temporale” (p.5) și „6. Elemente de expresie…” (p.7).
- Ortografii variante: Epstrof (p.1) vs epistrof (p.4–5); „Srijinite” (p.2, typo); „prinicipale” (p.4); „termporal”, „trigorgonl” (p.6).
- Oxia e declarată eliminată de sistima nouă (p.1), dar e listată sistematic ca variantă (roșu) în compuse/simultane/hironomice — coexistență vechi/nou în aceeași sursă, de tratat ca variantă istorică, nu ca semn curent, în Kratima.
- Chendima și ipsili sunt în tabelul „simple”, dar textul spune că apar doar sprijinite/combinate.
- Isaki apare numit doar la hironomice (p.7); compusele de primă (p.2) nu au nume.
