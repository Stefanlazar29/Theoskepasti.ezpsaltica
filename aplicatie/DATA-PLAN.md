# Data Plan

## Context provenance
- `As vrea sa fie un model web instalabil si care sa se poată dezvolta constant. Vreau sa aiba structura Neanes, cu un chat si sa selecteze vizibil.` (verbatim request; defines editor layout: neume palette + score page + chat + visible selection)
- `Cum putem automatiza traducerile din greacă în română? ... Și dacă îi dăm aplicației un glosar de traduceri în română cum ar fi edițiile Evanghelismos?` (verbatim request; defines diortosire engine driven by an editable Greek→Romanian glossary + phrase memory, not free translation)
- `Dacă luăm conceptul Neanes din Github și îl replicăm? Avem nevoie de un model de AI?` (verbatim request; replicate Neanes concept/structure and .byzx compatibility in own code — Neanes is GPL-3.0, so no code copied; AI = Muse inference via ctx.inference for vision transcription, chat and diortosire, with human confirmation)
- Assistant proposal accepted by `Haide să construim măcar aplicația`: left neume selector, centre score page with original image for comparison, bottom toolbar for selected sign, right chat, selection highlighted in score and named in chat, AI proposals shown highlighted and confirmed/rejected, uncertain signs marked.
- Stefan has Romanian-translated scores already, in PDF/photos, but considers them insufficient; they can be the basis of the app corpus/glossary (memory note, 24 Dec 2026). Therefore corpus building accepts PDF/photo uploads of his translated scores, extracts proposed Greek–Romanian phrase pairs + glossary terms via vision, and only saves them after his review/approval.
- Axionul Nașterii de Thrasyvoulos Stanitsas, glas 1 argos, transcribed earlier from Stefan's three images, is the seed/example document (working version, to be verified psaltically — labelled as such in UI).

## Tested sources
### Local Axion .byzx (Stefan's score)
**Used by**: seed document (post_submit_action `populateInitial`), import/export format reference
**Test command**: `python3` parse of `~/workspace/axion-stanitsas/Axionul-Nasterii-Stanitsas-glas1-argos.byzx`
**Sample output**: version 1.1, appVersion 0.5.61, title `Τῶν Χριστουγέννων — Ἦχος α΄ (Ἀργόν)`, author `Θρασύβουλος Στανίτσας`; staff elements 263 total: 235 Note, 12 Martyria, 2 DropCap, 1 ModeKey, TextBoxes. Note fields: quantitativeNeume (Apostrophos 75, Oligon 56, Petasti 23, Hyporoe 20, Kentemata 18, OligonPlusKentemata 18, ...), lyrics (103, Greek syllables), isMelisma 132, isHyphen 60, gorgonNeume 60, ison 28, vocalExpressionNeume 22, stavros 9, timeNeume 4, fthora 3, vareia 2, lineBreak 19.
**Processing**: convert staff elements to app element model (note/martyria/text/dropcap/modekey) preserving quantitativeNeume, lyrics, ison, gorgon, time, fthora, vareia, stavros, vocal expression, lineBreak; export regenerates a Neanes-compatible .byzx subset (documentProperties, pageSetup defaults, staff.elements).

### Neanes / ByzHtml on GitHub (font + glyph map)
**Used by**: build-time bundled neume font `Neanes.otf` + GFS Didot, glyph codepoint table in client
**Test command**: `curl -s https://api.github.com/repos/neanes/neanes/contents/src/assets/fonts` and `curl -s https://raw.githubusercontent.com/neanes/byzhtml/master/assets/fonts/sbmufl/glyphnames.json`
**Sample output**: Neanes.otf 254672 bytes at https://raw.githubusercontent.com/neanes/neanes/master/src/assets/fonts/Neanes.otf ; GFSDidot.otf 166580; glyphnames.json 359 glyphs, e.g. ison U+E000, oligon U+E001, apostrofos U+E021, yporroi U+E023, elafron U+E024, chamili U+E027, petasti U+E041, vareia U+E0A0, psifiston U+E0A1, stavros U+E0C0, klasmaAbove U+E0D0, gorgonAbove U+E0F0, martyriaAlphaBelow U+E152, isonIndicatorPa U+E265. Neanes/ByzHtml code is GPL-3.0; bundled text fonts are OFL 1.1; neume font from EZ Byzantine Music Font Package (St. Anthony's Monastery) per Neanes README.
**Processing**: download font files at build time into `client/src/assets/`, include attribution + licence note in app About section; map byzx quantitativeNeume names → glyph names (Apostrophos→apostrofos, Hyporoe→yporroi, Elaphron→elafron, Hamili→chamili, Kentemata→oligonKentemataBelow variants, etc.) and render modifiers (gorgon/klasma/fthora/ison indicator/vareia) overlaid on the note cell at the same size as the neume (they are zero-advance glyphs in the font). Own editor code; no Neanes source copied.
**Fix 24 Dec 2026 (Stefan: „neumele nu apar în înregistrări”)**: the fonts were loaded from external asset files via JS `FontFace` with a silent catch; in Stefan's webview that load failed and, neume glyphs being Private Use Area codepoints with no fallback font, the neumes were invisible while the rest of the UI rendered. Now subsetted woff2 fonts (Neanes: only the 85 glyphs used in `neumes.ts`, 22 KB; GFS Didot: Latin+Greek) are embedded as data URIs in `client/src/fonts.css` via `@font-face`, so they travel inside the page itself; the original .otf files stay in `client/src/assets/` as the subsetting source.

### Muse inference (ctx.inference) — text/diortosire
**Used by**: chat action, diortosire action
**Test command**: probe-ctx snippet `ctx.inference.complete("Tradu in romana liturgica: Μεγάλυνον ψυχή μου τὴν τιμιωτέραν", {schema})`
**Sample output**: `{"romanian":"Mărește, suflete al meu, pe cea mai cinstită"}` in ~6s
**Processing**: structured zod schema; system prompt enforces Evanghelismos-style liturgical Romanian, injected glossary + phrase memory take precedence over free translation; output syllable alignment per note, previewed highlighted, applied only on confirmation.

### Muse inference — vision (score transcription + corpus extraction)
**Used by**: transcribe image/PDF-page action, corpus extraction from Stefan's translated PDF/photos
**Test command**: probe-ctx with base64 of `workspace/user/media_library/image/axion_nasterii_stanitsas.png` (241840 bytes) asking title/first line/neumes
**Sample output**: correct title/author/mode, first-line lyrics `Με-γα-α-λυ-νο-ο-ον`, plausible neume list (vareia, oligon, kentima, ison, apostrophos, elaphron/hyporoe, klasma, gorgon, stavros) in ~54s
**Processing**: structured schema returning element list (quantitativeNeume from fixed enum, lyrics syllable, modifiers, confidence 0-1, uncertain flag); low-confidence notes marked yellow/red in score; original image stored in blobs and shown beside score for comparison; result is a draft document, never presented as verified. PDF pages rendered to images client-side with pdfjs-dist before sending.

### Romanian Axion text (phrase-memory seed)
**Used by**: starter phrase memory + glossary seed, labelled with source
**Test command**: browser.search `Mărește suflete al meu pe cea mai cinstită și mai slăvită decât oștile cele de sus`
**Sample output**: `Stih: Măreşte, suflete al meu, pe cea mai cinstită şi mai slăvită decât oştile cele de sus. Taină străină văd şi preaslăvită, cer fiind peştera, scaun de Heruvimi Fecioara, ieslea sălăşluire, întru care S-a culcat Cel neîncăput, Hristos-Dumnezeu, pe Care, lăudându-L, Îl mărim.` — http://www.parohia.org/wp-content/uploads/2023/12/23_12_31_Duminica-dupa-Nasterea-Domnului_la-Sf-Liturghie.pdf ; variant `mai preamărită` at https://doxologia.ro/video-axion-la-nasterea-domnului-florian-vois
**Processing**: seed 2-3 phrase pairs (Greek Axion phrases ↔ this Romanian) with source label; starter glossary of standard liturgical terms (Θεοτόκος=Născătoare de Dumnezeu, Χριστός=HRISTOS etc.) labelled `glosar de pornire`, fully editable/deletable. Stefan's own corpus uploads supersede starter entries.

## Long-term data behavior
- **Refresh policy**: no external feed; all data is user documents, glossary, phrase memory, chat, corrections in ctx.db; original score images/PDFs in ctx.blobs. AI calls on demand only.
- **Growth**: documents, glossary entries, phrase pairs, correction log grow with use; corrections exportable as JSONL training dataset (continuous-development loop: corrections → phrase memory/glossary immediately, dataset export for future model training; no claim of instant self-training).
- **Ordering**: documents by updated_at desc; score elements in stored order; glossary alphabetical Greek; chat chronological per document.
- **Time semantics**: created/updated instants rendered viewer-local (Europe/Bucharest).

## Rejected approaches
- **Tried**: embedding/forking Neanes web app code
  **Why rejected**: GPL-3.0 codebase, huge; replicate concept + .byzx subset + font glyphs instead, own implementation.
- **Tried**: training a custom OCR model in this build
  **Why rejected**: not possible inside artifact; use Muse vision inference now, accumulate verified corrections as dataset for a future model — stated honestly in UI (`Învățare` panel).
- **Tried**: Unicode Byzantine block (U+1D000) rendering without font
  **Why rejected**: inconsistent device support; bundled Neanes SBMuFL font gives real glyphs.

### Edit 25 Dec 2026 — semne compuse, scroll, paginație, coloane, justify, editare pagină
**Request**: Stefan: „lipsesc majoritatea semnelor compuse, barele de scroll sus/jos, paginația, coloane, justify și editare pagină.”
**Source**: cmap-ul fontului local `client/src/assets/Neanes.otf` (440 glife, citit cu fontTools): blocurile cantitative SBMuFL E000–E015, E020–E02F, E040–E04E, E060–E06A, E080–E08D = 78 de semne simple+compuse; modificatori E0A0–E0FE, fthore/hroai E190–E19F, diesis/yfesis E1F0–E203, bare E210–E214, leima E0E0–E0E3, agogi E120–E127.
**Processing**: toate cele 78 în paletă (grupate oligon/petasti/descendente/kentemata compuse) + paletă de modificatori aplicabili neumei selectate; subsetul woff2 din fonts.css regenerat cu cele 160 de glife folosite în neumes.ts (verificat: niciuna lipsă din font). Setările de pagină (format/orientare/margini/coloane/justify/mărimi/antet/subsol/numere) se salvează per document în `documents.page_setup_json` (migrarea 0003) și intră în exportul/importul .byzx `pageSetup`; paginația se calculează din format+margini+înălțime rând, cu rupere de pagină manuală. Scroll propriu vizibil pentru partitură și paletă, cu butoane Sus/Jos și navigare între pagini.

### Edit 25 Dec 2026 — reguli de poziționare a semnelor (klasma/gorgon sus-jos)
**Request**: Stefan: „sunt niște reguli prin care se pot poziționa semnele, klasma stă sub, gorgoanele sub. Nu poți verifica asta din librăria Neanes?”
**Source**: Neanes (GPL-3.0, citit pentru reguli, cod rescris): https://raw.githubusercontent.com/neanes/neanes/master/src/models/NeumeReplacements.ts (listele bottomOnlyKlasma/topOnlyKlasma/bottomAllowedGorgon/noGorgon + combinații interzise pentru apli/dipli, antikenoma, psifiston, omalon, heteron, vareia, argon doar pe kentemata+oligon), https://raw.githubusercontent.com/neanes/neanes/master/src/components/TheEditor.vue (setKlasma/setGorgon: poziție forțată sau comutare sus/jos), https://raw.githubusercontent.com/neanes/neanes/master/src/services/NeumeMappingService.ts (Klasma_Bottom→klasmaBelow, Gorgon_Bottom→gorgonBelow, fthora _Bottom, Sharp_Left/Flat_Right, YfenBelow), https://raw.githubusercontent.com/neanes/neanes/master/src/models/Neumes.ts (enumurile TimeNeume/GorgonNeume/Fthora/Accidental/Tie).
**Bug găsit**: randarea ignora sufixul _Top/_Bottom — Klasma_Bottom din documentul Axion (pe petasti) era desenată cu glifa klasmaAbove; subsetul de font încorporat nici nu conținea glifele dedesubt.
**Processing**: reguli rescrise în `client/src/neumes.ts` pe numele catalogului nostru; pornire dedesubt unde Neanes permite ambele părți, comutare la apăsare repetată (gorgon/klasma jos→sus→scos, fthora sus→jos→scos, ifen jos→sus→scos), combinații interzise refuzate cu mesaj și estompate în paletă, repoziționare automată la schimbarea neumei cantitative, diesis stânga/yfesis dreapta, valori canonice + mapare .byzx la numele Neanes actuale, transcrierea AI pune poziția implicită corectă, subset woff2 regenerat cu 180 de glife (inclusiv E0D1 klasmaBelow, E0F1 gorgonBelow, E0B1 yfenBelow, E1C0–E1CF fthore dedesubt).

### Edit 25 Dec 2026 — workspace local de dezvoltare (desktop Windows)
**Request**: Stefan: „Putem scoate pe local aplicația și s-o deschid în desktop pe un workspace și să o lucrăm de acolo? Fă workspace-ul local de dezvoltare”
**Processing**: panou „Workspace local” în toolbar. `exportWorkspace` exportă toate datele reale (documente cu elemente, glosar, fraze, corpus, corecții); clientul generează în browser un .zip (store, fără dependențe, `client/src/localWorkspace.ts`) cu: editor offline autonom `index.html` (fonturi Neanes/GFS Didot încorporate, paleta de 78 de semne, selecție vizibilă, semne ajutătoare cu pozițiile din neumes.ts, glosar/fraze editabile, salvare automată în localStorage, export/import date.json, export .byzx, print), `DESCHIDE-APLICATIA.bat` pentru dublu-click pe Windows, `date/` (date.json + CSV-uri), `partituri/*.byzx`, `dezvoltare/` (cod sursă curent din `client/src/sourceSnapshot.ts`, regenerat cu `scripts/generate-source-snapshot.py` după modificări de cod, fiindcă bundlerul nu acceptă import de text pentru .ts/.tsx) și `CITESTE-MA.txt` cu pașii. Editările locale se întorc în web prin `importWorkspace` (documente actualizate după id, glosar/fraze/corpus adăugate fără duplicate, nimic șters). Chatul AI/diortosirea/transcrierea rămân în web (au nevoie de server); instalabilul Windows cu model mic rămâne etapa următoare.

### Edit 25 Dec 2026 — neumele nu apar în workspace-ul local (pătrățele)
**Request**: Stefan, cu captură de pe Windows (Chrome, `file:///.../Aplicatie-Psaltica-Workspace/index.html`): „Am o problema, neumele nu apar.” Paleta și partitura arătau pătrățele goale; textul grecesc se vedea.
**Cauza**: `import fontsCss from "./fonts.css" with { type: "text" }` e ignorat de bundler pentru .css — în bundle, bindingul era `var Og={}`, deci `<style>`-ul editorului offline conținea `[object Object]` în loc de `@font-face`; la fel `themeSource` (dezvoltare/theme.css). Secundar, payload-ul Neanes din fonts.css era OTF brut (magic `OTTO`, 144 KB) declarat `format("woff2")`.
**Processing**: FONTS_CSS + THEME_SOURCE călătoresc ca șiruri prin `sourceSnapshot.ts` (scriptul de regenerare le include acum); subsetul Neanes regenerat ca woff2 adevărat (38 KB, magic `wOF2`, 181 glife — adăugat E197 DiatonicNiHigh, folosit în cod dar lipsă din subset; cmap verificat complet față de codurile din neumes.ts/localWorkspace.ts). Editorul local verifică încărcarea fontului (`document.fonts.load`) și avertizează explicit în loc de pătrățele tăcute; CITESTE-MA explică înlocuirea pachetului vechi. Verificat prin generarea pachetului cu bun: index.html conține ambele @font-face cu woff2 real, fără `[object Object]`, zip valid (CRC), JS standalone cu sintaxă OK. Stefan trebuie să descarce din nou zip-ul — pachetul vechi de pe Desktop rămâne fără font.

### Edit 25 Dec 2026 — numele aplicației: Kratima
**Request**: Stefan: „Și numești aplicația Kratima.”
**Processing**: numele din shell (`space.json` name) era deja Kratima; redenumite consecvent titlul paginii și descrierea, textele vizibile (încărcare, secțiunea despre, panoul workspace), pachetul local (folder `Kratima-Workspace`, zip `Kratima-Workspace-<data>.zip`, `DESCHIDE-KRATIMA.bat`, titlul și antetul editorului offline, CITESTE-MA) și identitatea asistentului din chat. Slug-ul intern rămâne `aplicatie-transcriere-psaltica` (identificator tehnic, nu nume afișat). Snapshot-ul de cod sursă regenerat.

### Edit 25 Dec 2026 — corpusul normativ Theoreticon Mega instalat în Kratima
**Request**: Stefan: „Toata teoria cartii o instalezi in corpusul aplicatiei ca baza de verificare si lucru normativ.”
**Source**: studiul cărții încărcate de Stefan, `Theoreticon_Mega_copie.pdf` (Θεωρητικὸν Μέγα τῆς Μουσικῆς, Hrisant din Madytos, ed. Panagiotis G. Pelopidis, Trieste 1832; 306 pagini PDF scanate, parcurse integral vizual, OCR doar ajutor de căutare). Corpusul rezultat: `~/workspace/psaltic-corpus/theoreticon-mega/` — `corpus-normativ.json` (1.664 reguli parafrazate, fiecare cu capitol/secțiune, categorie, termeni grecești, semne/glasuri/scări, tip de verificare, acțiune în editor, constrângere OCR/model, relevanță pentru diortosire, excepții, pagina PDF + pagina tipărită + paragraf, încredere mare/medie/mică, diferențe față de Neanes — 98 de reguli), `glosar-teorie.csv` (794 termeni unici), `STUDIU.md`, `acoperire.md`. Nu s-au copiat pasaje lungi din carte; PDF-ul cărții nu intră în aplicație/repo.
**Processing**: datele călătoresc în `server/src/theory-data.json` (1,45 MB, generat din corpus) și se instalează idempotent în tabelele `theory_rules`/`theory_terms` (migrarea 0004) prin acțiunea `installTheoryCorpus` (post_submit + auto-instalare la deschidere dacă lipsește + buton în panoul Teorie); cartea intră și în inventarul corpusului. Panou nou „Teorie”: statistici (categorii/tipuri/acțiuni/încredere/conflicte Neanes), căutare fără diacritice cu filtre categorie/tip/acțiune, reguli și termeni cu citarea paginii, detalii excepții/Neanes/OCR/diortosire. Verificare deterministă a partiturii (`client/src/theoryVerify.ts`) după regulile verificabile cu acțiune refuza/avertizeaza (martirie de pornire TM-I-E-44-1, kentemata/kentima singure 38-6/7, kentemata la început/după petasti 140-6, ipodroe 142-5/6/8, klasma 120-2, apli 119-9, vareia 130-2, omalon 131-2, psifiston 133-2, argon 126-2, tetragorgon/pentagorgon 124-2, diesis+yfesis 121-066, martirii vs intervale, neume nesigure), fiecare constatare cu id+pagina și selectarea semnului în partitură; unde practica Neanes diferă de carte, avertisment explicit, nu refuz. Chatul și diortosirea primesc în prompt regulile relevante recuperate din corpus (`theoryContext`, cu citare obligatorie); transcrierea din imagine/PDF primește constrângerile normative tari în prompt și marchează nesigure combinațiile interzise de carte. Exportul workspace local include `date/corpus-normativ.json`, `date/reguli-teorie.csv`, `date/glosar-teorie.csv` + sursele noi în `dezvoltare/`; datasetul JSONL include liniile `theory_rule`/`theory_term` pentru viitorul model local. Snapshot-ul de cod regenerat.

### Edit 25 Dec 2026 — commit pe GitHub
**Request**: Stefan: „apoi faci commit pe git.” (după instalarea corpusului normativ; decizia anterioară: aplicația + studiul cărții, fără PDF-ul cărții, urcate odată, într-un singur commit, în repo privat)
**Processing**: repo privat `kratima` pe contul GitHub al lui Stefan (`Stefanlazar29`), commit unic „Kratima + corpusul normativ Theoreticon Mega”. **Stare 25 Dec 2026: commitul NU e încă făcut** — crearea repo-ului prin integrarea GitHub a fost refuzată de GitHub (`403 Resource not accessible by integration`, după aprobarea lui Stefan pe card), iar repo-ul nu există încă (404). Pasul rămas: Stefan creează manual repo-ul privat gol `kratima` pe github.com și îl selectează pentru aplicația Muse din setările instalării GitHub; apoi push-ul unic se face din pachetul deja pregătit și validat (43 de fișiere, 4,39 MiB, toate UTF-8), cu structura `aplicatie/` (codul sursă curent, inclusiv `server/src/theory-data.json` și migrarea 0004) + `studiu-theoreticon-mega/` (`STUDIU.md`, `corpus-normativ.json`, `reguli.csv`, `glosar-teorie.csv`, `acoperire.md`). Nu se urcă: PDF-ul cărții, baza de date locală, build-urile, auditurile, `node_modules`, fonturile binare `.otf` (fonturile folosite sunt încorporate ca subseturi woff2 în `client/src/fonts.css`). Pachetul de urcare: `~/workspace/github-staging/aplicatie-psaltica/` + manifestul `aplicatie-psaltica.paths0`; planul în `~/workspace/github-staging/PLAN-URCARE.md`.

### Edit 25 Dec 2026 — așezarea semnelor din partiturile încărcate + 2 mm între neume
**Request**: Stefan: „ia din partiturile incarcate si analizeaza-le si asaza semnele bazice corect cu cele timporalice, gorgonul sus, dupa caz la oligon cand nu are sprijin dedesupt, poate sta sub. Dar creeaza reguli ca partitura sa se aseze la 2mm de la o neuma la alta.” Apoi, cu trei imagini de referință (Axionul Nașterii Stanitsas pagina 3; Heruvic glas 3 „nana”, fragmentele 2 și 4 cu corecturi): „Analizeaza aceste imagini si observa cum trebuiesc sa stea semnele, trebuie sa fie identice.”
**Analysis (uploaded scores)**: cele 4 PDF-uri digitale din corpus lot 1 (Heruvic Pringgos glas 4 + glas 3, Axion Filanthidis glas 2, Axion Theodosopoulos glas 2; Axionul Siaperopoulos e scan fără strat de text) au semnele extragibile exact ca glife SBMuFL cu poziții (`pdftohtml -xml`): gorgon deasupra 212 față de dedesubt 76 (apostrof 87 sus/27 jos, oligon 19/6, kentemata+oligon 23/0, oligon+kentemata 17/0, kentemata singură 1/31); klasma deasupra pe oligon 36/apostrof 34/ison 29/elafron 8, dedesubt pe oligon+kentima sus 4/petasti 2/petasti+kentima 2; apli/dipli dedesubt; argon pe oligon+kentemata 6 (cum cere Theoreticon Mega §126); distanțe între neume mediană ~0,94 mm între cutii, medie 2,03 mm cu întinderea justify. Axionul Stanitsas (.byzx din imaginile lui): toate cele 60 de gorgoane deasupra, klasma dedesubt pe petasti.
**Reference images**: în fragmentele Heruvicului glas 3, gorgoanele roșii (cârligul) stau chiar deasupra neumei bazice/compuse, aliniate la componenta purtătoare; klasma/apli/dipli roșii dedesubt unde apar; heteronul roșu ondulat sub grup; vareia deasupra, spre stânga; martiriile și fthorele roșii lângă/deasupra grupului, fără să acopere neuma; semnele temporale nu se suprapun peste semnul bazic și nu ies din rândul lor.
**Processing**: reguli noi în `client/src/neumes.ts` (+ oglindite în `server/src/actions.ts` pentru transcriere/repoziționare): gorgonul pornește deasupra pe toate semnele de bază; dedesubt permis doar la oligonul fără sprijin dedesubt (fără kentemata/kentima jos/semn descendent sub arc — apăsare repetată îl coboară) și la kentemata singură (pornește dedesubt, ca în partituri); repoziționarea urcă gorgoanele dedesubt nepermise și pune klasma în partea ei (sus pe simple, jos pe petasti/compuse înalte/descendente); argonul permis pe oligon+kentemata și kentemata+oligon. Randare identică cu imaginile: semne temporale roșii (gorgon/klasma/apli/dipli/heteron), aliniate orizontal la componenta purtătoare (`temporalOffsetPercent`), vareia ridicată deasupra spre stânga, bandă liberă între neume și silabe pentru semnele de dedesubt, loc deasupra în celulă ca semnele să nu iasă din rând. Spațiu de 2 mm de la o neumă la alta: `PageSetup.neumeGapMm` (implicit 2, reglabil 0–6 mm în Editare pagină), randat ca procent din lățimea coloanei ca să măsoare exact milimetrii pe pagină; Justify nu întinde spațiul dintre neume (distanța rămâne exactă pe fiecare rând); centrează rândul ca bloc între margini; export/import .byzx prin `neumeDefaultSpacing`; editorul offline local: `column-gap:2mm` + aceleași culori/aliniere. Documentele existente se așază prin acțiunea `repositionSigns` (post_submit); verificarea Teorie semnalează gorgoanele dedesubt nepermise.

### Edit 25 Dec 2026 — model AI integrat: istoric de învățare, reglaj sus/jos, preseturi, model local Qwen3-VL
**Request**: Stefan: „haide sa integram un model AI care sa inregistreze unde misc neumele, cum le asez si ce ii cer si sa isi creeze un istoric”; apoi: „Creeaza optiunea de a putea muta mai jos sau mai sus si momentan in faza de testate invata unde trebuie sa stea ca sa isi creeze metodele prestabilite”; apoi „Okay sa-l lansam” (după alegerea verificării configurației PC-ului și recomandarea Qwen3-VL local prin Ollama).
**Processing**: tabele noi `learning_events` (fiecare inserare/înlocuire/mutare stânga-dreapta/reglaj fin vertical/semn temporal/așezare pagină/cerere chat-diortosire-transcriere/propunere confirmată-respinsă, cu poziție, rând, vecini, silabă și combinația exactă), `placement_presets` (metode prestabilite pe combinația semn bazic + semn temporal/ajutător + parte sus/jos; observare → propus la repetări consecvente → confirmat/corectat de Stefan, aplicat automat la inserări, punerea semnelor și transcriere) și `learning_profiles` (profilul AI generat din istoric prin ctx.inference, cu preferințe+dovezi, cereri frecvente, recomandări; intră în prompturile chat/diortosire/transcriere). Reglajul fin sus/jos pe semnul bazic și pe fiecare semn temporal/ajutător, în trepte, cu resetare la automat, salvat în document (`offsets`), în .byzx (extensia `kratimaOffsets`, recitită la import) și în editorul local (controale + istoric local + preseturi locale). Panoul Învățare: istoric filtrabil cu „Arată în partitură”, preseturi de confirmat/corectat/șters, profil, export dataset JSONL (include evenimente/preseturi/profiluri), ștergerea istoricului la cererea lui Stefan. Modelul rămâne Muse în web; învățarea = memorie structurată + preseturi, nu reantrenare — spus explicit în UI.
**Model local Windows**: pachetul local include `scripts/porneste-kratima.ps1` + `scripts/instaleaza-modelul-ai.ps1` (+ .bat-uri): la prima pornire detectează RAM (Win32_ComputerSystem) și VRAM (nvidia-smi, fallback Win32_VideoController), alege `qwen3-vl:8b-instruct` dacă VRAM ≥ 8 GB și RAM ≥ 16 GB, altfel `qwen3-vl:4b-instruct`, scrie `kratima-model.json`, instalează Ollama cu instalatorul oficial dacă lipsește, setează OLLAMA_ORIGINS=*, pornește serverul și descarcă modelul ales cu `ollama pull` pe PC-ul lui Stefan (greutățile nu sunt în zip). Chatul editorului local (tab „Chat AI local”, imagine atașabilă pentru vederea Qwen3-VL) vorbește cu Ollama pe http://localhost:11434 (`/api/tags`, `/api/chat`) cu context: istoric de învățare, preseturi, profil, glosar, fraze, reguli normative relevante din corpusul Theoreticon Mega (căutare pe cuvinte-cheie, cu citare), semnul selectat; dacă Ollama/modelul lipsește, mesaj clar + pași de instalare. Adaptarea automată = preseturi/reguli (date); codul nu se rescrie singur — modificările rămân propuneri testate spre aprobarea lui Stefan.
**Source (Ollama Windows)**: căutare web 25 Dec 2026; instalatorul oficial și pagina de descărcare: https://ollama.com/download/windows și comanda oficială `irm https://ollama.com/install.ps1 | iex` (documentate în rezultatele căutării). Numele modelelor Qwen3-VL și regula de alegere după VRAM/RAM vin din cererea lui Stefan/recomandarea acceptată.

### Edit 25 Dec 2026 — martirii curate, clean sheet, scări cu morii, selector de glasuri, figurine
**Requests**: Stefan: „Pot introduce din Theoreticon in aplicatie marturiile glasurilor, marturii curate si sistem paginatie clean sheet? De asemenea, creeaza scarile glasurilor cu moriile aferente si pune selector cu variantele glasurilor.” Apoi: „As vrea o fila de chat cu figuratii sau figurine AI pentru ca sunt sisteme pedagogice greu de inteles, daca poti lua din carte imagini si expune ar fi super.”
**Source**: corpusul normativ instalat (martirii 72 reguli, glasuri 123, scari-genera 154, intervale 144, ison, cadente) + randările cărții lui Stefan `~/workspace/documents/theoreticon-mega-2026-12-25/renders/page-XXXX.png` (306 pagini, carte 1832 domeniu public, uz personal). Pagini PDF = tipărit + 16.
**Processing**: `client/src/modes.ts` — 14 variante (glas 1 argos/gorgon-sintomon, 2 cromatic moale, 3 enarmonic „nana”, 4 legetos/agia/ison Pa, plagal 1 + mixt Zo-yfesis, plagal 2 „nenano” + mixt, Varys enarmonic + diatonic, plagal 4), fiecare cu gen/sistem, ison (+nota unde corpusul dă variante, ex. glas 1 Ke Stihirar/Pa Papadică TM-121-174), martirie inițială cu rădăcina genului, scară cu morii pe interval (diatonic 9-7-12-12-9-7-12 suma 68, §18/§53; cromatic hemiton/hemiton/trihemiton §§242–245 cu numerele 7-18-3 încredere mică TM-121-009; enarmonic cinci tonuri mari + două tetartemoria §335), dominante, cadențe incomplete/complete/finale, apihima, citări regulă+PDF+paragraf. Numele sintomon/nana/nenano nu sunt în corpus (practică curentă) — marcate „de verificat psaltic”, la fel moriile deduse. Martirii curate roșii inițială/mediane/finală în paletă cu glifele rădăcină ale genului (E150–E15B; subsetul woff2 regenerat cu tot blocul E000–E26B, 341 glife, 51 KB), inserabile, rădăcină editabilă, verificate contra sunetului calculat + cadența finală a glasului. Selector în panoul Scară: aplicarea pune martiria inițială, setează glasul documentului și isonul pe prima neumă; varianta călătorește în element (variant/rootSign/scale), în .byzx (`kratimaModeVariant`, mode 1–8, rootSign/scale pe ModeKey/Martyria) și în editorul local (tab Scară). Clean sheet: `PageSetup.cleanSheet` — pagină curată fără antet/subsol/notă de sursă/autor, număr de pagină discret centrat, preset margini/rânduri, 2 mm între neume păstrat; în .byzx `kratimaCleanSheet`, în editorul local buton + randare curată.
**Figurine**: 12 decupaje comprimate (640px, JPEG q78, ~660 KB total) din randări: scara diatonică PDF 24 §18, monocord/trohos PDF 44 §§63–66, tabelul martiriilor PDF 65 §111, registre PDF 66 §111, scări cromatice PDF 122 §§244–245, enarmonice PDF 131 §§260–262, glasuri din pentacord PDF 146 §298, martirii/fthore diatonice PDF 162 §325, isonuri PDF 184 §376, apihima/parallage PDF 153 §§307–309, chironomie PDF 107 §§208–209, sinteza grupurilor PDF 31 §42. Fila Figurine: galerie, original măribil (100–300%), PDF/tipărit/paragraf, explicație pedagogică simplă + cum se citește (din corpus), schemă curată redesenată din datele corpusului alături de original (scară cu morii / isonuri), chat despre figurina selectată prin acțiunea chat existentă (context figurină + reguli citate, intră în istoricul de învățare). Alegerea unui glas arată figurina scării lui. Pachetul local: tab Figurine + tab Scară + clean sheet + martirii curate, imaginile încorporate în index.html și ca fișiere `figurine/*.jpg` în zip (imagini comprimate, nu tot PDF-ul); chatul local primește întrebarea despre figurină precompletată. Snapshot-ul de cod include modes.ts/figurines.ts/ModesPanel.tsx.

### Edit 25 Dec 2026 — neumele uriașe pe telefon + propagarea prestabilitei
**Requests**: Stefan, cu captură de pe telefon: „De ce s-a întâmplat așa?” (neumele uriașe, suprapuse, ieșind din pagină peste interfață). Apoi: „Și dacă de exemplu fac actualizări, schimbi în «prestabilite» si se modifică toate neumele de acel sau categorie și creezi memorie.”
**Cauza**: mărimea neumelor era fixă în px (34px) indiferent de lățimea randată a paginii, iar pagina avea înălțimea fixată de raportul A4 (`aspectRatio`): pe telefon pagina e lată ~370px, deci înaltă ~523px, dar conținutul (rânduri înfășurate de 2–3 ori, semne de mărime desktop) depășea pagina și se vărsa vizibil peste panourile de sub ea. Datele erau sănătoase (neumeSize 30, offseturi mici, fără erori de consolă în captura de inspecție).
**Processing (randare)**: `.score-scroll` e container de măsură; pagina își scalează neumele, silabele, rândurile, titlul/autorul/glasul și martiria inițială după lățimea reală (unități `cqw`, referință pagină desktop ~760px, plafonate la mărimile din setări, silabele cu prag de lizibilitate 10px); înălțimea paginii e minim cea a formatului, dar crește cu conținutul — nu mai varsă nimic peste interfață. Celula verticală comprimată (padding sus 0,34em, line-height 1,12) după cerneala reală a glifelor (bază ~0,62em, gorgon ~1,02em, ison ~1,3em). Aceeași scalare în editorul offline local (`#center` container, `--neume-size:min(34px,4.47cqw)`, sliderul de zoom scrie pe `#score`).
**Processing (prestabilite)**: buton „Prestabilită…” în toolbarul semnului selectat, la presetul propus și în panoul Învățare (Confirmă/Propagă/Mai sus/Mai jos). Dialogul arată înainte câte neume vor fi modificate, cu opțiunile „Doar aceasta / Toate de acest tip (combinația exactă) / Toate din categorie (același semn ajutător pe orice semn bazic; pentru semnul bazic, familia lui)” și bifa „În toate documentele”. Acțiuni noi: `previewPresetPropagation` (numărătoare document curent + toate), `propagatePreset` (confirmă/corectează presetul, aplică offsetul neumelor potrivite, scrie documentele, eveniment de memorie `preset_propagat` cu vechi→nou, scop, câte neume/documente atinse; regula rămâne pentru inserările viitoare prin mecanismul existent de preseturi confirmate), `restorePresetPropagation` (Undo/Redo readuc neumele din toate documentele atinse și presetul — inclusiv ștergerea lui dacă nu exista — cu evenimente `preset_propagare_anulata/refacuta`). Istoricul undo din client ține acum, pe pasul de propagare, schimbarea completă de preset + copiile documentelor. Snapshot-ul de cod regenerat.


### Edit 25 Dec 2026 — reproiectare pentru simplitate (verificarea lui Stefan pe telefon)
**Request**: Stefan: „sunt foarte multe setări și nu se înțelege nimic. Chatul nu există, sunt multe setări, dacă o aplicație este prestabilită nu se schimbă toată partitura, neumele sunt aglomerate și nu este deloc ușoară de înțeles.”
**Processing**: ecranul principal arată doar partitura și chatul permanent (pe mobil fixat jos, cu câmpul de scriere mereu vizibil, deasupra barei telefonului și a barei de selecție; pe desktop alături). Bara de sus: partitura deschisă, Nou, Transcrie, un singur buton Instrumente (Neume/Scară/Figurine/Semnul selectat/Glosar/Corpus/Teorie/Învățare) și un singur buton Setări (Pagină / Glas / Avansat — import/export, copie Windows, undo/redo, ascultare, ștergere și opțiunile fine ale prestabilitei stau în Avansat). Bara de jos pentru selecție: Mai sus, Mai jos, „Aplică la toată partitura”, Șterge. Prestabilita nu mai deschide dialog: o apăsare aplică așezarea tuturor neumelor de același tip/categorie din document (scope `categorie` pe acțiunea existentă `propagatePreset`), cu mesaj „Am modificat X neume în toată partitura” și Undo; regula rămâne pentru inserările viitoare și creează memorie în istoric, ca înainte. Neumele aerisite pe ecran: spațiu efectiv cel puțin 3,2 mm între neume (2 mm rămâne minimul din setări), rânduri cel puțin echivalentul a 21 mm, celule mai late, neume cel puțin 21 px și silabe cel puțin 12 px pe telefon — mai puține neume pe rând, fără suprapuneri. Limbaj simplu în interfață (fără „Neume Selector”, „Properties”, „clean sheet”, „justify” pe ecranul principal).

### Edit 25 Dec 2026 — căsuțe pentru fiecare element, model AI local vizibil, așezare conform corpusului
**Request**: Stefan: „Creeaza-i fiecarui element casute si insereaza model AI, in general sa fie configurat local si sa asemene cu materialele din corpus si sa le aseze conform.” Concretizat: căsuță proprie vizibilă discret pentru fiecare element (neumă compusă, martirie, bară, text), selecție aurie, 2 mm între căsuțe, părțile înăuntru, fără căsuțe la tipărire/PDF, comutator „Căsuțe” în Setări > Pagină implicit pornit; starea modelului vizibilă în chatul din dreapta (web: Muse conectat; local Windows: Qwen3-VL prin Ollama, detectare RAM/VRAM, alegere 8B/4B, conectat/neconectat, pornire/instalare cu pași simpli, configurare simplă în Setări > Modelul AI); buton în chat „Așază conform corpusului” care compară fiecare căsuță cu materialele din corpus și reașază toată partitura, cu număr, motiv și citare, Undo, corecțiile lui Stefan intrând în istoric ca model viitor.
**Processing**: `PageSetup.showElementBoxes` (implicit true, salvat în document, extensie .byzx `kratimaElementBoxes`, comutator și în editorul local); chenare discrete în `theme.css`/editorul offline, scoase la `@media print`. Motor nou `client/src/corpusPlacement.ts`: compară fiecare element cu (1) partiturile-model încărcate + imaginile de referință (gorgon deasupra, dedesubt doar oligon fără sprijin/kentemata singură; klasma în partea ei; semne pe componenta purtătoare), (2) corpusul normativ Theoreticon Mega (combinații interzise scoase cu citare regulă+PDF+paragraf: klasma TM-II-B-120-2, apli TM-II-B-119-9, argon TM-II-B-126-2, vareia TM-II-C-130-2, omalon TM-II-C-131-2, psifiston TM-II-C-133-2; martirii cu rădăcina genului și scara glasului, ison de pornire — rădăcinile deja scrise diferit nu se suprascriu, pot fi modulații), (3) preseturile confirmate ale lui Stefan (deplasarea fină pe combinația exactă). Spațierea revine la 2 mm dacă era alta; Undo/Redo readuc elemente + spațiere; eveniment de învățare `asezare_conform_corpusului` cu toate schimbările și motivele; ce nu se decide sigur (nesigure, martirii nepotrivite) rămâne raportat „de verificat psaltic”, nemodificat. Aceeași așezare în editorul local (tabele de reguli exportate din neumes.ts în pachet), cu Undo local și raport în chatul local; cererea scrisă în chat („așază conform corpusului”) se execută direct, în web și local. Starea AI: bandă în chatul web (Muse conectat + corpus + reguli + corecții confirmate, legătură spre modelul local), secțiune simplă Setări > Modelul AI, iar local starea conectat/neconectat, mărimea aleasă după calculator și pașii de pornire/instalare în tabul Chat AI local (browserul nu poate porni .bat-ul; pasul e dublu-click-ul lui Stefan, spus explicit). Snapshot-ul de cod include corpusPlacement.ts.

### Edit 25 Dec 2026 — Kratima fără Ollama, cu motorul inclus (llama.cpp)
**Request**: Stefan: „modelul AI nu poate functiona fara ollama?” → „Da, fă Kratima fără Ollama, cu motorul inclus”.
**Source (verificat 25 Dec 2026)**: llama.cpp, release oficial ggml-org b13712 — asseturi Windows verificate prin GitHub API: `llama-b13712-bin-win-cpu-x64.zip` (26,5 MB, conține `llama-server.exe`, listat din zip descărcat), `llama-b13712-bin-win-vulkan-x64.zip`, `llama-b13712-bin-win-cuda-12.4-x64.zip` + `cudart-llama-bin-win-cuda-12.4-x64.zip`; URL-uri de forma https://github.com/ggml-org/llama.cpp/releases/download/b13712/llama-b13712-bin-win-cpu-x64.zip . API server (README oficial tools/server): CORS implicit `*`, `GET /health` (503 cât se încarcă modelul), `POST /v1/chat/completions` format OpenAI cu `image_url` data-URI, `--mmproj`, `--alias`, `-ngl`. Model oficial Qwen pe Hugging Face: https://huggingface.co/Qwen/Qwen3-VL-8B-Instruct-GGUF (`Qwen3VL-8B-Instruct-Q4_K_M.gguf` 5.027.784.800 octeți + `mmproj-Qwen3VL-8B-Instruct-Q8_0.gguf` 752.289.728) și https://huggingface.co/Qwen/Qwen3-VL-4B-Instruct-GGUF (`Qwen3VL-4B-Instruct-Q4_K_M.gguf` 2.497.281.664 + `mmproj-Qwen3VL-4B-Instruct-Q8_0.gguf` 453.974.304); mărimile verificate prin HEAD pe resolve/main, fișierele listate prin HF API.
**Processing**: scos complet Ollama din pachet și din textele aplicației (verificat prin grep + generarea pachetului cu bun: 0 referințe Ollama/11434 în zip, JS standalone valid). Pachetul local: DESCHIDE-KRATIMA.bat deschide editorul și pornește singur motorul inclus (llama-server, 127.0.0.1:8899); la prima pornire descarcă automat o singură dată, cu bară de progres în română (curl.exe cu reluare, verificare de mărime exactă la model), motorul potrivit plăcii (CUDA NVIDIA / Vulkan Radeon RX+Intel Arc / procesor, cu trecere automată pe procesor dacă varianta GPU nu pornește) în `motor/` și Qwen3-VL GGUF + proiector vizual în `model/` (8B dacă VRAM ≥ 8 GB și RAM ≥ 16 GB, altfel 4B); după aceea offline. PORNESTE-MOTORUL-AI.bat / OPRESTE-MOTORUL-AI.bat înlocuiesc INSTALEAZA-MODELUL-AI.bat. Chatul local țintește motorul inclus (`/health`, `/v1/models`, `/v1/chat/completions` cu imagine data-URI), stare conectat/se încarcă/neconectat cu actualizare automată, același context (corpus, Theoreticon, istoric, preseturi, corecții). În web: Muse conectat; copia Windows are motorul inclus, fără instalare separată (Setări > Modelul AI + panoul copiei). Cinstit: pornirea efectivă pe PC-ul lui Stefan rămâne de confirmat la el (prima descărcare cere internet, câțiva GB).

### Edit 25 Dec 2026 — capacități AI + profil de administrator (partitură, text, Theoreticon, martirii strict)
**Request**: Stefan: „vreau sa creezi capacitati modelului AI si sa aiba profilul de administrator privind corectia partiturii si textul ei, precum si fidelitatea fata de Theoreticon (mai ales la marturii)”.
**Processing**: motor nou `client/src/aiAdmin.ts`. Profil vizibil în chatul din dreapta („Administrator partitură — fidel Theoreticon Mega”) + permisiuni simple comutabile în Setări > Modelul AI (poate corecta partitura / poate corecta textul / verifică martiriile strict; păstrate local pe dispozitiv, implicit pornite; permisiune oprită = doar raport/propuneri). Capacități, butoane în chat (și comenzi scrise): „Corectează partitura” (așezarea semnelor, combinații interzise, 2 mm, căsuțe — motorul corpusPlacement + constatările theoryVerify clasificate: obligatorii aplicate, recomandări propuse, diferențe Neanes/modernă explicite), „Corectează textul” (silabe sub neume, ortografie greacă — sigma final/mijloc de cuvânt — și română — ș/ț cu virgulă —, aliniere silabă–neumă melismă/cratimă, glosar + memorie de fraze propuse cu sursa), „Verifică martiriile” strict (inițială TM-I-IB-102-1 PDF 61 §102, mediană TM-I-IB-103-1 PDF 62 §103, cadență TM-121-188 PDF 160 §322, finală pe cadența glasului; sunet calculat, fthora activă, rădăcina genului, scara, rol de cadență/dominantă, încrederea variantei; greșitele încadrate roșu în partitură + raport complet cu martiria corectă propusă și citare). Stefan rămâne stăpân: fiecare corecție raportată în chat (ce, unde, de ce, citare), Undo vizibil în chat, nesigurul propus, corectarea martiriilor doar cu confirmarea lui („Aplică corecția martiriilor”), evenimente de învățare `corectie_partitura_admin`/`corectie_text_admin`/`verificare_martirii_admin`/`corectie_martirii_confirmata`. Același profil în prompturile serverului (chat cu permisiunile curente, diortosire, constrângerile de transcriere Theoreticon) și în copia locală Windows (profil + permisiuni + butoane + audit martirii cu INTERVAL exportat + prompt de sistem al modelului local llama.cpp, fără Ollama; permisiunile se salvează în datele locale). Snapshot-ul de cod include aiAdmin.ts.

### Edit 25 Dec 2026 — pipeline local din workspace: învățare etichetată, evaluare obiectivă, versiuni
**Requests**: Stefan: „Eu as vrea sa lucram pe aplicatie local si sa intre pipeline cu actualizari din workspace.” + confirmarea sistemului de învățare și evaluare obiectivă în pipeline-ul local (set etichetat, set-test neatins, raport cu cifre, blocare la scădere, istoric cu revenire).
**Processing**: lucrul principal e local; actualizările intră prin pipeline din workspace. Pachetul Windows (Kratima-Workspace) are foldere clare în română, fiecare cu CITESTE-MA: `documente-noi/` (PDF/poze/partituri noi), `partituri/` (.byzx verificate; de verificat în `partituri/de-verificat/`), `corpus/` (materiale-model + corpus-normativ.json Theoreticon + inventar), `invatare/` (setul de date etichetat `set-date-etichetat.jsonl`: document → căsuțe corecte → corecții confirmate), `test/` (setul-test verificat de Stefan, neatins la învățare), `rapoarte/` (evaluări cu cifre + versiunea), `actualizari/` (pachete de update, fișiere editabile glosar/fraze/preseturi/reguli-locale, stare-pipeline.json, propuneri/, istoric/ pentru revenire). `ACTUALIZEAZA-KRATIMA.bat` (scripts/actualizeaza-kratima.ps1, peste motorul inclus llama.cpp, fără Ollama): citește documente-noi (poze analizate de modelul local cu prompt de administrator fidel Theoreticon → propuneri de căsuțe de verificat în editor; .byzx citit exact; PDF marcat „asteapta-pagini” cu pași clari; date.json candidat; rutare test/exemplu/propunere), culege exemplele etichetate confirmate în invatare/, evaluează obiectiv pe test/ (neume corecte %, martirii corecte %, silabe aliniate %; comparație căsuță cu căsuță când există predicție/imagine, altfel conformitate cu regulile — metoda spusă explicit), scrie raportul în rapoarte/ cu versiunea; dacă orice cifră scade >0,5 puncte față de baseline, actualizarea NU se aplică (istoric „blocată”, raport cu motivul, propunerile rămân pentru import manual). La aplicare: backup în actualizari/istoric/v<n>, îmbinare editabile+candidat+propuneri ca documente de verificat, versiune++, pachet `pachet-actualizare-v<n>.json`, injecția stării în index.html (INITIAL) ca editorul să preia actualizarea la deschidere fără reinstalare și fără pierderea editărilor din browser (îmbinare la pornire). `DESCHIDE-KRATIMA.bat` rulează întâi sincronizarea din workspace (fișierele editabile preluate la pornire, versiune+istoric); `REVENIRE-KRATIMA.bat` revine la versiunea anterioară. Editorul local: tabul „Actualizări” (versiune, ultima evaluare cu cifre, istoric, confirmă exemplu de învățare, marchează test verificat, rulează evaluarea pe fișiere-test cu blocare la scădere, import propunere/pachet, export pachet web/GitHub, revenire din instantanee); corecțiile confirmate ale administratorului (martirii/text/așezare corpus) intră automat în setul etichetat (`learningDataset` + `pipeline` călătoresc în date.json). Sincronizarea web/GitHub doar la cererea lui Stefan (export/import date.json existent + pachet generat); nimic automat de pe PC. În web: panou simplu „Pipeline local” cu pașii și starea, fără setări noi în față. Verificat prin generarea pachetului cu bun (64 fișiere, folderele + ACTUALIZEAZA/REVENIRE + scripturi prezente, JS standalone cu sintaxă OK prin node --check, evaluarea testată pe exemplu, zero referințe Ollama/11434 în zip). Cinstit: rularea efectivă pe PC-ul lui Stefan (PowerShell + modelul local) rămâne de confirmat la el.

### Edit 25 Dec 2026 — toolbar separat, profil Administrator/Student, evoluție automată, progres %, justify real, viteză
**Requests**: Stefan: „Vreau sa separe toolbar-ul, acolo pune figurine, toate setarile separat de Chat. In Chat creeaza o sectiune de setari unde se seteaza profilul de administrator sau student, si actualizarile legate de evolutie. Evolutia automatizeaza-o.” + procent de progres pe etape la răspunsurile/acțiunile lungi (local: streaming, procent din tokeni) + animații/UI de chat ca la Muse (bule curate, puncte care pulsează, apariție lină, câmp rotunjit, pastile, prefers-reduced-motion) + captură reală locală: „Pune textul in model justify” nu a aliniat rândurile și modelul local a răspuns „signal is aborted without reason” → justify real + abort reparat + viteză (acțiuni deterministe instant în cod, context mic, model încărcat între cereri, fire CPU, pornire automată, randare fără recalculări totale).
**Processing (web)**: toolbar separat sus (document, Nou, Transcrie, Figurine, Instrumente, Justify, Setări — toate setările aplicației acolo); chat curat (conversație + acțiuni rapide), cu secțiune proprie de setări din rotița antetului: profil Administrator/Student cu o apăsare, salvat pe dispozitiv, vizibil ca pastilă în antet (studentul nu aplică singur corecții: verifică, explică pedagogic cu figurinele, întreabă, „Aplică totuși”/„aplică” confirmă; corecțiile lui Stefan = lecții), permisiunile administratorului mutate acolo, evoluția automată (versiune, lecții noi/prag 12, evaluare neume/martirii/silabe % din pipeline, istoric scurt, buton manual). Evoluția automatizată: lecțiile intră singure în istoric; la 12 lecții noi sau la deschidere cu pragul atins, `runEvolution` rulează singur analiza învățării, aplică doar dacă evaluarea pe setul-test neatins nu a scăzut, altfel blochează cu motivul și profilul vechi rămâne activ; raport în chat + secțiunea de evoluție. Progres: bară + % pe etape reale (selecție → corpus/Theoreticon → compunere → verificare), sub 100% până la răspuns, 100% + timpul la final; acțiunile deterministe arată etapele executate în cod. Justify real: rândurile complete se întind uniform până la marginea dreaptă (spațiul dintre căsuțe crește egal, minim 2 mm), ultimul rând scurt natural, silabe centrate sub neumă; implicit pornit, comutator în toolbar + Setări > Pagină, comandă în chat aplicată instant (administrator) / propusă (student), cu Undo; călătorește în .byzx (`justify`), la fel la print. Celulele partiturii memoizate (fără recalculări totale la apăsare).
**Processing (local Windows)**: aceeași structură (toolbar cu Figurine/Justify/Chat/Actualizări separat de chat; setările chatului cu profil + evoluție; student cu verificare fără aplicare + „Aplică totuși”; justify real identic; animații/progres identice). Chatul local în streaming (`stream:true`, procent din tokenii primiți, răspuns scris treptat), context mic (selecție + 4 reguli relevante + glosar/fraze/istoric tăiate), răspuns scurt implicit (`max_tokens` 700), `cache_prompt`, timeout 30 min fără abort prematur, reîncercare automată o dată, erori simple în română (fără „signal is aborted”), stare clară motor/model. Motorul: fire CPU după procesor, un slot, model încărcat între cereri (proces refolosit). DESCHIDE-KRATIMA.bat: un singur dublu-click deschide editorul + motorul și rulează singur pipeline-ul când sunt documente noi în documente-noi/ sau set-test nemăsurat (`-AutomatLaDeschidere`, fără pauze); ACTUALIZEAZA-KRATIMA rămâne manual. Evoluția locală pornește singură la deschidere la pragul de 12 lecții, cu snapshot pentru revenire și blocare la evaluare scăzută. Selecția în partitură nu mai recalculă tot scorul. Verificat prin generarea pachetului cu bun (64 fișiere, JS standalone cu sintaxă OK prin node --check, zero Ollama/11434, zero „signal is aborted”). Cinstit: rularea efectivă pe PC-ul lui Stefan (PowerShell + Qwen 4B pe Iris Xe) rămâne de confirmat la el; procentul din streaming e estimat din tokeni, nu o măsură exactă a răspunsului final.

### Edit 25 Dec 2026 — arhitectură de analiză, stavros separat, neume mai mici, martiriile ehurilor din Neanes
**Request**: Stefan: „Ajuta-ma sa integram in capacitatile agentilor o arhitectura de analiza (separa stavros ca neuma separata), permite fonturi mai mici pentru neume si intra in Neanes si actualizeaza marturiile ehurilor, pentru ca sunt dezordonate.”
**Source (verificat 25 Dec 2026)**: Neanes (GPL-3.0, citit pentru reguli/date, codul rescris în Kratima): https://raw.githubusercontent.com/neanes/neanes/master/src/models/Neumes.ts (QuantitativeNeume.Cross/Breath), https://raw.githubusercontent.com/neanes/neanes/master/src/services/audio/AnalysisService.ts (noduri: sunet/pauză/martirie/fthora/ison; Cross/Breath = pauze cu durată 0), https://raw.githubusercontent.com/neanes/neanes/master/src/models/ModeKeys.ts (șabloanele martiriilor inițiale 100–800 pe glas), https://raw.githubusercontent.com/neanes/neanes/master/src/services/LayoutService.ts (getRootSign: rădăcina după scară și treapta notei față de Pa), https://raw.githubusercontent.com/neanes/neanes/master/src/services/NeumeMappingService.ts (glifele rădăcinilor martiriei). Fontul Neanes înglobat verificat cu fontTools: stavros U+E0C0, respirație U+E0C1, rădăcini U+E150–U+E15B.
**Processing**: motor nou `client/src/analysis.ts` — partitura ca noduri (sunete cu înălțime/durată, pauze, martirii, fthore, isonuri, bare) și fraze tăiate la pauze/martirii/bare, cu cadențe; agent nou „Structură/fraze” + sugestie „Analiza structurii” + comandă în chat („analizează structura”); arhitectura intră în prompturile agenților (web + transcriere + diortosire). Stavrosul și respirația sunt neume separate (Cross/Breath, căsuța lor, fără silabă/interval): paletă proprie, butoanele vechi inserează/scot elementul separat, forma atașată veche se desparte la încărcare/import/export .byzx (quantitativeNeume Cross), în documentele stocate (acțiunea repositionSigns, idempotentă) și în editorul local Windows. Neume mai mici: preseturi Foarte mic 14 / Mic 18 / Mediu 24 / Mare 30 pt, cursor 12–48 pt, prag de randare coborât (9px) ca micul să se vadă cu adevărat, și în copia locală. Martiriile ehurilor ordonate după Neanes: inițiale pe șabloanele 100–800 (glas 1 Pa/alfa, 2 Di/cromatic moale, 3 Ga/nana, 4 Di/delta punctat sau Vu/legetos, plagal 1 Pa/alfa, plagal 2 Pa/cromatic tare, varys Ga/Zo/nana, plagal 4 Ni/delta), mediane în ordinea scării Ni–Pa–Vu–Ga–Di–Ke–Zo cu rădăcina din regula pe scară+notă (diatonic: Ni delta, Pa alfa, Vu legetos, Ga nana, Di delta punctat, Ke alfa punctat, Zo legetos; cromatic tare par/impar = squiggle/tilt; cromatic moale par/impar = ke/di; enarmonic Ga nana, Di delta, Ke alfa, Zo varys nana), nume canonice Neanes (Squiggle/Tilt/SoftChromaticSquiggle/SoftChromaticPaRootSign/Zo), cele vechi normalizate; corectarea martiriilor scrise rămâne doar cu confirmarea lui Stefan. Snapshot-ul de cod include analysis.ts.

## Subagenți de antrenare, poarta de încărcare, articole vii (25 dec 2026, seara)
**Verbatim**: „Creaza subagenti care analizeaza si se antreneaza constant si implica algoritmii sa accepte incarcarile pe care le fac din aplicatie.” + clarificări: teoria/stilul neumelor intră automat (avizate academic), cu sursa/pagina și contradicțiile semnalate; fiecare document încărcat primește articol viu actualizat pe declanșatori, cu versiuni și jurnal; subagent „Sintaxă neumatică” cu sugestii la scriere; figurine la zoom 25% cu creștere progresivă; progres % și nivelul de inteligență măsurat al subagenților în Dezvoltator.
**Surse încărcate de Stefan în chat (25 dec 2026)**: `18102026___________-__________________1___1.pdf` (carte grecească de cântări, 812 p., ἐπιμέλεια Λουκᾶς Λουκᾶ / Γεράσιμος Μοναχὸς Ἁγιορείτης, text extragibil), `Teoretikon.pdf` (Georgios N. Konstantinou, *Teoria și practica muzicii bisericești* vol. I, trad. Adrian Sîrbu, Iași 2012, 404 p. scanate; structura din cuprins cu pagina tipărită), `Tabele-psaltica.pdf` (7 p., text extragibil integral), `toaz.info-stelian-ionascu-teoria-muzicii-psalticepdf-…pdf` (Stelian Ionașcu, *Teoria muzicii psaltice*, prefață Nicu Moldoveanu 2006, 155 foi scanate). Lecțiile extrase la build în `server/src/training-data.json` (340 lecții cu sursă/pagină), instalate idempotent prin `installTrainingSources` (post-submit). Paginile scanate se citesc pe loturi când fișierul e încărcat din aplicație (poarta `acceptUpload` clasifică partitură/teorie/tabel/text/Neanes și rutează; ciclul `runTrainingCycle` extrage lecții automat, contradicțiile semnalate față de Theoreticon Mega). Articolele vii (`document_articles` + `article_changes`) se actualizează pe declanșatori (încărcare, modificare, corecție confirmată, lecție nouă), nu prin re-citire oarbă. Evaluarea subagenților e măsurată pe documentele reale (holdout pentru sintaxă; fraze închise, martirii la cadență, neume sigure, aliniere silabă–neumă, martirie de încheiere, acoperire glosar), cu nivel derivat din scor și evoluție +/−; progresul % = paginile citite din coadă / etapele ciclului în curs.

### Edit 26 Dec 2026 — algoritmul Neanes finalizat, neumele în prim-plan la scriere
**Request**: Stefan: „Reactualizeaza-te si copiaza tot algoritmul Neanes si finalizeaza copiere si adu neumele in prim plan la scriere ca sa poti insera/sterge. Actualizarea sa continui cu commit.”
**Source**: documentația oficială Neanes, citită la 26 decembrie 2026: https://neanes.github.io/neanes/guide/editor-basics.html (selecție = punct de inserare, Auto/Insert/Single, Delete vs Backspace, copiere/lipire cu/fără silabe, început/sfârșit de partitură, Ctrl+I/Ctrl+U), https://neanes.github.io/neanes/guide/writing-music.html (semne auxiliare pe selecție, martirii, bare, capete de rând) și https://neanes.github.io/neanes/guide/keyboard.html (tastatura completă: mâna dreaptă semne cantitative + petasti cu Shift, mâna stângă ține categoria S/D/F/R/T/E/V/B/G/A/C/X/W/Z).
**Licență**: Neanes e GPL-3.0. Nu s-a copiat cod Neanes; comportamentul/regulile sunt implementate în cod Kratima propriu (`client/src/neanesKeyboard.ts`, `client/src/neumes.ts`), cu proveniența notată în antetele fișierelor. Regula lui Stefan rămâne peste Neanes unde diferă: gorgon sus, sub oligon doar fără sprijin dedesubt, 2 mm între neume, justify.
**Processing**: paleta de neume a ieșit din Instrumente în prim-plan — desktop coloană permanentă în stânga partiturii, telefon bandă jos deasupra chatului (înălțimi măsurate, partitura nu e acoperită) — cu cursor vizibil, moduri Pe rând/Adaugă/Înlocuiește (Auto/Insert/Single), Șterge mare, Undo/Redo, săgeți, Copiază/Lipește/Lipește cu silabe, semne auxiliare și martirii în aceeași bandă; bara de selecție s-a contopit în bandă, chatul rămâne curat. Aceeași scriere în editorul local Windows (`localWorkspace.ts`): moduri, istoric Undo/Redo, semne auxiliare, martirii, tastatură Neanes, bandă jos pe ecran îngust. Commitul pe Git îl face agentul principal după livrare, pe sursa curată de aici.

## 26 decembrie 2026 — ținta finală: 100% Neanes, sugestii galbene, antrenare la 1 oră

**Cererea lui Stefan**: aplicație asemănătoare 100% cu Neanes; curățenie la neume și martirii, nestrivite, fidele; paletă integrată alături, la selectarea unei neume continuând contextual cu semnele temporale/auxiliare; chat organizat, butoane separate puține, search bar prioritar, orice răspuns în conversație; erorile devin sugestii cu galben, flag-urile doar la deschiderea ferestrei; studierea corpusului atașat și antrenarea subagenților la 1 oră prin citirea/memorarea stilului de scriere, atașare și utilizare; lucru temeinic, în ore, cu commit la actualizări semnificative verificate (commitul îl face agentul principal după livrare).

**Processing**: căsuțele elementelor oprite implicit (vechiul implicit pornit se stinge prin `boxesChosen`, rămân doar pornite explicit din Setări), celulele/glifele nu se mai pot strivi prin flex/justify (flex 0 0 auto, aceeași mărime pe ambele axe, martiriile la aceeași mărime cu neumele); paleta contextuală aduce temporalele/auxiliarele aplicabile neumei selectate primele (filtrate prin `modifierBlockReason`), apoi neumele pentru inserare, în web și local; chatul are search bar prioritar sus (conversație + corpus/teorie în web; conversație/glosar/fraze/corpus local), butoane separate puține (Sugestii, Diortosește selecția, Undo) și răspunsurile în conversație; „Greșeli” a devenit „Sugestii” galbene peste tot în față — flag-uri, încadrări și nesigure vizibile doar cu fereastra de sugestii deschisă, partitura curată la scriere normală; antrenarea programată trece de la 6h la 1h (`kratima-antrenare-subagenti`, acțiunea `runTrainingCycle`), fiecare ciclu citește lotul următor din corpus, studiază determinist stilul/atașarea/utilizarea din documente și corecții (lecții doar la schimbare măsurată, hash), evaluează înainte/după și blochează lecțiile ciclului dacă evaluarea scade, cu raport în Dezvoltator. Neanes e GPL-3.0: comportamentul e implementat în codul propriu Kratima, fără fișiere Neanes copiate verbatim; regula lui Stefan (gorgon sus, sub oligon doar fără sprijin, 2 mm, justify) rămâne peste Neanes.

## 26 decembrie 2026 — eficiența scrierii, 28 de subagenți, memorie activă, pipeline Neanes, antrenare la 30 de minute

Precizările lui Stefan, în ordinea primirii:

1. „Punctul trebuie sa fie eficienta scrierii de partituri si apoi
   dupa antrenarea modelului vom incepe cu scriere dupa imagini dupa
   ce finalizam antrenamentul.” — Scrierea eficientă e prioritatea:
   paletă alături cu continuare contextuală pe semne temporale,
   inserare/ștergere dintr-o apăsare, scurtături Neanes, cursor care
   avansează singur, silabă fluentă (Enter = următoarea neumă),
   chip-uri discrete de sintaxă, salvare automată. Transcrierea din
   imagini rămâne cum e, amânată intenționat după antrenament.
2. „Vreau cat mai multi subagenti. Poti sa cresti de la 20 in sus.” —
   Rosterul a crescut de la 7 la 28 de subagenți cu rol îngust și
   măsurabil, grupați pe familii (Scriere și eficiență; Semne și
   așezare; Glas și teorie; Corpus și antrenare), toți în spate, în
   Dezvoltator. Unde nu există măsurătoare, scorul e „nemăsurat”.
3. „Si stocarea pe memorie activa.” — Fiecare subagent are memorie
   activă persistentă (tabela `agent_memory`, migrarea 0007; local:
   `invatare/memorie-activa/<subagent>.json` + linii `agent_memory`
   în dataset): lecții, corecții, preseturi, decizii acceptate/
   respinse, scor. Consultată înainte de sugestii (chip-urile de
   sintaxă respinse nu mai sunt propuse la fel). Export/import odată
   cu workspace-ul.
4. Pipeline Neanes → Kratima: folderul urmărit `neanes/` în copia
   locală (watcher PowerShell single-instance, pornit cu
   DESCHIDE-KRATIMA.bat) detectează fiecare salvare .byz/.byzx,
   compară versiunile element cu element (inserări, ștergeri,
   atașări de semne temporale, martirii, silabe, capete de rând),
   scrie activitatea în memoria activă și un raport în `rapoarte/`;
   diferențele față de regula lui Stefan (gorgon sus, 2 mm, justify)
   devin sugestii galbene de aliniere, nu corecții automate. Nimic
   nu pleacă de pe calculator. Echivalent web: importul .byzx
   compară cu documentul cu același titlu (`client/src/neanesDiff.ts`)
   și înregistrează evenimentele `neanes_*` în memoria activă.
5. „Antreneaza subagentii la 30 de min.” — Antrenarea trece de la
   1 oră la 30 de minute (programarea externă a fost schimbată de
   agentul principal; aplicația afișează „antrenare la 30 de
   minute”, ultimul și următorul ciclu). Ciclul de lucru la
   aplicație rămâne din oră în oră. La fiecare ciclu: lot nou din
   coadă (cărți scanate, evenimente Neanes, corecții), lecții în
   memoria activă, evaluare, raport în Dezvoltator; coada goală se
   spune onest, fără progres inventat; actualizarea lecțiilor e
   blocată dacă evaluarea scade.

## 26 decembrie 2026 — antrenarea = SVG-uri + articole Theoreticon; fișierele Neanes reale

Stefan: „Prin antrenarea ma refer la importul de svg-uri si creerea
de articole din Theoreticon adica traducerea textului si extragerea
grafica a ilustratiilor.” Importul e pregătit în Kratima
(`importTheoreticonAssets`, manifest pe loturi la ciclul de
30 de minute): SVG-urile intră în Figurine (zoom de la 25%, pagina/
paragraful sursă, explicație), articolele traduse ca articole vii +
lecții în memoria activă; progresul (ilustrații extrase/total,
capitole traduse/total) se afișează în Dezvoltator. Extragerea și
traducerea propriu-zise le face agentul principal separat; commitul
și raportul de progres, tot el, după livrare.

Fișiere Neanes reale încărcate de Stefan, importate ca documente
editabile prin `importNeanesSeed` (o singură dată, idempotent după
eticheta sursei; seed generat din fișierele lui în
`server/src/neanes-seed.json`):
- Heruvic__Pringgos_glas_4.byztex — 356 note, 23 martirii;
- Anastasimatar__lucrari.byztex — 6.890 note, împărțit pe 10 lucrări
  la cheile de glas;
- Colind_Asta-i_ziua_lui_Hristos_Preabunul.byz — 281 note
  (.byz = arhivă ZIP cu .byzx înăuntru).
Total: 7.527 note reale. Poarta de încărcare, importul web și
folderul local `neanes/` acceptă .byz, .byzx și .byztex. Analiza
(gorgon sus/jos, digorgon/trigorgon, klasma, silabe/melisme,
martirii) intră în memoria activă a subagenților Sintaxă, Paletă
contextuală, Gorgon/klasma, Martirii și Text, cu sursa fișierului.

Alte 4 fișiere Neanes (.byz) încărcate de Stefan și adăugate în
seed-ul de import: Axion glas 2 Theodosopoulos (214 note), Axion
Petrou Filanthides (263), Heruvic Pringgos glas 3 (416), Heruvic
glas 2 Pringgos (394). Total material Neanes real: 8.814 note în
7 fișiere, importate ca 16 documente editabile (Anastasimatarul pe
10 lucrări), cu analiza în memoria activă și progresul în
Dezvoltator.

## 26 decembrie 2026 — antrenare pe cântările liturgice (812 p.), pe loturi

**Cererea lui Stefan**: „Cere să se antreneze pe documentul cu cântările liturgice.”
**Sursa**: `~/workspace/psaltic-corpus/cantari-liturgice/` — maparea fonturilor
BZ/MK (`mapare-fonturi-bz-mk.json`: sigur 54,22%, probabil 45,77% din caractere;
încrederea e pondere, nu filtru), exemplele extrase (`exemple-sintaxa.jsonl`
82.066, `exemple-cadente.jsonl` 9.437, `exemple-martirii.jsonl` 16.254,
`exemple-silaba-neuma.jsonl` 99.600, `exemple-formatare.jsonl` 7.191) și
`RAPORT-ANALIZA-PROGRES.md` (763 pagini cu partitură, set-test = paginile
%10==0, 76 de pagini, neatins la antrenare).
**Processing**: `scripts/aggregate-liturgy.py` (reproductibil, verifică
totalurile raportului) agregă exemplele în `server/src/liturgy-data.json`
(~156 KB): 17 loturi de câte 50 de pagini, per domeniu (sintaxă, cadențe,
martirii, text, formatare) numărători antrenare/test-exclus, sigur/probabil,
pondere (sigur=1, probabil=0,5), tiparele frecvente cu pagina sursă și scorul
cumulat măsurat pe setul-test (sintaxă: predicție top-3 trigramă pe baza
cantitativă, final 73,53%; cadențe/martirii/text: acoperirea tiparelor de
test; formatare: rânduri de test cu dx median în ±20% din mediana importată —
scade spre final, spațierea cărții se schimbă, măsurat, nu ascuns).
193.380 exemple de antrenare, 21.168 de test excluse. La fiecare ciclu de
30 de minute (`runTrainingCycle`, programarea existentă
`kratima-antrenare-subagenti`) se importă lotul următor în memoria activă
(`agent_memory`, kind `exemplu_liturgic` + marker `lot_liturgic`, idempotent
prin hash/marker), cu pagina sursă; antologia iese din coada de citire PDF
(exemplele extrase o înlocuiesc). Acțiune nouă `importLiturgyBatch` (buton în
Dezvoltator + post-submit o dată, primul lot); importul manual JSONL înțelege
schema reală a extracției și exclude setul-test. Dezvoltator arată pagini
procesate/812, loturi, exemple pe subagent și scor înainte/după măsurat pe
test; fața rămâne minimalistă, fără schimbări.

## 26 decembrie 2026 — paletă și predicție după scrierea măsurată a lui Stefan

**Sursa**: măsurătoarea din brief-ul ciclului orar, pe cele 7 fișiere Neanes
ale lui Stefan (8.814 note): rândul prioritar al paletei (apostrofos 28,6%,
ison 18,5%, oligon 14,9%, yporroi, oligon+kentima jos, kentimata,
oligon+kentimata, petasti, elafron alergător, elafron = 82,5%), repetarea
aceleiași neume (17,1% din tranziții; apostrofos→apostrofos de 743 de ori),
tabelul bigramă top-3 (validare pe fișier scos din antrenare: 57,2%) și
ordinea contextuală a semnelor temporale/auxiliare. Numele camelCase din
măsurătoare sunt traduse în numele canonice Kratima în
`client/src/syntaxSuggest.ts` (`MEASURED_NEXT`); rândurile
oligonKentimataBelow/kentemata cad pe aceleași glife canonice ca
oligonKentimataAbove/kentimata. Gorgon implicit sus, pe kentimata jos
(71 jos / 2 sus în fișiere), sub oligon doar fără sprijin dedesubt.

## 26 decembrie 2026 — antrenare simultană, automată, curentă; citire și copie; patru familii

**Cererea lui Stefan**: „Incearca sa faci antrenarea simultana si fara
acordul meu, dar curenta.” Precizare ulterioară: „Datele vor servi la
capacitatea de a citi și genera copia partiturii.” Ordinea lui rămâne:
eficiența scrierii întâi; scrierea după imagini serios după antrenament,
dar datele se pregătesc acum pentru citire (imagine/PDF → structură) și
generarea copiei editabile randate funcțional.

**Programare existentă, fără duplicat**: `kratima-antrenare-subagenti`,
la 30 de minute, acțiune silențioasă `runTrainingCycle`
(`{maxPages: 4, trigger: "programat"}`, Europe/Bucharest). Niciun buton
de aprobare/import manual în față sau în Dezvoltator; fața rămâne
partitură + paletă + chat.

**Opt piste simultane** în `server/src/training.ts`: Sintaxă, Cadențe,
Martirii, Text, Formatare, Teorie, Neanes, Citire și copie. Candidații
se pregătesc și se evaluează împreună (`Promise.allSettled`); commitul
în SQLite e controlat candidat cu candidat, ca să nu existe conflicte
sau duplicate. O pistă ținută/în eroare nu le blochează pe celelalte.
Ciclurile suprapuse se serializează printr-un lock de modul și rulează
apoi pe datele curente.

**Cântări liturgice pe domenii**: marker vechi `lot_liturgic` plus
markere noi `lot_liturgic_domeniu`, câte unul pentru sintaxă, cadențe,
martirii, text și formatare. Toate domeniile avansează în același ciclu;
dacă scorul unui domeniu pe setul-test neatins ar scădea, doar domeniul
acela e ținut, celelalte continuă. Documentele/evenimentele curente se
analizează deterministic în același ciclu; lecțiile noi apar doar când
starea măsurată se schimbă.

**Teorie**: toate sursele de teorie cu fișier/blob avansează în același
ciclu, în paralel; `maxPages` înseamnă pagini per sursă. Sursele fără
fișier sunt raportate cinstit. Scorul subagentului de contradicții =
procentul semnalărilor complete (citare + ce contrazic), nu penalizare
pentru găsirea diferențelor reale. Scorul Teorie înainte/după folosește
aceeași metrică; sincronizarea lecțiilor existente e ținută dacă ar
scădea scorul.

**Citire și copie**: tabel nou `reading_pairs`
(`drizzle/0008_perechi_citire_imagine_structura.sql`). La transcriere se
salvează toate paginile sursă ca blob-uri și predicția înghețată
(structura generată înainte de corecțiile lui Stefan). Fiecare a cincea
pereche e `test`, restul `train`; documentele test sunt excluse din
pistele de documente, memoria Neanes, modelul de sintaxă și evaluarea
subagenților. Scorul test, doar pe perechi test verificate cu predicție
înghețată: neume corecte %, martirii %, silabe %, total ponderat, cu
numărători brute; plus completitudinea structurii verificate pentru
randare. Fără pereche măsurabilă, Dezvoltator arată „nemăsurat”, fără
cifre inventate. Documentele vechi transcrise fără pereche se completează
ca legacy, fără acuratețe inventată.

**Patru familii importate automat la următorul ciclu, fără acord**,
prin generator reproductibil `scripts/generate-family-import.py`, care
citește doar corpusul local, verifică totalurile din manifeste și scrie
`server/src/family-import-data.json` plus corpurile SVG împărțite în
`server/src/family-svg-data-{1..4}.json` (versiune
`2026-12-26-familii-v2`). Surse locale:
- Theoreticon Mega (Hrisant din Madytos, Trieste 1832):
  `~/workspace/psaltic-corpus/theoreticon-mega/articole-svg/manifest.json`
  — 71 SVG acoperă 70/70 unități ilustrate, 62 articole + 3 indexuri;
  `il-057` parțial, eșantion 7/24 pagini.
- Konstantinou I:
  `~/workspace/psaltic-corpus/carti-teorie/articole-svg/konstantinou/manifest-partial.json`
  — 260/404 pagini citite vizual detaliat, 404/404 inventariate pe
  planșe de contact, 209 reguli, 37 SVG, 68/195 blocuri grafice,
  24 articole, 22 contradicții. Restul nu e declarat complet.
- Ionașcu:
  `~/workspace/psaltic-corpus/carti-teorie/articole-svg/ionascu/manifest-partial.json`
  — 48 SVG acoperă schematic 59/59 unități, 136 reguli/lecții/termeni,
  22 articole + index, 15 contradicții. Acoperirea exercițiilor e
  structurală/schematică, nu transcriere neumă cu neumă; glosarul e
  eșantionat, nu integral.
- Cântări liturgice · Neanes:
  `~/workspace/psaltic-corpus/cantari-liturgice/MANIFEST-IMPORT-KRATIMA.md`
  — 305 intrări BZ/MK traduse în vocabular Neanes, bază cantitativă
  35 → 21, martirii cu notă identificată la 5.741/5.959 coloane
  (96,3%, 339 deduse și marcate), exemple regenerate reprezentate prin
  tipare ponderate: 176.093 train, 19.254 test excluse. Fthora: familia
  e sigură, nota exactă e probabilistică (încredere ponderată 0,52) și
  nu e tratată ca adevăr. Scor set-test: bază Neanes top-3 72,02% față
  de baza veche 73,52%; token Neanes 58,68% față de 58,85%. De aceea
  vocabularul/exemplele intră paralel pentru citire/copie și transfer
  spre datele Neanes ale lui Stefan, fără a înlocui modelul vechi cât
  scorul pe acest corpus e mai mic.

**Import**: pregătirea celor patru familii e simultană; commitul e
controlat. Articolele intră ca articole vii cu jurnal
`import_familie_automat`, regulile/contradicțiile ca lecții cu sursă și
pagină, memoriile active grupate pe subagenți, SVG-urile ca blob-uri
deterministe `family-svg/<familie>/<stem>.svg`. Idempotent pe versiune:
la ciclul următor familiile sunt `la_zi`, fără duplicate. SVG-urile mari
au rasterul încorporat redus la max. 1600 px, patru niveluri de gri
adaptive față de fundalul local, WebP lossless în SVG; vectorul rămâne
neatins, fără scripturi/referințe externe. Total SVG: 38.935.441 octeți
originali → 5.296.150 optimizați, împărțiți în patru fișiere JSON.
Figurine arată SVG-urile din blob-uri, cu sursa/pagina/explicația,
încărcare lazy și afișare treptată (24 + „Arată mai multe”).

**Dezvoltator**: opt piste cu status/progres/scor înainte→după, patru
familii cu progres/scor/subagenți, card Citire și copie, domenii
liturgice cu lot/scor/ținut, progres și memorii de familie pe fiecare
dintre cei 32 de subagenți. Nicio sursă web externă nouă; datele de
familie provin din manifestele locale de mai sus. Commitul automat la
rezultat verificat rămâne fluxul agentului principal; acest build nu
revendică un SHA.

### Setul imagine→structură pentru citire/generare copie

**Sursa locală**: `~/workspace/kratima-antrenare/citire-generare/`
(`perechi.jsonl`, `RAPORT.md`, scripturi reproductibile). 1.465 perechi:
827 originale + 638 augmentate realist (foto-oblic, foto-lumina, scan,
taiata). Imaginile (~520 MB) rămân local; manifestul/scripturile/raportul
sunt pentru commitul automat al agentului principal.

- Neanes Stefan: 64 pagini, 8.814 note exacte, încredere 1,0; split pe
  lucrări, nu pe pagini (antrenare 48 pagini/7.153 note, test 16
  pagini/1.661 note). Pagina-scan `axion-glas-2-theodosopoulos-p03`
  (`note_pagina: 0`) și cele 4 augmentări ale ei sunt excluse:
  1.460 perechi utilizabile, 1.233 antrenare / 227 test.
- Cântări liturgice: 763 pagini cu partitură, încredere medie 0,771 ca
  pondere, nu filtru; test = pagini %10==0 (76 pagini), antrenare 687.
  Fthorele doar pe familie; tokenii compuși cer mapare spre Neanes la
  generare; augmentările de test evaluează imagini degradate, nu antrenează.

**Integrare**: `scripts/generate-reading-dataset.py` agregă manifestul în
`server/src/reading-dataset-data.json` (versiune
`2026-12-26-citire-generare-v1`): inventar, split, lucrări, augmentări,
metrici structură antrenare/test. Ciclul simultan importă setul automat,
fără aprobare, idempotent pe versiune, în paralel cu cele patru familii;
lecțiile/memoriile active conțin doar inventarul și agregatele de
antrenare — conținutul de test dă doar numărători/scoruri.

**Scor test în Dezvoltator**: acoperirea structurii verificabile pentru
copia randabilă, pe originale de test — neume 80,5%
(8.860,3/11.012, liturgicul ponderat cu încrederea), martirii 93,0%
(666/716), silabe 80,0% (8.243/10.298), total 80,7%, copie randabilă
Neanes 96,0% (3.282/3.420). Nu e acuratețea modelului de citire; aceea
rămâne măsurată separat, din predicții înghețate comparate cu copii
verificate de Stefan, și e etichetată distinct (`scoreKind`).

## Spațiere sub 0 mm și glas din conținut (26 dec 2026, cererea lui Stefan)

- Spațierea laterală standard între neume e **−0,75 mm** (sub 0, strânsă
  ca în Neanes), înlocuind vechiul standard de 2 mm impus peste tot.
  Reglabilă din cursor (−2…+4 mm, alegerea explicită se păstrează prin
  `gapChosen`), uniform ecran/tipar/.byzx: la import/export Neanes
  spațierea se convertește cu compensarea căsuței Kratima
  (`NEANES_SPACING_OFFSET_MM` 1,25; fișierul Heruvic glas 2 are
  `neumeDefaultSpacing` 0,96 px = 0,25 mm → −1 mm între căsuțe).
  Justify cu plafon de întindere (+1,1 mm/spațiu) și shrink
  (0,3 mm/spațiu), ca rândurile să nu se împrăștie. Paginație măsurată
  prin simularea împachetării: Heruvic glas 2 4→3 pagini, Axion
  Filanthides 3→2, Heruvic glas 3 rămâne 4, Axion glas 2 rămâne 2.
- Glasul se derivează din conținut (`deriveModeVariantId`): șablonul
  martiriei inițiale din fișier (templateId 200 = glas 2), semnul de
  glas, scara + nota, apoi ftoralele cromatice dominante — nu din
  titlu, nu prestabilita glas 1. Importul păstrează templateId,
  ModeSign, fthora de deasupra notei și ftoralele martiriilor
  (pierdute înainte: la Heruvicul glas 2, 5 ftorale pe martirii).
  Martiria inițială fără rădăcină primește rădăcina glasului
  (glas 2: cromatică moale Di, nu alfa diatonic) și fthora ei
  (moale Di). Fthoralele tari de Di din Heruvic sunt modulații de
  glas 6 scrise în partitură și rămân ca atare; etichetele din paletă
  spun acum glasul (moale Di = glas 2, tare Di/Pa = glas 6).
  `importNeanesSeed` repară metadatele lipsă în documentele deja
  importate, doar câmpuri absente, fără să atingă neumele.
- Paletă: buton compact „Martirie” mereu vizibil în antet
  (echivalent Y, pe sunetul calculat) și auxiliarul contextual
  ordonat după probabilitate pentru neuma tocmai scrisă, măsurat pe
  fișierele lui Stefan (791 note, 9,0%, cu ≥2 auxiliare; ison +
  klasma sus 206, apostrofos + gorgon sus 136) — aceleași 10 semne,
  doar ordinea, fără aglomerare în față. Paritate în copia locală.

## Fthore generale + agent Administrator (26 decembrie 2026)

- Glifele fthorelor generale verificate în cmap-ul fontului încorporat
  `client/src/assets/Neanes.otf` (fontTools): yfesisGenikiAbove U+E204 /
  yfesisGenikiBelow U+E205, diesisGenikiAbove U+E1F4 / diesisGenikiBelow
  U+E1F5 (dedesubt = +1, nu +0x30 ca fthorele E19x→E1Cx). Numele .byzx
  Neanes: `YfesisGeniki_Top/_Bottom`, `DiesisGeniki_Top/_Bottom`;
  `YfesisGeniki_Top` apare deja într-un fișier Neanes al lui Stefan din
  `server/src/neanes-seed.json`. Tastatura T+[/T+] din documentația
  oficială Neanes (Neume Keyboard, Fthoras), citată în cererea ciclului.
- Agentul Administrator: coada de propuneri de cod stă în `agent_memory`
  (agent `administrator-cod`, fără migrare); execuția pe ramură cu teste,
  măsurare și commit după verificare o face ciclul orar
  `kratima-lucru-orar` (actualizat), antrenarea ciclurile de 30 de minute
  `kratima-antrenare-subagenti`, iar modelul local Qwen pipeline-ul de
  noapte `kratima-qwen-noapte`. PDF-ul se generează client-side pe canvas
  (200 dpi) din paginația curentă, fără sursă externă.

## Numere de măsură + curriculum programare + acordul creatorului (26 decembrie 2026)

- Numerele de măsură verificate în documentația oficială Neanes
  (https://neanes.github.io/neanes/guide/writing-music.html — controlul
  Measure Number lângă bară, deasupra muzicii, aceeași alegere îl scoate;
  https://neanes.github.io/neanes/guide/keyboard.html — Measure Numbers
  2–8 pe tastele 2–8) și în sursa oficială github.com/neanes/neanes
  (citită ca text): enum `MeasureNumber` Two…Twelve, câmpul .byzx
  `measureNumber` pe Note + `measureNumberOffsetX/Y`; tastatura actuală
  are și 9 (Digit9) și 10/11/12 (Digit1 ciclat) — implementat ca în
  sursă, nu doar 2–8 ca în documentație. Glifele din cmap-ul fontului
  încorporat (fontTools): measureNumber2–8 = U+E220–U+E226, avans zero,
  cerneală x ±0,10em, y 0,65–0,96em; 9–12 fără glifă → text, cum face
  Neanes actual (beat numbers sunt text). Niciun număr de măsură în
  fișierele .byzx ale lui Stefan din seed (verificat) — importul păstrează
  valorile cunoscute și brute necunoscute, editabile în Properties.
- Curriculum de programare pentru modelul local (cererea lui Stefan):
  10 limbaje în `server/src/codeCurriculum.ts`, concepte + exemplu din
  codul Kratima + exerciții cu evaluare deterministă măsurată per limbaj;
  lecțiile subsetului de noapte (2 limbaje/noapte, rotație) intră prin
  ciclul de antrenare în `agent_memory` (agent `programare-model-local`),
  de unde călătoresc în copia locală `invatare/memorie-activa/`.
- Acces controlat la cod: propunerile (model local / Stefan din chat, cu
  contextul selecției/partiturii) stau în coada Administratorului cu
  diff, teste, scor înainte/după; aplicarea cere acordul creatorului
  verificat (`ctx.viewer.isOwner`, Aprobă/Respinge în Dezvoltator);
  aprobat → raport de aprobare + commit automat cu SHA înregistrat de
  ciclul orar în librăria de patch-uri (`getPatchLibrary`, vizibilă în
  Dezvoltator, răspuns în chat la „rezultat cod”); respins → lecție în
  memoria activă. Mașina de stări nu permite ocolirea acordului.

## Poziționarea caracterelor pe ancore + scor poziții corecte (26 decembrie 2026)

- Defectul semnalat de Stefan: caracterele compuse dezorganizate, deci
  modelul nu se poate antrena pe imagini să poziționeze corect. Cauza
  măsurată: semnele ajutătoare erau puse la procente inventate din
  lățimea celulei (gorgon/klasma la 50–64%, fthora la 24/50%, rădăcina
  martiriei la 70% fără deplasare verticală, indicatorul de ison ridicat
  arbitrar 0,34em), iar lățimea estimată pentru paginație/justify nu era
  lățimea CSS reală (martiria socotită 0,85em, randată 1,15em).
- Repararea: fiecare parte a grupului stă pe ancora GPOS a fontului
  Neanes încorporat pentru baza respectivă. Tabela
  `client/src/neumeAnchors.ts` e generată reproductibil de
  `scripts/generate-neume-anchors.py` din
  `client/src/assets/Neanes.otf` (ancore MarkBasePos + limite de
  cerneală, fontTools); niciun cod Neanes copiat. Formula de deplasare
  (ancora bazei − ancora semnului) e cea a fontului; comportamentul a
  fost verificat și în documentația/sursa oficială Neanes citită la
  26 decembrie 2026 (https://neanes.github.io/neanes/guide/page-layout.html,
  https://neanes.github.io/neanes/guide/writing-music.html,
  https://raw.githubusercontent.com/neanes/neanes/master/src/services/FontService.ts).
- Aceeași așezare în editorul web, PDF și editorul offline local;
  lățimea celulei = avans + rezerva de cerneală a părților, identică în
  paginație, justify (plafon +1,4 mm, capete de rând alese împreună) și
  randare. Spațierea standard rămâne −0,75 mm.
- Setul de poziționare măsurat pe fișierele lui Stefan
  (`~/workspace/kratima-antrenare/pozitionare/`, agregat în
  `server/src/positioning-data.json`, afișat în Dezvoltator): 9.271
  grupuri (7.517 antrenare / 1.754 test), 5.634 negative de
  dezorganizare, 17.845 părți, 7.616 grupuri cu coordonate x/lățime;
  baseline poziții corecte pe test 92,04% (3.831 părți), grupuri
  integral corecte 83,98%; slabe fthora 57,14%, accidentale 52,31%.
  Gorgon deasupra 67,26%, dedesubt 12,68%, regula lui Stefan acoperă
  95,23% — poziția scrisă în fișier se păstrează, nu se răsturnă.
  Spațierea reală dintre glife: mediana 1,15 mm, niciodată negativă;
  −0,75 mm compensează marginile interne ale glifelor. Scorul modelului
  pe imagini rămâne nemăsurat până la o predicție pe test verificată.

## Octava martiriei completă ca în Neanes (26 decembrie 2026, ciclu orar)

- Sursa regulilor: documentația oficială Neanes, ghidul de tastatură
  (https://neanes.github.io/neanes/guide/keyboard.html), citită din
  copia locală la 26 decembrie 2026: C+J Ni, C+K Pa, C+L Vu, C+; Ga,
  C+' Di, C+U Ke, C+I Zo înalt, C+O Ni înalt, C+P Pa înalt, C+[ Vu
  înalt, C+] Ga înalt, C+7 Di înalt, C+8 Ke înalt, C+N Zo, C+M Ke jos,
  C+, Di jos, C+. Ga jos, C+/ Vu jos; C+Y aliniere la dreapta, C+H
  auto-calculat, Shift la tasta notei = martirie aliniată la dreapta,
  Y = martirie auto-calculată. Numele de câmpuri/enumuri ale formatului
  (.byzx: note/rootSign/alignRight/auto/quantitativeNeume, ScaleNote
  ZoLow…KeHigh cu Pa=0, Zo=−2, ZoHigh=5) au fost verificate în copia
  locală Neanes; niciun cod Neanes copiat (GPL-3.0), cod Kratima propriu.
- Glifele sunt cele reale din fontul încorporat
  `client/src/assets/Neanes.otf` (cmap/hmtx/GPOS verificate cu
  fontTools): note joase E130–E136, de bază E137–E13D, înalte
  E13E–E144 (avans +0,148em), rădăcini Below E150–E15B și Above
  E170–E17B pentru notele joase; ancorele regenerate reproductibil cu
  `scripts/generate-neume-anchors.py` (107 baze, 7.653 ancore).
- Măsurat read-only pe documentele curente (19 documente, fără a atinge
  neumele scrise): 24 de martirii înalte (22 High explicit + Pa′/Ni′),
  0 joase; înainte randau greșit cu fallback Pa, acum cu glifa și
  rădăcina octavei. Verificarea martiriilor compară exact octava
  scrisă (Ni înalt ≠ Ni), martiria de bază pe clasă: 0 sugestii galbene
  adăugate pe documentele curente față de verificarea pe clasă
  (468 verificări, aceleași 314 neconcordanțe preexistente de
  transcriere, vizibile doar în fereastra de sugestii).
- Importul .byzx/.byztex nu mai pierde High/Low (nici la martiria
  inițială); valorile brute necunoscute se păstrează și se editează în
  Properties, ca numerele de măsură. Dus-întors .byzx testat
  determinist (Ni înalt, Vu jos aliniat cu neumă atașată, auto,
  necunoscut, Di înalt) + import .byztex cu octavă.
- Familia gorgon punctat (27 decembrie 2026): tastatura G+ și numele
  stocate urmează documentația Neanes (docs/guide/keyboard.md) și
  enumul GorgonNeume (src/models/Neumes.ts) din copia locală Neanes:
  G+J/K gorgon punct stânga/dreapta, G+L/;/ '/U digorgon + punctate,
  G+I/O/P/[ trigorgon + punctate, G+N Argon, G+M Hemiolion, G+,
  Diargon. Glifele E0F2–E0FE verificate în cmap-ul fontului
  încorporat Neanes.otf (toate prezente, avans 0, ancore GPOS deja în
  neumeAnchors.ts). Valorile vechi DiArgon/TriArgon se randează ca
  Hemiolion/Diargon fără rescrierea documentelor; la export .byzx ies
  numele Neanes; punctatele, Secondary și necunoscutele trec identice
  la dus-întors .byzx și la import .byztex (camelCase). Niciun cod
  Neanes copiat.

## 28 decembrie 2026 — identitatea kentemata + compusele oligon/ipsili

**Sursa**: copia locală Neanes (`docs/guide/keyboard.md`,
`src/models/Neumes.ts`, `src/models/NeumeValues.ts`,
`src/services/NeumeMappingService.ts`), verificată în cod, fără cod
copiat (Neanes e GPL-3.0).

- `OligonPlusKentemata` = oligonKentimataAbove, E083, forma de sus
  (R+K); `KentemataPlusOligon` = oligonKentimataBelow, E082, forma
  de jos (Shift+R+K). Înainte glifele/etichetele/importul .byztex
  erau inversate, iar varianta inventată `OligonPlusKentemataBelow`
  se exporta ca `OligonPlusKentemata` cu `kratimaQ` separat — retrasă
  (alias de citire → `KentemataPlusOligon`). Avansurile urmează
  glifa (E083 = 1,465em, E082 = 1,515em): lățimea totală măsurată
  pe cele 16 documente seed e identică înainte/după, deci
  paginația verificată nu se mișcă.
- Migrarea documentelor stocate o singură dată la încărcare, cu
  marcajul `qIdentityVersion: 2` în setările paginii: schimbul celor
  două nume + below → `KentemataPlusOligon` păstrează forma
  desenată. Importurile noi .byzx/.byztex poartă marcajul și nu se
  întorc a doua oară (testat separat pe document vechi și pe .byzx
  nou, inclusiv exportul vechi cu `kratimaQ`).
- Oligonul de sprijin: Shift+F+J/N/M/,/. = E010/E011/E013/E014/E015,
  Shift+D+/ = E012 (înainte tastele dădeau compusele cu kentemata).
  Ipsili+kentima: I = Horizontal E007, O = Vertical E008,
  Shift+I/O = petasti Horizontal E046 / Vertical E047. R+L =
  `OligonKentimaMiddleKentimata` E085, R+' =
  `OligonPlusKentemataPlusHypsiliRight` E086, R+U =
  `OligonPlusKentemataPlusHypsiliLeft` E087. Exportul .byzx scrie
  doar enum-ul Neanes; importul acceptă numele inventate vechi ca
  alias. Aceeași tastatură și migrare în editorul local Windows
  (`localWorkspace.ts`), copia regenerată cu
  `scripts/generate-source-snapshot.py`.
- Intervale ca NeumeValues: ambele forme kentemata 2 (înainte
  forma de jos avea 1). Glasul derivat din conținut neschimbat pe
  cele 16 documente (Heruvic glas 2 rămâne glas2-soft cu
  modulațiile tari de Di). Sugestii galbene (verifyScoreTheory) pe
  documentele seed: 748 → 711 total; două documente cresc cu câte
  1 avertisment de martirie din intervalul corectat (socoteală
  orientativă, ftoralele schimbă scara) — raportat, nu ascuns.
- Măsurat: tastatura 15 combinații verificate (nume + codepoint),
  înainte 13 nume greșite + cele 2 kentemata cu glifa inversată,
  după 0 greșite. Dus-întors pe cele 7 fișiere ale lui Stefan
  (8.814 note): import → export .byzx → reimport, multiset-ul
  `quantitativeNeume` identic cu sursa la fișierele .byz și identic
  import/export la .byztex. Butonul prioritar își păstrează locul,
  glifa E083 și procentul 2,8%, devine `OligonPlusKentemata`;
  tranzițiile syntaxSuggest remapate mecanic. Ancorele GPOS
  regenerate (`scripts/generate-neume-anchors.py`, 112 baze).

## Ciclu 28 decembrie 2026, 12:02 — variantele cu Shift ale categoriilor X și V

- Sursa: copia locală a sursei Neanes (`~/workspace/axion-stanitsas/tools/neanes-src/`):
  `docs/guide/keyboard.md` (Tempo Above a Martyria; Psifiston slanted
  Shift+V+K; Connecting Heteron long Shift+V+M),
  `src/models/Neumes.ts` (enum `TempoSign` cu variantele `*Above`;
  `VocalExpressionNeume.PsifistonSlanted`, `HeteronConnectingLong`),
  `src/services/NeumeKeyboard.ts` (`initMartyriaTempoKeyboardMap`),
  `src/models/Element.ts` (`MartyriaElement.tempoLeft/tempo/tempoRight`,
  mutual exclusive la scriere) și `src/services/NeumeMappingService.ts`
  (enum ↔ nume SBMuFL, ex. `QuickAbove` ↔ `agogiGorgiAbove`).
- Fontul înglobat `client/src/assets/Neanes.otf` verificat direct
  (fontTools, 28 decembrie 2026): U+F006 `psifiston.salt01` și
  U+F007 `heteronConnecting.salt01` au glife reale distincte de
  U+E0A1/U+E0A6; U+E128–U+E12F `agogi*Above` au glife reale, avans 0.
  Ancorele GPOS regenerate cu cele 10 semne (112 baze, 8.381 ancore).
- Măsurat înainte în cele 7 fișiere Neanes ale lui Stefan (8.814
  note): 9 martirii cu `tempo` în forma veche (`agogiGorgiAbove` ×3,
  `agogiGorgoteriAbove` ×4, `agogiMesiAbove` ×1, `agogiMetriaAbove`
  ×1) și 1 `vocalExpression: "psifiston.salt01"`; seed-ul curent nu
  le mai conținea (pierdute la importul vechi), deci recuperarea se
  face la importul fidel al formelor sursă, fără rescrierea
  documentelor existente. Dus-întors `.byzx`/`.byztex` identic pe
  cele 10 variante; pe cele 16 documente seed (8.814 note, 457
  martirii) dus-întorsul păstrează notele/martiriile, cu o singură
  diferență preexistentă de canonizare (gorgon `DiArgon` →
  `Hemiolion`, 1 element, neatinsă de acest ciclu). Sugestii galbene
  (aceeași metodă relativă, fără preseturi/glosar/fraze): 1.097
  înainte → 1.097 după; cu cele 10 variante injectate pe elemente
  valide, niciun semnal fals nou.

## Ciclu 28 decembrie 2026, 23:25 — familia barelor de măsură, ciclul Neanes

- Sursa: copia locală a sursei Neanes
  (`~/workspace/axion-stanitsas/tools/neanes-src/`):
  `docs/guide/keyboard.md` „Bars/Bar Types”,
  `docs/guide/writing-music.md` „Add barlines”,
  `src/services/NeumeKeyboard.ts` `initMeasureBarKeyboardMap`
  (W+J/K/L, Shift = scurtă), `src/services/BarEditing.ts`
  (`cycleBarType`: înainte → după → scoasă; `cycleBar`: Ctrl+B după
  → deasupra pe gazda cu punct de despărțire → scoasă;
  `toggleBarBefore`: Ctrl+Alt+B) și
  `src/models/NeumeReplacements.ts` `measureBarAboveNeumes`
  (Hyporoe, KentemataPlusOligon, OligonPlusHyporoePlusKentemata,
  OligonPlusRunningElaphronPlusKentemata, OligonPlusHyporoe,
  PetastiPlusHyporoe, PetastiPlusRunningElaphron, RunningElaphron).
  Cod Kratima propriu (`applyBarlineAction` în `client/src/neumes.ts`),
  pe modelul existent: element `barline` separat, cele 12 valori
  interne nemodificate, identitatea/glifele/importul/dus-întorsul
  `.byzx` neatinse; varianta `*Above` = element imediat înaintea
  gazdei, aceeași formă ca la import.
- Măsurat în cele 7 fișiere Neanes ale lui Stefan (din brief): 501
  bare, 25 Above scurte (barlineShortSingleAbove ×14,
  barlineShortDoubleAbove ×9, barlineShortTheseosAbove ×2; gazde
  martirie ×15, Hyporoe ×5, RunningElaphron ×4,
  KentemataPlusOligon ×1).
- Eficiență înainte → după: bara Above ~5 acțiuni (Properties
  dropdown + mutare) → 1 acord/clic; bara înainte imposibilă direct
  → 1 acord (W sau Ctrl+Alt+B); schimbarea tipului 3 clicuri → 1
  acord; scoaterea selecție+Delete → repetarea acordului; dublarea
  accidentală la apăsare repetată eliminată (ciclul mută/scoate).
- Verificat tehnic: teste unitare pe logica pură (ciclu, Above pe
  martirie și pe cele 8 neume cu punct de despărțire, alt tip,
  ambele părți, bară selectată, fără gazdă, Ctrl+B/Alt/Shift);
  dus-întors `.byzx` identic pe cele 12 variante; import `.byztex`
  păstrează cele 25 Above (14/9/2); probe în interfață (clic în
  rândul contextual înainte → după → scoasă, Ctrl+B, Ctrl+Alt+B);
  fără erori de consolă, fără overflow pe telefon. Randarea,
  oglinda PDF și copia locală foloseau deja cele 12 glife
  (E210–E21B), caseta îngustă separată pentru Above, neschimbate.
  Neconfirmat vizual de Stefan: rândul contextual în corpul paletei
  și senzația ciclului la scrierea reală.

## Edit 30 decembrie 2026 — sidebar de sarcini cu sheet-uri și dezvoltare autonomă

**Request**: Stefan: „Crează un sidebar unde să văd cum rezolvă sarcini cu sheet-uri în chat de cod și dezvoltare autonomă.” Precizare: bară laterală deschizibilă dintr-un singur buton, fără aglomerarea feței (partitură + paletă + chat rămân); lista sarcinilor din coada Administratorului/chatul de cod, fiecare cu sheet-ul ei (cererea, pașii de rezolvare în ordine, codul scris vizibil cu diff, testele și scorul, starea în așteptare/în lucru/testat/așteaptă acordul creatorului/aprobat/respins, commitul cu SHA când există); dezvoltarea autonomă Diez (antrenare, scoruri, librării, modelul fără bucle când e disponibil); Aprobă/Respinge cu acordul creatorului, vizibil în sidebar; pe telefon sidebar-ul se deschide peste, fără să acopere permanent partitura; date reale din coada/librăria existentă, starea goală cinstită.

**Processing**: componentă nouă `client/src/TaskSidebar.tsx`, deschisă din butonul „Sarcini” din bara de sus; sertar lateral din dreapta peste editor (fundal, X, Escape), file „Sarcini” și „Dezvoltare autonomă”. Sarcinile vin din coada reală `getCodeProposals` (extinsă cu `createdAt`, `decisionNote`, `decidedAt`, `report` din același payload al propunerii) + rezumatul `getPatchLibrary`; filtre după stare (așteaptă acordul/în lucru/încheiate), fiecare sarcină expandabilă în sheet: cererea + contextul din chat, cei 6 pași derivați din starea înregistrată (cerere → cod vizibil/diff → teste și scor → acordul creatorului → ramură/testare → commit cu SHA), diff colorat +/-/@@, teste/scor, SHA și raport când există. Aprobă/Respinge cu notă opțională doar pe sarcinile în așteptare, prin `decideCodeProposal` (creator verificat pe server). Sarcină nouă direct din sidebar prin `proposeCodePatch` (aceeași coadă ca „propune cod:” din chat). Fila autonomă: `getDiezStatus` (lecții, memorii, compuneri, scor de îngrijire, subagenți, surse, reguli, librării, lecții recente), pistele și scorurile din `getTraining`, curriculumul de programare din `getCodeCurriculum`. Modelul de gândire fără bucle: rezultatele raportate la 30 decembrie 2026 din rularea locală Kratima-model (`~/workspace/kratima-model/repo/RAPORT.md`: KD64 64 de octeți, 173.270 tensori de antrenare + 21.280 de test locali, 15 modele rulate, Diez Aciclic 91,46% toate părțile / 84,26% non-bază / 99,11% top-3 față de baseline 92,04%, 32/32 sarcini Python fără bucle rulate OK, clasificator de concept 67,5%, vizualizare neuroni/matrici; commitul în repo-ul public blocat 403, repo neselectat în instalarea GitHub) sunt afișate în fila autonomă ca raport datat, etichetat ca atare, nu ca măsurare live în Kratima. Snapshot-ul de cod regenerat, cu `TaskSidebar.tsx` în pachetul workspace-ului local.

## Edit 31 decembrie 2026 — neuronul live în sidebar

**Request**: Stefan: „Pune neuronul live în sidebar-ul Kratima”, după imaginea trimisă de el (neuron biologic vs artificial, valori x 1,29/−0,79/0,94/1,29/−0,94, w +0,85/−0,60/+0,70/+0,45/−0,50, b +0,20, z = 3,480 din termenii rotunjiți, ieșire 0,970). Precizare: în sidebar-ul „Sarcini și dezvoltare”, fila Dezvoltare autonomă; dendrite=intrări, sinapse=greutăți, corp celular=sumă ponderată, prag=sigmoid, axon cu mielină și terminale, puls animat cu viteză după rata de descărcare, spike-uri, curba sigmoid cu punctul curent, derivata σ′(z); glisoare x/w/b cu recalculare instant și pauză/pornire; legătură cinstită cu Diez Aciclic, fără prezentarea valorilor de demonstrație ca greutăți antrenate; doar în sidebar, fără overflow pe telefon.

**Processing**: componentă nouă `client/src/LiveNeuron.tsx`, prima secțiune din fila Dezvoltare autonomă a `TaskSidebar.tsx`. Demonstrația interactivă e etichetată ca atare (valorile din imagine; z exact din valorile afișate = 3,479, diferența față de 3,480 explicată ca rotunjire a termenilor în imagine). Instantaneul real Diez Aciclic: recalculat la 31 decembrie 2026 din `~/workspace/kratima-model/date-locale/diez-aciclic-greutati.npz` + `pozitionare-test.npy` (3.831 exemple) cu codarea din `repo/diez_aciclic.py` — greutățile reproduc exact 91,46% / top-3 99,11%; neuronul ascuns #25 din 96 (cel cu norma ieșirilor cea mai mare): 650 de intrări, bias +0,146, activare tanh medie −0,085, σ 0,808, ieșiri spre „dedesubt” −1,249 / „nespecificat” −0,595 / „dreapta-sus” +0,595 / „stânga-dedesubt” +0,483, cele mai mari greutăți de intrare +1,162/+0,842/+0,829/−0,797/+0,777. Afișat ca instantaneu raportat, nu live; precizat că Diez folosește tanh + softmax, nu sigmoidul demonstrației. Nicio dată nouă pe server.

## Edit 31 decembrie 2026 — Planșa Diez pentru simboluri de glas și semne temporale

**Request**: Stefan a aprobat în coada de propuneri de cod (propunerea 4822): „Planșa este nefuncțională în afară de sistemele bazice. Generează sistem de reglare și pentru simboluri glasuri și timporale.” Document deschis: „Axion glas 2 — Theodosopoulos”. Reglare pe Planșă pentru toate martiriile (inițiale/mediană/finală, ambele octave, șablon/fthora), fthore inclusiv generale și întreaga familie gorgon/temporală, fiecare variantă cu glifa ei distinctă; tragere liberă fără butoane sus/jos; presetare confirmată aplicabilă întregii partituri cu număr + Undo; exemplu de antrenare înainte/după în memoria activă Diez; aceeași așezare în partitură, PDF și copia locală; fața minimalistă neschimbată.

**Processing**: catalog Planșă extins și căutabil în tot catalogul (14 martirii inițiale cu șablon, 41 mediane/finale pe glasuri, 21 note de martirie ambele octave, 24 rădăcini, 36 fthore inclusiv generale și Ni înalt adăugat, 26 gorgon/argon inclusiv punctate/Secondary/hemiolion/diargon, 7 semne de timp, 28 agogi/tempo și simboluri de sine stătătoare). Ținte noi de deplasare `root`/`tempo`; cheie unică de gazdă (notă/martirie/martirie inițială cu șablon/simbol); semnul reglat ca semn în sine (gazda `*`) prinde varianta exactă pe orice purtătoare, presetarea exactă a purtătoarei câștigă; valori canonice la potrivire (DiArgon=Hemiolion, fthora/tempo vechi → enum Neanes), variantele distincte rămân distincte, fără fallback tăcut. Martiria inițială și simbolul respectă acum deplasările în randare; PDF-ul aplică toate deplasările (înainte le ignora); copia locală la fel, cu Planșa în snapshot-ul de sursă. Salvarea înregistrează înainte/după per parte. Nicio sursă externă nouă; datele sunt din codul și seed-ul existente.

**Măsurat (31 decembrie 2026, seed-ul celor 16 documente Neanes ale lui Stefan)**: martirii mediane/finale 457, inițiale 16, fthore 176 (162 pe neume + 14 pe martirii), familia gorgon 1.909 (digorgon punctat stânga 1: 53), semne de timp 1.215, simboluri agogi 40. Teste deterministe: glife distincte per variantă (Secondary împarte glifa prin design, identitate distinctă), aplicare pe seed (fthora moale Di dedesubt 5/5 în Axion glas 2, digorgon punctat 53/53, rădăcina Alpha 214, martiria inițială glas 2 1/1, șablon greșit 0), dus-întors `.byzx` identic pentru variantele reglate și pentru Axion întreg. Probă UI: Planșa deschisă pe telefon și desktop, catalogul și forma inițială glas 2 vizibile, fără overflow pe telefon; nodurile Planșei nu au putut fi adresate de probă pentru tragere/salvare din UI (salvarea verificată prin acțiune în sandbox). Neconfirmat vizual de Stefan: senzația tragerii, așezarea exactă în Axion glas 2, PDF-ul și copia locală pe dispozitivul lui.

## Edit 31 decembrie 2026 — semne secundare pe componente compuse

**Request**: ciclul orar Kratima — semnele secundare pe componenta a doua a compuselor se pierdeau tăcut la import (29 gorgon secundar + 1 fthora secundară în fișierele lui Stefan). Import verbatim (.byz/.byzx/.byztex), randare pe componentă la fel în partitură/PDF/copie locală, dus-întors `.byzx` identic fără aplatizare/dublare, scriere din paleta contextuală/tastatură pe componenta selectată dintr-o apăsare fără butoane noi în față, combinație nesuportată nu scrie nimic; audit măsurat înainte/după.

**Processing**: cauza era convertorul `.byztex`: căuta `secondaryGorgon`/`secondaryFthora`, dar exportul de layout Neanes scrie `gorgonSecondary`/`fthoraSecondary` (plus `fthoraTertiary`, `accidentalSecondary/Tertiary` și deplasările `*Offset`) — cele 26+1 din `.byztex` se pierdeau; cele 3 din `.byz` se păstrau deja. Convertor reparat (formele vechi rămân alias), harta gorgon comună primar/secundar cu variantele punctate Below/Above (repară și un `digorgonDottedLeftAbove` primar). Logică de componente ca în Neanes (sursa locală Neanes, reguli nu cod): 13 compuse cu componentă a doua, una cu a treia; gorgon doar secundar și nu pe iporoi, argon/hemiolion/diargon fără variantă secundară, fthora/diesis-yfesis cu sufix Secondary/Tertiary și nota cromatică implicită, excepția yfesis pe iporoi, klasma/vareia/psifiston etc. blocate pe componentă cu mesaj și fără scriere; schimbarea neumei scoate semnele orfane. Selector de componentă (principală/a doua/a treia, cu glifa componentei) doar în cutia contextuală, când compusa selectată are componentă; paleta contextuală, tastele G/H și acordurile G/T/E scriu pe componenta aleasă; copia locală la fel. Seed-ul a primit semnele recuperate prin reimport aliniat pe secvența notelor (silabe identice pe toate cele 7 fișiere); `importNeanesSeed` repară documentele existente completând doar câmpurile lipsă, fără atingerea neumelor scrise (post-submit o dată).

**Măsurat (31 decembrie 2026, cele 7 fișiere Neanes ale lui Stefan, 8.814 note)**: înainte importul păstra 3 gorgon secundar + 0 fthora secundară (seed 0+0); după: **29 gorgon secundar + 1 fthora secundară păstrate, 0 pierdute, 0 aplatizate** (Anastasimatar 17+1, Heruvic glas 4: 9, Axion glas 2: 1, Heruvic glas 2: 2; valori cu sufixul Secondary păstrat, fthora `FthoraHardChromaticDi_TopSecondary`). Dus-întors `.byzx` identic pe toate cele 7 fișiere (multiset egal, exportul scrie `secondaryGorgonNeume` o singură dată per semn, fără dublare la reimport). Teste deterministe pe matricea de scriere (pus/scos dintr-o apăsare, argon/klasma/gorgon terțiar/iporoi blocate fără scriere, fthora terțiară, yfesis iporoi ambele sensuri, orfani scoși la schimbarea neumei, `.byztex` complet cu deplasări). Repararea în sandbox: 7 documente completate, a doua rulare fără schimbări. Neconfirmat vizual de Stefan: așezarea exactă a semnelor secundare pe componentă în partitură/PDF/copia locală pe dispozitivul lui și senzația selectorului la scrierea reală.

## Edit 31 decembrie 2026 — scările de martirie Z (matrice completă)

**Request**: ciclul orar Kratima — cele cinci enarmonice aplatizate în
„Enharmonic” din tastatură (web) și lipsă în copia locală, rădăcina
nerecalculată din tastatură, lista Properties incompletă, SpathiGa
din fișier față de Spathi din tastatură.

**Surse**: documentația oficială Neanes,
https://neanes.github.io/neanes/guide/keyboard.html (secțiunea
Scales, citită 31 decembrie 2026: Z+J Diatonic, Z+K Soft Chromatic,
Z+L Hard Chromatic, Z+; Enharmonic from Ga, Z+' Enharmonic from High
Zo, Z+U Enharmonic from High Vou, Z+I Enharmonic from Vou, Z+O
Enharmonic from Zo, Z+P Zygos, Z+[ Spathi, Z+] Kliton) și sursa
Neanes locală (`~/workspace/axion-stanitsas/tools/neanes-src`):
enumul `Scale` din `src/models/Scales.ts` (Diatonic, SoftChromatic,
HardChromatic, EnharmonicGa, EnharmonicZo, EnharmonicZoHigh,
EnharmonicVou, EnharmonicVouHigh, Zygos, Spathi, SpathiGa, Kliton),
hărțile de rădăcină din `src/services/LayoutService.ts`
(diatonicRootSignMap + suprascrierile zygos/kliton/spathiKe/
spathiGa/enharmonicGa/Zo/ZoHigh/Vou/VouHigh RootSignMap, cromaticele
după paritate, Low sub Ke jos) și `NeumeKeyboard.ts`
(initMartyriaKeyboardMap). Cod Kratima propriu din reguli, nu cod
copiat. Nicio incertitudine de nume: toate cele 12 valori sunt din
enum; Spathi (de la Ke, Z+[) ≠ SpathiGa (de la Ga, doar din fișier).

**Processing**: `MARTYRIA_SCALES` (12 valori cu etichete românești +
acordul Z) și hărțile de rădăcină exacte în `client/src/modes.ts`
(corectează și vechea hartă EnharmonicGa, care suprascria Ga/Di/Ke
în loc de Ni/Pa/Vu ca în Neanes); variantele glas 3/varys poartă
acum scaleName EnharmonicGa/EnharmonicZo (înainte „Enharmonic”, care
se scria în martiriile inserate în copia locală). Tastatura web
(`neanesKeyboard.ts`): fiecare acord Z scrie scara lui distinctă,
Shift+Z+tastă nu scrie nimic; în App rădăcina se recalculează din
acord, ca în Properties, cu mesaj în română. Properties (web +
local): toate cele 12 valori cu etichete clare; valoarea brută
necunoscută rămâne opțiune vizibilă. Copia locală: cele 7 acorduri Z
lipsă adăugate, rădăcina recalculată din acord, Shift+Z blocat,
aceeași listă. Valoarea veche „Enharmonic”: nu se ghicește ancora —
rămâne vizibilă ca „valoare veche, de verificat”, rădăcina scrisă nu
mai cade pe diatonic la schimbarea notei/recalcularea auto, dus-întors
păstrat brut; alegerea ancorei din listă recalculează rădăcina.
Niciun buton permanent nou.

**Măsurat (31 decembrie 2026)**: seed-ul celor 7 fișiere Neanes ale
lui Stefan (16 documente, 8.814 note): scări scrise înainte
Diatonic ×66, SoftChromatic ×22, HardChromatic ×3, SpathiGa ×1
(Heruvic Pringgos glas 3, martirie pe Zo înalt, rădăcină Nana —
păstrată ca atare), „Enharmonic” vechi ×0. După dus-întors `.byzx`
pe toate documentele: toate valorile scrise păstrate, 0 aplatizate,
0 pierdute (totalurile cresc la 438/25/9/1 doar pentru că exportul
adaugă scara implicită martiriilor fără scară scrisă, comportament
preexistent). Teste deterministe: 11 acorduri Z distincte +
Shift+Z/Z+N fără scriere; rădăcini pe matricea scări × trepte
reprezentative (Zo, Ni, Pa, Vu, Ga, Di, Ke, Zo/Vu înalt, octave
joase) după hărțile Neanes; dus-întors `.byzx` și import `.byztex`
pentru fiecare dintre cele 12 scări (martirie + martirie inițială),
legacy păstrată brut. Eficiență: înainte 4 din 5 enarmonice erau
imposibile din tastatură (orice acord dădea aceeași valoare greșită,
fără rădăcină recalculată) și în copia locală lipseau 7 acorduri Z;
după, fiecare scară = 1 acord (Z ținut + tastă) cu rădăcina corectă,
fără clicuri în Properties. Auditat în documentele existente (copia sandbox a bazei, prin
`exportWorkspace`, 31 decembrie 2026): scări scrise Diatonic ×226,
SoftChromatic ×45, HardChromatic ×3, SpathiGa ×1, „Enharmonic”
vechi ×0 — nimic de migrat, nicio ghicire; dacă apare vreuna
(vreun document local), rămâne vizibilă de verificat, idempotent
la reîncărcare (nu se rescrie nimic automat).
Neconfirmat vizual de Stefan: martirie enarmonică scrisă cu Z+; și
Z+O pe dispozitivul lui, în partitură/PDF/copie locală.

## Edit 31 decembrie 2026 — martiria blocată în Planșă + distanța standard pe telefon

**Request**: „A ramas in Plansa blocata martiria de glas 2. Si randeaza la fiecare partitura o distanta standard care sa nu se mai altereze pe telefon.”

**Processing**: cauza blocajului — apucând semnul mare al formei, tragerea mișca doar deplasarea părții „base”, forma rămânea pe loc; acum semnul mare e mânerul formei (trage liber), părțile mici se trag pe ancoră, captura pointerului se pune pe suprafața planșei, forma rămâne întreagă în planșă la orice lățime, prima deschidere pornește cu martiria inițială a glasului partiturii (nu glas 2 fix), iar rânduirea se amintește per partitură (localStorage) — forma ștearsă rămâne ștearsă. Distanța: fiecare partitură fără alegere explicită a lui Stefan se randează cu standardul −0,75 mm (spațierea din fișier nu mai dă alte distanțe per partitură; alegerea din cursor/Planșă rămâne respectată); randarea distanței e în em de neumă (effectiveGapMm/emMm, ca paginația și PDF-ul), nu procent din coloană, iar corecția fixă de −1px pe spațiu de pe telefon a fost scoasă — ea aproape dubla distanța standard la lățime de telefon. Nicio sursă externă nouă.
