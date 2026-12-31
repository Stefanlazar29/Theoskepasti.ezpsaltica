// Workspace local de dezvoltare: pachetul descărcabil pentru desktopul
// Windows al lui Stefan. Lucrul principal e LOCAL, iar actualizările
// intră prin PIPELINE DIN WORKSPACE (decizia lui Stefan, 25 dec 2026).
// Se generează în browser, din datele reale ale aplicației (acțiunea
// exportWorkspace), ca un .zip cu:
//   - index.html: editor psaltic offline, autonom (fonturi + neume +
//     datele lui încorporate), cu salvare automată în browser și
//     export/import date.json + .byzx; tabul „Actualizări” arată
//     versiunea, istoricul, evaluarea și revenirea;
//   - DESCHIDE-KRATIMA.bat: dublu-click deschide editorul, preia
//     actualizările din workspace (fișiere editabile) fără reinstalare
//     și pornește singur motorul AI inclus;
//   - ACTUALIZEAZA-KRATIMA.bat: pipeline-ul complet — citește
//     documente-noi/, le analizează cu modelul local (llama.cpp,
//     motor inclus) + administratorul fidel Theoreticon, propune căsuțele
//     spre verificarea lui Stefan, corecțiile confirmate intră în
//     invatare/ ca exemple etichetate, evaluează obiectiv pe test/
//     (set verificat de Stefan, neatins la învățare) și scrie
//     raportul în rapoarte/; dacă evaluarea scade față de versiunea
//     curentă, actualizarea NU se aplică și raportul spune de ce;
//   - REVENIRE-KRATIMA.bat: revenire la versiunea anterioară;
//   - foldere clare: documente-noi/, partituri/ (.byzx verificate),
//     corpus/ (materiale-model + Theoreticon), invatare/ (setul de
//     date etichetat), test/ (setul-test), rapoarte/, actualizari/
//     (pachete de update + fișiere editabile), date/, dezvoltare/;
//   - CITESTE-MA.txt: pașii simpli, în română.
// Sincronizarea cu web/GitHub se face DOAR la cererea lui Stefan:
// export/import date.json existent + pachet de actualizare generat
// din workspace pentru commit ulterior; nimic nu pleacă automat de
// pe PC. Modelul Qwen3-VL (GGUF + proiector vizual) se descarcă
// automat o singură dată, la prima pornire; nu se instalează nimic
// separat.
import {
  ACCIDENTAL_OPTIONS, BARLINE_GLYPH, FTHORA_OPTIONS, GLYPH, GORGON_OPTIONS, INTERVAL,
  SECONDARY_ACCIDENTAL_OPTIONS, SECONDARY_FTHORA_OPTIONS,
  SECONDARY_GORGON_OPTIONS, TERTIARY_ACCIDENTAL_OPTIONS,
  TERTIARY_FTHORA_OPTIONS,
  QUANTITATIVE_NAMES,
  ISON_GLYPH, MARTYRIA_GLYPH, MODIFIER_GLYPH, MODIFIER_PALETTE, NOTE_GREEK, PALETTE,
  SYMBOL_GLYPH, TIME_OPTIONS, VOCAL_OPTIONS, elementsToByzx, parsePageSetup,
  GLYPH_ADVANCE_EM, MARTYRIA_ADVANCE_EM, MEASURE_NUMBERS, measureNumberGlyph,
  TEMPO_ABOVE_OPTIONS, TEMPO_ADVANCE_EM, TEMPO_GLYPH, TEMPO_SIDE_OPTIONS,
  argonAllowed, gorgonAllowed, gorgonBottomAllowed, klasmaPlacement,
  modifierBlockReason, innerComponentQ,
  type ScoreElement,
} from "./neumes";
// Fonturile (FONTS_CSS) și codul sursă vin ca șiruri din
// sourceSnapshot.ts: bundlerul nu acceptă import de text pentru
// .ts/.tsx, iar pentru .css îl ignoră (default-ul ajunge obiect gol),
// ceea ce a lăsat editorul local fără @font-face — neumele apăreau ca
// pătrățele pe Windows. Vezi antetul acelui fișier pentru regenerare.
import { MODE_VARIANTS, MARTYRIA_NOTE_GLYPH, MARTYRIA_ROOT_GLYPH } from "./modes";
import { MARK_ANCHOR_OFFSETS, MARK_INK_BOUNDS } from "./neumeAnchors";
import { FIGURINES } from "./figurines";
import { FIGURINE_IMAGES } from "./figurineImages";
import {
  ACTIONS_SOURCE, AI_ADMIN_SOURCE, APP_SOURCE, CORPUS_PLACEMENT_SOURCE, FIGURINES_SOURCE, FONTS_CSS,
  LOCAL_WORKSPACE_SOURCE, MODES_PANEL_SOURCE, MODES_SOURCE,
  NEANES_KEYBOARD_SOURCE, NEUMES_SOURCE, PROGRESS_SOURCE, SCHEMA_SOURCE, THEORY_PANEL_SOURCE, THEORY_SOURCE,
  THEORY_VERIFY_SOURCE, THEME_SOURCE, TRAINING_PANEL_SOURCE,
  SYNTAX_SUGGEST_SOURCE, NEANES_DIFF_SOURCE, TRAINING_SOURCE,
  NEUME_ANCHORS_SOURCE, PDF_EXPORT_SOURCE, TASK_SIDEBAR_SOURCE,
  SIGN_BOARD_SOURCE, DIEZ_SOURCE,
} from "./sourceSnapshot";

export type WorkspaceData = {
  exportedAt: string;
  documents: Array<{
    id: number; title: string; author: string; mode: string;
    language: string; status: string; sourceLabel: string;
    elementsJson: string; pageSetupJson: string; updatedAt: string;
  }>;
  glossary: Array<{ id: number; greek: string; romanian: string; category: string; source: string; notes: string }>;
  phrases: Array<{ id: number; greek: string; romanian: string; source: string }>;
  corpus: Array<{ id: number; title: string; composer: string; mode: string; pages: number; language: string; filename: string; note: string }>;
  corrections: Array<{ id: number; kind: string; beforeText: string; afterText: string; context: string; createdAt: string }>;
  theoryRules?: Array<{
    id: string; capitol: string; sectiune: string; categorie: string;
    titlu: string; regula: string; termeniJson: string; semneJson: string;
    tipVerificare: string; actiuneEditor: string; constrangereOcr: string;
    relevantaDiortosire: string; exceptii: string; paginaPdf: string;
    paginaTiparita: string; paragraf: string; incredere: string;
    conflicteNeanes: string;
  }>;
  theoryTerms?: Array<{
    termenGrec: string; transliterare: string; echivalentRoman: string;
    definitie: string; paginiPdf: string; paginiTiparite: string;
    aparitii: number;
  }>;
  learningEvents?: Array<{
    id: number; clientEventId: string | null;
    documentId: number | null; documentTitle: string;
    kind: string; summary: string; detailJson: string;
    beforeJson: string; afterJson: string; elementId: string;
    elementIndex: number | null; selectionLabel: string; createdAt: string;
  }>;
  placementPresets?: Array<{
    id: number; comboKey: string; baseQ: string; signKind: string;
    signValue: string; side: string; offsetSteps: number; samples: number;
    status: string; source: string; updatedAt: string;
  }>;
  learningProfile?: {
    summary: string; preferencesJson: string; requestsJson: string;
    recommendationsJson: string; basedOnEvents: number; createdAt: string;
  } | null;
  // Pipeline-ul local din workspace: versiunea curentă, istoricul
  // actualizărilor, ultima evaluare obiectivă pe setul-test și
  // instantaneele pentru revenire. Călătorește în date.json, ca
  // editorul, ACTUALIZEAZA-KRATIMA.bat și web-ul să vadă aceeași stare.
  pipeline?: {
    version: number;
    updatedAt: string;
    history: Array<{
      version: number; at: string; summary: string;
      evaluation?: {
        neumePercent: number | null; martyriaPercent: number | null;
        syllablePercent: number | null; testItems: number;
        method: string;
      } | null;
      blocked?: boolean;
    }>;
    lastEvaluation?: {
      at: string; version: number;
      neumePercent: number | null; martyriaPercent: number | null;
      syllablePercent: number | null; testItems: number;
      method: string; blocked: boolean; reason: string;
    } | null;
    snapshots?: Array<{
      version: number; at: string; label: string;
      glossary: WorkspaceData["glossary"];
      phrases: WorkspaceData["phrases"];
      placementPresets: NonNullable<WorkspaceData["placementPresets"]>;
      documents: WorkspaceData["documents"];
    }>;
  };
  // Setul de date etichetat: document → căsuțe corecte → corecții
  // confirmate de Stefan. Intră în invatare/ prin pipeline; setul-test
  // (test/) rămâne separat și neatins la învățare.
  learningDataset?: Array<{
    id: string; at: string; kind: string; summary: string;
    documentTitle: string; sourceLabel: string;
    beforeElementsJson: string; afterElementsJson: string;
    confirmedBy: string;
  }>;
  localRules?: Array<{ id: string; text: string; source: string }>;
  // Memoria activă a subagenților: invatare/memorie-activa/<agent>.json
  agentMemory?: Array<{
    agent: string; kind: string; title: string; body: string;
    source: string; updatedAt: string;
  }>;
  // Profilul modelului (Administrator / Student) si starea evolutiei
  // automate locale: calatoresc in date.json, ca editorul local sa le
  // pastreze intre deschideri si pachete.
  modelProfile?: string;
  evolution?: {
    version: number; eventsAtLastRun: number; lastRunAt?: string;
    lastBlockedAt?: string;
    history: Array<{ at: string; blocked: boolean; summary: string }>;
  };
};

export type WorkspaceFile = { path: string; content: string | Uint8Array };

// ---- ZIP (metoda store, fără dependențe) ----

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function zipStore(files: WorkspaceFile[]): Uint8Array {
  const encoder = new TextEncoder();
  const now = new Date();
  const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 127) << 9)
    | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.path);
    const data = typeof file.content === "string"
      ? encoder.encode(file.content) : file.content;
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // nume de fișier UTF-8
    local.setUint16(8, 0, true); // store
    local.setUint16(10, dosTime, true);
    local.setUint16(12, dosDate, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    chunks.push(new Uint8Array(local.buffer), name, data);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true);
    entry.setUint16(10, 0, true);
    entry.setUint16(12, dosTime, true);
    entry.setUint16(14, dosDate, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, data.length, true);
    entry.setUint32(24, data.length, true);
    entry.setUint16(28, name.length, true);
    entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const centralSize = central.reduce((sum, chunk) => sum + chunk.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  const all = [...chunks, ...central, new Uint8Array(end.buffer)];
  const total = all.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const chunk of all) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

// ---- Fișiere ajutătoare ----

function slugify(title: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "partitura";
}

function csv(rows: string[][]): string {
  const cell = (value: string) => `"${value.replace(/"/g, '""')}"`;
  return `\uFEFF${rows.map((row) => row.map(cell).join(";")).join("\r\n")}\r\n`;
}

function parseElements(elementsJson: string): ScoreElement[] {
  try {
    const parsed = JSON.parse(elementsJson) as ScoreElement[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const README = `KRATIMA — WORKSPACE LOCAL DE DEZVOLTARE
==============================================================

Acesta este pachetul local al aplicației Kratima: editorul,
partiturile, glosarul, memoria de fraze și codul sursă, toate într-un
singur folder pe calculatorul tău. Funcționează offline, fără internet
și fără instalare.

CUM ÎL DESCHIZI (Windows)
-------------------------
1. Dezarhivează fișierul .zip pe Desktop: click dreapta pe el ->
   „Extract All..." (Extrage tot) -> Extract.
2. Deschide folderul „Kratima-Workspace".
3. Dublu-click pe DESCHIDE-KRATIMA.bat. Editorul se deschide în
   browserul tău obișnuit (Edge/Chrome), iar motorul AI al Kratimei
   pornește singur în fundal. Prima dată, fereastra de pornire
   descarcă automat motorul și modelul AI (câteva minute, cu bară de
   progres) — las-o
   să termine; editorul merge între timp. După aceea totul e offline.
   (Dacă deschizi direct index.html, editorul merge, dar chatul AI
   local nu pornește singur.)

   IMPORTANT — o singură fereastră: rulează DESCHIDE-KRATIMA.bat sau
   ACTUALIZEAZA-KRATIMA.bat o singură dată și lasă fereastra neagră să
   termine. Dacă pornești a doua oară cât timp prima lucrează, Kratima
   îți spune că se descarcă/actualizează deja în altă fereastră și nu
   atinge descărcarea. Dacă internetul se întrerupe, descărcarea se
   reia automat de unde a rămas; nu șterge fișierul .part din model/.
   Dacă vezi mai multe ferestre negre Kratima, închide-le pe celelalte
   și lasă una singură. Când treci la un pachet nou și vrei să păstrezi
   progresul descărcării, copiază folderul model/ din pachetul vechi
   în cel nou înainte de prima pornire.

PIPELINE-UL LOCAL: ACTUALIZĂRI DIN WORKSPACE (lucrul principal e local)
-----------------------------------------------------------------------
Lucrăm pe aplicația locală, iar actualizările intră prin pipeline din
workspace. Totul rămâne pe calculatorul tău: nimic nu pleacă automat
spre web sau GitHub.

Folderele, în română, fiecare cu CITESTE-MA-ul lui:
- neanes/         PIPELINE NEANES: salvează aici din Neanes
                  fișierele .byz/.byzx (Save As în acest folder;
                  dacă Neanes are autosave/backup, îndreaptă-l
                  tot aici). La fiecare salvare, Kratima compară
                  versiunile element cu element și subagenții
                  învață procedeele tale de scriere (memorie
                  activă + raport în rapoarte/). Nimic nu pleacă
                  de pe calculator.
- documente-noi/  pune aici PDF-uri, poze și partituri noi
- partituri/      partiturile .byzx verificate (cele de verificat
                  stau în partituri/de-verificat/)
- corpus/         materialele-model + corpusul Theoreticon Mega
- invatare/       setul de date etichetat: document → căsuțe corecte
                  → corecțiile confirmate de tine
- test/           setul-test verificat de tine, neatins la învățare:
                  pe el se măsoară obiectiv fiecare actualizare
- rapoarte/       rapoartele de evaluare, cu cifre și versiunea
- actualizari/    pachetele de update + fișierele editabile
                  (glosar.json, fraze.json, preseturi.json,
                  reguli-locale.json) și istoricul versiunilor

Evoluția e automată: DESCHIDE-KRATIMA.bat (un singur dublu-click)
deschide editorul, preia singur documentele noi din documente-noi/
și rulează pipeline-ul când e ceva nou; ACTUALIZEAZA-KRATIMA.bat
rămâne pentru rularea manuală oricând. Ciclul:
1. Citește documentele noi din documente-noi/ și le analizează cu
   modelul local (motorul inclus llama.cpp, fără instalări
   separate) împreună cu
   administratorul fidel Theoreticon Mega. Propunerile de căsuțe apar
   în editor ca documente „de verificat” — tu le corectezi și le
   confirmi; nimic nu se aplică singur peste partiturile tale.
   (Pozele se analizează direct; un .byzx se citește exact; pentru un
   PDF, exportă paginile ca imagini PNG/JPG în documente-noi/ sau
   transcrie-l în varianta web — raportul îți spune clar ce a rămas.)
2. Corecțiile confirmate de tine intră automat în invatare/, ca
   exemple etichetate (document → căsuțe corecte → corecție).
3. Rulează evaluarea obiectivă pe test/: neume corecte %, martirii
   corecte %, silabe aliniate %. Setul-test nu se atinge la învățare.
4. Scrie raportul în rapoarte/, cu versiunea. Dacă evaluarea scade
   față de versiunea curentă, actualizarea NU se aplică și raportul
   spune de ce. Dacă e la fel sau mai bună, actualizarea intră,
   versiunea crește și istoricul se scrie în actualizari/.
5. Modificările făcute de tine în fișierele editabile din
   actualizari/ (glosar, fraze, preseturi, reguli locale) sunt
   preluate la pornire de DESCHIDE-KRATIMA.bat, fără reinstalare.
   Versiunea curentă și istoricul se văd simplu în editor, tabul
   „Actualizări”. Revenirea la versiunea anterioară:
   REVENIRE-KRATIMA.bat sau butonul din tabul „Actualizări”.

Cum creezi setul-test (o singură dată, apoi îl completezi rar):
în editor, deschide o partitură verificată de tine, tabul
„Actualizări” → „Marchează ca test verificat”, salvează fișierul
descărcat în test/. La fel, „Confirmă ca exemplu de învățare”
salvează exemplul etichetat pentru invatare/. Fără set-test,
pipeline-ul aplică actualizarea dar o marchează „nemăsurată” în
raport — cu set-test, scăderea blochează actualizarea.

Sincronizarea cu web/GitHub doar la cererea ta: „Exportă date.json”
din editor + import în web, sau pachetul de actualizare generat de
pipeline în actualizari/ (pachet-actualizare-v<versiune>.json),
pentru commit ulterior. Nimic nu se trimite automat.

DACĂ NEUMELE APAR CA PĂTRĂȚELE GOALE
------------------------------------
Înseamnă că fontul de neume nu s-a încărcat — de obicei pentru că
pachetul e o versiune veche. Descarcă din nou workspace-ul din
aplicația web (panoul „Workspace local"), dezarhivează-l într-un
folder nou și deschide-l de acolo; nu refolosi zip-ul vechi. Dacă ai
editări locale de păstrat, exportă întâi date.json din editorul vechi
și importă-l în cel nou. Fonturile sunt încorporate în index.html,
deci nu trebuie instalat nimic pe calculator.

CUM LUCRĂM DE AICI
------------------
- Editezi partiturile ca în varianta web: paletă cu toate cele 78 de
  semne simple și compuse, selecție vizibilă în partitură, silabe,
  gorgon/klasma/fthora/ison/diesis/yfesis pe semnul selectat, martirii,
  glosar și memorie de fraze editabile.
- Fiecare element stă în căsuța lui (butonul „Căsuțe pornite/oprite”),
  cu spațiu de −0,75 mm între căsuțe; la tipărire căsuțele nu se văd.
- Așezarea semnelor: gorgonul deasupra semnului de bază (la oligonul
  fără sprijin dedesubt poate sta și sub), klasma/apli/dipli în partea
  lor, vareia deasupra spre stânga.
- Kratima are motorul ei AI (llama.cpp): DESCHIDE-KRATIMA.bat îl
  pornește singur în fundal. La prima pornire descarcă automat, o
  singură dată, motorul potrivit plăcii tale video împreună cu modelul
  Qwen3-VL potrivit calculatorului (mare 8B sau mic 4B, cu bară de
  progres în fereastra de pornire) — de aceea pachetul descărcat de pe
  web rămâne mic. După aceea funcționează offline. Nu instalezi nimic
  separat: un singur pachet, un clic.
- Aceeași interfață ca pe web: toolbar scurt (document, Nou,
  Încarcă, Instrumente, Planșă, Sarcini, Sugestii, Setări), paletă
  permanentă contextuală în stânga, partitura în centru, chatul
  organizat în dreapta (căutare + filele Chat/Dezvoltator, subagenții
  în spate), Planșa Diez cu rânduire liberă și sidebar-ul „Sarcini
  și dezvoltare” cu sheet-uri și neuron live. Figurine, Justify,
  mărimile neumelor și export/import stau în Setări/Instrumente.
  Rândurile complete sunt în justify real (se
  întind uniform până la marginea dreaptă, standard −0,75 mm între căsuțe;
  ultimul rând scurt rămâne natural), comutabil din toolbar și din
  chat („pune textul în justify”).
- În chat (deschis implicit în dreapta, ca pe web) vezi starea modelului local
  (conectat / se încarcă / neconectat), iar din rotița „Setări chat”
  setezi profilul modelului — Administrator (corectează, cu raport,
  citare și Undo; permisiuni comutabile) sau Student (învață: nu
  aplică singur corecții, explică pedagogic cu figurinele, întreabă)
  — și vezi evoluția automată: versiune, evaluare, istoric. Acțiunile
  deterministe (justify, așezare, martirii) se execută instant în
  cod, fără model; răspunsurile modelului vin în streaming, cu
  procentul din tokenii primiți.
- Modelul local învață programare (curriculum în 10 limbaje, lecțiile
  în invatare/memorie-activa/programare-model-local.json, subseturi
  de noapte, exerciții măsurate) și poate propune patch-uri de cod cu
  diff, teste și scor înainte/după — dar aplicarea cere acordul
  creatorului (Stefan): Aprobă/Respinge în Dezvoltator (web), nimic
  nu se aplică singur în producție; respinsul devine lecție.
- Numărul de măsură deasupra neumei selectate, ca în Neanes/web:
  cifrele 2–9 îl pun, aceeași cifră îl scoate, 1 ciclează 10/11/12;
  călătorește în .byzx (measureNumber).
- Salvarea e automată, în browser, pe acest calculator. La redeschidere
  găsești datele așa cum le-ai lăsat.
- IMPORTANT: datele locale stau în browser. Înainte să ștergi datele
  browserului sau să schimbi calculatorul, apasă „Exportă date.json"
  și păstrează fișierul — acela e copia ta de siguranță completă.
- Ca să aduci editările locale înapoi în varianta web, doar când vrei
  tu (sincronizarea nu e automată): în editorul local apasă „Exportă
  date.json", apoi în aplicația web deschide panoul „Pipeline local"
  și importă fișierul. Documentele se actualizează după id, iar
  intrările noi de glosar/fraze se adaugă. La fel, pachetul de
  actualizare din actualizari/ e gata pentru commit pe GitHub,
  ulterior, la cererea ta.
- Ca să primești o versiune nouă a pachetului: din aplicația web,
  panoul „Pipeline local" -> „Descarcă workspace-ul local (.zip)".
  Dacă ai editări locale neimportate încă, exportă întâi date.json și
  importă-l în noul pachet (butonul „Importă date.json" din editor).
  Folderele tale documente-noi/, invatare/, test/, rapoarte/ și
  actualizari/ rămân ale tale: copiază-le în noul pachet.

CE E ÎN FOLDER
--------------
- index.html               editorul offline (totul într-un fișier)
- DESCHIDE-KRATIMA.bat   un singur dublu-click: deschide editorul,
                           preia automat documentele noi și
                           actualizările din workspace (evoluție
                           automată) și pornește motorul AI inclus,
                           încărcat între cereri
- ACTUALIZEAZA-KRATIMA.bat pipeline-ul complet: documente noi →
                           analiză locală → propuneri de verificat →
                           exemple etichetate în invatare/ →
                           evaluare pe test/ → raport în rapoarte/;
                           scăderea evaluării blochează actualizarea
- REVENIRE-KRATIMA.bat   revenire la versiunea anterioară
- documente-noi/           pune aici PDF/poze/partituri noi
- corpus/                  materiale-model + Theoreticon Mega
- invatare/                setul de date etichetat din corecțiile tale
- test/                    setul-test verificat, neatins la învățare
- rapoarte/                evaluările, cu cifre și versiunea
- actualizari/             pachete de update, fișiere editabile
                           (glosar/fraze/preseturi/reguli locale),
                           istoricul versiunilor pentru revenire
- date/date.json           toate datele, pentru backup și import în web
- date/glosar.csv          glosarul greacă-română (se deschide în Excel)
- date/fraze.csv           memoria de fraze greacă-română
- date/corpus.csv          inventarul corpusului tău de partituri
- date/corpus-normativ.json  corpusul normativ Theoreticon Mega (Hrisant
                           din Madytos, Trieste 1832): 1.664 de reguli
                           parafrazate cu pagina sursă — baza de
                           verificare a Kratimei
- date/reguli-teorie.csv   aceleași reguli, formă tabelară (Excel)
- date/glosar-teorie.csv   794 de termeni de glosar teoretic greacă-română
- date/istoric-invatare.csv istoricul de învățare (mișcări, așezări, cereri)
- date/preseturi-asezare.csv metodele prestabilite de așezare învățate
- PORNESTE-MOTORUL-AI.bat  pornește doar motorul AI (fără editor)
- OPRESTE-MOTORUL-AI.bat   oprește motorul AI din fundal
- scripts/                 pornirea Kratima + motorul AI inclus
- motor/                   motorul llama.cpp (se descarcă automat la
                           prima pornire, în acest folder)
- model/                   modelul Qwen3-VL descărcat automat o
                           singură dată (câțiva GB, rămâne pe calculator)
- partituri/*.byzx         partiturile verificate, format Neanes (cu
                           varianta de glas, martiriile și pagina
                           curată); cele de verificat stau în
                           partituri/de-verificat/
- figurine/*.jpg           figurinele pedagogice decupate din
                           Theoreticon Mega (imagini comprimate, nu tot
                           PDF-ul): sisteme, scări, martirii, glasuri,
                           apihima, chironomie — și în editor, tabul
                           „Figurine”, cu explicații și mărire
- dezvoltare/              codul sursă al aplicației, pentru citire
                           și dezvoltare (vezi CITESTE-MA din folder)

CE RĂMÂNE ÎN VARIANTA WEB, DEOCAMDATĂ
-------------------------------------
Lucrul principal e local: editorul complet cu căsuțe, chatul cu
modelul local Qwen3-VL rulat de motorul inclus (llama.cpp, pornit
singur de DESCHIDE-KRATIMA.bat; starea lui se vede în fila Chat),
administratorul fidel Theoreticon, așezarea conform
corpusului, pipeline-ul cu învățare și evaluare obiectivă, glosarul
și frazele — offline după prima descărcare a modelului. În varianta
web rămân diortosirea automată pe selecție, transcrierea din PDF
(paginile PDF se exportă ca imagini pentru pipeline-ul local),
aplicarea codului aprobat și commitul pe GitHub, plus antrenarea
greutăților modelului. Asta e spus și în interfață (Dezvoltator,
Planșă, Sarcini), nu lipsește tăcut.
Sincronizarea local ↔ web/GitHub se face doar la cererea ta.
`;

const DEV_README = `DEZVOLTARE — CODUL SURSĂ KRATIMA
======================================

Kratima trăiește ca spațiu Muse (TypeScript): client React +
acțiuni de server + bază de date. Aici ai o fotografie a codului la
momentul generării pachetului, ca să-l poți citi și lucra pe el local;
modificările de cod se aplică prin Muse, care reconstruiește aplicația
web și regenerează pachetul local.

- client/src/App.tsx            interfața editorului (paletă, pagină,
                                paginație, coloane, justify, chat, glosar)
- client/src/neumes.ts          catalogul de neume, glifele SBMuFL,
                                regulile de poziționare (klasma/gorgon
                                dedesubt etc.), export/import .byzx
- client/src/corpusPlacement.ts așezarea conform corpusului (fiecare
                                căsuță comparată cu modelele din corpus)
- client/src/modes.ts           glasurile/variantele, scările cu morii,
                                martiriile (Theoreticon Mega)
- client/src/figurines.ts       figurinele pedagogice din carte
- client/src/ModesPanel.tsx     panoul Scară + fila Figurine (web)
- client/src/localWorkspace.ts  generatorul acestui pachet local,
                                inclusiv editorul offline din index.html
- client/src/theme.css          stilurile interfeței
- server/src/actions.ts         acțiunile de server: documente, glosar,
                                chat/diortosire/transcriere cu AI,
                                export/import workspace
- server/src/schema.ts          tabelele bazei de date

Fonturile (Neanes pentru neume, GFS Didot pentru greacă) sunt
încorporate ca data URI în client/src/fonts.css al aplicației web și
direct în index.html-ul local; fișierul e mare și nu e copiat aici.
Conceptul și formatul .byzx urmează Neanes (GPL-3.0, codul nu e copiat;
editorul e scris de la zero), fontul de neume vine din pachetul EZ
Byzantine Music (Mănăstirea Sf. Antonie), textul grecesc GFS Didot
(OFL 1.1).
`;

// ---- Editorul offline (index.html autonom) ----
// Aceleași glife și reguli de afișare ca în editorul web (neumes.ts):
// semnele temporale roșii aliniate la componenta purtătoare (gorgon
// deasupra, klasma/apli/dipli în partea lor), vareia deasupra spre
// stânga, diesis stânga, yfesis dreapta, −0,75 mm de la o neumă la alta.

function standaloneHtml(data: WorkspaceData): string {
  const glyphData = {
    GLYPH, ISON_GLYPH, MARTYRIA_GLYPH, BARLINE_GLYPH, SYMBOL_GLYPH, INTERVAL,
    MEASURE_GLYPH: Object.fromEntries(MEASURE_NUMBERS
      .map((item) => [item.value, measureNumberGlyph(item.value) ?? ""])),
    MEASURE_BEATS: Object.fromEntries(MEASURE_NUMBERS
      .map((item) => [item.value, item.beats])),
    MODIFIER_GLYPH, MODIFIER_PALETTE, NOTE_GREEK, PALETTE,
    TEMPO_GLYPH, TEMPO_ADVANCE: TEMPO_ADVANCE_EM,
    TEMPO_ABOVE_OPTIONS, TEMPO_SIDE_OPTIONS,
    GORGON_OPTIONS: GORGON_OPTIONS.map(({ value, label }) => ({ value, label })),
    TIME_OPTIONS: TIME_OPTIONS.map(({ value, label }) => ({ value, label })),
    VOCAL_OPTIONS: VOCAL_OPTIONS.map(({ value, label }) => ({ value, label })),
    FTHORA_OPTIONS: FTHORA_OPTIONS.map(({ value, label }) => ({ value, label })),
    ACCIDENTAL_OPTIONS: ACCIDENTAL_OPTIONS.map(({ value, label }) => ({ value, label })),
    SECONDARY_GORGON_OPTIONS: SECONDARY_GORGON_OPTIONS
      .map(({ value, label }) => ({ value, label })),
    SECONDARY_FTHORA_OPTIONS: SECONDARY_FTHORA_OPTIONS
      .map(({ value, label }) => ({ value, label })),
    TERTIARY_FTHORA_OPTIONS: TERTIARY_FTHORA_OPTIONS
      .map(({ value, label }) => ({ value, label })),
    SECONDARY_ACCIDENTAL_OPTIONS: SECONDARY_ACCIDENTAL_OPTIONS
      .map(({ value, label }) => ({ value, label })),
    TERTIARY_ACCIDENTAL_OPTIONS: TERTIARY_ACCIDENTAL_OPTIONS
      .map(({ value, label }) => ({ value, label })),
    // Ancorele GPOS ale fontului: fiecare parte a grupului compus
    // stă pe componenta purtătoare, ca în web.
    MARK_ANCHORS: MARK_ANCHOR_OFFSETS,
    MARK_INK: MARK_INK_BOUNDS,
    ADVANCE: GLYPH_ADVANCE_EM,
    MARTYRIA_ADVANCE: MARTYRIA_ADVANCE_EM,
    // Regulile de așezare conform corpusului, pentru fiecare semn:
    // partea klasmai/gorgonului și combinațiile interzise, ca butonul
    // „Așază conform corpusului” din chatul local să lucreze la fel
    // ca în web.
    PLACEMENT: Object.fromEntries(QUANTITATIVE_NAMES.map((q) => [q, {
      // Componentele compusei (principală / a doua / a treia), ca
      // selectorul de componentă din Neanes/web.
      primaryComponent: innerComponentQ(q, "primary") ?? null,
      secondaryComponent: innerComponentQ(q, "secondary") ?? null,
      tertiaryComponent: innerComponentQ(q, "tertiary") ?? null,
      klasma: klasmaPlacement(q),
      gorgonBottom: gorgonBottomAllowed(q),
      gorgon: gorgonAllowed(q),
      argon: argonAllowed(q),
      blockedTime: TIME_OPTIONS
        .filter((item) => modifierBlockReason(q, "time", item.value))
        .map((item) => item.value),
      blockedVocal: VOCAL_OPTIONS
        .filter((item) => modifierBlockReason(q, "vocal", item.value))
        .map((item) => item.value),
      blockedVareia: !!modifierBlockReason(q, "flag", "vareia"),
      blockedModifiers: MODIFIER_PALETTE.flatMap((group) =>
        group.items
          .filter((item) => modifierBlockReason(q, item.kind, item.value))
          .map((item) => item.kind + ":" + item.value)),
    }])),
    // Glasurile/variantele, scările cu morii și martiriile curate
    // (Theoreticon Mega) + figurinele pedagogice decupate din carte.
    MODES: MODE_VARIANTS,
    MARTYRIA_NOTE_GLYPH, MARTYRIA_ROOT_GLYPH,
    FIGURINES: FIGURINES.map((f) => ({
      id: f.id, title: f.title, greek: f.greek, pdfPage: f.pdfPage,
      printedPage: f.printedPage, paragraph: f.paragraph,
      explanation: f.explanation, howToRead: f.howToRead, rules: f.rules,
      image: FIGURINE_IMAGES[f.id]?.dataUri ?? "",
    })),
  };
  const safeData: WorkspaceData = data.documents.length > 0 ? data : {
    ...data,
    documents: [{
      id: 0, title: "Partitură nouă", author: "", mode: "", language: "ro",
      status: "draft", sourceLabel: "creată în workspace-ul local",
      elementsJson: JSON.stringify([
        { id: "loc-1", type: "note", q: "Ison", lyrics: "" },
      ]),
      pageSetupJson: "{}", updatedAt: data.exportedAt,
    }],
  };
  const initial = JSON.stringify(safeData).replace(/</g, "\\u003c");
  const glyphs = JSON.stringify(glyphData).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kratima — workspace local</title>
<style>
${FONTS_CSS}
:root { --bg:#dfe3dc; --surface:#eef0ea; --surface2:#e2e6dd; --text:#1c241f;
  --dim:#5d6a60; --border:#c3cabd; --accent:#b42318; --gold:#a97e12;
  --gold-soft:#f3e3ac; --paper:#fdfcf8; --rubric:#c1272d; --neume-size:34px; }
* { box-sizing:border-box; }
body { margin:0; background:var(--bg); color:var(--text);
  font-family:Georgia,"Times New Roman",serif; }
.font-neanes { font-family:"Neanes",serif; line-height:1.12; }
.font-greek { font-family:"GFS Didot",Georgia,serif; }
button, select, input { min-height:2.25rem; font-family:system-ui,sans-serif;
  font-size:14px; }
button { cursor:pointer; border:1px solid var(--border); background:var(--surface);
  border-radius:8px; padding:4px 10px; }
button:hover { background:var(--surface2); }
button.primary { background:var(--accent); color:#fff; border-color:var(--accent); }
button[aria-pressed="true"] { background:var(--gold-soft); border-color:var(--gold); }
input, select { border:1px solid var(--border); border-radius:8px;
  background:#fff; padding:4px 8px; }
header { display:flex; flex-wrap:wrap; gap:8px; align-items:center;
  background:var(--surface); border-bottom:1px solid var(--border);
  padding:10px 14px; position:sticky; top:0; z-index:5; }
header h1 { font-size:17px; margin:0 8px 0 0; }
#status { margin-left:auto; font-family:system-ui,sans-serif; font-size:12px;
  color:var(--dim); }
main { display:flex; gap:12px; align-items:flex-start; padding:12px;
  max-width:1700px; margin:0 auto; }
#palette { width:230px; flex-shrink:0; background:var(--surface);
  border:1px solid var(--border); border-radius:12px; padding:10px;
  position:sticky; top:64px; max-height:calc(100vh - 80px); overflow-y:auto; }
#palette h2, #side h2 { font-size:13px; font-family:system-ui,sans-serif;
  margin:12px 0 6px; color:var(--dim); }
#palette .grid { display:flex; flex-wrap:wrap; gap:4px; }
#palette .grid button { width:44px; height:44px; padding:0; background:#fff; }
#palette .grid button span { font-size:26px; }
#center { flex:1; min-width:0; container-type:inline-size; }
#docmeta { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:10px;
  background:var(--surface); border:1px solid var(--border);
  border-radius:12px; padding:10px; }
#docmeta input { flex:1; min-width:160px; }
#score { background:var(--paper); border-radius:6px; padding:34px 40px;
  box-shadow:0 10px 34px rgba(0,0,0,.3); color:#141414;
  /* Neumele se scalează după lățimea paginii randate (cqw), ca pe
     fereastră îngustă/telefon să rămână în pagină, proporțional. */
  --neume-size:min(28px, 3.68cqw); }
#score h2 { text-align:center; margin:0 0 2px; font-size:22px; }
#score .author { text-align:center; margin:0 0 18px; font-size:16px; }
.line { display:flex; flex-wrap:wrap; align-items:flex-end; margin-bottom:14px;
  row-gap:4px; }
.line .cell { margin-right:var(--neume-gap, -0.75mm); }
.line .cell:last-child { margin-right:0; }
/* Justify real: randul complet se intinde uniform pana la marginea
   dreapta; spatiul dintre casute creste egal peste standardul de −0,75 mm.
   Ultimul rand scurt al frazei ramane natural (fara clasa). */
.line.justify { justify-content:flex-start; }
.cell { flex:0 0 auto; min-width:0; min-height:0; position:relative; display:inline-flex; flex-direction:column;
  align-items:center; justify-content:flex-end; background:none;
  border-radius:6px; cursor:pointer;
  border:1px solid transparent; box-sizing:border-box;
  padding:calc(var(--neume-size) * .34) 0 2px;
  min-height:0; }
/* Casuta proprie a fiecarui element, vizibila discret doar in editor;
   la tiparire nu se vede (pagina curata). */
#score.boxes .cell { border-color:rgba(169,126,18,.42);
  background:rgba(169,126,18,.045); }
.cell:hover { background:rgba(169,126,18,.12); }
.cell.selected { background:var(--gold-soft); border-color:var(--gold);
  outline:2px solid var(--gold); outline-offset:-1px; }
.cell.uncertain { background:rgba(217,119,6,.16); }
.flag-mark { position:absolute; top:-4px; right:-4px; z-index:1;
  width:16px; height:16px; border-radius:999px; background:#facc15;
  color:#422006; font-size:10px; line-height:16px; text-align:center;
  pointer-events:none; }
@media print { .flag-mark { display:none; } }
.cell.issue-bad { outline:2px solid #d9a400; outline-offset:-1px;
  background:rgba(250,204,21,.22); }
#lineEndBar { position:fixed; left:50%; transform:translateX(-50%);
  bottom:14px; z-index:20; display:none; flex-wrap:wrap; gap:8px;
  align-items:center; background:var(--gold-soft);
  border:1px solid var(--gold); border-radius:12px; padding:10px 14px;
  font-family:system-ui,sans-serif; font-size:14px;
  box-shadow:0 10px 30px rgba(0,0,0,.3); max-width:94vw; }
#lineEndBar .track { width:64px; height:6px; border-radius:999px;
  background:var(--border); overflow:hidden; }
#lineEndBar .fill { height:100%; background:var(--gold);
  transition:width 1s linear; }
#issueBar, #videoBar { display:none; flex-wrap:wrap; gap:8px;
  align-items:center; border-radius:12px; padding:10px 12px;
  margin-bottom:10px; font-family:system-ui,sans-serif; font-size:14px;
  background:var(--surface); }
#issueBar { border:1px solid #d9a400; background:#fff7cc; color:#5c4300; }
#videoBar { border:1px solid var(--gold); background:#fff8dd; }
#videoBar .track { flex:1; min-width:90px; height:8px;
  border-radius:999px; background:var(--border); overflow:hidden; }
#videoBar .fill { height:100%; background:var(--accent);
  transition:width 300ms ease-out; }
#toastLocal { position:fixed; left:50%; transform:translateX(-50%);
  bottom:76px; z-index:21; display:none; background:var(--surface);
  border:1px solid var(--gold); border-radius:10px; padding:8px 14px;
  font-family:system-ui,sans-serif; font-size:13px;
  box-shadow:0 8px 24px rgba(0,0,0,.25); max-width:94vw; }
.agent-row { display:flex; flex-wrap:wrap; gap:6px; align-items:center;
  border:1px solid var(--border); border-radius:10px; padding:7px 9px;
  margin-top:6px; font-size:13px; background:var(--surface); }
.agent-row .track { flex:1; min-width:70px; height:6px;
  border-radius:999px; background:var(--border); overflow:hidden; }
.agent-row .fill { height:100%; background:var(--accent);
  transition:width 300ms ease-out; }
.suggestion { border:1px solid var(--gold); border-radius:10px;
  padding:8px 10px; margin-top:6px; font-size:13px;
  background:var(--surface); }
.stack { position:relative; display:inline-block; }
.overlay { position:absolute; left:50%; top:0; pointer-events:none;
  white-space:nowrap; }
.before { position:absolute; right:calc(100% - 2px); top:0; pointer-events:none; }
.after { position:absolute; left:calc(100% - 4px); top:0; pointer-events:none; }
.rubric { color:var(--rubric); }
.lyrics { min-height:1.25em; font-size:max(10px, min(16px, 2.11cqw));
  line-height:1.2; margin-top:calc(var(--neume-size) * .34); }
.fullrow { width:100%; text-align:center; padding:4px 0; }
.dropcap { font-size:calc(var(--neume-size) * 1.55); font-weight:bold;
  color:var(--rubric); line-height:1; }
#side { width:330px; flex-shrink:0; background:var(--surface);
  border:1px solid var(--border); border-radius:12px; padding:12px;
  position:sticky; top:64px; max-height:calc(100vh - 80px); overflow-y:auto;
  font-family:system-ui,sans-serif; font-size:14px; }
#side label { display:block; margin:8px 0 2px; font-size:12px; color:var(--dim); }
#side input[type="text"], #side select { width:100%; }
#side .row { display:flex; gap:8px; flex-wrap:wrap; margin-top:10px; }
.tabs { display:flex; flex-wrap:wrap; gap:4px; margin-bottom:8px; }
.entry { border-bottom:1px solid var(--border); padding:6px 0; }
.entry button { min-height:0; padding:0 6px; float:right; }
.chatlog { display:flex; flex-direction:column; gap:8px; max-height:46vh;
  overflow-y:auto; margin-bottom:8px; scroll-behavior:smooth; }
.chatmsg { border-radius:16px; padding:9px 12px; line-height:1.45;
  white-space:pre-wrap; animation:chat-msg-in 220ms ease-out both; }
.chatmsg.user { background:var(--accent); color:#fff; margin-left:40px;
  border-bottom-right-radius:5px; }
.chatmsg.assistant { background:var(--surface2); margin-right:16px;
  border-bottom-left-radius:5px; }
.chatmsg.system { background:#fff8dd; border:1px solid var(--gold); }
@keyframes chat-msg-in { from { opacity:0; transform:translateY(6px); }
  to { opacity:1; transform:translateY(0); } }
.typing-dots { display:inline-flex; gap:3px; align-items:center; }
.typing-dots span { width:6px; height:6px; border-radius:50%;
  background:var(--dim); animation:typing-dot 1.1s ease-in-out infinite; }
.typing-dots span:nth-child(2) { animation-delay:.15s; }
.typing-dots span:nth-child(3) { animation-delay:.3s; }
@keyframes typing-dot { 0%,60%,100% { opacity:.3; transform:translateY(0); }
  30% { opacity:1; transform:translateY(-2px); } }
.progress-track { height:6px; border-radius:999px; background:var(--border);
  overflow:hidden; margin-top:7px; }
.progress-fill { height:100%; border-radius:999px; background:var(--accent);
  transition:width 300ms ease-out; }
.chat-input-row { display:flex; gap:6px; align-items:center; }
.chat-input-row input { flex:1; min-width:0; border-radius:999px;
  padding:8px 14px; }
.chat-input-row button { border-radius:999px; padding:8px 16px;
  font-weight:600; }
.pill { border-radius:999px !important; }
@media (prefers-reduced-motion: reduce) {
  .chatmsg, .typing-dots span { animation:none; }
  .progress-fill { transition:none; }
  .chatlog { scroll-behavior:auto; }
}
.offsetrow { display:flex; flex-wrap:wrap; gap:6px; align-items:center;
  border:1px solid var(--gold); border-radius:10px; padding:8px; margin-top:10px; }
.notice { background:#fff8dd; border:1px solid var(--gold); border-radius:10px;
  padding:8px 12px; margin:0 12px; font-family:system-ui,sans-serif;
  font-size:13px; }
@media (max-width:1000px) { main { flex-direction:column; padding-bottom:40dvh; }
  #side { width:100%; position:static; max-height:none; }
  /* Neumele in prim-plan si pe telefon: banda de scriere jos, mereu
     vizibila, cu scroll propriu; partitura are spatiu sub ea. */
  #palette { position:fixed; left:8px; right:8px; bottom:8px; z-index:15;
    width:auto; max-height:36dvh; overflow-y:auto;
    box-shadow:0 -8px 30px rgba(0,0,0,.3); } }
#palette .writerow { display:flex; gap:4px; align-items:center; flex-wrap:wrap; margin-top:6px; }
#palette .writerow button { flex:1; padding:6px 4px; font-size:12px; }
#palette #writeDelete { background:var(--rubric); color:#fff; border-color:var(--rubric);
  font-weight:700; font-size:14px; }
#palette button:disabled { opacity:.4; }
#cursorStatus { font-family:system-ui,sans-serif; font-size:12px; color:var(--dim); }
/* Paritate web ↔ local: aceeași așezare ca în fereastra Kratima —
   toolbar scurt (document, Nou, Încarcă, Instrumente, Planșă,
   Sarcini, Sugestii, Setări), paletă permanentă în stânga, partitura
   în centru, chatul organizat în dreapta (căutare + Chat/Dezvoltator).
   Restul controalelor stau în Setări/Instrumente, ca pe web. */
header { border:1px solid var(--border); border-radius:12px;
  margin:8px 12px 0; padding:6px 10px; }
header #docSelect { flex:1; min-width:140px; max-width:340px;
  background:var(--surface2); }
header .tb-gold { border-color:var(--gold); font-weight:600; }
header #tbGreseli { border-color:#d9a400; background:#fff7cc;
  color:#5c4300; font-weight:600; }
header #tbGreseli[aria-pressed="true"] { background:#facc15;
  color:#422006; }
#settingsPanel, #toolsPanel { margin:8px 12px 0; background:var(--surface);
  border:1px solid var(--border); border-radius:12px; padding:10px;
  font-family:system-ui,sans-serif; font-size:14px; }
#settingsPanel .row, #toolsPanel .row { display:flex; flex-wrap:wrap;
  gap:6px; align-items:center; margin-top:6px; }
#side { width:360px; }
.tabs-main button { flex:1; font-weight:700; border-radius:999px; }
.tabs-main button[aria-pressed="true"] { background:var(--accent);
  color:#fff; border-color:var(--accent); }
.tabs-tools button { font-size:12px; padding:3px 8px; }
.drawer-backdrop { position:fixed; inset:0; background:rgba(0,0,0,.45);
  z-index:30; display:none; }
.drawer-backdrop.open { display:block; }
.task-sidebar { position:absolute; top:0; right:0; bottom:0;
  width:min(460px,94vw); background:var(--surface); color:var(--text);
  border-left:1px solid var(--border); box-shadow:-12px 0 34px rgba(0,0,0,.35);
  overflow-y:auto; padding:14px; font-family:system-ui,sans-serif;
  font-size:14px; animation:task-sidebar-in 180ms ease-out both; }
@keyframes task-sidebar-in { from { transform:translateX(24px);
  opacity:.4; } to { transform:translateX(0); opacity:1; } }
.task-sheet { border:1px solid var(--border); border-radius:12px;
  padding:10px; margin-top:8px; background:var(--surface2); }
.task-sheet pre { white-space:pre-wrap; word-break:break-word;
  font-size:11px; background:#141414; color:#e8e8e8; border-radius:8px;
  padding:8px; max-height:220px; overflow:auto; }
.board-modal { position:absolute; inset:3dvh 2vw; background:var(--surface);
  color:var(--text); border:1px solid var(--border); border-radius:16px;
  box-shadow:0 18px 50px rgba(0,0,0,.4); overflow-y:auto; padding:14px;
  font-family:system-ui,sans-serif; font-size:14px; }
#boardCanvas { position:relative; height:46dvh; min-height:300px;
  background:var(--paper); border:1px solid var(--border);
  border-radius:12px; overflow:hidden; touch-action:none; }
.board-token { position:absolute; cursor:grab; user-select:none;
  border:1px dashed transparent; border-radius:10px; padding:6px 10px;
  color:#141414; }
.board-token.selected { border-color:var(--gold);
  background:rgba(243,227,172,.5); }
.board-token .font-neanes { font-size:64px; }
.board-catalog { display:flex; flex-wrap:wrap; gap:4px; margin-top:8px;
  max-height:180px; overflow-y:auto; }
.board-catalog button { background:#fff; color:#141414; }
.board-catalog button .font-neanes { font-size:26px; }
@media (prefers-reduced-motion: reduce) {
  .task-sidebar { animation:none; } }
@media print { header, #palette, #side, #docmeta, .notice,
  #settingsPanel, #toolsPanel, .drawer-backdrop { display:none !important; }
  body { background:#fff; } #score { box-shadow:none; }
  #score .cell { border-color:transparent !important;
    background:transparent !important; outline:none !important; } }
</style>
</head>
<body>
<header aria-label="Toolbar principal">
  <select id="docSelect" aria-label="Document deschis"></select>
  <button id="newDoc" type="button" aria-label="Document nou" title="Nou">+ Nou</button>
  <button id="tbUpload" type="button" class="primary"
    aria-label="Încarcă partitură, carte, tabel, text sau fișier Neanes"
    title="Încarcă orice: date.json/.byzx se importă aici; PDF/poze/cărți se pun în documente-noi/ și le analizează pipeline-ul local">Încarcă</button>
  <input id="uploadFile" type="file"
    accept=".json,.byzx,.byz,application/json,image/png,image/jpeg,application/pdf,.txt,.md" hidden>
  <button id="tbTools" type="button" aria-expanded="false"
    aria-label="Instrumente" title="Instrumente: Semn, Scară, Figurine, Glosar, Fraze, Corpus">Instrumente</button>
  <button id="tbBoard" type="button" class="tb-gold"
    aria-label="Planșă: rânduiește liber neumele cu mouse-ul și antrenează fiecare semn"
    title="Planșă Diez: selectează forma, trage-o liber, salvează compunerea ca presetare pentru toată partitura">Planșă</button>
  <button id="tbTasks" type="button" class="tb-gold" aria-expanded="false"
    aria-label="Sarcini: sidebar cu sheet-uri din chatul de cod și dezvoltare autonomă"
    title="Sarcini și dezvoltare: coada Administratorului, sheet per sarcină, dezvoltarea autonomă Diez și neuronul live">Sarcini</button>
  <button id="tbGreseli" type="button" aria-pressed="false"
    aria-label="Deschide fereastra de sugestii galbene"
    title="Sugestii galbene, nu greșeli: flag-urile apar doar cât fereastra e deschisă; la scriere normală partitura rămâne curată, ca în Neanes">Sugestii</button>
  <button id="tbSettings" type="button" aria-expanded="false"
    aria-label="Setări" title="Setări: document, mărimea neumelor, justify, export/import, tipărire">Setări</button>
  <span id="status" role="status">Salvat</span>
</header>
<section id="settingsPanel" aria-label="Setări" hidden>
  <strong>Setări</strong>
  <div id="docmeta" style="margin-top:8px">
    <input id="docTitle" type="text" aria-label="Titlu" placeholder="Titlu">
    <input id="docAuthor" type="text" aria-label="Autor" placeholder="Autor">
    <input id="docMode" type="text" aria-label="Glas" placeholder="Glas">
    <label style="font-family:system-ui,sans-serif;font-size:12px">Mărime neume
      <input id="zoom" type="range" min="20" max="44" value="28"></label>
    <button id="boxesBtn" type="button" aria-pressed="true"
      title="Fiecare element în căsuța lui, vizibilă discret în editor; la tipărire căsuțele nu se văd">Căsuțe pornite</button>
    <button id="cleanSheetBtn" type="button" aria-pressed="false"
      title="Pagină curată, fără elemente inutile, număr de pagină discret, −0,75 mm între căsuțe">Pagină curată</button>
    <button id="deleteDoc" type="button">Șterge documentul</button>
  </div>
  <div class="row">
    <span role="group" aria-label="Mărimea neumelor"
      style="display:inline-flex;gap:4px;align-items:center">
      <span style="font-size:12px;color:var(--dim)">Neume</span>
      <button type="button" data-neume-size="14" aria-label="Neume foarte mici (14 pt)">Foarte mic</button>
      <button type="button" data-neume-size="18" aria-label="Neume mici (18 pt)">Mic</button>
      <button type="button" data-neume-size="24" aria-label="Neume medii (24 pt)">Mediu</button>
      <button type="button" data-neume-size="30" aria-label="Neume mari (30 pt)">Mare</button>
    </span>
    <button id="tbJustify" type="button" aria-pressed="true"
      title="Justify: rândurile complete se întind uniform până la marginea dreaptă (standard −0,75 mm între căsuțe)">Justify</button>
    <button id="tbFigurine" type="button"
      title="Figurinele pedagogice din Theoreticon Mega, cu explicații simple">Figurine</button>
    <button id="tbChat" type="button"
      title="Chatul cu modelul local">Chat</button>
    <button id="tbActualizari" type="button"
      title="Versiunea, evaluarea obiectivă, istoricul și revenirea">Actualizări</button>
    <button id="exportData" type="button" class="primary">Exportă date.json</button>
    <button id="importDataBtn" type="button">Importă date.json</button>
    <input id="importData" type="file" accept=".json,application/json" hidden>
    <button id="exportByzx" type="button">Exportă .byzx</button>
    <button id="printBtn" type="button">Printează</button>
  </div>
  <p style="font-size:12px;color:var(--dim);margin:8px 0 0">
    Kratima locală — aceeași interfață ca pe web, din același pachet.
    Salvarea e automată în browser; documentele noi din
    <strong>documente-noi/</strong> sunt preluate de
    DESCHIDE-KRATIMA.bat. Ce nu poate rula local (diortosirea automată
    pe selecție, transcrierea PDF directă, commitul pe GitHub) rămâne
    pe web și e spus în Dezvoltator, nu lipsește tăcut.</p>
</section>
<main>
  <aside id="palette" aria-label="Scriere: paleta de neume">
    <h2 style="margin-top:0">Scriere — neume</h2>
    <div id="cursorStatus" role="status">Cursor: sfârșitul partiturii</div>
    <div class="writerow" role="group" aria-label="Modul de scriere Neanes: Auto, Insert sau Single">
      <button type="button" data-write-mode="auto" aria-pressed="true">Pe rând · Auto</button>
      <button type="button" data-write-mode="insert" aria-pressed="false">Adaugă · Insert</button>
      <button type="button" data-write-mode="single" aria-pressed="false">Înlocuiește · Single</button>
    </div>
    <div class="writerow">
      <button id="writePrev" type="button" aria-label="Cursorul la elementul anterior">‹</button>
      <button id="writeNext" type="button" aria-label="Cursorul la elementul următor">›</button>
      <button id="writeDelete" type="button" aria-label="Șterge elementul selectat">Șterge</button>
      <button id="writeMartyria" type="button" aria-label="Martirie pe sunetul calculat (tasta Y)" title="Martirie pe sunetul calculat, ca tasta Y">Martirie</button>
      <button id="writeUndo" type="button" aria-label="Anulează ultima schimbare (Undo)">Undo</button>
      <button id="writeRedo" type="button" aria-label="Refă schimbarea anulată (Redo)">Redo</button>
    </div>
    <div class="writerow">
      <button id="writeCopy" type="button">Copiază</button>
      <button id="writePaste" type="button">Lipește</button>
      <button id="writePasteLyrics" type="button">Lipește cu silabe</button>
    </div>
    <form id="syllableForm" aria-label="Silaba de sub neuma selectată"
      style="display:flex;gap:4px;margin-top:8px">
      <input id="syllableInput" type="text"
        placeholder="Silabă — Enter = următoarea neumă"
        aria-label="Silaba de sub neuma selectată; Enter trece la următoarea neumă"
        style="flex:1;min-width:0">
      <button type="submit">Următoarea ↵</button>
    </form>
    <input id="paletteSearch" type="text" placeholder="Caută neuma…" style="width:100%;margin-top:8px">
    <div id="paletteGroups"></div>
    <div id="modifierGroups"></div>
    <h2>Martirii</h2>
    <div class="writerow" id="martyriaRow"></div>
    <p style="font-family:system-ui,sans-serif;font-size:11px;color:var(--dim)">
      Selectează o neumă în partitură (cursor auriu), apoi apasă o neumă
      din paletă: în Auto se scrie și cursorul avansează, în Insert se
      adaugă după cursor, în Single se înlocuiește selecția. Delete
      șterge selecția, Backspace elementul dinaintea cursorului.
      Tastatură ca în Neanes: J ison, K oligon, N apostrof, M elafron,
      H klasma, G gorgon, Y martirie; ține T/E/V/B/A/C/X/W/Z + tastă
      pentru categoriile de semne.</p>
  </aside>
  <section id="center">
    <div id="issueBar" aria-label="Fereastra de sugestii galbene"></div>
    <div id="videoBar" aria-label="Analiză video: corectura pas cu pas în partitură"></div>
    <div id="score" aria-label="Partitura"></div>
  </section>
  <aside id="side" aria-label="Panou lateral">
    <div class="tabs tabs-main" role="tablist" aria-label="Chat sau Dezvoltator">
      <button type="button" data-tab="chat" aria-pressed="true">Chat</button>
      <button type="button" data-tab="dezvoltator" aria-pressed="false">Dezvoltator</button>
    </div>
    <div class="tabs tabs-tools" id="toolsTabs" aria-label="Instrumente" hidden>
      <button type="button" data-tab="semn" aria-pressed="false">Semn</button>
      <button type="button" data-tab="scara" aria-pressed="false">Scară</button>
      <button type="button" data-tab="figurine" aria-pressed="false">Figurine</button>
      <button type="button" data-tab="actualizari" aria-pressed="false">Actualizări</button>
      <button type="button" data-tab="glosar" aria-pressed="false">Glosar</button>
      <button type="button" data-tab="fraze" aria-pressed="false">Fraze</button>
      <button type="button" data-tab="corpus" aria-pressed="false">Corpus</button>
    </div>
    <div id="tab-sem" hidden></div>
    <div id="tab-scara" hidden></div>
    <div id="tab-figurine" hidden></div>
    <div id="tab-chat"></div>
    <div id="tab-actualizari" hidden></div>
    <div id="tab-glosar" hidden></div>
    <div id="tab-fraze" hidden></div>
    <div id="tab-corpus" hidden></div>
    <h2>Workspace</h2>
    <p id="wsInfo"></p>
    <div class="row">
      <button id="resetData" type="button">Revino la datele din pachet</button>
    </div>
  </aside>
</main>
<div id="taskDrawer" class="drawer-backdrop" aria-hidden="true">
  <aside class="task-sidebar" role="dialog" aria-modal="true"
    aria-label="Sarcini și dezvoltare autonomă">
    <div style="display:flex;gap:8px;align-items:center">
      <h2 style="margin:0;font-size:16px;flex:1">Sarcini și dezvoltare</h2>
      <button type="button" id="taskClose" aria-label="Închide sidebar-ul de sarcini">× Închide</button>
    </div>
    <div id="taskBody"></div>
  </aside>
</div>
<div id="boardDrawer" class="drawer-backdrop" aria-hidden="true">
  <section class="board-modal" role="dialog" aria-modal="true"
    aria-label="Planșa Diez: antrenarea manuală a semnelor și modelul structural">
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      <h2 style="margin:0;font-size:16px">Planșă</h2>
      <span style="color:var(--dim);font-size:12px">Semne, rânduire liberă · modelul Diez</span>
      <span style="flex:1"></span>
      <button type="button" id="boardClose" aria-label="Închide planșa">× Închide</button>
    </div>
    <div id="boardBody"></div>
  </section>
</div>
<div id="lineEndBar" data-line-end-prompt aria-label="Întrebare: capăt de rând?"></div>
<div id="toastLocal" role="status"></div>
<script>
"use strict";
var INITIAL = ${initial};
var G = ${glyphs};
var LS_KEY = "psaltic-workspace-v1";
var counter = 0;
function uid(p) { counter += 1; return (p || "el") + "-" + Date.now() + "-" + counter; }
function esc(s) { return String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;"); }
function normalize(data) {
  if (!Array.isArray(data.learningEvents)) data.learningEvents = [];
  if (!Array.isArray(data.placementPresets)) data.placementPresets = [];
  if (!Array.isArray(data.localChat)) data.localChat = [];
  if (!Array.isArray(data.learningDataset)) data.learningDataset = [];
  if (!Array.isArray(data.localRules)) data.localRules = [];
  if (!data.pipeline || typeof data.pipeline.version !== "number") {
    data.pipeline = { version: 1, updatedAt: data.exportedAt || "",
      history: [], lastEvaluation: null, snapshots: [] };
  }
  if (!Array.isArray(data.pipeline.history)) data.pipeline.history = [];
  if (!Array.isArray(data.pipeline.snapshots)) data.pipeline.snapshots = [];
  if (!data.adminPermissions) {
    data.adminPermissions = { canCorrectScore: true, canCorrectText: true,
      strictMartyriae: true };
  }
  if (data.modelProfile !== "student" &&
      data.modelProfile !== "administrator")
    data.modelProfile = "administrator";
  if (!data.evolution || typeof data.evolution !== "object")
    data.evolution = { version: 0, eventsAtLastRun: 0, history: [] };
  if (!Array.isArray(data.evolution.history)) data.evolution.history = [];
  data.documents.forEach(function (doc) {
    try { doc.elements = normalizeLocalElements(JSON.parse(doc.elementsJson || "[]")); }
    catch (e) { doc.elements = []; }
    if (!Array.isArray(doc.elements)) doc.elements = [];
    // Identitatea kentemata: documentul cu sensul vechi (fara
    // marcajul qIdentityVersion: 2) se converteste o singura data,
    // pastrand forma desenata; marcajul se scrie in pageSetupJson.
    var setupQ = {};
    try { setupQ = JSON.parse(doc.pageSetupJson || "{}"); } catch (e) {}
    if (!(typeof setupQ.qIdentityVersion === "number" &&
        setupQ.qIdentityVersion >= 2)) {
      var legacyQ = {
        OligonPlusKentemata: "KentemataPlusOligon",
        KentemataPlusOligon: "OligonPlusKentemata",
        OligonPlusKentemataBelow: "KentemataPlusOligon",
        OligonPlusKentimaPlusHypsiliRight:
          "OligonPlusHypsiliPlusKentimaHorizontal",
        OligonPlusKentimaPlusHypsiliMiddle:
          "OligonPlusHypsiliPlusKentimaVertical",
        PetastiPlusKentimaPlusHypsiliRight:
          "PetastiPlusHypsiliPlusKentimaHorizontal",
        PetastiPlusKentimaPlusHypsiliMiddle:
          "PetastiPlusHypsiliPlusKentimaVertical",
        OligonPlusKentimaPlusKentemata: "OligonKentimaMiddleKentimata",
        OligonPlusHypsiliRightPlusKentemata:
          "OligonPlusKentemataPlusHypsiliRight",
        OligonPlusHypsiliLeftPlusKentemata:
          "OligonPlusKentemataPlusHypsiliLeft"
      };
      doc.elements.forEach(function (el) {
        if (el && legacyQ[el.q]) el.q = legacyQ[el.q];
        if (el && legacyQ[el.martyriaNeume])
          el.martyriaNeume = legacyQ[el.martyriaNeume];
      });
      setupQ.qIdentityVersion = 2;
      doc.pageSetupJson = JSON.stringify(setupQ);
      doc.elementsJson = JSON.stringify(doc.elements);
    }
  });
  return data;
}
var data;
var fromLocal = false;
try {
  var saved = localStorage.getItem(LS_KEY);
  if (saved) { data = normalize(JSON.parse(saved)); fromLocal = true; }
} catch (e) { data = null; }
if (!data || !data.documents) data = normalize(JSON.parse(JSON.stringify(INITIAL)));
// Actualizările din workspace intră la pornire, fără reinstalare:
// ACTUALIZEAZA-KRATIMA.bat / DESCHIDE-KRATIMA.bat scriu în index.html
// o versiune mai nouă (INITIAL.pipeline.version). La deschidere o
// îmbinăm peste datele salvate în browser: glosar/fraze/preseturi/
// reguli/exemple etichetate noi, propunerile pipeline ca documente
// „de verificat”, istoricul și evaluarea — fără să pierdem editările
// locale ale lui Stefan (documentele existente nu se suprascriu).
(function mergeWorkspaceUpdate() {
  try {
    var incoming = normalize(JSON.parse(JSON.stringify(INITIAL)));
    var inVersion = incoming.pipeline ? incoming.pipeline.version : 1;
    var myVersion = data.pipeline ? data.pipeline.version : 1;
    var hasProposals = (incoming.documents || []).some(function (d) {
      return String(d.sourceLabel || "").indexOf("propunere pipeline") === 0 &&
        !data.documents.some(function (mine) {
          return mine.title === d.title &&
            mine.sourceLabel === d.sourceLabel;
        });
    });
    // Paritate web ↔ local: un pachet nou descărcat își aduce
    // documentele și datele peste ce e salvat în browser, fără să
    // șteargă editările locale. Înainte, datele vechi (uneori o
    // partitură goală) acopereau tăcut pachetul proaspăt și localul
    // nu semăna cu fereastra web.
    var packageIsNewer = String(incoming.exportedAt || "") >
      String(data.packageExportedAt || data.exportedAt || "");
    if (inVersion <= myVersion && !hasProposals && !packageIsNewer &&
        data.documents.some(function (d) {
          return d.elements && d.elements.length > 1;
        })) return;
    function mergeBy(list, incomingList, keyOf) {
      var seen = {};
      list.forEach(function (item) { seen[keyOf(item)] = true; });
      (incomingList || []).forEach(function (item) {
        if (!seen[keyOf(item)]) list.push(item);
      });
    }
    mergeBy(data.glossary, incoming.glossary, function (e) {
      return e.greek + "|" + e.romanian;
    });
    mergeBy(data.phrases, incoming.phrases, function (p) {
      return p.greek + "|" + p.romanian;
    });
    mergeBy(data.placementPresets, incoming.placementPresets, function (p) {
      return p.comboKey;
    });
    mergeBy(data.learningDataset, incoming.learningDataset, function (e) {
      return e.id;
    });
    mergeBy(data.localRules, incoming.localRules, function (r) {
      return r.id + "|" + r.text;
    });
    (incoming.documents || []).forEach(function (d) {
      var isProposal = String(d.sourceLabel || "")
        .indexOf("propunere pipeline") === 0;
      var mine = null;
      data.documents.forEach(function (candidate) {
        if ((d.id && candidate.id === d.id) ||
            (candidate.title === d.title &&
             candidate.sourceLabel === d.sourceLabel)) mine = candidate;
      });
      if (!mine) { data.documents.push(d); return; }
      // Documentul din pachet umple o copie locală goală; editările
      // locale cu conținut nu se suprascriu niciodată tăcut.
      var mineEmpty = !mine.elements || mine.elements.length <= 1;
      var incomingFull = d.elements && d.elements.length > 1;
      if (mineEmpty && incomingFull) {
        mine.title = d.title; mine.author = d.author;
        mine.mode = d.mode; mine.elements = d.elements;
        mine.elementsJson = d.elementsJson;
        mine.pageSetupJson = d.pageSetupJson;
        mine.sourceLabel = d.sourceLabel;
      }
      if (isProposal && mineEmpty && !incomingFull) return;
    });
    if (packageIsNewer) {
      data.packageExportedAt = incoming.exportedAt;
      mergeBy(data.agentMemory || (data.agentMemory = []),
        incoming.agentMemory, function (e) {
          return e.agent + "|" + e.kind + "|" + e.title;
        });
      mergeBy(data.learningEvents || (data.learningEvents = []),
        incoming.learningEvents, function (e) {
          return String(e.clientEventId || e.id) + "|" + e.summary;
        });
    }
    if (inVersion > myVersion) {
      data.pipeline.version = inVersion;
      data.pipeline.updatedAt = incoming.pipeline.updatedAt || "";
      data.pipeline.history = incoming.pipeline.history || data.pipeline.history;
      data.pipeline.lastEvaluation = incoming.pipeline.lastEvaluation || null;
    }
    recordLearning("actualizare_workspace",
      "Actualizare din workspace preluata la pornire: versiunea " +
        data.pipeline.version + " (pipeline local, fara reinstalare)",
      { version: data.pipeline.version }, null);
  } catch (e) {}
})();
var docIndex = 0;
(function pickOpeningDocument() {
  var best = -1; var bestCount = 1;
  (data.documents || []).forEach(function (d, i) {
    var count = d.elements ? d.elements.length : 0;
    if (count > bestCount) { bestCount = count; best = i; }
  });
  if (best >= 0) docIndex = best;
})();
var selection = null;
// Componenta compusei pe care se scriu semnele urmatoare, ca in
// Neanes/web (principala / a doua / a treia), legata de elementul
// selectat: la alta neuma revine singura la principala.
var innerSlotLocal = null;
var selectionRangeLocal = null;
var insertMode = false;
var paletteModeLocal = "auto";
var entryPointLocal = "end";
var clipboardLocal = [];
var historyPastLocal = [];
var historyFutureLocal = [];
var heldCategoryLocal = null;
var heldUsedLocal = false;
var issuesLocal = [];
var issueCursorLocal = 0;
var issuesActiveLocal = false;
var lineEndLocal = null;
var lineEndTimerLocal = null;
var hoverTimerLocal = null;
var suggestionStateLocal = {};
var agentsLocal = null;
// Chatul impartit: „Chat" in fata (stegulete rosii de corectat),
// „Dezvoltator" in spate (subagenti, analize, profil, evolutie).
var chatTabLocal = "chat";
var expandedSheetLocal = null;
var flaggedLocal = {};
var videoLocal = null;
var videoTimerLocal = null;
function doc() { return data.documents[docIndex]; }
function save() {
  data.documents.forEach(function (d) {
    if (d.elements) recalcAutoLocal(d.elements);
    d.elementsJson = JSON.stringify(d.elements);
  });
  try { localStorage.setItem(LS_KEY, JSON.stringify(data)); } catch (e) {}
  var t = new Date();
  document.getElementById("status").textContent =
    "Salvat local " + t.toLocaleTimeString("ro-RO");
}
function download(filename, text, mime) {
  var url = URL.createObjectURL(new Blob([text], { type: mime || "application/json" }));
  var a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  setTimeout(function () { URL.revokeObjectURL(url); }, 500);
}
// Glifele semnelor ajutătoare (aceeași logică precum în neumes.ts).
function gorgonGlyph(v) {
  if (!v) return "";
  var M = G.MODIFIER_GLYPH;
  // Familia gorgon punctat completă, numele exacte Neanes (aceeași
  // hartă ca în neumes.ts): punctul se vede, Secondary are glifele
  // lui distincte (U+E100–E10A, pe componenta a doua), valorile
  // vechi DiArgon/TriArgon sunt Hemiolion/Diargon,
  // necunoscutul rămâne fără glifă inventată.
  var map = {
    Gorgon: M.gorgon, Gorgon_Top: M.gorgon, Gorgon_Bottom: M.gorgonBelow,
    GorgonDottedLeft: M.gorgonDottedLeft,
    GorgonDottedRight: M.gorgonDottedRight,
    Digorgon: M.digorgon,
    DigorgonDottedLeft1: M.digorgonDottedLeft1,
    DigorgonDottedLeft2: M.digorgonDottedLeft2,
    DigorgonDottedRight: M.digorgonDottedRight,
    Trigorgon: M.trigorgon,
    TrigorgonDottedLeft1: M.trigorgonDottedLeft1,
    TrigorgonDottedLeft2: M.trigorgonDottedLeft2,
    TrigorgonDottedRight: M.trigorgonDottedRight,
    GorgonSecondary: M.gorgonSecondary,
    GorgonDottedLeftSecondary: M.gorgonDottedLeftSecondary,
    GorgonDottedRightSecondary: M.gorgonDottedRightSecondary,
    DigorgonSecondary: M.digorgonSecondary,
    DigorgonDottedLeft1Secondary: M.digorgonDottedLeft1Secondary,
    DigorgonDottedLeft2Secondary: M.digorgonDottedLeft2Secondary,
    DigorgonDottedRightSecondary: M.digorgonDottedRightSecondary,
    TrigorgonSecondary: M.trigorgonSecondary,
    TrigorgonDottedLeft1Secondary: M.trigorgonDottedLeft1Secondary,
    TrigorgonDottedLeft2Secondary: M.trigorgonDottedLeft2Secondary,
    TrigorgonDottedRightSecondary: M.trigorgonDottedRightSecondary,
    Argon: M.argon, Hemiolion: M.hemiolion, Diargon: M.diargon,
    DiArgon: M.hemiolion, TriArgon: M.diargon
  };
  return map[v] || "";
}
function timeGlyph(v) {
  if (!v) return "";
  var t = v.toLowerCase(), M = G.MODIFIER_GLYPH;
  if (t.indexOf("tetrapli") >= 0) return M.tetrapli;
  if (t.indexOf("tripli") >= 0) return M.tripli;
  if (t.indexOf("dipli") >= 0) return M.dipli;
  if (t.indexOf("apli") >= 0 || t.indexOf("hapli") >= 0) return M.apli;
  if (t.indexOf("koronis") >= 0) return M.koronis;
  return t.indexOf("bottom") >= 0 ? M.klasmaBelow : M.klasma;
}
function vocalGlyph(v) {
  if (!v) return "";
  var t = v.toLowerCase(), M = G.MODIFIER_GLYPH;
  if (t.indexOf("psifiston") >= 0)
    return (t.indexOf("slanted") >= 0 || t.indexOf("salt01") >= 0)
      ? M.psifistonSlanted : M.psifiston;
  if (t.indexOf("antikenoma") >= 0) return M.antikenoma;
  if (t.indexOf("omalon") >= 0 || t.indexOf("homalon") >= 0)
    return t.indexOf("connecting") >= 0 ? M.omalonConnecting : M.omalon;
  if (t.indexOf("heteron") >= 0) {
    if (t.indexOf("connectinglong") >= 0 || t.indexOf("salt01") >= 0)
      return M.heteronConnectingLong;
    return t.indexOf("connecting") >= 0 ? M.heteronConnecting : M.heteron;
  }
  if (t.indexOf("endofonon") >= 0) return M.endofonon;
  if (t.indexOf("vareia") >= 0) return M.vareia;
  if (t.indexOf("yfen") >= 0)
    return (t.indexOf("below") >= 0 || t.indexOf("bottom") >= 0) ? M.yfenBelow : M.yfen;
  return "";
}
var FTHORA_HEX = { DiatonicNi:"E190", DiatonicNiLow:"E190", DiatonicPa:"E191",
  DiatonicVu:"E192", DiatonicVou:"E192", DiatonicGa:"E193", DiatonicDi:"E194",
  DiatonicThi:"E194", DiatonicKe:"E195", DiatonicZo:"E196", DiatonicNiHigh:"E197",
  HardChromaticPa:"E198", HardChromaticDi:"E199", HardChromaticThi:"E199",
  SoftChromaticDi:"E19A", SoftChromaticThi:"E19A", SoftChromaticKe:"E19B",
  SoftChromaticPa:"E19B", Enharmonic:"E19C", Zygos:"E19D", Kliton:"E19E",
  Spathi:"E19F" };
// Fthore generale (general flat/sharp, T+[/T+]): yfesisGeniki
// U+E204/E205, diesisGeniki U+E1F4/E1F5 in cmap-ul Neanes.otf;
// dedesubt e +1, nu +0x30.
var FTHORA_GENIKI = { YfesisGeniki:["E204","E205","E20E","E20F"],
  GeneralFlat:["E204","E205","E20E","E20F"],
  DiesisGeniki:["E1F4","E1F5","E1FE","E1FF"],
  GeneralSharp:["E1F4","E1F5","E1FE","E1FF"] };
function fthoraGlyph(v) {
  if (!v) return "";
  var base = v.replace(/_(Top|Bottom)(Secondary|Tertiary)?$/, "")
    .replace(/^Fthora/, "").replace(/^Chroa/, "");
  var below = /_Bottom/.test(v);
  // Secundară/terțiară: glifele lor (+0x10/+0x20), ca în web.
  var slot = /Secondary$/.test(v) ? 2 : /Tertiary$/.test(v) ? 3 : -1;
  var geniki = FTHORA_GENIKI[base];
  if (geniki) return String.fromCodePoint(parseInt(
    geniki[slot >= 0 ? slot : below ? 1 : 0], 16));
  var hex = FTHORA_HEX[base];
  if (!hex) return "";
  var code = parseInt(hex, 16)
    + (slot === 2 ? 0x10 : slot === 3 ? 0x20 : below ? 0x30 : 0);
  return String.fromCodePoint(code);
}
function accidentalGlyph(v) {
  if (!v) return "";
  var map = { Diesis2:"\\uE1F0", Diesis4:"\\uE1F1", Diesis6:"\\uE1F2",
    Diesis8:"\\uE1F3", Yfesis2:"\\uE200", Yfesis4:"\\uE201", Yfesis6:"\\uE202",
    Yfesis8:"\\uE203" };
  var m = v.match(/^(Sharp|Flat)_(\\d)_(Left|Right)/);
  var key = m ? ((m[1] === "Sharp" ? "Diesis" : "Yfesis") + m[2])
    : v.replace(/_Top|_Bottom/g, "").replace(/(Secondary|Tertiary)$/, "");
  var glyph = map[key] || "";
  if (!glyph) return "";
  var shift = /Secondary$/.test(v) ? 6 : /Tertiary$/.test(v) ? 10 : 0;
  return shift
    ? String.fromCodePoint(glyph.codePointAt(0) + shift) : glyph;
}


// Asezarea parte cu parte pe ancorele GPOS ale fontului, ca in web:
// gorgon sus pe purtatoare (dedesubt doar varianta scrisa), klasma/
// apli/dipli in partea lor, heteron sub grup, vareia sus-stanga cu
// loc rezervat, fthora/martirie langa grup fara acoperirea neumei.
function anchorOffsetLocal(baseKey, glyph) {
  if (!baseKey || !glyph) return null;
  var cp = glyph.codePointAt(0);
  var table = (G.MARK_ANCHORS || {})[baseKey];
  var value = table && table[cp.toString(16).toUpperCase()];
  return value ? { x: value[0], y: value[1] } : null;
}
function markStyleLocal(baseKey, glyph, el, target, fallback) {
  var offset = anchorOffsetLocal(baseKey, glyph) || fallback ||
    { x: 0.6, y: 0 };
  return "left:calc(var(--neume-size) * " + offset.x.toFixed(3) +
    ");top:calc(var(--neume-size) * " + offset.y.toFixed(3) + ");" +
    offsetStyle(el, target);
}
function inkReservesLocal(advance, parts) {
  var left = 0, right = advance;
  parts.forEach(function (part) {
    if (!part.glyph || !part.offset) return;
    var ink = (G.MARK_INK || {})[
      part.glyph.codePointAt(0).toString(16).toUpperCase()];
    if (!ink) return;
    left = Math.min(left, part.offset.x + ink[0]);
    var partRight = part.offset.x + ink[2];
    right = Math.max(right, part.capRight !== undefined
      ? Math.min(partRight, advance + part.capRight) : partRight);
  });
  return {
    left: Math.max(0, -left + 0.02),
    right: Math.max(0, right - advance + 0.02),
  };
}
function notePartsLocal(el) {
  var advance = (G.ADVANCE || {})[el.q] || 1.3;
  var carrier = advance * 0.52;
  function at(glyph, fallback) {
    return glyph ? (anchorOffsetLocal(el.q, glyph) || fallback) : null;
  }
  var vocal = vocalGlyph(el.vocal);
  var parts = [
    { glyph: el.ison ? G.ISON_GLYPH[el.ison] : "",
      offset: at(el.ison ? G.ISON_GLYPH[el.ison] : "",
        { x: carrier, y: 0.08 }) },
    { glyph: gorgonGlyph(el.gorgon),
      offset: at(gorgonGlyph(el.gorgon),
        { x: carrier, y: /bottom/i.test(el.gorgon || "") ? 0.14 : 0.3 }) },
    { glyph: timeGlyph(el.time),
      offset: at(timeGlyph(el.time), { x: carrier, y: 0.1 }) },
    { glyph: accidentalGlyph(el.accidental),
      offset: at(accidentalGlyph(el.accidental),
        { x: carrier, y: 0 }) },
    { glyph: fthoraGlyph(el.fthora),
      offset: at(fthoraGlyph(el.fthora),
        { x: carrier, y: /_Bottom/.test(el.fthora || "") ? 0.12 : 0.25 }) },
    { glyph: gorgonGlyph(el.secondaryGorgon),
      offset: at(gorgonGlyph(el.secondaryGorgon),
        { x: Math.max(0.05, carrier - 0.55), y: 0.24 }) },
    { glyph: fthoraGlyph(el.secondaryFthora),
      offset: at(fthoraGlyph(el.secondaryFthora),
        { x: Math.max(0.05, carrier - 0.55), y: 0.19 }) },
    { glyph: fthoraGlyph(el.tertiaryFthora),
      offset: at(fthoraGlyph(el.tertiaryFthora),
        { x: Math.max(0.05, carrier - 0.8), y: 0.19 }) },
    { glyph: accidentalGlyph(el.secondaryAccidental),
      offset: at(accidentalGlyph(el.secondaryAccidental),
        { x: Math.max(0.05, carrier - 0.55), y: 0.42 }) },
    { glyph: accidentalGlyph(el.tertiaryAccidental),
      offset: at(accidentalGlyph(el.tertiaryAccidental),
        { x: Math.max(0.05, carrier - 0.8), y: 0.42 }) },
    { glyph: vocal,
      offset: at(vocal, { x: carrier, y: -0.05 }),
      capRight: /heteron/i.test(el.vocal || "") &&
        /connectinglong|salt01/i.test(el.vocal || "") ? 0.27
        : /connecting/i.test(el.vocal || "") ? 0.18
        : /yfen/i.test(el.vocal || "") ? 0.3 : undefined },
  ];
  if (el.vareia) parts.push({ glyph: G.MODIFIER_GLYPH.vareia,
    offset: { x: -0.6, y: 0 } });
  if (el.breath) parts.push({ glyph: G.MODIFIER_GLYPH.breath,
    offset: { x: advance + 0.03, y: 0 } });
  if (el.stavros) parts.push({ glyph: G.MODIFIER_GLYPH.stavros,
    offset: { x: advance + 0.03, y: 0 } });
  return { advance: advance, reserves: inkReservesLocal(advance, parts) };
}
function tempoGlyphLocal(v) {
  if (!v) return "";
  var legacy = { agogiPoliArgi:"VerySlow", agogiArgoteri:"Slower",
    agogiArgi:"Slow", agogiMetria:"Moderate", agogiMesi:"Medium",
    agogiGorgi:"Quick", agogiGorgoteri:"Quicker",
    agogiPoliGorgi:"VeryQuick", agogiPoliArgiAbove:"VerySlowAbove",
    agogiArgoteriAbove:"SlowerAbove", agogiArgiAbove:"SlowAbove",
    agogiMetriaAbove:"ModerateAbove", agogiMesiAbove:"MediumAbove",
    agogiGorgiAbove:"QuickAbove", agogiGorgoteriAbove:"QuickerAbove",
    agogiPoliGorgiAbove:"VeryQuickAbove" };
  return (G.TEMPO_GLYPH || {})[legacy[v] || v] || "";
}
function martyriaPlaceLocal(note, rootGlyph, fthora, tempo) {
  var canonical = canonicalNoteLocal(note) || "Pa";
  var advance = (G.MARTYRIA_ADVANCE || {})[canonical] || 0.74;
  var baseKey = "Martyria" + canonical;
  var root = anchorOffsetLocal(baseKey, rootGlyph) ||
    { x: 0.52, y: /Low$/.test(canonical) ? -0.1 : 0.43 };
  var fthoraOffset = fthora
    ? (anchorOffsetLocal(baseKey, fthoraGlyph(fthora)) ||
      { x: 0.54, y: 0.15 }) : null;
  var tempoGlyph = tempoGlyphLocal(tempo);
  var tempoOffset = tempoGlyph
    ? (anchorOffsetLocal(baseKey, tempoGlyph) ||
      { x: advance * 0.7, y: -0.65 }) : null;
  return {
    advance: advance, root: root, fthora: fthoraOffset,
    tempo: tempoOffset,
    reserves: inkReservesLocal(advance, [
      { glyph: rootGlyph, offset: root },
      { glyph: fthoraGlyph(fthora), offset: fthoraOffset },
      { glyph: tempoGlyph, offset: tempoOffset, capRight: 0.14 },
    ]),
  };
}
function widthEmLocalGlobal(el) {
  if (el.type === "note") {
    var advance = (G.ADVANCE || {})[el.q] || 1.3;
    if (el.q === "Cross" || el.q === "Breath" ||
        /^Leimma/.test(el.q || ""))
      return Math.max(advance + 0.12, 0.5);
    var place = notePartsLocal(el);
    return Math.max(
      advance + place.reserves.left + place.reserves.right + 0.14,
      0.82, (el.lyrics || "").length * 0.3);
  }
  if (el.type === "martyria") {
    var mg = G.MARTYRIA_GLYPH[canonicalNoteLocal(el.note) || "Pa"] ||
      G.MARTYRIA_GLYPH.Pa;
    var rootGlyph = (G.MARTYRIA_ROOT_GLYPH || {})[
      normalizeRootLocal(el.rootSign)] || mg.root;
    var mp = martyriaPlaceLocal(el.note, rootGlyph, el.fthora, el.tempo);
    var sideTempo = 0;
    [el.tempoLeft, el.tempoRight].forEach(function (value) {
      if (value) sideTempo +=
        ((G.TEMPO_ADVANCE || {})[value] || 0.74) + 0.06;
    });
    var attached = (el.martyriaNeume
      ? ((G.ADVANCE || {})[el.martyriaNeume] || 1.3) + 0.1 : 0) + sideTempo;
    var rawLabel = isKnownNoteLocal(el.note)
      ? 0 : String(el.note || "").length * 0.24 + 0.3;
    return Math.max(attached + mp.advance + mp.reserves.left +
      mp.reserves.right + 0.08, rawLabel);
  }
  if (el.type === "barline") return 0.44;
  if (el.type === "symbol") return 0.74;
  if (el.type === "dropcap") return 1.05;
  if (el.type === "pagebreak") return 0.9;
  return 1.05;
}
function cellWidthStyleLocal(el) {
  return "width:calc(var(--neume-size) * " +
    widthEmLocalGlobal(el).toFixed(3) + ");";
}

// Reglajul fin vertical (mai sus / mai jos) + istoricul de invatare local:
// fiecare miscare se inregistreaza cu combinatia exacta, din repetari se
// nasc preseturile, cele confirmate se aplica la inserarile urmatoare.
var OFFSET_LABELS = { base:"semnul bazic", gorgon:"gorgon / argon",
  time:"timp (klasma, apli)", fthora:"fthora", vocal:"expresie vocala",
  accidental:"diesis / yfesis", ison:"indicator de ison", vareia:"vareia",
  stavros:"stavros", breath:"respiratie",
  root:"radacina martiriei (semn de glas)", tempo:"tempo / agogi pe martirie" };
var LEGACY_ROOTS = { HardChromaticPa: "Squiggle", HardChromaticDi: "Tilt",
  SoftChromaticDi: "SoftChromaticSquiggle",
  SoftChromaticKe: "SoftChromaticPaRootSign", Varys: "Zo",
  VarysLow: "ZoLow" };
function normalizeRootLocal(root) {
  if (!root) return root;
  // Octava radacinii se pastreaza: AlphaLow != Alpha.
  var name = String(root).trim().slice(0, 60).replace(/^ModeSign\./, "");
  return LEGACY_ROOTS[name] || name;
}
// Nota martiriei cu octava, ca in Neanes/web: ZoLow..KeLow, Zo..Ke,
// ZoHigh..KeHigh (forma Kratima Vu/Di). Necunoscutul ramane brut.
var MARTYRIA_NOTES_LOCAL = ["ZoLow","NiLow","PaLow","VuLow","GaLow",
  "DiLow","KeLow","Zo","Ni","Pa","Vu","Ga","Di","Ke","ZoHigh",
  "NiHigh","PaHigh","VuHigh","GaHigh","DiHigh","KeHigh"];
function canonicalNoteLocal(name) {
  if (!name) return name;
  var trimmed = String(name).trim().slice(0, 40);
  if (!trimmed) return undefined;
  var prime = trimmed.match(/^(Ni|Pa|Vu|Vou|Ga|Di|Thi|Ke|Zo)(′|')$/);
  if (prime) {
    var base1 = prime[1] === "Vou" ? "Vu" : prime[1] === "Thi" ? "Di" : prime[1];
    return base1 + "High";
  }
  var comma = trimmed.match(/^(Ni|Pa|Vu|Vou|Ga|Di|Thi|Ke|Zo),$/);
  if (comma) {
    var base2 = comma[1] === "Vou" ? "Vu" : comma[1] === "Thi" ? "Di" : comma[1];
    return base2 === "Zo" ? "Zo" : base2 + "Low";
  }
  return trimmed.replace(/^Thi(?=High$|Low$|$)/, "Di")
    .replace(/^Vou(?=High$|Low$|$)/, "Vu");
}
function isKnownNoteLocal(name) {
  return MARTYRIA_NOTES_LOCAL.indexOf(canonicalNoteLocal(name)) >= 0;
}
function baseNoteLocal(name) {
  return String(canonicalNoteLocal(name) || "Pa").replace(/(High|Low)$/, "");
}
function noteLabelLocal(name) {
  var canonical = canonicalNoteLocal(name);
  if (!canonical || !isKnownNoteLocal(canonical)) return name || "Pa";
  if (/High$/.test(canonical)) return baseNoteLocal(canonical) + " inalt";
  if (/Low$/.test(canonical)) return baseNoteLocal(canonical) + " jos";
  return canonical;
}
function noteToByzxLocal(name) {
  return String(canonicalNoteLocal(name) || "Pa")
    .replace(/^Di(?=High$|Low$|$)/, "Thi")
    .replace(/^Vu(?=High$|Low$|$)/, "Vou");
}
function rootSignForScaleLocal(scale, note) {
  var step = noteStepLocal(note);
  var low = step < -2;
  if (scale === "HardChromatic") {
    var hard = step % 2 === 0 ? "Squiggle" : "Tilt";
    return low ? hard + "Low" : hard;
  }
  if (scale === "SoftChromatic") {
    var soft = step % 2 === 0
      ? "SoftChromaticPaRootSign" : "SoftChromaticSquiggle";
    return low ? soft + "Low" : soft;
  }
  // Hartile Neanes (LayoutService *RootSignMap): tabelul diatonic
  // cu suprascrierile fiecarei scari, pe treapta de la Pa=0. Cele
  // cinci enarmonice si Spathi/SpathiGa sunt distincte.
  var overrides = {
    Zygos: { "0":"Squiggle", "1":"Zygos", "2":"Squiggle", "3":"Zygos" },
    Kliton: { "0":"Delta", "1":"Alpha", "2":"Legetos", "3":"Nana" },
    Spathi: { "3":"Squiggle", "5":"Nana", "6":"DeltaDotted" },
    SpathiGa: { "0":"DeltaDotted", "1":"AlphaDotted", "3":"Tilt",
      "4":"Squiggle" },
    EnharmonicGa: { "-1":"Nana", "0":"Delta", "1":"Alpha" },
    EnharmonicZo: { "-2":"Nana" },
    EnharmonicZoHigh: { "5":"Nana" },
    EnharmonicVou: { "1":"Nana", "-2":"Nana" },
    EnharmonicVouHigh: { "6":"DeltaDotted", "7":"Alpha", "8":"Nana" }
  }[scale];
  if (overrides && overrides[String(step)]) return overrides[String(step)];
  return ({ "-9":"NanaLow", "-8":"DeltaLow", "-7":"AlphaLow",
    "-6":"LegetosLow", "-5":"NanaLow", "-4":"DeltaLow", "-3":"AlphaLow",
    "-2":"Zo", "-1":"Delta", "0":"Alpha", "1":"Legetos", "2":"Nana",
    "3":"DeltaDotted", "4":"AlphaDotted", "5":"Legetos", "6":"Nana",
    "7":"Alpha", "8":"Legetos", "9":"Nana", "10":"DeltaDotted",
    "11":"AlphaDotted" })[String(step)] || "Alpha";
}
// Martiriile auto-calculate urmeaza intervalele, cu octava; cele
// scrise de mana nu se ating.
function recalcAutoLocal(elements) {
  var step = 0;
  (elements || []).forEach(function (el) {
    if (!el) return;
    if (el.type === "note") {
      step += (G.INTERVAL || {})[el.q] || 0;
    } else if (el.type === "modekey") {
      if (isKnownNoteLocal(el.note)) step = noteStepLocal(el.note);
    } else if (el.type === "martyria") {
      if (el.auto) {
        var note = stepNameLocal(Math.max(-9, Math.min(11, step)));
        if (note !== el.note) {
          el.note = note;
          el.rootSign = rootSignForScaleLocal(el.scale, note);
        }
      }
      if (isKnownNoteLocal(el.note)) step = noteStepLocal(el.note);
      if (el.martyriaNeume) step += (G.INTERVAL || {})[el.martyriaNeume] || 0;
    }
  });
  return elements;
}
function normalizeLocalElements(elements) {
  // Stavrosul și respirația sunt neume separate (Cross/Breath, ca în
  // Neanes): forma atașată veche se desparte la încărcare.
  var out = [];
  (elements || []).forEach(function (el) {
    if (el && el.rootSign) el.rootSign = normalizeRootLocal(el.rootSign);
    // Numele Neanes cu octava: ThiHigh = Di inalt, VouLow = Vu jos.
    // Fara canonicalizare, socoteala martiriilor se deplaseaza.
    if (el && el.note) el.note = canonicalNoteLocal(el.note);
    if (el && el.ison) el.ison = canonicalNoteLocal(el.ison);
    if (el && el.type === "martyria") {
      if (el.alignRight !== true) delete el.alignRight;
      if (typeof el.auto !== "boolean") delete el.auto;
      if (el.martyriaNeume) {
        el.martyriaNeume = String(el.martyriaNeume).trim().slice(0, 60);
        if (!el.martyriaNeume) delete el.martyriaNeume;
      }
    } else if (el) {
      delete el.alignRight; delete el.auto; delete el.martyriaNeume;
    }
    if (!el || el.type !== "note" || (!el.stavros && !el.breath)) {
      out.push(el); return;
    }
    var hadStavros = el.stavros, hadBreath = el.breath;
    var lineBreak = el.lineBreak;
    delete el.stavros; delete el.breath; delete el.lineBreak;
    out.push(el);
    var rests = [];
    if (hadBreath) rests.push("Breath");
    if (hadStavros) rests.push("Cross");
    rests.forEach(function (q, i) {
      var rest = { id: String(el.id || "el") + "-" + q.toLowerCase(),
        type: "note", q: q };
      if (i === rests.length - 1 && lineBreak) rest.lineBreak = true;
      out.push(rest);
    });
  });
  return recalcAutoLocal(out);
}
function offsetStyle(el, target) {
  var steps = el.offsets && el.offsets[target];
  if (!steps) return "";
  return "transform:translateY(calc(var(--neume-size) * " +
    (steps * 0.03).toFixed(3) + "));";
}
function presentTargets(el) {
  if (el.type === "martyria" || el.type === "modekey") {
    var martyriaTargets = ["base", "root"];
    if (el.fthora) martyriaTargets.push("fthora");
    if (el.tempo || el.tempoLeft || el.tempoRight)
      martyriaTargets.push("tempo");
    return martyriaTargets;
  }
  if (el.type !== "note") return ["base"];
  var targets = ["base"];
  if (el.gorgon) targets.push("gorgon");
  if (el.time) targets.push("time");
  if (el.fthora) targets.push("fthora");
  if (el.vocal) targets.push("vocal");
  if (el.accidental) targets.push("accidental");
  if (el.ison) targets.push("ison");
  if (el.vareia) targets.push("vareia");
  if (el.stavros) targets.push("stavros");
  if (el.breath) targets.push("breath");
  if (el.secondaryGorgon) targets.push("secondaryGorgon");
  if (el.secondaryFthora) targets.push("secondaryFthora");
  if (el.tertiaryFthora) targets.push("tertiaryFthora");
  if (el.secondaryAccidental) targets.push("secondaryAccidental");
  if (el.tertiaryAccidental) targets.push("tertiaryAccidental");
  return targets;
}
var DEFAULT_ROOT_LOCAL = { ZoLow:"NanaLow", NiLow:"DeltaLow",
  PaLow:"AlphaLow", VuLow:"LegetosLow", GaLow:"NanaLow",
  DiLow:"DeltaLow", KeLow:"AlphaLow", Zo:"Zo", Ni:"Delta",
  Pa:"Alpha", Vu:"Legetos", Ga:"Nana", Di:"DeltaDotted",
  Ke:"AlphaDotted", ZoHigh:"Legetos", NiHigh:"Nana", PaHigh:"Alpha",
  VuHigh:"Legetos", GaHigh:"Nana", DiHigh:"DeltaDotted",
  KeHigh:"AlphaDotted" };
var TEMPO_LEGACY_LOCAL = { agogiPoliArgi:"VerySlow",
  agogiArgoteri:"Slower", agogiArgi:"Slow", agogiMetria:"Moderate",
  agogiMesi:"Medium", agogiGorgi:"Quick", agogiGorgoteri:"Quicker",
  agogiPoliGorgi:"VeryQuick", agogiPoliArgiAbove:"VerySlowAbove",
  agogiArgoteriAbove:"SlowerAbove", agogiArgiAbove:"SlowAbove",
  agogiMetriaAbove:"ModerateAbove", agogiMesiAbove:"MediumAbove",
  agogiGorgiAbove:"QuickAbove", agogiGorgoteriAbove:"QuickerAbove",
  agogiPoliGorgiAbove:"VeryQuickAbove" };
function elementBaseKeyLocal(el) {
  if (el.type === "note") return el.q || "Ison";
  if (el.type === "martyria")
    return "Martyria:" + (canonicalNoteLocal(el.note) || el.note || "Pa");
  if (el.type === "modekey")
    return "ModeKey:" + (el.templateId || 0) + ":" +
      (canonicalNoteLocal(el.note) || el.note || "Pa") + ":" +
      (normalizeRootLocal(el.rootSign) || "") + ":" +
      (el.martyriaSign || "");
  if (el.type === "symbol") return "Symbol:" + (el.content || "");
  return el.type;
}
function signValueOf(el, target) {
  if (target === "base") return elementBaseKeyLocal(el);
  if (target === "vareia") return el.vareia ? "Vareia" : "";
  if (target === "stavros") return el.stavros ? "Stavros" : "";
  if (target === "breath") return el.breath ? "Breath" : "";
  if (target === "root") {
    if (el.type !== "martyria" && el.type !== "modekey") return "";
    return normalizeRootLocal(el.rootSign) ||
      DEFAULT_ROOT_LOCAL[canonicalNoteLocal(el.note) || "Pa"] || "Alpha";
  }
  if (target === "tempo") {
    var tempo = el.tempo || el.tempoLeft || el.tempoRight || "";
    return TEMPO_LEGACY_LOCAL[tempo] || tempo;
  }
  var value = el[target] || "";
  if (target === "gorgon") {
    if (value === "Gorgon") return "Gorgon_Top";
    if (value === "DiArgon") return "Hemiolion";
    if (value === "TriArgon") return "Diargon";
  }
  if (target === "time") {
    if (value === "Klasma_Bottom") return value;
    if (value.indexOf("Klasma") === 0) return "Klasma_Top";
    if (value === "Hapli") return "Apli";
  }
  if (target === "ison") return canonicalNoteLocal(value) || "";
  return value;
}
function sideOf(target, value) {
  var v = String(value || "").toLowerCase();
  if (/_bottom$/.test(v) || /below$/.test(v)) return "jos";
  if (/_top$/.test(v) || /above$/.test(v)) return "sus";
  if (target === "root") return /low$/.test(v) ? "sus" : "jos";
  if (["apli","dipli","tripli","tetrapli","heteron","heteronconnecting",
    "heteronconnectinglong"].indexOf(v) >= 0)
    return "jos";
  if (["koronis","psifiston","psifistonslanted","antikenoma","omalon",
    "omalonconnecting","endofonon","vareia"].indexOf(v) >= 0) return "sus";
  if (target === "gorgon" || target === "ison") return "sus";
  return "automat";
}
function comboKeyOf(el, target) {
  var baseQ = elementBaseKeyLocal(el);
  var value = signValueOf(el, target);
  return { baseQ: baseQ, signValue: value, side: sideOf(target, value),
    comboKey: baseQ + "|" + target + "|" + value + "|" + sideOf(target, value) };
}
function recordLearning(kind, summary, detail, elementIndex) {
  if (!Array.isArray(data.learningEvents)) data.learningEvents = [];
  data.learningEvents.push({
    id: 0, clientEventId: uid("learn"),
    documentId: doc() ? doc().id : null,
    documentTitle: doc() ? doc().title : "",
    kind: kind, summary: summary,
    detailJson: JSON.stringify(detail || {}),
    beforeJson: "", afterJson: "",
    elementId: detail && detail.elementId ? detail.elementId : "",
    elementIndex: elementIndex == null ? null : elementIndex,
    selectionLabel: "", createdAt: new Date().toISOString()
  });
}
function learnPresetLocal(el, target, steps, elementIndex) {
  var combo = comboKeyOf(el, target);
  if (!Array.isArray(data.placementPresets)) data.placementPresets = [];
  var seen = {}, samples = [];
  (data.learningEvents || []).slice().reverse().forEach(function (event) {
    if (event.kind !== "reglaj_vertical") return;
    var detail;
    try { detail = JSON.parse(event.detailJson || "{}"); } catch (e) { return; }
    if (detail.comboKey !== combo.comboKey) return;
    var key = (event.documentId || 0) + ":" + event.elementId;
    if (event.elementId && seen[key]) return;
    seen[key] = true;
    samples.push(detail.offsetSteps);
  });
  if (!samples.length) samples.push(steps);
  var sorted = samples.slice().sort(function (a, b) { return a - b; });
  var median = sorted[Math.floor(sorted.length / 2)];
  var spread = sorted[sorted.length - 1] - sorted[0];
  var preset = null;
  data.placementPresets.forEach(function (item) {
    if (item.comboKey === combo.comboKey) preset = item;
  });
  if (!preset) {
    preset = { id: 0, comboKey: combo.comboKey, baseQ: combo.baseQ,
      signKind: target, signValue: combo.signValue, side: combo.side,
      offsetSteps: median, samples: samples.length,
      status: samples.length >= 2 && spread <= 2 ? "propus" : "observare",
      source: "invatare locala", updatedAt: new Date().toISOString() };
    data.placementPresets.push(preset);
  } else if (preset.status !== "confirmat" && preset.status !== "corectat") {
    preset.offsetSteps = median;
    preset.samples = samples.length;
    preset.status = samples.length >= 2 && spread <= 2 ? "propus" : "observare";
    preset.updatedAt = new Date().toISOString();
  }
  return preset;
}
function applyConfirmedPresetsLocal(el) {
  if (!Array.isArray(data.placementPresets)) return el;
  var offsets = {};
  Object.keys(el.offsets || {}).forEach(function (key) { offsets[key] = el.offsets[key]; });
  presentTargets(el).forEach(function (target) {
    if (offsets[target] !== undefined) return;
    var combo = comboKeyOf(el, target);
    var signComboKey = "*|" + target + "|" + combo.signValue + "|" +
      combo.side;
    var exact = null, signLevel = null;
    data.placementPresets.forEach(function (preset) {
      if (preset.status !== "confirmat" && preset.status !== "corectat")
        return;
      if (preset.comboKey === combo.comboKey) exact = preset;
      if (target !== "base" && preset.comboKey === signComboKey)
        signLevel = preset;
    });
    var chosen = exact || signLevel;
    if (chosen && chosen.offsetSteps !== 0)
      offsets[target] = chosen.offsetSteps;
  });
  if (Object.keys(offsets).length) el.offsets = offsets;
  return el;
}
var offsetTargetLocal = "base";
function adjustOffsetLocal(delta) {
  var d = doc();
  var el = selection != null ? d.elements[selection] : null;
  if (!el) return;
  var targets = presentTargets(el);
  var target = targets.indexOf(offsetTargetLocal) >= 0 ? offsetTargetLocal : "base";
  var current = (el.offsets && el.offsets[target]) || 0;
  var next = delta === "reset" ? 0 :
    Math.max(-24, Math.min(24, current + delta));
  if (next === current) return;
  var offsets = {};
  Object.keys(el.offsets || {}).forEach(function (key) { offsets[key] = el.offsets[key]; });
  if (next === 0) delete offsets[target]; else offsets[target] = next;
  if (Object.keys(offsets).length) el.offsets = offsets; else delete el.offsets;
  var combo = comboKeyOf(el, target);
  recordLearning("reglaj_vertical",
    "Mutat " + (next < current ? "mai sus" : "mai jos") + ": " +
      (OFFSET_LABELS[target] || target) +
      (combo.signValue && target !== "base" ? " " + combo.signValue : "") +
      " (" + combo.side + ") pe " + combo.baseQ + " -> " +
      (next === 0 ? "pozitia automata (0 trepte)" :
        Math.abs(next) + " trepte mai " + (next < 0 ? "sus" : "jos") +
        " (" + (next > 0 ? "+" : "") + next + ")") +
      ", pozitia " + (selection + 1) + " (workspace local)",
    { target: target, baseQ: combo.baseQ, signValue: combo.signValue,
      side: combo.side, comboKey: combo.comboKey, fromSteps: current,
      offsetSteps: next, elementId: el.id },
    selection);
  learnPresetLocal(el, target, next, selection);
  save(); renderScore(); renderSelected();
}

function cellHtml(el, index) {
  var sel = (selection === index ||
    (selectionRangeLocal && index >= selectionRangeLocal.start &&
     index <= selectionRangeLocal.end)) ? " selected" : "";
  var unc = issuesActiveLocal && el.uncertain ? " uncertain" : "";
  var flagMark = issuesActiveLocal && flaggedLocal[index]
    ? '<span class="flag-mark" aria-hidden="true">⚑</span>' : "";
  if (issuesActiveLocal && issuesLocal.some(function (issue) {
    return issue.index === index;
  })) unc += " issue-bad";
  if (videoLocal && videoLocal.phase === "after" &&
      videoLocal.steps[videoLocal.cursor] &&
      videoLocal.steps[videoLocal.cursor].index === index &&
      videoLocal.steps[videoLocal.cursor].afterEl) {
    el = videoLocal.steps[videoLocal.cursor].afterEl;
  }
  if (el.type === "text" || el.type === "modekey") {
    var mkGlyph = "";
    if (el.type === "modekey") {
      var mkRoot = (G.MARTYRIA_ROOT_GLYPH || {})[
        normalizeRootLocal(el.rootSign)] || "";
      var mkPlace = martyriaPlaceLocal(el.note, mkRoot, el.fthora);
      mkGlyph = '<span class="stack font-neanes rubric" style="font-size:30px;' +
        "margin-left:calc(30px * " + mkPlace.reserves.left.toFixed(3) +
        ");margin-right:calc(30px * " + mkPlace.reserves.right.toFixed(3) +
        ");" + offsetStyle(el, "base").replace(
          "var(--neume-size)", "30px") + '">' +
        (isKnownNoteLocal(el.note)
          ? ((G.MARTYRIA_NOTE_GLYPH || {})[
              canonicalNoteLocal(el.note)] || "")
          : '<span style="font-family:system-ui;font-weight:700;' +
            'font-size:15px;color:var(--rubric)">' +
            esc(el.note || "?") + "</span>") +
        '<span class="overlay" style="left:calc(30px * ' +
        mkPlace.root.x.toFixed(3) + ");top:calc(30px * " +
        mkPlace.root.y.toFixed(3) + ");" +
        offsetStyle(el, "root").replace("var(--neume-size)", "30px") +
        '">' + mkRoot + "</span>" +
        (el.fthora && mkPlace.fthora
          ? '<span class="overlay" style="left:calc(30px * ' +
            mkPlace.fthora.x.toFixed(3) + ");top:calc(30px * " +
            mkPlace.fthora.y.toFixed(3) + ");" +
            offsetStyle(el, "fthora").replace("var(--neume-size)", "30px") +
            '">' + fthoraGlyph(el.fthora) + "</span>" : "") + "</span> ";
    }
    return '<div class="fullrow"><button type="button" class="cell' + sel +
      '" data-index="' + index + '" style="width:100%;padding:6px 8px">' + flagMark + '' + mkGlyph +
      '<span class="font-greek" style="font-size:19px;font-weight:bold;' +
      (el.type === "modekey" ? "color:var(--rubric)" : "") + '">' +
      esc(el.content || "") + "</span></button></div>";
  }
  if (el.type === "pagebreak") {
    var nextEl = doc().elements[index + 1];
    if (nextEl && nextEl.type === "dropcap") {
      return '<div class="fullrow" style="color:var(--rubric);font-family:system-ui;' +
        'font-size:12px">— rupere de pagină —</div>';
    }
    return '<button type="button" class="cell' + sel + '" data-index="' +
      index + '" title="Rupere de pagină fără majusculă decorativă după ' +
      'ea — partitura curge continuu, fără întrerupere">' + flagMark +
      '<span style="border:1px dashed var(--rubric);border-radius:4px;' +
      'padding:0 4px;font-family:system-ui;font-size:10px;' +
      'font-weight:600;color:var(--rubric)">pagină</span>' +
      '<span class="lyrics"></span></button>';
  }
  if (el.type === "dropcap") {
    return '<button type="button" class="cell' + sel + '\" data-index=\"' + index + '\" style="' + cellWidthStyleLocal(el) + '">' + flagMark + '<span class="font-greek dropcap">' + esc(el.content || "") +
      '</span><span class="lyrics"></span></button>';
  }
  if (el.type === "barline" || el.type === "symbol") {
    var glyph = el.type === "barline"
      ? (G.BARLINE_GLYPH[el.content || "single"] || G.BARLINE_GLYPH.single)
      : ((G.SYMBOL_GLYPH[el.content || ""] || {}).glyph || "?");
    var aboveStyle = el.type === "barline" && /Above$/.test(el.content || "")
      ? ";display:inline-block;transform:translateX(calc(var(--neume-size) * 0.22))"
      : "";
    return '<button type="button" class="cell' + sel + '\" data-index=\"' + index + '\" style="' + cellWidthStyleLocal(el) + '">' + flagMark + '<span class="font-neanes" style="font-size:var(--neume-size);display:inline-block;' + offsetStyle(el, "base") + aboveStyle + '">' + glyph +
      '</span><span class="lyrics"></span></button>';
  }
  if (el.type === "martyria") {
    var canonical = canonicalNoteLocal(el.note) || "Pa";
    var known = isKnownNoteLocal(canonical);
    var mg = G.MARTYRIA_GLYPH[canonical] || G.MARTYRIA_GLYPH.Pa;
    var rootGlyph = (G.MARTYRIA_ROOT_GLYPH || {})[
      normalizeRootLocal(el.rootSign)] || mg.root;
    var martyriaBad = (issuesActiveLocal &&
      typeof martyriaBadLocal !== "undefined" &&
      martyriaBadLocal[index]) ? "outline:2px solid #d9a400;background:rgba(250,204,21,.22);" : "";
    var mp = martyriaPlaceLocal(el.note, rootGlyph, el.fthora, el.tempo);
    var tempoLeftHtml = el.tempoLeft && tempoGlyphLocal(el.tempoLeft)
      ? '<span class="font-neanes rubric" style="font-size:var(--neume-size);display:inline-block;' +
        offsetStyle(el, "tempo") + '">' +
        tempoGlyphLocal(el.tempoLeft) + "</span>" : "";
    var tempoRightHtml = el.tempoRight && tempoGlyphLocal(el.tempoRight)
      ? '<span class="font-neanes rubric" style="font-size:var(--neume-size);display:inline-block;' +
        offsetStyle(el, "tempo") + '">' +
        tempoGlyphLocal(el.tempoRight) + "</span>" : "";
    var attachedHtml = el.martyriaNeume
      ? '<span class="font-neanes" style="font-size:var(--neume-size)">' +
        ((G.GLYPH || {})[el.martyriaNeume] ||
          esc(el.martyriaNeume)) + "</span>" : "";
    var alignStyle = el.alignRight && !el.martyriaNeume
      ? "align-self:flex-end;margin-right:calc(var(--neume-size) * " +
        (mp.reserves.right + 0.04).toFixed(3) + ");"
      : "align-self:flex-start;margin-left:calc(var(--neume-size) * " +
        (mp.reserves.left + 0.04).toFixed(3) + ");";
    var noteHtml = known
      ? '<span class="stack font-neanes rubric" style="font-size:var(--neume-size)">' +
        mg.note + '<span class="overlay" style="left:calc(var(--neume-size) * ' +
        mp.root.x.toFixed(3) + ");top:calc(var(--neume-size) * " +
        mp.root.y.toFixed(3) + ");" + offsetStyle(el, "root") + '">' +
        rootGlyph + "</span>" +
        (el.fthora && mp.fthora
          ? '<span class="overlay" style="left:calc(var(--neume-size) * ' +
            mp.fthora.x.toFixed(3) + ");top:calc(var(--neume-size) * " +
            mp.fthora.y.toFixed(3) + ");" + offsetStyle(el, "fthora") +
            '">' + fthoraGlyph(el.fthora) + "</span>" : "") +
        (el.tempo && mp.tempo
          ? '<span class="overlay" style="left:calc(var(--neume-size) * ' +
            mp.tempo.x.toFixed(3) + ");top:calc(var(--neume-size) * " +
            mp.tempo.y.toFixed(3) + ");" + offsetStyle(el, "tempo") +
            '">' + tempoGlyphLocal(el.tempo) + "</span>" : "") + "</span>"
      : '<span style="font-family:system-ui;font-weight:700;' +
        'font-size:calc(var(--neume-size) * 0.42);color:var(--rubric)">' +
        esc(el.note || "?") + "</span>";
    return '<button type="button" class="cell' + sel + '" data-index="' + index +
      '" style="' + cellWidthStyleLocal(el) + martyriaBad +
      '" title="Martirie ' + esc(noteLabelLocal(el.note)) +
      (el.alignRight ? " (aliniata la dreapta)" : "") +
      (el.auto ? " (auto)" : "") +
      (martyriaBad ? " — de verificat: nu cade pe sunetul calculat" : "") + '">' + flagMark +
      '<span style="display:flex;align-items:flex-end;' + alignStyle +
      offsetStyle(el, "base") + '">' + tempoLeftHtml + attachedHtml +
      noteHtml + tempoRightHtml + "</span>" +
      '<span class="lyrics"></span></button>';
  }
  var M = G.MODIFIER_GLYPH;
  var overlays = "";
  var placeLocal = notePartsLocal(el);
  var carrierLocal = placeLocal.advance * 0.52;
  if (el.measureNumber) {
    var measureGlyph = (G.MEASURE_GLYPH || {})[el.measureNumber] || "";
    var measureText = (G.MEASURE_BEATS || {})[el.measureNumber] ||
      el.measureNumber;
    var mdx = Number(el.measureNumberOffsetX) || 0;
    var mdy = Number(el.measureNumberOffsetY) || 0;
    overlays += '<span class="overlay" style="' +
      markStyleLocal(el.q, measureGlyph, el, "measure",
        { x: 0.17, y: -0.1 }) +
      ((mdx || mdy) ? "transform:translate(calc(var(--neume-size) * " +
        mdx + "),calc(var(--neume-size) * " + mdy + "));" : "") + '">' +
      (measureGlyph || ('<span style="font-family:system-ui,sans-serif;' +
        'font-weight:700;font-size:calc(var(--neume-size) * 0.42);' +
        'display:inline-block;transform:translate(-50%,-2.05em)">' +
        esc(String(measureText)) + "</span>")) + "</span>";
  }
  if (el.vareia) overlays += '<span class="overlay" style="left:calc(var(--neume-size) * -0.6);top:0;' +
    offsetStyle(el, "vareia") + '">' + M.vareia + "</span>";
  if (el.ison) overlays += '<span class="overlay rubric" style="' +
    markStyleLocal(el.q, G.ISON_GLYPH[el.ison], el, "ison",
      { x: carrierLocal, y: 0.08 }) + '">' +
    (G.ISON_GLYPH[el.ison] || "") + "</span>";
  if (el.gorgon) overlays += '<span class="overlay rubric" style="' +
    markStyleLocal(el.q, gorgonGlyph(el.gorgon), el, "gorgon",
      { x: carrierLocal,
        y: /bottom/i.test(el.gorgon) ? 0.14 : 0.3 }) + '">' +
    gorgonGlyph(el.gorgon) + "</span>";
  if (el.time) overlays += '<span class="overlay rubric" style="' +
    markStyleLocal(el.q, timeGlyph(el.time), el, "time",
      { x: carrierLocal, y: 0.1 }) + '">' + timeGlyph(el.time) + "</span>";
  if (el.accidental) overlays += '<span class="overlay rubric" style="' +
    markStyleLocal(el.q, accidentalGlyph(el.accidental), el, "accidental",
      { x: carrierLocal, y: 0 }) + '">' +
    accidentalGlyph(el.accidental) + "</span>";
  if (el.fthora) overlays += '<span class="overlay rubric" style="' +
    markStyleLocal(el.q, fthoraGlyph(el.fthora), el, "fthora",
      { x: carrierLocal,
        y: el.fthora.indexOf("_Bottom") >= 0 ? 0.12 : 0.25 }) + '">' +
    fthoraGlyph(el.fthora) + "</span>";
  // Semnele secundare/terțiare, pe ancorele componentelor lor.
  if (el.secondaryGorgon) overlays +=
    '<span class="overlay rubric" style="' +
    markStyleLocal(el.q, gorgonGlyph(el.secondaryGorgon), el,
      "secondaryGorgon",
      { x: Math.max(0.05, carrierLocal - 0.55), y: 0.24 }) + '">' +
    gorgonGlyph(el.secondaryGorgon) + "</span>";
  if (el.secondaryFthora) overlays +=
    '<span class="overlay rubric" style="' +
    markStyleLocal(el.q, fthoraGlyph(el.secondaryFthora), el,
      "secondaryFthora",
      { x: Math.max(0.05, carrierLocal - 0.55), y: 0.19 }) + '">' +
    fthoraGlyph(el.secondaryFthora) + "</span>";
  if (el.tertiaryFthora) overlays +=
    '<span class="overlay rubric" style="' +
    markStyleLocal(el.q, fthoraGlyph(el.tertiaryFthora), el,
      "tertiaryFthora",
      { x: Math.max(0.05, carrierLocal - 0.8), y: 0.19 }) + '">' +
    fthoraGlyph(el.tertiaryFthora) + "</span>";
  if (el.secondaryAccidental) overlays +=
    '<span class="overlay rubric" style="' +
    markStyleLocal(el.q, accidentalGlyph(el.secondaryAccidental), el,
      "secondaryAccidental",
      { x: Math.max(0.05, carrierLocal - 0.55), y: 0.42 }) + '">' +
    accidentalGlyph(el.secondaryAccidental) + "</span>";
  if (el.tertiaryAccidental) overlays +=
    '<span class="overlay rubric" style="' +
    markStyleLocal(el.q, accidentalGlyph(el.tertiaryAccidental), el,
      "tertiaryAccidental",
      { x: Math.max(0.05, carrierLocal - 0.8), y: 0.42 }) + '">' +
    accidentalGlyph(el.tertiaryAccidental) + "</span>";
  var vocal = vocalGlyph(el.vocal);
  if (vocal) overlays += '<span class="overlay' +
    (el.vocal && el.vocal.indexOf("Heteron") === 0 ? " rubric" : "") +
    '" style="' +
    markStyleLocal(el.q, vocal, el, "vocal",
      { x: carrierLocal, y: -0.05 }) + '">' + vocal + "</span>";
  if (el.breath) overlays += '<span class="overlay" style="left:calc(var(--neume-size) * ' +
    (placeLocal.advance + 0.03).toFixed(3) + ');top:0;' +
    offsetStyle(el, "breath") + '">' + M.breath + "</span>";
  if (el.stavros) overlays += '<span class="overlay" style="left:calc(var(--neume-size) * ' +
    (placeLocal.advance + 0.03).toFixed(3) + ');top:0;' +
    offsetStyle(el, "stavros") + '">' + M.stavros + "</span>";
  var lyrics = el.lyrics ? esc(el.lyrics) + (el.hyphen ? "-" : "")
    : (el.melisma ? "‾" : "");
  return '<button type="button" class="cell' + sel + unc + '" data-index="' +
    index + '" style="' + cellWidthStyleLocal(el) +
    '" title="' + esc(el.q || "") +
    (issuesActiveLocal && flaggedLocal[index]
      ? " — steguleț galben: sugestie, opțiunile apar în chat"
      : "") + '">' + flagMark +
    '<span class="stack font-neanes" style="font-size:var(--neume-size);' +
    "align-self:flex-start;margin-left:calc(var(--neume-size) * " +
    (placeLocal.reserves.left + 0.03).toFixed(3) + ')">' +
    '<span style="display:inline-block;' + offsetStyle(el, "base") + '">' +
    (G.GLYPH[el.q || ""] || "?") + "</span>" + overlays + "</span>" +
    '<span class="lyrics font-greek" data-lyrics-for="' + index + '">' +
    lyrics + "</span></button>";
}
function pageSetupOf(d) {
  try { return JSON.parse(d.pageSetupJson || "{}"); } catch (e) { return {}; }
}
function justifyOn(d) {
  return pageSetupOf(d).justify !== false;
}
function renderScore() {
  flaggedLocal = {};
  allSuggestionsLocal().forEach(function (issue) {
    flaggedLocal[issue.index] = true;
  });
  var d = doc();
  var clean = !!pageSetupOf(d).cleanSheet;
  var boxes = pageSetupOf(d).boxesChosen === true && pageSetupOf(d).showElementBoxes === true;
  var gapMm = Number(pageSetupOf(d).neumeGapMm);
  var scoreEl = document.getElementById("score");
  var gapChosenLocal = pageSetupOf(d).gapChosen === true;
  var gapStdLocal = -0.75;
  if (!isFinite(gapMm) || (!gapChosenLocal && gapMm >= 0)) gapMm = gapStdLocal;
  gapMm = Math.max(-2, Math.min(4, gapMm));
  scoreEl.style.setProperty("--neume-gap", gapMm + "mm");
  scoreEl.classList.toggle("boxes", boxes);
  var btn = document.getElementById("cleanSheetBtn");
  if (btn) btn.setAttribute("aria-pressed", String(clean));
  var boxesBtn = document.getElementById("boxesBtn");
  if (boxesBtn) {
    boxesBtn.setAttribute("aria-pressed", String(boxes));
    boxesBtn.textContent = boxes ? "Căsuțe pornite" : "Căsuțe oprite";
  }
  var justifyBtn = document.getElementById("tbJustify");
  if (justifyBtn)
    justifyBtn.setAttribute("aria-pressed", String(justifyOn(d)));
  var html = "<h2 class='font-greek'>" + esc(d.title) + "</h2>";
  if (d.author && !clean)
    html += "<p class='author font-greek'>" + esc(d.author) + "</p>";
  // Paginatia ca in Neanes (ca in web): randurile se calculeaza din
  // setarile de pagina ale fisierului (format, margini, marimea
  // neumelor), standard −0,75 mm intre casute; randurile pline justify la
  // marginea dreapta, ultimul rand al paragrafului natural. Capetele
  // manuale de rand/pagina se respecta; titlul si martiria initiala
  // au rand propriu, majuscula decorativa incepe paragraf nou.
  var setupLocal = pageSetupOf(d);
  var repairLocal = setupLocal.unitsMm !== true;
  function setupNumLocal(v, fallback) {
    var n = Number(v);
    if (!isFinite(n)) return fallback;
    if (repairLocal && Math.abs(n - Math.round(n)) > 0.02) n = n * 72 / 96;
    return n;
  }
  var pageWLocal = setupLocal.pageSize === "A5" ? 148
    : setupLocal.pageSize === "Letter" ? 216 : 210;
  if (setupLocal.orientation === "landscape")
    pageWLocal = setupLocal.pageSize === "A5" ? 210
      : setupLocal.pageSize === "Letter" ? 279 : 297;
  var contentLocal = pageWLocal
    - setupNumLocal(setupLocal.marginLeft, 16)
    - setupNumLocal(setupLocal.marginRight, 16);
  var columnsLocal = Math.max(1, Math.min(3,
    Math.round(Number(setupLocal.columns) || 1)));
  contentLocal = (contentLocal - (columnsLocal - 1)
    * setupNumLocal(setupLocal.columnGap, 10)) / columnsLocal;
  var neumeLocal = setupNumLocal(setupLocal.neumeSize, 24);
  // Impachetare dupa latimea reala a glifelor (avansurile fontului
  // Neanes, em), ca in aplicatia web: rand plin justify la marginea
  // dreapta, standard −0,75 mm, ultimul rand natural, fara orfan.
  var ADV_LOCAL = {"Ison":1.524,"Oligon":1.515,"OligonPlusKentima":1.794,"OligonPlusKentimaBelow":1.515,"OligonPlusKentimaAbove":1.515,"OligonPlusHypsiliRight":1.515,"OligonPlusHypsiliLeft":1.515,"OligonPlusKentimaPlusHypsiliRight":1.515,"OligonPlusKentimaPlusHypsiliMiddle":1.515,"OligonPlusDoubleHypsili":1.515,"OligonPlusKentemataPlusDoubleHypsili":1.596,"OligonPlusKentimaPlusDoubleHypsiliRight":1.577,"OligonPlusKentimaPlusDoubleHypsiliLeft":1.517,"OligonPlusTripleHypsili":1.58,"OligonPlusKentemataPlusTripleHypsili":1.58,"OligonPlusKentimaPlusTripleHypsili":1.58,"OligonPlusIson":1.515,"OligonPlusApostrophos":1.515,"OligonPlusHyporoe":1.515,"OligonPlusElaphron":1.519,"OligonPlusElaphronPlusApostrophos":1.515,"OligonPlusHamili":1.515,"IsonPlusApostrophos":1.277,"Apostrophos":0.703,"DoubleApostrophos":1.177,"Hyporoe":0.4,"Elaphron":1.243,"RunningElaphron":1.752,"ElaphronPlusApostrophos":1.243,"Hamili":1.113,"HamiliPlusApostrophos":1.113,"HamiliPlusElaphron":1.24,"HamiliPlusElaphronPlusApostrophos":1.243,"DoubleHamili":1.107,"DoubleHamiliPlusApostrophos":1.107,"DoubleHamiliPlusElaphron":1.174,"DoubleHamiliPlusElaphronPlusApostrophos":1.174,"TripleHamili":1.006,"PetastiWithIson":1.318,"Petasti":1.243,"PetastiPlusOligon":1.367,"PetastiPlusKentimaAbove":1.236,"PetastiPlusHypsiliRight":1.236,"PetastiPlusHypsiliLeft":1.236,"PetastiPlusKentimaPlusHypsiliRight":1.234,"PetastiPlusKentimaPlusHypsiliMiddle":1.236,"PetastiPlusDoubleHypsili":1.232,"PetastiPlusKentemataPlusDoubleHypsili":1.439,"PetastiPlusKentimaPlusDoubleHypsiliRight":1.313,"PetastiPlusKentimaPlusDoubleHypsiliLeft":1.236,"PetastiPlusTripleHypsili":1.36,"PetastiPlusKentemataPlusTripleHypsili":1.439,"PetastiPlusKentimaPlusTripleHypsili":1.439,"PetastiPlusApostrophos":1.236,"PetastiPlusHyporoe":1.164,"PetastiPlusElaphron":1.242,"PetastiPlusRunningElaphron":1.514,"PetastiPlusElaphronPlusApostrophos":1.243,"PetastiHamili":1.236,"PetastiPlusHamiliPlusApostrophos":1.236,"PetastiPlusHamiliPlusElaphron":1.236,"PetastiPlusHamiliPlusElaphronPlusApostrophos":1.236,"PetastiPlusDoubleHamili":1.236,"PetastiPlusDoubleHamiliPlusApostrophos":1.236,"Kentima":0.279,"Kentemata":0.738,"OligonPlusKentemata":1.515,"KentemataPlusOligon":1.465,"OligonPlusIsonPlusKentemata":1.964,"OligonPlusKentimaPlusKentemata":1.744,"OligonPlusHypsiliRightPlusKentemata":1.532,"OligonPlusHypsiliLeftPlusKentemata":1.515,"OligonPlusApostrophosPlusKentemata":1.627,"OligonPlusHyporoePlusKentemata":1.627,"OligonPlusElaphronPlusKentemata":2.077,"OligonPlusRunningElaphronPlusKentemata":2.201,"OligonPlusElaphronPlusApostrophosPlusKentemata":2.077,"OligonPlusHamiliPlusKentemata":1.995,"Cross":0.457,"Breath":0.214,"PetastiPlusIson":1.318,"PetastiPlusHamili":1.236,"PetastiPlusKentima":1.236,"OligonPlusHypsiliPlusKentimaHorizontal":1.515,"ApostrophosPlusSyndesmos":1.177};
  var emLocal = neumeLocal * 1.15 / 760 * pageWLocal;
  var lineEmLocal = contentLocal / emLocal * 0.99;
  var gapEmLocal = gapMm / emLocal;
  var shrinkEmLocal = 0.3 / emLocal;
  function widthEmLocal(el) {
    return widthEmLocalGlobal(el);
  }
  var lines = [];
  var paragraph = [];
  function flushParagraphLocal() {
    var packed = [], current = [], width = 0;
    paragraph.forEach(function (cell) {
      var w = widthEmLocal(cell.el);
      var needed = current.length === 0 ? w : width + gapEmLocal + w;
      var rest = cell.el.type === "note"
        && (cell.el.q === "Cross" || cell.el.q === "Breath");
      if (current.length > 0
        && needed > lineEmLocal + current.length * shrinkEmLocal
        && !(rest && needed <= lineEmLocal + 0.7)) {
        packed.push(current); current = [cell]; width = w;
      } else { current.push(cell); width = needed; }
    });
    if (current.length) packed.push(current);
    var lastL = packed[packed.length - 1], prevL = packed[packed.length - 2];
    if (lastL && prevL && lastL.length === 1 && prevL.length >= 5) {
      var moved = prevL[prevL.length - 1];
      if (moved.el.type === "note" && moved.el.q !== "Cross"
        && moved.el.q !== "Breath") {
        prevL.pop(); lastL.unshift(moved);
      }
    }
    packed.forEach(function (cells, i) {
      lines.push({ cells: cells,
        paragraphEnd: i === packed.length - 1 });
    });
    paragraph = [];
  }
  d.elements.forEach(function (el, index) {
    var next = d.elements[index + 1];
    if (el.type === "text" || el.type === "modekey") {
      flushParagraphLocal();
      lines.push({ cells: [{ el: el, index: index }], alone: true,
        paragraphEnd: true });
      return;
    }
    if (el.type === "pagebreak") {
      flushParagraphLocal();
      paragraph.push({ el: el, index: index });
      return;
    }
    if (el.type === "dropcap") flushParagraphLocal();
    paragraph.push({ el: el, index: index });
    if (el.manualBreak) flushParagraphLocal();
  });
  flushParagraphLocal();
  lines.forEach(function (line) {
    if (line.alone) {
      html += cellHtml(line.cells[0].el, line.cells[0].index);
      return;
    }
    var justify = justifyOn(d) && !line.paragraphEnd &&
      line.cells.length >= 4;
    var cellsEmLocal = line.cells.reduce(function (sum, cell) {
      return sum + widthEmLocal(cell.el);
    }, 0);
    var gapsLocal = Math.max(1, line.cells.length - 1);
    var stretchLocal = justify
      ? ((lineEmLocal - cellsEmLocal) * emLocal) / gapsLocal - gapMm : 0;
    var effGapLocal = justify
      ? gapMm + Math.max(-0.3, Math.min(1.4, stretchLocal)) : gapMm;
    html += '<div class="line' + (justify ? " justify" : "") +
      '" style="--neume-gap:' + effGapLocal.toFixed(3) + 'mm">' +
      line.cells.map(function (cell) {
        return cellHtml(cell.el, cell.index);
      }).join("") + "</div>";
  });
  if (clean) html += '<p style="text-align:center;font-family:system-ui;' +
    'font-size:10px;color:#999;margin:18px 0 0">1</p>';
  document.getElementById("score").innerHTML = html;
  var cells = document.querySelectorAll("#score .cell");
  cells.forEach(function (cell) {
    cell.addEventListener("click", function () {
      // Selector pe neuma: selecteaza automat si intreaba „Capat de
      // rand?" cu numaratoare de 3 secunde.
      selectElementLocal(Number(cell.getAttribute("data-index")), true);
    });
    cell.addEventListener("mouseenter", function () {
      var index = Number(cell.getAttribute("data-index"));
      var el = doc().elements[index];
      if (!el || el.type !== "note") return;
      if (hoverTimerLocal !== null) clearTimeout(hoverTimerLocal);
      hoverTimerLocal = setTimeout(function () {
        if (selection === index) return;
        selectElementLocal(index, true);
      }, 450);
    });
    cell.addEventListener("mouseleave", function () {
      if (hoverTimerLocal !== null) {
        clearTimeout(hoverTimerLocal);
        hoverTimerLocal = null;
      }
    });
  });
  renderIssueBar();
}
function renderDocSelect() {
  var select = document.getElementById("docSelect");
  select.innerHTML = data.documents.map(function (d, i) {
    return '<option value="' + i + '"' + (i === docIndex ? " selected" : "") +
      ">" + esc(d.title) + "</option>";
  }).join("");
  var d = doc();
  document.getElementById("docTitle").value = d.title || "";
  document.getElementById("docAuthor").value = d.author || "";
  document.getElementById("docMode").value = d.mode || "";
  document.getElementById("wsInfo").textContent =
    "Versiunea " + pipelineVersion() + " (pipeline local) · " +
    data.documents.length + " documente, " + data.glossary.length +
    " intrări de glosar, " + data.phrases.length + " fraze, " +
    data.corpus.length + " surse în corpus, " +
    (data.learningDataset || []).length + " exemple etichetate. " +
    "Date din pachet: " +
    String(INITIAL.exportedAt || "").slice(0, 10) +
    (fromLocal ? "; acum lucrezi pe datele salvate local în browser." : ".");
}
// ---- Scriere in prim-plan (local), ca in web / Neanes ----
// Selectia e punctul de scriere; Auto scrie si avanseaza, Insert adauga
// dupa cursor, Single schimba doar selectia. Delete sterge selectia,
// Backspace elementul dinaintea cursorului. Undo/Redo pe elemente.
function pushHistoryLocal() {
  historyPastLocal.push(JSON.stringify(doc().elements));
  if (historyPastLocal.length > 60) historyPastLocal.shift();
  historyFutureLocal = [];
}
function undoLocal() {
  var prev = historyPastLocal.pop();
  if (prev == null) return;
  historyFutureLocal.push(JSON.stringify(doc().elements));
  doc().elements = JSON.parse(prev);
  if (selection != null && selection >= doc().elements.length) {
    selection = doc().elements.length ? doc().elements.length - 1 : null;
  }
  save(); renderScore(); renderSelected(); updateWritingHeaderLocal();
}
function redoLocal() {
  var next = historyFutureLocal.pop();
  if (next == null) return;
  historyPastLocal.push(JSON.stringify(doc().elements));
  doc().elements = JSON.parse(next);
  if (selection != null && selection >= doc().elements.length) {
    selection = doc().elements.length ? doc().elements.length - 1 : null;
  }
  save(); renderScore(); renderSelected(); updateWritingHeaderLocal();
}
function updateWritingHeaderLocal() {
  var status = document.getElementById("cursorStatus");
  if (!status) return;
  var el = selection != null ? doc().elements[selection] : null;
  status.textContent = el
    ? "Cursor: " + (el.type === "note" ? el.q : el.type) +
      (el.lyrics ? " «" + el.lyrics + "»" : "") +
      " (poziția " + (selection + 1) + ")"
    : entryPointLocal === "start"
      ? "Cursor: începutul partiturii"
      : "Cursor: sfârșitul partiturii — atinge o neumă ca s-o selectezi";
  document.querySelectorAll("[data-write-mode]").forEach(function (btn) {
    btn.setAttribute("aria-pressed",
      String(btn.getAttribute("data-write-mode") === paletteModeLocal));
  });
  var del = document.getElementById("writeDelete");
  if (del) del.disabled = selection == null;
  var un = document.getElementById("writeUndo");
  if (un) un.disabled = historyPastLocal.length === 0;
  var re = document.getElementById("writeRedo");
  if (re) re.disabled = historyFutureLocal.length === 0;
  var syl = document.getElementById("syllableInput");
  if (syl && document.activeElement !== syl) {
    syl.value = el && el.type === "note"
      ? (el.lyrics || "") + (el.hyphen ? "-" : "") : "";
    syl.disabled = !el || el.type !== "note";
  }
}
function moveCursorLocal(dir) {
  var els = doc().elements;
  if (!els.length) return;
  if (selection == null) {
    selection = entryPointLocal === "start" ? 0 : els.length - 1;
  } else {
    var next = selection + dir;
    if (next < 0) { selection = null; entryPointLocal = "start"; }
    else if (next >= els.length) { selection = null; entryPointLocal = "end"; }
    else selection = next;
  }
  renderScore(); renderSelected(); updateWritingHeaderLocal();
}
function deleteSelectionLocal() {
  if (selection == null) return;
  pushHistoryLocal();
  doc().elements.splice(selection, 1);
  if (!doc().elements.length) { selection = null; entryPointLocal = "end"; }
  else if (selection >= doc().elements.length) {
    selection = doc().elements.length - 1;
  }
  save(); renderScore(); renderSelected(); updateWritingHeaderLocal();
}
function deleteBeforeLocal() {
  var els = doc().elements;
  if (selection == null) {
    if (entryPointLocal === "end" && els.length) {
      pushHistoryLocal();
      els.splice(els.length - 1, 1);
      selection = els.length ? els.length - 1 : null;
      save(); renderScore(); renderSelected(); updateWritingHeaderLocal();
    }
    return;
  }
  if (selection === 0) return;
  pushHistoryLocal();
  els.splice(selection - 1, 1);
  selection -= 1;
  save(); renderScore(); renderSelected(); updateWritingHeaderLocal();
}
function copySelectionLocal(cut) {
  if (selection == null) return;
  clipboardLocal = [JSON.parse(JSON.stringify(doc().elements[selection]))];
  if (cut) deleteSelectionLocal();
  updateWritingHeaderLocal();
}
function pasteLocal(withLyrics) {
  if (!clipboardLocal.length) return;
  pushHistoryLocal();
  var els = doc().elements;
  var items = clipboardLocal.map(function (el) {
    var copy = JSON.parse(JSON.stringify(el));
    copy.id = uid("paste");
    if (!withLyrics) {
      delete copy.lyrics; delete copy.hyphen;
      if (copy.type === "note") copy.melisma = true;
    }
    return copy;
  });
  var at;
  if (selection == null) {
    at = entryPointLocal === "start" ? 0 : els.length;
    els.splice.apply(els, [at, 0].concat(items));
  } else if (paletteModeLocal === "insert") {
    at = selection + 1;
    els.splice.apply(els, [at, 0].concat(items));
  } else {
    at = paletteModeLocal === "auto" ? selection + 1 : selection;
    els.splice.apply(els, [at, items.length].concat(items));
  }
  selection = Math.min(at + items.length - 1, els.length - 1);
  save(); renderScore(); renderSelected(); updateWritingHeaderLocal();
}
function insertElementLocal(el) {
  pushHistoryLocal();
  var els = doc().elements;
  var at = selection != null ? selection + 1
    : entryPointLocal === "start" ? 0 : els.length;
  els.splice(at, 0, el);
  selection = at;
  save(); renderScore(); renderSelected(); updateWritingHeaderLocal();
}
function innerSlotOfLocal(el) {
  return innerSlotLocal && el && innerSlotLocal.elementId === el.id
    ? innerSlotLocal.slot : "primary";
}
// Scrierea pe componenta a doua/a treia, ca in Neanes/web: gorgonul
// (doar secundar, nu pe iporoi), fthora si diesis/yfesis merg pe
// componenta cu sufixul lor, aceeasi apasare scoate semnul; orice
// alta combinatie nu scrie nimic, nu forma de baza. Intoarce true
// daca apasarea a fost tratata aici (scrisa sau blocata).
function applyComponentModifierLocal(el, kind, value, slot) {
  var place = G.PLACEMENT[el.q] || {};
  var comp = slot === "secondary" ? place.secondaryComponent
    : place.tertiaryComponent;
  if (!comp) return true;
  var field = null, nextValue;
  if (kind === "gorgon") {
    if (slot === "tertiary" || el.q === "Hyporoe") return true;
    var secondaryByPrimary = {
      Gorgon: "GorgonSecondary", Gorgon_Top: "GorgonSecondary",
      Gorgon_Bottom: "GorgonSecondary",
      GorgonDottedLeft: "GorgonDottedLeftSecondary",
      GorgonDottedRight: "GorgonDottedRightSecondary",
      Digorgon: "DigorgonSecondary",
      DigorgonDottedLeft1: "DigorgonDottedLeft1Secondary",
      DigorgonDottedLeft2: "DigorgonDottedLeft2Secondary",
      DigorgonDottedRight: "DigorgonDottedRightSecondary",
      Trigorgon: "TrigorgonSecondary",
      TrigorgonDottedLeft1: "TrigorgonDottedLeft1Secondary",
      TrigorgonDottedLeft2: "TrigorgonDottedLeft2Secondary",
      TrigorgonDottedRight: "TrigorgonDottedRightSecondary",
    };
    nextValue = /Secondary$/.test(value) ? value
      : secondaryByPrimary[value];
    if (!nextValue) return true;
    field = "secondaryGorgon";
  } else if (kind === "fthora") {
    var suffix = slot === "secondary" ? "Secondary" : "Tertiary";
    nextValue = value.replace(/_(Top|Bottom)(Secondary|Tertiary)?$/,
      "_Top") + suffix;
    field = slot === "secondary" ? "secondaryFthora" : "tertiaryFthora";
  } else if (kind === "accidental") {
    var bare = value.replace(/(Secondary|Tertiary)$/, "");
    if (el.q === "Hyporoe" && slot === "secondary"
      && bare.indexOf("Yfesis") === 0) {
      field = "accidental"; nextValue = bare;
    } else {
      field = slot === "secondary"
        ? "secondaryAccidental" : "tertiaryAccidental";
      nextValue = bare + (slot === "secondary" ? "Secondary" : "Tertiary");
    }
  } else {
    return true;
  }
  pushHistoryLocal();
  if (el[field] === nextValue) {
    delete el[field];
    if (field === "secondaryFthora") delete el.secondaryChromaticFthoraNote;
    if (field === "tertiaryFthora") delete el.tertiaryChromaticFthoraNote;
  } else {
    el[field] = nextValue;
    if (field === "secondaryFthora" || field === "tertiaryFthora") {
      var noteField = field === "secondaryFthora"
        ? "secondaryChromaticFthoraNote" : "tertiaryChromaticFthoraNote";
      var chromatic = nextValue.indexOf("FthoraSoftChromaticKe") === 0 ? "Ga"
        : nextValue.indexOf("FthoraHardChromaticPa") === 0 ? "Pa"
        : nextValue.indexOf("FthoraSoftChromaticDi") === 0
          || nextValue.indexOf("FthoraHardChromaticDi") === 0 ? "Di" : null;
      if (chromatic) el[noteField] = chromatic; else delete el[noteField];
    }
  }
  applyConfirmedPresetsLocal(el);
  save(); renderScore(); renderSelected(); updateWritingHeaderLocal();
  return true;
}
function applyModifierLocal(kind, value) {
  var el = selection != null ? doc().elements[selection] : null;
  if (!el || el.type !== "note") return;
  var slot = innerSlotOfLocal(el);
  if (slot !== "primary") {
    applyComponentModifierLocal(el, kind, value, slot);
    return;
  }
  // Yfesisul scris pe iporoi merge pe componenta a doua, ca in Neanes.
  if (kind === "accidental" && el.q === "Hyporoe"
    && value.indexOf("Yfesis") === 0) {
    pushHistoryLocal();
    var secondaryValue = value + "Secondary";
    if (el.secondaryAccidental === secondaryValue) {
      delete el.secondaryAccidental;
    } else el.secondaryAccidental = secondaryValue;
    applyConfirmedPresetsLocal(el);
    save(); renderScore(); renderSelected(); updateWritingHeaderLocal();
    return;
  }
  if (kind === "flag" && (value === "stavros" || value === "breath")) {
    var q = value === "stavros" ? "Cross" : "Breath";
    var next = doc().elements[selection + 1];
    pushHistoryLocal();
    if (next && next.q === q) doc().elements.splice(selection + 1, 1);
    else doc().elements.splice(selection + 1, 0,
      { id: uid(q.toLowerCase()), type: "note", q: q });
    save(); renderScore(); renderSelected(); updateWritingHeaderLocal();
    return;
  }
  pushHistoryLocal();
  if (kind === "flag") {
    if (el.vareia) delete el.vareia; else el.vareia = true;
  } else if (kind === "gorgon" && value === "Gorgon") {
    var place = G.PLACEMENT[el.q] || {};
    if (el.gorgon === "Gorgon_Top") {
      if (place.gorgonBottom) el.gorgon = "Gorgon_Bottom";
      else delete el.gorgon;
    } else if (el.gorgon === "Gorgon_Bottom") delete el.gorgon;
    else el.gorgon = el.q === "Kentemata" ? "Gorgon_Bottom" : "Gorgon_Top";
  } else if (kind === "time" && value === "Klasma") {
    var kl = (G.PLACEMENT[el.q] || {}).klasma;
    if (kl === "none") { historyPastLocal.pop(); return; }
    if (kl === "bottom") {
      if (el.time === "Klasma_Bottom") delete el.time;
      else el.time = "Klasma_Bottom";
    } else if (kl === "top") {
      if (el.time === "Klasma_Top") delete el.time;
      else el.time = "Klasma_Top";
    } else if (el.time === "Klasma_Bottom") el.time = "Klasma_Top";
    else if (el.time === "Klasma_Top") delete el.time;
    else el.time = "Klasma_Bottom";
  } else if (kind === "fthora") {
    var bottom = value.replace(/_Top$/, "_Bottom");
    if (el.fthora === value) el.fthora = bottom;
    else if (el.fthora === bottom) delete el.fthora;
    else el.fthora = value;
  } else if (kind === "vocal" && value === "Yfen") {
    if (el.vocal === "Yfen_Bottom") el.vocal = "Yfen_Top";
    else if (el.vocal === "Yfen_Top") delete el.vocal;
    else el.vocal = "Yfen_Bottom";
  } else {
    if (el[kind] === value) delete el[kind]; else el[kind] = value;
  }
  applyConfirmedPresetsLocal(el);
  save(); renderScore(); renderSelected(); updateWritingHeaderLocal();
}
function applyMartyriaTempoLocal(tempo) {
  var el = selection != null ? doc().elements[selection] : null;
  if (!el || el.type !== "martyria") return;
  pushHistoryLocal();
  if (el.tempo === tempo) delete el.tempo; else el.tempo = tempo;
  delete el.tempoLeft; delete el.tempoRight;
  save(); renderScore(); renderSelected(); renderPalette();
  updateWritingHeaderLocal();
}
// Barele de masura, ciclul Neanes ca in web (applyBarlineAction):
// W+J/K/L cicleaza inainte -> dupa -> scoasa pe gazda selectata
// (neuma/martirie), selectia ramane pe gazda; bara scurta inaintea
// martiriei sau a unei neume cu punct de despartire se scrie
// varianta *Above imediat inaintea gazdei; alt tip schimba bara de
// dupa, altfel pe cea dinainte, pastrand pozitia deasupra; pe bara
// selectata schimba tipul pe loc. Ctrl+B dupa (din nou deasupra pe
// martirie, apoi scoasa), Ctrl+Alt+B inainte (scurta deasupra
// martiriei/gazdei cu punct de despartire), Ctrl+Shift+B teza dupa,
// +Alt inainte. Fara gazda nu se scrie nimic.
var MEASURE_BAR_ABOVE_LOCAL = ["Hyporoe", "KentemataPlusOligon",
  "OligonPlusHyporoePlusKentemata",
  "OligonPlusRunningElaphronPlusKentemata", "OligonPlusHyporoe",
  "PetastiPlusHyporoe", "PetastiPlusRunningElaphron", "RunningElaphron"];
function barBaseLocal(content) {
  var value = content || "single";
  return /Above$/.test(value) ? value.slice(0, -5) : value;
}
function barAboveLocal(content) { return /Above$/.test(content || ""); }
function barHoldsAboveLocal(host, type) {
  if (host.type === "martyria" || host.type === "modekey") return true;
  return host.type === "note" && type.indexOf("short") === 0 &&
    MEASURE_BAR_ABOVE_LOCAL.indexOf(host.q) >= 0;
}
function barHoldsShortAboveLocal(host) {
  return host.type === "martyria" || host.type === "modekey" ||
    (host.type === "note" &&
      MEASURE_BAR_ABOVE_LOCAL.indexOf(host.q) >= 0);
}
function applyBarlineLocal(type, entry) {
  var els = doc().elements;
  var index = selection;
  var sel = index != null ? els[index] : null;
  if (!sel) return;
  function done(nextSelection) {
    selection = nextSelection;
    save(); renderScore(); renderSelected(); renderPalette();
    updateWritingHeaderLocal();
  }
  if (sel.type === "barline") {
    if (entry !== "cycle") return;
    pushHistoryLocal();
    if (barBaseLocal(sel.content) === type) {
      els.splice(index, 1);
      done(els.length ? Math.min(index, els.length - 1) : null);
    } else {
      sel.content = barAboveLocal(sel.content) ? type + "Above" : type;
      done(index);
    }
    return;
  }
  if (sel.type !== "note" && sel.type !== "martyria" &&
      sel.type !== "modekey") return;
  var beforeEl = els[index - 1] && els[index - 1].type === "barline"
    ? els[index - 1] : null;
  var afterEl = els[index + 1] && els[index + 1].type === "barline" &&
    !barAboveLocal(els[index + 1].content) ? els[index + 1] : null;
  pushHistoryLocal();
  if (entry === "cycle") {
    if (afterEl) {
      if (barBaseLocal(afterEl.content) === type) {
        els.splice(index + 1, 1);
      } else afterEl.content = type;
      done(index);
    } else if (beforeEl) {
      if (barBaseLocal(beforeEl.content) === type) {
        els.splice(index - 1, 1);
        beforeEl.content = type;
        els.splice(index, 0, beforeEl);
        done(index - 1);
      } else {
        beforeEl.content = barAboveLocal(beforeEl.content) ||
          barHoldsAboveLocal(sel, type) ? type + "Above" : type;
        done(index);
      }
    } else {
      els.splice(index, 0, { id: uid("bar"), type: "barline",
        content: barHoldsAboveLocal(sel, type) ? type + "Above" : type });
      done(index + 1);
    }
    return;
  }
  if (entry === "after") {
    if (afterEl) {
      if (barBaseLocal(afterEl.content) !== type) {
        afterEl.content = type;
        done(index);
      } else if (!beforeEl && barHoldsAboveLocal(sel, type)) {
        els.splice(index + 1, 1);
        afterEl.content = type + "Above";
        els.splice(index, 0, afterEl);
        done(index + 1);
      } else {
        els.splice(index + 1, 1);
        done(index);
      }
    } else if (beforeEl && barAboveLocal(beforeEl.content) &&
        barBaseLocal(beforeEl.content) === type) {
      els.splice(index - 1, 1);
      done(index - 1);
    } else {
      els.splice(index + 1, 0,
        { id: uid("bar"), type: "barline", content: type });
      done(index);
    }
    return;
  }
  var target = type === "single" && barHoldsShortAboveLocal(sel)
    ? "shortSingleAbove" : type;
  if (beforeEl) {
    if (barBaseLocal(beforeEl.content) === type ||
        beforeEl.content === target) {
      els.splice(index - 1, 1);
      done(index - 1);
    } else {
      beforeEl.content = target === "shortSingleAbove" ? target
        : barAboveLocal(beforeEl.content) ? type + "Above" : type;
      done(index);
    }
  } else {
    els.splice(index, 0,
      { id: uid("bar"), type: "barline", content: target });
    done(index + 1);
  }
}
function renderPalette() {
  var query = document.getElementById("paletteSearch").value.toLowerCase();
  var selectedNote = selection != null ? doc().elements[selection] : null;
  var contextual = !query && selectedNote && selectedNote.type === "note";
  var paletteEl = document.getElementById("palette");
  var groupsEl = document.getElementById("paletteGroups");
  var modsEl = document.getElementById("modifierGroups");
  if (paletteEl && groupsEl && modsEl) {
    if (contextual) paletteEl.insertBefore(modsEl, groupsEl);
    else paletteEl.insertBefore(groupsEl, modsEl);
  }
  var html = "";
  G.PALETTE.forEach(function (group) {
    var items = group.items.filter(function (item) {
      return !query || item.label.toLowerCase().indexOf(query) >= 0 ||
        item.q.toLowerCase().indexOf(query) >= 0;
    });
    if (!items.length) return;
    html += "<h2>" + esc(group.category) + '</h2><div class="grid">';
    items.forEach(function (item) {
      html += '<button type="button" data-q="' + esc(item.q) + '" title="' +
        esc(item.label) + '" aria-label="Neuma ' + esc(item.label) +
        '"><span class="font-neanes">' + (G.GLYPH[item.q] || "?") +
        "</span></button>";
    });
    html += "</div>";
  });
  document.getElementById("paletteGroups").innerHTML = html;
  document.querySelectorAll("#paletteGroups button[data-q]").forEach(function (btn) {
    btn.addEventListener("click", function () { applyPalette(btn.getAttribute("data-q")); });
  });
  var mhtml = "";
  if (!query && selectedNote && selectedNote.type === "martyria") {
    mhtml += "<h2>Pentru martiria selectată — tempo deasupra " +
      '(Shift+X+tastă)</h2><div class="grid">';
    (G.TEMPO_ABOVE_OPTIONS || []).forEach(function (option) {
      mhtml += '<button type="button" data-tempo="' + esc(option.value) +
        '" title="' + esc(option.label) + " (" + esc(option.keys) + ')"' +
        ' aria-label="Tempo ' + esc(option.label) +
        ' pe martiria selectată (' + esc(option.keys) + ')"' +
        ' aria-pressed="' + (selectedNote.tempo === option.value) + '">' +
        '<span class="font-neanes rubric">' + option.glyph +
        "</span></button>";
    });
    mhtml += "</div>";
  }
  // Selector de componenta pentru compuse, ca in Neanes/web: apare
  // doar pe neuma compusa selectata, fara butoane permanente noi.
  var slotLocal = selectedNote && selectedNote.type === "note"
    ? innerSlotOfLocal(selectedNote) : "primary";
  if (contextual && selectedNote.type === "note") {
    var placeLocal = G.PLACEMENT[selectedNote.q] || {};
    if (placeLocal.secondaryComponent) {
      var slotsLocal = [["primary", "principala", placeLocal.primaryComponent],
        ["secondary", "a doua", placeLocal.secondaryComponent]];
      if (placeLocal.tertiaryComponent) {
        slotsLocal.push(["tertiary", "a treia", placeLocal.tertiaryComponent]);
      }
      mhtml += '<h2>Componenta compusei</h2><div class="grid">';
      slotsLocal.forEach(function (entry) {
        mhtml += '<button type="button" data-inner-slot="' + entry[0] +
          '" aria-pressed="' + (slotLocal === entry[0]) +
          '" aria-label="Scrie pe componenta ' + entry[1] +
          '"><span class="font-neanes">' +
          (G.GLYPH[entry[2]] || "?") + "</span> " + entry[1] + "</button>";
      });
      mhtml += "</div>";
    }
  }
  (G.MODIFIER_PALETTE || []).forEach(function (group) {
    var items = group.items.filter(function (item) {
      if (query && item.label.toLowerCase().indexOf(query) < 0) return false;
      if (contextual && slotLocal !== "primary") {
        // Pe componenta a doua/a treia se scriu doar gorgon (nu
        // argon, nu pe iporoi, nu terțiar), fthora, diesis/yfesis.
        if (item.kind !== "gorgon" && item.kind !== "fthora"
          && item.kind !== "accidental") return false;
        if (item.kind === "gorgon" && (slotLocal === "tertiary"
          || selectedNote.q === "Hyporoe"
          || ["Argon", "Hemiolion", "Diargon"].indexOf(item.value) >= 0)) {
          return false;
        }
        return true;
      }
      if (contextual && ((G.PLACEMENT[selectedNote.q] || {}).blockedModifiers || [])
          .indexOf(item.kind + ":" + item.value) >= 0) return false;
      return true;
    });
    if (!items.length) return;
    mhtml += "<h2>" + (contextual ? "Pentru neuma selectată — " : "") + esc(group.category) +
      ' <span style="text-transform:none">(pe neuma selectată)</span></h2><div class="grid">';
    items.forEach(function (item) {
      mhtml += '<button type="button" data-mod-kind="' + esc(item.kind) +
        '" data-mod-value="' + esc(item.value) + '" title="' + esc(item.label) +
        '" aria-label="Semn ' + esc(item.label) + ' pe neuma selectată">' +
        '<span class="font-neanes' + (item.rubric ? " rubric" : "") + '">' +
        item.glyph + "</span></button>";
    });
    mhtml += "</div>";
  });
  document.getElementById("modifierGroups").innerHTML = mhtml;
  document.querySelectorAll("#modifierGroups button[data-mod-kind]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyModifierLocal(btn.getAttribute("data-mod-kind"),
        btn.getAttribute("data-mod-value"));
    });
  });
  document.querySelectorAll("#modifierGroups button[data-tempo]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyMartyriaTempoLocal(btn.getAttribute("data-tempo"));
    });
  });
  document.querySelectorAll("#modifierGroups button[data-inner-slot]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (selectedNote) {
        innerSlotLocal = {
          elementId: selectedNote.id,
          slot: btn.getAttribute("data-inner-slot"),
        };
      }
      renderPalette();
    });
  });
  var row = document.getElementById("martyriaRow");
  if (row && !row.children.length) {
    // Martiriile cu octava, ca in Neanes/web (C+tasta): de baza,
    // inalte si joase, in acelasi rand existent.
    ["Ni","Pa","Vu","Ga","Di","Ke","Zo",
     "NiHigh","PaHigh","VuHigh","GaHigh","DiHigh","KeHigh","ZoHigh",
     "VuLow","GaLow","DiLow","KeLow","NiLow","PaLow","ZoLow"]
    .forEach(function (note) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = G.NOTE_GREEK[note] || note;
      btn.title = "Martirie " + noteLabelLocal(note);
      btn.setAttribute("aria-label",
        "Inserează martirie mediană " + noteLabelLocal(note));
      btn.addEventListener("click", function () {
        var variant = currentVariant();
        insertElementLocal({ id: uid("mart"), type: "martyria", note: note,
          auto: false,
          rootSign: rootForVariant(variant, note), scale: variant.scaleName });
      });
      row.appendChild(btn);
    });
  }
  updateWritingHeaderLocal();
}
// La schimbarea neumei, semnele fara componenta se scot, ca in
// Neanes/web (nu raman orfane peste grup).
function clearOrphanComponentSignsLocal(el) {
  var place = G.PLACEMENT[el.q] || {};
  if (!place.secondaryComponent) {
    ["secondaryGorgon", "secondaryFthora", "secondaryAccidental",
      "secondaryChromaticFthoraNote", "secondaryFthoraCarry",
      "secondaryGorgonOffsetX", "secondaryGorgonOffsetY",
      "secondaryFthoraOffsetX", "secondaryFthoraOffsetY",
      "secondaryAccidentalOffsetX", "secondaryAccidentalOffsetY",
    ].forEach(function (f) { delete el[f]; });
  }
  if (!place.tertiaryComponent) {
    ["tertiaryFthora", "tertiaryAccidental",
      "tertiaryChromaticFthoraNote", "tertiaryFthoraCarry",
      "tertiaryFthoraOffsetX", "tertiaryFthoraOffsetY",
      "tertiaryAccidentalOffsetX", "tertiaryAccidentalOffsetY",
    ].forEach(function (f) { delete el[f]; });
  }
}
function applyPalette(q) {
  var d = doc();
  var selected = selection != null ? d.elements[selection] : null;
  pushHistoryLocal();
  if (q === "Cross" || q === "Breath") {
    var atRest = selection != null ? selection + 1
      : entryPointLocal === "start" ? 0 : d.elements.length;
    d.elements.splice(atRest, 0, { id: uid(q.toLowerCase()), type: "note", q: q });
    selection = atRest;
  } else if (paletteModeLocal === "single" && selected && selected.type === "note") {
    var beforeQ = selected.q;
    selected.q = q;
    clearOrphanComponentSignsLocal(selected);
    applyConfirmedPresetsLocal(selected);
    recordLearning("neuma_inlocuita",
      "Neuma inlocuita: " + beforeQ + " -> " + q + " la pozitia " +
        (selection + 1) + " (workspace local, Single)",
      { field: "q", from: beforeQ, to: q, elementId: selected.id }, selection);
  } else if (paletteModeLocal === "auto" && selection != null &&
      d.elements[selection + 1] && d.elements[selection + 1].type === "note") {
    selection += 1;
    d.elements[selection].q = q;
    clearOrphanComponentSignsLocal(d.elements[selection]);
    applyConfirmedPresetsLocal(d.elements[selection]);
  } else {
    var at = selection != null ? selection + 1
      : entryPointLocal === "start" ? 0 : d.elements.length;
    var newNote = applyConfirmedPresetsLocal(
      { id: uid("note"), type: "note", q: q, melisma: true });
    d.elements.splice(at, 0, newNote);
    selection = at;
    recordLearning("neuma_inserata",
      "Neuma inserata: " + q + " la pozitia " + (at + 1) + " (workspace local)",
      { element: newNote, elementId: newNote.id }, at);
  }
  save(); renderScore(); renderSelected(); updateWritingHeaderLocal();
}
function optionsHtml(options, current) {
  var html = '<option value="">— fără —</option>';
  options.forEach(function (o) {
    html += '<option value="' + esc(o.value) + '"' +
      (o.value === current ? " selected" : "") + ">" + esc(o.label) + "</option>";
  });
  return html;
}
function renderSelected() {
  var box = document.getElementById("tab-sem");
  var d = doc();
  var el = selection != null ? d.elements[selection] : null;
  if (!el) {
    box.innerHTML = "<p>Selectează un semn din partitură. Paleta din stânga " +
      "înlocuiește neuma selectată sau, în modul de inserare, adaugă una nouă " +
      "după selecție.</p>" + insertToolsHtml();
    bindInsertTools();
    return;
  }
  var html = "<h2>Semnul selectat: " + esc(el.type === "note" ? el.q : el.type) + "</h2>";
  if (el.type === "note") {
    html += '<label>Silabă</label><input type="text" id="selLyrics" value="' +
      esc(el.lyrics || "") + '">';
    html += '<label><input type="checkbox" id="selHyphen"' +
      (el.hyphen ? " checked" : "") + "> cratimă după silabă</label>";
    html += '<label><input type="checkbox" id="selMelisma"' +
      (el.melisma ? " checked" : "") + "> melismă</label>";
    html += '<label><input type="checkbox" id="selUncertain"' +
      (el.uncertain ? " checked" : "") + "> nesigur, de verificat</label>";
    html += '<label>Ison</label><select id="selIson">' +
      optionsHtml(["DiLow","KeLow","GaLow","Zo","Ni","Pa","Vu","Ga",
        "Di","Ke","ZoHigh"].map(function (n) {
        return { value: n, label: noteLabelLocal(n) }; }), el.ison) +
      (el.ison && ["DiLow","KeLow","GaLow","Zo","Ni","Pa","Vu","Ga",
        "Di","Ke","ZoHigh"].indexOf(el.ison) < 0
        ? '<option value="' + esc(el.ison) + '" selected>' +
          esc(el.ison) + " (valoare din fisier, pastrata brut)</option>"
        : "") + "</select>";
    html += '<label>Gorgon / argon</label><select id="selGorgon">' +
      optionsHtml(G.GORGON_OPTIONS, el.gorgon) + "</select>";
    html += '<label>Timp (klasma, apli…)</label><select id="selTime">' +
      optionsHtml(G.TIME_OPTIONS, el.time) + "</select>";
    html += '<label>Expresie vocală</label><select id="selVocal">' +
      optionsHtml(G.VOCAL_OPTIONS, el.vocal) + "</select>";
    html += '<label>Fthora</label><select id="selFthora">' +
      optionsHtml(G.FTHORA_OPTIONS, el.fthora) + "</select>";
    html += '<label>Diesis / yfesis</label><select id="selAccidental">' +
      optionsHtml(G.ACCIDENTAL_OPTIONS, el.accidental) + "</select>";
    html += '<label>Gorgon secundar (componenta a doua)</label>' +
      '<select id="selSecondaryGorgon">' +
      optionsHtml(G.SECONDARY_GORGON_OPTIONS, el.secondaryGorgon) +
      "</select>";
    html += '<label>Fthora secundară (componenta a doua)</label>' +
      '<select id="selSecondaryFthora">' +
      optionsHtml(G.SECONDARY_FTHORA_OPTIONS, el.secondaryFthora) +
      "</select>";
    html += '<label>Fthora terțiară (componenta a treia)</label>' +
      '<select id="selTertiaryFthora">' +
      optionsHtml(G.TERTIARY_FTHORA_OPTIONS, el.tertiaryFthora) +
      "</select>";
    html += '<label>Diesis / yfesis secundar</label>' +
      '<select id="selSecondaryAccidental">' +
      optionsHtml(G.SECONDARY_ACCIDENTAL_OPTIONS,
        el.secondaryAccidental) + "</select>";
    html += '<label>Diesis / yfesis terțiar</label>' +
      '<select id="selTertiaryAccidental">' +
      optionsHtml(G.TERTIARY_ACCIDENTAL_OPTIONS,
        el.tertiaryAccidental) + "</select>";
    html += '<label><input type="checkbox" id="selVareia"' +
      (el.vareia ? " checked" : "") + "> vareia</label>";
    var nextEl = d.elements[selection + 1];
    html += '<label><input type="checkbox" id="selStavros"' +
      (nextEl && nextEl.q === "Cross" ? " checked" : "") +
      "> stavros + (neumă separată)</label>";
    html += '<label><input type="checkbox" id="selBreath"' +
      (nextEl && nextEl.q === "Breath" ? " checked" : "") +
      "> respirație (neumă separată)</label>";
  } else if (el.type === "martyria" || el.type === "modekey") {
    html += '<label>Nota martiriei, cu octava</label><select id="selNote">' +
      MARTYRIA_NOTES_LOCAL.map(function (n) {
        return '<option value="' + n + '"' +
          (canonicalNoteLocal(el.note) === n ? " selected" : "") +
          ">" + noteLabelLocal(n) + " (" + (G.NOTE_GREEK[n] || "") +
          ")</option>"; }).join("") +
      (el.note && !isKnownNoteLocal(el.note)
        ? '<option value="' + esc(canonicalNoteLocal(el.note)) +
          '" selected>' + esc(el.note) +
          " (valoare din fisier, pastrata brut)</option>" : "") +
      "</select>";
    html += '<label>Semnul de radacina</label><select id="selRoot">' +
      Object.keys(G.MARTYRIA_ROOT_GLYPH || {}).map(function (root) {
        return '<option value="' + root + '"' +
          (normalizeRootLocal(el.rootSign) === root ? " selected" : "") +
          ">" + root + "</option>"; }).join("") +
      (el.rootSign && !(G.MARTYRIA_ROOT_GLYPH || {})[
          normalizeRootLocal(el.rootSign)]
        ? '<option value="' + esc(normalizeRootLocal(el.rootSign)) +
          '" selected>' + esc(el.rootSign) +
          " (valoare din fisier, pastrata brut)</option>" : "") +
      "</select>";
    html += '<label>Scara martiriei</label><select id="selScale">' +
      [["Diatonic","diatonica (Diatonic, Z+J)"],
       ["SoftChromatic","cromatica moale (SoftChromatic, Z+K)"],
       ["HardChromatic","cromatica tare (HardChromatic, Z+L)"],
       ["EnharmonicGa","enarmonica de la Ga (EnharmonicGa, Z+;)"],
       ["EnharmonicZoHigh","enarmonica de la Zo inalt (EnharmonicZoHigh, Z+')"],
       ["EnharmonicVouHigh","enarmonica de la Vu inalt (EnharmonicVouHigh, Z+U)"],
       ["EnharmonicVou","enarmonica de la Vu (EnharmonicVou, Z+I)"],
       ["EnharmonicZo","enarmonica de la Zo (EnharmonicZo, Z+O)"],
       ["Zygos","zigos (Zygos, Z+P)"],
       ["Spathi","spathi de la Ke (Spathi, Z+[)"],
       ["SpathiGa","spathi de la Ga (SpathiGa)"],
       ["Kliton","kliton (Kliton, Z+])"]].map(function (pair) {
        return '<option value="' + pair[0] + '"' +
          ((el.scale || "Diatonic") === pair[0] ? " selected" : "") +
          ">" + pair[1] + "</option>"; }).join("") +
      (el.scale && ["Diatonic","SoftChromatic","HardChromatic",
        "EnharmonicGa","EnharmonicZoHigh","EnharmonicVouHigh",
        "EnharmonicVou","EnharmonicZo","Zygos","Spathi","SpathiGa",
        "Kliton"].indexOf(el.scale) < 0
        ? '<option value="' + esc(el.scale) + '" selected>' +
          (el.scale === "Enharmonic"
            ? "enarmonica (valoare veche, de verificat — alege ancora)"
            : esc(el.scale)) +
          " (" + esc(el.scale) + ", valoare pastrata brut)</option>"
        : "") + "</select>";
    if (el.type === "modekey") {
      html += '<label>Textul martiriei initiale</label>' +
        '<input type="text" id="selContent" value="' +
        esc(el.content || "") + '">';
    }
    if (el.type === "martyria") {
      html += '<label><input type="checkbox" id="selAlignRight"' +
        (el.alignRight ? " checked" : "") +
        "> aliniata la dreapta (C+Y)</label>";
      html += '<label><input type="checkbox" id="selAuto"' +
        (el.auto ? " checked" : "") +
        "> auto-calculata (C+H)</label>";
      html += '<label>Tempo deasupra martiriei (Shift+X+tasta)</label>' +
        '<select id="selTempo">' +
        optionsHtml((G.TEMPO_ABOVE_OPTIONS || []).map(function (o) {
          return { value: o.value, label: o.label + " (" + o.keys + ")" };
        }), el.tempo) +
        (el.tempo && !(G.TEMPO_ABOVE_OPTIONS || []).some(function (o) {
            return o.value === el.tempo; })
          ? '<option value="' + esc(el.tempo) + '" selected>' +
            esc(el.tempo) + " (valoare din fisier, pastrata brut)</option>"
          : "") + "</select>";
      html += '<label>Tempo in stanga</label><select id="selTempoLeft">' +
        optionsHtml(G.TEMPO_SIDE_OPTIONS || [], el.tempoLeft) + "</select>";
      html += '<label>Tempo in dreapta</label><select id="selTempoRight">' +
        optionsHtml(G.TEMPO_SIDE_OPTIONS || [], el.tempoRight) + "</select>";
      html += '<label>Neuma atasata (aliniata la dreapta)</label>' +
        '<select id="selMartyriaNeume">' +
        optionsHtml(Object.keys(G.GLYPH || {}).map(function (q) {
          return { value: q, label: q }; }), el.martyriaNeume) +
        (el.martyriaNeume && !(G.GLYPH || {})[el.martyriaNeume]
          ? '<option value="' + esc(el.martyriaNeume) + '" selected>' +
            esc(el.martyriaNeume) +
            " (valoare din fisier, pastrata brut)</option>" : "") +
        "</select>";
    }
  } else if (el.content != null) {
    html += '<label>Conținut</label><input type="text" id="selContent" value="' +
      esc(el.content || "") + '">';
  }
  html += '<label><input type="checkbox" id="selLineBreak"' +
    (el.lineBreak ? " checked" : "") + "> sfârșit de rând după acest semn</label>";
  var targets = presentTargets(el);
  if (targets.indexOf(offsetTargetLocal) < 0) offsetTargetLocal = "base";
  var currentSteps = (el.offsets && el.offsets[offsetTargetLocal]) || 0;
  html += '<div class="offsetrow" role="group" ' +
    'aria-label="Reglaj fin vertical: muta semnul mai sus sau mai jos">' +
    "<strong>Mută semnul</strong>" +
    '<select id="offsetTarget" aria-label="Semnul reglat vertical">' +
    targets.map(function (target) {
      var steps = (el.offsets && el.offsets[target]) || 0;
      return '<option value="' + target + '"' +
        (target === offsetTargetLocal ? " selected" : "") + ">" +
        esc(OFFSET_LABELS[target] || target) +
        (steps ? " (" + (steps > 0 ? "+" : "") + steps + ")" : "") + "</option>";
    }).join("") + "</select>" +
    '<button type="button" id="offsetUp">Mai sus</button>' +
    '<button type="button" id="offsetDown">Mai jos</button>' +
    "<span>" + (currentSteps === 0 ? "automat" :
      (currentSteps > 0 ? "+" : "") + currentSteps + " trepte") + "</span>" +
    '<button type="button" id="offsetReset"' +
    (currentSteps === 0 ? " disabled" : "") + ">Automat</button>" +
    '<span style="font-size:12px;color:var(--dim)">Fiecare mutare intră în ' +
    "istoricul de învățare; din repetări se naște presetul combinației.</span></div>";
  html += '<div class="row"><button type="button" id="selDelete">' +
    "Șterge semnul</button></div>";
  html += insertToolsHtml();
  box.innerHTML = html;
  bindInsertTools();
  function patch(field, value) {
    var beforeValue = el[field];
    if (value === "" || value === false) delete el[field]; else el[field] = value;
    if (["gorgon","time","vocal","fthora","accidental","ison"].indexOf(field) >= 0) {
      if (el[field]) {
        offsetTargetLocal = field;
        applyConfirmedPresetsLocal(el);
      } else if (el.offsets) {
        delete el.offsets[field];
        if (!Object.keys(el.offsets).length) delete el.offsets;
      }
      recordLearning("semn_asezat",
        "Semn asezat: " + field + " " + (beforeValue || "-") + " -> " +
          (el[field] || "-") + " pe " + (el.q || el.type) +
          " la pozitia " + (selection + 1) + " (workspace local)",
        { field: field, from: beforeValue || null, to: el[field] || null,
          elementId: el.id }, selection);
    }
    save(); renderScore();
  }
  var offsetSelect = document.getElementById("offsetTarget");
  if (offsetSelect) offsetSelect.addEventListener("change", function () {
    offsetTargetLocal = offsetSelect.value; renderSelected();
  });
  var offsetUp = document.getElementById("offsetUp");
  if (offsetUp) offsetUp.addEventListener("click", function () {
    adjustOffsetLocal(-1);
  });
  var offsetDown = document.getElementById("offsetDown");
  if (offsetDown) offsetDown.addEventListener("click", function () {
    adjustOffsetLocal(1);
  });
  var offsetReset = document.getElementById("offsetReset");
  if (offsetReset) offsetReset.addEventListener("click", function () {
    adjustOffsetLocal("reset");
  });
  var lyrics = document.getElementById("selLyrics");
  if (lyrics) lyrics.addEventListener("input", function () {
    if (lyrics.value) el.lyrics = lyrics.value; else delete el.lyrics;
    save();
    var span = document.querySelector('[data-lyrics-for="' + selection + '"]');
    if (span) span.textContent = lyrics.value
      ? lyrics.value + (el.hyphen ? "-" : "") : (el.melisma ? "‾" : "");
  });
  [["selStavros","Cross"],["selBreath","Breath"]].forEach(function (pair) {
    var input = document.getElementById(pair[0]);
    if (input) input.addEventListener("change", function () {
      var next = d.elements[selection + 1];
      if (input.checked && !(next && next.q === pair[1])) {
        d.elements.splice(selection + 1, 0,
          { id: "loc-" + Date.now(), type: "note", q: pair[1] });
      } else if (!input.checked && next && next.q === pair[1]) {
        d.elements.splice(selection + 1, 1);
      }
      save(); renderScore(); renderSelected();
    });
  });
  [["selHyphen","hyphen"],["selMelisma","melisma"],["selUncertain","uncertain"],
   ["selVareia","vareia"],
   ["selLineBreak","lineBreak"]].forEach(function (pair) {
    var input = document.getElementById(pair[0]);
    if (input) input.addEventListener("change", function () {
      patch(pair[1], input.checked); renderSelected();
    });
  });
  [["selIson","ison"],["selGorgon","gorgon"],["selTime","time"],
   ["selVocal","vocal"],["selFthora","fthora"],
   ["selAccidental","accidental"],
   ["selSecondaryGorgon","secondaryGorgon"],
   ["selSecondaryFthora","secondaryFthora"],
   ["selTertiaryFthora","tertiaryFthora"],
   ["selSecondaryAccidental","secondaryAccidental"],
   ["selTertiaryAccidental","tertiaryAccidental"]].forEach(function (pair) {
    var input = document.getElementById(pair[0]);
    if (input) input.addEventListener("change", function () {
      patch(pair[1], input.value);
    });
  });
  var note = document.getElementById("selNote");
  if (note) note.addEventListener("change", function () {
    pushHistoryLocal();
    el.note = note.value;
    // Scara veche/necunoscuta (ex. „Enharmonic"): radacina scrisa
    // ramane, nu cade pe diatonic.
    if (["Diatonic","SoftChromatic","HardChromatic","EnharmonicGa",
      "EnharmonicZoHigh","EnharmonicVouHigh","EnharmonicVou",
      "EnharmonicZo","Zygos","Spathi","SpathiGa","Kliton"]
      .indexOf(el.scale || "Diatonic") >= 0) {
      el.rootSign = rootSignForScaleLocal(el.scale, note.value);
    }
    if (el.type === "martyria") el.auto = false;
    save(); renderScore(); renderSelected();
  });
  var rootSelect = document.getElementById("selRoot");
  if (rootSelect) rootSelect.addEventListener("change", function () {
    pushHistoryLocal();
    el.rootSign = rootSelect.value;
    save(); renderScore(); renderSelected();
  });
  var scaleSelect = document.getElementById("selScale");
  if (scaleSelect) scaleSelect.addEventListener("change", function () {
    pushHistoryLocal();
    el.scale = scaleSelect.value;
    el.rootSign = rootSignForScaleLocal(
      scaleSelect.value, canonicalNoteLocal(el.note) || "Pa");
    save(); renderScore(); renderSelected();
  });
  [["selAlignRight", "alignRight"], ["selAuto", "auto"]]
  .forEach(function (pair) {
    var input = document.getElementById(pair[0]);
    if (input) input.addEventListener("change", function () {
      pushHistoryLocal();
      if (pair[1] === "alignRight") {
        if (input.checked) el.alignRight = true; else delete el.alignRight;
      } else {
        el.auto = input.checked;
      }
      save(); renderScore(); renderSelected();
    });
  });
  [["selTempo", "tempo"], ["selTempoLeft", "tempoLeft"],
   ["selTempoRight", "tempoRight"]].forEach(function (pair) {
    var tempoSelect = document.getElementById(pair[0]);
    if (tempoSelect) tempoSelect.addEventListener("change", function () {
      pushHistoryLocal();
      ["tempo", "tempoLeft", "tempoRight"].forEach(function (field) {
        delete el[field];
      });
      if (tempoSelect.value) el[pair[1]] = tempoSelect.value;
      save(); renderScore(); renderSelected(); renderPalette();
    });
  });
  var attachedSelect = document.getElementById("selMartyriaNeume");
  if (attachedSelect) attachedSelect.addEventListener("change", function () {
    pushHistoryLocal();
    if (attachedSelect.value) {
      el.martyriaNeume = attachedSelect.value;
      el.alignRight = true;
    } else {
      delete el.martyriaNeume;
    }
    save(); renderScore(); renderSelected();
  });
  var content = document.getElementById("selContent");
  if (content) content.addEventListener("input", function () {
    el.content = content.value; save(); renderScore();
  });
  document.getElementById("selDelete").addEventListener("click", function () {
    deleteSelectionLocal();
  });
}
function insertToolsHtml() {
  return "<h2>Inserează după selecție</h2>" +
    '<label>Martirie, cu octava</label><select id="insMartyria">' +
    MARTYRIA_NOTES_LOCAL.map(function (n) {
      return '<option value="' + n + '">' + noteLabelLocal(n) +
        "</option>"; }).join("") +
    '</select><div class="row">' +
    '<button type="button" id="insMartyriaBtn">Inserează martirie</button>' +
    '<button type="button" id="insBarline">Bară</button>' +
    '<button type="button" id="insText">Casetă text</button></div>';
}
function bindInsertTools() {
  function insert(el) {
    var at = selection != null ? selection + 1 : doc().elements.length;
    doc().elements.splice(at, 0, el);
    selection = at;
    save(); renderScore(); renderSelected();
  }
  var m = document.getElementById("insMartyriaBtn");
  if (m) m.addEventListener("click", function () {
    var note = document.getElementById("insMartyria").value;
    var variant = currentVariant();
    insert({ id: uid("mart"), type: "martyria", note: note, auto: false,
      rootSign: rootForVariant(variant, note), scale: variant.scaleName });
  });
  var b = document.getElementById("insBarline");
  if (b) b.addEventListener("click", function () {
    insert({ id: uid("bar"), type: "barline", content: "single" });
  });
  var t = document.getElementById("insText");
  if (t) t.addEventListener("click", function () {
    insert({ id: uid("text"), type: "text", content: "Text" });
  });
}


// ---- Asezarea conform corpusului (local) ----
// Fiecare casuta e comparata cu partiturile-model din corpus, cu
// imaginile de referinta, cu corpusul normativ Theoreticon Mega si cu
// corectiile confirmate ale lui Stefan, apoi toata partitura e
// reasezata dupa acele modele, la −0,75 mm intre casute. Raportul spune
// cate casute s-au schimbat si de ce, cu citarea regulii/paginii.
var corpusUndoLocal = null;
function placeCorpusLocal() {
  var d = doc();
  var variant = currentVariant();
  var setup = pageSetupOf(d);
  var gapBefore = isFinite(Number(setup.neumeGapMm)) ? Number(setup.neumeGapMm) : -0.75;
  var confirmed = {};
  var confirmedCount = 0;
  (data.placementPresets || []).forEach(function (preset) {
    if (preset.status === "confirmat" || preset.status === "corectat") {
      confirmed[preset.comboKey] = preset; confirmedCount += 1;
    }
  });
  var citation = variant && variant.citations && variant.citations[0]
    ? "Theoreticon Mega " + variant.citations[0].rule + " · PDF " +
      variant.citations[0].pdf + " · " + variant.citations[0].para
    : "corpusul normativ Theoreticon Mega";
  var reference = "regula extrasă din partiturile-model din corpus și din imaginile de referință ale lui Stefan";
  var hasModeKey = d.elements.some(function (el) { return el.type === "modekey"; });
  var firstNote = -1;
  d.elements.forEach(function (el, i) {
    if (firstNote < 0 && el.type === "note") firstNote = i;
  });
  var changes = [];
  var placed = d.elements.map(function (original, index) {
    var el = {};
    Object.keys(original).forEach(function (k) { el[k] = original[k]; });
    if (original.offsets) {
      el.offsets = {};
      Object.keys(original.offsets).forEach(function (k) {
        el.offsets[k] = original.offsets[k];
      });
    }
    var reasons = [];
    function reason(text, source) {
      if (!reasons.some(function (r) { return r.text === text; }))
        reasons.push({ text: text, source: source });
    }
    if (el.type === "note") {
      var place = (G.PLACEMENT || {})[el.q] || {};
      if (el.gorgon === "Gorgon_Bottom" && !place.gorgonBottom) {
        el.gorgon = "Gorgon_Top";
        reason("gorgonul a urcat deasupra semnului de bază (dedesubt stă doar la oligonul fără sprijin dedesubt și la kentemata singură)", reference);
      }
      if (el.time && el.time.indexOf("Klasma") === 0) {
        if (place.klasma === "none") {
          delete el.time;
          reason("klasma a fost scoasă de pe " + el.q + ", unde nu are voie",
            "Theoreticon Mega TM-II-B-120-2 · PDF 70 · §120");
        } else {
          var klasma = place.klasma === "top" ? "Klasma_Top" : "Klasma_Bottom";
          if (el.time !== klasma) {
            el.time = klasma;
            reason("klasma a trecut " + (klasma === "Klasma_Bottom" ? "dedesubt" : "deasupra") + ", în partea ei pentru " + el.q, reference);
          }
        }
      }
      if (el.gorgon && /(argon|hemiolion)/i.test(el.gorgon) && !place.argon) {
        reason("argonul (" + el.gorgon + ") a fost scos de pe " + el.q + ": argonul stă doar pe oligonul cu kentemata dedesubt",
          "Theoreticon Mega TM-II-B-126-2 · PDF 72 · §126");
        delete el.gorgon;
      } else if (el.gorgon && !place.gorgon) {
        reasons = reasons.filter(function (r) {
          return r.text.indexOf("gorgonul a urcat") !== 0;
        });
        reason("gorgonul (" + el.gorgon + ") a fost scos de pe " + el.q + ", unde nu se pune gorgon",
          "regula de combinație din corpusul normativ / practica Neanes");
        delete el.gorgon;
      }
      if (el.time && (place.blockedTime || []).indexOf(el.time) >= 0) {
        reason("semnul temporal (" + el.time + ") a fost scos de pe " + el.q + ", unde nu are voie",
          /^(Apli|Dipli|Tripli|Tetrapli)/.test(el.time)
            ? "Theoreticon Mega TM-II-B-119-9 · PDF 70 · §119"
            : "regula de combinație din corpusul normativ / practica Neanes");
        delete el.time;
      }
      if (el.vocal && (place.blockedVocal || []).indexOf(el.vocal) >= 0) {
        reason("expresia vocală (" + el.vocal + ") a fost scoasă de pe " + el.q + ", unde nu are voie",
          el.vocal.indexOf("Omalon") === 0
            ? "Theoreticon Mega TM-II-C-131-2 · PDF 74 · §131"
            : el.vocal.indexOf("Psifiston") === 0
              ? "Theoreticon Mega TM-II-C-133-2 · PDF 74-75 · §133"
              : "regula de combinație din corpusul normativ / practica Neanes");
        delete el.vocal;
      }
      if (el.vareia && place.blockedVareia) {
        reason("vareia a fost scoasă de pe " + el.q + ": vareia se pune la toate caracterele, afară de kentemata",
          "Theoreticon Mega TM-II-C-130-2 · PDF 74 · §130");
        el.vareia = false;
      }
      if (hasModeKey && index === firstNote && !el.ison && variant) {
        el.ison = variant.ison;
        reason("isonul de pornire " + variant.ison + " a fost pus pe prima neumă, după glasul " + variant.label, citation);
      }
    }
    if ((el.type === "martyria" || el.type === "modekey") && variant) {
      var note = el.note || variant.initialNote;
      var filled = false;
      if (!el.rootSign) { el.rootSign = rootForVariant(variant, note); filled = true; }
      if (!el.scale) { el.scale = variant.scaleName; filled = true; }
      if (el.type === "modekey" && !el.variant) { el.variant = variant.id; filled = true; }
      if (filled) {
        reason("martiria " + note + " a primit rădăcina Neanes (" + el.rootSign + ") și scara " + el.scale + ", curată și roșie", citation);
      }
    }
    var offsets = {};
    Object.keys(el.offsets || {}).forEach(function (k) { offsets[k] = el.offsets[k]; });
    var offsetsChanged = false;
    presentTargets(el).forEach(function (target) {
      var combo = comboKeyOf(el, target);
      if (target !== "base" && !combo.signValue) return;
      var preset = confirmed[combo.comboKey] ||
        (target === "base" ? null
          : confirmed["*|" + target + "|" + combo.signValue + "|" +
            combo.side]);
      if (!preset) return;
      var current = offsets[target] || 0;
      if (current === preset.offsetSteps) return;
      if (preset.offsetSteps === 0) delete offsets[target];
      else offsets[target] = preset.offsetSteps;
      offsetsChanged = true;
      reason("așezarea fină a urmat corecția ta confirmată (" +
        (preset.offsetSteps > 0 ? "+" : "") + preset.offsetSteps +
        " trepte, din " + preset.samples + " probe)",
        "istoricul tău de învățare — preset confirmat de tine");
    });
    if (offsetsChanged) {
      if (Object.keys(offsets).length) el.offsets = offsets;
      else delete el.offsets;
    }
    if (JSON.stringify(el) !== JSON.stringify(original)) {
      changes.push({ index: index, elementId: el.id,
        label: el.type === "note" ? el.q + (el.lyrics ? " «" + el.lyrics + "»" : "")
          : el.type === "martyria" ? "martirie " + (el.note || "Pa") : el.type,
        reasons: reasons });
    }
    return el;
  });
  var titles = (data.corpus || []).map(function (c) { return c.title; });
  var lines = ["Am comparat fiecare dintre cele " + d.elements.length +
    " căsuțe cu " + (titles.length
      ? "regulile extrase din partiturile tale din corpus (" + titles.slice(0, 4).join("; ") + ") și din imaginile de referință"
      : "regulile extrase din imaginile de referință") +
    ", regulile din corpusul normativ Theoreticon Mega" +
    (confirmedCount ? ", corecțiile tale confirmate (" + confirmedCount + ")" : "") + "."];
  if (gapBefore !== -0.75) {
    lines.push("Spațierea dintre căsuțe a revenit la standard: −0,75 mm (era " + gapBefore + " mm).");
  }
  if (!changes.length && gapBefore === -0.75) {
    lines.push("Toate căsuțele erau deja așezate conform corpusului — nu am schimbat nimic.");
  } else if (changes.length) {
    var conformCount = d.elements.length - changes.length;
    lines.push("Am reașezat " + changes.length + " căsuțe; " + conformCount +
      (conformCount === 1 ? " era deja conformă" : " erau deja conforme") + ". De ce:");
    var groups = {};
    changes.forEach(function (change) {
      change.reasons.forEach(function (r) {
        var key = r.text + " [" + r.source + "]";
        if (!groups[key]) groups[key] = { count: 0, examples: [] };
        groups[key].count += 1;
        if (groups[key].examples.length < 3)
          groups[key].examples.push("poziția " + (change.index + 1) + " (" + change.label + ")");
      });
    });
    Object.keys(groups).forEach(function (key) {
      lines.push("• " + groups[key].count + "× " + key + " — ex. " +
        groups[key].examples.join(", ") + ".");
    });
  }
  recordLearning("asezare_conform_corpusului",
    "Asezare conform corpusului (local): " + d.elements.length +
      " casute comparate, " + changes.length + " reasezate" +
      (gapBefore !== -0.75 ? ", spatiere " + gapBefore + " mm -> -0,75 mm" : ""),
    { checked: d.elements.length, changes: changes, gapMmBefore: gapBefore,
      corpusTitles: titles, confirmedPresets: confirmedCount }, selection);
  if (changes.length || gapBefore !== -0.75) {
    var beforePlaced = JSON.stringify(d.elements);
    corpusUndoLocal = { docIndex: docIndex,
      elements: beforePlaced, pageSetupJson: d.pageSetupJson };
    d.elements = placed;
    addLabeledExample("asezare_conform_corpusului",
      "Asezare conform corpusului aplicata de Stefan: " +
        changes.length + " casute reasezate din " + d.elements.length,
      beforePlaced, JSON.stringify(d.elements));
    setup.neumeGapMm = 2;
    d.pageSetupJson = JSON.stringify(setup);
    lines.push("Schimbarea a intrat în istoric. Dacă o căsuță nu stă cum vrei, corecteaz-o cu Mai sus / Mai jos: corecția ta devine model pentru așezările viitoare. Butonul „Anulează așezarea (Undo)” readuce starea dinainte.");
  }
  save(); renderScore(); renderSelected();
  return lines.join("\\n");
}
function undoCorpusLocal() {
  if (!corpusUndoLocal || corpusUndoLocal.docIndex !== docIndex)
    return "Nu am o așezare conform corpusului de anulat în documentul acesta.";
  var d = doc();
  try { d.elements = JSON.parse(corpusUndoLocal.elements); } catch (e) {}
  d.pageSetupJson = corpusUndoLocal.pageSetupJson;
  corpusUndoLocal = null;
  recordLearning("anulare", "Asezarea conform corpusului anulata (undo, local)", {}, selection);
  save(); renderScore(); renderSelected();
  return "Am anulat așezarea conform corpusului: căsuțele și spațierea au revenit la starea dinainte.";
}


// ---- Profilul de administrator al modelului AI (local) ----
// Acelasi profil ca in web: administrator partitura, fidel Theoreticon
// Mega. Stefan ramane stapan: fiecare corectie aplicata se raporteaza
// in chat (ce, unde, de ce, citare) si se anuleaza cu Undo; nesigurul
// se propune; martiriile se corecteaza doar cu confirmarea lui.
// Permisiunile sunt comutabile in chat si se salveaza in date.
function adminPermsLocal() {
  if (!data.adminPermissions) {
    data.adminPermissions = { canCorrectScore: true, canCorrectText: true,
      strictMartyriae: true };
  }
  return data.adminPermissions;
}
var martyriaProposalsLocal = [];
var martyriaBadLocal = {};
function noteStepLocal(note) {
  var canonical = canonicalNoteLocal(note);
  var index = MARTYRIA_NOTES_LOCAL.indexOf(canonical);
  return index >= 0 ? index - 9 : 0;
}
function stepNameLocal(step) {
  var exact = MARTYRIA_NOTES_LOCAL[step + 9];
  if (exact) return exact;
  var names = ["Zo", "Ni", "Pa", "Vu", "Ga", "Di", "Ke"];
  var idx = ((step + 2) % 7 + 7) % 7;
  var octave = Math.floor((step + 2) / 7);
  return names[idx] + (octave > 0 ? "′".repeat(octave)
    : octave < 0 ? ",".repeat(-octave) : "");
}
function cadenceNotesLocal(text) {
  return String(text || "").split(/[ ,(\\/]/).filter(function (part) {
    return ["Pa", "Vu", "Ga", "Di", "Ke", "Zo", "Ni"].indexOf(part) >= 0;
  });
}
function verifyMartyriaeLocal() {
  var d = doc();
  var variant = currentVariant();
  var perms = adminPermsLocal();
  var strict = perms.strictMartyriae !== false;
  var citation = variant && variant.citations && variant.citations[0]
    ? "Theoreticon Mega " + variant.citations[0].rule + " · PDF " +
      variant.citations[0].pdf + " · " + variant.citations[0].para
    : "corpusul normativ Theoreticon Mega";
  var lines = ["Verificarea martiriilor — " + (variant ? variant.label : "") +
    (strict ? ", strict, dupa Theoreticon Mega." :
      " (verificarea stricta e oprita in permisiunile administratorului).")];
  if (variant) {
    lines.push("Ison " + variant.ison + ", martirie initiala " +
      variant.initialNote + ", dominante " + variant.dominants.join(", ") +
      ", cadente incomplete " + variant.cadences.incomplete +
      ", complete " + variant.cadences.complete + ", finale " +
      variant.cadences.final + " [" + citation + "].");
    if (variant.confidence !== "mare") {
      lines.push("Incredere " + variant.confidence + " in corpus pentru " +
        "varianta aceasta — de verificat psaltic" +
        (variant.verifyNote ? ": " + variant.verifyNote : "."));
    }
  }
  martyriaProposalsLocal = [];
  martyriaBadLocal = {};
  var step = 0;
  var phraseLyrics = "";
  var activeFthora = "";
  var notesSinceMartyria = 0;
  var checks = [];
  var modeKey = null;
  var modeKeyIndex = -1;
  d.elements.forEach(function (el, index) {
    if (el.type === "note") {
      step += (G.INTERVAL || {})[el.q] || 0;
      if (el.lyrics) phraseLyrics += el.lyrics;
      if (el.fthora) activeFthora = el.fthora;
      if (el.q !== "Cross" && el.q !== "Breath") notesSinceMartyria += 1;
    } else if (el.type === "martyria" && el.note) {
      var written = canonicalNoteLocal(el.note);
      if (!isKnownNoteLocal(written)) {
        phraseLyrics = ""; activeFthora = ""; notesSinceMartyria = 0;
        return;
      }
      var writtenStep = noteStepLocal(written);
      // Martirie de început (fără neume de la ultima): nu se verifică.
      // Octava conteaza; martiria de baza se compara pe clasa.
      if (notesSinceMartyria > 0) {
        checks.push({ index: index, written: written,
          computed: stepNameLocal(step),
          ok: step === writtenStep ||
            (!/(High|Low)$/.test(written) &&
              ((step - writtenStep) % 7 + 7) % 7 === 0),
          phraseLyrics: phraseLyrics.slice(-42), fthora: activeFthora,
          rootSign: el.rootSign || "", scale: el.scale || "" });
      }
      step = writtenStep;
      if (el.martyriaNeume) step += (G.INTERVAL || {})[el.martyriaNeume] || 0;
      phraseLyrics = "";
      activeFthora = "";
      notesSinceMartyria = 0;
    } else if (el.type === "modekey") {
      modeKey = el; modeKeyIndex = index;
      if (isKnownNoteLocal(el.note)) step = noteStepLocal(el.note);
      phraseLyrics = "";
      activeFthora = "";
      notesSinceMartyria = 0;
    }
  });
  var okCount = 0;
  var total = checks.length + (modeKey ? 1 : 0);
  if (!modeKey && !checks.length) {
    lines.push("Nu exista martirie initiala si nici martirii in partitura. " +
      "Cartea cere o martirie care sa arate de unde se incepe melodia " +
      "[TM-I-E-44-1 · PDF 32 · tiparit 16 · §44]. Nu am schimbat nimic.");
    return lines.join("\\n");
  }
  if (modeKey && variant) {
    var written0 = modeKey.note || variant.initialNote;
    if (written0 === variant.initialNote) {
      okCount += 1;
      lines.push("✓ Martiria initiala " + written0 +
        " [TM-I-IB-102-1 · PDF 61 · §102].");
    } else {
      // Început pe alt sunet decât cel obișnuit al glasului poate fi
      // voit (apihima): se notează, nu se semnalează ca greșeală.
      okCount += 1;
      lines.push("✓ Martiria initiala " + written0 +
        " (glasul incepe de obicei pe " + variant.initialNote +
        ") [TM-I-IB-102-1 · PDF 61 · §102].");
    }
  }
  var incomplete = variant ? cadenceNotesLocal(variant.cadences.incomplete) : [];
  var complete = variant ? cadenceNotesLocal(variant.cadences.complete) : [];
  var finalNotes = variant ? cadenceNotesLocal(variant.cadences.final) : [];
  checks.forEach(function (check, i) {
    var notesAfter = d.elements.slice(check.index + 1).filter(function (el) {
      return el.type === "note";
    }).length;
    var kind = (i === checks.length - 1 && notesAfter <= 2) ? "finala" : "mediana";
    var writtenBase = baseNoteLocal(check.written);
    var role = finalNotes.indexOf(writtenBase) >= 0 ? "cadenta finala a glasului"
      : complete.indexOf(writtenBase) >= 0 ? "cadenta completa a glasului"
      : incomplete.indexOf(writtenBase) >= 0 ? "cadenta incompleta a glasului"
      : variant && variant.dominants.indexOf(writtenBase) >= 0
        ? "sunet dominant al glasului" : "";
    var issues = [];
    if (!check.ok) {
      // Martiria e citită din original: nu o schimbăm după socoteală.
      // Fraza dinaintea ei se recitește pe original.
      issues.push("fraza dinainte cade calculat pe " + check.computed +
        (check.phraseLyrics ? " dupa «…" + check.phraseLyrics + "»" : "") +
        ", martiria scrisa e " + check.written +
        " — de recitit pe original" +
        (check.fthora ? "; in fraza e activa fthora " + check.fthora +
          ", care schimba scara — socoteala e orientativa" : ""));
    }
    var cite = kind === "finala"
      ? "TM-I-IB-103-1 · PDF 62 · §103; TM-121-188 · PDF 160 · §322"
      : "TM-I-IB-103-1 · PDF 62 · §103";
    if (!issues.length) {
      okCount += 1;
      lines.push("✓ Martiria " + (i + 1) + " (" + kind + ") " + check.written +
        " — intervalele cumulate cad corect" + (role ? ", " + role : "") +
        (check.fthora ? ", cu fthora " + check.fthora + " activa in fraza" : "") +
        " [" + cite + "].");
    } else {
      martyriaBadLocal[check.index] = true;
      lines.push("⚠ Martiria " + (i + 1) + " (" + kind + ", pozitia " +
        (check.index + 1) + "): " + issues.join("; ") + " [" + cite + "; " +
        citation + "]. Semnalata rosu in partitura.");
    }
  });
  var badCount = Object.keys(martyriaBadLocal).length;
  lines.push("Rezumat: " + okCount + " din " + total + " martirii conforme" +
    (badCount ? ", " + badCount + " de verificat" : "") + ".");
  if (badCount >= 3 && okCount * 3 <= total) {
    lines.push("Atentie: aproape toate martiriile nu cad pe socoteala " +
      "intervalelor. Inainte sa aplici corectia propusa, verifica " +
      "transcrierea cu originalul: o singura neuma citita gresit " +
      "deplaseaza toata fraza, iar fthorele schimba scara. Socoteala e " +
      "orientativa — ochiul psaltului decide.");
  }
  if (badCount) {
    lines.push("Martiriile nu se schimba dupa socoteala: sunt citite din " +
      "original. Frazele semnalate se recitesc pe original.");
  }
  recordLearning("verificare_martirii_admin",
    "Verificare martirii (administrator local): " + okCount + " din " +
      total + " conforme",
    { strict: strict, bad: Object.keys(martyriaBadLocal) }, selection);
  save(); renderScore();
  return lines.join("\\n");
}
function applyMartyriaeLocal() {
  return "Martiriile nu se schimba dupa socoteala intervalelor: sunt " +
    "citite din original, iar derivele sunt in frazele dinaintea lor. " +
    "Scrie „verifica martiriile” si reciteste frazele semnalate pe original.";
}
function correctScoreLocal() {
  var perms = adminPermsLocal();
  if (perms.canCorrectScore === false) {
    return "Permisiunea „poate corecta partitura” e oprita in chatul " +
      "administratorului, deci nu am schimbat nimic — doar raportez. " +
      "Porneste permisiunea daca vrei sa corectez asezarea semnelor, " +
      "combinatiile interzise si spatierea stransa sub 0 mm conform regulii tale " +
      "si Theoreticonului.";
  }
  return "Corectia partiturii — administrator, fidel Theoreticon Mega.\\n" +
    placeCorpusLocal();
}
function correctTextLocal() {
  var perms = adminPermsLocal();
  if (perms.canCorrectText === false) {
    return "Permisiunea „poate corecta textul” e oprita in chatul " +
      "administratorului, deci nu am schimbat nimic. Porneste-o daca " +
      "vrei sa corectez silabele de sub neume, ortografia greaca/romana " +
      "si alinierea silaba–neuma, cu glosarul si memoria de fraze.";
  }
  var d = doc();
  var before = JSON.stringify(d.elements);
  var changes = [];
  var proposals = [];
  function laterLyrics(index) {
    for (var i = index + 1; i < d.elements.length; i += 1) {
      var el = d.elements[i];
      if (el.type === "barline" || el.type === "martyria" ||
          el.type === "modekey" || el.type === "text") return false;
      if (el.type === "note" && el.lyrics && el.lyrics.trim()) return true;
    }
    return false;
  }
  var seenSyllable = false;
  d.elements.forEach(function (el, index) {
    if (el.type === "barline" || el.type === "martyria" ||
        el.type === "modekey" || el.type === "text") seenSyllable = false;
    if ((el.type === "text" || el.type === "dropcap") && el.content) {
      var fixedText = el.content.normalize("NFC")
        .split("ş").join("ș").split("ţ").join("ț")
        .split("Ş").join("Ș").split("Ţ").join("Ț")
        .replace(/σ(?=[\\s.,;:·!?)\\]]|$)/g, "ς")
        .replace(/\\s+/g, " ").trim();
      if (fixedText !== el.content) {
        changes.push("pozitia " + (index + 1) + ": textul «" + el.content +
          "» → «" + fixedText + "» [ortografie greaca/romana]");
        el.content = fixedText;
      }
    }
    if (el.type !== "note") return;
    var lyrics = (el.lyrics || "").normalize("NFC")
      .split("ş").join("ș").split("ţ").join("ț")
      .split("Ş").join("Ș").split("Ţ").join("Ț")
      .replace(/\\s+/g, " ").trim();
    if (/^[‾_–—-]+$/.test(lyrics)) { lyrics = ""; el.melisma = true; }
    if (lyrics.length > 1 && lyrics.slice(-1) === "-") {
      lyrics = lyrics.slice(0, -1); el.hyphen = true;
    }
    if (lyrics.indexOf(" ") >= 0) {
      proposals.push("pozitia " + (index + 1) + ": silaba «" + lyrics +
        "» contine un spatiu — de impartit pe neume, nu am schimbat-o singur");
    }
    var next = d.elements[index + 1];
    var phraseEnd = !next || next.type === "barline" ||
      next.type === "martyria" || next.type === "modekey" ||
      next.type === "text" || next.type === "pagebreak";
    if (el.hyphen && lyrics.slice(-1) === "ς") {
      lyrics = lyrics.slice(0, -1) + "σ";
    } else if (!el.hyphen && lyrics.slice(-1) === "σ" && phraseEnd) {
      lyrics = lyrics.slice(0, -1) + "ς";
    }
    if (lyrics) {
      seenSyllable = true;
      if (el.melisma) delete el.melisma;
      if (el.hyphen && !laterLyrics(index)) delete el.hyphen;
    } else if (seenSyllable && !el.melisma) {
      el.melisma = true;
    }
    if (lyrics) el.lyrics = lyrics; else delete el.lyrics;
  });
  var reconstructed = d.elements.filter(function (el) {
    return el.type === "note" && el.lyrics;
  }).map(function (el) { return el.lyrics + (el.hyphen ? "" : " "); })
    .join("").replace(/\\s+/g, " ").trim();
  var plain = reconstructed.normalize("NFD")
    .replace(/[\\u0300-\\u036f]/g, "").toLowerCase();
  (data.phrases || []).forEach(function (phrase) {
    var greek = String(phrase.greek || "").normalize("NFD")
      .replace(/[\\u0300-\\u036f]/g, "").toLowerCase()
      .replace(/[.,;:·!?]/g, "").trim();
    if (greek.length >= 12 && plain.indexOf(greek.slice(0, 60)) >= 0 &&
        proposals.length < 6) {
      proposals.push("fraza e in memoria de fraze: «" + phrase.greek +
        "» = «" + phrase.romanian + "» [" +
        (phrase.source || "memoria de fraze") + "]");
    }
  });
  var changed = JSON.stringify(d.elements) !== before;
  var lines = ["Corectia textului — administrator, cu glosarul si memoria de fraze."];
  if (!changed && !changes.length) {
    lines.push("Am verificat silabele de sub neume, ortografia " +
      "greaca/romana si alinierea silaba–neuma: nu am gasit nimic de " +
      "corectat sigur, nu am schimbat nimic.");
  } else {
    corpusUndoLocal = { docIndex: docIndex, elements: before,
      pageSetupJson: d.pageSetupJson };
    lines.push("Am aplicat corectia de text (silabe, ortografie, " +
      "aliniere silaba–neuma).");
    changes.slice(0, 8).forEach(function (change) {
      lines.push("• " + change);
    });
    lines.push("Corectia a intrat in istoric si se anuleaza cu Undo.");
  }
  if (proposals.length) {
    lines.push("Propuse, neaplicate (decizia e a ta):");
    proposals.slice(0, 8).forEach(function (proposal) {
      lines.push("• " + proposal);
    });
  }
  recordLearning("corectie_text_admin",
    "Corectie text (administrator local): " +
      (changed ? "aplicata" : "nimic de corectat sigur"),
    { changes: changes, proposals: proposals }, selection);
  if (changed) {
    addLabeledExample("corectie_text_admin",
      "Text corectat de administrator si pastrat de Stefan: " +
        changes.slice(0, 4).join("; "),
      before, JSON.stringify(d.elements));
  }
  save(); renderScore(); renderSelected();
  return lines.join("\\n");
}

// ---- Selector pe neuma, capat de rand, greseli, sugestii de analiza,
// subagenti si analiza video (local, aceeasi experienta ca in web) ----
// Unde pune Stefan selectorul pe o neuma (hover sau apasare), neuma se
// selecteaza automat (aurie) si Kratima intreaba simplu „Capat de
// rand?" cu Da/Nu si numaratoare de 3 secunde. Fara raspuns si fara
// paragraf nou selectat, randurile se leaga automat, cu mesaj discret
// si Undo. Orice alta apasare opreste numaratoarea.
function toastLocal(message) {
  var toast = document.getElementById("toastLocal");
  if (!toast) return;
  toast.textContent = message;
  toast.style.display = "block";
  setTimeout(function () { toast.style.display = "none"; }, 4200);
}
function pushChatLocal(content) {
  if (!Array.isArray(data.localChat)) data.localChat = [];
  data.localChat.push({ role: "assistant", content: content });
  save(); renderChat();
}
function stopLineEndLocal() {
  if (lineEndTimerLocal !== null) {
    clearInterval(lineEndTimerLocal);
    lineEndTimerLocal = null;
  }
}
function renderLineEndBar() {
  var bar = document.getElementById("lineEndBar");
  if (!bar) return;
  if (!lineEndLocal) { bar.style.display = "none"; bar.innerHTML = ""; return; }
  var el = doc().elements[lineEndLocal.index];
  var seconds = lineEndLocal.secondsLeft;
  bar.style.display = "flex";
  bar.innerHTML = "<strong>Capăt de rând?</strong>" +
    (el && el.lineBreak ? "<span>(acum e marcat capăt de rând)</span>" : "") +
    '<button type="button" id="lineEndYes" class="primary">Da, capăt de rând</button>' +
    '<button type="button" id="lineEndNo">Nu, leagă rândurile</button>' +
    (seconds !== null
      ? '<span class="track" aria-hidden="true"><span class="fill" style="display:block;width:' +
        Math.round(seconds / 3 * 100) + '%"></span></span>' +
        '<span role="status">leg rândurile în ' + seconds + 's…</span>'
      : '<span role="status">numărătoarea e oprită — răspunde când vrei</span>');
  document.getElementById("lineEndYes").addEventListener("click", function () {
    markLineEndLocal(lineEndLocal.index);
  });
  document.getElementById("lineEndNo").addEventListener("click", function () {
    linkRowsLocal(lineEndLocal.index, false);
  });
}
function snapshotUndoLocal() {
  corpusUndoLocal = { docIndex: docIndex,
    elements: JSON.stringify(doc().elements),
    pageSetupJson: doc().pageSetupJson };
}
function linkRowsLocal(index, automatic) {
  var d = doc();
  var el = d.elements[index];
  stopLineEndLocal();
  lineEndLocal = null;
  renderLineEndBar();
  if (!el || !el.lineBreak) {
    if (!automatic)
      toastLocal("Nu e capăt de rând aici: rândurile rămân legate, curgerea continuă.");
    return;
  }
  snapshotUndoLocal();
  delete el.lineBreak; delete el.manualBreak;
  recordLearning("rand",
    automatic
      ? "Randuri legate automat dupa 3 secunde fara paragraf nou, la pozitia " + (index + 1) + " (local)"
      : "Randuri legate de Stefan la pozitia " + (index + 1) + ": nu e capat de rand (local)",
    { index: index, automatic: automatic, lineBreak: false }, index);
  save(); renderScore(); renderSelected();
  var message = automatic
    ? "Am legat rândurile automat (3 secunde fără paragraf nou): curgerea continuă de aici. Undo le desface."
    : "Am legat rândurile: curgerea continuă de aici. Undo desface.";
  toastLocal(message);
  if (automatic) pushChatLocal(message);
}
function markLineEndLocal(index) {
  var d = doc();
  var el = d.elements[index];
  stopLineEndLocal();
  lineEndLocal = null;
  renderLineEndBar();
  if (!el) return;
  if (el.lineBreak) {
    toastLocal("E deja capăt de rând aici: paragraful nou începe pe rândul următor.");
    return;
  }
  snapshotUndoLocal();
  el.lineBreak = true; el.manualBreak = true;
  recordLearning("rand",
    "Capat de rand marcat de Stefan la pozitia " + (index + 1) + " (local)",
    { index: index, lineBreak: true }, index);
  save(); renderScore(); renderSelected();
  toastLocal("Capăt de rând marcat: paragraful nou începe pe rândul următor. Undo anulează.");
}
function startLineEndLocal(index) {
  var el = doc().elements[index];
  // Intrebarea „Capat de rand?" doar inaintea majusculei decorative:
  // in rest nu e capat si nu sunt intreruperi in partitura.
  var next = doc().elements[index + 1];
  if (!el || el.type !== "note" || !next || next.type !== "dropcap") {
    stopLineEndLocal();
    lineEndLocal = null;
    renderLineEndBar();
    return;
  }
  stopLineEndLocal();
  lineEndLocal = { index: index, secondsLeft: 3 };
  renderLineEndBar();
  var left = 3;
  lineEndTimerLocal = setInterval(function () {
    left -= 1;
    if (left <= 0) { linkRowsLocal(index, true); return; }
    if (lineEndLocal && lineEndLocal.index === index) {
      lineEndLocal.secondsLeft = left;
      renderLineEndBar();
    }
  }, 1000);
}
document.addEventListener("pointerdown", function (event) {
  if (!lineEndLocal || lineEndLocal.secondsLeft === null) return;
  var target = event.target;
  if (target && target.closest &&
      (target.closest("[data-line-end-prompt]") ||
       target.closest("#score .cell"))) return;
  stopLineEndLocal();
  lineEndLocal.secondsLeft = null;
  renderLineEndBar();
}, true);
function selectElementLocal(index, askLineEnd) {
  selection = index;
  selectionRangeLocal = null;
  document.querySelectorAll("#score .cell.selected").forEach(
    function (other) { other.classList.remove("selected"); });
  var cell = document.querySelector(
    '#score .cell[data-index="' + index + '"]');
  if (cell) cell.classList.add("selected");
  renderSelected();
  renderPalette();
  if (askLineEnd) startLineEndLocal(index);
}
function scrollToElementLocal(index) {
  var cell = document.querySelector(
    '#score .cell[data-index="' + index + '"]');
  if (cell) cell.scrollIntoView({ behavior: "smooth", block: "center" });
}

// Greșelile: combinații interzise, martirii neconforme, silabe
// nealiniate, așezare neconformă, neume nesigure — câte una pe element,
// cu agentul responsabil (pentru subagenții din chat).

// Raportul Axion Stanitsas (24 de sugestii, 25 dec 2026), aceeasi
// sursa ca in web (axionReport.ts): grupate pe subagent in chat, cu
// element selectabil, citare, Aplica/Respinge/Mai tarziu si video.
// Nimic aplicat automat din raport.
function markLocal(indices, beforeLabel, afterLabel) {
  return { kind: "mark-uncertain", indices: indices,
    beforeLabel: beforeLabel, afterLabel: afterLabel };
}
function recordLocal(beforeLabel, afterLabel) {
  return { kind: "record", beforeLabel: beforeLabel,
    afterLabel: afterLabel };
}
var mark = markLocal;
var record = recordLocal;
var AXION_REPORT_LOCAL = [
 {
  "reportNo": 1,
  "agent": "martirii",
  "severity": "eroare",
  "index": 39,
  "rangeStart": 2,
  "rangeEnd": 39,
  "label": "Fraza 1 Μεγαλύνομεν…τιμιωτέραν nu cade pe martiria Di",
  "messages": [
   "Martiria Di e citită din original, dar fraza dinaintea ei cade calculat mult mai jos. Eroarea e în neumele transcrise, nu în martirie [TM-I-IB-103-1 · PDF 62 · §103]."
  ],
  "proposal": "Recitește fraza din imagine, mai ales hyporoe și oligon+kentemata.",
  "confidence": "mare că eroarea e în neume",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    7,
    15,
    20,
    25,
    27
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 2,
  "agent": "martirii",
  "severity": "avertisment",
  "index": 92,
  "rangeStart": 78,
  "rangeEnd": 92,
  "label": "Fraza 3 Μυστήριον ξένον cade pe Ga, martiria scrie Pa",
  "messages": [
   "Ga e cadența imperfectă a glasului 1: ori martiria din original e Ga, ori coada frazei e citită un pas prea sus [TM-121-185 · PDF 160 · §322]."
  ],
  "proposal": "Verifică în original martiria și coada ξένον.",
  "confidence": "medie",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    88,
    90,
    91
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 3,
  "agent": "martirii",
  "severity": "avertisment",
  "index": 112,
  "rangeStart": 93,
  "rangeEnd": 112,
  "label": "Fraza 4 ὁρῶ καὶ παράδοξον cade un pas sub martiria Pa",
  "messages": [
   "Probabil un singur semn citit greșit, în melisma ξον de la capătul frazei [TM-I-IB-103-1 · PDF 62 · §103]."
  ],
  "proposal": "Recitește melisma ξον din imagine.",
  "confidence": "medie",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    110,
    111
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 4,
  "agent": "martirii",
  "severity": "avertisment",
  "index": 125,
  "rangeStart": 113,
  "rangeEnd": 125,
  "label": "Fraza 5 οὐρανὸν τὸ σπήλαιον cade un pas peste martiria Pa",
  "messages": [
   "Sunetul calculat nu e nici dominantă, nici cadență a glasului — nu e intenționat [TM-121-181 · §321]."
  ],
  "proposal": "Recitește τὸ σπήλαιον din imagine.",
  "confidence": "mare",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    118,
    122,
    124
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 5,
  "agent": "martirii",
  "severity": "avertisment",
  "index": 152,
  "rangeStart": 134,
  "rangeEnd": 152,
  "label": "Fraza 7 χερουβικὸν τὴν Παρθένον cade un pas peste martiria Pa",
  "messages": [
   "Începutul frazei e curat; deriva pornește de la βι- încolo [TM-I-IB-103-1 · PDF 62 · §103]."
  ],
  "proposal": "Recitește de la βι- până la Παρθένον.",
  "confidence": "medie-mare",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    139,
    144,
    151
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 6,
  "agent": "cadente",
  "severity": "avertisment",
  "index": 193,
  "rangeStart": 182,
  "rangeEnd": 206,
  "label": "Frazele ἀχώρητος și Χριστὸς ὁ Θεός se încheie la fel, cu oligon+kentima",
  "messages": [
   "Ambele fraze se încheie cu aceeași compusă finală; dacă e citită greșit, o singură corectură de citire le repară pe amândouă [TM-121-186 · PDF 160 · §322]."
  ],
  "proposal": "Verifică cele două compuse finale în imagine.",
  "confidence": "medie-mare pentru tipar",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    192,
    205
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 7,
  "agent": "cadente",
  "severity": "avertisment",
  "index": 238,
  "rangeStart": 238,
  "rangeEnd": 250,
  "label": "Linia alternativă ἄνω στρατευ-… nu are martirie de început",
  "messages": [
   "Linia alternativă e variantă a frazei din mijloc și nu are martirie proprie de început [TM-I-IB-102-1/102-2 · §102]."
  ],
  "proposal": "Pun martiria Ni de început după titlul liniei alternative. Se vede imediat și se anulează cu Undo.",
  "confidence": "mare",
  "reportFix": {
   "kind": "insert-martyria",
   "insertNote": "Ni",
   "beforeLabel": "linia alternativă fără martirie de început",
   "afterLabel": "linia alternativă cu martirie Ni de început"
  }
 },
 {
  "reportNo": 8,
  "agent": "martirii",
  "severity": "eroare",
  "index": 88,
  "rangeStart": 88,
  "rangeEnd": 232,
  "label": "Trei fthore cromatice dure pe Di, două pe gazde greșite",
  "messages": [
   "Cea de la ξέ- stă corect; cele de la κα- și μεν stau pe alt sunet decât Di. Trei semne identice în piesă scurtă sugerează citire sistematic greșită; fthora se folosește rar [TM-385-03 · PDF 188 · §385; TM-415-01/02 · PDF 200 · §415]."
  ],
  "proposal": "Verifică cele trei semne odată, în imagine mărită: fthora cromatică dură sau alt semn asemănător?",
  "confidence": "mare că trebuie clarificat",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    88,
    100,
    232
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 9,
  "agent": "asezare",
  "severity": "sugestie",
  "index": 19,
  "rangeStart": 19,
  "rangeEnd": 164,
  "label": "Kentemata după petasti, în 3 locuri certe",
  "messages": [
   "Cartea spune că kentemata nu se pun după petasti; în notația modernă succesiunea apare des [TM-II-D-140-6 · PDF 77 · §140]."
  ],
  "proposal": "Dacă grafia e confirmată în original, rămâne ca transcriere fidelă.",
  "confidence": "mare pentru regulă, medie pentru aplicare",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    19,
    83,
    137,
    164
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 10,
  "agent": "asezare",
  "severity": "sugestie",
  "index": 60,
  "rangeStart": 59,
  "rangeEnd": 60,
  "label": "Hyporoe după kentemata, un caz (τῶν ἄ-νω)",
  "messages": [
   "Ipodroea urmează tuturor caracterelor afară de kentemata; după un compus modern succesiunea e obișnuită [TM-II-D-142-6 · PDF 78 · §142]."
  ],
  "proposal": "De verificat în original, fără corectare automată.",
  "confidence": "medie",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    60
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 11,
  "agent": "asezare",
  "severity": "sugestie",
  "index": 2,
  "rangeStart": 2,
  "rangeEnd": 39,
  "label": "Pagina: −0,75 mm între căsuțe și rânduri justify",
  "messages": [
   "Regula ta de așezare: −0,75 mm între căsuțe, rândurile complete întinse până la marginea dreaptă."
  ],
  "proposal": "Setez pagina așa. Se vede imediat; Undo anulează.",
  "confidence": "mare",
  "reportFix": {
   "kind": "settings",
   "beforeLabel": "pagină fără justify / spațiere nestandard",
   "afterLabel": "−0,75 mm între căsuțe + justify pe rândurile complete"
  }
 },
 {
  "reportNo": 13,
  "agent": "asezare",
  "severity": "sugestie",
  "index": 2,
  "rangeStart": 2,
  "rangeEnd": 111,
  "label": "Vareia, 2 cazuri: poziția sus-stânga de verificat vizual",
  "messages": [
   "Din date se vede doar că vareia e prezentă, nu poziția ei. Purtătorii sunt admiși [TM-II-C-130-2 · §130]."
  ],
  "proposal": "Uită-te la cele două vareia în partitură.",
  "confidence": "mare",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    2,
    111
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 14,
  "agent": "asezare",
  "severity": "sugestie",
  "index": 33,
  "rangeStart": 33,
  "rangeEnd": 176,
  "label": "Kentemata independentă cu silabă, 2 cazuri (ραν, κλί)",
  "messages": [
   "Kentemata pe oligon nu ia silabă; cele două cazuri poartă silabă plină [TM-II-D-140-2 · §140]."
  ],
  "proposal": "De reverificat în original.",
  "confidence": "mică-medie",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    33,
    176
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 16,
  "agent": "text",
  "severity": "avertisment",
  "index": 9,
  "rangeStart": 2,
  "rangeEnd": 235,
  "label": "10 silabe-ecou în plus (νο-νον, ραν+ρα-αν, κα-αὶ…)",
  "messages": [
   "Vocalele-ecou au rămas silabe pline. Textul e complet: nicio silabă canonică nu lipsește."
  ],
  "proposal": "Convenția e alegerea ta: ecourile ca melismă (recomandat pentru diortosire). Nimic nu se șterge singur.",
  "confidence": "mare că inconsistența există",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    6,
    35,
    36,
    81,
    85,
    101,
    159,
    171,
    205,
    230,
    239
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 17,
  "agent": "text",
  "severity": "avertisment",
  "index": 14,
  "rangeStart": 2,
  "rangeEnd": 78,
  "label": "Cratime false (χή-, νω-) și cratime lipsă (ε, υ)",
  "messages": [
   "χὴ- leagă ψυχή de μου și νω- leagă ἄνω de στρατευμάτων; ε și υ după inițiala decorativă n-au cratimă, deși cuvântul continuă."
  ],
  "proposal": "Scot cratimele false și adaug cratimă la ε și υ. Se vede imediat; Undo anulează.",
  "confidence": "mare",
  "reportFix": {
   "kind": "patch",
   "patches": [
    {
     "index": 14,
     "patch": {
      "hyphen": false
     }
    },
    {
     "index": 2,
     "patch": {
      "hyphen": true
     }
    },
    {
     "index": 78,
     "patch": {
      "hyphen": true
     }
    },
    {
     "index": 65,
     "patch": {
      "hyphen": false
     }
    }
   ],
   "beforeLabel": "cratime false χή-, νω-; cratime lipsă la ε, υ",
   "afterLabel": "χὴ μου și ἄνω στρατευμάτων fără cratimă falsă; ε- și υ- cu cratimă"
  }
 },
 {
  "reportNo": 18,
  "agent": "text",
  "severity": "avertisment",
  "index": 9,
  "rangeStart": 9,
  "rangeEnd": 248,
  "label": "Silabă pe hyporoe: 15 cazuri",
  "messages": [
   "Niciun sunet al ipodroei nu ia silabă semnificativă; probabil neuma e citită greșit (hyporoe în loc de pereche de apostrophoi, care pot purta silabă) [TM-II-D-142-3 · §142]."
  ],
  "proposal": "Se leagă de recitirile de la fraze.",
  "confidence": "medie",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    9,
    11,
    45,
    47,
    55,
    67,
    69,
    108,
    144,
    187,
    189,
    224,
    239,
    246,
    248
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 19,
  "agent": "text",
  "severity": "sugestie",
  "index": 78,
  "rangeStart": 77,
  "rangeEnd": 171,
  "label": "Tăieri de rând nefericite (Μυ-, ἐν ᾧ | ᾧ)",
  "messages": [
   "Ortografia e corectă; tăierile de rând rup cuvântul nefericit."
  ],
  "proposal": "La reașezare, capetele de rând să nu rupă Μυστήριον și ἐν ᾧ.",
  "confidence": "mare pentru ortografie",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    78,
    169,
    170,
    171
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 20,
  "agent": "text",
  "severity": "avertisment",
  "index": 2,
  "rangeStart": 2,
  "rangeEnd": 237,
  "label": "14 respirații pierdute; fraze lungi fără koronis",
  "messages": [
   "14 marcaje de respirație s-au pierdut la construire; frazele 1, 2 și 12 au 30–37 de note fără koronis. Stavros = suflu nou [TM-II-C-135-1 · §135]."
  ],
  "proposal": "Recuperarea marcajelor din original, înainte de a judeca lungimea frazelor.",
  "confidence": "mare pentru recuperare",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    2,
    40,
    207
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 21,
  "agent": "text",
  "severity": "sugestie",
  "index": 78,
  "rangeStart": 78,
  "rangeEnd": 229,
  "label": "Isonul Ni, 8 marcaje; lipsește isonul Ga",
  "messages": [
   "Dominantele argos sunt Pa/Ga/Ke; Ni nu e dominantă. De verificat dacă isonurile Ni sunt ale originalului [TM-121-181 · §321]."
  ],
  "proposal": "Verifică isonurile Ni în original, odată cu recitirea frazelor.",
  "confidence": "medie",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    78,
    85,
    134,
    139,
    153,
    161,
    199,
    229
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 22,
  "agent": "cadente",
  "severity": "sugestie",
  "index": 133,
  "rangeStart": 126,
  "rangeEnd": 152,
  "label": "Fraza θρόνον, singură pe Di: cadență sau control?",
  "messages": [
   "Dacă martiria Di după θρόνον e doar control, frazele din jur sunt o singură perioadă [TM-I-IB-102-1 · §102]."
  ],
  "proposal": "Confirmă rolul martiriei: cadență sau control.",
  "confidence": "medie",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    133
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 },
 {
  "reportNo": 23,
  "agent": "martirii",
  "severity": "sugestie",
  "index": 39,
  "rangeStart": 39,
  "rangeEnd": 237,
  "label": "Grafemele martiriilor, de confruntat cu originalul",
  "messages": [
   "Grafemele sunt generate de Neanes din ținte impuse manual, nu citite din original [TM-121-177 · §320]."
  ],
  "proposal": "Confruntare grafică a martiriilor cu originalul; sunetele nu se schimbă.",
  "confidence": "mică-medie",
  "reportFix": {
   "kind": "mark-uncertain",
   "indices": [
    39,
    76,
    92,
    112,
    125,
    133,
    152,
    168,
    181,
    193,
    206,
    237
   ],
   "beforeLabel": "",
   "afterLabel": ""
  }
 }
];
var AXION_REPORT_SUMMARY_LOCAL =
  "Raport Axion Stanitsas (25 dec 2026). Martiriile sunt citite din " +
  "original; frazele care nu cad pe ele se recitesc pe original. " +
  "Doar corecțiile sigure au buton „Corectează”.";
function axionReportIssuesLocal() {
  var d = doc();
  if (!d || d.elements.length < 240 ||
      !/Χριστουγέννων|Stanitsas|Axion/i.test(d.title || "")) return [];
  // Intrările sunt ancorate pe id-ul din fișierul original (ax3, ax4…):
  // normalizarea separă stavrosul și pozițiile se deplasează.
  var indexById = {};
  d.elements.forEach(function (el, i) { indexById[el.id] = i; });
  function remap(raw) {
    var mapped = indexById["ax" + (raw + 3)];
    if (mapped != null) return mapped;
    return Math.min(Math.max(raw, 0), Math.max(d.elements.length - 1, 0));
  }
  return AXION_REPORT_LOCAL.map(function (item) {
    var copy = {};
    Object.keys(item).forEach(function (k) { copy[k] = item[k]; });
    copy.id = "raport-axion-" + item.reportNo;
    copy.source = "raport-axion";
    copy.index = remap(item.index);
    if (item.rangeStart != null) copy.rangeStart = remap(item.rangeStart);
    if (item.rangeEnd != null) copy.rangeEnd = remap(item.rangeEnd);
    if (item.reportFix) {
      var fix = {};
      Object.keys(item.reportFix).forEach(function (k) {
        fix[k] = item.reportFix[k];
      });
      if (fix.indices) fix.indices = fix.indices.map(remap);
      if (fix.patches) fix.patches = fix.patches.map(function (entry) {
        return { index: remap(entry.index), patch: entry.patch };
      });
      copy.reportFix = fix;
    }
    return copy;
  });
}
// O singură listă, o singură intrare per element: raportul și
// verificatorul generic nu mai dublează aceeași greșeală. Fiecare
// intrare spune dacă se poate corecta sigur (fixable) sau e doar de
// verificat pe original; intrările din raport deja rezolvate dispar.
function allSuggestionsLocal() {
  var byIndex = {};
  var order = [];
  var rank = { eroare: 0, avertisment: 1, sugestie: 2 };
  axionReportIssuesLocal().concat(findIssuesLocal())
    .forEach(function (issue) {
      var existing = byIndex[issue.index];
      if (!existing) {
        byIndex[issue.index] = issue;
        order.push(issue.index);
        return;
      }
      issue.messages.forEach(function (message) {
        if (existing.messages.indexOf(message) < 0)
          existing.messages.push(message);
      });
      if (rank[issue.severity] < rank[existing.severity])
        existing.severity = issue.severity;
      if (!existing.proposal && issue.proposal)
        existing.proposal = issue.proposal;
      if (!existing.reportFix && issue.reportFix) {
        existing.reportFix = issue.reportFix;
        existing.source = issue.source;
        existing.id = issue.id;
        existing.label = issue.label;
      }
      if (existing.rangeStart == null && issue.rangeStart != null) {
        existing.rangeStart = issue.rangeStart;
        existing.rangeEnd = issue.rangeEnd;
      }
    });
  var out = [];
  order.forEach(function (index) {
    var issue = byIndex[index];
    var fix = fixForIssueLocal(issue);
    var kind = issue.reportFix && issue.reportFix.kind;
    if (!fix && issue.source === "raport-axion" &&
        (kind === "patch" || kind === "settings" ||
         kind === "insert-martyria")) return;
    issue.fixable = !!fix;
    out.push(issue);
  });
  return out.sort(function (a, b) {
    return rank[a.severity] - rank[b.severity] || a.index - b.index;
  });
}
function selectRangeLocal(issue) {
  selection = issue.index;
  selectionRangeLocal = {
    start: issue.rangeStart != null ? issue.rangeStart : issue.index,
    end: issue.rangeEnd != null ? issue.rangeEnd : issue.index
  };
  renderScore(); renderSelected();
  scrollToElementLocal(issue.index);
}
function findIssuesLocal() {
  var d = doc();
  var variant = currentVariant();
  var byIndex = {};
  var order = [];
  function add(index, agent, severity, message) {
    if (!byIndex[index]) {
      var el = d.elements[index] || {};
      byIndex[index] = { index: index, agent: agent, severity: severity,
        label: (el.type === "note"
          ? el.q + (el.lyrics ? " «" + el.lyrics + "»" : "")
          : el.type === "martyria"
            ? "Fraza dinaintea martiriei " + noteLabelLocal(el.note)
          : el.type === "modekey" ? "martiria inițială" : el.type) +
          " (poziția " + (index + 1) + ")",
        messages: [] };
      order.push(index);
    }
    var issue = byIndex[index];
    if (issue.messages.indexOf(message) < 0) issue.messages.push(message);
    var rank = { eroare: 0, avertisment: 1, sugestie: 2 };
    if (rank[severity] < rank[issue.severity]) issue.severity = severity;
    if (agent === "martirii") issue.agent = "martirii";
  }
  var step = 0;
  var notesSinceMartyria = 0;
  var uncertainIndices = [];
  d.elements.forEach(function (el, index) {
    if (el.type === "modekey") {
      if (isKnownNoteLocal(el.note)) step = noteStepLocal(el.note);
      notesSinceMartyria = 0;
      return;
    }
    if (el.type === "martyria" && el.note) {
      var written = canonicalNoteLocal(el.note);
      if (!isKnownNoteLocal(written)) {
        notesSinceMartyria = 0;
        return;
      }
      var writtenStep = noteStepLocal(written);
      var martyriaOk = step === writtenStep ||
        (!/(High|Low)$/.test(written) &&
          ((step - writtenStep) % 7 + 7) % 7 === 0);
      if (notesSinceMartyria > 0 && !martyriaOk) {
        add(index, "martirii", "avertisment",
          "Fraza cade calculat pe " + noteLabelLocal(stepNameLocal(step)) +
          ", martiria scrisă e " + noteLabelLocal(written) +
          ". Martiria e citită din original — recitește fraza pe " +
          "original [TM-I-IB-103-1 · PDF 62 · §103].");
      }
      step = writtenStep;
      if (el.martyriaNeume) step += (G.INTERVAL || {})[el.martyriaNeume] || 0;
      notesSinceMartyria = 0;
      return;
    }
    if (el.type !== "note") return;
    step += (G.INTERVAL || {})[el.q] || 0;
    if (el.q !== "Cross" && el.q !== "Breath") notesSinceMartyria += 1;
    var place = (G.PLACEMENT || {})[el.q] || {};
    if (el.gorgon === "Gorgon_Bottom" && !place.gorgonBottom) {
      add(index, "asezare", "avertisment",
        "Așezare neconformă: gorgonul stă dedesubt; deasupra stă, afară de oligonul fără sprijin dedesubt [regula din partiturile încărcate].");
    }
    if (el.gorgon && /(argon|hemiolion)/i.test(el.gorgon) && !place.argon) {
      add(index, "asezare", "eroare",
        "Combinație interzisă: argonul stă doar pe oligonul cu kentemata dedesubt [TM-II-B-126-2 · PDF 72 · §126].");
    } else if (el.gorgon && !place.gorgon) {
      add(index, "asezare", "eroare",
        "Combinație interzisă: pe " + el.q + " nu se pune gorgon (ca în Neanes).");
    }
    if (el.time && el.time.indexOf("Klasma") === 0) {
      if (place.klasma === "none") {
        add(index, "asezare", "eroare",
          "Combinație interzisă: klasma nu se pune pe " + el.q +
          " [TM-II-B-120-2 · PDF 70 · §120].");
      } else {
        var klasma = place.klasma === "top" ? "Klasma_Top" : "Klasma_Bottom";
        if (el.time !== klasma) {
          add(index, "asezare", "avertisment",
            "Așezare neconformă: klasma trebuie " +
            (klasma === "Klasma_Bottom" ? "dedesubt" : "deasupra") +
            " pe " + el.q + " [regula din partiturile încărcate].");
        }
      }
    }
    if (el.time && (place.blockedTime || []).indexOf(el.time) >= 0) {
      add(index, "asezare", "eroare",
        "Combinație interzisă: " + el.time + " nu se pune pe " + el.q +
        " [TM-II-B-119-9 · PDF 70 · §119].");
    }
    if (el.vocal && (place.blockedVocal || []).indexOf(el.vocal) >= 0) {
      add(index, "asezare", "eroare",
        "Combinație interzisă: " + el.vocal + " nu se pune pe " + el.q +
        " [TM-II-C-131-2 · PDF 74 · §131].");
    }
    if (el.vareia && place.blockedVareia) {
      add(index, "asezare", "eroare",
        "Combinație interzisă: vareia nu se pune pe " + el.q +
        " [TM-II-C-130-2 · PDF 74 · §130].");
    }
    if (el.lyrics && el.lyrics.indexOf(" ") >= 0) {
      add(index, "text", "avertisment",
        "Silabă nealiniată: «" + el.lyrics +
        "» conține un spațiu (două cuvinte pe o neumă) — de împărțit pe neume [aliniere silabă–neumă].");
    }
    if (el.lyrics && el.melisma) {
      add(index, "text", "avertisment",
        "Silabă nealiniată: neuma are silabă, deci nu mai e melismă [aliniere silabă–neumă].");
    }
    if (el.uncertain) uncertainIndices.push(index);
  });
  if (uncertainIndices.length) {
    add(uncertainIndices[0], "text", "sugestie",
      uncertainIndices.length +
      (uncertainIndices.length === 1
        ? " neumă marcată nesigură"
        : " neume marcate nesigure") +
      " la transcriere — verifică-le pe imaginea originală. " +
      "Nu le confirm singur [transcriere AI — de verificat psaltic].");
    if (uncertainIndices.length > 1 && byIndex[uncertainIndices[0]])
      byIndex[uncertainIndices[0]].label =
        uncertainIndices.length + " neume marcate nesigure la transcriere";
  }
  phraseCadencesLocal().forEach(function (phrase) {
    var endEl = d.elements[phrase.end];
    if (phrase.martyria || !endEl || endEl.type !== "barline") return;
    if (phrase.end - phrase.start < 4) return;
    add(phrase.end, "cadente", "sugestie",
      "Fraza «" + phrase.lyrics.slice(0, 40) + "» cade pe " +
      phrase.finalNote + " (" + cadenceRoleLocal(variant, phrase.finalNote) +
      "), dar nu are martirie la capăt. Propun martiria " +
      phrase.finalNote + " după bară [TM-121-188 · PDF 160 · §322].");
  });
  var rank2 = { eroare: 0, avertisment: 1, sugestie: 2 };
  return order.map(function (index) { return byIndex[index]; })
    .sort(function (a, b) {
      return rank2[a.severity] - rank2[b.severity] || a.index - b.index;
    });
}
function issueExplanationLocal(issue, position, total) {
  return "**Sugestia " + position + " din " + total + "** — " + issue.label +
    " (" + issue.severity + ").\\n" +
    issue.messages.map(function (m) { return "• " + m; }).join("\\n") +
    (modelProfileLocal() === "student"
      ? "\\nSunt student: ți-o arăt și te întreb — o corectăm? Apasă „Arată-mi corecția propusă” și ți-o explic înainte să aplicăm ceva."
      : "\\nCa administrator îți propun corecția: apasă „Corectează greșelile” și o aplic cu raport și Undo; martiriile se corectează doar cu confirmarea ta.");
}
function renderIssueBar() {
  var bar = document.getElementById("issueBar");
  if (!bar) return;
  var btn = document.getElementById("tbGreseli");
  if (btn) {
    btn.setAttribute("aria-pressed", String(issuesActiveLocal));
    btn.textContent = "Sugestii" +
      (issuesLocal.length ? " (" + issuesLocal.length + ")" : "");
  }
  if (!issuesActiveLocal) { bar.style.display = "none"; bar.innerHTML = ""; return; }
  bar.style.display = "flex";
  var issue = issuesLocal[Math.min(issueCursorLocal, issuesLocal.length - 1)];
  if (!issue) {
    bar.innerHTML = "<strong>Nicio sugestie rămasă</strong>" +
      "<span> — combinațiile, martiriile, silabele și așezarea sunt conforme.</span>" +
      '<button type="button" id="issueClose" aria-label="Închide fereastra de sugestii">×</button>';
  } else {
    bar.innerHTML = '<span style="flex:1;min-width:200px" role="status">' +
      "<strong>Sugestia " + (Math.min(issueCursorLocal, issuesLocal.length - 1) + 1) +
      " din " + issuesLocal.length + "</strong> — " + esc(issue.label) +
      " (" + issue.severity + "): " + esc(issue.messages[0]) + "</span>" +
      '<button type="button" id="issuePrev">‹ Anterioara</button>' +
      '<button type="button" id="issueNext">Următoarea ›</button>' +
      '<button type="button" id="issueCorrect" class="primary">' +
      (modelProfileLocal() === "student"
        ? "Arată-mi sugestia" : "Aplică sugestiile sigure") + "</button>" +
      '<button type="button" id="issueClose" aria-label="Închide fereastra de sugestii">×</button>';
  }
  var prev = document.getElementById("issuePrev");
  if (prev) prev.addEventListener("click", function () {
    goToIssueLocal(issueCursorLocal - 1);
  });
  var next = document.getElementById("issueNext");
  if (next) next.addEventListener("click", function () {
    goToIssueLocal(issueCursorLocal + 1);
  });
  var correct = document.getElementById("issueCorrect");
  if (correct) correct.addEventListener("click", function () {
    pushChatLocal(correctIssuesLocal());
    issuesLocal = findIssuesLocal();
    renderScore(); renderIssueBar();
  });
  document.getElementById("issueClose").addEventListener("click", function () {
    issuesActiveLocal = false;
    renderScore(); renderIssueBar();
  });
}
function openIssuesLocal() {
  stopLineEndLocal();
  lineEndLocal = null;
  renderLineEndBar();
  issuesLocal = findIssuesLocal();
  if (!issuesLocal.length) {
    issuesActiveLocal = false;
    renderScore(); renderIssueBar();
    toastLocal("Am verificat sugestiile: niciun element cu probleme — combinațiile, martiriile, silabele și așezarea sunt conforme.");
    return issuesLocal;
  }
  issuesActiveLocal = true;
  issueCursorLocal = 0;
  recordLearning("greseli_selectate",
    "Greseli selectate pe rand (local): " + issuesLocal.length +
      " elemente cu probleme",
    { issues: issuesLocal.map(function (issue) {
      return { index: issue.index, label: issue.label,
        severity: issue.severity, agent: issue.agent };
    }) }, selection);
  renderScore(); renderIssueBar();
  selectElementLocal(issuesLocal[0].index, false);
  scrollToElementLocal(issuesLocal[0].index);
  return issuesLocal;
}
function goToIssueLocal(cursor) {
  if (!issuesLocal.length) return;
  var next = ((cursor % issuesLocal.length) + issuesLocal.length) %
    issuesLocal.length;
  issueCursorLocal = next;
  var issue = issuesLocal[next];
  renderIssueBar();
  selectElementLocal(issue.index, false);
  scrollToElementLocal(issue.index);
  pushChatLocal(issueExplanationLocal(issue, next + 1, issuesLocal.length));
}
function correctIssuesLocal(confirmed) {
  var before = allSuggestionsLocal();
  var fixableBefore = before.filter(function (issue) {
    return issue.fixable;
  }).length;
  if (modelProfileLocal() === "student" && !confirmed) {
    if (fixableBefore > 0)
      pendingStudentLocal = { kind: "toate", label: "corecțiile sigure" };
    return "Am verificat: " + fixableBefore +
      (fixableBefore === 1 ? " lucru se poate corecta" :
        " lucruri se pot corecta") + " sigur, " +
      (before.length - fixableBefore) +
      " rămân de verificat pe original. Sunt student, nu aplic nimic " +
      "singur — scrie „aplică totuși” dacă ești de acord.";
  }
  pendingStudentLocal = null;
  var d = doc();
  var perms = adminPermsLocal();
  var beforeById = {};
  d.elements.forEach(function (el) {
    beforeById[el.id] = JSON.stringify(el);
  });
  var setupBefore = d.pageSetupJson;
  snapshotUndoLocal();
  var undoSnapshot = corpusUndoLocal;
  var done = [];
  if (perms.canCorrectScore !== false) {
    var placedBefore = JSON.stringify(d.elements);
    placeCorpusLocal();
    if (JSON.stringify(d.elements) !== placedBefore)
      done.push("așezarea semnelor");
  }
  if (perms.canCorrectText !== false) {
    var textBefore = JSON.stringify(d.elements);
    correctTextLocal();
    if (JSON.stringify(d.elements) !== textBefore)
      done.push("textul");
  }
  for (var guard = 0; guard < 80; guard += 1) {
    var issues = allSuggestionsLocal();
    var issue = null;
    issues.forEach(function (item) {
      if (!issue && item.fixable) issue = item;
    });
    if (!issue) break;
    var fix = fixForIssueLocal(issue);
    if (!fix) break;
    if (fix.settings) {
      var setup = pageSetupOf(d);
      setup.justify = true;
      setup.neumeGapMm = 2;
      d.pageSetupJson = JSON.stringify(setup);
    }
    if (fix.elements) d.elements = fix.elements;
    else if (fix.insertAfter)
      d.elements.splice(issue.index + 1, 0, fix.insertAfter);
    else d.elements[issue.index] = fix.corrected;
    done.push(issue.label);
  }
  corpusUndoLocal = undoSnapshot;
  var remaining = allSuggestionsLocal();
  function stripMeta(el) {
    var copy = {};
    Object.keys(el).forEach(function (k) {
      if (k !== "scale" && k !== "variant") copy[k] = el[k];
    });
    return JSON.stringify(copy);
  }
  var changed = d.elements.filter(function (el) {
    var old = beforeById[el.id];
    if (!old) return true;
    return stripMeta(JSON.parse(old)) !== stripMeta(el);
  }).length;
  var setupChanged = d.pageSetupJson !== setupBefore;
  issuesLocal = findIssuesLocal();
  save(); renderScore(); renderSelected();
  if (!changed && !setupChanged) {
    corpusUndoLocal = null;
    return before.length === 0
      ? "Am verificat: nicio greșeală. Partitura e curată."
      : "Nimic de corectat automat. Rămân " + remaining.length +
        " de verificat pe original — le vezi în lista de mai sus.";
  }
  recordLearning("corectie_toate",
    "Corectează toate (local): " + changed + " elemente schimbate (" +
      done.join("; ") + "); rămân " + remaining.length +
      " de verificat pe original",
    { done: done, remaining: remaining.length }, selection);
  toastLocal("Am corectat " + changed +
    (changed === 1 ? " element" : " elemente") + ". Undo anulează tot.");
  return "**Am corectat " + changed +
    (changed === 1 ? " element" : " elemente") + "**: " +
    done.join("; ") + ".\\n" +
    (remaining.length > 0
      ? "Rămân " + remaining.length +
        " de verificat pe original (în lista de mai sus) — pe acelea " +
        "nu le schimb singur. "
      : "Nu mai rămâne nicio greșeală. ") +
    "Undo anulează tot, dintr-o apăsare.";
}

// Sugestiile de analiză, generate din partitura deschisă și selecție.
function analysisSuggestionsLocal() {
  var d = doc();
  var notes = d.elements.filter(function (el) { return el.type === "note"; });
  var martyriae = d.elements.filter(function (el) {
    return el.type === "martyria" || el.type === "modekey";
  }).length;
  var fthore = notes.filter(function (el) { return el.fthora; }).length;
  var gorgons = notes.filter(function (el) { return el.gorgon; }).length;
  var klasmas = notes.filter(function (el) { return el.time; }).length;
  var syllables = notes.filter(function (el) {
    return el.lyrics && el.lyrics.trim();
  }).length;
  var uncertain = notes.filter(function (el) { return el.uncertain; }).length;
  var issueCount = findIssuesLocal().length;
  var hasSelection = selection !== null &&
    d.elements[selection] && d.elements[selection].type === "note";
  return [
    { id: "greseli",
      label: issueCount ? "Greșeli (" + issueCount + ")" : "Greșeli — verifică",
      hint: "Selectează pe rând toate elementele cu probleme, încadrate roșu",
      stages: ["Adun problemele din toate verificările",
        "Le încadrez roșu în partitură", "Ți le arăt pe rând"] },
    { id: "martirii", label: "Analizează martiriile (" + martyriae + " martirii)",
      hint: "Fiecare martirie față de ihosul ei din Theoreticon",
      stages: ["Calculez sunetele din intervale",
        "Compar cu ihosul din Theoreticon", "Raportez fiecare martirie"] },
    { id: "cadenta",
      label: hasSelection ? "Cadența frazei selectate" : "Analizează cadențele",
      hint: "Unde cad frazele față de cadențele glasului",
      stages: ["Împart partitura în fraze",
        "Calculez sunetul de cadență al fiecăreia",
        "Compar cu cadențele glasului"] },
    { id: "glas-fthore",
      label: fthore ? "Glasul și fthorele (" + fthore + " fthore)" : "Glasul și fthorele",
      hint: "Ison, dominante, scară și unde schimbă fthora genul",
      stages: ["Citesc glasul partiturii", "Urmăresc fthorele și isonul",
        "Raportez cu citări"] },
    { id: "temporale",
      label: "Semnele temporale (gorgon " + gorgons + " · klasma " + klasmas + ")",
      hint: "Combinații interzise și așezarea sus/jos",
      stages: ["Număr semnele temporale", "Verific combinațiile și părțile",
        "Raportez cu citări"] },
    { id: "text",
      label: "Textul și silabele (" + syllables +
        (uncertain ? ", " + uncertain + " nesigure" : "") + ")",
      hint: "Alinierea silabă–neumă, ortografia și melismele",
      stages: ["Verific silabele și ortografia",
        "Compar cu glosarul și frazele", "Raportez ce e de aliniat"] },
    { id: "corpus",
      label: "Comparație cu corpusul (" + (data.corpus || []).length + " surse)",
      hint: "Fiecare căsuță față de partiturile-model, fără schimbări",
      stages: ["Compar fiecare căsuță cu corpusul", "Adun diferențele",
        "Raportez cu citări"] }
  ];
}
function phraseCadencesLocal() {
  var d = doc();
  var phrases = [];
  var step = 0, start = 0, lyrics = "", lastNote = -1;
  function close(end, martyria) {
    if (lastNote >= start) {
      phrases.push({ start: start, end: end, lyrics: lyrics.trim(),
        finalNote: stepNameLocal(step), martyria: martyria || "" });
    }
    start = end + 1; lyrics = ""; lastNote = -1;
  }
  d.elements.forEach(function (el, index) {
    if (el.type === "modekey") {
      if (isKnownNoteLocal(el.note)) step = noteStepLocal(el.note);
      start = index + 1; lyrics = "";
    } else if (el.type === "note") {
      step += (G.INTERVAL || {})[el.q] || 0;
      if (el.lyrics) lyrics += el.lyrics + (el.hyphen ? "" : " ");
      lastNote = index;
    } else if (el.type === "martyria") {
      close(index, el.note || "Pa");
      if (isKnownNoteLocal(el.note)) {
        step = noteStepLocal(el.note);
        if (el.martyriaNeume) step += (G.INTERVAL || {})[el.martyriaNeume] || 0;
      }
    } else if (el.type === "barline") {
      close(index, "");
    }
  });
  close(d.elements.length - 1, "");
  return phrases;
}
function cadenceRoleLocal(variant, note) {
  if (!variant) return "";
  var base = baseNoteLocal(note);
  if (cadenceNotesLocal(variant.cadences.final).indexOf(base) >= 0)
    return "cadență finală";
  if (cadenceNotesLocal(variant.cadences.complete).indexOf(base) >= 0)
    return "cadență completă";
  if (cadenceNotesLocal(variant.cadences.incomplete).indexOf(base) >= 0)
    return "cadență incompletă";
  if (variant.dominants.indexOf(base) >= 0) return "sunet dominant";
  return "în afara cadențelor glasului — de verificat psaltic";
}
function dryRunLocal(run) {
  var d = doc();
  var snap = { elements: JSON.stringify(d.elements),
    pageSetupJson: d.pageSetupJson,
    events: (data.learningEvents || []).length,
    dataset: (data.learningDataset || []).length,
    undo: corpusUndoLocal, proposals: martyriaProposalsLocal,
    bad: JSON.stringify(martyriaBadLocal) };
  var report = String(run() || "");
  try { d.elements = JSON.parse(snap.elements); } catch (e) {}
  d.pageSetupJson = snap.pageSetupJson;
  if (data.learningEvents) data.learningEvents.length = snap.events;
  if (data.learningDataset) data.learningDataset.length = snap.dataset;
  corpusUndoLocal = snap.undo;
  martyriaProposalsLocal = snap.proposals;
  try { martyriaBadLocal = JSON.parse(snap.bad); } catch (e) {}
  save(); renderScore(); renderSelected();
  return report;
}
function runAnalysisLocal(id) {
  var d = doc();
  var variant = currentVariant();
  var citation = variant && variant.citations && variant.citations[0]
    ? "Theoreticon Mega " + variant.citations[0].rule + " · PDF " +
      variant.citations[0].pdf + " · " + variant.citations[0].para
    : "corpusul normativ Theoreticon Mega";
  recordLearning("analiza_sugerata",
    "Analiza sugerata rulata (local): " + id, { analysis: id }, selection);
  if (id === "martirii") return verifyMartyriaeLocal();
  if (id === "cadenta") {
    var phrases = phraseCadencesLocal();
    var lines = ["**Analiza cadențelor** — " + (variant ? variant.label : "") +
      ". Cadențe incomplete " + (variant ? variant.cadences.incomplete : "") +
      ", complete " + (variant ? variant.cadences.complete : "") +
      ", finale " + (variant ? variant.cadences.final : "") +
      "; dominante " + (variant ? variant.dominants.join(", ") : "") +
      " [" + citation + "; TM-121-188 · PDF 160 · §322]."];
    if (!phrases.length) {
      lines.push("Nu am găsit fraze cu neume în partitură.");
      return lines.join("\\n");
    }
    var shown = phrases;
    if (selection !== null) {
      var inSelection = phrases.filter(function (phrase) {
        return phrase.end >= selection && phrase.start <= selection;
      });
      if (inSelection.length) {
        shown = inSelection;
        lines.push("Fraza selectată:");
      }
    }
    shown.slice(0, 14).forEach(function (phrase) {
      lines.push("• «" + (phrase.lyrics.slice(0, 60) || "…") + "» cade pe " +
        phrase.finalNote + " — " + cadenceRoleLocal(variant, phrase.finalNote) +
        (phrase.martyria ? "; martiria scrisă: " + phrase.martyria
          : "; fără martirie la capăt") + ".");
    });
    if (shown.length > 14) lines.push("… și încă " + (shown.length - 14) + " fraze.");
    var last = phrases[phrases.length - 1];
    lines.push("Ultima frază cade pe " + last.finalNote + " — " +
      cadenceRoleLocal(variant, last.finalNote) + ".");
    lines.push("Socoteala e din intervalele cumulate; fthorele pot schimba scara — ochiul psaltului decide.");
    return lines.join("\\n");
  }
  if (id === "glas-fthore") {
    var notes = d.elements.map(function (el, index) {
      return { el: el, index: index };
    }).filter(function (x) { return x.el.type === "note"; });
    var fthore = notes.filter(function (x) { return x.el.fthora; });
    var isons = notes.filter(function (x) { return x.el.ison; });
    var wrongIson = variant ? isons.filter(function (x) {
      return x.el.ison !== variant.ison;
    }) : [];
    var accidentals = notes.filter(function (x) { return x.el.accidental; });
    var out = ["**Glasul și fthorele** — " + (variant ? variant.label : "") +
      ", gen " + (variant ? variant.genus : "") + ", sistem " +
      (variant ? variant.system : "") + ". Ison " +
      (variant ? variant.ison : "") + ", martirie inițială " +
      (variant ? variant.initialNote : "") + ", dominante " +
      (variant ? variant.dominants.join(", ") : "") + ", apihima " +
      (variant ? variant.apihima : "") + " [" + citation + "].",
      "Scara: " + (variant ? variant.scaleNotes.join("–") : "") +
      " (morii " + (variant ? variant.moriae.join("-") : "") + ")."];
    out.push(fthore.length
      ? "Fthore (" + fthore.length + "): " + fthore.slice(0, 10).map(
          function (x) {
            return x.el.fthora + " la poziția " + (x.index + 1) +
              (x.el.lyrics ? " («" + x.el.lyrics + "»)" : "");
          }).join("; ") +
        ". Fiecare fthora schimbă scara/genul de acolo înainte."
      : "Nicio fthora în partitură: melodia rămâne în genul glasului.");
    out.push(isons.length
      ? "Indicatori de ison: " + isons.length +
        (wrongIson.length
          ? ", dintre care " + wrongIson.length + " nu sunt pe " +
            variant.ison + " — de verificat dacă isonul se mută voit la cadență"
          : ", toți pe " + variant.ison + ", isonul glasului") + "."
      : "Niciun indicator de ison scris; isonul glasului e " +
        (variant ? variant.ison : "") + ".");
    if (accidentals.length) {
      out.push("Alterații (diesis/yfesis): " + accidentals.length +
        " [TM-121-066 · PDF 135 · §270].");
    }
    return out.join("\\n");
  }
  if (id === "temporale") {
    var notes2 = d.elements.filter(function (el) { return el.type === "note"; });
    function countOf(pick) {
      var map = {};
      notes2.forEach(function (el) {
        var value = pick(el);
        if (value) map[value] = (map[value] || 0) + 1;
      });
      return Object.keys(map).map(function (k) {
        return k + " ×" + map[k];
      }).join(", ");
    }
    var temporalIssues = findIssuesLocal().filter(function (issue) {
      return issue.agent === "asezare";
    });
    var tlines = ["**Semnele temporale și de expresie** — gorgonul deasupra " +
      "(dedesubt doar la oligonul fără sprijin dedesubt), klasma în partea " +
      "ei, −0,75 mm între căsuțe [regula din partiturile încărcate].",
      "Gorgon: " + (countOf(function (el) { return el.gorgon; }) || "niciunul") + ".",
      "Timp (klasma/apli/…): " +
        (countOf(function (el) { return el.time; }) || "niciunul") + ".",
      "Expresie vocală: " +
        (countOf(function (el) { return el.vocal; }) || "niciuna") + "."];
    if (temporalIssues.length) {
      tlines.push("De verificat:");
      temporalIssues.slice(0, 8).forEach(function (issue) {
        tlines.push("• " + issue.label + ": " + issue.messages[0]);
      });
    } else {
      tlines.push("Nicio combinație temporală interzisă și niciun gorgon așezat greșit dedesubt.");
    }
    return tlines.join("\\n");
  }
  if (id === "text") {
    var report = dryRunLocal(correctTextLocal);
    return "**Analiza textului și a silabelor** — cu glosarul și memoria de " +
      "fraze. Nu schimb nimic: îți arăt ce e de aliniat.\\n" + report;
  }
  if (id === "corpus") {
    return "**Comparație cu corpusul** (analiză, fără schimbări).\\n" +
      dryRunLocal(placeCorpusLocal)
        .split("Am reașezat").join("Aș reașeza")
        .split("a revenit la standard").join("ar reveni la standard");
  }
  var issues = openIssuesLocal();
  if (!issues.length) {
    return "**Greșeli** — am verificat combinațiile interzise, martiriile, " +
      "silabele și așezarea: niciun element cu probleme. Partitura e curată.";
  }
  var glines = ["**Greșeli** — " + issues.length +
    " elemente cu probleme, încadrate roșu în partitură. Te duc pe rând " +
    "la fiecare cu Următoarea/Anterioara:"];
  issues.slice(0, 10).forEach(function (issue) {
    glines.push("• " + issue.label + " (" + issue.severity + "): " +
      issue.messages[0]);
  });
  if (issues.length > 10) glines.push("… și încă " + (issues.length - 10) + ".");
  glines.push(issueExplanationLocal(issues[0], 1, issues.length));
  return glines.join("\\n");
}


// Subagenții de analiză (local): împărțirea sarcinilor vizibilă în
// chat — Martirii, Așezare/semne, Text/silabe, Cadențe/glas,
// Corpus/diortosire — fiecare cu starea lui (în lucru % / gata · câte
// sugestii), în paralel, determinist în cod. Sugestiile de corectură:
// element selectat automat la apăsare, explicație cu citare,
// Aplică / Respinge / Mai târziu și analiză video animată în partitură.
var AGENTS_LOCAL = [
  { id: "martirii", name: "Martirii", task: "martiriile față de ihosul glasului", analysis: "martirii" },
  { id: "asezare", name: "Așezare/semne", task: "combinații interzise și partea semnelor", analysis: "temporale" },
  { id: "text", name: "Text/silabe", task: "alinierea silabă–neumă și ortografia", analysis: "text" },
  { id: "cadente", name: "Cadențe/glas", task: "cadențele frazelor și glasul", analysis: "cadenta" },
  { id: "corpus", name: "Corpus/diortosire", task: "așezarea față de corpus și diortosire", analysis: "corpus" }
];
function suggestionKeyLocal(issue) {
  return issue.id || (issue.index + "-" + issue.agent + "-" + issue.label);
}
function describeElementLocal(el) {
  if (!el) return "—";
  if (el.type === "note") {
    var parts = [el.q];
    if (el.lyrics) parts.push("«" + el.lyrics + (el.hyphen ? "-" : "") + "»");
    if (el.melisma) parts.push("melismă");
    if (el.gorgon) parts.push(el.gorgon);
    if (el.time) parts.push(el.time);
    if (el.vocal) parts.push(el.vocal);
    if (el.fthora) parts.push(el.fthora);
    if (el.vareia) parts.push("vareia");
    if (el.uncertain) parts.push("nesigur");
    if (el.lineBreak) parts.push("capăt de rând");
    return parts.join(" · ");
  }
  if (el.type === "martyria") return "martirie " + (el.note || "Pa");
  if (el.type === "modekey") return "martirie inițială " + (el.note || "Pa");
  if (el.type === "barline") return "bară";
  return el.type;
}
function fixForIssueLocal(issue) {
  var d = doc();
  var el = d.elements[issue.index];
  if (!el) return null;
  var variant = currentVariant();
  var beforeLabel = describeElementLocal(el);
  if (issue.reportFix && issue.reportFix.kind !== "mark-uncertain" &&
      issue.reportFix.kind !== "record") {
    var rfix = issue.reportFix;
    function cloneEl(item) {
      var copy = {};
      Object.keys(item).forEach(function (k) { copy[k] = item[k]; });
      return copy;
    }
    if (rfix.kind === "patch") {
      var patched = d.elements.map(function (item, i) {
        var entry = null;
        (rfix.patches || []).forEach(function (candidate) {
          if (candidate.index === i) entry = candidate;
        });
        if (!entry) return item;
        var copy = cloneEl(item);
        Object.keys(entry.patch).forEach(function (k) {
          copy[k] = entry.patch[k];
        });
        return copy;
      });
      if (JSON.stringify(patched) === JSON.stringify(d.elements))
        return null;
      return { corrected: patched[issue.index] || el, elements: patched,
        beforeLabel: rfix.beforeLabel, afterLabel: rfix.afterLabel };
    }
    if (rfix.kind === "insert-martyria") {
      var note = rfix.insertNote || "Pa";
      var nextEl = d.elements[issue.index + 1];
      if (nextEl && nextEl.type === "martyria" && nextEl.note === note)
        return null;
      return { insertAfter: { id: uid("mart"), type: "martyria",
          note: note,
          rootSign: variant ? rootForVariant(variant, note) : "Alpha",
          scale: variant ? variant.scaleName : "" },
        beforeLabel: rfix.beforeLabel, afterLabel: rfix.afterLabel };
    }
    if (rfix.kind === "settings") {
      var setupNow = pageSetupOf(d);
      if (setupNow.justify && Number(setupNow.neumeGapMm) === 2)
        return null;
      return { corrected: el, settings: { justify: true, neumeGapMm: -0.75 },
        beforeLabel: rfix.beforeLabel, afterLabel: rfix.afterLabel };
    }
    return null;
  }
  if (issue.agent === "cadente" && el.type === "barline") {
    var phrase = null;
    phraseCadencesLocal().forEach(function (item) {
      if (item.end === issue.index) phrase = item;
    });
    if (!phrase) return null;
    var martyria = { id: uid("mart"), type: "martyria",
      note: phrase.finalNote,
      rootSign: variant ? rootForVariant(variant, phrase.finalNote) : "Alpha",
      scale: variant ? variant.scaleName : "" };
    return { insertAfter: martyria, beforeLabel: beforeLabel,
      afterLabel: beforeLabel + " + " + describeElementLocal(martyria) };
  }
  // Martiria și cheia de glas nu se rescriu automat: de verificat
  // pe original.
  if (el.type === "martyria" || el.type === "modekey") return null;
  if (el.type !== "note") return null;
  var corrected = {};
  Object.keys(el).forEach(function (k) { corrected[k] = el[k]; });
  var place = (G.PLACEMENT || {})[el.q] || {};
  if (corrected.gorgon === "Gorgon_Bottom" && !place.gorgonBottom)
    corrected.gorgon = "Gorgon_Top";
  if (corrected.gorgon && /(argon|hemiolion)/i.test(corrected.gorgon) && !place.argon)
    delete corrected.gorgon;
  else if (corrected.gorgon && !place.gorgon) delete corrected.gorgon;
  if (corrected.time && corrected.time.indexOf("Klasma") === 0) {
    if (place.klasma === "none") delete corrected.time;
    else corrected.time = place.klasma === "top" ? "Klasma_Top" : "Klasma_Bottom";
  }
  if (corrected.time && (place.blockedTime || []).indexOf(corrected.time) >= 0)
    delete corrected.time;
  if (corrected.vocal && (place.blockedVocal || []).indexOf(corrected.vocal) >= 0)
    delete corrected.vocal;
  if (corrected.vareia && place.blockedVareia) corrected.vareia = false;
  if (corrected.lyrics && corrected.melisma) delete corrected.melisma;
  if (JSON.stringify(corrected) === JSON.stringify(el)) return null;
  return { corrected: corrected, beforeLabel: beforeLabel,
    afterLabel: describeElementLocal(corrected) };
}
function applySuggestionLocal(issue) {
  selectRangeLocal(issue);
  var fix = fixForIssueLocal(issue);
  if (!fix) {
    return "**De verificat pe original** — " + issue.label + ".\\n" +
      (issue.messages[0] || "") +
      (issue.proposal ? "\\n" + issue.proposal : "");
  }
  if (modelProfileLocal() === "student") {
    recordLearning("sugestie_student",
      "Corecție propusă de student, neaplicată (local): " + issue.label,
      { index: issue.index, agent: issue.agent }, issue.index);
    return "**Propunere** — " + issue.label + ".\\nÎnainte: " +
      fix.beforeLabel + ". După: " + fix.afterLabel +
      ".\\nSunt student: nu aplic singur. Scrie „aplică totuși” sau " +
      "comută pe Administrator.";
  }
  var d = doc();
  var beforeJson = JSON.stringify(d.elements);
  snapshotUndoLocal();
  if (fix.settings) {
    var setup = pageSetupOf(d);
    setup.justify = true;
    setup.neumeGapMm = 2;
    d.pageSetupJson = JSON.stringify(setup);
  }
  if (fix.elements) d.elements = fix.elements;
  else if (fix.insertAfter)
    d.elements.splice(issue.index + 1, 0, fix.insertAfter);
  else d.elements[issue.index] = fix.corrected;
  if (JSON.stringify(d.elements) === beforeJson && !fix.settings) {
    return "**" + issue.label + "** — era deja corect, nu am schimbat nimic.";
  }
  recordLearning("sugestie_aplicata",
    "Corecție aplicată (local, " + issue.agent + "): " + issue.label +
      ": " + fix.beforeLabel + " -> " + fix.afterLabel,
    { index: issue.index, agent: issue.agent }, issue.index);
  issuesLocal = findIssuesLocal();
  var remaining = allSuggestionsLocal().length;
  save(); renderScore(); renderSelected();
  toastLocal("Am corectat: " + issue.label + ". Undo anulează.");
  return "**Am corectat** — " + issue.label + ".\\nÎnainte: " +
    fix.beforeLabel + ". După: " + fix.afterLabel + ".\\n" +
    (remaining > 0
      ? "Rămân " + remaining + " de verificat. "
      : "Nu mai rămâne nicio greșeală. ") + "Undo anulează.";
}
// Analiza video locală: selecția se mișcă element cu element,
// înainte → după corecție, Play/Pauză și progres %.
function buildVideoStepsLocal(fromIssue) {
  var report = axionReportIssuesLocal();
  var issues = fromIssue && fromIssue.source === "raport-axion"
    ? report
    : fromIssue ? findIssuesLocal()
    : report.length ? report : findIssuesLocal();
  issues = issues.slice().sort(function (a, b) {
    if (a.source === "raport-axion" && b.source === "raport-axion")
      return (a.reportNo || 0) - (b.reportNo || 0);
    return a.index - b.index;
  });
  var steps = [];
  issues.forEach(function (issue) {
    var fix = fixForIssueLocal(issue);
    if (!fix) return;
    steps.push({ id: issue.id, index: issue.index,
      rangeStart: issue.rangeStart, rangeEnd: issue.rangeEnd,
      label: issue.label,
      agent: issue.agent,
      beforeLabel: fix.beforeLabel, afterLabel: fix.afterLabel,
      afterEl: fix.insertAfter || fix.corrected,
      explanation: issue.messages[0] || "" });
  });
  if (fromIssue) {
    var at = -1;
    steps.forEach(function (step, i) {
      var match = fromIssue.id ? step.id === fromIssue.id
        : step.index === fromIssue.index;
      if (match && at < 0) at = i;
    });
    if (at > 0) steps = steps.slice(at).concat(steps.slice(0, at));
  }
  return steps;
}
function renderVideoBar() {
  var bar = document.getElementById("videoBar");
  if (!bar) return;
  if (!videoLocal || !videoLocal.steps[videoLocal.cursor]) {
    bar.style.display = "none"; bar.innerHTML = ""; return;
  }
  var step = videoLocal.steps[videoLocal.cursor];
  var percent = Math.round((videoLocal.cursor +
    (videoLocal.phase === "after" ? 1 : 0.5)) / videoLocal.steps.length * 100);
  bar.style.display = "flex";
  bar.innerHTML =
    '<button type="button" id="videoPlay" class="primary" aria-label="' +
    (videoLocal.playing ? "Pauză analiza video" : "Redă analiza video") +
    '">' + (videoLocal.playing ? "❚❚ Pauză" : "▶ Play") + "</button>" +
    '<span style="flex:1;min-width:180px" role="status"><strong>Analiză video ' +
    (videoLocal.cursor + 1) + "/" + videoLocal.steps.length + "</strong> — " +
    esc(step.label) + ": " +
    (videoLocal.phase === "before"
      ? "înainte: <strong>" + esc(step.beforeLabel) + "</strong>"
      : "după: <strong>" + esc(step.afterLabel) + "</strong>") + "</span>" +
    '<span class="track" aria-hidden="true"><span class="fill" style="display:block;width:' +
    percent + '%"></span></span><span>' + percent + "%</span>" +
    '<button type="button" id="videoClose" aria-label="Închide analiza video">×</button>';
  document.getElementById("videoPlay").addEventListener("click", function () {
    if (!videoLocal) return;
    if (!videoLocal.playing &&
        videoLocal.cursor >= videoLocal.steps.length - 1 &&
        videoLocal.phase === "after") {
      videoLocal.cursor = 0;
      videoLocal.phase = "before";
      videoLocal.playing = true;
      selectRangeLocal(videoLocal.steps[0]);
      scrollToElementLocal(videoLocal.steps[0].index);
    } else {
      videoLocal.playing = !videoLocal.playing;
    }
    renderScore(); renderVideoBar(); scheduleVideoLocal();
  });
  document.getElementById("videoClose").addEventListener("click", function () {
    videoLocal = null;
    if (videoTimerLocal !== null) clearTimeout(videoTimerLocal);
    renderScore(); renderVideoBar();
  });
}
function scheduleVideoLocal() {
  if (videoTimerLocal !== null) clearTimeout(videoTimerLocal);
  if (!videoLocal || !videoLocal.playing) return;
  videoTimerLocal = setTimeout(function () {
    if (!videoLocal || !videoLocal.playing) return;
    if (videoLocal.phase === "before") {
      videoLocal.phase = "after";
    } else if (videoLocal.cursor >= videoLocal.steps.length - 1) {
      videoLocal.playing = false;
    } else {
      videoLocal.cursor += 1;
      videoLocal.phase = "before";
      var step = videoLocal.steps[videoLocal.cursor];
      selectRangeLocal(step);
    }
    renderScore(); renderVideoBar(); scheduleVideoLocal();
  }, videoLocal.phase === "before" ? 750 : 1150);
}
function startVideoLocal(fromIssue) {
  var steps = buildVideoStepsLocal(fromIssue);
  if (!steps.length) {
    toastLocal("Analiza video: nicio corectură de redat acum.");
    pushChatLocal("**Analiză video** — nicio corectură de redat: partitura nu are sugestii corectabile acum.");
    return;
  }
  stopLineEndLocal();
  lineEndLocal = null;
  renderLineEndBar();
  issuesLocal = findIssuesLocal();
  issuesActiveLocal = true;
  videoLocal = { steps: steps, cursor: 0, phase: "before", playing: true };
  recordLearning("analiza_video",
    "Analiza video pornita (local): " + steps.length +
      " corecturi pas cu pas",
    { steps: steps.length,
      startId: fromIssue ? fromIssue.id : null }, selection);
  renderScore(); renderIssueBar(); renderVideoBar();
  selectRangeLocal(steps[0]);
  scheduleVideoLocal();
}
function rememberLocal(agent, kind, title, body) {
  if (!Array.isArray(data.agentMemory)) data.agentMemory = [];
  var key = agent + "|" + kind + "|" + title;
  var existing = null;
  data.agentMemory.forEach(function (e) {
    if (e.agent + "|" + e.kind + "|" + e.title === key) existing = e;
  });
  if (existing) { existing.updatedAt = new Date().toISOString(); return; }
  data.agentMemory.push({ agent: agent, kind: kind, title: title,
    body: body, source: "workspace local",
    updatedAt: new Date().toISOString() });
}
function redFlagsHtmlLocal() {
  if (!issuesActiveLocal) return "";
  var issues = allSuggestionsLocal();
  var pending = issues.filter(function (issue) {
    var state = suggestionStateLocal[suggestionKeyLocal(issue)];
    return !state || state === "applied";
  });
  var later = issues.filter(function (issue) {
    return suggestionStateLocal[suggestionKeyLocal(issue)] === "later";
  });
  if (!pending.length && !later.length) return "";
  var showAll = !!(agentsLocal && agentsLocal.showAllFlags);
  var fixableCount = pending.filter(function (issue) {
    return issue.fixable;
  }).length;
  function sheetHtml(issue, isLater) {
    var key = suggestionKeyLocal(issue);
    var open = expandedSheetLocal === key;
    var html = '<div class="suggestion" style="' +
      (open ? "border:2px solid #d9a400;background:#fffdf0" : "background:#fffdf0") + '">' +
      '<button type="button" data-flag-select="' + esc(key) + '" ' +
      'aria-expanded="' + String(open) + '" ' +
      'style="min-height:0;padding:0;border:none;background:none;' +
      'text-align:left;width:100%" aria-label="' +
      esc(issue.label) + ". " +
      (issue.fixable ? "Sugestie aplicabilă sigur" : "De verificat pe original") +
      '">' +
      '<span aria-hidden="true" style="display:inline-block;' +
      'background:var(--rubric);color:#fff;border-radius:6px;' +
      'padding:1px 6px;font-weight:700">⚑</span> ' +
      "<strong>" + esc(issue.label) + "</strong><br>" +
      (issue.fixable
        ? '<span style="font-weight:600">' +
          "Sugestie aplicabilă sigur</span>"
        : '<span style="color:var(--dim)">' +
          "De verificat pe original</span>") +
      "</button>";
    if (open) {
      html += "<br>" + esc(issue.messages[0] || "") +
        (issue.proposal
          ? '<br><span style="color:var(--dim)">' +
            esc(issue.proposal) + "</span>"
          : "") +
        '<div class="row" style="margin-top:6px">' +
        (issue.fixable
          ? '<button type="button" class="primary pill" ' +
            'data-suggestion-apply="' + esc(key) + '">Aplică</button>'
          : "") +
        '<button type="button" class="pill" data-suggestion-reject="' +
        esc(key) + '">Respinge</button>' +
        '<button type="button" class="pill" data-suggestion-later="' +
        esc(key) + '">' +
        (isLater ? "Respinge definitiv" : "Mai târziu") +
        "</button></div>";
    }
    return html + "</div>";
  }
  var html = '<div style="border:1px solid #d9a400;background:#fff7cc;color:#5c4300;' +
    'border-radius:12px;padding:10px;margin-top:8px" ' +
    'aria-label="Fereastra de sugestii galbene">' +
    '<p style="margin:0;font-size:13px;font-weight:700">' +
    '⚑ Sugestii (' + pending.length + ") " +
    '<span style="font-weight:400;color:var(--dim)">' +
    (fixableCount > 0
      ? fixableCount + " se pot aplica sigur, restul de verificat pe original"
      : "toate de verificat pe original") + "</span> " +
    (fixableCount > 0
      ? '<button type="button" id="flagCorrectAll" class="pill" ' +
        'style="background:var(--rubric);color:#fff;font-weight:600">' +
        "Corectează toate</button> "
      : "") +
    (corpusUndoLocal
      ? '<button type="button" id="flagUndo" class="pill">Undo</button>'
      : "") + "</p>";
  var visible = showAll ? pending : pending.slice(0, 3);
  visible.forEach(function (issue) { html += sheetHtml(issue, false); });
  if (pending.length > 3 || later.length) {
    html += '<div class="row"><button type="button" ' +
      'id="flagsShowAll" class="pill" aria-expanded="' +
      String(showAll) + '">' + (showAll
        ? "Arată mai puține"
        : "Vezi toate (" + (pending.length + later.length) + ")") +
      "</button></div>";
  }
  if (showAll && later.length) {
    html += '<p style="font-size:12px;font-weight:600;color:var(--dim)">' +
      "Amânate (" + later.length + ")</p>";
    later.forEach(function (issue) { html += sheetHtml(issue, true); });
  }
  return html + "</div>";
}
function agentsHtmlLocal() {
  var issues = allSuggestionsLocal();
  var pending = issues.filter(function (issue) {
    var state = suggestionStateLocal[suggestionKeyLocal(issue)];
    return !state || state === "applied";
  });
  var later = issues.filter(function (issue) {
    return suggestionStateLocal[suggestionKeyLocal(issue)] === "later";
  });
  var showLater = !!(agentsLocal && agentsLocal.showLater);
  var html = '<p style="margin:10px 0 2px;font-size:11px;font-weight:700;' +
    'letter-spacing:.04em;color:var(--dim)">SUBAGENȚI DE ANALIZĂ — ÎN SPATE ' +
    '<button type="button" id="agentsRun" class="pill" ' +
    'style="min-height:0;padding:1px 8px;font-size:11px">Pornește analiza</button> ' +
    (issues.length
      ? '<button type="button" id="agentsVideo" class="pill" ' +
        'style="min-height:0;padding:1px 8px;font-size:11px;background:var(--gold);font-weight:600">▶ Analiză video</button>'
      : "") + "</p>";
  AGENTS_LOCAL.forEach(function (agent) {
    var status = agentsLocal && agentsLocal.status[agent.id]
      ? agentsLocal.status[agent.id] : { state: "asteptare", percent: 0 };
    var count = issues.filter(function (issue) {
      return issue.agent === agent.id;
    }).length;
    html += '<div class="agent-row">' +
      '<button type="button" data-agent="' + agent.id + '" ' +
      'style="min-height:0;padding:1px 6px;font-weight:600" ' +
      'aria-label="Subagent ' + esc(agent.name) + ": " + esc(agent.task) +
      '">' + esc(agent.name) + "</button>" +
      '<span style="color:var(--dim)">' + esc(agent.task) + "</span>" +
      '<span class="track" aria-hidden="true"><span class="fill" ' +
      'style="display:block;width:' + status.percent + '%"></span></span>' +
      '<span role="status">' +
      (status.state === "gata"
        ? "gata · " + count + (count === 1 ? " sugestie" : " sugestii")
        : status.state === "lucru"
          ? "în lucru " + status.percent + "%"
          : "în așteptare") + "</span></div>";
  });
  html += '<p style="margin:10px 0 2px;font-size:11px;font-weight:700;' +
    'letter-spacing:.04em;color:var(--dim)">SUGESTII DE CORECTURĂ (' +
    pending.length + ")" +
    (axionReportIssuesLocal().length
      ? ' <button type="button" id="reportVideo" class="pill" ' +
        'style="min-height:0;padding:1px 8px;font-size:11px;background:var(--gold);font-weight:600">' +
        "▶ Video raport (" + axionReportIssuesLocal().length + ")</button>"
      : "") + "</p>";
  function cardHtml(issue) {
    var key = suggestionKeyLocal(issue);
    var agentName = "";
    AGENTS_LOCAL.forEach(function (agent) {
      if (agent.id === issue.agent) agentName = agent.name;
    });
    return '<div class="suggestion">' +
      '<button type="button" data-suggestion-select="' + esc(key) + '" ' +
      'style="min-height:0;padding:0;border:none;background:none;text-align:left" ' +
      'aria-label="Selectează în partitură: ' + esc(issue.label) + '">' +
      "<strong>" + esc(issue.label) + "</strong>" +
      '<span style="color:var(--dim)"> · ' + esc(agentName) + " · " +
      issue.severity +
      (issue.confidence ? " · încredere " + esc(issue.confidence) : "") +
      "</span><br>" + esc(issue.messages[0]) +
      (issue.proposal
        ? '<br><span style="color:var(--dim)">Propunerea: ' +
          esc(issue.proposal) + "</span>"
        : "") +
      "</button>" +
      '<div class="row" style="margin-top:6px">' +
      (issue.fixable
        ? '<button type="button" class="primary pill" ' +
          'data-suggestion-apply="' + esc(key) + '">Aplică</button>'
        : '<span style="color:var(--dim)">De verificat pe original</span>') +
      '<button type="button" class="pill" data-suggestion-video="' +
      esc(key) + '" style="background:var(--gold);font-weight:600">' +
      "▶ Analiză video</button>" +
      '<button type="button" class="pill" data-suggestion-reject="' +
      esc(key) + '">Respinge</button>' +
      '<button type="button" class="pill" data-suggestion-later="' +
      esc(key) + '">' + (showLater ? "Respinge definitiv" : "Mai târziu") +
      "</button></div></div>";
  }
  if (!pending.length && !later.length) {
    html += '<p style="font-size:13px">Nicio sugestie de corectură: ' +
      "subagenții nu au găsit probleme.</p>";
  }
  if (showLater) {
    later.forEach(function (issue) { html += cardHtml(issue); });
  } else {
    var pendingReport = pending.filter(function (issue) {
      return issue.source === "raport-axion";
    });
    var pendingGeneric = pending.filter(function (issue) {
      return issue.source !== "raport-axion";
    });
    if (axionReportIssuesLocal().length) {
      html += '<p style="font-size:12px;border:1px solid var(--border);' +
        'border-radius:8px;padding:6px 8px">' +
        esc(AXION_REPORT_SUMMARY_LOCAL) + "</p>";
      AGENTS_LOCAL.forEach(function (agent) {
        var group = pendingReport.filter(function (issue) {
          return issue.agent === agent.id;
        });
        if (!group.length) return;
        html += '<p style="margin:8px 0 2px;font-size:11px;font-weight:700;' +
          'color:var(--dim)">' + esc(agent.name) + " — raport (" +
          group.length + ")</p>";
        group.forEach(function (issue) { html += cardHtml(issue); });
      });
    }
    if (pendingGeneric.length) {
      html += '<p style="margin:8px 0 2px;font-size:11px;font-weight:700;' +
        'color:var(--dim)">Din verificarea curentă (' +
        pendingGeneric.length + ")</p>";
      pendingGeneric.slice(0, 12).forEach(function (issue) {
        html += cardHtml(issue);
      });
      if (pendingGeneric.length > 12) {
        html += '<p style="font-size:12px;color:var(--dim)">… și încă ' +
          (pendingGeneric.length - 12) +
          " sugestii — butonul „Greșeli” te duce pe rând la toate.</p>";
      }
    }
  }
  if (later.length) {
    html += '<div class="row"><button type="button" id="suggestionsLater" ' +
      'class="pill">' + (showLater
        ? "Arată sugestiile curente"
        : "Mai târziu (" + later.length + ")") + "</button></div>";
  }
  return html;
}
function runAgentsLocal() {
  if (!agentsLocal) agentsLocal = { status: {}, showLater: false };
  AGENTS_LOCAL.forEach(function (agent, agentIndex) {
    agentsLocal.status[agent.id] = { state: "lucru", percent: 20 };
    setTimeout(function () {
      agentsLocal.status[agent.id] = { state: "lucru", percent: 55 };
      renderChat();
      setTimeout(function () {
        agentsLocal.status[agent.id] = { state: "lucru", percent: 85 };
        renderChat();
        setTimeout(function () {
          agentsLocal.status[agent.id] = { state: "gata", percent: 100 };
          renderChat();
        }, 120 + agentIndex * 60);
      }, 160 + agentIndex * 70);
    }, 140 + agentIndex * 90);
  });
  renderChat();
}
function wireAgentsLocal(adminAction) {
  if (!agentsLocal) {
    agentsLocal = { status: {}, showLater: false };
    setTimeout(runAgentsLocal, 30);
  }
  var runBtn = document.getElementById("agentsRun");
  if (runBtn) runBtn.addEventListener("click", runAgentsLocal);
  var videoBtn = document.getElementById("agentsVideo");
  if (videoBtn) videoBtn.addEventListener("click", function () {
    startVideoLocal(null);
  });
  document.querySelectorAll("[data-agent]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var agent = null;
      AGENTS_LOCAL.forEach(function (item) {
        if (item.id === btn.getAttribute("data-agent")) agent = item;
      });
      if (!agent) return;
      var suggestion = analysisSuggestionsLocal().filter(function (item) {
        return item.id === agent.analysis;
      })[0];
      adminAction(agent.name + ": " +
        (suggestion ? suggestion.label : agent.task),
        suggestion ? suggestion.stages
          : ["Citesc partitura", "Analizez în cod", "Raportez cu citări"],
        function () { return runAnalysisLocal(agent.analysis); });
    });
  });
  function issueByKey(key) {
    var found = null;
    allSuggestionsLocal().forEach(function (issue) {
      if (suggestionKeyLocal(issue) === key) found = issue;
    });
    return found;
  }
  var reportVideoBtn = document.getElementById("reportVideo");
  if (reportVideoBtn) reportVideoBtn.addEventListener("click", function () {
    startVideoLocal(axionReportIssuesLocal()[0] || null);
  });
  document.querySelectorAll("[data-suggestion-select]").forEach(
    function (btn) {
      btn.addEventListener("click", function () {
        var issue = issueByKey(btn.getAttribute("data-suggestion-select"));
        if (!issue) return;
        issuesLocal = findIssuesLocal();
        issuesActiveLocal = true;
        renderScore(); renderIssueBar();
        selectRangeLocal(issue);
      });
    });
  document.querySelectorAll("[data-suggestion-apply]").forEach(
    function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-suggestion-apply");
        var issue = issueByKey(key);
        if (!issue) return;
        suggestionStateLocal[key] =
          modelProfileLocal() === "student" ? "proposed" : "applied";
        rememberLocal(issue.agent || "corpus", "decizie_acceptata",
          "Sugestie acceptată: " + issue.label, issue.label);
        rememberLocal("sintaxa", "decizie_acceptata",
          "Sugestie acceptată: " + issue.label, issue.label);
        save();
        pushChatLocal(applySuggestionLocal(issue));
      });
    });
  document.querySelectorAll("[data-suggestion-video]").forEach(
    function (btn) {
      btn.addEventListener("click", function () {
        var issue = issueByKey(btn.getAttribute("data-suggestion-video"));
        if (issue) selectRangeLocal(issue);
        startVideoLocal(issue);
      });
    });
  document.querySelectorAll("[data-suggestion-reject]").forEach(
    function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-suggestion-reject");
        var issue = issueByKey(key);
        suggestionStateLocal[key] = "rejected";
        if (issue) {
          rememberLocal(issue.agent || "corpus", "decizie_respinsa",
            "Sugestie respinsă: " + issue.label, issue.label);
          rememberLocal("sintaxa", "decizie_respinsa",
            "Sugestie respinsă: " + issue.label, issue.label);
          save();
        }
        renderChat();
      });
    });
  document.querySelectorAll("[data-suggestion-later]").forEach(
    function (btn) {
      btn.addEventListener("click", function () {
        suggestionStateLocal[btn.getAttribute("data-suggestion-later")] =
          agentsLocal && agentsLocal.showLater ? "rejected" : "later";
        renderChat();
      });
    });
  var laterBtn = document.getElementById("suggestionsLater");
  if (laterBtn) laterBtn.addEventListener("click", function () {
    if (!agentsLocal) agentsLocal = { status: {}, showLater: false };
    agentsLocal.showLater = !agentsLocal.showLater;
    renderChat();
  });
  document.querySelectorAll("[data-flag-select]").forEach(
    function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-flag-select");
        var issue = issueByKey(key);
        if (expandedSheetLocal === key) {
          expandedSheetLocal = null;
        } else {
          expandedSheetLocal = key;
          if (issue) {
            issuesLocal = findIssuesLocal();
            issuesActiveLocal = true;
            renderScore(); renderIssueBar();
            selectRangeLocal(issue);
          }
        }
        renderChat();
      });
    });
  var flagAllBtn = document.getElementById("flagCorrectAll");
  if (flagAllBtn) flagAllBtn.addEventListener("click", function () {
    pushChatLocal(correctIssuesLocal());
  });
  var flagsShowAllBtn = document.getElementById("flagsShowAll");
  if (flagsShowAllBtn) flagsShowAllBtn.addEventListener("click",
    function () {
      if (!agentsLocal) agentsLocal = { status: {}, showLater: false };
      agentsLocal.showAllFlags = !agentsLocal.showAllFlags;
      renderChat();
    });
  var flagUndoBtn = document.getElementById("flagUndo");
  if (flagUndoBtn) flagUndoBtn.addEventListener("click", function () {
    pushChatLocal(undoCorpusLocal());
  });
}

// ---- Profilul modelului: Administrator sau Student (local) ----
// Se seteaza din sectiunea de setari a chatului (rotita din antetul
// chatului), cu o apasare, si se pastreaza in date. Administratorul
// corecteaza (raport, citare, Undo; nesigurul doar propus). Studentul
// invata: nu aplica singur nicio corectie - verifica, explica pedagogic
// (cu figurinele din toolbar), intreaba, iar corectiile lui Stefan
// intra in istoric ca lectii pentru evolutia automata. Actiunile
// deterministe (justify, asezare, martirii, preseturi, reguli) se
// executa instant in cod, fara sa treaca prin model; modelul doar
// explica.
var pendingStudentLocal = null;
var chatSettingsOpenLocal = false;
function modelProfileLocal() {
  if (data.modelProfile !== "student" &&
      data.modelProfile !== "administrator")
    data.modelProfile = "administrator";
  return data.modelProfile;
}
function studentDryRunLocal(kind, label, run) {
  var d = doc();
  var snap = {
    elements: JSON.stringify(d.elements),
    pageSetupJson: d.pageSetupJson,
    events: (data.learningEvents || []).length,
    dataset: (data.learningDataset || []).length,
    undo: corpusUndoLocal,
    proposals: martyriaProposalsLocal,
    bad: JSON.stringify(martyriaBadLocal)
  };
  var report = String(run() || "");
  try { d.elements = JSON.parse(snap.elements); } catch (e) {}
  d.pageSetupJson = snap.pageSetupJson;
  if (data.learningEvents) data.learningEvents.length = snap.events;
  if (data.learningDataset) data.learningDataset.length = snap.dataset;
  corpusUndoLocal = snap.undo;
  martyriaProposalsLocal = snap.proposals;
  try { martyriaBadLocal = JSON.parse(snap.bad); } catch (e) {}
  report = report
    .split("Am reașezat").join("Aș reașeza")
    .split("a revenit la standard").join("ar reveni la standard")
    .split("Am aplicat corectia de text").join("Aș aplica corecția de text")
    .split("Corectia a intrat in istoric si se anuleaza cu Undo.").join("")
    .split("Schimbarea a intrat în istoric.").join("");
  pendingStudentLocal = { kind: kind, label: label };
  recordLearning("verificare_student",
    "Verificare (student local): " + label + ", neaplicata",
    { kind: kind }, selection);
  save(); renderScore(); renderSelected();
  return "**Verificare de student** — învăț de la tine, fidel Theoreticon " +
    "Mega. Îți arăt ce aș schimba și de ce, dar nu aplic nimic fără " +
    "confirmarea ta.\\n" + report +
    "\\nNu am aplicat nimic. Apasă „Aplică totuși” dacă ești de acord, " +
    "scrie „aplică” în chat, sau comută pe Administrator din rotița " +
    "chatului. Corecțiile tale intră în istoric ca lecții pentru mine.";
}
function correctScoreProfileLocal() {
  if (modelProfileLocal() === "student")
    return studentDryRunLocal("partitura", "corecția partiturii",
      correctScoreLocal);
  pendingStudentLocal = null;
  return correctScoreLocal();
}
function correctTextProfileLocal() {
  if (modelProfileLocal() === "student")
    return studentDryRunLocal("text", "corecția textului",
      correctTextLocal);
  pendingStudentLocal = null;
  return correctTextLocal();
}
function placeCorpusProfileLocal() {
  if (modelProfileLocal() === "student")
    return studentDryRunLocal("corpus", "așezarea conform corpusului",
      placeCorpusLocal);
  pendingStudentLocal = null;
  return placeCorpusLocal();
}
function setJustifyLocal() {
  var d = doc();
  var setup = pageSetupOf(d);
  if (setup.justify !== false) {
    return "Textul e deja în justify: fiecare rând complet se întinde " +
      "uniform până la marginea dreaptă, cu standard −0,75 mm între căsuțe; " +
      "ultimul rând scurt al frazei rămâne natural, iar silabele stau " +
      "centrate sub neumă. Îl poți opri din butonul Justify din toolbar.";
  }
  corpusUndoLocal = { docIndex: docIndex,
    elements: JSON.stringify(d.elements), pageSetupJson: d.pageSetupJson };
  setup.justify = true;
  d.pageSetupJson = JSON.stringify(setup);
  recordLearning("justify_pornit",
    "Textul pus in justify pe randuri (comanda din chat, executata instant in cod)",
    { justify: true, profile: modelProfileLocal() }, selection);
  save(); renderScore();
  return "Gata, am pus textul în justify — instant, în cod, fără model AI. " +
    "Fiecare rând complet se întinde uniform până la marginea dreaptă " +
    "(spațiul dintre căsuțe crește egal, standard −0,75 mm), ultimul rând scurt " +
    "al frazei rămâne natural, iar silabele stau centrate sub neumă. Se " +
    "vede la fel la tipărire și călătorește în fișierul .byzx. Undo " +
    "anulează; comutatorul Justify e în toolbar.";
}
function setJustifyProfileLocal() {
  if (modelProfileLocal() === "student" &&
      pageSetupOf(doc()).justify === false)
    return studentDryRunLocal("justify", "punerea textului în justify",
      setJustifyLocal);
  pendingStudentLocal = null;
  return setJustifyLocal();
}
function applyStudentLocal() {
  if (!pendingStudentLocal)
    return "Nu am o propunere de student în așteptare. Apasă „Verifică " +
      "partitura”, „Verifică textul” sau „Verifică conform corpusului” " +
      "și îți arăt întâi ce aș schimba și de ce.";
  var kind = pendingStudentLocal.kind;
  var label = pendingStudentLocal.label;
  pendingStudentLocal = null;
  recordLearning("propunere_student_confirmata",
    "Propunere de student confirmata de Stefan: " + label,
    { kind: kind }, selection);
  if (kind === "partitura") return correctScoreLocal();
  if (kind === "text") return correctTextLocal();
  if (kind === "justify") return setJustifyLocal();
  if (kind === "toate") return correctIssuesLocal(true);
  return placeCorpusLocal();
}

// ---- Evolutia automata (local) ----
// Fiecare corectie confirmata/respinsa, mutare, preset si document nou
// intra automat in istoricul de invatare (setul de lectii). La pragul
// de 12 lectii noi (sau la deschidere, cand pragul e atins) ciclul
// ruleaza singur: profilul invatat se actualizeaza din lectii, iar
// evaluarea obiectiva pe setul-test neatins (pipeline) decide aplicarea
// - daca evaluarea a scazut, actualizarea se blocheaza, profilul vechi
// ramane activ (revenirea) si raportul spune de ce. Codul nu se
// rescrie singur: evolutia = memorie structurata + preseturi + profil.
function evolutionLocal() {
  if (!data.evolution || typeof data.evolution !== "object")
    data.evolution = { version: 0, eventsAtLastRun: 0, history: [] };
  if (!Array.isArray(data.evolution.history)) data.evolution.history = [];
  return data.evolution;
}
function evolutionLessonCountLocal() {
  return (data.learningEvents || []).filter(function (event) {
    return ["evolutie_automata", "evolutie_blocata", "profil_actualizat"]
      .indexOf(event.kind) < 0;
  }).length;
}
function evolutionNewEventsLocal() {
  return Math.max(0,
    evolutionLessonCountLocal() - (evolutionLocal().eventsAtLastRun || 0));
}
function runEvolutionLocal(force) {
  var ev = evolutionLocal();
  var fresh = evolutionNewEventsLocal();
  var evaluation = data.pipeline && data.pipeline.lastEvaluation;
  if (!force && fresh < 12) return null;
  if (evaluation && evaluation.blocked) {
    var reason = evaluation.reason ||
      "evaluarea obiectivă pe setul-test a scăzut";
    if (ev.lastBlockedAt !== evaluation.at) {
      ev.lastBlockedAt = evaluation.at;
      ev.history.push({ at: new Date().toISOString(), blocked: true,
        summary: "Blocată: " + reason });
      recordLearning("evolutie_blocata",
        "Evolutie automata blocata: " + reason +
          ". Profilul vechi ramane activ.",
        { version: ev.version, newEvents: fresh }, selection);
      save();
    }
    return "Actualizarea s-a blocat: " + reason + " Nu am aplicat nimic; " +
      "profilul vechi (versiunea " + ev.version + ") rămâne activ, ca " +
      "revenire. Lecțiile noi (" + fresh + ") rămân înregistrate pentru " +
      "următorul ciclu.";
  }
  snapshotBeforeUpdate("înainte de evoluția automată v" + (ev.version + 1));
  var counts = {};
  (data.learningEvents || []).forEach(function (event) {
    counts[event.kind] = (counts[event.kind] || 0) + 1;
  });
  var confirmed = (data.placementPresets || []).filter(function (preset) {
    return preset.status === "confirmat" || preset.status === "corectat";
  });
  var topKinds = Object.keys(counts).sort(function (a, b) {
    return counts[b] - counts[a];
  }).slice(0, 5).map(function (kind) {
    return kind + " (" + counts[kind] + ")";
  }).join(", ");
  data.learningProfile = {
    summary: "Profil învățat local din " + evolutionLessonCountLocal() +
      " lecții (corecții, mutări, preseturi, cereri). Cele mai frecvente: " +
      topKinds + ". Preseturi confirmate de Stefan: " + confirmed.length +
      ". Așezare de bază: gorgonul deasupra, klasma în partea ei, " +
      "standard −0,75 mm între căsuțe, justify pe rândurile complete.",
    preferencesJson: JSON.stringify(confirmed.slice(0, 14).map(
      function (preset) {
        return { titlu: preset.baseQ + " + " + preset.signKind,
          regula: "deplasare " + preset.offsetSteps + " trepte (" +
            preset.side + ")",
          dovezi: preset.samples + " probe confirmate",
          incredere: "mare" };
      })),
    requestsJson: "[]",
    recommendationsJson: "[]",
    basedOnEvents: evolutionLessonCountLocal(),
    createdAt: new Date().toISOString()
  };
  ev.version += 1;
  ev.eventsAtLastRun = evolutionLessonCountLocal();
  ev.lastRunAt = new Date().toISOString();
  var evaluationText = evaluation
    ? " Evaluarea pe setul-test neatins (" + evaluation.testItems +
      " documente-test): neume " +
      (evaluation.neumePercent == null ? "nemăsurat"
        : evaluation.neumePercent) + "%, martirii " +
      (evaluation.martyriaPercent == null ? "nemăsurat"
        : evaluation.martyriaPercent) + "%, silabe " +
      (evaluation.syllablePercent == null ? "nemăsurat"
        : evaluation.syllablePercent) +
      "% — fără scădere, actualizarea s-a aplicat."
    : " Evaluarea cu cifre pe setul-test vine din pipeline (test/ " +
      "neatins); aici actualizarea s-a aplicat din lecțiile confirmate " +
      "de tine.";
  var summary = "Versiunea " + ev.version + ", din " + fresh +
    " lecții noi (" + ev.eventsAtLastRun + " lecții analizate, " +
    confirmed.length + " preseturi confirmate)." + evaluationText;
  ev.history.push({ at: ev.lastRunAt, blocked: false, summary: summary });
  recordLearning("evolutie_automata",
    "Evolutie automata aplicata: versiunea " + ev.version + ", din " +
      fresh + " lectii noi",
    { version: ev.version, newEvents: fresh }, selection);
  save();
  return summary;
}
function maybeAutoEvolveLocal() {
  if (!Array.isArray(data.localChat)) data.localChat = [];
  var message = runEvolutionLocal(false);
  if (message) {
    data.localChat.push({ role: "assistant",
      content: "**Evoluție automată** — " + message });
    save();
  }
}

// ---- Chatul AI local (Qwen3-VL rulat de motorul inclus llama.cpp) ----
// Motorul porneste singur din DESCHIDE-KRATIMA.bat, ca server local pe
// acest calculator (127.0.0.1:8899); nimic de instalat separat.
// Contextul: istoricul de invatare, preseturile de asezare, glosarul,
// memoria de fraze si corpusul normativ Theoreticon Mega. Adaptarea
// automata se face pe date (preseturi/reguli confirmate); codul nu se
// rescrie singur - modificarile raman propuneri testate, spre aprobare.
var ENGINE_URL = "http://127.0.0.1:8899";
var chatModel = "";
var chatImageBase64 = "";
var chatImageMime = "image/jpeg";
var chatImageName = "";
var enginePollTimer = null;
function chatStatusHtml(status) {
  if (status.state === "ok") {
    return "<p><span aria-hidden style='display:inline-block;width:10px;" +
      "height:10px;border-radius:50%;background:#1a7f37;vertical-align:middle'>" +
      "</span> <strong>Modelul local e conectat</strong> și rulează pe acest " +
      "calculator, cu motorul inclus în Kratima (llama.cpp)" +
      (status.model ? ": <strong>" + esc(status.model) + "</strong>" : "") +
      ". Lucrează cu corpusul tău (" + (data.corpus || []).length +
      " partituri-model), cu Theoreticon Mega, cu istoricul de învățare (" +
      (data.learningEvents || []).length + " evenimente) și cu preseturile (" +
      (data.placementPresets || []).length + ").</p>";
  }
  if (status.state === "loading") {
    return "<p><span aria-hidden style='display:inline-block;width:10px;" +
      "height:10px;border-radius:50%;background:#d97706;vertical-align:middle'>" +
      "</span> <strong>Motorul AI inclus pornește</strong> — modelul se " +
      "încarcă pe calculatorul tău. Durează puțin; starea se actualizează " +
      "singură aici. Editorul și butonul „Așază conform corpusului” merg " +
      "între timp.</p>";
  }
  return "<p><strong>Modelul local e neconectat.</strong> Kratima își " +
    "aduce singură motorul AI și îl pornește în fundal — nu ai nimic de " +
    "instalat separat. Editorul și butonul „Așază conform corpusului” " +
    "merg și fără el.</p>" +
    "<ol>" +
    "<li>Deschide folderul <strong>Kratima-Workspace</strong> și dă " +
    "dublu-click pe <strong>DESCHIDE-KRATIMA.bat</strong> (sau pe " +
    "<strong>PORNESTE-MOTORUL-AI.bat</strong> dacă editorul e deja " +
    "deschis).</li>" +
    "<li>Prima dată, fereastra de pornire descarcă automat motorul " +
    "potrivit plăcii video împreună cu modelul potrivit calculatorului " +
    "tău (mare 8B sau mic 4B, câțiva GB, cu bară de progres) — las-o " +
    "să termine, durează câteva minute. După aceea funcționează " +
    "offline.</li>" +
    "<li>Starea de aici se actualizează singură când motorul e gata; " +
    "poți apăsa și „Verifică din nou”.</li></ol>";
}
function engineFetch(path, options, timeoutMs) {
  var controller = window.AbortController ? new AbortController() : null;
  var timer = controller
    ? setTimeout(function () { controller.abort(); }, timeoutMs || 4000)
    : null;
  var opts = options || {};
  if (controller) opts.signal = controller.signal;
  return fetch(ENGINE_URL + path, opts).then(function (response) {
    if (timer) clearTimeout(timer);
    return response;
  }, function (error) {
    if (timer) clearTimeout(timer);
    throw error;
  });
}
function scheduleEnginePoll() {
  if (enginePollTimer) return;
  enginePollTimer = setTimeout(function () {
    enginePollTimer = null;
    if (document.getElementById("chatStatus")) checkEngine();
  }, 15000);
}
function checkEngine() {
  var box = document.getElementById("chatStatus");
  if (box && !box.getAttribute("data-checked")) {
    box.innerHTML = "<p>Verific motorul AI inclus…</p>";
  }
  return engineFetch("/health", {}, 4000)
    .then(function (response) {
      if (response.status === 503) return { state: "loading" };
      if (!response.ok) throw new Error("http " + response.status);
      return engineFetch("/v1/models", {}, 4000)
        .then(function (modelsResponse) {
          return modelsResponse.ok ? modelsResponse.json() : null;
        })
        .then(function (payload) {
          var first = payload && payload.data && payload.data[0];
          chatModel = first && first.id ? String(first.id) : "qwen3-vl";
          var label = chatModel.indexOf("8B") >= 0
            ? "Qwen3-VL 8B (varianta mare)"
            : chatModel.indexOf("4B") >= 0
              ? "Qwen3-VL 4B (varianta mică)" : chatModel;
          return { state: "ok", model: label };
        })
        .catch(function () { return { state: "ok", model: "Qwen3-VL" }; });
    })
    .catch(function () {
      chatModel = "";
      return { state: "missing" };
    })
    .then(function (status) {
      var box2 = document.getElementById("chatStatus");
      if (box2) {
        box2.setAttribute("data-checked", "1");
        box2.innerHTML = chatStatusHtml(status);
      }
      if (status.state !== "ok") scheduleEnginePoll();
      return status;
    });
}
function theoryContextLocal(question) {
  var rules = data.theoryRules || [];
  if (!rules.length) return "";
  var words = question.toLowerCase().split(/[^a-z0-9ăâîșț]+/)
    .filter(function (word) { return word.length >= 4; });
  var scored = rules.map(function (rule) {
    var haystack = (rule.categorie + " " + rule.titlu + " " + rule.regula +
      " " + rule.semneJson).toLowerCase();
    var score = 0;
    words.forEach(function (word) {
      if (haystack.indexOf(word) >= 0) score += 1;
    });
    return { rule: rule, score: score };
  }).filter(function (entry) { return entry.score > 0; })
    .sort(function (a, b) { return b.score - a.score; })
    .slice(0, 4);
  if (!scored.length) return "";
  return "REGULI NORMATIVE RELEVANTE (Theoreticon Mega, Hrisant din " +
    "Madytos, Trieste 1832; citeaza id-ul si pagina):\\n" +
    scored.map(function (entry) {
      var rule = entry.rule;
      return "- [" + rule.id + ", PDF " + rule.paginaPdf + ", §" +
        rule.paragraf + "] " + rule.titlu + ": " + rule.regula +
        (rule.exceptii ? " Exceptii: " + rule.exceptii : "") +
        (rule.conflicteNeanes ? " Diferenta fata de Neanes: " +
          rule.conflicteNeanes : "");
    }).join("\\n");
}
function chatContextLocal(question) {
  var d = doc();
  var selected = selection != null && d ? d.elements[selection] : null;
  var parts = [];
  parts.push("Document deschis: " + (d ? d.title : "-") +
    (d && d.mode ? " (" + d.mode + ")" : "") +
    (d && d.author ? ", autor " + d.author : ""));
  if (selected) {
    parts.push("Semnul selectat (pozitia " + (selection + 1) + "): " +
      JSON.stringify(selected));
  }
  var profile = data.learningProfile;
  if (profile && profile.summary) {
    var preferences = [];
    try { preferences = JSON.parse(profile.preferencesJson || "[]"); }
    catch (e) { preferences = []; }
    parts.push("PROFILUL INVATAT AL LUI STEFAN (din istoricul lui):\\n" +
      profile.summary + (preferences.length ? "\\n" + preferences.map(
        function (pref) {
          return "- " + pref.titlu + ": " + pref.regula +
            " (incredere " + pref.incredere + ")";
        }).join("\\n") : ""));
  }
  var presets = data.placementPresets || [];
  if (presets.length) {
    parts.push("PRESETURI DE ASEZARE (deplasare verticala in trepte, " +
      "negativ = mai sus, pozitiv = mai jos; cele confirmate se aplica " +
      "automat, cele propuse asteapta confirmarea lui Stefan):\\n" +
      presets.map(function (preset) {
        return "- " + preset.comboKey + ": " +
          (preset.offsetSteps > 0 ? "+" : "") + preset.offsetSteps +
          " trepte, " + preset.samples + " probe, status " + preset.status;
      }).join("\\n"));
  }
  var events = (data.learningEvents || []).slice(-15);
  if (events.length) {
    parts.push("ISTORIC RECENT (unde a miscat neumele, cum le-a asezat, " +
      "ce a cerut):\\n" + events.map(function (event) {
        return "- (" + event.kind + ") " + event.summary;
      }).join("\\n"));
  }
  var glossary = (data.glossary || []).slice(0, 60);
  if (glossary.length) {
    parts.push("GLOSAR GREACA-ROMANA (obligatoriu la diortosire):\\n" +
      glossary.map(function (entry) {
        return entry.greek + " = " + entry.romanian;
      }).join("\\n"));
  }
  var phrases = (data.phrases || []).slice(0, 20);
  if (phrases.length) {
    parts.push("MEMORIE DE FRAZE (foloseste traducerea de aici):\\n" +
      phrases.map(function (phrase) {
        return "GR: " + phrase.greek + "\\nRO: " + phrase.romanian;
      }).join("\\n"));
  }
  var theory = theoryContextLocal(question);
  if (theory) parts.push(theory);
  return parts.join("\\n\\n");
}
function progressBubbleHtml(percent, label) {
  return '<div class="chatmsg assistant" role="status" aria-live="polite">' +
    '<span class="typing-dots" aria-hidden="true"><span></span><span>' +
    "</span><span></span></span> " + esc(label) + "… <strong>" +
    percent + '%</strong><div class="progress-track">' +
    '<div class="progress-fill" style="width:' + percent + '%"></div>' +
    "</div></div>";
}
function renderChat() {
  var box = document.getElementById("tab-chat");
  if (!box) return;
  if (!Array.isArray(data.localChat)) data.localChat = [];
  var perms = adminPermsLocal();
  var profile = modelProfileLocal();
  var isStudent = profile === "student";
  var ev = evolutionLocal();
  var fresh = evolutionNewEventsLocal();
  var evaluation = data.pipeline && data.pipeline.lastEvaluation;
  var html = "<h2>Chat</h2>" +
    '<form id="chatSearchForm" aria-label="Căutare în chat, corpus și teorie" ' +
    'style="display:flex;gap:6px;align-items:center;border:2px solid var(--gold);' +
    'border-radius:999px;padding:5px 8px;margin-bottom:8px">' +
    '<span aria-hidden="true">⌕</span>' +
    '<input type="text" id="chatSearchInput" ' +
    'placeholder="Caută în chat, corpus, teorie…" ' +
    'aria-label="Caută în chat, corpus și teorie" ' +
    'style="flex:1;min-width:0;border:none;background:none">' +
    '<button type="submit" class="pill" ' +
    'style="background:var(--gold);font-weight:700">Caută</button></form>' +
    '<div class="row" aria-label="Acțiuni separate ale chatului">' +
    '<button type="button" id="chatSuggestionsBtn" class="pill" aria-pressed="' +
    String(!!issuesActiveLocal) + '" style="background:#fff7cc;' +
    'border:1px solid #d9a400;color:#5c4300;font-weight:600">⚑ Sugestii' +
    (allSuggestionsLocal().length ? " (" + allSuggestionsLocal().length + ")" : "") +
    "</button></div>" +
    '<div id="chatStatus"><p>Verific modelul local…</p></div>' +
    '<div class="row" style="align-items:center">' +
    (chatTabLocal === "dezvoltator"
      ? '<button type="button" id="chatBackBtn" class="pill">' +
        "← Înapoi la Chat</button>"
      : '<button type="button" id="chatSettingsBtn" class="pill" ' +
        'aria-label="Dezvoltator: subagenți, analize, profilul ' +
        'modelului și evoluția automată">⚙ Dezvoltator</button>') +
    "</div>";
  if (chatTabLocal === "dezvoltator" && chatSettingsOpenLocal) {
    html += '<div style="border:1px solid var(--border);border-radius:12px;' +
      'padding:10px;font-size:13px;margin-top:8px;background:var(--surface2)">' +
      "<strong>Profilul modelului</strong>" +
      '<div class="row">' +
      '<button type="button" id="profileAdmin" class="pill" aria-pressed="' +
      String(!isStudent) + '"' +
      (!isStudent
        ? ' style="background:var(--rubric);color:#fff;font-weight:600"'
        : "") + ">Administrator</button>" +
      '<button type="button" id="profileStudent" class="pill" aria-pressed="' +
      String(isStudent) + '"' +
      (isStudent
        ? ' style="background:var(--gold);color:#000;font-weight:600"'
        : "") + ">Student</button></div>" +
      '<p style="margin:6px 0">' +
      (isStudent
        ? "Studentul învață: nu aplică singur corecții, explică pedagogic " +
          "(cu figurinele din toolbar), întreabă și înregistrează " +
          "corecțiile tale ca lecții."
        : "Administratorul corectează partitura/textul, fidel Theoreticon, " +
          "martirii strict, cu raport și Undo; nesigurul doar propus.") +
      "</p>";
    if (!isStudent) {
      html += '<label><input type="checkbox" id="permScore"' +
        (perms.canCorrectScore !== false ? " checked" : "") +
        "> Poate corecta partitura</label> " +
        '<label><input type="checkbox" id="permText"' +
        (perms.canCorrectText !== false ? " checked" : "") +
        "> Poate corecta textul</label> " +
        '<label><input type="checkbox" id="permMartyriae"' +
        (perms.strictMartyriae !== false ? " checked" : "") +
        "> Verifică martiriile strict</label>" +
        '<p style="margin:4px 0;color:var(--dim)">Permisiune oprită = ' +
        "doar raport și propuneri. Martiriile se corectează doar cu " +
        "confirmarea ta.</p>";
    }
    html += "<strong>Evoluția automată</strong>" +
      '<p style="margin:6px 0" role="status" ' +
      'aria-label="Starea evoluției automate">' +
      "<strong>Versiunea " + ev.version + "</strong> · pipeline local v" +
      pipelineVersion() + " · " + evolutionLessonCountLocal() +
      " lecții în istoric · " + (data.learningDataset || []).length +
      " exemple etichetate<br>" +
      fresh + " din 12 lecții noi de la ultimul profil; la 12 mă " +
      "actualizez singur (sau la deschidere, când pragul e atins). " +
      "Fiecare corecție, mutare, preset și document nou intră automat " +
      "în setul de învățare.";
    if (evaluation) {
      html += "<br>Ultima evaluare pe setul-test neatins (" +
        evaluation.testItems + " documente-test): neume <strong>" +
        (evaluation.neumePercent == null ? "nemăsurat"
          : evaluation.neumePercent) + "%</strong> · martirii <strong>" +
        (evaluation.martyriaPercent == null ? "nemăsurat"
          : evaluation.martyriaPercent) + "%</strong> · silabe <strong>" +
        (evaluation.syllablePercent == null ? "nemăsurat"
          : evaluation.syllablePercent) + "%</strong>" +
        (evaluation.blocked
          ? "<br><strong>Ultima actualizare a fost blocată:</strong> " +
            esc(evaluation.reason || "") +
            " Profilul vechi rămâne activ."
          : "<br>Fără scădere — actualizarea s-a aplicat.");
    } else {
      html += "<br>Evaluarea cu cifre (neume/martirii/silabe %) vine din " +
        "pipeline, pe setul-test neatins din test/; actualizarea se " +
        "aplică automat doar dacă evaluarea nu scade, altfel se " +
        "blochează și îți spun de ce.";
    }
    html += "</p>";
    if (ev.history.length) {
      html += '<ul style="margin:4px 0;padding-left:18px;color:var(--dim);' +
        'font-size:12px">' +
        ev.history.slice(-3).reverse().map(function (entry) {
          return "<li>" + esc(String(entry.at || "").slice(0, 10)) + " — " +
            (entry.blocked ? "<strong>blocată: </strong>" : "") +
            esc(entry.summary || "") + "</li>";
        }).join("") + "</ul>";
    }
    html += '<p style="margin:6px 0;color:var(--dim)"><strong>' +
      'Paritate web ↔ local:</strong> aceeași interfață și aceleași ' +
      'date din pachet. Local nu rulează: diortosirea automată pe ' +
      'selecție, transcrierea PDF directă, aplicarea codului și ' +
      'commitul pe GitHub, antrenarea greutăților — acelea rămân pe ' +
      'web; aici lecțiile, presetările și deciziile se adună și ' +
      'pleacă în date.json la export.</p>';
    html += '<div class="row"><button type="button" id="evolutionNow" ' +
      'class="pill">Actualizează evoluția acum</button></div></div>';
  }
  html += (chatTabLocal === "dezvoltator"
    ? '<p style="margin:10px 0 2px;font-size:11px;font-weight:700;' +
      'letter-spacing:.04em;color:var(--dim)">SUGESTII DE ANALIZĂ</p>' +
      '<div class="row" aria-label="Sugestii de analiză">' +
      analysisSuggestionsLocal().map(function (suggestion) {
        return '<button type="button" class="pill" data-analysis="' +
          suggestion.id + '" title="' + esc(suggestion.hint) +
          '" aria-label="Analiză: ' + esc(suggestion.label) + '">' +
          esc(suggestion.label) + "</button>";
      }).join("") + "</div>" +
      agentsHtmlLocal()
    : redFlagsHtmlLocal()) +
    (chatTabLocal === "chat" && pendingStudentLocal
      ? '<div class="row"><button type="button" id="chatApplyStudent" ' +
        'class="primary pill">Aplică totuși (' +
        esc(pendingStudentLocal.label) + ")</button></div>"
      : "") +
    (chatTabLocal === "dezvoltator"
      ? '<div class="row">' +
        '<button type="button" id="chatCheck" class="pill">' +
        "Verifică din nou motorul</button>" +
        '<button type="button" id="chatInstall" class="pill">' +
        "Cum pornește motorul AI</button></div>"
      : "") +
    '<div id="chatInstallSteps" hidden style="background:#fff8dd;' +
    'border:1px solid var(--gold);border-radius:8px;padding:8px;' +
    'font-size:13px;margin-top:8px">' +
    "<strong>Kratima își aduce singură motorul AI — un singur clic:</strong>" +
    "<ol style='margin:6px 0 0;padding-left:20px'>" +
    "<li>Deschide folderul <strong>Kratima-Workspace</strong>.</li>" +
    "<li>Dă dublu-click pe <strong>DESCHIDE-KRATIMA.bat</strong>: " +
    "editorul se deschide, documentele noi din documente-noi/ sunt " +
    "preluate automat și motorul AI pornește singur în fundal, încărcat " +
    "între cereri.</li>" +
    "<li>Prima dată descarcă automat, o singură dată, motorul potrivit " +
    "plăcii video împreună cu modelul potrivit calculatorului (mare 8B " +
    "sau mic 4B), cu bară de progres. După aceea funcționează offline.</li>" +
    "<li>Starea de mai sus se actualizează singură când e gata.</li></ol>" +
    "<p style='margin:6px 0 0'>Nu instalezi nimic separat. Acțiunile " +
    "deterministe (justify, așezare, martirii) se execută instant în " +
    "cod, fără model; modelul doar explică.</p></div>" +
    '<div class="chatlog" id="chatLog" aria-label="Conversația cu modelul local">';
  if (!data.localChat.length) {
    var hasFlags = allSuggestionsLocal().some(function (issue) {
      return !suggestionStateLocal[suggestionKeyLocal(issue)];
    });
    html += '<div class="chatmsg assistant">' +
      (!hasFlags
        ? "Nicio sugestie pentru partitura aceasta. " +
          "Întreabă-mă aici orice."
        : isStudent
        ? "Sunt studentul tău: verific și îți explic, nu aplic nimic " +
          "singur. Sugestiile galbene apar doar în fereastra Sugestii; întreabă-mă aici orice."
        : "Partitura e curată la scriere. Sugestiile galbene apar doar " +
          "când deschizi fereastra Sugestii. " +
          "Întreabă-mă aici orice.") +
      "</div>";
  }
  data.localChat.forEach(function (message) {
    html += '<div class="chatmsg ' + esc(message.role) + '">' +
      esc(message.content) + "</div>";
  });
  html += "</div>" +
    '<label>Imagine de partitură (opțional, pentru modelul de vedere)</label>' +
    '<input type="file" id="chatImage" accept="image/png,image/jpeg">' +
    '<p id="chatImageName" style="font-size:12px;color:var(--dim)">' +
    esc(chatImageName) + "</p>" +
    '<label>Întreabă modelul local</label>' +
    '<div class="chat-input-row">' +
    '<input type="text" id="chatInput" placeholder="Ce semn e acesta? Cum așez gorgonul aici?">' +
    '<button type="button" id="chatSend" class="primary">Trimite</button>' +
    "</div>" +
    "";
  box.innerHTML = html;
  var searchForm = document.getElementById("chatSearchForm");
  if (searchForm) searchForm.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var q = document.getElementById("chatSearchInput").value.trim();
    if (!q) return;
    var plain = q.toLowerCase();
    var hits = [];
    data.localChat.forEach(function (m) {
      if (String(m.content).toLowerCase().indexOf(plain) >= 0)
        hits.push("• Chat: " + String(m.content).slice(0, 220));
    });
    (data.glossary || []).forEach(function (g) {
      if ((g.greek + " " + g.romanian).toLowerCase().indexOf(plain) >= 0)
        hits.push("• Glosar: " + g.greek + " = " + g.romanian);
    });
    (data.phrases || []).forEach(function (ph) {
      if ((ph.greek + " " + ph.romanian).toLowerCase().indexOf(plain) >= 0)
        hits.push("• Frază: " + ph.greek + " = " + ph.romanian);
    });
    (data.corpus || []).forEach(function (src) {
      if (String(src.title || "").toLowerCase().indexOf(plain) >= 0)
        hits.push("• Corpus: " + src.title);
    });
    data.localChat.push({ role: "user", content: "Caut: " + q });
    data.localChat.push({ role: "assistant", content: "**Căutare: " + q + "**\\n" +
      (hits.length ? hits.slice(0, 10).join("\\n")
        : "Nimic găsit în chat, glosar, fraze sau corpusul local.") });
    save(); renderChat();
  });
  var suggestionsBtn = document.getElementById("chatSuggestionsBtn");
  if (suggestionsBtn) suggestionsBtn.addEventListener("click", function () {
    if (issuesActiveLocal) {
      issuesActiveLocal = false; renderScore(); renderIssueBar(); renderChat();
    } else {
      openIssuesLocal(); renderChat();
    }
  });
  var log = document.getElementById("chatLog");
  if (log) log.scrollTop = log.scrollHeight;
  var chatCheckBtn = document.getElementById("chatCheck");
  if (chatCheckBtn) chatCheckBtn.addEventListener("click", checkEngine);
  var chatInstallBtn = document.getElementById("chatInstall");
  if (chatInstallBtn) chatInstallBtn.addEventListener("click", function () {
    var steps = document.getElementById("chatInstallSteps");
    if (steps) steps.hidden = !steps.hidden;
    checkEngine();
  });
  var chatSettingsBtn = document.getElementById("chatSettingsBtn");
  if (chatSettingsBtn) chatSettingsBtn.addEventListener("click",
    function () {
      chatSettingsOpenLocal = true;
      chatTabLocal = "dezvoltator";
      renderChat();
    });
  var chatBackBtn = document.getElementById("chatBackBtn");
  if (chatBackBtn) chatBackBtn.addEventListener("click", function () {
    chatSettingsOpenLocal = false;
    chatTabLocal = "chat";
    renderChat();
  });
  function switchProfileLocal(next) {
    if (modelProfileLocal() === next) return;
    data.modelProfile = next;
    pendingStudentLocal = null;
    data.localChat.push({ role: "assistant", content: next === "student"
      ? "**Profil: Student.** Învăț de la tine, fidel Theoreticon Mega: " +
        "nu aplic singur nicio corecție — verific, îți explic pedagogic " +
        "ce aș schimba și de ce (cu citare și cu figurina potrivită din " +
        "toolbar), te întreb și aștept confirmarea ta. Corecțiile tale " +
        "intră în istoric ca lecții pentru evoluția automată."
      : "**Profil: Administrator.** Corectez partitura și textul și " +
        "verific martiriile strict, fidel Theoreticon Mega, cu raport și " +
        "citare în chat și Undo; nesigurul îl propun, martiriile le " +
        "corectez doar cu confirmarea ta." });
    save(); renderChat();
  }
  var profileAdminBtn = document.getElementById("profileAdmin");
  if (profileAdminBtn) profileAdminBtn.addEventListener("click",
    function () { switchProfileLocal("administrator"); });
  var profileStudentBtn = document.getElementById("profileStudent");
  if (profileStudentBtn) profileStudentBtn.addEventListener("click",
    function () { switchProfileLocal("student"); });
  var evolutionNowBtn = document.getElementById("evolutionNow");
  if (evolutionNowBtn) evolutionNowBtn.addEventListener("click", function () {
    var message = runEvolutionLocal(true);
    data.localChat.push({ role: "assistant",
      content: "**Evoluție automată** — " +
        (message || "Nu am lecții noi de învățat încă.") });
    save(); renderChat();
  });
  // Actiune determinista cu progres pe etape reale: instant in cod,
  // fara model. Procentul arata etapa incheiata.
  function adminAction(label, stages, run) {
    data.localChat.push({ role: "user", content: label });
    save(); renderChat();
    var started = Date.now();
    var logEl = document.getElementById("chatLog");
    function showProgress(percent, stage) {
      var old = document.getElementById("chatProgress");
      if (old) old.remove();
      if (!logEl) return;
      var holder = document.createElement("div");
      holder.id = "chatProgress";
      holder.innerHTML = progressBubbleHtml(percent, stage);
      logEl.appendChild(holder);
      logEl.scrollTop = logEl.scrollHeight;
    }
    showProgress(25, stages[0]);
    setTimeout(function () {
      showProgress(60, stages[1]);
      setTimeout(function () {
        var result = run();
        showProgress(100, stages[2] + " · " +
          Math.max(1, Math.round((Date.now() - started) / 100) / 10) + "s");
        setTimeout(function () {
          data.localChat.push({ role: "assistant", content: result });
          save(); renderChat();
        }, 350);
      }, 30);
    }, 30);
  }
  var applyStudentBtn = document.getElementById("chatApplyStudent");
  if (applyStudentBtn) applyStudentBtn.addEventListener("click", function () {
    adminAction("Aplică totuși",
      ["Citesc propunerea confirmată", "Aplic în cod, instant",
       "Raportez cu citări"], applyStudentLocal);
  });
  [["permScore", "canCorrectScore"], ["permText", "canCorrectText"],
   ["permMartyriae", "strictMartyriae"]].forEach(function (pair) {
    var boxEl = document.getElementById(pair[0]);
    if (boxEl) boxEl.addEventListener("change", function () {
      adminPermsLocal()[pair[1]] = boxEl.checked;
      save(); renderChat();
    });
  });
  document.querySelectorAll("[data-analysis]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var id = btn.getAttribute("data-analysis");
      var suggestion = analysisSuggestionsLocal().filter(function (item) {
        return item.id === id;
      })[0];
      adminAction(suggestion ? suggestion.label : id,
        suggestion ? suggestion.stages
          : ["Citesc partitura", "Analizez în cod", "Raportez cu citări"],
        function () { return runAnalysisLocal(id); });
    });
  });
  wireAgentsLocal(adminAction);
  document.getElementById("chatImage").addEventListener("change", function (ev) {
    var file = ev.target.files[0];
    if (!file) return;
    chatImageMime = file.type || "image/jpeg";
    var reader = new FileReader();
    reader.onload = function () {
      var result = String(reader.result || "");
      chatImageBase64 = result.indexOf(",") >= 0 ? result.split(",")[1] : result;
      chatImageName = "Imagine atașată: " + file.name;
      var label = document.getElementById("chatImageName");
      if (label) label.textContent = chatImageName;
    };
    reader.readAsDataURL(file);
  });
  function send() {
    var input = document.getElementById("chatInput");
    var question = input.value.trim();
    if (!question) return;
    input.value = "";
    var plainQuestion = question.toLowerCase().normalize("NFD")
      .replace(/[\\u0300-\\u036f]/g, "");
    if (pendingStudentLocal &&
        (plainQuestion === "aplica" ||
         plainQuestion.indexOf("aplica totusi") === 0)) {
      adminAction(question,
        ["Citesc propunerea confirmată", "Aplic în cod, instant",
         "Raportez cu citări"], applyStudentLocal);
      return;
    }
    if (plainQuestion.indexOf("corecteaza toate") >= 0 ||
        plainQuestion.indexOf("corecteaza greselile") >= 0) {
      adminAction(question,
        ["Verific greșelile", "Corectez ce e sigur", "Gata"],
        function () { return correctIssuesLocal(); });
      return;
    }
    if (plainQuestion.indexOf("justify") >= 0) {
      adminAction(question,
        ["Citesc rândurile partiturii",
         "Întind rândurile complete la marginea dreaptă", "Gata"],
        setJustifyProfileLocal);
      return;
    }
    if (plainQuestion.indexOf("aseaza conform corpusului") >= 0 ||
        plainQuestion.indexOf("aseaza dupa corpus") >= 0) {
      adminAction(question,
        ["Compar fiecare căsuță cu corpusul",
         isStudent ? "Îți arăt ce aș reașeza" : "Reașez căsuțele în cod",
         "Raportez cu citări"], placeCorpusProfileLocal);
      return;
    }
    var analysisRuns = [
      ["greseli", "greseli"], ["analizeaza cadenta", "cadenta"],
      ["cadenta frazei", "cadenta"], ["analizeaza martiriile", "martirii"],
      ["glasul si fthorele", "glas-fthore"],
      ["semnele temporale", "temporale"],
      ["textul si silabele", "text"],
      ["comparatie cu corpusul", "corpus"], ["compara cu corpusul", "corpus"]
    ];
    for (var ai = 0; ai < analysisRuns.length; ai += 1) {
      if (plainQuestion.indexOf(analysisRuns[ai][0]) >= 0) {
        var analysisId = analysisRuns[ai][1];
        var found = analysisSuggestionsLocal().filter(function (item) {
          return item.id === analysisId;
        })[0];
        adminAction(question,
          found ? found.stages
            : ["Citesc partitura", "Analizez în cod", "Raportez cu citări"],
          function () { return runAnalysisLocal(analysisId); });
        return;
      }
    }
    var adminRuns = [
      ["corecteaza partitura", correctScoreProfileLocal,
        ["Verific căsuțele și regulile",
         isStudent ? "Îți arăt ce aș corecta" : "Corectez în cod, instant",
         "Raportez cu citări"]],
      ["corecteaza textul", correctTextProfileLocal,
        ["Verific silabele și ortografia",
         isStudent ? "Îți arăt ce aș corecta" : "Corectez în cod, instant",
         "Raportez cu surse"]],
      ["aplica corectia martiriilor", applyMartyriaeLocal,
        ["Citesc corecția propusă", "Aplic martiriile confirmate",
         "Verific din nou martiriile"]],
      ["corecteaza martiriile", applyMartyriaeLocal,
        ["Citesc corecția propusă", "Aplic martiriile confirmate",
         "Verific din nou martiriile"]],
      ["verifica martiriile", verifyMartyriaeLocal,
        ["Calculez sunetele din intervale",
         "Compar cu ihosul din Theoreticon", "Raportez fiecare martirie"]],
      ["verifica martiria", verifyMartyriaeLocal,
        ["Calculez sunetele din intervale",
         "Compar cu ihosul din Theoreticon", "Raportez fiecare martirie"]]
    ];
    for (var ai = 0; ai < adminRuns.length; ai += 1) {
      if (plainQuestion.indexOf(adminRuns[ai][0]) >= 0) {
        adminAction(question, adminRuns[ai][2], adminRuns[ai][1]);
        return;
      }
    }
    data.localChat.push({ role: "user",
      content: question + (chatImageName ? "\\n[" + chatImageName + "]" : "") });
    recordLearning("cerere_chat",
      "Cerere in chatul AI local: " + question.slice(0, 220),
      { message: question, local: true, withImage: !!chatImageBase64,
        profile: profile },
      selection);
    save(); renderChat();
    askModelLocal(question, profile, false);
  }
  document.getElementById("chatSend").addEventListener("click", send);
  document.getElementById("chatInput").addEventListener("keydown", function (ev) {
    if (ev.key === "Enter") send();
  });
  checkEngine();
}

// Intrebarea catre modelul local, in streaming: procentul creste cu
// tokenii primiti, raspunsul se scrie treptat in bula. Context mic
// (doar selectia + regulile relevante), raspuns scurt implicit, modelul
// ramane incarcat intre cereri (cache de prompt). Timeout lung pentru
// procesor (Qwen 4B pe Intel Iris Xe), fara abort prematur; o
// reincercare automata la esec; eroarea, simpla, in romana.
function askModelLocal(question, profile, isRetry) {
  var started = Date.now();
  checkEngine().then(function (status) {
    if (status.state !== "ok") {
      data.localChat.push({ role: "system",
        content: status.state === "loading"
          ? "Motorul AI inclus pornește și modelul se încarcă. Așteaptă " +
            "puțin și încearcă din nou — starea din chat se actualizează " +
            "singură. Între timp, butoanele deterministe (justify, " +
            "așezare, martirii) merg instant, fără model."
          : "Modelul local e neconectat. Dă dublu-click pe " +
            "DESCHIDE-KRATIMA.bat din folderul Kratima-Workspace (un " +
            "singur clic: editorul se deschide și motorul pornește " +
            "singur; prima dată descarcă modelul, cu bară de progres), " +
            "apoi încearcă din nou. Nu ai nimic de instalat separat." });
      save(); renderChat();
      return;
    }
    var logEl = document.getElementById("chatLog");
    var bubble = null;
    var progressEl = null;
    if (logEl) {
      bubble = document.createElement("div");
      bubble.className = "chatmsg assistant";
      bubble.innerHTML = '<span class="typing-dots" aria-hidden="true">' +
        "<span></span><span></span><span></span></span> " +
        (isRetry ? "Reîncerc o dată" : "Citesc selecția și regulile") +
        "… <strong>2%</strong>" +
        '<div class="progress-track"><div class="progress-fill" ' +
        'style="width:2%"></div></div>';
      logEl.appendChild(bubble);
      logEl.scrollTop = logEl.scrollHeight;
    }
    var history = data.localChat.slice(-8)
      .filter(function (message) {
        return message.role === "user" || message.role === "assistant";
      })
      .map(function (message) {
        return { role: message.role, content: message.content };
      });
    var userText = question + "\\n\\n" + chatContextLocal(question);
    var userMessage = chatImageBase64
      ? { role: "user", content: [
          { type: "text", text: userText },
          { type: "image_url", image_url: { url: "data:" + chatImageMime +
            ";base64," + chatImageBase64 } } ] }
      : { role: "user", content: userText };
    var profileText = profile === "student"
      ? "Profilul tau in Kratima: STUDENT, fidel Theoreticon Mega. " +
        "Invati de la Stefan: nu aplici singur nicio corectie, verifici " +
        "si explici pedagogic ce ai schimba si de ce, cu citarea regulii " +
        "si a paginii si cu figurina potrivita din toolbar cand ajuta, " +
        "intrebi si astepti confirmarea lui. Corectiile lui Stefan sunt " +
        "lectii pentru tine. "
      : "Profilul tau in Kratima: ADMINISTRATOR al partiturii, fidel " +
        "Theoreticon Mega. Corectezi partitura si textul si verifici " +
        "martiriile strict, cu raport si citare; nesigurul il propui, " +
        "martiriile le corectezi doar cu confirmarea lui Stefan. " +
        "Permisiunile curente: partitura " +
        (adminPermsLocal().canCorrectScore !== false
          ? "poate corecta" : "doar propune") + ", textul " +
        (adminPermsLocal().canCorrectText !== false
          ? "poate corecta" : "doar propune") + ", martiriile " +
        (adminPermsLocal().strictMartyriae !== false
          ? "verificare stricta" : "verificare obisnuita") + ". ";
    var messages = [{
      role: "system",
      content: profileText +
        "Esti asistentul psaltic local al lui Stefan (Stefan Psaltul, " +
        "Ergasterionul Theoskepasti), in Kratima, rulat pe calculatorul " +
        "lui de motorul inclus llama.cpp (Qwen3-VL). Raspunzi in romana, " +
        "scurt si concret (2-5 randuri, detaliat doar la cerere), cu " +
        "terminologie psaltica corecta. Tii cont de semnul selectat, de " +
        "profilul invatat, de preseturi si de regulile normative din " +
        "context, citate cu id si pagina. Asezarea: gorgonul deasupra " +
        "(la oligonul fara sprijin dedesubt poate sta sub), klasma in " +
        "partea ei, fiecare element in casuta lui, standard −0,75 mm intre " +
        "casute, justify pe randurile complete. Actiunile deterministe " +
        "(justify, asezare conform corpusului, corectarea partiturii/" +
        "textului, verificarea martiriilor) se executa instant in cod " +
        "prin butoanele din chat sau cerute in scris; tu doar explici, " +
        "nu pretinde ca ai aplicat o schimbare. Pentru diortosire " +
        "folosesti glosarul si memoria de fraze, in stilul Evanghelismos. " +
        "Increderea mica = de verificat psaltic, niciodata inventat. " +
        "Adaptarea ta se face pe preseturi/reguli confirmate; nu iti " +
        "rescrie codul singur."
    }].concat(history.slice(0, -1)).concat([userMessage]);
    var answer = "";
    var tokens = 0;
    function showStreaming() {
      if (!bubble) return;
      var seconds = Math.round((Date.now() - started) / 1000);
      var percent = answer
        ? Math.min(92, Math.round(100 * tokens / (tokens + 60)))
        : Math.min(45, 2 + seconds);
      var label = answer ? "Scriu răspunsul" : "Modelul gândește pe procesor";
      bubble.innerHTML = esc(answer) +
        (answer ? "\\n" : "") +
        '<span class="typing-dots" aria-hidden="true"><span></span>' +
        "<span></span><span></span></span> " + label + " (" + seconds +
        "s)… <strong>" + percent + '%</strong>' +
        '<div class="progress-track"><div class="progress-fill" ' +
        'style="width:' + percent + '%"></div></div>';
      if (logEl) logEl.scrollTop = logEl.scrollHeight;
    }
    var tick = setInterval(showStreaming, 1000);
    function finish(ok, errorText) {
      clearInterval(tick);
      if (ok) {
        var seconds = Math.round((Date.now() - started) / 1000);
        data.localChat.push({ role: "assistant",
          content: (answer || "(răspuns gol de la model)") });
        chatImageBase64 = ""; chatImageName = "";
        save(); renderChat();
        var log2 = document.getElementById("chatLog");
        if (log2) {
          var done = document.createElement("div");
          done.className = "chatmsg assistant";
          done.innerHTML = progressBubbleHtml(100,
            "Gata · " + seconds + "s");
          log2.appendChild(done);
          log2.scrollTop = log2.scrollHeight;
          setTimeout(function () { done.remove(); }, 1400);
        }
        return;
      }
      if (!isRetry) {
        if (bubble) bubble.remove();
        askModelLocal(question, profile, true);
        return;
      }
      data.localChat.push({ role: "system",
        content: "Modelul local nu a răspuns la timp. " + errorText +
          " Editorul și butoanele deterministe (justify, așezare, " +
          "martirii) merg în continuare instant. Dacă motorul e oprit, " +
          "dă dublu-click pe DESCHIDE-KRATIMA.bat — pornește singur." });
      save(); renderChat();
    }
    // 30 de minute: pe procesor, prima generare poate dura mult; nu
    // intrerupem prematur. Streamingul arata progresul intre timp.
    engineFetch("/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: chatModel || "qwen3-vl",
        stream: true, temperature: 0.6, max_tokens: 700,
        cache_prompt: true, messages: messages })
    }, 1800000).then(function (response) {
      if (!response.ok) throw new Error("http " + response.status);
      if (!response.body || !response.body.getReader) {
        return response.json().then(function (payload) {
          var choice = payload.choices && payload.choices[0];
          answer = choice && choice.message && choice.message.content
            ? choice.message.content : "";
          tokens = answer.length;
          finish(true);
        });
      }
      var reader = response.body.getReader();
      var decoder = new TextDecoder();
      var buffer = "";
      function pump() {
        return reader.read().then(function (chunk) {
          if (chunk.done) { finish(true); return; }
          buffer += decoder.decode(chunk.value, { stream: true });
          var lines = buffer.split("\\n");
          buffer = lines.pop() || "";
          lines.forEach(function (line) {
            var trimmed = line.trim();
            if (trimmed.indexOf("data:") !== 0) return;
            var payloadText = trimmed.slice(5).trim();
            if (!payloadText || payloadText === "[DONE]") return;
            try {
              var payload = JSON.parse(payloadText);
              var choice = payload.choices && payload.choices[0];
              var delta = choice && (choice.delta || choice.message);
              if (delta && delta.content) {
                answer += delta.content;
                tokens += 1;
                showStreaming();
              }
            } catch (e) { /* fragment incomplet, vine in urmatorul */ }
          });
          return pump();
        });
      }
      return pump();
    }).catch(function () {
      finish(false,
        "Am reîncercat o dată automat, fără răspuns complet.");
    });
  });
}

function renderGlossary() {
  var box = document.getElementById("tab-glosar");
  var query = (box.getAttribute("data-query") || "").toLowerCase();
  var entries = data.glossary.filter(function (e) {
    return !query || e.greek.toLowerCase().indexOf(query) >= 0 ||
      e.romanian.toLowerCase().indexOf(query) >= 0;
  });
  var html = '<input type="text" id="glossSearch" placeholder="Caută în glosar…" ' +
    'value="' + esc(box.getAttribute("data-query") || "") + '" style="width:100%">';
  html += "<h2>" + entries.length + " intrări</h2>";
  entries.forEach(function (e) {
    var i = data.glossary.indexOf(e);
    html += '<div class="entry"><button type="button" data-del-gloss="' + i +
      '" aria-label="Șterge intrarea">×</button><span class="font-greek">' +
      esc(e.greek) + "</span> = " + esc(e.romanian) +
      (e.category ? ' <span style="color:var(--dim)">(' + esc(e.category) +
      ")</span>" : "") + "</div>";
  });
  html += "<h2>Intrare nouă</h2>" +
    '<label>Greacă</label><input type="text" id="glossGreek">' +
    '<label>Română</label><input type="text" id="glossRomanian">' +
    '<label>Categorie</label><input type="text" id="glossCategory">' +
    '<div class="row"><button type="button" id="glossAdd">Adaugă în glosar</button></div>';
  box.innerHTML = html;
  document.getElementById("glossSearch").addEventListener("input", function (ev) {
    box.setAttribute("data-query", ev.target.value);
    renderGlossary();
    var input = document.getElementById("glossSearch");
    input.focus(); input.setSelectionRange(input.value.length, input.value.length);
  });
  box.querySelectorAll("[data-del-gloss]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      data.glossary.splice(Number(btn.getAttribute("data-del-gloss")), 1);
      save(); renderGlossary(); renderDocSelect();
    });
  });
  document.getElementById("glossAdd").addEventListener("click", function () {
    var greek = document.getElementById("glossGreek").value.trim();
    var romanian = document.getElementById("glossRomanian").value.trim();
    if (!greek || !romanian) return;
    data.glossary.push({ id: 0, greek: greek, romanian: romanian,
      category: document.getElementById("glossCategory").value.trim(),
      source: "workspace local", notes: "" });
    save(); renderGlossary(); renderDocSelect();
  });
}
function renderPhrases() {
  var box = document.getElementById("tab-fraze");
  var html = "<h2>" + data.phrases.length + " fraze greacă–română</h2>";
  data.phrases.forEach(function (p, i) {
    html += '<div class="entry"><button type="button" data-del-phrase="' + i +
      '" aria-label="Șterge fraza">×</button><span class="font-greek">' +
      esc(p.greek) + "</span><br>" + esc(p.romanian) +
      (p.source ? '<br><span style="color:var(--dim);font-size:12px">' +
      esc(p.source) + "</span>" : "") + "</div>";
  });
  html += "<h2>Frază nouă</h2>" +
    '<label>Greacă</label><input type="text" id="phraseGreek">' +
    '<label>Română</label><input type="text" id="phraseRomanian">' +
    '<div class="row"><button type="button" id="phraseAdd">Adaugă fraza</button></div>';
  box.innerHTML = html;
  box.querySelectorAll("[data-del-phrase]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      data.phrases.splice(Number(btn.getAttribute("data-del-phrase")), 1);
      save(); renderPhrases(); renderDocSelect();
    });
  });
  document.getElementById("phraseAdd").addEventListener("click", function () {
    var greek = document.getElementById("phraseGreek").value.trim();
    var romanian = document.getElementById("phraseRomanian").value.trim();
    if (!greek || !romanian) return;
    data.phrases.push({ id: 0, greek: greek, romanian: romanian,
      source: "workspace local" });
    save(); renderPhrases(); renderDocSelect();
  });
}
function renderCorpus() {
  var box = document.getElementById("tab-corpus");
  var html = "<h2>Corpusul tău (" + data.corpus.length + " surse)</h2>";
  data.corpus.forEach(function (c) {
    html += '<div class="entry"><strong>' + esc(c.title) + "</strong>" +
      (c.composer ? " — " + esc(c.composer) : "") +
      (c.mode ? ", " + esc(c.mode) : "") +
      (c.pages ? ", " + c.pages + " pag." : "") +
      (c.language ? ", " + esc(c.language) : "") +
      (c.filename ? '<br><span style="color:var(--dim);font-size:12px">' +
      esc(c.filename) + "</span>" : "") +
      (c.note ? "<br>" + esc(c.note) : "") + "</div>";
  });
  box.innerHTML = html;
}
function workspaceExportObject() {
  save();
  return { format: "psaltic-workspace", version: 1,
    exportedAt: new Date().toISOString(),
    documents: data.documents.map(function (d) {
      var copy = {}; Object.keys(d).forEach(function (k) {
        if (k !== "elements") copy[k] = d[k]; });
      return copy;
    }),
    glossary: data.glossary, phrases: data.phrases,
    corpus: data.corpus, corrections: data.corrections || [],
    learningEvents: data.learningEvents || [],
    placementPresets: data.placementPresets || [],
    learningProfile: data.learningProfile || null,
    pipeline: data.pipeline || null,
    learningDataset: data.learningDataset || [],
    localRules: data.localRules || [],
    modelProfile: data.modelProfile || "administrator",
    evolution: data.evolution || null };
}
function exportDataJson() {
  download("date.json", JSON.stringify(workspaceExportObject(), null, 2));
}

// ---- Pipeline local: invatare etichetata, evaluare, versiuni ----
// Lucrul principal e local; actualizarile intra prin pipeline din
// workspace (ACTUALIZEAZA-KRATIMA.bat). Aici, in editor: versiunea si
// istoricul, evaluarea obiectiva cu cifre, confirmarea exemplelor de
// invatare, marcarea setului-test, pachetul de actualizare pentru
// web/GitHub (doar la cererea lui Stefan) si revenirea.
function pipelineVersion() {
  return data.pipeline && data.pipeline.version ? data.pipeline.version : 1;
}
function addLabeledExample(kind, summary, beforeJson, afterJson) {
  if (!Array.isArray(data.learningDataset)) data.learningDataset = [];
  var example = {
    id: uid("exemplu"), at: new Date().toISOString(), kind: kind,
    summary: summary, documentTitle: doc() ? doc().title : "",
    sourceLabel: doc() ? (doc().sourceLabel || "") : "",
    beforeElementsJson: beforeJson || "",
    afterElementsJson: afterJson || JSON.stringify(doc() ? doc().elements : []),
    confirmedBy: "Stefan"
  };
  data.learningDataset.push(example);
  return example;
}
function slugLocal(title) {
  var slug = String(title || "partitura").normalize("NFD")
    .replace(/[\\u0300-\\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return slug || "partitura";
}
function percentOf(ok, total) {
  return total > 0 ? Math.round((ok / total) * 1000) / 10 : null;
}
function normSyllable(text) {
  return String(text || "").normalize("NFC").trim().toLowerCase();
}
// Evaluare obiectiva: comparatie element cu element intre setul-test
// verificat de Stefan si predictia sistemului (transcrierea modelului
// sau propunerea pipeline). Fara predictie: conformitate cu regulile
// (semne cunoscute, martirii complete, silabe aliniate) — metoda se
// spune explicit in raport, cifrele nu se amesteca tacut.
function evaluateCounts(verified, predicted) {
  var counts = { neumeOk: 0, neumeTotal: 0, martyriaOk: 0,
    martyriaTotal: 0, syllableOk: 0, syllableTotal: 0,
    method: predicted ? "transcriere comparată cu setul-test" :
      "conformitate cu regulile (fără predicție)" };
  var vNotes = verified.filter(function (el) { return el.type === "note"; });
  var vMartyriae = verified.filter(function (el) {
    return el.type === "martyria" || el.type === "modekey";
  });
  if (predicted) {
    var pNotes = predicted.filter(function (el) { return el.type === "note"; });
    var pMartyriae = predicted.filter(function (el) {
      return el.type === "martyria" || el.type === "modekey";
    });
    counts.neumeTotal = Math.max(vNotes.length, pNotes.length);
    vNotes.forEach(function (el, i) {
      if (pNotes[i] && pNotes[i].q === el.q) counts.neumeOk += 1;
      if (el.lyrics && el.lyrics.trim()) {
        counts.syllableTotal += 1;
        if (pNotes[i] &&
            normSyllable(pNotes[i].lyrics) === normSyllable(el.lyrics))
          counts.syllableOk += 1;
      }
    });
    counts.martyriaTotal = Math.max(vMartyriae.length, pMartyriae.length);
    vMartyriae.forEach(function (el, i) {
      if (pMartyriae[i] && (pMartyriae[i].note || "Pa") === (el.note || "Pa"))
        counts.martyriaOk += 1;
    });
  } else {
    vNotes.forEach(function (el) {
      counts.neumeTotal += 1;
      if (el.q && G.GLYPH[el.q] && !el.uncertain) counts.neumeOk += 1;
      counts.syllableTotal += 1;
      if ((el.lyrics && el.lyrics.trim()) || el.melisma)
        counts.syllableOk += 1;
    });
    vMartyriae.forEach(function (el) {
      counts.martyriaTotal += 1;
      if (el.note && el.rootSign) counts.martyriaOk += 1;
    });
  }
  return counts;
}
function evaluationFromCounts(counts, testItems) {
  return {
    at: new Date().toISOString(), version: pipelineVersion(),
    neumePercent: percentOf(counts.neumeOk, counts.neumeTotal),
    martyriaPercent: percentOf(counts.martyriaOk, counts.martyriaTotal),
    syllablePercent: percentOf(counts.syllableOk, counts.syllableTotal),
    testItems: testItems, method: counts.method,
    blocked: false, reason: ""
  };
}
function fmtPercent(value) {
  return value == null ? "nemăsurat" :
    String(value).replace(".", ",") + "%";
}
function snapshotBeforeUpdate(label) {
  if (!data.pipeline) normalize(data);
  var cleanDocs = data.documents.map(function (d) {
    var copy = {}; Object.keys(d).forEach(function (k) {
      if (k !== "elements") copy[k] = d[k]; });
    copy.elementsJson = JSON.stringify(d.elements || []);
    return copy;
  });
  data.pipeline.snapshots.push({
    version: pipelineVersion(), at: new Date().toISOString(),
    label: label, glossary: data.glossary, phrases: data.phrases,
    placementPresets: data.placementPresets || [], documents: cleanDocs
  });
  while (data.pipeline.snapshots.length > 3) data.pipeline.snapshots.shift();
}
function rollbackLocal() {
  var snapshots = (data.pipeline && data.pipeline.snapshots) || [];
  var snap = snapshots[snapshots.length - 1];
  if (!snap) {
    return "Nu am o versiune anterioară salvată în editor. " +
      "Revenirea din fișiere se face cu REVENIRE-KRATIMA.bat, " +
      "din folderul Kratima-Workspace.";
  }
  snapshots.pop();
  data.glossary = snap.glossary || data.glossary;
  data.phrases = snap.phrases || data.phrases;
  data.placementPresets = snap.placementPresets || data.placementPresets;
  if (Array.isArray(snap.documents) && snap.documents.length) {
    data.documents = snap.documents;
    normalize(data);
  }
  data.pipeline.version = snap.version;
  data.pipeline.history.push({ version: snap.version,
    at: new Date().toISOString(),
    summary: "Revenire la versiunea " + snap.version +
      " (din editor, la cererea lui Stefan)", evaluation: null });
  recordLearning("revenire_versiune",
    "Revenire la versiunea " + snap.version + " (pipeline local)",
    { version: snap.version }, null);
  docIndex = 0; selection = null;
  save(); renderAll();
  return "Am revenit la versiunea " + snap.version + ".";
}
var updatesMessage = "";
function renderUpdates() {
  var box = document.getElementById("tab-actualizari");
  if (!box) return;
  var pipeline = data.pipeline || { version: 1, history: [] };
  var evaluation = pipeline.lastEvaluation;
  var datasetCount = (data.learningDataset || []).length;
  var html = "<h2>Actualizări — pipeline local din workspace</h2>" +
    "<p><strong>Versiunea curentă: " + pipelineVersion() + "</strong>" +
    (pipeline.updatedAt ? " · actualizată " +
      esc(String(pipeline.updatedAt).slice(0, 10)) : "") + "</p>" +
    "<p>Lucrul principal e local. Pune documentele noi în " +
    "<strong>documente-noi/</strong>, dă dublu-click pe " +
    "<strong>ACTUALIZEAZA-KRATIMA.bat</strong>, verifică propunerile " +
    "aici ca documente „de verificat”, iar corecțiile confirmate " +
    "intră în <strong>invatare/</strong> ca exemple etichetate. " +
    "Evaluarea pe <strong>test/</strong> scrie raportul în " +
    "<strong>rapoarte/</strong>; dacă scade, actualizarea nu se " +
    "aplică. Nimic nu pleacă automat spre web/GitHub.</p>";
  if (evaluation) {
    html += "<p><strong>Ultima evaluare obiectivă</strong> (" +
      esc(String(evaluation.at || "").slice(0, 10)) + ", " +
      evaluation.testItems + " documente-test, " +
      esc(evaluation.method || "") + "):<br>neume corecte " +
      fmtPercent(evaluation.neumePercent) + " · martirii corecte " +
      fmtPercent(evaluation.martyriaPercent) + " · silabe aliniate " +
      fmtPercent(evaluation.syllablePercent) +
      (evaluation.blocked ? "<br><strong>Actualizarea a fost " +
        "blocată:</strong> " + esc(evaluation.reason || "") : "") +
      "</p>";
  } else {
    html += "<p>Încă fără evaluare măsurată. Creează setul-test: " +
      "deschide o partitură verificată de tine și apasă „Marchează " +
      "ca test verificat”, apoi salvează fișierul în folderul " +
      "<strong>test/</strong>. Setul-test rămâne neatins la învățare.</p>";
  }
  html += "<p>Setul de date etichetat: <strong>" + datasetCount +
    "</strong> exemple (document → căsuțe corecte → corecții " +
    "confirmate). Istoricul de învățare: " +
    (data.learningEvents || []).length + " evenimente.</p>";
  if (updatesMessage) {
    html += '<p class="notice" style="margin:8px 0">' +
      esc(updatesMessage) + "</p>";
  }
  html += '<div class="row">' +
    '<button type="button" id="updExampleBtn">Confirmă documentul ' +
    "curent ca exemplu de învățare</button>" +
    '<button type="button" id="updTestBtn">Marchează ca test ' +
    "verificat</button>" +
    '<button type="button" id="updEvalBtn">Rulează evaluarea pe ' +
    "fișiere-test</button>" +
    '<input id="updEvalFiles" type="file" accept=".json" multiple hidden>' +
    '<button type="button" id="updProposalBtn">Importă propunere ' +
    "din pipeline</button>" +
    '<input id="updProposalFile" type="file" accept=".json" hidden>' +
    '<button type="button" id="updPackageBtn">Exportă pachet de ' +
    "actualizare (web/GitHub)</button>" +
    '<button type="button" id="updImportBtn">Importă pachet de ' +
    "actualizare</button>" +
    '<input id="updImportFile" type="file" accept=".json" hidden>' +
    '<button type="button" id="updRollbackBtn">Revino la versiunea ' +
    "anterioară</button></div>";
  html += "<h2>Istoricul actualizărilor</h2>";
  var history = (pipeline.history || []).slice().reverse();
  if (!history.length) {
    html += "<p>Încă nicio actualizare prin pipeline. Prima rulare: " +
      "ACTUALIZEAZA-KRATIMA.bat din folderul Kratima-Workspace.</p>";
  }
  history.slice(0, 12).forEach(function (entry) {
    html += '<div class="entry"><strong>v' + entry.version +
      "</strong> · " + esc(String(entry.at || "").slice(0, 10)) +
      (entry.blocked ? " · <strong>blocată</strong>" : "") + "<br>" +
      esc(entry.summary || "");
    if (entry.evaluation) {
      html += "<br>neume " + fmtPercent(entry.evaluation.neumePercent) +
        " · martirii " + fmtPercent(entry.evaluation.martyriaPercent) +
        " · silabe " + fmtPercent(entry.evaluation.syllablePercent) +
        " (" + entry.evaluation.testItems + " test)";
    }
    html += "</div>";
  });
  html += "<p style=\\"color:var(--dim);font-size:12px\\">Fișierele " +
    "editabile din actualizari/ (glosar.json, fraze.json, " +
    "preseturi.json, reguli-locale.json) sunt preluate la pornire de " +
    "DESCHIDE-KRATIMA.bat, fără reinstalare. Revenirea din fișiere: " +
    "REVENIRE-KRATIMA.bat.</p>";
  box.innerHTML = html;
  document.getElementById("updExampleBtn").addEventListener("click",
    function () {
      var example = addLabeledExample("document_confirmat",
        "Document confirmat de Stefan ca exemplu etichetat: " +
          doc().title, "", JSON.stringify(doc().elements));
      recordLearning("exemplu_etichetat",
        "Exemplu etichetat confirmat: " + doc().title,
        { exampleId: example.id }, selection);
      download(slugLocal(doc().title) + ".exemplu.json",
        JSON.stringify({ format: "kratima-exemplu-etichetat",
          example: example }, null, 2));
      updatesMessage = "Exemplul etichetat e salvat în editor și " +
        "descărcat ca fișier: pune-l în folderul invatare/, ca " +
        "pipeline-ul să-l preia în setul de date. Corecțiile " +
        "confirmate ale administratorului intră automat aici.";
      save(); renderUpdates();
    });
  document.getElementById("updTestBtn").addEventListener("click",
    function () {
      download(slugLocal(doc().title) + ".test.json",
        JSON.stringify({ format: "kratima-test-verificat",
          title: doc().title, author: doc().author || "",
          mode: doc().mode || "", verifiedBy: "Stefan",
          verifiedAt: new Date().toISOString(),
          note: "Set-test: neatins la invatare; doar masurare.",
          elements: doc().elements }, null, 2));
      updatesMessage = "Fișierul-test s-a descărcat: salvează-l în " +
        "folderul test/. Nu intra la învățare; pe el se măsoară " +
        "obiectiv fiecare actualizare (neume %, martirii %, silabe %).";
      renderUpdates();
    });
  document.getElementById("updEvalBtn").addEventListener("click",
    function () { document.getElementById("updEvalFiles").click(); });
  document.getElementById("updEvalFiles").addEventListener("change",
    function (ev) {
      var files = Array.prototype.slice.call(ev.target.files || []);
      if (!files.length) return;
      Promise.all(files.map(function (file) {
        return file.text().then(function (text) {
          return JSON.parse(text);
        }).catch(function () { return null; });
      })).then(function (items) {
        var total = { neumeOk: 0, neumeTotal: 0, martyriaOk: 0,
          martyriaTotal: 0, syllableOk: 0, syllableTotal: 0,
          method: "" };
        var used = 0;
        items.forEach(function (item) {
          if (!item) return;
          var verified = item.elements ||
            (item.document && item.document.elements) || null;
          if (!verified && item.elementsJson) {
            try { verified = JSON.parse(item.elementsJson); }
            catch (e) { verified = null; }
          }
          if (!Array.isArray(verified)) return;
          var predicted = item.predictionElements || null;
          var counts = evaluateCounts(verified, predicted);
          total.neumeOk += counts.neumeOk;
          total.neumeTotal += counts.neumeTotal;
          total.martyriaOk += counts.martyriaOk;
          total.martyriaTotal += counts.martyriaTotal;
          total.syllableOk += counts.syllableOk;
          total.syllableTotal += counts.syllableTotal;
          total.method = counts.method;
          used += 1;
        });
        if (!used) {
          updatesMessage = "Nu am găsit fișiere-test valide " +
            "(.test.json din folderul test/).";
          renderUpdates();
          return;
        }
        var evaluation = evaluationFromCounts(total, used);
        var previous = data.pipeline.lastEvaluation;
        if (previous && !previous.blocked &&
            ((evaluation.neumePercent != null &&
              previous.neumePercent != null &&
              evaluation.neumePercent < previous.neumePercent - 0.5) ||
             (evaluation.martyriaPercent != null &&
              previous.martyriaPercent != null &&
              evaluation.martyriaPercent < previous.martyriaPercent - 0.5) ||
             (evaluation.syllablePercent != null &&
              previous.syllablePercent != null &&
              evaluation.syllablePercent < previous.syllablePercent - 0.5))) {
          evaluation.blocked = true;
          evaluation.reason = "evaluarea a scăzut față de versiunea " +
            previous.version + "; actualizarea nu se aplică";
        }
        data.pipeline.lastEvaluation = evaluation;
        recordLearning("evaluare_obiectiva",
          "Evaluare obiectiva pe " + used + " documente-test: neume " +
            fmtPercent(evaluation.neumePercent) + ", martirii " +
            fmtPercent(evaluation.martyriaPercent) + ", silabe " +
            fmtPercent(evaluation.syllablePercent) +
            (evaluation.blocked ? " — BLOCARE: " + evaluation.reason : ""),
          evaluation, null);
        updatesMessage = "Evaluare pe " + used + " documente-test (" +
          evaluation.method + "): neume corecte " +
          fmtPercent(evaluation.neumePercent) + ", martirii corecte " +
          fmtPercent(evaluation.martyriaPercent) +
          ", silabe aliniate " + fmtPercent(evaluation.syllablePercent) +
          (evaluation.blocked ? ". " + evaluation.reason + "." : ".");
        save(); renderUpdates();
      });
    });
  document.getElementById("updProposalBtn").addEventListener("click",
    function () { document.getElementById("updProposalFile").click(); });
  document.getElementById("updProposalFile").addEventListener("change",
    function (ev) {
      var file = ev.target.files[0];
      if (!file) return;
      file.text().then(function (text) {
        var parsed = JSON.parse(text);
        var proposalDoc = parsed.document || parsed;
        var elements = proposalDoc.elements || null;
        if (!elements && proposalDoc.elementsJson) {
          elements = JSON.parse(proposalDoc.elementsJson);
        }
        if (!Array.isArray(elements)) throw new Error("format");
        data.documents.unshift({
          id: 0, title: proposalDoc.title || file.name,
          author: proposalDoc.author || "", mode: proposalDoc.mode || "",
          language: proposalDoc.language || "ro", status: "draft",
          sourceLabel: "propunere pipeline — de verificat",
          elementsJson: JSON.stringify(elements), pageSetupJson: "{}",
          updatedAt: new Date().toISOString(), elements: elements
        });
        docIndex = 0; selection = null;
        updatesMessage = "Propunerea din pipeline e deschisă ca " +
          "document de verificat. Corecteaz-o, apoi confirm-o ca " +
          "exemplu de învățare din tabul Actualizări.";
        save(); renderAll();
      }).catch(function () {
        updatesMessage = "Fișierul nu este o propunere validă din " +
          "pipeline (actualizari/propuneri/*.propunere.json).";
        renderUpdates();
      });
    });
  document.getElementById("updPackageBtn").addEventListener("click",
    function () {
      download("pachet-actualizare-v" + pipelineVersion() + ".json",
        JSON.stringify({ format: "kratima-pachet-actualizare",
          version: pipelineVersion(),
          exportedAt: new Date().toISOString(),
          evaluation: data.pipeline.lastEvaluation || null,
          history: data.pipeline.history || [],
          note: "Pachet generat din workspace, la cererea lui " +
            "Stefan, pentru sincronizare web/GitHub. Nimic nu pleaca " +
            "automat de pe PC.",
          data: workspaceExportObject() }, null, 2));
      updatesMessage = "Pachetul de actualizare v" + pipelineVersion() +
        " s-a descărcat. Îl poți importa în web sau urca pe GitHub " +
        "când vrei tu; nimic nu s-a trimis automat.";
      renderUpdates();
    });
  document.getElementById("updImportBtn").addEventListener("click",
    function () { document.getElementById("updImportFile").click(); });
  document.getElementById("updImportFile").addEventListener("change",
    function (ev) {
      var file = ev.target.files[0];
      if (!file) return;
      file.text().then(function (text) {
        var parsed = JSON.parse(text);
        var incoming = parsed.data || parsed;
        if (!incoming || !Array.isArray(incoming.documents))
          throw new Error("format");
        snapshotBeforeUpdate("înainte de importul pachetului " +
          file.name);
        var keepPipeline = data.pipeline;
        var keepChat = data.localChat;
        data = normalize(incoming);
        if (parsed.format === "kratima-pachet-actualizare") {
          data.pipeline.version = parsed.version || pipelineVersion();
          data.pipeline.history = parsed.history || data.pipeline.history;
          data.pipeline.lastEvaluation = parsed.evaluation ||
            data.pipeline.lastEvaluation;
        }
        data.pipeline.snapshots = keepPipeline.snapshots || [];
        data.localChat = keepChat || [];
        docIndex = 0; selection = null; fromLocal = true;
        updatesMessage = "Pachetul de actualizare e aplicat: " +
          "versiunea " + pipelineVersion() + ". Revenirea la " +
          "versiunea anterioară rămâne în tabul Actualizări.";
        save(); renderAll();
      }).catch(function () {
        updatesMessage = "Fișierul nu este un pachet de actualizare " +
          "valid (pachet-actualizare-v<versiune>.json sau date.json).";
        renderUpdates();
      });
    });
  document.getElementById("updRollbackBtn").addEventListener("click",
    function () {
      updatesMessage = rollbackLocal();
      renderUpdates();
    });
}
function exportByzx() {
  var d = doc();
  var staff = [{ id: 1, elementType: "TextBox", alignment: "center",
    content: d.title, fontSize: 22, lineBreak: true }];
  if (d.author) staff.push({ id: 2, elementType: "TextBox", alignment: "center",
    content: d.author, fontSize: 16, lineBreak: true });
  var gorgonMap = { DiArgon: "Hemiolion", TriArgon: "Diargon" };
  var timeMap = { Apli: "Hapli" };
  var vocalMap = { Omalon: "Homalon", OmalonConnecting: "HomalonConnecting",
    Yfen_Top: "YfenAbove", Yfen_Bottom: "YfenBelow" };
  d.elements.forEach(function (el, index) {
    var base = {};
    // Capete doar inaintea majusculei decorative (ca in web).
    var nextEl = d.elements[index + 1];
    if (el.lineBreak && ((nextEl && nextEl.type === "dropcap") ||
        el.type === "text" || el.type === "modekey"))
      base.lineBreak = true;
    if (el.offsets && Object.keys(el.offsets).length)
      base.kratimaOffsets = el.offsets;
    if (el.type === "note") {
      base.elementType = "Note";
      // Doar enum-ul Neanes exact la export.
      base.quantitativeNeume = ({
        OligonPlusKentemataBelow: "KentemataPlusOligon",
        OligonPlusKentimaPlusHypsiliRight:
          "OligonPlusHypsiliPlusKentimaHorizontal",
        OligonPlusKentimaPlusHypsiliMiddle:
          "OligonPlusHypsiliPlusKentimaVertical",
        PetastiPlusKentimaPlusHypsiliRight:
          "PetastiPlusHypsiliPlusKentimaHorizontal",
        PetastiPlusKentimaPlusHypsiliMiddle:
          "PetastiPlusHypsiliPlusKentimaVertical",
        OligonPlusKentimaPlusKentemata: "OligonKentimaMiddleKentimata",
        OligonPlusHypsiliRightPlusKentemata:
          "OligonPlusKentemataPlusHypsiliRight",
        OligonPlusHypsiliLeftPlusKentemata:
          "OligonPlusKentemataPlusHypsiliLeft"
      })[el.q] || el.q || "Ison";
      if (el.lyrics) base.lyrics = el.lyrics;
      if (el.melisma) base.isMelisma = true;
      if (el.hyphen) base.isHyphen = true;
      if (el.acceptsLyrics) base.acceptsLyrics = el.acceptsLyrics;
      if (el.measureNumber) base.measureNumber = el.measureNumber;
      if (el.measureNumberOffsetX != null)
        base.measureNumberOffsetX = el.measureNumberOffsetX;
      if (el.measureNumberOffsetY != null)
        base.measureNumberOffsetY = el.measureNumberOffsetY;
      if (el.ison) base.ison = "Ison." + noteToByzxLocal(el.ison);
      if (el.gorgon) base.gorgonNeume = gorgonMap[el.gorgon] || el.gorgon;
      if (el.time) base.timeNeume = timeMap[el.time] || el.time;
      if (el.fthora) base.fthora = el.fthora.replace(/^Fthora/, "")
        .replace("DiatonicVu", "DiatonicVou").replace("DiatonicDi", "DiatonicThi")
        .replace("HardChromaticDi", "HardChromaticThi")
        .replace("SoftChromaticDi", "SoftChromaticThi")
        .replace("SoftChromaticKe", "SoftChromaticPa")
        .replace(/^Chroa/, "");
      if (el.vocal === "Yfen_Top" || el.vocal === "Yfen_Bottom")
        base.tie = vocalMap[el.vocal];
      else if (el.vocal) base.vocalExpressionNeume = vocalMap[el.vocal] || el.vocal;
      if (el.accidental) {
        var m = el.accidental.match(/^(Diesis|Yfesis)(\\d)(Secondary|Tertiary)?$/);
        base.accidental = m ? (m[1] === "Diesis" ? "Sharp_" + m[2] + "_Left"
          : "Flat_" + m[2] + "_Right") + (m[3] || "") : el.accidental;
      }
      // Semnele secundare/terțiare, câmpurile Neanes exacte.
      var fthoraToByzxLocal = function (v) {
        return v.replace(/^Fthora/, "")
          .replace("DiatonicVu", "DiatonicVou")
          .replace("DiatonicDi", "DiatonicThi")
          .replace("HardChromaticDi", "HardChromaticThi")
          .replace("SoftChromaticDi", "SoftChromaticThi")
          .replace("SoftChromaticKe", "SoftChromaticPa")
          .replace(/^Chroa/, "");
      };
      var accidentalToByzxLocal = function (v) {
        var mm = v.match(/^(Diesis|Yfesis)(\\d)(Secondary|Tertiary)?$/);
        return mm ? (mm[1] === "Diesis" ? "Sharp_" + mm[2] + "_Left"
          : "Flat_" + mm[2] + "_Right") + (mm[3] || "") : v;
      };
      if (el.secondaryGorgon)
        base.secondaryGorgonNeume = gorgonMap[el.secondaryGorgon]
          || el.secondaryGorgon;
      if (el.secondaryFthora)
        base.secondaryFthora = fthoraToByzxLocal(el.secondaryFthora);
      if (el.tertiaryFthora)
        base.tertiaryFthora = fthoraToByzxLocal(el.tertiaryFthora);
      if (el.secondaryAccidental)
        base.secondaryAccidental =
          accidentalToByzxLocal(el.secondaryAccidental);
      if (el.tertiaryAccidental)
        base.tertiaryAccidental =
          accidentalToByzxLocal(el.tertiaryAccidental);
      if (el.secondaryChromaticFthoraNote)
        base.secondaryChromaticFthoraNote =
          noteToByzxLocal(el.secondaryChromaticFthoraNote);
      if (el.tertiaryChromaticFthoraNote)
        base.tertiaryChromaticFthoraNote =
          noteToByzxLocal(el.tertiaryChromaticFthoraNote);
      if (el.secondaryFthoraCarry)
        base.secondaryFthoraCarry =
          fthoraToByzxLocal(el.secondaryFthoraCarry);
      if (el.tertiaryFthoraCarry)
        base.tertiaryFthoraCarry =
          fthoraToByzxLocal(el.tertiaryFthoraCarry);
      [["secondaryGorgonNeumeOffsetX", el.secondaryGorgonOffsetX],
       ["secondaryGorgonNeumeOffsetY", el.secondaryGorgonOffsetY],
       ["secondaryFthoraOffsetX", el.secondaryFthoraOffsetX],
       ["secondaryFthoraOffsetY", el.secondaryFthoraOffsetY],
       ["tertiaryFthoraOffsetX", el.tertiaryFthoraOffsetX],
       ["tertiaryFthoraOffsetY", el.tertiaryFthoraOffsetY],
       ["secondaryAccidentalOffsetX", el.secondaryAccidentalOffsetX],
       ["secondaryAccidentalOffsetY", el.secondaryAccidentalOffsetY],
       ["tertiaryAccidentalOffsetX", el.tertiaryAccidentalOffsetX],
       ["tertiaryAccidentalOffsetY", el.tertiaryAccidentalOffsetY]
      ].forEach(function (pair) {
        if (pair[1] != null) base[pair[0]] = pair[1];
      });
      if (el.vareia) base.vareia = true;
      // Stavrosul e element Cross separat; pleacă drept cantitativă.
      if (el.breath) base.breath = true;
    } else if (el.type === "martyria") {
      base.elementType = "Martyria";
      base.note = noteToByzxLocal(el.note);
      var mRoot = normalizeRootLocal(el.rootSign) || "Alpha";
      base.rootSign = mRoot === "Zo" ? "Varys"
        : mRoot === "ZoLow" ? "VarysLow" : mRoot;
      base.scale = el.scale || "Diatonic";
      if (el.alignRight) base.alignRight = true;
      if (typeof el.auto === "boolean") base.auto = el.auto;
      if (el.martyriaNeume) base.quantitativeNeume = el.martyriaNeume;
      if (el.tempo) base.tempo = el.tempo;
      if (el.tempoLeft) base.tempoLeft = el.tempoLeft;
      if (el.tempoRight) base.tempoRight = el.tempoRight;
      if (el.fthora) base.fthora = el.fthora.replace(/^Fthora/, "")
        .replace("DiatonicVu", "DiatonicVou").replace("DiatonicDi", "DiatonicThi")
        .replace("HardChromaticDi", "HardChromaticThi")
        .replace("SoftChromaticDi", "SoftChromaticThi")
        .replace("SoftChromaticKe", "SoftChromaticPa")
        .replace(/^Chroa/, "");
    } else if (el.type === "dropcap") {
      base.elementType = "DropCap"; base.content = el.content || "";
      base.fontSize = 42;
    } else if (el.type === "modekey") {
      base.elementType = "ModeKey"; base.alignment = "center";
      base.mode = el.variant ? variantModeNumber(el.variant) : 1;
      base.scale = el.scale || "Diatonic";
      base.scaleNote = noteToByzxLocal(el.note);
      var mkRoot = normalizeRootLocal(el.rootSign) || "Alpha";
      base.rootSign = mkRoot === "Zo" ? "Varys"
        : mkRoot === "ZoLow" ? "VarysLow" : mkRoot;
      base.martyria = "ModeSign." +
        (el.martyriaSign || el.rootSign || "Alpha");
      base.note = "ModeSign." + noteToByzxLocal(el.note);
      base.content = el.content || "";
      if (el.variant) base.kratimaModeVariant = el.variant;
    } else if (el.type === "barline") {
      base.elementType = "Barline"; base.barlineType = el.content || "single";
    } else if (el.type === "symbol") {
      base.elementType = "Symbol"; base.symbol = el.content || "";
    } else if (el.type === "pagebreak") {
      var last = staff[staff.length - 1];
      if (last && nextEl && nextEl.type === "dropcap") {
        last.pageBreak = true; last.lineBreak = true;
      }
      return;
    } else {
      base.elementType = "TextBox"; base.alignment = "center";
      base.content = el.content || ""; base.fontSize = 16;
    }
    staff.push(base);
  });
  staff.forEach(function (el, i) { el.id = i + 1; });
  var name = (d.title || "partitura").replace(/[^\\p{L}\\p{N}]+/gu, "-")
    .slice(0, 60) || "partitura";
  download(name + ".byzx", JSON.stringify({ version: "1.1", appVersion: "0.5.61",
    documentProperties: { title: d.title, author: d.author },
    pageSetup: { kratimaCleanSheet: !!pageSetupOf(d).cleanSheet,
      kratimaElementBoxes: pageSetupOf(d).showElementBoxes !== false,
      neumeDefaultSpacing: Math.round((isFinite(Number(pageSetupOf(d).neumeGapMm))
        ? Number(pageSetupOf(d).neumeGapMm) : 2) * (96 / 25.4) * 10) / 10,
      showPageNumbers: true,
      martyriaDefaultColor: "#ED0000" },
    staff: { elements: staff } }, null, 2));
}

// ---- Glasuri, scari cu morii, martirii curate, figurine ----
// Din corpusul normativ Theoreticon Mega: selectorul seteaza scara,
// martiria initiala, isonul si verificarea; variantele cu incredere
// mica/medie sunt marcate de verificat psaltic.
function currentVariant() {
  var mk = null;
  doc().elements.forEach(function (el) {
    if (!mk && el.type === "modekey") mk = el;
  });
  var found = null;
  (G.MODES || []).forEach(function (v) {
    if (mk && v.id === mk.variant) found = v;
  });
  return found || (G.MODES || [])[0];
}
function rootForVariant(variant, note) {
  // Regula Neanes (LayoutService.getRootSign): rădăcina după scară și
  // treapta notei față de Pa, cu octavă. Inițiala rămâne a șablonului.
  if (!variant) return "Alpha";
  var canonical = canonicalNoteLocal(note);
  if (canonical === variant.initialNote) return variant.rootSign;
  var scale = variant.genus === "cromatic tare" ? "HardChromatic"
    : variant.genus === "cromatic moale" ? "SoftChromatic"
    : variant.genus === "enarmonic"
      ? (variant.modeNumber === 7 ? "EnharmonicZo" : "EnharmonicGa")
      : "Diatonic";
  return rootSignForScaleLocal(scale, canonical);
}
function variantModeNumber(id) {
  var map = { "glas1-argos":1, "glas1-gorgon":1, "glas2-soft":2,
    "glas3-nana":3, "glas4-legetos":4, "glas4-agia":4, "glas4-pa":4,
    "plagal1":5, "plagal1-mixt":5, "plagal2-nenano":6, "plagal2-mixt":6,
    "varys-enarmonic":7, "varys-diatonic":7, "plagal4":8 };
  return map[id] || 1;
}
function martyriaGlyphHtml(note, rootSign, size) {
  var rootGlyph = (G.MARTYRIA_ROOT_GLYPH || {})[
    normalizeRootLocal(rootSign)] || "";
  var mp = martyriaPlaceLocal(note, rootGlyph, "");
  return '<span class="stack font-neanes rubric" style="font-size:' + size +
    "px;margin-left:calc(" + size + "px * " + mp.reserves.left.toFixed(3) +
    ");margin-right:calc(" + size + "px * " +
    mp.reserves.right.toFixed(3) + ')">' +
    (isKnownNoteLocal(note)
      ? ((G.MARTYRIA_NOTE_GLYPH || {})[canonicalNoteLocal(note)] || "")
      : esc(note || "?")) +
    '<span class="overlay" style="left:calc(' + size + "px * " +
    mp.root.x.toFixed(3) + ");top:calc(" + size + "px * " +
    mp.root.y.toFixed(3) + ')">' + rootGlyph + "</span></span>";
}
var scaleVariantId = "";
function renderScale() {
  var box = document.getElementById("tab-scara");
  if (!box) return;
  var variant = null;
  (G.MODES || []).forEach(function (v) {
    if (v.id === scaleVariantId) variant = v;
  });
  if (!variant) { variant = currentVariant(); scaleVariantId = variant.id; }
  var max = Math.max.apply(null, variant.moriae);
  var notes = variant.scaleNotes.map(function (note, i) {
    return '<div style="flex:1;text-align:center;min-width:0">' +
      '<div class="font-greek" style="font-weight:bold;font-size:15px;' +
      (i === 0 ? "color:var(--rubric)" : "") + '">' +
      esc(G.NOTE_GREEK[note] || note) + "</div>" +
      '<div style="font-size:10px;color:var(--dim)">' + note + "</div>" +
      (i === 0 ? '<div style="font-size:9px;font-weight:bold;color:var(--rubric)">ison</div>' : "") +
      "</div>";
  }).join("");
  var bars = variant.moriae.map(function (m) {
    return '<div style="flex:1;text-align:center;min-width:0">' +
      '<div style="background:var(--gold);border-radius:2px;height:' +
      Math.round(6 + (m / max) * 26) + 'px;opacity:' + (m <= 3 ? ".45" : ".9") +
      '"></div><div style="font-size:10px;font-weight:bold">' + m + "</div></div>";
  }).join("") + '<div style="flex:1"></div>';
  box.innerHTML =
    "<h2>Glasuri si scari - Theoreticon Mega</h2>" +
    '<label>Varianta de glas</label><select id="modeVariant" ' +
    'aria-label="Varianta de glas">' +
    (G.MODES || []).map(function (v) {
      return '<option value="' + v.id + '"' +
        (v.id === variant.id ? " selected" : "") + ">" + esc(v.label) +
        (v.confidence !== "mare" ? " - de verificat" : "") + "</option>";
    }).join("") + "</select>" +
    '<div style="display:flex;gap:10px;align-items:flex-start;margin-top:10px">' +
    '<div style="background:#fff;border:1px solid var(--border);' +
    'border-radius:8px;padding:6px 10px;text-align:center">' +
    martyriaGlyphHtml(variant.initialNote, variant.rootSign, 36) +
    '<div class="font-greek rubric" style="font-weight:bold;font-size:12px">' +
    esc(G.NOTE_GREEK[variant.initialNote] || "") + "</div>" +
    '<div style="font-size:10px;color:var(--dim)">martirie initiala</div></div>' +
    '<div style="font-size:12px;line-height:1.5">' +
    "<div><strong>Gen / sistem:</strong> " + esc(variant.genus) + " - " +
    esc(variant.system) + "</div>" +
    "<div><strong>Ison:</strong> " + variant.ison +
    (variant.isonNote ? " - " + esc(variant.isonNote) : "") + "</div>" +
    "<div><strong>Dominante:</strong> " + variant.dominants.join(", ") + "</div>" +
    "<div><strong>Cadente:</strong> incomplete " +
    esc(variant.cadences.incomplete) + ", complete " +
    esc(variant.cadences.complete) + ", finale " +
    esc(variant.cadences.final) + "</div>" +
    "<div><strong>Apihima:</strong> " + esc(variant.apihima) + "</div>" +
    "</div></div>" +
    (variant.verifyNote
      ? '<p style="background:#fff8dd;border:1px solid var(--gold);' +
        'border-radius:8px;padding:8px;font-size:12px">' +
        "<strong>De verificat psaltic.</strong> " +
        esc(variant.verifyNote) + "</p>" : "") +
    '<div style="display:flex;gap:4px;align-items:flex-end;margin-top:10px">' +
    notes + "</div>" +
    '<div style="display:flex;gap:4px;align-items:flex-end">' + bars + "</div>" +
    '<p style="font-size:11px;color:var(--dim)">Morii intre trepte: ' +
    variant.moriae.join(" - ") + ". Din corpus: " +
    variant.citations.map(function (cit) {
      return cit.rule + ", PDF " + cit.pdf + ", " + cit.para;
    }).join("; ") + ".</p>" +
    '<div class="row"><button type="button" id="applyVariant" ' +
    'class="primary">Aplica in partitura</button>' +
    '<button type="button" id="insInitialMartyria">Martirie initiala</button>' +
    '<button type="button" id="insFinalMartyria">Martirie finala</button></div>' +
    '<p style="font-size:11px;color:var(--dim)">Martiriile mediane se ' +
    "insereaza din panoul Semn, rosii, cu radacina genului ales. " +
    "Figurina scarii e in tabul Figurine.</p>";
  document.getElementById("modeVariant").addEventListener("change", function (ev) {
    scaleVariantId = ev.target.value; renderScale();
  });
  document.getElementById("applyVariant").addEventListener("click", function () {
    var d = doc();
    var rest = d.elements.filter(function (el) { return el.type !== "modekey"; });
    var isonSet = false;
    rest = rest.map(function (el) {
      if (!isonSet && el.type === "note") {
        isonSet = true;
        var copy = {}; for (var k in el) copy[k] = el[k];
        copy.ison = variant.ison; return copy;
      }
      return el;
    });
    d.elements = [{ id: uid("mode"), type: "modekey",
      note: variant.initialNote, rootSign: variant.rootSign,
      scale: variant.scaleName, variant: variant.id,
      content: variant.greek, lineBreak: true }].concat(rest);
    d.mode = variant.label;
    document.getElementById("docMode").value = d.mode;
    selection = 0;
    recordLearning("glas_setat", "Glas setat local: " + variant.label,
      { variant: variant.id, ison: variant.ison }, 0);
    save(); renderScore(); renderSelected();
  });
  function insertMartyria(note, rootSign) {
    var at = selection != null ? selection + 1 : doc().elements.length;
    doc().elements.splice(at, 0, { id: uid("mart"), type: "martyria",
      note: note, auto: false, rootSign: rootSign,
      scale: variant.scaleName });
    selection = at; save(); renderScore(); renderSelected();
  }
  document.getElementById("insInitialMartyria").addEventListener("click", function () {
    insertMartyria(variant.initialNote, variant.rootSign);
  });
  document.getElementById("insFinalMartyria").addEventListener("click", function () {
    var note = variant.cadences.final.split(/[ ,]/)[0] || variant.ison;
    insertMartyria(note, rootForVariant(variant, note));
  });
}
var figurineId = "";
var figurineZoom = 1;
function renderFigurines() {
  var box = document.getElementById("tab-figurine");
  if (!box) return;
  var list = G.FIGURINES || [];
  var fig = null;
  list.forEach(function (f) { if (f.id === figurineId) fig = f; });
  if (!fig) { fig = list[0]; figurineId = fig ? fig.id : ""; }
  if (!fig) { box.innerHTML = "<p>Nicio figurina in pachet.</p>"; return; }
  box.innerHTML =
    "<h2>Figurine - sisteme pedagogice</h2>" +
    '<p style="font-size:12px;color:var(--dim)">Diagrame decupate din ' +
    "Theoreticon Mega (1832), cartea ta: originalul maribil, pagina, " +
    "paragraful si explicatia simpla. Intreaba AI-ul local despre " +
    "figurina din fila Chat.</p>" +
    '<div class="row">' + list.map(function (f) {
      return '<button type="button" data-fig="' + f.id + '" aria-pressed="' +
        String(f.id === fig.id) + '" style="font-size:11px">' +
        esc(f.title) + "</button>";
    }).join("") + "</div>" +
    '<h3 style="margin:12px 0 2px">' + esc(fig.title) + "</h3>" +
    '<p class="font-greek rubric" style="margin:0">' + esc(fig.greek) + "</p>" +
    '<p style="font-size:11px;color:var(--dim)">Theoreticon Mega, PDF ' +
    fig.pdfPage + ", pagina tiparita " + fig.printedPage + ", " +
    esc(fig.paragraph) + "</p>" +
    '<div style="overflow:auto;border:1px solid var(--border);' +
    'border-radius:8px;background:#fff;padding:4px;' +
    (figurineZoom > 1 ? "max-height:520px" : "") + '">' +
    '<img alt="Figurina originala din Theoreticon Mega: ' + esc(fig.title) +
    '" src="' + fig.image + '" style="display:block;margin:0 auto;height:auto;width:' +
    (figurineZoom * 100) + "%;" +
    (figurineZoom > 1 ? "" : "max-width:100%") + '"></div>' +
    '<div class="row"><button type="button" id="figZoomOut">-</button>' +
    '<span style="font-size:12px">Marire ' + Math.round(figurineZoom * 100) +
    '%</span><button type="button" id="figZoomIn">+</button>' +
    '<button type="button" id="figAsk">Intreaba AI-ul local</button></div>' +
    '<p style="font-size:13px;line-height:1.5">' + esc(fig.explanation) + "</p>" +
    '<ol style="font-size:12px;color:var(--dim);line-height:1.5;padding-left:18px">' +
    fig.howToRead.map(function (line) {
      return "<li>" + esc(line) + "</li>";
    }).join("") + "</ol>" +
    '<p style="font-size:11px;color:var(--dim)">Reguli: ' +
    esc(fig.rules.join("; ")) + "</p>";
  box.querySelectorAll("[data-fig]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      figurineId = btn.getAttribute("data-fig");
      figurineZoom = 1; renderFigurines();
    });
  });
  document.getElementById("figZoomIn").addEventListener("click", function () {
    figurineZoom = Math.min(3, figurineZoom + 0.5); renderFigurines();
  });
  document.getElementById("figZoomOut").addEventListener("click", function () {
    figurineZoom = Math.max(1, figurineZoom - 0.5); renderFigurines();
  });
  document.getElementById("figAsk").addEventListener("click", function () {
    document.querySelectorAll(".tabs button").forEach(function (b) {
      b.setAttribute("aria-pressed",
        String(b.getAttribute("data-tab") === "chat"));
    });
    ["sem","scara","figurine","chat","actualizari","glosar","fraze","corpus"].forEach(function (tab) {
      document.getElementById("tab-" + tab).hidden = tab !== "chat";
    });
    chatTabLocal = "chat";
    renderChat();
    var input = document.getElementById("chatInput");
    if (input) {
      input.value = "Explica-mi simplu figurina din Theoreticon Mega: " +
        fig.title + " (PDF " + fig.pdfPage + ", " + fig.paragraph +
        "). Citeaza regula si pagina.";
      input.focus();
    }
  });
}

function renderAll() {
  renderDocSelect(); renderScore(); renderSelected();
  renderScale(); renderFigurines();
  renderGlossary(); renderPhrases(); renderCorpus(); renderUpdates();
  renderChat();
  var sugBtn = document.getElementById("tbGreseli");
  if (sugBtn && !issuesActiveLocal) {
    var sugCount = allSuggestionsLocal().length;
    sugBtn.textContent = "Sugestii" + (sugCount ? " (" + sugCount + ")" : "");
  }
}
document.getElementById("boxesBtn").addEventListener("click", function () {
  var d = doc();
  var setup = pageSetupOf(d);
  setup.showElementBoxes = !(setup.boxesChosen === true && setup.showElementBoxes === true);
  setup.boxesChosen = true;
  d.pageSetupJson = JSON.stringify(setup);
  recordLearning("asezare_pagina",
    "Casutele elementelor " + (setup.showElementBoxes ? "pornite" : "oprite") + " (local)",
    { showElementBoxes: setup.showElementBoxes }, selection);
  save(); renderScore();
});
document.getElementById("cleanSheetBtn").addEventListener("click", function () {
  var d = doc();
  var setup = pageSetupOf(d);
  setup.cleanSheet = !setup.cleanSheet;
  if (setup.cleanSheet) {
    setup.columns = 1; setup.justify = true; setup.neumeGapMm = 2;
    setup.marginTop = 18; setup.marginBottom = 16;
    setup.marginLeft = 16; setup.marginRight = 16;
    setup.lineHeight = 17; setup.showPageNumbers = true;
  }
  d.pageSetupJson = JSON.stringify(setup);
  recordLearning("asezare_pagina",
    "Clean sheet " + (setup.cleanSheet ? "pornit" : "oprit") + " (local)",
    { cleanSheet: setup.cleanSheet }, selection);
  save(); renderScore();
});
document.getElementById("docSelect").addEventListener("change", function (ev) {
  docIndex = Number(ev.target.value); selection = null; renderAll();
});
document.getElementById("newDoc").addEventListener("click", function () {
  data.documents.unshift({ id: 0, title: "Partitură nouă", author: "", mode: "",
    language: "ro", status: "draft", sourceLabel: "creată în workspace-ul local",
    elementsJson: "[]", pageSetupJson: "{}", updatedAt: new Date().toISOString(),
    elements: [{ id: uid("note"), type: "note", q: "Ison", lyrics: "" }] });
  docIndex = 0; selection = null; save(); renderAll();
});
document.getElementById("deleteDoc").addEventListener("click", function () {
  if (data.documents.length <= 1) return;
  if (!confirm("Ștergi documentul „" + doc().title + "” din workspace-ul local?")) return;
  data.documents.splice(docIndex, 1);
  docIndex = 0; selection = null; save(); renderAll();
});
[["docTitle","title"],["docAuthor","author"],["docMode","mode"]].forEach(function (pair) {
  document.getElementById(pair[0]).addEventListener("input", function (ev) {
    doc()[pair[1]] = ev.target.value; save(); renderScore();
    var select = document.getElementById("docSelect");
    select.options[docIndex].textContent = doc().title;
  });
});
document.getElementById("zoom").addEventListener("input", function (ev) {
  document.getElementById("score").style.setProperty("--neume-size", ev.target.value + "px");
});
document.getElementById("paletteSearch").addEventListener("input", renderPalette);
document.getElementById("syllableForm").addEventListener("submit", function (ev) {
  ev.preventDefault();
  if (selection == null) return;
  var el = doc().elements[selection];
  if (!el || el.type !== "note") return;
  pushHistoryLocal();
  var raw = document.getElementById("syllableInput").value.trim();
  var hyphen = raw.endsWith("-");
  el.lyrics = hyphen ? raw.slice(0, -1) : raw;
  el.hyphen = hyphen && !!el.lyrics;
  el.melisma = !el.lyrics;
  el.uncertain = false;
  var next = selection + 1;
  while (next < doc().elements.length &&
      !(doc().elements[next].type === "note" &&
        doc().elements[next].q !== "Cross" &&
        doc().elements[next].q !== "Breath")) next += 1;
  selection = next < doc().elements.length ? next : null;
  if (selection == null) entryPointLocal = "end";
  save(); renderScore(); renderSelected(); renderPalette();
  var syl = document.getElementById("syllableInput");
  if (syl && selection != null) { syl.focus(); syl.select(); }
});
document.querySelectorAll("[data-write-mode]").forEach(function (btn) {
  btn.addEventListener("click", function () {
    paletteModeLocal = btn.getAttribute("data-write-mode");
    updateWritingHeaderLocal();
  });
});
document.getElementById("writePrev").addEventListener("click", function () { moveCursorLocal(-1); });
document.getElementById("writeNext").addEventListener("click", function () { moveCursorLocal(1); });
function computedNoteLocal() {
  var els = doc().elements;
  var until = selection != null ? selection : els.length - 1;
  var step = 0;
  for (var i = 0; i <= until && i < els.length; i++) {
    var el = els[i];
    if (el.type === "note") step += (G.INTERVAL || {})[el.q] || 0;
    if ((el.type === "martyria" || el.type === "modekey") &&
        isKnownNoteLocal(el.note)) {
      step = noteStepLocal(el.note);
      if (el.martyriaNeume) step += (G.INTERVAL || {})[el.martyriaNeume] || 0;
    }
  }
  return stepNameLocal(Math.max(-9, Math.min(11, step)));
}
var writeMartyriaBtn = document.getElementById("writeMartyria");
if (writeMartyriaBtn) writeMartyriaBtn.addEventListener("click", function () {
  var note = computedNoteLocal();
  var variant = currentVariant();
  insertElementLocal({ id: uid("mart"), type: "martyria", note: note,
    auto: true,
    rootSign: rootForVariant(variant, note), scale: variant.scaleName });
});
document.getElementById("writeDelete").addEventListener("click", deleteSelectionLocal);
document.getElementById("writeUndo").addEventListener("click", undoLocal);
document.getElementById("writeRedo").addEventListener("click", redoLocal);
document.getElementById("writeCopy").addEventListener("click", function () { copySelectionLocal(false); });
document.getElementById("writePaste").addEventListener("click", function () { pasteLocal(false); });
document.getElementById("writePasteLyrics").addEventListener("click", function () { pasteLocal(true); });
// Tastatura de neume ca in Neanes (cod propriu, din documentatia
// oficiala): mana dreapta scrie, mana stanga tine categoria.
var KEY_BASE_LOCAL = { j:"Ison", k:"Oligon", l:"OligonPlusKentimaBelow",
  ";":"OligonPlusKentimaAbove", "'":"OligonPlusHypsiliRight",
  u:"OligonPlusHypsiliLeft", i:"OligonPlusHypsiliPlusKentimaHorizontal",
  o:"OligonPlusHypsiliPlusKentimaVertical", p:"OligonPlusDoubleHypsili",
  n:"Apostrophos", m:"Elaphron", ",":"ElaphronPlusApostrophos",
  ".":"Hamili", "/":"HamiliPlusApostrophos" };
var KEY_SHIFT_LOCAL = { j:"PetastiWithIson", k:"Petasti", l:"PetastiPlusOligon",
  ";":"PetastiPlusKentimaAbove", "'":"PetastiPlusHypsiliRight",
  u:"PetastiPlusHypsiliLeft", i:"PetastiPlusHypsiliPlusKentimaHorizontal",
  o:"PetastiPlusHypsiliPlusKentimaVertical", p:"PetastiPlusDoubleHypsili",
  n:"PetastiPlusApostrophos", m:"PetastiPlusElaphron",
  ",":"PetastiPlusElaphronPlusApostrophos" };
var KEY_CAT_LOCAL = {
  s:{ l:["neume","OligonPlusKentima"], n:["neume","IsonPlusApostrophos"],
      m:["neume","DoubleApostrophos"], "/":["neume","HamiliPlusElaphron"] },
  d:{ m:["neume","Hyporoe"], "/":["neume","HamiliPlusElaphronPlusApostrophos"] },
  f:{ m:["neume","RunningElaphron"], "/":["neume","DoubleHamili"] },
  r:{ ";":["neume","Kentemata"], j:["neume","OligonPlusIsonPlusKentemata"],
      k:["neume","OligonPlusKentemata"], l:["neume","OligonKentimaMiddleKentimata"],
      "'":["neume","OligonPlusKentemataPlusHypsiliRight"],
      u:["neume","OligonPlusKentemataPlusHypsiliLeft"],
      n:["neume","OligonPlusApostrophosPlusKentemata"],
      m:["neume","OligonPlusElaphronPlusKentemata"],
      ",":["neume","OligonPlusElaphronPlusApostrophosPlusKentemata"],
      ".":["neume","OligonPlusHamiliPlusKentemata"],
      "/":["neume","OligonPlusHyporoePlusKentemata"] },
  t:{ j:["fthora","FthoraDiatonicNi_Top"], k:["fthora","FthoraDiatonicPa_Top"],
      l:["fthora","FthoraDiatonicVu_Top"], ";":["fthora","FthoraDiatonicGa_Top"],
      "'":["fthora","FthoraDiatonicDi_Top"], u:["fthora","FthoraDiatonicKe_Top"],
      i:["fthora","FthoraDiatonicZo_Top"], o:["fthora","FthoraDiatonicNiHigh_Top"],
      n:["fthora","FthoraSoftChromaticDi_Top"], m:["fthora","FthoraSoftChromaticKe_Top"],
      ",":["fthora","FthoraHardChromaticPa_Top"], ".":["fthora","FthoraHardChromaticDi_Top"],
      p:["fthora","FthoraEnharmonic_Top"], "7":["fthora","ChroaZygos_Top"],
      "8":["fthora","ChroaKliton_Top"], "9":["fthora","ChroaSpathi_Top"],
      "[":["fthora","YfesisGeniki_Top"], "]":["fthora","DiesisGeniki_Top"] },
  e:{ j:["accidental","Yfesis2"], k:["accidental","Yfesis4"],
      l:["accidental","Yfesis6"], ";":["accidental","Yfesis8"],
      u:["accidental","Diesis2"], i:["accidental","Diesis4"],
      o:["accidental","Diesis6"], p:["accidental","Diesis8"] },
  v:{ j:["flag","vareia"], k:["vocal","Psifiston"], l:["vocal","Antikenoma"],
      u:["vocal","Omalon"], i:["vocal","OmalonConnecting"],
      n:["vocal","Heteron"], m:["vocal","HeteronConnecting"],
      ",":["vocal","Endofonon"], ".":["vocal","Yfen"] },
  b:{ j:["time","Dipli"], k:["time","Tripli"], l:["time","Tetrapli"],
      ";":["time","Koronis"] },
  g:{ j:["gorgon","GorgonDottedLeft"], k:["gorgon","GorgonDottedRight"],
      l:["gorgon","Digorgon"], ";":["gorgon","DigorgonDottedLeft1"],
      "'":["gorgon","DigorgonDottedLeft2"], u:["gorgon","DigorgonDottedRight"],
      i:["gorgon","Trigorgon"], o:["gorgon","TrigorgonDottedLeft1"],
      p:["gorgon","TrigorgonDottedLeft2"], "[":["gorgon","TrigorgonDottedRight"],
      n:["gorgon","Argon"], m:["gorgon","Hemiolion"],
      ",":["gorgon","Diargon"] },
  a:{ j:["ison","Ni"], k:["ison","Pa"], l:["ison","Vu"], ";":["ison","Ga"],
      "'":["ison","Di"], u:["ison","Ke"], i:["ison","ZoHigh"],
      n:["ison","Zo"], m:["ison","KeLow"], ",":["ison","DiLow"],
      ".":["ison","GaLow"] },
  c:{ j:["martyria","Ni"], k:["martyria","Pa"], l:["martyria","Vu"],
      ";":["martyria","Ga"], "'":["martyria","Di"], u:["martyria","Ke"],
      i:["martyria","ZoHigh"], o:["martyria","NiHigh"],
      p:["martyria","PaHigh"], "[":["martyria","VuHigh"],
      "]":["martyria","GaHigh"], "7":["martyria","DiHigh"],
      "8":["martyria","KeHigh"], n:["martyria","Zo"],
      m:["martyria","KeLow"], ",":["martyria","DiLow"],
      ".":["martyria","GaLow"], "/":["martyria","VuLow"],
      y:["martyriaAlignRight"], h:["martyriaAutoToggle"] },
  x:{ j:["symbol","agogiMesi"], k:["symbol","agogiGorgi"],
      l:["symbol","agogiGorgoteri"], ";":["symbol","agogiPoliGorgi"],
      n:["symbol","agogiMetria"], m:["symbol","agogiArgi"],
      ",":["symbol","agogiArgoteri"], ".":["symbol","agogiPoliArgi"] },
  w:{ j:["barline","single"], k:["barline","double"], l:["barline","theseos"] },
  z:{ j:["scale","Diatonic"], k:["scale","SoftChromatic"],
      l:["scale","HardChromatic"], ";":["scale","EnharmonicGa"],
      "'":["scale","EnharmonicZoHigh"], u:["scale","EnharmonicVouHigh"],
      i:["scale","EnharmonicVou"], o:["scale","EnharmonicZo"],
      p:["scale","Zygos"], "[":["scale","Spathi"],
      "]":["scale","Kliton"] }
};
// Combinatiile cu Shift pe categorie, ca in Neanes: Shift+R+K =
// kentimata jos, Shift+R+M = elafron alergator + kentemata,
// Shift+F+J/N/M/,/. si Shift+D+/ = oligon de sprijin.
var KEY_CAT_SHIFT_LOCAL = {
  // Shift+V+K/M variante vocale distincte; Shift+X+tasta tempo
  // deasupra martiriei selectate, ca in Neanes.
  v:{ k:["vocal","PsifistonSlanted"], m:["vocal","HeteronConnectingLong"] },
  x:{ j:["martyriaTempo","MediumAbove"], k:["martyriaTempo","QuickAbove"],
      l:["martyriaTempo","QuickerAbove"], ";":["martyriaTempo","VeryQuickAbove"],
      n:["martyriaTempo","ModerateAbove"], m:["martyriaTempo","SlowAbove"],
      ",":["martyriaTempo","SlowerAbove"], ".":["martyriaTempo","VerySlowAbove"] },
  r:{ k:["neume","KentemataPlusOligon"],
      m:["neume","OligonPlusRunningElaphronPlusKentemata"] },
  f:{ j:["neume","OligonPlusIson"], n:["neume","OligonPlusApostrophos"],
      m:["neume","OligonPlusElaphron"],
      ",":["neume","OligonPlusElaphronPlusApostrophos"],
      ".":["neume","OligonPlusHamili"] },
  d:{ "/":["neume","OligonPlusHyporoe"], m:["neume","PetastiPlusHyporoe"] },
  s:{ m:["neume","PetastiPlusRunningElaphron"] }
};
function runKeyActionLocal(action, shift) {
  if (!action) return;
  var kind = action[0], value = action[1];
  if (kind === "neume") applyPalette(value);
  else if (kind === "martyriaTempo") {
    // Fara martirie selectata nu se scrie nimic (nici tempo de sine
    // statator); cu martirie, aceeasi varianta o scoate, alta o
    // inlocuieste dintr-o apasare.
    applyMartyriaTempoLocal(value);
  }
  else if (kind === "martyria") {
    var variant = currentVariant();
    var martyria = { id: uid("mart"), type: "martyria", note: value,
      auto: false,
      rootSign: rootForVariant(variant, value), scale: variant.scaleName };
    if (shift) martyria.alignRight = true;
    insertElementLocal(martyria);
  } else if (kind === "martyriaAlignRight" ||
             kind === "martyriaAutoToggle") {
    var mel3 = selection != null ? doc().elements[selection] : null;
    if (mel3 && mel3.type === "martyria") {
      pushHistoryLocal();
      if (kind === "martyriaAlignRight") {
        if (mel3.alignRight) delete mel3.alignRight;
        else mel3.alignRight = true;
      } else {
        mel3.auto = !mel3.auto;
      }
      save(); renderScore(); renderSelected(); updateWritingHeaderLocal();
    }
  } else if (kind === "symbol") {
    insertElementLocal({ id: uid("sym"), type: "symbol", content: value });
  } else if (kind === "barline") {
    // Ca în Neanes: Shift+W+J/K/L = bara scurtă (simplă/dublă/teză),
    // ciclul înainte -> după -> scoasă pe gazda selectată.
    var barValue = shift
      ? ({ single: "shortSingle", double: "shortDouble",
           theseos: "shortTheseos" }[value] || value)
      : value;
    applyBarlineLocal(barValue, "cycle");
  } else if (kind === "ison") {
    var el = selection != null ? doc().elements[selection] : null;
    if (el && el.type === "note") {
      pushHistoryLocal(); el.ison = value;
      save(); renderScore(); renderSelected(); updateWritingHeaderLocal();
    }
  } else if (kind === "scale") {
    var mel = selection != null ? doc().elements[selection] : null;
    if (mel && (mel.type === "martyria" || mel.type === "modekey")) {
      // Scara noua isi recalculeaza radacina dupa harta ei, dintr-un
      // singur acord, ca in web/Properties.
      pushHistoryLocal(); mel.scale = value;
      mel.rootSign = rootSignForScaleLocal(
        value, canonicalNoteLocal(mel.note) || "Pa");
      save(); renderScore(); renderSelected(); updateWritingHeaderLocal();
    }
  } else applyModifierLocal(kind, value);
}
document.addEventListener("keydown", function (ev) {
  var target = ev.target;
  if (target && ["INPUT", "TEXTAREA", "SELECT"].indexOf(target.tagName) >= 0) return;
  var byCode = { Semicolon:";", Quote:"'", Comma:",", Period:".", Slash:"/",
    Equal:"=", BracketLeft:"[", BracketRight:"]",
    Digit1:"1", Digit2:"2", Digit3:"3", Digit4:"4", Digit5:"5",
    Digit6:"6", Digit7:"7", Digit8:"8", Digit9:"9", Digit0:"0" };
  var key = byCode[ev.code] || ev.key.toLowerCase();
  var mod = ev.ctrlKey || ev.metaKey;
  // Barele Ctrl+B pe pozitia fizica KeyB, inaintea return-urilor pe
  // mod/Alt: Ctrl+B dupa, Ctrl+Alt+B inainte, Ctrl+Shift+B teza
  // dupa, +Alt inainte. Fara Ctrl, categoria B ramane neatinsa.
  if (mod && ev.code === "KeyB") {
    ev.preventDefault();
    applyBarlineLocal(ev.shiftKey ? "theseos" : "single",
      ev.altKey ? "before" : "after");
    return;
  }
  if (mod && key === "z") { ev.preventDefault(); if (ev.shiftKey) redoLocal(); else undoLocal(); return; }
  if (mod && key === "y") { ev.preventDefault(); redoLocal(); return; }
  if (mod && (key === "i" || key === "u")) {
    ev.preventDefault();
    var order = ["auto", "insert", "single"];
    var at = order.indexOf(paletteModeLocal);
    paletteModeLocal = order[(at + (key === "i" ? 1 : 2)) % 3];
    updateWritingHeaderLocal(); return;
  }
  if (mod && key === "home") { ev.preventDefault(); selection = null; entryPointLocal = "start"; renderScore(); renderSelected(); updateWritingHeaderLocal(); return; }
  if (mod && key === "end") { ev.preventDefault(); selection = null; entryPointLocal = "end"; renderScore(); renderSelected(); updateWritingHeaderLocal(); return; }
  if (mod && key === "c") { ev.preventDefault(); copySelectionLocal(false); return; }
  if (mod && key === "x") { ev.preventDefault(); copySelectionLocal(true); return; }
  if (mod && key === "v") { ev.preventDefault(); pasteLocal(ev.shiftKey); return; }
  if (mod || ev.altKey) return;
  if (ev.key === "ArrowRight") { ev.preventDefault(); moveCursorLocal(1); return; }
  if (ev.key === "ArrowLeft") { ev.preventDefault(); moveCursorLocal(-1); return; }
  if (ev.key === "Delete") { ev.preventDefault(); deleteSelectionLocal(); return; }
  if (ev.key === "Backspace") { ev.preventDefault(); deleteBeforeLocal(); return; }
  if (ev.key === "Escape") {
    selection = null; heldCategoryLocal = null;
    renderScore(); renderSelected(); updateWritingHeaderLocal(); return;
  }
  if (KEY_CAT_LOCAL[key] && !ev.shiftKey && heldCategoryLocal === null) {
    heldCategoryLocal = key; heldUsedLocal = false; return;
  }
  if (heldCategoryLocal && key !== heldCategoryLocal) {
    // Shift+V/X fara varianta Neanes nu cade inapoi pe semnul de
    // baza aplatizat; fara Shift, categoriile raman ca inainte.
    var action = (ev.shiftKey &&
        (KEY_CAT_SHIFT_LOCAL[heldCategoryLocal] || {})[key]) ||
      (ev.shiftKey &&
        (heldCategoryLocal === "v" || heldCategoryLocal === "x" ||
         heldCategoryLocal === "z")
        ? null : (KEY_CAT_LOCAL[heldCategoryLocal] || {})[key]);
    if (action) {
      ev.preventDefault(); heldUsedLocal = true;
      runKeyActionLocal(action, ev.shiftKey);
    }
    return;
  }
  // Numărul de măsură, ca în Neanes/web: cifra simplă 2-9 pe neuma
  // selectată (aceeași cifră îl scoate), 1 ciclează 10/11/12.
  if (!ev.shiftKey && /^[1-9]$/.test(key)) {
    ev.preventDefault();
    var mel2 = selection != null ? doc().elements[selection] : null;
    if (mel2 && mel2.type === "note") {
      var names = { "2":"Two", "3":"Three", "4":"Four", "5":"Five",
        "6":"Six", "7":"Seven", "8":"Eight", "9":"Nine" };
      var nextMeasure = key === "1"
        ? (mel2.measureNumber === "Ten" ? "Eleven"
          : mel2.measureNumber === "Eleven" ? "Twelve"
          : mel2.measureNumber === "Twelve" ? undefined : "Ten")
        : (mel2.measureNumber === names[key] ? undefined : names[key]);
      pushHistoryLocal();
      mel2.measureNumber = nextMeasure;
      save(); renderScore(); renderSelected(); updateWritingHeaderLocal();
    }
    return;
  }
  if (key === "=") { ev.preventDefault(); applyPalette(ev.shiftKey ? "Cross" : "Breath"); return; }
  if (key === "h" && !ev.shiftKey) { ev.preventDefault(); applyModifierLocal("time", "Klasma"); return; }
  if (key === "y" && !ev.shiftKey) {
    ev.preventDefault();
    var variant = currentVariant();
    var computed = computedNoteLocal();
    insertElementLocal({ id: uid("mart"), type: "martyria",
      note: computed, auto: true,
      rootSign: rootForVariant(variant, computed),
      scale: variant.scaleName });
    return;
  }
  var q = ev.shiftKey ? KEY_SHIFT_LOCAL[key] : KEY_BASE_LOCAL[key];
  if (q) { ev.preventDefault(); applyPalette(q); }
});
document.addEventListener("keyup", function (ev) {
  var key = ev.key.toLowerCase();
  if (heldCategoryLocal !== key) return;
  var used = heldUsedLocal;
  heldCategoryLocal = null; heldUsedLocal = false;
  if (!used && key === "g") applyModifierLocal("gorgon", "Gorgon");
  if (!used && key === "b") applyModifierLocal("time", "Apli");
});
function showSideTabLocal(tab) {
  if (tab === "chat" || tab === "dezvoltator") {
    chatTabLocal = tab;
    chatSettingsOpenLocal = tab === "dezvoltator";
  }
  document.querySelectorAll(".tabs button").forEach(function (b) {
    b.setAttribute("aria-pressed",
      String(b.getAttribute("data-tab") === tab));
  });
  ["sem","scara","figurine","chat","actualizari","glosar","fraze","corpus"]
    .forEach(function (name) {
      var shown = tab === "dezvoltator" ? "chat" : tab;
      document.getElementById("tab-" + name).hidden = name !== shown;
    });
  if (tab === "chat" || tab === "dezvoltator") renderChat();
  if (tab === "scara") renderScale();
  if (tab === "figurine") renderFigurines();
  if (tab === "actualizari") renderUpdates();
  if (tab === "semn") renderSelected();
}
document.querySelectorAll(".tabs button").forEach(function (btn) {
  btn.addEventListener("click", function () {
    showSideTabLocal(btn.getAttribute("data-tab"));
  });
});
document.getElementById("exportData").addEventListener("click", exportDataJson);
document.getElementById("exportByzx").addEventListener("click", exportByzx);
document.getElementById("printBtn").addEventListener("click", function () {
  window.print();
});
document.getElementById("importDataBtn").addEventListener("click", function () {
  document.getElementById("importData").click();
});
document.getElementById("importData").addEventListener("change", function (ev) {
  var file = ev.target.files[0];
  if (!file) return;
  file.text().then(function (text) {
    var parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.documents) ||
      parsed.documents.length === 0) throw new Error("format");
    data = normalize(parsed);
    docIndex = 0; selection = null; fromLocal = true;
    save(); renderAll();
  }).catch(function () {
    alert("Fișierul nu este un date.json valid din workspace.");
  });
});
document.getElementById("resetData").addEventListener("click", function () {
  if (!confirm("Revii la datele din pachet? Editările locale nesalvate prin " +
    "export date.json se pierd.")) return;
  try { localStorage.removeItem(LS_KEY); } catch (e) {}
  data = normalize(JSON.parse(JSON.stringify(INITIAL)));
  docIndex = 0; selection = null; fromLocal = false;
  save(); renderAll();
});
function openTabLocal(tab) {
  var tools = document.getElementById("toolsTabs");
  if (tools && ["semn","scara","figurine","actualizari","glosar",
      "fraze","corpus"].indexOf(tab) >= 0) tools.hidden = false;
  showSideTabLocal(tab);
  var side = document.getElementById("side");
  if (side && window.innerWidth <= 1000)
    side.scrollIntoView({ behavior: "smooth" });
}
document.getElementById("tbFigurine").addEventListener("click",
  function () { openTabLocal("figurine"); });
document.getElementById("tbChat").addEventListener("click",
  function () { openTabLocal("chat"); });
document.getElementById("tbActualizari").addEventListener("click",
  function () { openTabLocal("actualizari"); });
document.getElementById("tbGreseli").addEventListener("click", function () {
  if (issuesActiveLocal) {
    issuesActiveLocal = false;
    renderScore(); renderIssueBar(); renderChat();
    return;
  }
  var issues = openIssuesLocal();
  if (issues.length) {
    pushChatLocal("**Sugestii galbene** — " + issues.length +
      " elemente de verificat, marcate galben doar cât fereastra e deschisă. " +
      "Te duc pe rând la fiecare cu Următoarea/Anterioara:\\n" +
      issueExplanationLocal(issues[0], 1, issues.length));
  }
});
document.querySelectorAll("[data-neume-size]").forEach(function (btn) {
  btn.addEventListener("click", function () {
    var size = Number(btn.getAttribute("data-neume-size"));
    var d = doc();
    var setup = pageSetupOf(d);
    setup.neumeSize = size;
    setup.neumeSizeChosen = true;
    d.pageSetupJson = JSON.stringify(setup);
    var px = Math.round(size * 1.15);
    document.getElementById("score").style.setProperty(
      "--neume-size", px + "px");
    document.getElementById("zoom").value = String(px);
    recordLearning("asezare_pagina",
      "Marimea neumelor " + size + " pt (local, Mic/Mediu/Mare)",
      { neumeSize: size }, selection);
    save();
    toastLocal("Neume " + btn.textContent.toLowerCase() + " (" + size +
      " pt), spațiere −0,75 mm păstrată.");
  });
});
document.getElementById("tbJustify").addEventListener("click", function () {
  var d = doc();
  var setup = pageSetupOf(d);
  setup.justify = setup.justify === false ? true : false;
  d.pageSetupJson = JSON.stringify(setup);
  recordLearning("asezare_pagina",
    "Justify " + (setup.justify ? "pornit" : "oprit") + " (local, din toolbar)",
    { justify: setup.justify }, selection);
  save(); renderScore();
});
// ---- Paritate web ↔ local: Planșa Diez + Sarcini și dezvoltare ----
// Aceleași suprafețe ca în fereastra web, pe datele reale din pachet:
// Planșa cu rânduire liberă (tragere cu mouse-ul/degetul, presetare
// aplicabilă întregii partituri, Undo) și sidebar-ul de sarcini
// (sheet per sarcină din coada Administratorului, dezvoltare
// autonomă, neuron live). Ce cere serverul web (aplicare cod, commit
// GitHub, diortosire automată, transcriere PDF) e spus cinstit aici.
var boardTokensLocal = [];
var boardSelectedLocal = null;
var boardHistoryLocal = [];
function boardCatalogLocal() {
  var entries = [];
  (G.PALETTE || []).forEach(function (group) {
    group.items.forEach(function (item) {
      entries.push({ key: "note:" + item.q, category: group.category,
        label: item.label, baseQ: item.q, glyph: G.GLYPH[item.q] || "?" });
    });
  });
  ["Ni","Pa","Vu","Ga","Di","Ke","Zo","NiHigh","PaHigh","VuHigh",
   "GaHigh","DiHigh","KeHigh","ZoHigh","VuLow","GaLow","DiLow",
   "KeLow","NiLow","PaLow","ZoLow"].forEach(function (note) {
    entries.push({ key: "martyria:" + note, category: "Martirii",
      label: "Martirie " + noteLabelLocal(note),
      baseQ: "Martyria:" + note,
      glyph: (G.MARTYRIA_NOTE_GLYPH || {})[canonicalNoteLocal(note)] || "?" });
  });
  (G.MODIFIER_PALETTE || []).forEach(function (group) {
    group.items.forEach(function (item) {
      entries.push({ key: "mod:" + item.kind + ":" + item.value,
        category: group.category, label: item.label,
        baseQ: "*", glyph: item.glyph });
    });
  });
  (G.MODES || []).forEach(function (variant) {
    entries.push({ key: "modekey:" + variant.id,
      category: "Martirii inițiale — șabloane de glas",
      label: "Martirie inițială " + variant.label,
      baseQ: "ModeKey:" + variant.neanesTemplateId + ":" +
        variant.initialNote,
      glyph: (G.MARTYRIA_NOTE_GLYPH || {})[variant.initialNote] || "?" });
  });
  return entries;
}
function renderBoardLocal() {
  var body = document.getElementById("boardBody");
  if (!body) return;
  if (!boardTokensLocal.length) {
    var first = boardCatalogLocal().filter(function (e) {
      return e.key.indexOf("modekey:glas2") === 0;
    })[0] || boardCatalogLocal()[0];
    if (first) boardTokensLocal.push({ id: uid("token"),
      baseQ: first.baseQ, label: first.label, glyph: first.glyph,
      x: 8, y: 12, offsetSteps: 0 });
    boardSelectedLocal = boardTokensLocal.length
      ? boardTokensLocal[0].id : null;
  }
  var selected = null;
  boardTokensLocal.forEach(function (t) {
    if (t.id === boardSelectedLocal) selected = t;
  });
  body.innerHTML =
    '<p style="color:var(--dim);margin:8px 0">Alege o formă din ' +
    'catalog, atinge-o pe planșă și trage-o liber. Reglajul fin ' +
    '(sus/jos) se face trăgând forma pe verticală cu Shift ținut. ' +
    'Compunerea salvată devine presetare și exemplu de antrenare ' +
    'local; aplicarea la toată partitura are Undo.</p>' +
    '<input id="boardSearch" type="text" placeholder="Caută semnul…" ' +
    'aria-label="Caută semnul în catalogul planșei" style="width:100%">' +
    '<div class="board-catalog" id="boardCatalog"></div>' +
    '<div id="boardCanvas" aria-label="Planșa: rânduire liberă a semnelor">' +
    boardTokensLocal.map(function (t) {
      return '<div class="board-token' +
        (t.id === boardSelectedLocal ? " selected" : "") +
        '" data-token="' + esc(t.id) + '" role="button" tabindex="0" ' +
        'aria-label="Forma ' + esc(t.label) + ' pe planșă" style="left:' +
        t.x + "%;top:" + t.y + '%"><span class="font-neanes">' +
        t.glyph + '</span><div style="font-size:11px;text-align:center">' +
        esc(t.label) + (t.offsetSteps
          ? " · reglaj " + t.offsetSteps : "") + "</div></div>";
    }).join("") + "</div>" +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">' +
    '<button type="button" id="boardSave" class="primary">Salvează compunerea</button>' +
    '<button type="button" id="boardApply">Aplică la toată partitura</button>' +
    '<button type="button" id="boardUndo">Undo</button>' +
    '<button type="button" id="boardRemove">Scoate forma</button></div>' +
    '<p id="boardMsg" role="status" style="color:var(--dim)">' +
    (selected ? "Selectat: " + esc(selected.label) : "") + "</p>" +
    '<h3 style="margin:14px 0 4px">Modelul Diez · îngrijire</h3>' +
    '<p style="color:var(--dim);margin:0">Regulile structurale Diez ' +
    'verifică partitura deschisă; sugestiile galbene se aplică doar ' +
    'cu confirmarea ta, din fereastra Sugestii. Antrenarea greutăților ' +
    'și commitul rămân pe web/GitHub — aici lecțiile se adună local ' +
    'și pleacă în date.json când exporți.</p>';
  function renderCatalog(query) {
    var plain = String(query || "").toLowerCase();
    var entries = boardCatalogLocal().filter(function (e) {
      return !plain || (e.label + " " + e.category + " " + e.baseQ)
        .toLowerCase().indexOf(plain) >= 0;
    }).slice(0, 160);
    document.getElementById("boardCatalog").innerHTML =
      entries.map(function (e) {
        return '<button type="button" data-board-entry="' + esc(e.key) +
          '" title="' + esc(e.category + " — " + e.label) +
          '" aria-label="Pune pe planșă: ' + esc(e.label) +
          '"><span class="font-neanes">' + e.glyph + "</span> " +
          esc(e.label) + "</button>";
      }).join("");
    document.querySelectorAll("[data-board-entry]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var entry = boardCatalogLocal().filter(function (e) {
          return e.key === btn.getAttribute("data-board-entry");
        })[0];
        if (!entry) return;
        boardHistoryLocal.push(JSON.stringify(boardTokensLocal));
        var slot = boardTokensLocal.length % 6;
        var token = { id: uid("token"), baseQ: entry.baseQ,
          label: entry.label, glyph: entry.glyph,
          x: 6 + slot * 15,
          y: 8 + Math.floor(boardTokensLocal.length / 6) * 34,
          offsetSteps: 0 };
        boardTokensLocal.push(token);
        boardSelectedLocal = token.id;
        renderBoardLocal();
      });
    });
  }
  renderCatalog("");
  document.getElementById("boardSearch").addEventListener("input",
    function (ev) { renderCatalog(ev.target.value); });
  var canvas = document.getElementById("boardCanvas");
  document.querySelectorAll("[data-token]").forEach(function (el) {
    el.addEventListener("pointerdown", function (ev) {
      ev.preventDefault();
      var token = null;
      boardTokensLocal.forEach(function (t) {
        if (t.id === el.getAttribute("data-token")) token = t;
      });
      if (!token) return;
      boardSelectedLocal = token.id;
      boardHistoryLocal.push(JSON.stringify(boardTokensLocal));
      var rect = canvas.getBoundingClientRect();
      var startX = ev.clientX, startY = ev.clientY;
      var origX = token.x, origY = token.y;
      var origSteps = token.offsetSteps || 0;
      function move(moveEv) {
        if (moveEv.shiftKey) {
          token.offsetSteps = Math.max(-12, Math.min(12,
            origSteps + Math.round((moveEv.clientY - startY) / 6)));
        } else {
          token.x = Math.min(88, Math.max(0,
            origX + ((moveEv.clientX - startX) / rect.width) * 100));
          token.y = Math.min(76, Math.max(0,
            origY + ((moveEv.clientY - startY) / rect.height) * 100));
        }
        el.style.left = token.x + "%";
        el.style.top = token.y + "%";
      }
      function up() {
        document.removeEventListener("pointermove", move);
        document.removeEventListener("pointerup", up);
        renderBoardLocal();
      }
      document.addEventListener("pointermove", move);
      document.addEventListener("pointerup", up);
    });
  });
  function boardMessage(text) {
    var msg = document.getElementById("boardMsg");
    if (msg) msg.textContent = text;
    toastLocal(text);
  }
  document.getElementById("boardSave").addEventListener("click",
    function () {
      if (!selected) return;
      rememberLocal("plansa-diez", "compunere_semne",
        "Compunere planșă: " + selected.label,
        JSON.stringify({ baseQ: selected.baseQ,
          label: selected.label, offsetSteps: selected.offsetSteps || 0,
          tokens: boardTokensLocal }));
      recordLearning("plansa_compunere",
        "Compunere salvată pe Planșa Diez (local): " + selected.label,
        { baseQ: selected.baseQ,
          offsetSteps: selected.offsetSteps || 0 }, selection);
      save();
      boardMessage("Compunerea e salvată ca presetare și exemplu de " +
        "antrenare local. Pleacă pe web în date.json, la export.");
    });
  document.getElementById("boardApply").addEventListener("click",
    function () {
      if (!selected) return;
      pushHistoryLocal();
      var changed = 0;
      doc().elements.forEach(function (el) {
        if (el.type === "note" && el.q === selected.baseQ) {
          el.offsets = el.offsets || {};
          el.offsets.base = selected.offsetSteps || 0;
          changed += 1;
        }
      });
      recordLearning("plansa_aplicare",
        "Presetarea Planșei aplicată întregii partituri (local): " +
          selected.label + " ×" + changed,
        { baseQ: selected.baseQ, changed: changed }, selection);
      save(); renderScore();
      boardMessage(changed
        ? "Aplicat la " + changed + " elemente. Undo din paletă anulează."
        : "Niciun element cu această formă în partitura deschisă.");
    });
  document.getElementById("boardUndo").addEventListener("click",
    function () {
      var prev = boardHistoryLocal.pop();
      if (!prev) { boardMessage("Nimic de anulat pe planșă."); return; }
      boardTokensLocal = JSON.parse(prev);
      boardSelectedLocal = boardTokensLocal.length
        ? boardTokensLocal[0].id : null;
      renderBoardLocal();
    });
  document.getElementById("boardRemove").addEventListener("click",
    function () {
      boardHistoryLocal.push(JSON.stringify(boardTokensLocal));
      boardTokensLocal = boardTokensLocal.filter(function (t) {
        return t.id !== boardSelectedLocal;
      });
      boardSelectedLocal = boardTokensLocal.length
        ? boardTokensLocal[0].id : null;
      renderBoardLocal();
    });
}
function taskProposalsLocal() {
  var out = [];
  (data.agentMemory || []).forEach(function (entry) {
    if (entry.kind !== "propunere_cod") return;
    var parsed = {};
    try { parsed = JSON.parse(entry.body || "{}"); } catch (e) {}
    out.push({ title: entry.title, agent: entry.agent,
      updatedAt: entry.updatedAt, body: parsed });
  });
  return out.reverse();
}
function renderTasksLocal() {
  var body = document.getElementById("taskBody");
  if (!body) return;
  var proposals = taskProposalsLocal();
  var lessons = (data.agentMemory || []).length;
  var events = (data.learningEvents || []).length;
  var html = '<div style="display:flex;gap:6px;margin:10px 0">' +
    '<button type="button" class="pill" aria-pressed="true">Sarcini' +
    (proposals.length ? " (" + proposals.length + ")" : "") + "</button>" +
    '<button type="button" class="pill" id="taskDevBtn">Dezvoltare autonomă</button></div>';
  if (!proposals.length) {
    html += '<p style="color:var(--dim)">Coada e goală în pachetul ' +
      'acesta. Sarcinile intră aici din chatul de cod de pe web ' +
      '(„propune cod: …”) și ajung local la următoarea descărcare; ' +
      'local poți cere modelului o propunere din Chat. Nimic nu se ' +
      'aplică fără acordul creatorului.</p>';
  }
  proposals.forEach(function (proposal, index) {
    var b = proposal.body || {};
    var status = b.status || b.decision || "în așteptare, în coadă";
    html += '<article class="task-sheet"><strong>' +
      esc(proposal.title) + '</strong><div style="color:var(--dim);' +
      'font-size:12px">' + esc(String(status)) + " · " +
      esc(String(proposal.updatedAt || "").slice(0, 10)) + "</div>" +
      '<ol style="margin:8px 0;padding-left:20px">' +
      "<li>Cererea primită în coadă</li>" +
      "<li>Codul scris vizibil (diff)" +
      (b.diff ? "" : " — încă fără diff înregistrat") + "</li>" +
      "<li>Teste și scor" +
      (b.scoreAfter != null
        ? ": " + b.scoreBefore + "% → " + b.scoreAfter + "%"
        : " — nemăsurat încă") + "</li>" +
      "<li>Acordul creatorului — Aprobă/Respinge</li>" +
      "<li>Aplicare și commit — pe web/GitHub, cu SHA</li></ol>" +
      (b.diff ? "<pre>" + esc(String(b.diff).slice(0, 4000)) + "</pre>" : "") +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
      '<button type="button" data-task-approve="' + index +
      '">Aprobă</button>' +
      '<button type="button" data-task-reject="' + index +
      '">Respinge</button></div></article>';
  });
  html += '<div id="taskDev" hidden>' +
    '<h3 style="margin:14px 0 4px">Dezvoltare autonomă Diez</h3>' +
    '<canvas id="neuronCanvas" width="400" height="180" ' +
    'aria-label="Neuron live Diez (demonstrație etichetată, pe datele locale)" ' +
    'style="width:100%;background:#141414;border-radius:12px"></canvas>' +
    '<p style="color:var(--dim);font-size:12px">Neuron live — ' +
    'demonstrație etichetată, alimentată din lecțiile locale: ' +
    lessons + " lecții în memoria agenților, " + events +
    " evenimente de învățare, " +
    (data.placementPresets || []).length + " preseturi de așezare. " +
    "Antrenarea greutăților rulează pe web/noaptea; local se adună " +
    "lecțiile și exemplele.</p>" +
    (AGENTS_LOCAL || []).map(function (agent) {
      var count = (data.agentMemory || []).filter(function (e) {
        return e.agent === agent.id;
      }).length;
      return '<div class="agent-row"><strong>' + esc(agent.name) +
        '</strong><span style="color:var(--dim)">' + esc(agent.task) +
        "</span><span>" + count + " lecții</span></div>";
    }).join("") + "</div>";
  body.innerHTML = html;
  var devBtn = document.getElementById("taskDevBtn");
  if (devBtn) devBtn.addEventListener("click", function () {
    var dev = document.getElementById("taskDev");
    dev.hidden = !dev.hidden;
    if (!dev.hidden) drawNeuronLocal();
  });
  body.querySelectorAll("[data-task-approve],[data-task-reject]")
    .forEach(function (btn) {
      btn.addEventListener("click", function () {
        var approve = btn.hasAttribute("data-task-approve");
        var proposal = proposals[Number(
          btn.getAttribute(approve
            ? "data-task-approve" : "data-task-reject"))];
        if (!proposal) return;
        rememberLocal("administrator-cod",
          approve ? "decizie_aprobata_local" : "decizie_respinsa_local",
          (approve ? "Aprobat local: " : "Respins local: ") +
            proposal.title,
          JSON.stringify({ title: proposal.title,
            decision: approve ? "aprobat" : "respins",
            at: new Date().toISOString() }));
        recordLearning(approve ? "sarcina_aprobata" : "sarcina_respinsa",
          (approve ? "Sarcină aprobată local: " : "Sarcină respinsă local: ") +
            proposal.title, {}, selection);
        save();
        toastLocal(approve
          ? "Aprobarea e înregistrată local; aplicarea și commitul se fac pe web/GitHub, cu SHA în sheet."
          : "Respingerea e înregistrată ca lecție locală.");
        renderTasksLocal();
      });
    });
}
var neuronTimerLocal = null;
function drawNeuronLocal() {
  var canvas = document.getElementById("neuronCanvas");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var nodes = [];
  for (var i = 0; i < 26; i += 1) {
    nodes.push({ x: 20 + Math.random() * 360,
      y: 16 + Math.random() * 148, r: 2 + Math.random() * 3,
      phase: Math.random() * 6.28 });
  }
  var reduced = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function frame(t) {
    ctx.fillStyle = "#141414";
    ctx.fillRect(0, 0, 400, 180);
    nodes.forEach(function (a, ai) {
      nodes.forEach(function (b, bi) {
        if (bi <= ai) return;
        var dx = a.x - b.x, dy = a.y - b.y;
        if (dx * dx + dy * dy < 5200) {
          ctx.strokeStyle = "rgba(217,178,60,.35)";
          ctx.beginPath(); ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      });
    });
    nodes.forEach(function (n) {
      var pulse = reduced ? 1
        : 1 + 0.35 * Math.sin(t / 420 + n.phase);
      ctx.fillStyle = "#d9b23c";
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r * pulse, 0, 6.29);
      ctx.fill();
    });
    if (!reduced && document.getElementById("neuronCanvas") === canvas &&
        !document.getElementById("taskDev").hidden) {
      neuronTimerLocal = requestAnimationFrame(frame);
    }
  }
  if (neuronTimerLocal) cancelAnimationFrame(neuronTimerLocal);
  frame(0);
}
function openDrawerLocal(id, open) {
  var drawer = document.getElementById(id);
  if (!drawer) return;
  drawer.classList.toggle("open", open);
  drawer.setAttribute("aria-hidden", String(!open));
}
document.getElementById("tbBoard").addEventListener("click", function () {
  renderBoardLocal();
  openDrawerLocal("boardDrawer", true);
});
document.getElementById("boardClose").addEventListener("click",
  function () { openDrawerLocal("boardDrawer", false); });
document.getElementById("tbTasks").addEventListener("click", function () {
  renderTasksLocal();
  openDrawerLocal("taskDrawer", true);
  document.getElementById("tbTasks")
    .setAttribute("aria-expanded", "true");
});
document.getElementById("taskClose").addEventListener("click",
  function () {
    openDrawerLocal("taskDrawer", false);
    document.getElementById("tbTasks")
      .setAttribute("aria-expanded", "false");
  });
["taskDrawer", "boardDrawer"].forEach(function (id) {
  document.getElementById(id).addEventListener("click", function (ev) {
    if (ev.target === ev.currentTarget) openDrawerLocal(id, false);
  });
});
document.addEventListener("keydown", function (ev) {
  if (ev.key !== "Escape") return;
  openDrawerLocal("taskDrawer", false);
  openDrawerLocal("boardDrawer", false);
});
document.getElementById("tbSettings").addEventListener("click",
  function () {
    var panel = document.getElementById("settingsPanel");
    panel.hidden = !panel.hidden;
    this.setAttribute("aria-expanded", String(!panel.hidden));
  });
document.getElementById("tbTools").addEventListener("click", function () {
  var tools = document.getElementById("toolsTabs");
  tools.hidden = !tools.hidden;
  this.setAttribute("aria-expanded", String(!tools.hidden));
  if (!tools.hidden) openTabLocal("semn");
});
document.getElementById("tbUpload").addEventListener("click",
  function () { document.getElementById("uploadFile").click(); });
document.getElementById("uploadFile").addEventListener("change",
  function (ev) {
    var file = ev.target.files[0];
    if (!file) return;
    var name = file.name.toLowerCase();
    if (name.endsWith(".json")) {
      file.text().then(function (text) {
        var parsed = JSON.parse(text);
        if (!parsed || !Array.isArray(parsed.documents) ||
            !parsed.documents.length) throw new Error("format");
        data = normalize(parsed);
        docIndex = 0; selection = null; fromLocal = true;
        save(); renderAll();
        toastLocal("date.json importat: " + data.documents.length +
          " documente.");
      }).catch(function () {
        toastLocal("Fișierul nu este un date.json valid din workspace.");
      });
      return;
    }
    if (name.endsWith(".byzx") || name.endsWith(".byz")) {
      toastLocal("Pune fișierul Neanes în folderul neanes/ sau " +
        "documente-noi/ și rulează DESCHIDE-KRATIMA.bat: pipeline-ul " +
        "îl importă și îl compară element cu element.");
      return;
    }
    toastLocal("Pune fișierul în documente-noi/ și rulează " +
      "ACTUALIZEAZA-KRATIMA.bat: modelul local îl analizează și " +
      "propunerea apare aici ca document de verificat. Transcrierea " +
      "PDF directă rămâne pe web.");
  });
maybeAutoEvolveLocal();
renderPalette();
renderAll();
save();
// Verificare font de neume: dacă @font-face nu s-a încărcat, neumele ar
// apărea ca pătrățele goale fără niciun mesaj — avertizăm explicit.
if (document.fonts && document.fonts.load) {
  document.fonts.load('34px "Neanes"', "\\uE001").then(function (faces) {
    if (!faces.length) {
      var s = document.getElementById("status");
      s.textContent = "Atenție: fontul de neume nu s-a încărcat — " +
        "descarcă din nou pachetul din aplicația web (Workspace local).";
      s.style.color = "var(--accent)";
      s.style.fontWeight = "bold";
    }
  }).catch(function () {});
}
</script>
</body>
</html>
`;
}


// ---- Scripturile Windows: motorul AI inclus (llama.cpp) ----
// Kratima fara instalari separate: DESCHIDE-KRATIMA.bat deschide
// editorul si porneste singur motorul inclus (llama.cpp, server local
// pe 127.0.0.1:8899). La prima pornire descarca automat, o singura
// data, cu bara de progres: motorul potrivit placii video (CUDA pe
// NVIDIA, Vulkan pe Radeon RX / Intel Arc, altfel procesor) si modelul
// Qwen3-VL in format GGUF cu proiectorul vizual (8B daca VRAM >= 8 GB
// si RAM >= 16 GB, altfel 4B), din sursele oficiale (GitHub ggml-org /
// Hugging Face Qwen). Dupa descarcare functioneaza offline; greutatile
// nu sunt in zip. Daca varianta pe placa video nu porneste, scriptul
// trece singur pe varianta de procesor.
const PS_AI_COMMON = String.raw`# Kratima - motorul AI inclus (llama.cpp + Qwen3-VL)
# Nu se instaleaza nimic separat: motorul si modelul se descarca
# automat o singura data, in folderele motor\ si model\ de langa
# editor, iar motorul porneste singur in fundal (127.0.0.1:8899).
$ErrorActionPreference = "Continue"
$Root = Split-Path -Parent $PSScriptRoot
if (-not $Root) { $Root = Get-Location }
$EngineDir = Join-Path $Root "motor"
$ModelDir = Join-Path $Root "model"
$EnginePort = 8899
$EngineUrl = "http://127.0.0.1:$EnginePort"
$LlamaVersion = "b13712"

# Garda de instanta unica: DESCHIDE-KRATIMA.bat,
# ACTUALIZEAZA-KRATIMA.bat (inclusiv revenirea) si
# PORNESTE-MOTORUL-AI.bat folosesc acelasi fisier de blocare, tinut
# deschis cat timp lucreaza procesul. In fisier scrie PID-ul
# ferestrei care lucreaza. O a doua rulare iese inainte sa deschida
# editorul, sa scrie date sau sa atinga fisierul .part. Apelul intern
# DESCHIDE -> pipeline -LaPornire e in acelasi proces, deci refoloseste
# blocarea deja tinuta. Daca procesul a cazut, fisierul ramas nu mai e
# tinut de nimeni si urmatoarea rulare il preia singura.
$KratimaLockPath = Join-Path $Root "kratima-in-rulare.lock"
$KratimaScriptName = "Kratima"
if ($PSCommandPath) { $KratimaScriptName = Split-Path -Leaf $PSCommandPath }

function Release-KratimaLock {
  if ($global:KratimaLockStream) {
    try { $global:KratimaLockStream.Close() } catch {}
    $global:KratimaLockStream = $null
    Remove-Item $KratimaLockPath -Force -ErrorAction SilentlyContinue
  }
}

function Enter-KratimaLock {
  if ($global:KratimaLockStream) { return }
  try {
    # FileShare.Read: a doua fereastra poate citi PID-ul, dar nu poate
    # deschide fisierul pentru scriere cat timp prima lucreaza.
    $stream = [System.IO.File]::Open(
      $KratimaLockPath,
      [System.IO.FileMode]::OpenOrCreate,
      [System.IO.FileAccess]::ReadWrite,
      [System.IO.FileShare]::Read)
  } catch [System.IO.IOException] {
    $ownerPid = ""
    try {
      $lockText = [System.IO.File]::ReadAllText($KratimaLockPath)
      if ($lockText -match "PID=(\d+)") { $ownerPid = $Matches[1] }
    } catch {}
    Write-Host ""
    Write-Host "Kratima se descarca/actualizeaza deja intr-o alta fereastra."
    if ($ownerPid) {
      Write-Host "Fereastra care lucreaza are PID $ownerPid."
    }
    Write-Host "Nu am pornit a doua rulare si nu am atins descarcarea."
    Write-Host "Inchide aceasta fereastra si asteapta fereastra deja deschisa."
    Write-Host "Daca sunt mai multe ferestre negre Kratima, inchide-le pe celelalte si lasa una singura."
    $null = Read-Host "Apasa Enter pentru a inchide aceasta fereastra"
    exit 0
  } catch {
    Write-Host ""
    Write-Host "Nu pot crea fisierul de blocare al Kratimei: $_"
    Write-Host "Verifica daca folderul Kratima-Workspace poate fi scris, apoi ruleaza o singura data."
    $null = Read-Host "Apasa Enter pentru a inchide aceasta fereastra"
    exit 1
  }
  $global:KratimaLockStream = $stream
  try {
    $stream.SetLength(0)
    $lockText = "PID=$PID" + [Environment]::NewLine +
      "Pornit=" + (Get-Date).ToString("o") + [Environment]::NewLine +
      "Script=$KratimaScriptName" + [Environment]::NewLine
    $bytes = [System.Text.Encoding]::ASCII.GetBytes($lockText)
    $stream.Write($bytes, 0, $bytes.Length)
    $stream.Flush()
  } catch {}
}
Enter-KratimaLock

function Get-RamGB {
  try {
    $bytes = (Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory
    return [math]::Round($bytes / 1GB, 1)
  } catch { return 0 }
}

function Get-GpuInfo {
  $info = @{ Name = ""; VramGB = 0; Nvidia = $false }
  $smi = Get-Command nvidia-smi -ErrorAction SilentlyContinue
  if ($smi) {
    try {
      $line = & nvidia-smi --query-gpu=name,memory.total --format=csv,noheader,nounits 2>$null |
        Select-Object -First 1
      if ($line) {
        $parts = $line -split ","
        $info.Name = $parts[0].Trim()
        $info.VramGB = [math]::Round(([double]$parts[1].Trim()) / 1024, 1)
        $info.Nvidia = $true
      }
    } catch {}
  }
  if (-not $info.Name) {
    try {
      $gpu = Get-CimInstance Win32_VideoController |
        Sort-Object AdapterRAM -Descending | Select-Object -First 1
      if ($gpu) {
        $info.Name = $gpu.Name
        if ($gpu.AdapterRAM -gt 0) {
          $info.VramGB = [math]::Round($gpu.AdapterRAM / 1GB, 1)
        }
        if ($gpu.Name -match "NVIDIA|GeForce|Quadro|RTX|GTX") {
          $info.Nvidia = $true
        }
      }
    } catch {}
  }
  return $info
}

function Choose-ModelSpec($ramGB, $vramGB) {
  if ($vramGB -ge 8 -and $ramGB -ge 16) {
    return @{
      Label = "Qwen3-VL 8B (varianta mare)"
      Alias = "Qwen3VL-8B-Instruct"
      Repo = "Qwen/Qwen3-VL-8B-Instruct-GGUF"
      ModelFile = "Qwen3VL-8B-Instruct-Q4_K_M.gguf"
      ModelBytes = 5027784800
      MmprojFile = "mmproj-Qwen3VL-8B-Instruct-Q8_0.gguf"
      MmprojBytes = 752289728
    }
  }
  return @{
    Label = "Qwen3-VL 4B (varianta mica)"
    Alias = "Qwen3VL-4B-Instruct"
    Repo = "Qwen/Qwen3-VL-4B-Instruct-GGUF"
    ModelFile = "Qwen3VL-4B-Instruct-Q4_K_M.gguf"
    ModelBytes = 2497281664
    MmprojFile = "mmproj-Qwen3VL-4B-Instruct-Q8_0.gguf"
    MmprojBytes = 453974304
  }
}

function Choose-Backend($gpu) {
  if ($gpu.Nvidia) { return "cuda" }
  if ($gpu.Name -match "Radeon RX|Intel.*Arc|Arc A") { return "vulkan" }
  return "cpu"
}

function Format-GB($bytes) {
  return [math]::Round($bytes / 1GB, 2)
}

function Get-FileSizeOrZero($path) {
  if (Test-Path $path) { return (Get-Item $path).Length }
  return 0
}

function Format-DownloadProgress($bytes, $expectedBytes) {
  if ($expectedBytes -gt 0) {
    $percent = [math]::Round((100.0 * $bytes / $expectedBytes), 1)
    return "$(Format-GB $bytes) din $(Format-GB $expectedBytes) GB ($percent%)"
  }
  return "$(Format-GB $bytes) GB"
}

function Write-PartLockedMessage($part) {
  Write-Host ""
  Write-Host "Fisierul partial este blocat de alt proces:"
  Write-Host "  $part"
  Write-Host "Inchide celelalte ferestre negre Kratima si lasa una singura,"
  Write-Host "apoi ruleaza o singura data DESCHIDE-KRATIMA.bat."
  Write-Host "Nu sterge fisierul .part: descarcarea se reia de unde a ramas."
}

function Test-PartLocked($part) {
  try {
    $stream = [System.IO.File]::Open(
      $part,
      [System.IO.FileMode]::OpenOrCreate,
      [System.IO.FileAccess]::ReadWrite,
      [System.IO.FileShare]::None)
    $stream.Close()
    return $false
  } catch {
    return $true
  }
}

function Move-PartToDestination($part, $dest) {
  try {
    Move-Item -Path $part -Destination $dest -Force
    return $true
  } catch {
    Write-Host ""
    Write-Host "Fisierul descarcat este gata, dar nu il pot muta la locul lui: $_"
    Write-Host "Inchide celelalte ferestre negre Kratima si lasa una singura,"
    Write-Host "apoi ruleaza o singura data DESCHIDE-KRATIMA.bat."
    Write-Host "Descarcarea nu se pierde: fisierul .part ramane pe loc."
    return $false
  }
}

# Rezerva fara curl.exe, tot cu reluare: cere serverului doar partea
# lipsa (Range) si o adauga la fisierul .part. Nu suprascrie niciodata
# progresul deja descarcat. Codurile intoarse imita curl: 0 gata,
# 18/56 conexiune intrerupta, 22 eroare HTTP, 33 reluare refuzata.
function Download-PartWithoutCurl($url, $part, $expectedBytes) {
  $offset = Get-FileSizeOrZero $part
  $response = $null
  $responseStream = $null
  $fileStream = $null
  try {
    try {
      [System.Net.ServicePointManager]::SecurityProtocol =
        [System.Net.SecurityProtocolType]::Tls12
    } catch {}
    $request = [System.Net.WebRequest]::Create($url)
    $request.AllowAutoRedirect = $true
    $request.Timeout = 30000
    $request.ReadWriteTimeout = 120000
    $request.UserAgent = "Kratima"
    if ($offset -gt 0) { $request.AddRange([long]$offset) }
    $response = $request.GetResponse()
    if ($offset -gt 0 -and [int]$response.StatusCode -ne 206) {
      return 33
    }
    $responseStream = $response.GetResponseStream()
    $fileStream = [System.IO.File]::Open(
      $part,
      [System.IO.FileMode]::Append,
      [System.IO.FileAccess]::Write,
      [System.IO.FileShare]::None)
    $buffer = New-Object byte[] 1048576
    $total = $offset
    $lastReport = Get-Date
    while (($read = $responseStream.Read($buffer, 0, $buffer.Length)) -gt 0) {
      $fileStream.Write($buffer, 0, $read)
      $total += $read
      if (((Get-Date) - $lastReport).TotalSeconds -ge 5) {
        Write-Host "  Descarcat: $(Format-DownloadProgress $total $expectedBytes)"
        $lastReport = Get-Date
      }
    }
    $fileStream.Flush()
    if ($expectedBytes -gt 0 -and $total -lt $expectedBytes) { return 18 }
    if ($total -le 0) { return 18 }
    return 0
  } catch [System.Net.WebException] {
    $status = 0
    if ($_.Exception.Response) {
      $status = [int]$_.Exception.Response.StatusCode
    }
    if ($status -eq 416) { return 33 }
    if ($status -ge 400) { return 22 }
    return 56
  } catch {
    return 56
  } finally {
    if ($fileStream) { try { $fileStream.Close() } catch {} }
    if ($responseStream) { try { $responseStream.Close() } catch {} }
    if ($response) { try { $response.Close() } catch {} }
  }
}

function Download-File($url, $dest, $label, $expectedBytes) {
  if (Test-Path $dest) {
    $size = (Get-Item $dest).Length
    if ($expectedBytes -gt 0 -and $size -eq $expectedBytes) {
      Write-Host "  $label : deja descarcat."
      return $true
    }
    if ($expectedBytes -le 0 -and $size -gt 0) {
      Write-Host "  $label : deja descarcat."
      return $true
    }
  }
  $dir = Split-Path -Parent $dest
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  $part = "$dest.part"
  $partSize = Get-FileSizeOrZero $part
  if ($expectedBytes -gt 0 -and $partSize -eq $expectedBytes) {
    if (-not (Move-PartToDestination $part $dest)) { return $false }
    Write-Host "  $label : deja descarcat."
    return $true
  }
  if ($expectedBytes -gt 0 -and $partSize -gt $expectedBytes) {
    # Mai mare decat fisierul asteptat nu poate deveni corect prin
    # reluare; il pastram deoparte, nu il stergem.
    $aside = "$part.vechi-" + (Get-Date -Format "yyyyMMdd-HHmmss")
    try {
      Move-Item -Path $part -Destination $aside -Force
      Write-Host "Fisierul partial era mai mare decat cel asteptat;"
      Write-Host "l-am pastrat ca $aside si reiau curat."
      $partSize = 0
    } catch {
      Write-PartLockedMessage $part
      return $false
    }
  }
  Write-Host ""
  if ($expectedBytes -gt 0) {
    Write-Host "Descarc $label ($(Format-GB $expectedBytes) GB) - o singura data..."
  } else {
    Write-Host "Descarc $label - o singura data..."
  }
  if ($partSize -gt 0) {
    Write-Host "Reiau de unde a ramas: $(Format-DownloadProgress $partSize $expectedBytes)."
  }
  $curl = Get-Command curl.exe -ErrorAction SilentlyContinue
  if (-not $curl) {
    Write-Host "curl.exe nu exista pe acest Windows; folosesc descarcarea"
    Write-Host "cu reluare din PowerShell, tot fara sa pierd progresul."
  }
  # Reluare automata: fiecare incercare continua fisierul .part
  # (curl -C -), inclusiv dupa Connection was reset. Nicio cale nu
  # mai suprascrie .part de la zero.
  $maxAttempts = 12
  $attemptsWithoutProgress = 0
  $useResume = $true
  $ok = $false
  for ($attempt = 1; $attempt -le $maxAttempts; $attempt++) {
    $before = Get-FileSizeOrZero $part
    if ($expectedBytes -gt 0 -and $before -eq $expectedBytes) {
      $ok = $true
      break
    }
    if (Test-PartLocked $part) {
      Write-PartLockedMessage $part
      return $false
    }
    if ($attempt -gt 1) {
      Write-Host "Reiau descarcarea de la $(Format-DownloadProgress $before $expectedBytes)..."
    }
    $exitCode = 56
    if ($curl) {
      if ($useResume) {
        & curl.exe -L --fail --progress-bar --connect-timeout 30 --speed-limit 1024 --speed-time 120 -C - -o $part $url
      } else {
        & curl.exe -L --fail --progress-bar --connect-timeout 30 --speed-limit 1024 --speed-time 120 -o $part $url
      }
      $exitCode = $LASTEXITCODE
    } else {
      $exitCode = Download-PartWithoutCurl $url $part $expectedBytes
    }
    $after = Get-FileSizeOrZero $part
    if ($expectedBytes -gt 0 -and $after -eq $expectedBytes) {
      $ok = $true
      break
    }
    if ($exitCode -eq 0 -and $expectedBytes -le 0 -and $after -gt 0) {
      $ok = $true
      break
    }
    if ($after -gt $before) {
      $attemptsWithoutProgress = 0
    } else {
      $attemptsWithoutProgress++
    }
    if ($exitCode -eq 23) {
      Write-Host ""
      Write-Host "Nu pot scrie in fisierul partial (blocat de alt proces sau disc plin)."
      Write-PartLockedMessage $part
      Write-Host "Verifica si spatiul liber pe disc."
      return $false
    }
    if ($exitCode -eq 22) {
      Write-Host ""
      Write-Host "Serverul a refuzat descarcarea (eroare HTTP). Progresul e"
      Write-Host "pastrat in fisierul .part; incearca mai tarziu, o singura data."
      return $false
    }
    if ($exitCode -eq 33) {
      if ($after -eq 0 -and $useResume) {
        # Serverul nu accepta reluarea de la zero; nu e progres de
        # pierdut, deci incercam o data fara -C -.
        $useResume = $false
        $attemptsWithoutProgress = 0
        Write-Host "Serverul nu accepta reluarea de la zero; descarc direct."
        continue
      }
      Write-Host ""
      Write-Host "Serverul nu accepta reluarea descarcarii. Progresul e pastrat"
      Write-Host "in fisierul .part; incearca mai tarziu, o singura data."
      return $false
    }
    if ($attempt -ge $maxAttempts -or $attemptsWithoutProgress -ge 3) {
      break
    }
    $delay = [math]::Min(30, 5 * $attempt)
    Write-Host ""
    Write-Host "Conexiunea s-a intrerupt. Progresul e pastrat:"
    Write-Host "  $(Format-DownloadProgress $after $expectedBytes)"
    Write-Host "Reiau automat in $delay secunde (incercarea $($attempt + 1) din $maxAttempts)..."
    Start-Sleep -Seconds $delay
  }
  if (-not $ok) {
    $after = Get-FileSizeOrZero $part
    Write-Host ""
    Write-Host "Descarcarea nu a reusit inca. Progresul e pastrat:"
    Write-Host "  $(Format-DownloadProgress $after $expectedBytes)"
    Write-Host "Verifica internetul, inchide celelalte ferestre negre Kratima"
    Write-Host "si ruleaza o singura data DESCHIDE-KRATIMA.bat; descarcarea"
    Write-Host "se reia de unde a ramas, nu de la zero. Nu sterge fisierul .part."
    return $false
  }
  if ($expectedBytes -gt 0) {
    $size = Get-FileSizeOrZero $part
    if ($size -ne $expectedBytes) {
      Write-Host "Fisierul descarcat e incomplet ($size din $expectedBytes octeti)."
      Write-Host "Ruleaza o singura data DESCHIDE-KRATIMA.bat; descarcarea se reia."
      return $false
    }
  }
  if (-not (Move-PartToDestination $part $dest)) { return $false }
  Write-Host "  $label : gata."
  return $true
}

function Ensure-Engine($backend) {
  $exe = Join-Path $EngineDir "llama-server.exe"
  $marker = Join-Path $EngineDir ".kratima-backend"
  if ((Test-Path $exe) -and (Test-Path $marker) -and
      ((Get-Content $marker -Raw).Trim() -eq "$backend-$LlamaVersion")) {
    return $exe
  }
  if (-not (Test-Path $EngineDir)) {
    New-Item -ItemType Directory -Path $EngineDir -Force | Out-Null
  }
  $base = "https://github.com/ggml-org/llama.cpp/releases/download/$LlamaVersion"
  $zips = @()
  switch ($backend) {
    "cuda" {
      $zips = @(
        @{ Name = "llama-$LlamaVersion-bin-win-cuda-12.4-x64.zip"
           Label = "motorul AI pentru placa NVIDIA (llama.cpp)" },
        @{ Name = "cudart-llama-bin-win-cuda-12.4-x64.zip"
           Label = "bibliotecile NVIDIA ale motorului" }
      )
    }
    "vulkan" {
      $zips = @(
        @{ Name = "llama-$LlamaVersion-bin-win-vulkan-x64.zip"
           Label = "motorul AI pentru placa video (llama.cpp)" }
      )
    }
    default {
      $zips = @(
        @{ Name = "llama-$LlamaVersion-bin-win-cpu-x64.zip"
           Label = "motorul AI pentru procesor (llama.cpp)" }
      )
    }
  }
  foreach ($zip in $zips) {
    $zipPath = Join-Path $EngineDir $zip.Name
    $got = Download-File "$base/$($zip.Name)" $zipPath $zip.Label 0
    if (-not $got) { return $null }
    Write-Host "  Despachetez $($zip.Name)..."
    try {
      Expand-Archive -Path $zipPath -DestinationPath $EngineDir -Force
    } catch {
      Write-Host "Despachetarea a esuat: $_"
      return $null
    }
    Remove-Item $zipPath -Force -ErrorAction SilentlyContinue
  }
  if (-not (Test-Path $exe)) {
    Write-Host "Motorul nu s-a despachetat corect (lipseste llama-server.exe)."
    return $null
  }
  Set-Content -Path $marker -Value "$backend-$LlamaVersion" -Encoding ASCII
  return $exe
}

function Ensure-ModelFiles($spec) {
  $base = "https://huggingface.co/$($spec.Repo)/resolve/main"
  $modelPath = Join-Path $ModelDir $spec.ModelFile
  $mmprojPath = Join-Path $ModelDir $spec.MmprojFile
  $okModel = Download-File "$base/$($spec.ModelFile)" $modelPath "modelul $($spec.Label)" $spec.ModelBytes
  if (-not $okModel) { return $null }
  $okMmproj = Download-File "$base/$($spec.MmprojFile)" $mmprojPath "proiectorul vizual al modelului (pentru imagini de partituri)" $spec.MmprojBytes
  if (-not $okMmproj) { return $null }
  return @{ Model = $modelPath; Mmproj = $mmprojPath }
}

function Test-EngineApi {
  try {
    $null = Invoke-RestMethod -Uri "$EngineUrl/health" -TimeoutSec 3
    return $true
  } catch {
    # 503 = motorul porneste si modelul se incarca inca.
    if ($_.Exception.Response -and
        [int]$_.Exception.Response.StatusCode -eq 503) { return $true }
    return $false
  }
}

function Test-EngineReady {
  try {
    $null = Invoke-RestMethod -Uri "$EngineUrl/health" -TimeoutSec 3
    return $true
  } catch { return $false }
}

function Stop-Engine {
  try {
    Get-Process -Name "llama-server" -ErrorAction SilentlyContinue |
      Where-Object { $_.Path -and $_.Path.StartsWith($EngineDir) } |
      Stop-Process -Force -ErrorAction SilentlyContinue
  } catch {}
}

function Start-Engine($exe, $spec, $files, $backend) {
  if (Test-EngineReady) { return $true }
  Stop-Engine
  Start-Sleep -Milliseconds 500
  $ngl = 0
  if ($backend -ne "cpu") { $ngl = 99 }
  # Fire CPU potrivite calculatorului (pe Intel Iris Xe modelul ruleaza
  # pe procesor): toate procesoarele logice, un singur slot de generare.
  # Modelul ramane incarcat intre cereri: procesul din fundal e refolosit
  # la fiecare deschidere, nu se reincarca.
  $threads = [Environment]::ProcessorCount
  if ($threads -lt 2) { $threads = 2 }
  if ($threads -gt 16) { $threads = 16 }
  $serverArgs = @(
    "-m", ('"' + $files.Model + '"'),
    "--mmproj", ('"' + $files.Mmproj + '"'),
    "--alias", $spec.Alias,
    "--host", "127.0.0.1",
    "--port", "$EnginePort",
    "-c", "8192",
    "-ngl", "$ngl",
    "-t", "$threads",
    "--threads-batch", "$threads",
    "--parallel", "1"
  )
  Write-Host "Pornesc motorul AI inclus in fundal ($EngineUrl)..."
  try {
    Start-Process -FilePath $exe -ArgumentList $serverArgs -WindowStyle Hidden -RedirectStandardOutput (Join-Path $EngineDir "motor.log") -RedirectStandardError (Join-Path $EngineDir "motor-erori.log")
  } catch {
    Write-Host "Motorul nu a putut porni: $_"
    return $false
  }
  Write-Host "Astept sa se incarce modelul (poate dura un minut)..."
  for ($i = 0; $i -lt 120; $i++) {
    Start-Sleep -Seconds 2
    if (Test-EngineReady) { return $true }
    if ($i % 15 -eq 14) { Write-Host "  inca se incarca..." }
  }
  Write-Host "Motorul nu raspunde inca. Jurnalul e in motor\motor-erori.log."
  return $false
}

function Write-ModelConfig($spec, $backend, $ramGB, $gpu) {
  $config = [ordered]@{
    engine = "llama.cpp $LlamaVersion (inclus in Kratima)"
    backend = $backend
    model = $spec.Label
    modelFile = $spec.ModelFile
    mmprojFile = $spec.MmprojFile
    engineUrl = $EngineUrl
    ramGB = $ramGB
    vramGB = $gpu.VramGB
    gpu = $gpu.Name
    detectedAt = (Get-Date).ToString("o")
    rule = "Qwen3-VL 8B daca VRAM >= 8 GB si RAM >= 16 GB, altfel 4B; motor CUDA pe NVIDIA, Vulkan pe Radeon RX/Intel Arc, altfel procesor"
  }
  $path = Join-Path $Root "kratima-model.json"
  $config | ConvertTo-Json | Set-Content -Path $path -Encoding UTF8
  return $path
}

function Invoke-KratimaAiSetup {
  Write-Host "Kratima - motorul AI inclus (fara instalari separate)"
  $ramGB = Get-RamGB
  $gpu = Get-GpuInfo
  $spec = Choose-ModelSpec $ramGB $gpu.VramGB
  $backend = Choose-Backend $gpu
  Write-Host "  RAM: $ramGB GB"
  if ($gpu.Name) {
    Write-Host "  Placa video: $($gpu.Name) (VRAM aproximativ $($gpu.VramGB) GB)"
  } else {
    Write-Host "  Placa video: nedetectata (modelul ruleaza pe procesor, mai lent)"
  }
  Write-Host "  Model ales: $($spec.Label)"
  Write-Host "  Motor ales: llama.cpp ($backend)"
  if (Test-EngineReady) {
    Write-ModelConfig $spec $backend $ramGB $gpu | Out-Null
    Write-Host "Motorul AI ruleaza deja; chatul local e conectat."
    return $true
  }
  $files = Ensure-ModelFiles $spec
  if (-not $files) { return $false }
  $exe = Ensure-Engine $backend
  if (-not $exe) { return $false }
  $ready = Start-Engine $exe $spec $files $backend
  if (-not $ready -and $backend -ne "cpu") {
    Write-Host ""
    Write-Host "Varianta pe placa video nu a pornit; trec pe procesor."
    $backend = "cpu"
    $exe = Ensure-Engine $backend
    if ($exe) { $ready = Start-Engine $exe $spec $files $backend }
  }
  Write-ModelConfig $spec $backend $ramGB $gpu | Out-Null
  if ($ready) {
    Write-Host ""
    Write-Host "Gata: chatul AI local din Kratima foloseste $($spec.Label),"
    Write-Host "rulat de motorul inclus. De acum functioneaza offline."
  }
  return $ready
}
`;

const PS_START_ENGINE = PS_AI_COMMON + String.raw`
$ok = Invoke-KratimaAiSetup
Write-Host ""
if ($ok) { Write-Host "Motorul AI e pornit. Poti deschide Kratima cu DESCHIDE-KRATIMA.bat." }
Release-KratimaLock
Read-Host "Apasa Enter pentru a inchide"
`;

const PS_STOP_ENGINE = String.raw`# Kratima - opreste motorul AI inclus din fundal.
$ErrorActionPreference = "Continue"
$Root = Split-Path -Parent $PSScriptRoot
if (-not $Root) { $Root = Get-Location }
$EngineDir = Join-Path $Root "motor"
$found = $false
Get-Process -Name "llama-server" -ErrorAction SilentlyContinue |
  Where-Object { $_.Path -and $_.Path.StartsWith($EngineDir) } |
  ForEach-Object {
    $found = $true
    Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue
  }
if ($found) {
  Write-Host "Motorul AI al Kratimei a fost oprit."
} else {
  Write-Host "Motorul AI nu rula."
}
Start-Sleep -Seconds 2
`;


// ---- Pipeline Neanes -> Kratima (folderul neanes/) ----
// Stefan salveaza din Neanes fisierele .byz/.byzx in neanes/;
// watcher-ul (pornit o data cu DESCHIDE-KRATIMA.bat, single-instance)
// detecteaza fiecare salvare, compara versiunea noua cu cea
// anterioara element cu element si scrie activitatea de scriere in
// memoria activa a subagentilor + raport in rapoarte/. Nimic nu
// pleaca de pe calculator. Script ASCII (PowerShell 5.1).
const PS_NEANES_WATCH = String.raw`
param([switch]$Once)
$ErrorActionPreference = "SilentlyContinue"
$Root = Split-Path -Parent $PSScriptRoot
$WatchDir = Join-Path $Root "neanes"
$StatePath = Join-Path $Root "actualizari\stare-neanes.json"
$DatePath = Join-Path $Root "date\date.json"
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
foreach ($d in @($WatchDir, (Join-Path $Root "rapoarte"),
    (Join-Path $Root "actualizari"), (Join-Path $Root "date"),
    (Join-Path $Root "invatare\memorie-activa"))) {
  if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
}
$mutex = New-Object System.Threading.Mutex($false, "KratimaNeanesWatcher")
if (-not $mutex.WaitOne(0)) { exit 0 }

function Get-Signatures($path) {
  try {
    $json = Get-Content $path -Raw -Encoding UTF8 | ConvertFrom-Json
    $elements = @()
    if ($json.elements) { $elements = @($json.elements) }
    elseif ($json.score -and $json.score.elements) { $elements = @($json.score.elements) }
    $sigs = @()
    foreach ($el in $elements) {
      $copy = $el.PSObject.Copy()
      $copy.PSObject.Properties.Remove("id")
      $sigs += ($copy | ConvertTo-Json -Compress -Depth 6)
    }
    return $sigs
  } catch { return @() }
}
function Get-Label($sig) {
  try {
    $el = $sig | ConvertFrom-Json
    if ($el.elementType -eq "Note") { return "neuma $($el.quantitativeNeume)" }
    if ($el.elementType -eq "Martyria") { return "martirie $($el.note)" }
    return "$($el.elementType)"
  } catch { return "element" }
}
function Add-Memory($agent, $kind, $title, $body, $source) {
  $stamp = (Get-Date).ToUniversalTime().ToString("o")
  $entry = [ordered]@{ agent = $agent; kind = $kind; title = $title;
    body = $body; source = $source; updatedAt = $stamp }
  # date/date.json (exportul/importul workspace-ului)
  try {
    if (Test-Path $DatePath) {
      $data = Get-Content $DatePath -Raw -Encoding UTF8 | ConvertFrom-Json
      $mem = @()
      if ($data.agentMemory) { $mem = @($data.agentMemory) }
      $exists = $mem | Where-Object { $_.agent -eq $agent -and $_.title -eq $title }
      if (-not $exists) {
        $mem += [pscustomobject]$entry
        $data | Add-Member -NotePropertyName agentMemory -NotePropertyValue $mem -Force
        [IO.File]::WriteAllText($DatePath, ($data | ConvertTo-Json -Depth 12), $Utf8NoBom)
      }
    }
  } catch { }
  # invatare/memorie-activa/<agent>.json
  try {
    $memPath = Join-Path $Root "invatare\memorie-activa\$agent.json"
    $entries = @()
    if (Test-Path $memPath) {
      $existing = Get-Content $memPath -Raw -Encoding UTF8 | ConvertFrom-Json
      if ($existing.entries) { $entries = @($existing.entries) }
    }
    $exists = $entries | Where-Object { $_.title -eq $title }
    if (-not $exists) {
      $entries += [pscustomobject]$entry
      $out = [ordered]@{ agent = $agent; updatedAt = $stamp; entries = $entries }
      [IO.File]::WriteAllText($memPath, ($out | ConvertTo-Json -Depth 8), $Utf8NoBom)
    }
  } catch { }
}

function Invoke-NeanesScan {
  $state = @{}
  if (Test-Path $StatePath) {
    try {
      $raw = Get-Content $StatePath -Raw -Encoding UTF8 | ConvertFrom-Json
      foreach ($prop in $raw.PSObject.Properties) { $state[$prop.Name] = $prop.Value }
    } catch { }
  }
  $files = @(Get-ChildItem $WatchDir -File -Include *.byzx, *.byztex, *.byz -Recurse |
    Where-Object { $_.Name -ne "CITESTE-MA.txt" })
  foreach ($file in $files) {
    $hash = (Get-FileHash $file.FullName -Algorithm SHA256).Hash
    $prev = $state[$file.Name]
    if ($prev -and $prev.hash -eq $hash) { continue }
    $sigs = @(Get-Signatures $file.FullName)
    $prevSigs = @()
    if ($prev -and $prev.signatures) { $prevSigs = @($prev.signatures) }
    $added = @(); $removed = @()
    $pool = [System.Collections.ArrayList]@($prevSigs)
    foreach ($sig in $sigs) {
      $idx = $pool.IndexOf($sig)
      if ($idx -ge 0) { $pool.RemoveAt($idx) } else { $added += $sig }
    }
    $removed = @($pool)
    $stamp = Get-Date -Format "yyyy-MM-dd HH:mm"
    $source = "Neanes, $($file.Name), $stamp"
    $lines = @()
    $lines += "Sesiune Neanes detectata: $($file.Name) ($stamp)"
    if ($prevSigs.Count -eq 0) {
      $lines += "Versiune noua: $($sigs.Count) elemente. Subagentii au memorat structura."
    } else {
      $lines += "Activitate: $($added.Count) elemente noi/modificate, $($removed.Count) sterse/modificate."
      foreach ($sig in ($added | Select-Object -First 20)) {
        $lines += "  + $(Get-Label $sig)"
      }
      foreach ($sig in ($removed | Select-Object -First 20)) {
        $lines += "  - $(Get-Label $sig)"
      }
    }
    $gorgonBelow = @($sigs | Where-Object { $_ -match 'GorgonBelow|gorgonBelow' }).Count
    if ($gorgonBelow -gt 0) {
      $lines += "Sugestie galbena de aliniere: $gorgonBelow gorgon sub neuma; regula ta e gorgonul deasupra. Fara corectie automata."
    }
    $summary = $lines -join [Environment]::NewLine
    foreach ($agent in @("sintaxa", "paleta-contextuala", "asezare", "text")) {
      Add-Memory $agent "lectie" "Neanes $($file.Name) $stamp" $summary $source
    }
    if (@($added | Where-Object { $_ -match 'Martyria' }).Count -gt 0) {
      Add-Memory "martirii" "lectie" "Neanes martirii $($file.Name) $stamp" $summary $source
    }
    $reportPath = Join-Path $Root ("rapoarte\neanes-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".txt")
    [IO.File]::WriteAllText($reportPath, $summary, $Utf8NoBom)
    $state[$file.Name] = [pscustomobject]@{ hash = $hash; signatures = $sigs; updatedAt = $stamp }
  }
  [IO.File]::WriteAllText($StatePath, ($state | ConvertTo-Json -Depth 6), $Utf8NoBom)
}

if ($Once) { Invoke-NeanesScan; exit 0 }
while ($true) { Invoke-NeanesScan; Start-Sleep -Seconds 5 }
`;

const PS_LAUNCH = PS_AI_COMMON + String.raw`
# Evolutia automata la deschidere, fara pasi in plus: daca exista
# documente noi in documente-noi\ sau setul-test din test\ nu a fost
# inca masurat, pipeline-ul complet ruleaza singur (analiza, invatare,
# evaluare, blocare la scadere, raport). Altfel, doar sincronizarea
# fisierelor editabile din actualizari\, fara reinstalare.
# ACTUALIZEAZA-KRATIMA.bat ramane pentru rularea manuala oricand.
try {
  $newDocs = @(Get-ChildItem (Join-Path $Root "documente-noi") -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -ne "CITESTE-MA.txt" })
  $testDocs = @(Get-ChildItem (Join-Path $Root "test") -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -ne "CITESTE-MA.txt" })
  $statePath = Join-Path $Root "actualizari\stare-pipeline.json"
  $unevaluated = $false
  if ($testDocs.Count -gt 0) {
    $unevaluated = $true
    if (Test-Path $statePath) {
      try {
        $pipelineState = Get-Content $statePath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($pipelineState.lastEvaluation) { $unevaluated = $false }
      } catch { }
    }
  }
  if ($newDocs.Count -gt 0 -or $unevaluated) {
    Write-Host "Evolutie automata: am gasit $($newDocs.Count) documente noi; rulez pipeline-ul singur, fara pasi in plus..."
    & (Join-Path $PSScriptRoot "actualizeaza-kratima.ps1") -AutomatLaDeschidere
  } else {
    & (Join-Path $PSScriptRoot "actualizeaza-kratima.ps1") -LaPornire
  }
} catch {
  Write-Host "Sincronizarea din workspace nu a reusit: $_"
  Write-Host "Editorul se deschide oricum, cu datele salvate local."
}
# Deschide editorul intai (merge offline), apoi porneste motorul AI
# inclus: la prima rulare descarcarea poate dura cateva minute (cu
# bara de progres in aceasta fereastra), dar editorul e deja deschis
# si starea din fila Chat se actualizeaza singura.
try {
  Start-Process powershell -WindowStyle Hidden -ArgumentList @(
    "-NoProfile", "-ExecutionPolicy", "Bypass",
    "-File", (Join-Path $PSScriptRoot "urmareste-neanes.ps1"))
  Write-Host "Pipeline Neanes pornit: salveaza .byzx in folderul neanes\ si subagentii vad activitatea."
} catch { }
$indexPath = Join-Path $Root "index.html"
if (Test-Path $indexPath) { Start-Process $indexPath }
if (Test-EngineReady) {
  Write-Host "Kratima: editor deschis, motorul AI inclus ruleaza deja."
  Start-Sleep -Seconds 2
} else {
  $ok = Invoke-KratimaAiSetup
  Write-Host ""
  if ($ok) {
    Write-Host "Editorul e deschis; fila Chat e conectat la model."
  } else {
    Write-Host "Editorul e deschis offline. Pentru chatul AI, verifica"
    Write-Host "internetul (doar la prima descarcare) si ruleaza din nou"
    Write-Host "DESCHIDE-KRATIMA.bat sau PORNESTE-MOTORUL-AI.bat."
  }
  Release-KratimaLock
  Read-Host "Apasa Enter pentru a inchide aceasta fereastra"
}
`;


// ---- Pipeline-ul local din workspace (ACTUALIZEAZA-KRATIMA.bat) ----
// Lucrul principal e local; actualizarile intra prin pipeline:
// documente-noi/ -> analiza cu modelul local (llama.cpp) +
// administratorul fidel Theoreticon -> propuneri de verificat in
// editor -> corectii confirmate in invatare/ (set etichetat) ->
// evaluare obiectiva pe test/ (neatins la invatare) -> raport in
// rapoarte/. Daca evaluarea scade, actualizarea NU se aplica.
// Fisierele editabile din actualizari/ sunt preluate la pornire
// (-LaPornire, din DESCHIDE-KRATIMA.bat), fara reinstalare.
// Revenirea: -Revenire (REVENIRE-KRATIMA.bat) sau tabul Actualizari.
// Sincronizarea web/GitHub doar la cererea lui Stefan: pachetul de
// actualizare generat in actualizari/ + export/import date.json.
// Scriptul e ASCII (PowerShell 5.1 citeste .ps1 fara BOM ca ANSI).
const PS_PIPELINE = "param([switch]$LaPornire, [switch]$Revenire, [switch]$AutomatLaDeschidere)\r\n" +
  PS_AI_COMMON + String.raw`
# ================= Pipeline local Kratima =================
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$Folders = @("documente-noi", "partituri", "partituri\de-verificat",
  "corpus", "invatare", "test", "rapoarte", "actualizari",
  "actualizari\propuneri", "actualizari\istoric", "date")
foreach ($folder in $Folders) {
  $path = Join-Path $Root $folder
  if (-not (Test-Path $path)) {
    New-Item -ItemType Directory -Path $path -Force | Out-Null
  }
}
$StatePath = Join-Path $Root "actualizari\stare-pipeline.json"
$DatePath = Join-Path $Root "date\date.json"
$IndexPath = Join-Path $Root "index.html"

function Read-JsonOrNull($path) {
  if (-not (Test-Path $path)) { return $null }
  try {
    $text = [System.IO.File]::ReadAllText($path, [System.Text.Encoding]::UTF8)
    if (-not $text.Trim()) { return $null }
    return ($text | ConvertFrom-Json)
  } catch { return $null }
}
function Write-JsonFile($path, $obj, $depth) {
  if (-not $depth) { $depth = 12 }
  $json = $obj | ConvertTo-Json -Depth $depth
  [System.IO.File]::WriteAllText($path, $json, $Utf8NoBom)
}
function Get-Prop($obj, $name) {
  if ($null -eq $obj) { return $null }
  $prop = $obj.PSObject.Properties[$name]
  if ($prop) { return $prop.Value }
  return $null
}
function Set-Prop($obj, $name, $value) {
  $prop = $obj.PSObject.Properties[$name]
  if ($prop) { $prop.Value = $value }
  else { $obj | Add-Member -NotePropertyName $name -NotePropertyValue $value }
}
function Load-State {
  $state = Read-JsonOrNull $StatePath
  if (-not $state) {
    $state = [pscustomobject]@{
      version = 1; history = @(); baseline = $null
      lastEvaluation = $null; processed = [pscustomobject]@{}
      syncHash = ""
    }
  }
  if (-not (Get-Prop $state "processed")) {
    Set-Prop $state "processed" ([pscustomobject]@{})
  }
  if ($null -eq (Get-Prop $state "history")) {
    Set-Prop $state "history" @()
  }
  return $state
}
function Load-Date {
  $data = Read-JsonOrNull $DatePath
  if (-not $data) {
    $data = [pscustomobject]@{
      format = "psaltic-workspace"; version = 1
      exportedAt = (Get-Date).ToString("o")
      documents = @(); glossary = @(); phrases = @(); corpus = @()
      corrections = @(); learningEvents = @(); placementPresets = @()
      learningDataset = @(); localRules = @()
    }
  }
  foreach ($name in @("documents", "glossary", "phrases", "corpus",
      "learningEvents", "placementPresets", "learningDataset",
      "localRules")) {
    if ($null -eq (Get-Prop $data $name)) { Set-Prop $data $name @() }
  }
  return $data
}
function Sync-PipelineIntoData($data, $state) {
  $pipeline = [pscustomobject]@{
    version = [int]$state.version
    updatedAt = (Get-Date).ToString("o")
    history = @($state.history)
    lastEvaluation = $state.lastEvaluation
    snapshots = @()
  }
  $old = Get-Prop $data "pipeline"
  if ($old -and (Get-Prop $old "snapshots")) {
    $pipeline.snapshots = @($old.snapshots)
  }
  Set-Prop $data "pipeline" $pipeline
  Set-Prop $data "exportedAt" (Get-Date).ToString("o")
}
function Inject-Editor($data) {
  if (-not (Test-Path $IndexPath)) { return $false }
  try {
    $html = [System.IO.File]::ReadAllText($IndexPath,
      [System.Text.Encoding]::UTF8)
    $json = ($data | ConvertTo-Json -Depth 14 -Compress)
    $json = $json.Replace("<", "\u003c")
    $pattern = "(?m)^var INITIAL = .*;$"
    if ($html -notmatch $pattern) { return $false }
    $replacement = "var INITIAL = " + $json + ";"
    $html = [regex]::Replace($html, $pattern,
      [System.Text.RegularExpressions.MatchEvaluator]{
        param($m) return $replacement })
    [System.IO.File]::WriteAllText($IndexPath, $html, $Utf8NoBom)
    return $true
  } catch {
    Write-Host "Editorul nu a putut fi actualizat in index.html: $_"
    return $false
  }
}
function Backup-Current($state) {
  $dir = Join-Path $Root ("actualizari\istoric\v" + [int]$state.version)
  if (Test-Path (Join-Path $dir "date.json")) { return }
  New-Item -ItemType Directory -Path $dir -Force | Out-Null
  if (Test-Path $DatePath) {
    Copy-Item $DatePath (Join-Path $dir "date.json") -Force
  }
  if (Test-Path $StatePath) {
    Copy-Item $StatePath (Join-Path $dir "stare-pipeline.json") -Force
  }
}
function Add-History($state, $entry) {
  $history = @()
  if ($state.history) { $history = @($state.history) }
  $state.history = @($history + @($entry))
}
function Merge-ListByKey($data, $name, $incoming, $keyScript) {
  if (-not $incoming) { return 0 }
  $list = @()
  if (Get-Prop $data $name) { $list = @(Get-Prop $data $name) }
  $seen = @{}
  foreach ($item in $list) { $seen[(& $keyScript $item)] = $true }
  $added = 0
  foreach ($item in @($incoming)) {
    $key = & $keyScript $item
    if (-not $seen.ContainsKey($key)) {
      $list = @($list + @($item)); $seen[$key] = $true; $added++
    }
  }
  Set-Prop $data $name $list
  return $added
}
function Merge-EditableFiles($data) {
  # Fisierele editabile din actualizari/: modificarile lui Stefan
  # intra la pornire si la actualizare, fara reinstalare.
  $added = 0
  $glosar = Read-JsonOrNull (Join-Path $Root "actualizari\glosar.json")
  if ($glosar) {
    $items = if (Get-Prop $glosar "glossary") { $glosar.glossary } else { $glosar }
    $added += Merge-ListByKey $data "glossary" $items {
      param($e) return "$($e.greek)|$($e.romanian)" }
  }
  $fraze = Read-JsonOrNull (Join-Path $Root "actualizari\fraze.json")
  if ($fraze) {
    $items = if (Get-Prop $fraze "phrases") { $fraze.phrases } else { $fraze }
    $added += Merge-ListByKey $data "phrases" $items {
      param($p) return "$($p.greek)|$($p.romanian)" }
  }
  $preseturi = Read-JsonOrNull (Join-Path $Root "actualizari\preseturi.json")
  if ($preseturi) {
    $items = if (Get-Prop $preseturi "placementPresets") {
      $preseturi.placementPresets } else { $preseturi }
    $added += Merge-ListByKey $data "placementPresets" $items {
      param($p) return "$($p.comboKey)" }
  }
  $reguli = Read-JsonOrNull (Join-Path $Root "actualizari\reguli-locale.json")
  if ($reguli) {
    $items = if (Get-Prop $reguli "rules") { $reguli.rules } else { $reguli }
    $added += Merge-ListByKey $data "localRules" $items {
      param($r) return "$($r.id)|$($r.text)" }
  }
  return $added
}
function Editable-Hash {
  $parts = @()
  foreach ($name in @("glosar.json", "fraze.json", "preseturi.json",
      "reguli-locale.json")) {
    $path = Join-Path $Root ("actualizari\" + $name)
    if (Test-Path $path) {
      $parts += (Get-FileHash $path -Algorithm SHA256).Hash
    } else { $parts += "-" }
  }
  return ($parts -join "|")
}
function Merge-Candidate($data, $candidate) {
  if (-not $candidate) { return 0 }
  $added = 0
  $added += Merge-ListByKey $data "glossary" (Get-Prop $candidate "glossary") {
    param($e) return "$($e.greek)|$($e.romanian)" }
  $added += Merge-ListByKey $data "phrases" (Get-Prop $candidate "phrases") {
    param($p) return "$($p.greek)|$($p.romanian)" }
  $added += Merge-ListByKey $data "placementPresets" (Get-Prop $candidate "placementPresets") {
      param($p) return "$($p.comboKey)" }
  $added += Merge-ListByKey $data "learningDataset" (Get-Prop $candidate "learningDataset") {
      param($e) return "$($e.id)" }
  $added += Merge-ListByKey $data "localRules" (Get-Prop $candidate "localRules") {
      param($r) return "$($r.id)|$($r.text)" }
  # Documentele: cele cu id cunoscut se actualizeaza, cele noi se adauga.
  $docs = @()
  if ($data.documents) { $docs = @($data.documents) }
  foreach ($incoming in @(Get-Prop $candidate "documents")) {
    if (-not $incoming) { continue }
    $found = $false
    for ($i = 0; $i -lt $docs.Count; $i++) {
      if ([int]$incoming.id -gt 0 -and [int]$docs[$i].id -eq [int]$incoming.id) {
        $docs[$i] = $incoming; $found = $true; $added++; break
      }
    }
    if (-not $found) {
      $exists = $docs | Where-Object {
        $_.title -eq $incoming.title -and
        $_.sourceLabel -eq $incoming.sourceLabel }
      if (-not $exists) { $docs = @($docs + @($incoming)); $added++ }
    }
  }
  Set-Prop $data "documents" $docs
  return $added
}
function Percent-Of($ok, $total) {
  if ($total -le 0) { return $null }
  return [math]::Round(($ok / $total) * 100, 1)
}
function Fmt-Percent($value) {
  if ($null -eq $value) { return "nemasurat" }
  return ("$value" + "%")
}
function Get-ModelAlias {
  try {
    $models = Invoke-RestMethod -Uri "$EngineUrl/v1/models" -TimeoutSec 5
    if ($models.data -and $models.data.Count -gt 0) {
      return $models.data[0].id
    }
  } catch {}
  return "Qwen3VL"
}
function Invoke-ModelTranscribe($imagePath) {
  $ext = [System.IO.Path]::GetExtension($imagePath).ToLower()
  $mime = "image/jpeg"
  if ($ext -eq ".png") { $mime = "image/png" }
  $bytes = [System.IO.File]::ReadAllBytes($imagePath)
  $base64 = [Convert]::ToBase64String($bytes)
  $prompt = "Esti administratorul partiturii psaltice, fidel " +
    "Theoreticon Mega (Hrisant din Madytos). Transcribe pagina de " +
    "partitura bizantina din imagine in casute structurate. " +
    "Raspunde DOAR cu JSON valid, fara alt text, in forma: " +
    '{"title":"","mode":"","elements":[{"type":"note","q":"Oligon",' +
    '"lyrics":"","gorgon":"","time":"","fthora":"","vocal":"",' +
    '"ison":"","uncertain":true},{"type":"martyria","note":"Pa",' +
    '"rootSign":"Alpha","scale":"Diatonic"}]}. ' +
    "q este numele cantitativ Neanes (Ison, Oligon, Petasti, " +
    "Apostrophos, Elaphron, Hyporoe, Hamili, Kentima, Kentemata, " +
    "OligonPlusKentemata, PetastiPlusKentima etc.). Gorgonul sta " +
    "deasupra semnului de baza (Gorgon_Top), dedesubt doar la " +
    "oligonul fara sprijin dedesubt si la kentemata singura " +
    "(Gorgon_Bottom). Klasma in partea ei (Klasma_Top/Klasma_Bottom), " +
    "apli/dipli dedesubt. Martiriile cu nota si radacina genului. " +
    "Ce nu citesti sigur marcheaza uncertain=true; nu inventa."
  $body = @{
    model = (Get-ModelAlias)
    messages = @(@{
      role = "user"
      content = @(
        @{ type = "text"; text = $prompt },
        @{ type = "image_url"
           image_url = @{ url = "data:$mime;base64,$base64" } }
      )
    })
    temperature = 0.1
  }
  $json = $body | ConvertTo-Json -Depth 8
  $response = Invoke-RestMethod -Uri "$EngineUrl/v1/chat/completions" -Method Post -ContentType "application/json" -Body $json -TimeoutSec 900
  return $response.choices[0].message.content
}
function Parse-ModelJson($text) {
  if (-not $text) { return $null }
  $start = $text.IndexOf("{")
  $end = $text.LastIndexOf("}")
  if ($start -lt 0 -or $end -le $start) { return $null }
  try {
    return ($text.Substring($start, $end - $start + 1) | ConvertFrom-Json)
  } catch { return $null }
}
function Convert-ByzxElements($byzx) {
  $elements = @()
  $staff = @()
  if ($byzx.staff -and $byzx.staff.elements) { $staff = @($byzx.staff.elements) }
  $n = 0
  foreach ($el in $staff) {
    $n++
    switch ($el.elementType) {
      "Note" {
        $elements += [pscustomobject]@{
          id = "pipe-$n"; type = "note"
          q = if ($el.quantitativeNeume) { $el.quantitativeNeume } else { "Ison" }
          lyrics = if ($el.lyrics) { $el.lyrics } else { "" }
          gorgon = if ($el.gorgonNeume) { $el.gorgonNeume } else { "" }
          time = if ($el.timeNeume) { $el.timeNeume } else { "" }
          fthora = if ($el.fthora) { $el.fthora } else { "" }
          vocal = if ($el.vocalExpressionNeume) {
            $el.vocalExpressionNeume }
            elseif ($el.vocalExpression) { $el.vocalExpression }
            else { "" }
          measureNumber = if ($el.measureNumber) {
            $el.measureNumber } else { "" }
          measureNumberOffsetX = $el.measureNumberOffsetX
          measureNumberOffsetY = $el.measureNumberOffsetY
          secondaryGorgon = if ($el.secondaryGorgonNeume) {
            $el.secondaryGorgonNeume } else { $null }
          secondaryFthora = if ($el.secondaryFthora) {
            $el.secondaryFthora } else { $null }
          tertiaryFthora = if ($el.tertiaryFthora) {
            $el.tertiaryFthora } else { $null }
          secondaryAccidental = if ($el.secondaryAccidental) {
            $el.secondaryAccidental } else { $null }
          tertiaryAccidental = if ($el.tertiaryAccidental) {
            $el.tertiaryAccidental } else { $null }
          secondaryChromaticFthoraNote = $el.secondaryChromaticFthoraNote
          tertiaryChromaticFthoraNote = $el.tertiaryChromaticFthoraNote
          secondaryFthoraCarry = $el.secondaryFthoraCarry
          tertiaryFthoraCarry = $el.tertiaryFthoraCarry
          secondaryGorgonOffsetX = $el.secondaryGorgonNeumeOffsetX
          secondaryGorgonOffsetY = $el.secondaryGorgonNeumeOffsetY
          secondaryFthoraOffsetX = $el.secondaryFthoraOffsetX
          secondaryFthoraOffsetY = $el.secondaryFthoraOffsetY
          tertiaryFthoraOffsetX = $el.tertiaryFthoraOffsetX
          tertiaryFthoraOffsetY = $el.tertiaryFthoraOffsetY
          secondaryAccidentalOffsetX = $el.secondaryAccidentalOffsetX
          secondaryAccidentalOffsetY = $el.secondaryAccidentalOffsetY
          tertiaryAccidentalOffsetX = $el.tertiaryAccidentalOffsetX
          tertiaryAccidentalOffsetY = $el.tertiaryAccidentalOffsetY
          uncertain = $true
        }
      }
      "Martyria" {
        $elements += [pscustomobject]@{
          id = "pipe-$n"; type = "martyria"
          note = if ($el.note) { $el.note } else { "Pa" }
          rootSign = if ($el.rootSign) { $el.rootSign } else { "Alpha" }
          scale = if ($el.scale) { $el.scale } else { "Diatonic" }
          alignRight = if ($el.alignRight -eq $true) { $true } else { $null }
          auto = if ($null -ne $el.auto) { [bool]$el.auto } else { $null }
          martyriaNeume = if ($el.quantitativeNeume) {
            $el.quantitativeNeume } else { $null }
          fthora = if ($el.fthora) { $el.fthora } else { $null }
          tempo = if ($el.tempo) { $el.tempo } else { $null }
          tempoLeft = if ($el.tempoLeft) { $el.tempoLeft } else { $null }
          tempoRight = if ($el.tempoRight) { $el.tempoRight } else { $null }
        }
      }
      "ModeKey" {
        $elements += [pscustomobject]@{
          id = "pipe-$n"; type = "modekey"
          note = if ($el.scaleNote) { $el.scaleNote } else { "Pa" }
          rootSign = if ($el.rootSign) { $el.rootSign } else { "Alpha" }
          scale = if ($el.scale) { $el.scale } else { "Diatonic" }
          content = if ($el.content) { $el.content } else { "" }
        }
      }
      "Barline" {
        $elements += [pscustomobject]@{
          id = "pipe-$n"; type = "barline"
          content = if ($el.barlineType) { $el.barlineType } else { "single" }
        }
      }
      "DropCap" {
        $elements += [pscustomobject]@{
          id = "pipe-$n"; type = "dropcap"
          content = if ($el.content) { $el.content } else { "" }
        }
      }
      "TextBox" {
        if ($el.content) {
          $elements += [pscustomobject]@{
            id = "pipe-$n"; type = "text"; content = $el.content }
        }
      }
    }
  }
  return $elements
}
function Evaluate-Counts($verified, $predicted) {
  $counts = @{ neumeOk = 0; neumeTotal = 0; martyriaOk = 0
    martyriaTotal = 0; syllableOk = 0; syllableTotal = 0
    method = if ($predicted) { "transcriere comparata cu setul-test" }
      else { "conformitate cu regulile (fara predictie)" } }
  $vNotes = @($verified | Where-Object { $_.type -eq "note" })
  $vMartyriae = @($verified | Where-Object {
    $_.type -eq "martyria" -or $_.type -eq "modekey" })
  if ($predicted) {
    $pNotes = @($predicted | Where-Object { $_.type -eq "note" })
    $pMartyriae = @($predicted | Where-Object {
      $_.type -eq "martyria" -or $_.type -eq "modekey" })
    $counts.neumeTotal = [math]::Max($vNotes.Count, $pNotes.Count)
    for ($i = 0; $i -lt $vNotes.Count; $i++) {
      if ($i -lt $pNotes.Count -and $pNotes[$i].q -eq $vNotes[$i].q) {
        $counts.neumeOk++
      }
      if ($vNotes[$i].lyrics -and $vNotes[$i].lyrics.Trim()) {
        $counts.syllableTotal++
        if ($i -lt $pNotes.Count -and $pNotes[$i].lyrics -and
            $pNotes[$i].lyrics.Trim().ToLower() -eq
            $vNotes[$i].lyrics.Trim().ToLower()) {
          $counts.syllableOk++
        }
      }
    }
    $counts.martyriaTotal = [math]::Max($vMartyriae.Count, $pMartyriae.Count)
    for ($i = 0; $i -lt $vMartyriae.Count; $i++) {
      $vNote = if ($vMartyriae[$i].note) { $vMartyriae[$i].note } else { "Pa" }
      if ($i -lt $pMartyriae.Count) {
        $pNote = if ($pMartyriae[$i].note) { $pMartyriae[$i].note } else { "Pa" }
        if ($pNote -eq $vNote) { $counts.martyriaOk++ }
      }
    }
  } else {
    foreach ($el in $vNotes) {
      $counts.neumeTotal++
      if ($el.q -and -not $el.uncertain) { $counts.neumeOk++ }
      $counts.syllableTotal++
      if (($el.lyrics -and $el.lyrics.Trim()) -or $el.melisma) {
        $counts.syllableOk++
      }
    }
    foreach ($el in $vMartyriae) {
      $counts.martyriaTotal++
      if ($el.note -and $el.rootSign) { $counts.martyriaOk++ }
    }
  }
  return $counts
}
function Evaluate-TestSet($engineOk) {
  $total = @{ neumeOk = 0; neumeTotal = 0; martyriaOk = 0
    martyriaTotal = 0; syllableOk = 0; syllableTotal = 0; method = "" }
  $items = 0
  $details = @()
  $testDir = Join-Path $Root "test"
  $files = @(Get-ChildItem $testDir -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -like "*.test.json" -or $_.Extension -eq ".byzx" })
  foreach ($file in $files) {
    $verified = $null; $predicted = $null; $title = $file.BaseName
    if ($file.Extension -eq ".byzx") {
      $byzx = Read-JsonOrNull $file.FullName
      if ($byzx) { $verified = Convert-ByzxElements $byzx }
      foreach ($ext in @(".png", ".jpg", ".jpeg")) {
        $image = Join-Path $testDir ($file.BaseName + $ext)
        if ((Test-Path $image) -and $engineOk -and -not $predicted) {
          try {
            $parsed = Parse-ModelJson (Invoke-ModelTranscribe $image)
            if ($parsed -and $parsed.elements) {
              $predicted = @($parsed.elements)
            }
          } catch {
            $details += "Test $($file.Name): modelul nu a raspuns ($_)".
              Replace([string][char]10, " ")
          }
        }
      }
    } else {
      $item = Read-JsonOrNull $file.FullName
      if (-not $item) { continue }
      if ($item.title) { $title = $item.title }
      if ($item.elements) { $verified = @($item.elements) }
      elseif ($item.elementsJson) {
        try { $verified = @($item.elementsJson | ConvertFrom-Json) }
        catch { $verified = $null }
      }
      if ($item.predictionElements) {
        $predicted = @($item.predictionElements)
      } elseif ($item.imageFile -and $engineOk) {
        $image = Join-Path $testDir $item.imageFile
        if (Test-Path $image) {
          try {
            $parsed = Parse-ModelJson (Invoke-ModelTranscribe $image)
            if ($parsed -and $parsed.elements) {
              $predicted = @($parsed.elements)
            }
          } catch {
            $details += "Test $($file.Name): modelul nu a raspuns."
          }
        }
      }
    }
    if (-not $verified -or @($verified).Count -eq 0) { continue }
    $counts = Evaluate-Counts @($verified) $predicted
    foreach ($key in @("neumeOk", "neumeTotal", "martyriaOk",
        "martyriaTotal", "syllableOk", "syllableTotal")) {
      $total[$key] += $counts[$key]
    }
    $total.method = $counts.method
    $items++
    $details += ("Test {0}: neume {1}, martirii {2}, silabe {3} ({4})" -f
      $title,
      (Fmt-Percent (Percent-Of $counts.neumeOk $counts.neumeTotal)),
      (Fmt-Percent (Percent-Of $counts.martyriaOk $counts.martyriaTotal)),
      (Fmt-Percent (Percent-Of $counts.syllableOk $counts.syllableTotal)),
      $counts.method)
  }
  $evaluation = [pscustomobject]@{
    at = (Get-Date).ToString("o"); version = 0
    neumePercent = Percent-Of $total.neumeOk $total.neumeTotal
    martyriaPercent = Percent-Of $total.martyriaOk $total.martyriaTotal
    syllablePercent = Percent-Of $total.syllableOk $total.syllableTotal
    testItems = $items
    method = if ($items -gt 0) { $total.method }
      else { "nemasurat (fara set-test in test\)" }
    blocked = $false; reason = ""
  }
  return @{ evaluation = $evaluation; details = $details }
}
function Write-Report($lines, $version) {
  $stamp = Get-Date -Format "yyyyMMdd-HHmm"
  $path = Join-Path $Root "rapoarte\raport-v$version-$stamp.md"
  [System.IO.File]::WriteAllText($path, ($lines -join [Environment]::NewLine),
    $Utf8NoBom)
  return $path
}

$state = Load-State
$data = Load-Date

# ---------- Revenire la versiunea anterioara ----------
if ($Revenire) {
  $current = [int]$state.version
  $best = $null
  $istoricDir = Join-Path $Root "actualizari\istoric"
  Get-ChildItem $istoricDir -Directory -ErrorAction SilentlyContinue |
    ForEach-Object {
      if ($_.Name -match "^v(\d+)$") {
        $v = [int]$Matches[1]
        if ($v -lt $current -and ($null -eq $best -or $v -gt $best)) {
          $best = $v
        }
      }
    }
  if ($null -eq $best) {
    Write-Host "Nu am o versiune anterioara salvata in actualizari\istoric."
    Write-Host "Revenirea devine posibila dupa prima actualizare prin pipeline."
    Release-KratimaLock
    Read-Host "Apasa Enter pentru a inchide"
    return
  }
  $backupDir = Join-Path $istoricDir ("v" + $best)
  if (Test-Path (Join-Path $backupDir "date.json")) {
    Copy-Item (Join-Path $backupDir "date.json") $DatePath -Force
  }
  if (Test-Path (Join-Path $backupDir "stare-pipeline.json")) {
    Copy-Item (Join-Path $backupDir "stare-pipeline.json") $StatePath -Force
  }
  $state = Load-State
  $data = Load-Date
  Add-History $state ([pscustomobject]@{
    version = $best; at = (Get-Date).ToString("o")
    summary = "Revenire la versiunea $best (REVENIRE-KRATIMA.bat, " +
      "la cererea lui Stefan)"; evaluation = $null; blocked = $false })
  Sync-PipelineIntoData $data $state
  Write-JsonFile $StatePath $state 12
  Write-JsonFile $DatePath $data 14
  Inject-Editor $data | Out-Null
  $report = Write-Report @(
    "# Kratima - revenire la versiunea $best",
    "",
    "Data: $(Get-Date -Format 'yyyy-MM-dd HH:mm')",
    "Am revenit de la versiunea $current la versiunea $best, din " +
      "actualizari\istoric\v$best. Deschide Kratima cu " +
      "DESCHIDE-KRATIMA.bat; istoricul se vede in tabul Actualizari."
  ) $best
  Write-Host "Gata: am revenit la versiunea $best. Raport: $report"
  Release-KratimaLock
  Read-Host "Apasa Enter pentru a inchide"
  return
}

# ---------- Sincronizare la pornire (fisiere editabile) ----------
if ($LaPornire) {
  $hash = Editable-Hash
  $firstSync = (-not [string]$state.syncHash)
  $changed = (-not $firstSync) -and ($hash -ne [string]$state.syncHash)
  if ($firstSync) { $state.syncHash = $hash }
  $added = Merge-EditableFiles $data
  $versionMismatch = $false
  $pipeline = Get-Prop $data "pipeline"
  if (-not $pipeline -or [int]$pipeline.version -ne [int]$state.version) {
    $versionMismatch = $true
  }
  if ($changed -or $versionMismatch) {
    Backup-Current $state
    if ($changed) {
      $state.version = [int]$state.version + 1
      Add-History $state ([pscustomobject]@{
        version = [int]$state.version; at = (Get-Date).ToString("o")
        summary = "Actualizare din workspace preluata la pornire: " +
          "fisierele editabile din actualizari\ ($added intrari noi). " +
          "Evaluarea obiectiva se ruleaza cu ACTUALIZEAZA-KRATIMA.bat."
        evaluation = $null; blocked = $false })
      $state.syncHash = $hash
    }
    Sync-PipelineIntoData $data $state
    Write-JsonFile $StatePath $state 12
    Write-JsonFile $DatePath $data 14
    Inject-Editor $data | Out-Null
    Write-Host ("Actualizari din workspace: preluate la pornire, " +
      "versiunea $($state.version), fara reinstalare.")
  } else {
    if ($firstSync) { Write-JsonFile $StatePath $state 12 }
    Write-Host ("Actualizari din workspace: nimic nou " +
      "(versiunea $($state.version)).")
  }
  return
}

# ---------- Pipeline complet: ACTUALIZEAZA-KRATIMA.bat ----------
Write-Host "Kratima - pipeline local din workspace"
Write-Host "Lucrul principal e local; nimic nu pleaca automat spre web/GitHub."
Write-Host ""
$reportLines = @(
  "# Kratima - raport de actualizare prin pipeline-ul local",
  "",
  "Data: $(Get-Date -Format 'yyyy-MM-dd HH:mm')",
  "Versiunea curenta inainte de rulare: $($state.version)",
  ""
)
$engineOk = Invoke-KratimaAiSetup
if (-not $engineOk) {
  $reportLines += "Modelul local nu a pornit: documentele-imagine " +
    "raman propuneri in asteptare, iar evaluarea foloseste " +
    "conformitatea cu regulile. Verifica motor\motor-erori.log."
  $reportLines += ""
}

# 1. Documente noi -> propuneri de verificat
$proposals = @()
$candidate = $null
$newDir = Join-Path $Root "documente-noi"
$files = @(Get-ChildItem $newDir -File -ErrorAction SilentlyContinue |
  Where-Object { $_.Name -ne "CITESTE-MA.txt" })
$reportLines += "## Documente noi (documente-noi\)"
if ($files.Count -eq 0) {
  $reportLines += "Niciun document nou. Pune PDF/poze/partituri in " +
    "documente-noi\ si ruleaza din nou ACTUALIZEAZA-KRATIMA.bat."
}
foreach ($file in $files) {
  $hash = (Get-FileHash $file.FullName -Algorithm SHA256).Hash
  $seen = Get-Prop $state.processed $file.Name
  if ($seen -eq $hash) {
    $reportLines += "- $($file.Name): deja procesat, neschimbat."
    continue
  }
  $ext = $file.Extension.ToLower()
  $base = [System.IO.Path]::GetFileNameWithoutExtension($file.Name)
  $proposal = $null
  if ($ext -in @(".png", ".jpg", ".jpeg")) {
    if ($engineOk) {
      Write-Host "Analizez $($file.Name) cu modelul local..."
      try {
        $raw = Invoke-ModelTranscribe $file.FullName
        $parsed = Parse-ModelJson $raw
        if ($parsed -and $parsed.elements) {
          $elements = @($parsed.elements | ForEach-Object {
            if ($_.type -eq "note" -and $null -eq (Get-Prop $_ "uncertain")) {
              Set-Prop $_ "uncertain" $true
            }
            if (-not (Get-Prop $_ "id")) {
              Set-Prop $_ "id" ("pipe-" + [guid]::NewGuid().ToString("N").Substring(0, 8))
            }
            $_
          })
          $proposal = [pscustomobject]@{
            format = "kratima-propunere"; sourceFile = $file.Name
            status = "de-verificat"; at = (Get-Date).ToString("o")
            document = [pscustomobject]@{
              id = 0
              title = if ($parsed.title) { $parsed.title } else { $base }
              author = ""; mode = if ($parsed.mode) { $parsed.mode } else { "" }
              language = "ro"; status = "draft"
              sourceLabel = "propunere pipeline - de verificat"
              elementsJson = ($elements | ConvertTo-Json -Depth 8 -Compress)
              pageSetupJson = "{}"
              updatedAt = (Get-Date).ToString("o")
              elements = $elements
            }
          }
          $reportLines += "- $($file.Name): analizat de modelul local, " +
            "$($elements.Count) casute propuse, de verificat in editor."
        } else {
          $proposal = [pscustomobject]@{
            format = "kratima-propunere"; sourceFile = $file.Name
            status = "neanalizat"; at = (Get-Date).ToString("o")
            note = "Modelul nu a returnat casute structurate. " +
              "Raspuns brut (inceput): " +
              $(if ($raw) { $raw.Substring(0, [math]::Min(500, $raw.Length)) } else { "" })
            document = $null
          }
          $reportLines += "- $($file.Name): modelul nu a returnat " +
            "casute structurate; propunerea e salvata cu raspunsul brut."
        }
      } catch {
        $reportLines += "- $($file.Name): analiza a esuat ($_). " +
          "Ramane pentru rularea urmatoare."
        continue
      }
    } else {
      $reportLines += "- $($file.Name): in asteptare, modelul local " +
        "nu ruleaza. Porneste-l cu DESCHIDE-KRATIMA.bat."
      continue
    }
  } elseif ($ext -eq ".byzx") {
    $byzx = Read-JsonOrNull $file.FullName
    if ($byzx) {
      $elements = Convert-ByzxElements $byzx
      $title = $base
      if ($byzx.documentProperties -and $byzx.documentProperties.title) {
        $title = $byzx.documentProperties.title
      }
      $proposal = [pscustomobject]@{
        format = "kratima-propunere"; sourceFile = $file.Name
        status = "de-verificat"; at = (Get-Date).ToString("o")
        document = [pscustomobject]@{
          id = 0; title = $title; author = ""; mode = ""
          language = "ro"; status = "draft"
          sourceLabel = "propunere pipeline - de verificat"
          elementsJson = ($elements | ConvertTo-Json -Depth 8 -Compress)
          pageSetupJson = "{}"; updatedAt = (Get-Date).ToString("o")
          elements = $elements
        }
      }
      $reportLines += "- $($file.Name): citit exact (.byzx), " +
        "$($elements.Count) casute, de verificat in editor."
    } else {
      $reportLines += "- $($file.Name): .byzx necitit (JSON invalid)."
      continue
    }
  } elseif ($ext -eq ".pdf") {
    $proposal = [pscustomobject]@{
      format = "kratima-propunere"; sourceFile = $file.Name
      status = "asteapta-pagini"; at = (Get-Date).ToString("o")
      note = "PDF-ul nu se citeste direct local: exporta paginile ca " +
        "imagini PNG/JPG in documente-noi\ (modelul le analizeaza) " +
        "sau transcrie-l in varianta web si exporta date.json."
      document = $null
    }
    $reportLines += "- $($file.Name): PDF in asteptare - exporta " +
      "paginile ca imagini PNG/JPG in documente-noi\ sau foloseste " +
      "transcrierea din web."
  } elseif ($ext -eq ".json") {
    $json = Read-JsonOrNull $file.FullName
    if ($json -and $json.format -eq "psaltic-workspace") {
      $candidate = $json
      $reportLines += "- $($file.Name): date.json candidat, se " +
        "imbina dupa evaluare (documente, glosar, fraze, preseturi, " +
        "exemple etichetate)."
    } elseif ($json -and $json.format -eq "kratima-test-verificat") {
      Copy-Item $file.FullName (Join-Path $Root "test\$($file.Name)") -Force
      $reportLines += "- $($file.Name): mutat in test\ (set-test, " +
        "neatins la invatare)."
    } elseif ($json -and $json.format -eq "kratima-exemplu-etichetat") {
      Copy-Item $file.FullName (Join-Path $Root "invatare\$($file.Name)") -Force
      $reportLines += "- $($file.Name): mutat in invatare\ (exemplu etichetat)."
    } elseif ($json -and $json.format -eq "kratima-propunere") {
      $proposal = $json
      $reportLines += "- $($file.Name): propunere preluata."
    } else {
      $reportLines += "- $($file.Name): JSON necunoscut, sarit."
      continue
    }
  } else {
    $reportLines += "- $($file.Name): tip nesuportat, sarit."
    continue
  }
  if ($proposal) {
    $proposalPath = Join-Path $Root ("actualizari\propuneri\" + $base + ".propunere.json")
    Write-JsonFile $proposalPath $proposal 12
    if ($proposal.document -and $proposal.document.elements -and
        @($proposal.document.elements).Count -gt 0) {
      $proposals += $proposal
    }
  }
  Set-Prop $state.processed $file.Name $hash
}
$reportLines += ""

# 2. Invatare: exemplele etichetate confirmate intra in invatare\
$examplesById = @{}
function Add-Example($example) {
  if (-not $example) { return }
  $id = [string](Get-Prop $example "id")
  if (-not $id) {
    $id = "ex-" + [guid]::NewGuid().ToString("N").Substring(0, 12)
    Set-Prop $example "id" $id
  }
  $script:examplesById[$id] = $example
}
foreach ($example in @(Get-Prop $data "learningDataset")) {
  Add-Example $example
}
if ($candidate) {
  foreach ($example in @(Get-Prop $candidate "learningDataset")) {
    Add-Example $example
  }
}
Get-ChildItem (Join-Path $Root "invatare") -File -Filter "*.json" -ErrorAction SilentlyContinue | ForEach-Object {
  $json = Read-JsonOrNull $_.FullName
  if (-not $json) { return }
  if ($json.format -eq "kratima-exemplu-etichetat" -and $json.example) {
    Add-Example $json.example
  } elseif ($json -is [array]) {
    foreach ($example in $json) { Add-Example $example }
  } elseif (Get-Prop $json "afterElementsJson") {
    Add-Example $json
  }
}
$datasetPath = Join-Path $Root "invatare\set-date-etichetat.jsonl"
$lines = @()
foreach ($example in $examplesById.Values) {
  $lines += ($example | ConvertTo-Json -Depth 8 -Compress)
}
[System.IO.File]::WriteAllText($datasetPath,
  (($lines -join [Environment]::NewLine) + $(if ($lines.Count) { [Environment]::NewLine } else { "" })),
  $Utf8NoBom)
$reportLines += "## Invatare (invatare\)"
$reportLines += "Setul de date etichetat: $($examplesById.Count) " +
  "exemple (document -> casute corecte -> corectii confirmate de " +
  "Stefan), in invatare\set-date-etichetat.jsonl. Setul-test din " +
  "test\ nu intra la invatare."
$reportLines += ""

# 3. Evaluare obiectiva pe setul-test
$evalResult = Evaluate-TestSet $engineOk
$evaluation = $evalResult.evaluation
$evaluation.version = [int]$state.version
$reportLines += "## Evaluare obiectiva (test\)"
if ($evaluation.testItems -gt 0) {
  $reportLines += "Metoda: $($evaluation.method); " +
    "$($evaluation.testItems) documente-test."
  $reportLines += "- Neume corecte: $(Fmt-Percent $evaluation.neumePercent)"
  $reportLines += "- Martirii corecte: $(Fmt-Percent $evaluation.martyriaPercent)"
  $reportLines += "- Silabe aliniate: $(Fmt-Percent $evaluation.syllablePercent)"
  foreach ($detail in $evalResult.details) {
    $reportLines += "  - $detail"
  }
} else {
  $reportLines += "Fara set-test in test\: evaluarea e nemasurata. " +
    "Creeaza setul-test din editor (tabul Actualizari -> Marcheaza " +
    "ca test verificat, salveaza in test\). Cu set-test, scaderea " +
    "evaluarii blocheaza actualizarea."
}
$baseline = $state.baseline
$blocked = $false
$blockReasons = @()
if ($baseline -and $evaluation.testItems -gt 0) {
  foreach ($pair in @(
      @("neumePercent", "neume corecte"),
      @("martyriaPercent", "martirii corecte"),
      @("syllablePercent", "silabe aliniate"))) {
    $now = Get-Prop $evaluation $pair[0]
    $before = Get-Prop $baseline $pair[0]
    if ($null -ne $now -and $null -ne $before -and
        $now -lt ($before - 0.5)) {
      $blocked = $true
      $blockReasons += "$($pair[1]): $(Fmt-Percent $before) -> " +
        "$(Fmt-Percent $now)"
    }
  }
}
$reportLines += ""

if ($blocked) {
  # 4a. Scadere: actualizarea NU se aplica.
  $evaluation.blocked = $true
  $evaluation.reason = "evaluarea a scazut fata de versiunea " +
    "$($state.version) (" + ($blockReasons -join "; ") +
    "); actualizarea nu s-a aplicat"
  $state.lastEvaluation = $evaluation
  Add-History $state ([pscustomobject]@{
    version = [int]$state.version; at = (Get-Date).ToString("o")
    summary = "Actualizare BLOCATA: " + $evaluation.reason +
      ". Propunerile raman in actualizari\propuneri pentru verificare " +
      "manuala (tabul Actualizari -> Importa propunere)."
    evaluation = $evaluation; blocked = $true })
  Sync-PipelineIntoData $data $state
  Write-JsonFile $StatePath $state 12
  Write-JsonFile $DatePath $data 14
  Inject-Editor $data | Out-Null
  $reportLines += "## Decizie: actualizarea NU s-a aplicat"
  $reportLines += $evaluation.reason + "."
  $reportLines += "Versiunea ramane $($state.version). Propunerile " +
    "sunt in actualizari\propuneri\; le poti importa manual din " +
    "editor (tabul Actualizari) dupa ce le verifici. Revenirea nu " +
    "e necesara: nimic nu s-a schimbat in date."
  $report = Write-Report $reportLines ([int]$state.version)
  Write-Host ""
  Write-Host "Actualizarea NU s-a aplicat: $($evaluation.reason)."
  Write-Host "Raport: $report"
  if (-not $AutomatLaDeschidere) {
    Release-KratimaLock
    Read-Host "Apasa Enter pentru a inchide"
  }
  return
}

# 4b. Aplicare: backup, imbinare, versiune noua, pachet, raport.
Backup-Current $state
$addedEditable = Merge-EditableFiles $data
$addedCandidate = Merge-Candidate $data $candidate
$proposalDocs = @()
foreach ($proposal in $proposals) {
  $doc = $proposal.document
  $clean = [pscustomobject]@{
    id = 0; title = $doc.title; author = $doc.author; mode = $doc.mode
    language = $doc.language; status = "draft"
    sourceLabel = "propunere pipeline - de verificat"
    elementsJson = $doc.elementsJson; pageSetupJson = "{}"
    updatedAt = (Get-Date).ToString("o")
  }
  $proposalDocs += $clean
}
$addedProposals = Merge-ListByKey $data "documents" $proposalDocs {
  param($d) return "$($d.title)|$($d.sourceLabel)" }
# Exemplele etichetate culese intra si in date, pentru editor/web.
$allExamples = @($examplesById.Values)
Merge-ListByKey $data "learningDataset" $allExamples {
  param($e) return "$($e.id)" } | Out-Null
$state.version = [int]$state.version + 1
$evaluation.version = [int]$state.version
$state.lastEvaluation = $evaluation
if ($evaluation.testItems -gt 0) { $state.baseline = $evaluation }
$state.syncHash = Editable-Hash
$summary = "Actualizare prin pipeline: $($proposals.Count) propuneri " +
  "de verificat ($addedProposals documente noi in editor), " +
  "$addedEditable intrari din fisierele editabile, $addedCandidate " +
  "din date.json candidat, $($examplesById.Count) exemple etichetate. " +
  $(if ($evaluation.testItems -gt 0) {
      "Evaluare: neume $(Fmt-Percent $evaluation.neumePercent), " +
      "martirii $(Fmt-Percent $evaluation.martyriaPercent), silabe " +
      "$(Fmt-Percent $evaluation.syllablePercent) pe " +
      "$($evaluation.testItems) documente-test."
    } else { "Evaluare nemasurata (fara set-test)." })
Add-History $state ([pscustomobject]@{
  version = [int]$state.version; at = (Get-Date).ToString("o")
  summary = $summary; evaluation = $evaluation; blocked = $false })
Sync-PipelineIntoData $data $state
Write-JsonFile $StatePath $state 12
Write-JsonFile $DatePath $data 14
$injected = Inject-Editor $data
$packagePath = Join-Path $Root ("actualizari\pachet-actualizare-v" + [int]$state.version + ".json")
Write-JsonFile $packagePath ([pscustomobject]@{
  format = "kratima-pachet-actualizare"
  version = [int]$state.version
  exportedAt = (Get-Date).ToString("o")
  evaluation = $evaluation
  history = @($state.history)
  note = "Pachet generat din workspace, la cererea lui Stefan, " +
    "pentru sincronizare web/GitHub. Nimic nu pleaca automat de pe PC."
  data = $data
}) 14
$reportLines += "## Decizie: actualizarea s-a aplicat"
$reportLines += $summary
$reportLines += "Versiunea noua: $($state.version). Istoricul si " +
  "revenirea: actualizari\istoric\ + REVENIRE-KRATIMA.bat sau tabul " +
  "Actualizari din editor."
$reportLines += "Pachet de actualizare pentru web/GitHub (doar la " +
  "cererea ta): $packagePath"
if (-not $injected) {
  $reportLines += "Atentie: index.html nu a putut fi actualizat " +
    "automat; importa pachetul din tabul Actualizari."
}
$reportLines += ""
$reportLines += "Urmatorii pasi: deschide Kratima " +
  "(DESCHIDE-KRATIMA.bat), verifica propunerile in editor, " +
  "corecteaza-le si confirma-le ca exemple de invatare (tabul " +
  "Actualizari). Sincronizarea cu web/GitHub doar cand vrei tu."
$report = Write-Report $reportLines ([int]$state.version)
Write-Host ""
Write-Host "Gata: versiunea $($state.version). $summary"
Write-Host "Raport: $report"
if (-not $AutomatLaDeschidere) {
  Release-KratimaLock
  Read-Host "Apasa Enter pentru a inchide"
}
`;

// ---- Asamblarea pachetului ----

// Ghidul scurt al fiecărui folder din workspace (pipeline local).
const FOLDER_READMES: Record<string, string> = {
  "neanes": `NEANES — PIPELINE DE SCRIERE
============================
Salvează aici din Neanes fișierele .byz/.byzx (File → Save As în
acest folder; dacă Neanes are autosave/backup, îndreaptă-l tot
aici). Watcher-ul pornește singur cu DESCHIDE-KRATIMA.bat și
detectează fiecare salvare: compară versiunea nouă cu cea
anterioară element cu element (neume inserate/șterse, semne
temporale atașate, martirii, silabe, capete de rând) și scrie
activitatea în memoria activă a subagenților
(invatare/memorie-activa/) + un raport scurt în rapoarte/.
Diferențele față de regula ta (gorgon sus, −0,75 mm, justify) apar ca
sugestii galbene de aliniere în raport, niciodată corecții
automate. Nimic nu pleacă de pe calculator; sincronizarea cu
web/GitHub doar la cererea ta.
`,
  "documente-noi": `DOCUMENTE NOI
=============
Pune aici PDF-uri, poze (PNG/JPG) și partituri (.byzx) noi.
Apoi dă dublu-click pe ACTUALIZEAZA-KRATIMA.bat din folderul
Kratima-Workspace: modelul local le analizează împreună cu
administratorul fidel Theoreticon Mega, iar propunerile de căsuțe
apar în editor ca documente „de verificat”. Tu le corectezi și le
confirmi; nimic nu se aplică singur peste partiturile tale.
Pentru un PDF: exportă paginile ca imagini PNG/JPG aici sau
transcrie-l în varianta web și pune aici date.json exportat.
`,
  "partituri": `PARTITURI
=========
Partiturile .byzx verificate (format Neanes, cu varianta de glas,
martiriile și pagina curată). Cele încă de verificat stau în
de-verificat/. Când marchezi o partitură „verificată de psalt” în
editor și regenerezi pachetul, ea ajunge aici.
`,
  "corpus": `CORPUS
======
Materialele-model ale tale + corpusul normativ Theoreticon Mega
(Hrisant din Madytos, Trieste 1832): corpus-normativ.json cu cele
1.664 de reguli parafrazate și pagina sursă, inventarul corpusului
tău de partituri. Administratorul AI verifică partitura, textul și
martiriile față de acest corpus și citează regula și pagina.
`,
  "invatare": `ÎNVĂȚARE — SETUL DE DATE ETICHETAT
==================================
Aici intră exemplele etichetate: document → căsuțe corecte →
corecțiile confirmate de tine. Corecțiile confirmate ale
administratorului (martirii, text, așezare conform corpusului)
intră automat în editor; ACTUALIZEAZA-KRATIMA.bat le culege în
set-date-etichetat.jsonl. Poți pune aici și fișiere
*.exemplu.json descărcate din editor (tabul Actualizări →
„Confirmă documentul curent ca exemplu de învățare”).
Setul-test din ../test NU intră aici: rămâne neatins la învățare.
`,
  "test": `TEST — SETUL-TEST VERIFICAT
===========================
Setul-test verificat de tine, neatins la învățare. Pe el se
măsoară obiectiv fiecare actualizare: neume corecte %, martirii
corecte %, silabe aliniate %. Dacă evaluarea scade față de
versiunea curentă, actualizarea NU se aplică și raportul din
../rapoarte spune de ce.
Cum creezi un document-test: în editor deschide o partitură
verificată de tine, tabul Actualizări → „Marchează ca test
verificat”, salvează fișierul *.test.json aici. Poți adăuga lângă
el poza paginii cu același nume (ex. axion.test.json + axion.png
sau câmpul imageFile în JSON): atunci modelul transcrie poza și
comparația e directă, căsuță cu căsuță.
`,
  "rapoarte": `RAPOARTE
========
Rapoartele de evaluare ale pipeline-ului, cu cifre și versiunea:
neume corecte %, martirii corecte %, silabe aliniate %, metoda de
măsurare, decizia (aplicată / blocată la scădere) și pașii următori.
Fiecare rulare ACTUALIZEAZA-KRATIMA.bat scrie un raport nou aici.
`,
  "actualizari": `ACTUALIZĂRI
===========
Pachetele de update și fișierele editabile ale workspace-ului:
- glosar.json, fraze.json, preseturi.json, reguli-locale.json:
  modificările făcute de tine aici sunt preluate la pornire de
  DESCHIDE-KRATIMA.bat, fără reinstalare.
- stare-pipeline.json: versiunea curentă, istoricul, evaluarea.
- propuneri/: propunerile pipeline de verificat în editor.
- istoric/: versiunile anterioare, pentru revenire
  (REVENIRE-KRATIMA.bat sau tabul Actualizări din editor).
- pachet-actualizare-v<versiune>.json: pachetul generat pentru
  sincronizare web/GitHub, doar la cererea ta. Nimic nu pleacă
  automat de pe calculator.
`,
};

export function buildWorkspaceFiles(data: WorkspaceData): WorkspaceFile[] {
  const root = "Kratima-Workspace";
  const pipeline = data.pipeline ?? {
    version: 1, updatedAt: data.exportedAt, history: [],
    lastEvaluation: null, snapshots: [],
  };
  const exportData: WorkspaceData = {
    ...data,
    pipeline,
    learningDataset: data.learningDataset ?? [],
    localRules: data.localRules ?? [],
    agentMemory: data.agentMemory ?? [],
  };
  const corpusNormativJson = JSON.stringify({
    source: "Theoreticon Mega — Hrisant din Madytos, Trieste 1832 (306 pagini PDF studiate integral; reguli parafrazate, cu pagina sursă)",
    rules: (data.theoryRules ?? []).map((r) => ({
      id: r.id, capitol: r.capitol, sectiune: r.sectiune, categorie: r.categorie,
      titlu: r.titlu, regula: r.regula,
      termeni_grecesti: JSON.parse(r.termeniJson || "[]") as string[],
      semne_glasuri_scari: JSON.parse(r.semneJson || "[]") as string[],
      tip_verificare: r.tipVerificare, actiune_editor: r.actiuneEditor,
      constrangere_ocr_model: r.constrangereOcr,
      relevanta_diortosire: r.relevantaDiortosire, exceptii: r.exceptii,
      pagina_pdf: r.paginaPdf, pagina_tiparita: r.paginaTiparita,
      paragraf: r.paragraf, incredere: r.incredere,
      conflicte_neanes: r.conflicteNeanes,
    })),
    terms: data.theoryTerms ?? [],
  }, null, 2);
  const corpusCsv = csv([
    ["Titlu", "Compozitor", "Glas", "Pagini", "Limbă", "Fișier", "Notă"],
    ...data.corpus.map((c) => [
      c.title, c.composer, c.mode, String(c.pages), c.language, c.filename, c.note,
    ]),
  ]);
  const files: WorkspaceFile[] = [
    { path: `${root}/CITESTE-MA.txt`, content: README },
    {
      path: `${root}/DESCHIDE-KRATIMA.bat`,
      content: "@echo off\r\n" +
        "powershell -NoProfile -ExecutionPolicy Bypass -File \"%~dp0scripts\\porneste-kratima.ps1\"\r\n",
    },
    {
      path: `${root}/PORNESTE-MOTORUL-AI.bat`,
      content: "@echo off\r\n" +
        "powershell -NoProfile -ExecutionPolicy Bypass -File \"%~dp0scripts\\porneste-motorul-ai.ps1\"\r\n",
    },
    {
      path: `${root}/OPRESTE-MOTORUL-AI.bat`,
      content: "@echo off\r\n" +
        "powershell -NoProfile -ExecutionPolicy Bypass -File \"%~dp0scripts\\opreste-motorul-ai.ps1\"\r\n",
    },
    {
      path: `${root}/ACTUALIZEAZA-KRATIMA.bat`,
      content: "@echo off\r\n" +
        "powershell -NoProfile -ExecutionPolicy Bypass -File \"%~dp0scripts\\actualizeaza-kratima.ps1\"\r\n",
    },
    {
      path: `${root}/REVENIRE-KRATIMA.bat`,
      content: "@echo off\r\n" +
        "powershell -NoProfile -ExecutionPolicy Bypass -File \"%~dp0scripts\\actualizeaza-kratima.ps1\" -Revenire\r\n",
    },
    { path: `${root}/scripts/porneste-kratima.ps1`, content: PS_LAUNCH },
    { path: `${root}/scripts/urmareste-neanes.ps1`, content: PS_NEANES_WATCH },
    { path: `${root}/scripts/porneste-motorul-ai.ps1`, content: PS_START_ENGINE },
    { path: `${root}/scripts/opreste-motorul-ai.ps1`, content: PS_STOP_ENGINE },
    { path: `${root}/scripts/actualizeaza-kratima.ps1`, content: PS_PIPELINE },
    // Folderele pipeline-ului local, fiecare cu ghidul lui în română.
    ...Object.entries(FOLDER_READMES).map(([folder, content]) => ({
      path: `${root}/${folder}/CITESTE-MA.txt`, content,
    })),
    {
      path: `${root}/corpus/corpus-normativ.json`,
      content: corpusNormativJson,
    },
    { path: `${root}/corpus/inventar-corpus.csv`, content: corpusCsv },
    {
      path: `${root}/invatare/set-date-etichetat.jsonl`,
      content: [
        ...(exportData.learningDataset ?? [])
          .map((example) => JSON.stringify(example)),
        ...(exportData.agentMemory ?? []).map((entry) =>
          JSON.stringify({ type: "agent_memory", ...entry })),
      ].join("\r\n") +
        (((exportData.learningDataset ?? []).length
          || (exportData.agentMemory ?? []).length) ? "\r\n" : ""),
    },
    ...[...new Set((exportData.agentMemory ?? []).map((e) => e.agent))]
      .map((agent) => ({
        path: `${root}/invatare/memorie-activa/${agent}.json`,
        content: JSON.stringify({
          agent,
          updatedAt: exportData.exportedAt,
          entries: (exportData.agentMemory ?? [])
            .filter((e) => e.agent === agent),
        }, null, 2),
      })),
    // Fișierele editabile din actualizari/: preluate la pornire,
    // fără reinstalare (DESCHIDE-KRATIMA.bat -> pipeline -LaPornire).
    {
      path: `${root}/actualizari/glosar.json`,
      content: JSON.stringify(data.glossary, null, 2),
    },
    {
      path: `${root}/actualizari/fraze.json`,
      content: JSON.stringify(data.phrases, null, 2),
    },
    {
      path: `${root}/actualizari/preseturi.json`,
      content: JSON.stringify(data.placementPresets ?? [], null, 2),
    },
    {
      path: `${root}/actualizari/reguli-locale.json`,
      content: JSON.stringify({
        note: "Reguli locale ale lui Stefan, preluate la pornire. " +
          "Forma: {\"rules\":[{\"id\":\"local-1\",\"text\":\"...\",\"source\":\"Stefan\"}]}",
        rules: exportData.localRules ?? [],
      }, null, 2),
    },
    {
      path: `${root}/actualizari/stare-pipeline.json`,
      content: JSON.stringify({
        version: pipeline.version,
        history: pipeline.history,
        baseline: pipeline.lastEvaluation &&
          pipeline.lastEvaluation.testItems > 0 &&
          !pipeline.lastEvaluation.blocked
          ? pipeline.lastEvaluation : null,
        lastEvaluation: pipeline.lastEvaluation ?? null,
        processed: {},
        syncHash: "",
      }, null, 2),
    },
    { path: `${root}/index.html`, content: standaloneHtml(exportData) },
    {
      path: `${root}/date/date.json`,
      content: JSON.stringify(
        { format: "psaltic-workspace", version: 1, ...exportData }, null, 2),
    },
    {
      path: `${root}/date/glosar.csv`,
      content: csv([
        ["Greacă", "Română", "Categorie", "Sursă", "Note"],
        ...data.glossary.map((e) => [e.greek, e.romanian, e.category, e.source, e.notes]),
      ]),
    },
    {
      path: `${root}/date/fraze.csv`,
      content: csv([
        ["Greacă", "Română", "Sursă"],
        ...data.phrases.map((p) => [p.greek, p.romanian, p.source]),
      ]),
    },
    { path: `${root}/date/corpus.csv`, content: corpusCsv },
    {
      path: `${root}/date/corpus-normativ.json`,
      content: corpusNormativJson,
    },
    {
      path: `${root}/date/reguli-teorie.csv`,
      content: csv([
        ["ID", "Categorie", "Titlu", "Regula", "Tip verificare", "Acțiune editor", "Pagina PDF", "Pagina tipărită", "Paragraf", "Încredere"],
        ...(data.theoryRules ?? []).map((r) => [
          r.id, r.categorie, r.titlu, r.regula, r.tipVerificare,
          r.actiuneEditor, r.paginaPdf, r.paginaTiparita, r.paragraf, r.incredere,
        ]),
      ]),
    },
    {
      path: `${root}/date/glosar-teorie.csv`,
      content: csv([
        ["Termen grec", "Transliterare", "Echivalent român", "Definiție scurtă", "Pagini PDF", "Pagini tipărite", "Apariții"],
        ...(data.theoryTerms ?? []).map((t) => [
          t.termenGrec, t.transliterare, t.echivalentRoman, t.definitie,
          t.paginiPdf, t.paginiTiparite, String(t.aparitii),
        ]),
      ]),
    },
    {
      path: `${root}/date/istoric-invatare.csv`,
      content: csv([
        ["Data", "Tip", "Rezumat", "Document", "Selecție"],
        ...(data.learningEvents ?? []).map((e) => [
          e.createdAt, e.kind, e.summary, e.documentTitle, e.selectionLabel,
        ]),
      ]),
    },
    {
      path: `${root}/date/preseturi-asezare.csv`,
      content: csv([
        ["Combinație", "Semn bazic", "Semn", "Valoare", "Parte",
          "Deplasare (trepte)", "Probe", "Status"],
        ...(data.placementPresets ?? []).map((preset) => [
          preset.comboKey, preset.baseQ, preset.signKind, preset.signValue,
          preset.side, String(preset.offsetSteps), String(preset.samples),
          preset.status,
        ]),
      ]),
    },
    { path: `${root}/dezvoltare/CITESTE-MA-dezvoltare.txt`, content: DEV_README },
    { path: `${root}/dezvoltare/client/src/App.tsx`, content: APP_SOURCE },
    { path: `${root}/dezvoltare/client/src/neumes.ts`, content: NEUMES_SOURCE },
    { path: `${root}/dezvoltare/client/src/neumeAnchors.ts`, content: NEUME_ANCHORS_SOURCE },
    { path: `${root}/dezvoltare/client/src/pdfExport.ts`, content: PDF_EXPORT_SOURCE },
    { path: `${root}/dezvoltare/client/src/neanesKeyboard.ts`, content: NEANES_KEYBOARD_SOURCE },
    {
      path: `${root}/dezvoltare/client/src/localWorkspace.ts`,
      content: LOCAL_WORKSPACE_SOURCE,
    },
    { path: `${root}/dezvoltare/client/src/theme.css`, content: THEME_SOURCE },
    { path: `${root}/dezvoltare/client/src/TheoryPanel.tsx`, content: THEORY_PANEL_SOURCE },
    { path: `${root}/dezvoltare/client/src/modes.ts`, content: MODES_SOURCE },
    { path: `${root}/dezvoltare/client/src/figurines.ts`, content: FIGURINES_SOURCE },
    { path: `${root}/dezvoltare/client/src/ModesPanel.tsx`, content: MODES_PANEL_SOURCE },
    // Figurinele pedagogice decupate din Theoreticon Mega (imagini
    // comprimate, nu tot PDF-ul cărții).
    ...FIGURINES.flatMap((f) => {
      const image = FIGURINE_IMAGES[f.id];
      if (!image) return [];
      const binary = atob(image.dataUri.split(",")[1] ?? "");
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      return [{ path: `${root}/figurine/${image.filename}`, content: bytes }];
    }),
    { path: `${root}/dezvoltare/client/src/theoryVerify.ts`, content: THEORY_VERIFY_SOURCE },
    { path: `${root}/dezvoltare/client/src/corpusPlacement.ts`, content: CORPUS_PLACEMENT_SOURCE },
    { path: `${root}/dezvoltare/client/src/aiAdmin.ts`, content: AI_ADMIN_SOURCE },
    { path: `${root}/dezvoltare/client/src/progress.tsx`, content: PROGRESS_SOURCE },
    { path: `${root}/dezvoltare/server/src/actions.ts`, content: ACTIONS_SOURCE },
    { path: `${root}/dezvoltare/server/src/theory.ts`, content: THEORY_SOURCE },
    { path: `${root}/dezvoltare/server/src/schema.ts`, content: SCHEMA_SOURCE },
    { path: `${root}/dezvoltare/client/src/TrainingPanel.tsx`, content: TRAINING_PANEL_SOURCE },
    { path: `${root}/dezvoltare/client/src/TaskSidebar.tsx`, content: TASK_SIDEBAR_SOURCE },
    { path: `${root}/dezvoltare/client/src/syntaxSuggest.ts`, content: SYNTAX_SUGGEST_SOURCE },
    { path: `${root}/dezvoltare/client/src/neanesDiff.ts`, content: NEANES_DIFF_SOURCE },
    { path: `${root}/dezvoltare/client/src/SignBoard.tsx`, content: SIGN_BOARD_SOURCE },
    { path: `${root}/dezvoltare/client/src/diez.ts`, content: DIEZ_SOURCE },
    { path: `${root}/dezvoltare/server/src/training.ts`, content: TRAINING_SOURCE },
  ];
  const usedNames = new Set<string>();
  for (const document of data.documents) {
    let name = slugify(document.title);
    if (usedNames.has(name)) name = `${name}-${document.id}`;
    usedNames.add(name);
    files.push({
      // partituri/ = .byzx verificate; cele de verificat, separat.
      path: document.status === "verified"
        ? `${root}/partituri/${name}.byzx`
        : `${root}/partituri/de-verificat/${name}.byzx`,
      content: elementsToByzx(
        document.title,
        document.author,
        parseElements(document.elementsJson),
        parsePageSetup(document.pageSetupJson),
      ),
    });
  }
  return files;
}

export function buildWorkspaceZip(data: WorkspaceData): { filename: string; blob: Blob } {
  const bytes = zipStore(buildWorkspaceFiles(data));
  const date = new Date().toISOString().slice(0, 10);
  return {
    filename: `Kratima-Workspace-${date}.zip`,
    blob: new Blob([bytes.buffer as ArrayBuffer], { type: "application/zip" }),
  };
}
