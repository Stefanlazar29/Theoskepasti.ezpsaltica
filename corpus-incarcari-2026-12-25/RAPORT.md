# Raport — analiza celor 4 PDF-uri încărcate de Stefan (25.12.2026)

Coordonare: câte un subagent per fișier + un subagent de sinteză pentru sintaxa neumatică. Aplicația Kratima nu a fost modificată.
Statut aplicat (clarificarea lui Stefan): „Teoria si stilul neumelor il introduci automat, au fost avizate academic deja.” — intrare automată în corpusul normativ/de antrenare, fără poartă de confirmare; încrederea = doar siguranța citirii; regulile clare nu sunt marcate „de verificat psaltic”; se semnalează doar contradicțiile între surse. Analiză constantă cu articole vii per document (`articole/`).

## Numere totale
- **189 reguli** parafrazate cu pagina sursă (`reguli-noi.json`).
- **26 tabele** structurate (`tabele.json`); în Tabele-psaltica singure: 135 intrări.
- **135 linii** de antrenare (`exemple-antrenare.jsonl`): 42 exemple + 93 termeni de glosar.
- **102 tipare** de sintaxă neumatică pentru sugestii la scriere (`sintaxa-neumatica.json`).
- **4 fișe vii** + index (`articole/`).

## Per fișier

### 1. Partituri grecești — Apostolul Luca, glas 3, Eothinon 9 (812 pag.)
- Compilație digitală (Word 365, autor `llouka`): rânduială în text pp.3–64 + antologie de partituri pp.63–812 din multe ediții citate; greacă liturgică; fără cuprins.
- Extras: 20 reguli de stil, 24 exemple (metadate), 31 termeni glosar grecesc–român, 3 tabele (frecvența glasurilor: 74 linii „ἦχος…”, glas 3 = 32; secțiuni cu antet pe 193 pagini; eșantion index chinonice pp.660–661), 287 linii de citare a sursei.
- Metodă: text extras integral (812 pag.) + citire eșantionată sistematic.
- Limite: neumele sunt glife de font special BZ/MK (163.954 caractere PUA) — netranscrise neumă cu neumă; pentru antrenare la nivel de neumă trebuie maparea fonturilor sau citire vizuală. Granițe de secțiune aproximative fără antet. Contradicții interne: niciuna.

### 2. Teoretikon.pdf = Konstantinou, Teoria și practica muzicii bisericești I (404 pag., scan)
- Identificat: Georgios N. Konstantinou, ed. II, Byzantion Iași 2012, trad. Adrian Sîrbu, ISBN 978-606-8278-81-0. **Nu dublează** Theoreticon Mega (Hrisant 1832); îl citează și aduce strat normativ modern în română.
- Extras: 83 reguli, 10 tabele, 27 termeni, 10 exemple utilizabile.
- Metodă/acoperire: scan fără text (0 caractere utile); 68/404 pagini citite vizual (cuprins integral, capitole, secțiuni-cheie, anexe, bibliografie). OCR nefolosit (fără română).
- Limite: acoperire parțială; exemplele muzicale inventariate ca imagini, nu transcrise; câteva reguli tăiate la sfârșit de pagină citită (încredere medie la citire).

### 3. Tabele-psaltica.pdf (7 pag.)
- Parcurs integral vizual 7/7. Extras: 7 secțiuni/tabele, 135 intrări (trepte 8, mărturii diatonice 10, simple 11, compuse 57+8 rar, simultane 13, temporale 15, hironomice 13), 21 reguli, 16 termeni.
- Limite: glife fără echivalent Unicode; compusele identificate prin relație+interval+culoare; exemplele grafice temporale și variantele 8–15 trepte numărate, nu transcrise. Contradicții interne minore semnalate (numerotare duplicată, oxia eliminată dar listată ca variantă roșie, epstrof/epistrof).

### 4. Ionașcu, Teoria muzicii psaltice (155 pag. PDF, scan)
- Identificat: Sophia, București 2006, ISBN 978-973-7623-72-0. PDF compozit: cartea (PDF pp.1–114 = carte pp.5–228) + anexă Polielee glas 8 Fokaeffs/Nectarie + anexă Penticostar notație dublă neumatică+liniară (incompletă).
- Extras: 65 reguli (pagina cărții + pagina PDF), 6 grupe de tabele (trepte, semne până la octavă, temporale, scări pe glasuri I–VIII fără diagrame V/VI în eșantion, baze, mărturii), 19 termeni, 8 tipuri de exemple.
- Acoperire: ~85/155 spread-uri citite vizual (~55%). Limite: cadențe inventariate, nu transcrise; limitele anexelor încredere medie.

### 5. Sintaxă neumatică (sinteză pentru sugestii la scriere)
- 102 tipare context → sugestii ordonate cu sursă: 24 formule frază/cadență (ținte pe glasuri Hrisant §322–372, apihime 8 glasuri, punctuație→cadență), 43 succesiuni frecvente, 6 silabă–neumă, 29 reguli de succesiune din teorie.
- Frecvențele sunt numărate dintr-o singură secvență reală: Axionul Stanitsas `.byzx` (223 note, 222 bigrame; top: apostrof→oligon 23, oligon→apostrof 20). Nu se generalizează la alte glasuri/genuri.
- Antologia Luca și textele românești .txt au neume PUA nemapate: 0 succesiuni numărate din ele.

## Contradicții între surse (singurele rezerve)
1. **Oxia**: 11 semne vocalice cu oxia (Konstantinou p.33–34) vs. 10 ale celor Trei Dascăli / oxia eliminată de sistima nouă (Konstantinou p.67; Tabele p.1) — în Kratima: variantă istorică, nu semn curent.
2. **Petasti „numai pe consoană”** (Tabele p.1) vs. eșantionul Stanitsas (11/17 onset consonantic, 6/17 vocalic) — nu se pune constrângere tare fără verificarea lui Stefan pe eșantion (transcriere de lucru).
3. **Terminologie tonuri** mare/mijlociu/mic vs. mare/mic/mai mic (Macarie/Pann) — de normalizat cu sinonime.
4. **Dublu model de scară** la Konstantinou: diapason 72 vs. pentacordic/Roată — păstrat explicit.
5. **Ftoraua nu comută automat genul** (Konstantinou p.100); glas I difonic de la Ke cântat azi ca glas II — nu tocmai corespunzător (p.280).
6. **Ionașcu**: glas I Zo natural teoretic vs. Zo ifes în practică; glas III/VII enarmonic clasic vs. diatonic actual; varis atribuit diferit.
7. Ortografii de normalizat la ingestie: epstrof/epistrof, chendime/chendimă.

## Limite generale, onest
- Două cărți sunt scanuri fără text și au fost citite eșantionat (68/404, ~85/155 spread-uri), nu integral; restul paginilor rămâne pentru trecerile următoare de analiză constantă.
- Nicio partitură nu a fost transcrisă neumă cu neumă în această lucrare; exemplele sunt metadate/inventar, iar frecvențele de sintaxă vin dintr-o singură piesă glas 1 argos (transcriere de lucru).
- Nu s-au reprodus texte lungi protejate: reguli scurte parafrazate + pagină, tabele factuale, incipituri scurte.
- Următorii pași utili (nefăcuți aici): maparea fonturilor BZ/MK din antologia Luca pentru date la nivel de neumă; citirea paginilor rămase din Konstantinou/Ionașcu; ingestia în Kratima (alt builder face pipeline-ul în aplicație).
