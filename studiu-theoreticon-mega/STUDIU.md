# Theoreticon Mega — studiu de lucru și bază normativă pentru Kratima

## Scop și mod de folosire

Acest studiu rezumă, în română, teoria din cartea încărcată de Stefan și o transformă într-o bază verificabilă pentru aplicația psaltică **Kratima**: editor tip Neanes, transcriere din imagine/PDF, verificare automată, chat lângă partitură și diortosire greacă–română.

Documentul separă permanent trei niveluri:

1. **Ce spune cartea** — parafrazat normativ, cu pagina PDF, pagina tipărită și, unde există, paragraful (§).
2. **Inferențe pentru Kratima** — consecințe de modelare, validare, OCR/model și diortosire; acestea nu sunt atribuite cărții.
3. **Incertitudini și diferențe față de Neanes** — citiri nesigure, glife greu lizibile și reguli Neanes deja aplicate care nu sunt confirmate, sunt confirmate parțial sau intră în tensiune cu formularea cărții.

Corpusul instalabil rezultat conține **1664 reguli** și **794 termeni unici de glosar**. Fișierele sunt:

- `corpus-normativ.json` — toate regulile, câte o intrare per regulă/concept;
- `reguli.csv` — forma tabelară simplă;
- `glosar-teorie.csv` — termenii grecești, echivalentele românești folosite și paginile sursă;
- `acoperire.md` — harta de acoperire capitol cu capitol și limitele de citire;
- `STUDIU.md` — sinteza de față.

Nu au fost copiate pasaje lungi din carte. Regulile sunt parafrazate și trimise la paginile sursă.

---

## 1. Identitatea ediției și starea PDF-ului

### 1.1. Ediția

Pagina de titlu completă, **PDF 3**, identifică lucrarea astfel:

- Titlu: **ΘΕΩΡΗΤΙΚΟΝ ΜΕΓΑ ΤΗΣ ΜΟΥΣΙΚΗΣ** (*Theoreticon Mega al Muzicii* / *Marea teorie a muzicii*).
- Autor: **Χρύσανθος**, arhiepiscop de Dyrrachium, „din Madytos” — în română, **Hrisant din Madytos**.
- Editor: **Παναγιώτης Γ. Πελοπίδης** din Peloponez — **Panagiotis G. Pelopidis**.
- Publicare prin subscripția conaționalilor.
- Loc: **Trieste** („Ἐν Τεργέστῃ”).
- Tipografie: **Michele Weis**.
- An: **1832**.
- Limbă: greacă, ortografie veche/politonică, cu terminologie muzicală grecească și numeroase exemple neumatice, diagrame și tabele.

PDF 1 este o pagină de titlu scurt. PDF 4 conține un motto din Platon și ștampila Bibliotecii Universității din Creta, nr. 17682; ștampila ține de exemplarul scanat, nu de ediție. Prologul editorului începe la PDF 5 / tipărit εʹ.

### 1.2. PDF-ul încărcat

Fișierul studiat este `~/workspace/user/files/Theoreticon_Mega_copie.pdf`.

- **306 pagini PDF**.
- Mărime: **9.692.619 octeți**.
- SHA-256: `cb8f146fa84f008b23c0a76bceca11a0819b3b40aac5f4447ed8a9ed58a3c72d`.
- Este **scan, fără strat de text**: extracția a găsit 0 pagini cu text și 306 pagini cu text gol.
- Toate cele 306 pagini au fost randate la 150 dpi, fără erori de randare.
- OCR-ul grecesc a produs 306 fișiere text, în total 856.650 octeți. OCR-ul este util pentru căutare și confruntare, dar **nu este suficient singur** pentru teorie exactă: greșește la ligaturi, accente, tipografie veche, fracții, tabele și mai ales la glifele neumatice/martiriile mici.
- Dovada principală a studiului este **citirea vizuală a paginilor randate**, consemnată în note pe intervale, cu OCR-ul ca ajutor secundar.

Dovezile de lucru sunt păstrate în `~/workspace/documents/theoreticon-mega-2026-12-25/`: manifest de extracție, randări, OCR, note pe intervale de pagini și fragmentele din care s-a construit corpusul.

### 1.3. Paginație

- Frontispiciu/prolog/cuprins: PDF 1–16; prologul are paginație grecească εʹ–ιαʹ, cuprinsul ιβʹ–ιγʹ.
- Partea întâi, didactică/teoretică: PDF 17–238 = tipărit **1–222**. În această parte, **pagina tipărită = pagina PDF − 16**.
- PDF 239 este foaia de titlu „ΜΕΡΟΣ ΔΕΥΤΕΡΟΝ”; PDF 240 este verso alb.
- Partea a doua, istorică: PDF 241–306 = tipărit **I–LXVI**, cu numerotare romană; include errata și catalogul subscriitorilor.

---

## 2. Structura cărții

Cartea are două mari părți: una didactică/teoretică și una istorică. Prologul spune explicit această împărțire și prezintă lucrarea ca manual al noii metode a celor Trei Dascăli — Hrisant, Grigorie Protopsaltul și Hurmuzie Hartofilaxul — cu metoda apărută în 1814 și școala din Constantinopol (PDF 5–11 / tip. εʹ–ιαʹ). Afirmațiile istorice din prolog sunt ale editorului Pelopidis și sunt înregistrate în corpus ca atare, nu ca reguli muzicale.

### Partea întâi — teoria și practica muzicii, §1–462, tip. 1–222

- **Cartea I, §1–111** — definiția muzicii; ποσόν (cantitatea); φθόγγοι; caracterele cantitative; compunerea caracterelor; παραλλαγή; intervale; συμφωνία; sistemele διαπασῶν, τροχός și τριφωνία; martiriile genului diatonic.
- **Cartea a II-a, §112–216** — ποιότης (calitatea); ὑποστάσεις cu timp și fără timp; calitatea emiterii caracterelor; ritm, χρόνοι, πόδες, μέτρα, ρυθμοί, ritmuri otomane, ἔμφασις, τρόποι, μεταβολή a agoghiei, ρυθμοποιΐα, χειρονομία.
- **Cartea a III-a, §217–277** — γένη (diatonic, cromatic, enarmonic); ἡμιτόνια, δίεσις/ὕφεσις; diferența și calitatea ftongilor; scările cromatice și enarmonice; χροαί (culorile/nuanțele scării).
- **Cartea a IV-a, §278–388** — ἦχος/glasul; cele opt glasuri după Vriennios și după psalmozi; elementele constitutive ale glasurilor; ἀπηχήματα; fiecare glas în parte; μετάθεσις și φθοραί.
- **Cartea a V-a, §389–462** — μελοποιΐα; cum se melizau psalmodiile; genurile de cântare; modul actual de a compune; instrumente; dispozițiile ascultătorilor; folosirea muzicii; ἁρμονία.

### Partea a doua — istoria muzicii, §1–84, tip. I–LXVI

- Origini biblice și antice; melozii greci; scriitorii despre muzică; muzica bisericească; lista melozilor; catalogul scrierilor psaltice; istoria notației și a reformei; „Cum trebuie să ne apropiem de Muzică”; errata; catalogul subscriitorilor.

Această arhitectură este importantă pentru Kratima: cartea nu tratează notația ca pe un singur strat de „neume”, ci ca pe un sistem în straturi — cantitate, calitate/timp, gen/scară, glas, cadență/formulă, text.

---

## 3. Principiul general: ποσόν și ποιόν

### Ce spune cartea

- Muzica este știința μέλος-ului și a celor ce țin de el; μέλος este o succesiune de φθόγγοι care se urmează și plac auzului (PDF 17–18 / tip. 1–2, §1–2).
- Φθόγγος este căderea melodică a vocii pe o singură τάσις; vocea care nu se oprește pe o înălțime determinată nu este φθόγγος, ci ψόφος (PDF 18 / tip. 2, §3).
- Μέλος τέλειον cuprinde μελῳδία + ρυθμός + λέξις; melosul sacru este ψαλμῳδία (PDF 18 / tip. 2, §4).
- Elementele constitutive ale melosului sunt două: **ποσόν** și **ποιόν** (PDF 19 / tip. 3, §5). Aceasta este rădăcina împărțirii cantitativ/calitativ.
- Teoria cunoaște relațiile grav–acut, prin care se cunoaște ποσόν-ul, și relațiile iute–lent împreună cu modul de producere a ftongilor, prin care se cunoaște ποιόν-ul (PDF 20–21 / tip. 4–5, §9–11).
- În Cartea a II-a, calitatea privește timpul și modul emiterii sunetului; fără determinarea timpilor, sunetele nu se leagă în „cuvinte” muzicale (PDF 67–68 / tip. 51–52, §112–115).

### Inferență pentru Kratima

Modelul de date trebuie să separe cel puțin:

- **cantitatea**: caracter cantitativ, treaptă relativă, compunere, salt/treptat;
- **calitatea/timpul**: ipostas de timp, ipostas expresiv, durată calculată, tempo;
- **contextul de scară**: gen, sistem, fthora/alterație activă, martirie;
- **glasul**: ison, dominanți, cadențe, apihima, genul cântării;
- **textul**: silabă, cuvânt, punctuație, aliniere cu neumele.

Un grup grafic nu trebuie stocat ca glifă opacă. OCR-ul și editorul trebuie să păstreze componentele și relația dintre ele, pentru că poziția relativă schimbă valoarea.

---

## 4. Semnele cantitative și compunerea lor

### 4.1. Zece caractere, șapte de bază

În Cartea I, caracterele care scriu ποσόν-ul melodiei sunt **zece** (PDF 27 / tip. 11, §27):

- neutru: **ἴσον** = 0;
- urcătoare: **ὀλίγον**, **πεταστή**, **κεντήματα** = +1; **κέντημα** = +2; **ὑψηλή** = +4;
- coborâtoare: **ἀπόστροφος** = −1; **ὑπορροή** = doi ftongi −1, −1; **ἐλαφρόν** = −2; **χαμηλή** = −4.

Semantica este **relativă la ftongul precedent**: caracterele nu anunță sunete absolute singure, ci fiecare arată un ftong față de cel dinainte (PDF 28 / tip. 12, §29).

În §137, cartea spune că șapte caractere — ἴσον, ὀλίγον, κέντημα, ὑψηλή, ἀπόστροφος, ἐλαφρόν, χαμηλή — erau destule pentru cantitate, dar vechii muzicieni au înmulțit caracterele ca să scrie și calitatea emiterii (PDF 76 / tip. 60, §137). Nu este o contradicție simplă: **zece** este inventarul cantitativ din Cartea I; **șapte** sunt caracterele de bază suficiente pentru ποσόν, restul aduc diferențe de emitere/calitate.

### 4.2. Care semne pot sta singure

Singure pot sta numai **ἴσον, ὀλίγον, πεταστή, ἀπόστροφος, χαμηλή**. Κεντήματα, κέντημα, ὑψηλή, ὑπορροή și ἐλαφρόν nu se scriu singure; compuse cu altele, își schimbă/măresc cantitatea după poziția căpătată (PDF 29–30 / tip. 13–14, §38).

### 4.3. Subordonare și poziție

- Ὀλίγον și πεταστή sunt subordonate de toate semnele afară de κεντήματα și își pierd cantitatea proprie; se socotește cantitatea semnului subordonator (PDF 30 / tip. 14, §39).
- Semnele coborâtoare subordonează de deasupra (PDF 30 / tip. 14, §41).
- Poziția în grup schimbă valoarea: de exemplu κέντημα lângă ὀλίγον nu are aceeași valoare ca în altă poziție. Poziția spațială exactă pentru +2 față de +3 se vede din glifă și trebuie confirmată vizual mărit înainte de codificare definitivă (PDF 29–30 / tip. 13–14, §38).
- Ἐλαφρόν cu ἀπόστροφος deasupra se citește −1, −1, cu **γοργόν subînțeles pe primul**; ἐλαφρόν își pierde acolo puterea de coborâre prin salt (PDF 30 / tip. 14, §40).
- Πίναξ-ul compunerilor merge până la 15; literele arată mișcarea ὑπερβατόν (prin salt), cifrele mișcarea συνεχής (treaptă cu treaptă) (PDF 30–31 / tip. 14–15, §42). Valorile tabelului sunt lizibile; compoziția glif cu glif a fiecărui grup nu este întotdeauna sigură în scan.

### 4.4. Calitatea proprie a caracterelor

- Ὀλίγον cere urcare separată; sub ἴσον și sub descendente sună mai însuflețit (PDF 76 / tip. 60, §138).
- Πεταστή ridică vocea puțin peste ascuțimea firească a tonului; se pune înaintea caracterului descendent, singură sau adesea cu κλάσμα (PDF 76–77 / tip. 60–61, §139).
- Κεντήματα cer continuitate, nu se separă de precedent/următor și nu iau silabă de cuvânt semnificativ; nu se pun la început și nici după πεταστή (PDF 77 / tip. 61, §140).
- Ἀπόστροφος, ἐλαφρόν, χαμηλή cer coborâre separată sau iau silabe; ἀπόστροφος sub ἐλαφρόν produce continuitate, cu gorgon subînțeles în primul sunet (PDF 77–78 / tip. 61–62, §141).
- Ὑπορροή cere coborâre continuă, într-un singur suflu; nu se pune la început, urmează unui caracter precedent și nu urmează după κεντήματα (PDF 78 / tip. 62, §142).
- Κέντημα și ὑψηλή nu au calitate proprie; împrumută calitatea lui ὀλίγον și πεταστή, pe care se sprijină ca pe corpuri (PDF 78 / tip. 62, §143).

### Inferențe pentru editor/OCR

- Validări tari: semnele dependente nu pot sta singure; κεντήματα nu la început și nu după πεταστή; ὑπορροή nu la început și nu după κεντήματα.
- OCR-ul trebuie să fie **relațional**: nu recunoaște doar glife, ci grupuri, poziții relative și subordonări.
- Alinierea text–neume trebuie să știe care sunete iau silabă semnificativă și care nu: κεντήματα și părți din ὑπορροή/grupuri cu gorgon subînțeles pot fi fără silabă proprie. Aceasta este direct relevant pentru diortosire.

---

## 5. Ipostasuri: timp, expresie, ortografie și poziționare

### 5.1. Taxonomia ipostasurilor

Ipostasurile sunt semne afone care scriu calitatea melosului și se scriu dedesubtul sau deasupra caracterelor, ca sprijin al lor (PDF 69 / tip. 53, §116–117).

Cele **cu timp** (ἔγχρονοι) sunt patru: **ἁπλῆ, κλάσμα, γοργόν, ἀργόν** (PDF 69 / tip. 53, §118).

Cele **fără timp** (ἄχρονοι), numite și τροπικαί pentru că scriu modul emiterii, sunt șapte: **βαρεῖα, ὁμαλόν, ἀντικένωμα, ψηφιστόν, ἕτερον, σταυρός, ἐνδόφωνον** (PDF 73–74 / tip. 57–58, §129).

### 5.2. Apli/dipli și pauzele

- Ἁπλῆ dă un timp în plus; διπλῆ doi, τριπλῆ trei, până la ἑξαπλῆ șase (PDF 70 / tip. 54, §119).
- Ἁπλῆ se subscrie la toate caracterele **afară de κεντήματα**, pentru că acestea nu cheltuiesc mai mult de un timp.
- Sub ὑπορροή, punctul se pune sub al doilea ei sunet; apli poate sta și sub ἀντικένωμα.
- Scrise în afara caracterelor, cu βαρεῖα, apli/dipli/tripli înseamnă pauză de unul/doi/trei timpi. În editor, aceasta trebuie să fie un token distinct de pauză, nu „apli pe caracter”.

### 5.3. Klasma

- Κλάσμα dă un timp în plus și produce o undulare a vocii în timpul lungirii (PDF 70 / tip. 54, §120).
- Se pune la toate caracterele **afară de ὑπορροή și κεντήματα**. Ὑπορροή primește ἁπλῆ în locul klasmăi.

Aceasta confirmă regula Neanes „nu pe kentemata compuse”, dar cartea o formulează **mai larg**: deloc pe κεντήματα și deloc pe ὑπορροή.

### 5.4. Gorgoanele

- Γοργόν împarte un timp între doi ftongi și se pune la **al doilea caracter** al grupului (PDF 70–71 / tip. 54–55, §121).
- Δίγοργον împarte timpul între trei ftongi; τρίγοργον între patru; atașarea rămâne la al doilea caracter.
- Ἡμίγοργον / γοργόν / τριημίγοργον dau proporțiile 3:1, 2:2 și 1:3 într-un timp socotit în sferturi (PDF 71 / tip. 55, §122).
- Δίγοργον are patru variante de împărțire, inclusiv împărțirea egală în trei, marcată cu cifra 3 înaintea semnului (PDF 71–72 / tip. 55–56, §123).
- Τετράγοργον și πεντάγοργον **nu se admit**, pentru că iuțeala nu permite (PDF 72 / tip. 56, §124).
- Gorgonul fură timp de la sunetul precedent, după variantă (PDF 72 / tip. 56, §125).
- Când un caracter are și gorgon, și apli, **întâi lucrează gorgonul, apoi apli**: întâi subdiviziunea timpului, apoi prelungirea (PDF 72–73 / tip. 56–57, §127).

### 5.5. Argon

- Ἀργόν se pune pe **ὀλίγον cu κεντήματα sub el** (PDF 72 / tip. 56, §126). Aceasta confirmă regula Neanes deja aplicată: argon numai pe kentemata + oligon.
- Κεντήματα împreună cu ὀλίγον cheltuiesc un timp, iar ἀργόν adaugă alt timp; se subînțelege și gorgon.
- Ἀργόν dublu duce la trei timpi, triplu la patru timpi.

### 5.6. Ipostasurile expresive și interdicțiile lor

- **Βαρεῖα**: pronunțare cu greutate; se subscrie la toate caracterele afară de κεντήματα (PDF 74 / tip. 58, §130).
- **Ὁμαλόν**: undulare în gâtlej, cu oarecare ascuțime; se subscrie la toate afară de κεντήματα, πεταστή și ὑπορροή (PDF 74 / tip. 58, §131).
- **Ἀντικένωμα**: sub ὀλίγον cu descendent înainte, cere πέταγμα; cu apli/dipli/tripli dedesubt și descendent înainte, vocea se pronunță atârnată și neseparată. Formularea excepțiilor este comprimată și trebuie recitită pe text mai clar înainte de validare dură (PDF 74 / tip. 58, §132).
- **Ψηφιστόν**: putere și însuflețire; sub ἴσον și sub ascendente afară de κεντήματα, dar înaintea descendentelor (PDF 74–75 / tip. 58–59, §133).
- **Ἕτερον**: leagă ascendente cu descendente sau anumite perechi cu ἴσον; sunetele legate se pronunță lin și fără putere (PDF 75 / tip. 59, §134).
- **Σταυρός**: întrerupe vocea, ca următorul caracter să fie luat cu suflu nou (PDF 75 / tip. 59, §135).
- **Ἐνδόφωνον**: pronunțare din nas; dacă există și semn de timp, timpul se cheltuiește în aceeași emisie nazală (PDF 75 / tip. 59, §136).

### 5.7. Ce nu spune cartea despre poziționarea fină Neanes

În intervalele citite, cartea **nu formulează** regulile fine de poziționare deja aplicate în Kratima din Neanes:

- κλάσμα dedesubt pe πεταστή/compuse înalte sau descendente și deasupra pe ἴσον/ὀλίγον/ἀπόστροφος/ἐλαφρόν/χαμηλή;
- γοργόν dedesubt unde Neanes permite și nu pe πεταστή;
- δίγοργον/τρίγοργον deasupra;
- ἁπλῆ/διπλῆ dedesubt ca regulă grafică generală de randare;
- δίεσις la stânga și ὕφεσις la dreapta.

Cartea spune generic că ipostasurile se scriu dedesubtul sau deasupra caracterelor (§116), că unele se subscriu (§119, §130, §131), că gorgonul se pune la al doilea caracter (§121) și că argonul stă pe oligon cu kentemata sub el (§126). Prin urmare, poziționările fine Neanes sunt **nici confirmate, nici contrazise** de Theoreticon Mega; ele rămân convenții editoriale Neanes. În schimb, **interdicțiile de combinare** sunt explicite și pot deveni validări normative.

---

## 6. Martirii și parallaghi

### Ce spune cartea

- În orice μέλος stă o μαρτυρία care arată de unde se începe, ca să se determine ftongii următori (PDF 32 / tip. 16, §44).
- Martiriile au loc de **cheie** față de caracterele melodiei (PDF 61 / tip. 45, §101).
- Se pun la început, adesea în mijloc, uneori la sfârșit (PDF 61 / tip. 45, §102).
- Martiria de mijloc/sfârșit este și **verificare de consistență**: dacă sunetul ultimului caracter coincide cu sunetul martiriei, cântărețul a cântat sigur și scriitorul a scris drept; altfel a greșit unul dintre ei (PDF 62 / tip. 46, §103).
- Martiriile arhetipale diatonice sunt patru: δι, πα, βου, γα; din ele se nasc celelalte prin cvinte, octave, duodecime și cvarte (PDF 62–64 / tip. 46–48, §104–108).
- Aceeași treaptă poate primi martirie diferită după sistemul activ — διαπασῶν sau τροχός — și după φθορά (PDF 51–55 / tip. 35–39, §82–86; PDF 64–65 / tip. 48–49, §109–110).
- Litera consonantă din martirie arată depărtarea față de ἴσον; martiria este deci parsabilă, nu doar glifă (PDF 64–65 / tip. 48–49, §110).
- Melodia/martiriile se clasifică νητοειδής, μεσοειδής, ὑπατοειδής după registru (PDF 65–66 / tip. 49–50, §111).
- Παραλλαγή este citirea grup cu grup, cu martirii intermediare de re-ancorare; silabele se scriu sub semne la învățare, apoi se șterg (PDF 32–35 / tip. 16–19, §43–49).

### Inferențe pentru Kratima

- Martiria trebuie modelată ca obiect compus: arhetip, deplasare, sistem, gen, fthora activă, poziție în piesă.
- Editorul poate verifica automat: „sunetul calculat la poziția martiriei = sunetul martiriei”. Neconcordanța semnalează eroare de transcriere/OCR sau schimbare de sistem/fthora neînregistrată.
- OCR-ul trebuie să trateze martiriile ca ancore de segmentare și ca puncte de control, nu ca ornamente.
- Modul parallaghi trebuie să fie un strat separat, comutabil, distinct de textul cântării.

Glifele mici ale martiriilor compuse și tabelele de la tip. 49–50 sunt parțial ambigue în scan. Identificarea exactă glif cu glif trebuie verificată pe o ediție mai clară înainte de codificare în font/OCR.

---

## 7. Intervale, sisteme, scări și genera

### 7.1. Intervale diatonice

- Distanța se numără fără ftongul de plecare: πα–δι = 3, πα–ζω = 5 (PDF 26–27 / tip. 10–11, §26).
- Cele trei mărimi de ton sunt **μείζων** (mare), **ἐλάσσων** (mic) și **ἐλάχιστος** (minim), în unități 12, 9 și 7 (PDF 35–37 / tip. 19–21, §50–54).
- Scara diatonică πα–Πα are tiparul 12–9–7–12–12–9–7–12 în μονάδες, sumă 68, după diagrama și discuția intervalelor (PDF 23–24 / tip. 7–8, §18; PDF 35–37 / tip. 19–21, §50–54).
- În Cartea a III-a sunt date și rapoarte de coardă pentru treptele diatonice, inclusiv 12:11, 88:81 și 9:8 (PDF 110–115 / tip. 94–99, §217–228). Unele fracții din diagrame rămân parțial ilizibile și nu au fost reconstruite ca sigure.
- Cartea avertizează terminologic că ἡμιτόνια europene nu coincid simplu cu λείμματα antice (PDF 36 / tip. 20, §51). Editorul nu trebuie să mapeze forțat scara bizantină pe claviatura europeană.

### 7.2. Sisteme

- **Διαπασῶν**: octavă, șapte intervale, opt ftongi πα βου γα δι κε ζω νη Πα (PDF 41–44 / tip. 25–28, §59–65).
- **Τροχός**: pentacord, patru intervale, cinci sunete πα βου γα δι Πα; structura intervalelor este mare–mic–minim–mare (PDF 44–50 / tip. 28–34, §66–76).
- **Τριφωνία**: tetracord, trei intervale, patru sunete νη πα βου γα; structura este mare–mic–minim (PDF 55–60 / tip. 39–44, §87–100).
- Διαπασῶν se obține din τριφωνία + τροχός (PDF 57 / tip. 41, §91).
- Consonanțele de echivalență depind de sistem: în διαπασῶν 1 = 8 = 15; în τροχός 1 = 5 = 9; în τριφωνία 1 = 4 = 7 = 10 = 13 (PDF 53–54 / tip. 37–38, §81; PDF 56 / tip. 40, §90).

### 7.3. Genera și alterații

- Cele trei γένη sunt διατονικόν, χρωματικόν și ἐναρμόνιον (PDF 22 / tip. 6, §13; PDF 110–115 / tip. 94–99, §217–228).
- Δίεσις ascuțește și ὕφεσις coboară cu un hemiton nedefinit; cartea dă variante pentru ¼, 2/4, 3/4, 1/3 și 2/3 de ton (PDF 116–118 / tip. 100–102, §229–234).
- Când alterația este anunțată, ftongul natural „tace” în acel context; în scrierea melodiilor europenești semnul poate apărea deasupra isonului în exemplul dat (PDF 118 / tip. 102, §234). Aceasta nu stabilește regula grafică generală „diesis stânga / yfesis dreapta”.
- Genul cromatic are două scări integral cromatice și două mixte; sunetele polisilabice și martiriile cromatice sunt construite compozițional; parallagia cromatică pornește din martirie (PDF 121–129 / tip. 105–113, §242–256).
- Caracterele și ipostasurile rămân aceleași în cromatic ca în diatonic (PDF 129 / tip. 113, §256).
- Genul enarmonic folosește sferturi de ton, dar în practică o singură diesis și o yfesis în două tetracorduri; nu are parallagie proprie, ci folosește pe cea diatonică (PDF 129–133 / tip. 113–117, §257–264).
- Χροαί sunt nuanțe ale scării obținute prin diesis/yfesis pe sunete mișcătoare; cartea socotește 728/740 de scări posibile, dar legitime în psalmodie sunt cele cu precedent și apropiere de un glas (PDF 133–138 / tip. 117–122, §265–277).

### Inferențe pentru Kratima

- Înălțimea nu trebuie stocată doar ca pitch absolut. Modelul potrivit este: treaptă + alterație + gen/scară + sistem + fthora activă + context de glas.
- Genul este stare a segmentului, separat de glas: o piesă poate avea segmente diatonice, cromatice, enarmonice, mixte sau comune.
- Scările personalizate/culorile trebuie permise, fără listă închisă, dar validarea trebuie să avertizeze când o culoare nu are precedent sau nu se apropie de un glas.
- Alterația poate avea durată locală, de tetracord sau pe toată piesa; editorul trebuie să înregistreze domeniul ei.

---

## 8. Timp, ritm și măsuri

### Ce spune cartea

- Fiecare caracter care arată un sunet cheltuiește un timp; ὑπορροή cheltuiește doi timpi, câte unul pentru fiecare sunet (PDF 68 / tip. 52, §115).
- Ῥυθμός este sistem din timpi alcătuit după o anumită ordine (PDF 79–80 / tip. 63–64, §144–145).
- Cartea tratează χρόνοι, πόδες, μέτρα, ρυθμοί, ritmuri otomane (usul), ἔμφασις ῥυθμική, τρόποι, μεταβολὴ ἀγωγῆς, ρυθμοποιΐα și χειρονομία (PDF 81–109 / tip. 65–93, §146–216).
- Barele verticale delimitează măsuri; suma timpilor dintre bare trebuie să dea numărul măsurii (PDF 88–90 / tip. 72–74, §161–168).
- Dacă un caracter indivizibil trece peste bară, măsurile se contopesc, de exemplu 4+4=8; nu este automat eroare (PDF 89–90 / tip. 73–74, §169).
- Ἔμφασις silabică ancorează segmentarea măsurilor (PDF 97–99 / tip. 81–83, §183–188).
- Caracterul cu γοργόν/δίγοργον se leagă de ftongul precedent și contează ca un singur ftong la bătaie; κλάσμα/διπλῆ ale precedentului se socotesc împreună cu el (PDF 98–99 / tip. 82–83, §185).
- Χρόνος κενός (timp gol) se notează cu apli/dipli/tripli; cartea distinge λεῖμμα și πρόσθεσις (PDF 99 / tip. 83, §187).
- Semnele χ de ἀγωγή schimbă tempo-ul, de exemplu la kratimi față de heruvice/chinonice, fără a schimba ritmul intern (PDF 102–104 / tip. 86–88, §193–197; vezi și §128).
- În χειρονομία, cartea distinge πνεύματα și σώματα: κέντημα, ὑψηλή, ἐλαφρόν, χαμηλή nu stau singure, ci cu corpuri; ὑπορροή nu este nici σῶμα, nici πνεῦμα (PDF 107–109 / tip. 91–93, §208–216).

### Inferențe pentru Kratima

- Editorul poate calcula durate și poate verifica măsurile, dar trebuie să permită contopirea măsurilor când un caracter indivizibil trece peste bară.
- OCR-ul nu trebuie să folosească tiparele ritmice otomane sau listele de picioare ca șabloane stricte: multe tipare 0/1 cu puncte sunt greu lizibile și marcate în corpus cu încredere medie/mică.
- Tempo-ul este eveniment de segment, nu ipostas pe caracter.

---

## 9. Glasuri, apihime, ison, dominanți și cadențe

### Ce spune cartea

- Ἦχος este scară sistematică și idee a melodiei: de unde începi, pe ce stărui și unde închei (PDF 139–142 / tip. 123–126, §278–284).
- Cartea prezintă cele șapte moduri antice, corespondența lui Vriennios mod→glas și sistemul pentacordal al psalmozilor, cu plagalii la cvartă mai jos (PDF 143–148 / tip. 127–132, §285–300).
- Elementele constitutive ale glasului sunt apihima, scara, dominanții și cadențele (PDF 148–151 / tip. 132–135, §301–306).
- Cadențele finale/perfecte/imperfecte se leagă de punctuația textului (PDF 149 / tip. 133, §302).
- Isonul diferă pe glas și poate diferi după genul cântării; de exemplu Glasul I are ison κε după Stihirar și πα după Papadică (PDF 158–160 / tip. 142–144, §318–322).
- Dominanții se disting de ὑπερβάσιμοι; μέσοι au rol propriu (PDF 150–151 / tip. 134–135, §304–306).
- Sunt 10 apihime pentru 8 glasuri, în variante veche/nouă/monosilabică; lângă martirie se folosesc semne de ditonie/tritonie/tetratonie după caz (PDF 151–158 / tip. 135–142, §307–317).
- Fiecare glas este tratat cu apihima, ison, scară, dominanți, cadențe incomplete/complete/finale, semne de fthora și sunetele pe care se pun, intervale de intrare din alte glasuri și ἦθος (PDF 161–184 / tip. 145–168, §323–376).
- Sinteza §376 are șapte rânduri în tabelul bazelor: πα este ison și pentru plagal 1, și pentru plagal 2; cei opt glasuri s-au constituit după τροχός, nu după διαπασῶν (PDF 184 / tip. 168, §376).

### Inferențe pentru Kratima

- Glasul trebuie modelat ca profil dependent de genul cântării și de isonul ales: scară, alterații constitutive, dominanți, cadențe, apihime.
- Validările de glas trebuie să fie în principal **avertizări/sugestii**, nu refuzuri, pentru că isonul și scara pot varia legitim după Stihirar/Papadică/Irmologhion și după tradiție.
- Apihima trebuie să fie bloc tipizat, nu text liber.
- Cadența se validează încrucișat cu punctuația textului și cu martiria care o confirmă.
- Ἦθος-ul și identificările antice ale glasurilor sunt informative/istorice, nu reguli verificabile în editor.

---

## 10. Transpoziție, fthore și modulație

### Ce spune cartea

- Μετάθεσις/transpoziția păstrează analogia intervalelor și mută isonul; φθορά schimbă genul, glasul sau scara (PDF 185–190 / tip. 169–174, §377–388).
- Sunt 16 fthore: 8 diatonice, 5 cromatice și 3 enarmonice.
- Δέσις/λύσις: schimbarea are loc după semn; înlănțuirile de două–trei fthore sunt posibile; lipsa λύσις este defect stilistic.
- Regulile fthorelor privesc substituția sunetului-gazdă, pregătirea, cadențele/martiriile după fthora și λύσις pregătită.
- Δίεσις/ὕφεσις persistentă se poate nota lângă martiria inițială (PDF 189–190 / tip. 173–174, §386).
- Ἐκπτωσις/Δύναμις privește deplasarea înălțimii absolute după λύσις (PDF 190 / tip. 174, §387).
- Μεταβολή poate fi ἐμμελής sau ἐκμελής după elementul comun și felul trecerii (PDF 190 / tip. 174, §388).
- În melopeie, μεταβολή se poate face pe patru axe: gen, glas, sistem și ethos (PDF 201–208 / tip. 185–192, §415–431).

### Inferențe pentru Kratima

- Fthora este mașină de stări δέσις/λύσις: semnul rescrie starea de scară/gen/glas și reinterpretarea intervalelor următoare.
- Semnul de fthora/martirie se interpretează numai împreună cu sunetul-gazdă și contextul.
- Editorul trebuie să avertizeze la fthora fără λύσις, dar să nu refuze automat, pentru că defectul este stilistic și poate fi intenționat în repertoriu.
- OCR-ul trebuie să marcheze fthorele ca puncte de schimbare de stare; o fthora citită greșit strică tot segmentul următor.

---

## 11. Melopeie, formule, genuri de cântare și diortosire

### Ce spune cartea

- Μελοποιΐα privește registrele, λῆψις/μῖξις/χρῆσις, ἀγωγή, πλοκή, πεττεία, τονή și σιωπή (PDF 190–193 / tip. 174–177, §389–399).
- Genurile de melodii sunt stihiraric vechi, stihiraric nou, papadic și irmologic, cu maparea tipurilor de piese (PDF 194–196 / tip. 178–180, §400–405).
- Notația veche avea 15 caractere și aproximativ 35 de ipostasuri (PDF 196–197 / tip. 180–181, §406–408).
- Compunerea se face κατ᾽ ἐμπειρίαν, κατὰ τέχνην sau κατ᾽ ἐπιστήμην; practic, începutul se ia de la dominanți după martirie, cadența urmează punctuația textului, iar fthora se folosește rar (PDF 197–200 / tip. 181–184, §409–415).
- Stihiraricul nou/vechi culege thesis întregi prin paralelism; papadicul începe aritmic după martirie și ajunge la cadență deplină pe isonul glasului; melodiile se lărgesc prin παλιλλογία, ἐπανάληψις, μίμησις, μεταβολή și ἀπόδοσις (PDF 201–208 / tip. 185–192, §415–431).
- La heruvic/chinonic, cadențele depline se pun la ὑποδιαστολή, cele nedepline la capete de cuvânt, finala la Aliluia; deplinele sunt hotărâte pe glas, nedeplinele mai libere.
- Irmologicul are agoghie rapidă/lentă; calofonicul folosește fthora rar; kratima are agoghie dublă și cuvinte nesemnificative; epifonima are rol propriu.
- Transcrierea după auz urmează un flux: ascultare de două–trei ori, întâi glasul, apoi agoghia, scriere pe părți cu martirie, corectare, verificare prin parallaghi și instrumental (PDF 207–208 / tip. 191–192, §428–431).

### Inferențe pentru diortosire și model

- Thesis/formula de unul–două metre este unitate reutilizabilă și transpozabilă; memoria de fraze a Kratimei trebuie să stocheze formule cu glas, gen, cadență, text grecesc, text românesc și context liturgic.
- Diortosirea nu trebuie să traducă liber cuvânt cu cuvânt. Trebuie să alinieze silabele grecești și românești pe frază melodică, să păstreze cadențele și să redistribuie melismele unde numărul de silabe diferă.
- Sunetele fără silabă semnificativă — κεντήματα, părți din ὑπορροή, primul sunet din grupuri cu gorgon subînțeles — sunt puncte unde textul românesc poate respira fără a rupe formula.
- Punctuația textului este constrângere pentru cadență: virgulă → cadență incompletă, punct → completă, finală numai la sfârșit, cu excepțiile de gen/repertoriu înregistrate.
- Corecțiile lui Stefan trebuie să intre în memoria de fraze ca exemple normative de stil, nu doar ca text corectat.

---

## 12. Partea istorică, notația veche și Marele Ison

### Ce spune cartea

Partea a doua este istorie, nu tratat de reguli de scriere. Ea parcurge originile biblice, Grecia antică, scriitorii despre muzică, muzica bisericească de la Damaschin/Cosma, lista alfabetică a melozilor, catalogul scrierilor psaltice, istoria notației și reforma celor Trei Dascăli (PDF 241–297 / tip. I–LVII, §1–84).

Pasajele cele mai utile pentru Kratima sunt:

- distincția cantitate/calitate reluată istoric: ποσόν prin ison/oligon/apostrof și cele șapte caractere elementare, ποιόν prin gorgon, apli, ipostasuri/teze (PDF 246–247 / tip. VI–VII, §10–11; PDF 285–286 / tip. XLV–XLVI, §70);
- lista completă a **Marelui Ison** al lui Cucuzel, cu aproximativ 60 de teze, 4 pnevme, 7 voci duble și 3 kratime (PDF 284 / tip. XLIV);
- definițiile παραλλαγή / μετροφωνία / μέλος și exemplul tipărit în trei notații (PDF 286–288 / tip. XLVI–XLVIII, §70–73);
- regula că, în compusele vechi, semnul dedesubt guvernează citirea;
- descrierea reformei din interior: Grigorie și Hurmuzie pentru practică, Hrisant pentru teorie; reforma aduce măsurarea timpului, determinarea scărilor și a caracterelor (PDF 292–294 / tip. LII–LIV, §78–80);
- errata, care trebuie aplicată la citarea părții teoretice (PDF 298 / tip. LVIII);
- catalogul subscriitorilor, util ca metadată de ediție, nu ca regulă muzicală (PDF 299–306 / tip. LIX–LXVI).

Atribuirile istorice — de exemplu Ptolemeu ca inventator al isonului/oligonului/apostrofului sau Damaschinul ca inventator al notației — sunt afirmații/tradiții ale cărții. În corpus sunt înregistrate ca atare, nu ca fapte stabilite.

---

## 13. Consecințe directe pentru Kratima

### 13.1. Validări care pot fi dure

Editorul poate refuza sau bloca, cu explicație și trimitere la pagină:

- κεντήματα, κέντημα, ὑψηλή, ὑπορροή sau ἐλαφρόν scrise singure;
- ἁπλῆ/διπλῆ/…/ἑξαπλῆ pe κεντήματα;
- κλάσμα pe κεντήματα sau pe ὑπορροή;
- βαρεῖα pe κεντήματα;
- ὁμαλόν pe κεντήματα, πεταστή sau ὑπορροή;
- ἀργόν în afara combinației ὀλίγον + κεντήματα dedesubt;
- κεντήματα la început sau după πεταστή;
- ὑπορροή la început sau după κεντήματα;
- τετράγοργον/πεντάγοργον;
- lipsa martiriei inițiale într-un melos care trebuie citit determinat;
- import de reguli europene de armonizare fără conversie de intervale.

### 13.2. Validări care trebuie să avertizeze, nu să refuze

- Martirie de mijloc/sfârșit neconcordantă cu sunetul calculat: poate fi eroare, dar poate semnala și schimbare de sistem/fthora neînregistrată.
- Cadență nepotrivită cu punctuația, dominanții sau isonul ales.
- Fthora fără λύσις sau cu λύσις nepregătită.
- Culoare de scară fără precedent sau fără apropiere de un glas.
- Ison/scară diferită de profilul obișnuit al glasului, mai ales când genul cântării justifică varianta.
- Măsură contopită peste bară, când caracterul indivizibil o cere.
- Semne de claritate/redundante: OCR-ul și editorul nu trebuie să le elimine automat.

### 13.3. Constrângeri pentru OCR/model local

- Recunoașterea trebuie să fie pe grupuri și relații, nu pe glife izolate.
- Poziția relativă este semantică: deasupra/dedesubt, înainte/după, subordonator/subordonat.
- Martiriile și fthorele sunt ancore de stare; eroarea acolo se propagă.
- Modelul trebuie să producă propuneri structurate, cu încredere și alternative, nu text liber: caracter, ipostasuri, martirie, fthora, silabă, cadență.
- Regulile cu încredere mică din corpus nu trebuie folosite ca șabloane stricte; ele cer confirmarea lui Stefan.
- Exemplele neumatice mici, tabelele de martirii/fthore și diagramele de scară cer zoom și verificare umană.
- Metrofonia poate fi format de schimb/verificare echivalent funcțional cu o reprezentare structurată tip `.byzx`, dar nu trebuie confundată cu notația finală.

### 13.4. Chat și explicații

Chatul Kratimei trebuie să răspundă din corpus cu trimitere la regulă: id, capitol, pagină PDF/tipărită, paragraf, încredere și conflict Neanes. Când regula este inferență pentru aplicație, trebuie spus explicit. Când cartea nu acoperă poziționarea fină Neanes, chatul nu trebuie să pretindă că Theoreticon Mega o confirmă.

---

## 14. Raportul cu regulile Neanes deja aplicate

### Confirmate de carte

- **Ἀργόν numai pe ὀλίγον cu κεντήματα dedesubt** (§126).
- **Κλάσμα nu pe κεντήματα** (§120), dar cartea interzice și pe ὑπορροή.
- Atașarea gorgoanelor la al doilea caracter al grupului care împarte timpul (§121).
- Interdicțiile de combinare pentru apli, klasma, vareia, omalon, kentemata și ypodroe (§119–120, §130–131, §140, §142).

### Nici confirmate, nici contrazise

Poziționările grafice fine Neanes — klasma sus/jos după caracter, gorgon dedesubt, digorgon/trigorgon deasupra, apli/dipli dedesubt ca regulă de randare, diesis stânga/yfesis dreapta — nu sunt formulate ca atare în Theoreticon Mega. Ele rămân reguli Neanes/editoriale și trebuie păstrate în Kratima ca strat separat, cu proveniență „Neanes”, nu „Hrisant”.

### Diferențe și tensiuni de urmărit

- Klasma este formulată mai larg în carte decât în regula Neanes reținută inițial: deloc pe κεντήματα, deloc pe ὑπορροή.
- Isonul unui glas nu este unic: depinde de genul cântării și tradiție; editorul trebuie să permită variante etichetate.
- Scările unor glasuri sunt mixte sau au alterații constitutive; un profil unic, închis, pe glas ar produce false erori.
- Tabelul §376 are șapte rânduri pentru opt glasuri, pentru că πα servește două plagaluri.
- „Ison” poate însemna semn cantitativ, ton de bază al glasului sau pedală; corpusul și interfața trebuie să distingă sensurile.
- „Armonie/simfonie” oscilează între sens antic și sens european; regulile europene nu se importă fără conversie.
- Gorgonul și apli sunt prezentate istoric și ca semne ale calității, deși funcționează ca diviziuni/prelungiri de timp; modelul trebuie să păstreze ambele fațete: durată calculată și calitate de emitere.

---

## 15. Limite ale studiului și citiri nesigure

Toate cele 306 pagini au fost randate și parcurse vizual pe intervale; nicio pagină nu lipsește din PDF. Nu toate detaliile sunt însă citite sigur. Limitele principale sunt:

- **Glife mici**: martirii compuse, fthore, apihime, semne vechi și exemple neumatice în text. Funcția este adesea clară, transcrierea grafemică exactă nu întotdeauna.
- **Ligaturi de parallaghi**: cuvintele polisilabice urcătoare/coborâtoare și silabele cromatice sunt uneori aproximative.
- **Fracții și diagrame**: rapoarte de coardă, diagrame de scară și tabelul rotit de la PDF 144 / tip. 128 sunt parțial incerte; valorile nesigure nu au fost reconstruite.
- **Tipare ritmice**: listele de picioare/ritmuri și mai ales usul otoman au tipare 0/1 cu puncte greu lizibile.
- **Nume proprii**: nume grecizate ale europenilor, unele nume de melozi/subscriitori, makam-uri și calități ale ftongilor sunt lecturi probabile.
- **PDF 257 / tip. XVII** este puternic pătată de cerneală; numele legilor lirice ale lui Terpandru sunt incerte.
- **Nota tipografică de la PDF 13** despre silabele de apihima este parțial ilizibilă și nu trebuie folosită ca regulă fără verificare pe original mărit.
- **Exemplele muzicale** nu au fost transcrise neumă cu neumă în studiu; corpusul înregistrează regula/conceptul și pagina, nu fiecare exemplu ca partitură.
- **Errata** de la PDF 298 / tip. LVIII trebuie aplicată punctual când o regulă este citată în editor; corpusul marchează existența ei, dar nu rescrie automat toate regulile afectate.
- Lista subscriitorilor se încheie la PDF 306 fără colofon; din scan nu se poate ști dacă urma o pagină finală.

În corpus, aceste limite sunt păstrate prin câmpul `incredere` și prin formulări explicite în `regula`, `exceptii` sau `conflicte_neanes`. Regulile cu încredere mică nu trebuie transformate în validări dure fără verificarea lui Stefan.

---

## 16. Cum se instalează corpusul în Kratima

Ordinea recomandată de instalare, după acest studiu, este:

1. Încărcarea `corpus-normativ.json` ca bază de reguli cu proveniență: id, capitol, pagini, paragraf, încredere.
2. Separarea regulilor în trei comportamente de editor: `refuza`, `avertizeaza`, `sugereaza`; regulile `informativa` alimentează chatul și glosarul, nu validarea.
3. Legarea regulilor Neanes de poziționare ca strat separat, cu proveniență Neanes, pentru că Theoreticon Mega nu le confirmă grafic.
4. Folosirea martiriilor ca puncte de control în transcriere și OCR.
5. Folosirea profilurilor de glas/gen/cadență ca validări moi.
6. Folosirea glosarului teoretic în chat și diortosire, cu păstrarea variantelor românești.
7. Jurnalizarea corecțiilor lui Stefan peste reguli: când o regulă este infirmată de practica lui verificată, corpusul trebuie versionat, nu suprascris tăcut.

Astfel, teoria cărții devine bază normativă de verificare și lucru, fără a pretinde că Hrisant a formulat convențiile grafice moderne ale Neanes și fără a transforma citirile nesigure în reguli dure.
