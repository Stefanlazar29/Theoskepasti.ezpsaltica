// Workspace local de dezvoltare: pachetul descărcabil pentru desktopul
// Windows al lui Stefan. Se generează în browser, din datele reale ale
// aplicației (acțiunea exportWorkspace), ca un .zip cu:
//   - index.html: editor psaltic offline, autonom (fonturi + neume +
//     datele lui încorporate), cu salvare automată în browser și
//     export/import date.json + .byzx;
//   - DESCHIDE-KRATIMA.bat: dublu-click pe Windows deschide editorul;
//   - date/: date.json (tot), glosar.csv, fraze.csv, corpus.csv;
//   - partituri/: fiecare document ca .byzx (Neanes);
//   - dezvoltare/: codul sursă curent al aplicației, pentru citire/editare;
//   - CITESTE-MA.txt: pașii de instalare pe Desktop și de lucru.
// Editările făcute local se întorc în varianta web prin importul
// date.json (acțiunea importWorkspace). Funcțiile AI (chat, diortosire,
// transcriere din imagine) rămân în varianta web, care are serverul.
import {
  ACCIDENTAL_OPTIONS, BARLINE_GLYPH, FTHORA_OPTIONS, GLYPH, GORGON_OPTIONS,
  ISON_GLYPH, MARTYRIA_GLYPH, MODIFIER_GLYPH, NOTE_GREEK, PALETTE,
  SYMBOL_GLYPH, TIME_OPTIONS, VOCAL_OPTIONS, elementsToByzx, parsePageSetup,
  type ScoreElement,
} from "./neumes";
// Fonturile (FONTS_CSS) și codul sursă vin ca șiruri din
// sourceSnapshot.ts: bundlerul nu acceptă import de text pentru
// .ts/.tsx, iar pentru .css îl ignoră (default-ul ajunge obiect gol),
// ceea ce a lăsat editorul local fără @font-face — neumele apăreau ca
// pătrățele pe Windows. Vezi antetul acelui fișier pentru regenerare.
import {
  ACTIONS_SOURCE, APP_SOURCE, FONTS_CSS, LOCAL_WORKSPACE_SOURCE,
  NEUMES_SOURCE, SCHEMA_SOURCE, THEORY_PANEL_SOURCE, THEORY_SOURCE,
  THEORY_VERIFY_SOURCE, THEME_SOURCE,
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
};

export type WorkspaceFile = { path: string; content: string };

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
    const data = encoder.encode(file.content);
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
3. Dublu-click pe DESCHIDE-KRATIMA.bat (sau direct pe index.html).
   Editorul se deschide în browserul tău obișnuit (Edge/Chrome).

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
- Salvarea e automată, în browser, pe acest calculator. La redeschidere
  găsești datele așa cum le-ai lăsat.
- IMPORTANT: datele locale stau în browser. Înainte să ștergi datele
  browserului sau să schimbi calculatorul, apasă „Exportă date.json"
  și păstrează fișierul — acela e copia ta de siguranță completă.
- Ca să aduci editările locale înapoi în varianta web (unde sunt chatul
  AI, diortosirea și transcrierea din imagine/PDF): în editorul local
  apasă „Exportă date.json", apoi în aplicația web deschide panoul
  „Workspace local" și importă fișierul. Documentele se actualizează
  după id, iar intrările noi de glosar/fraze se adaugă.
- Ca să primești o versiune nouă a workspace-ului: din aplicația web,
  panoul „Workspace local" -> „Descarcă workspace-ul local (.zip)".
  Dacă ai editări locale neimportate încă, exportă întâi date.json și
  importă-l în noul pachet (butonul „Importă date.json" din editor).

CE E ÎN FOLDER
--------------
- index.html               editorul offline (totul într-un fișier)
- DESCHIDE-KRATIMA.bat   deschide editorul cu dublu-click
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
- partituri/*.byzx         fiecare partitură, format Neanes
- dezvoltare/              codul sursă al aplicației, pentru citire
                           și dezvoltare (vezi CITESTE-MA din folder)

CE RĂMÂNE ÎN VARIANTA WEB, DEOCAMDATĂ
-------------------------------------
Chatul AI, diortosirea automată și transcrierea din imagine/PDF au
nevoie de server, deci rămân în aplicația web. Aici, local, ai editorul
complet pentru lucru pe partituri, glosar și fraze, offline. Etapa
următoare, când stabilizăm funcțiile, e aplicația instalabilă Windows
cu model AI mic local, cum ai propus.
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
// semnele ajutătoare sunt glife cu avans zero suprapuse peste neumă,
// klasma/gorgonul dedesubt au glifele lor, diesis stânga, yfesis dreapta.

function standaloneHtml(data: WorkspaceData): string {
  const glyphData = {
    GLYPH, ISON_GLYPH, MARTYRIA_GLYPH, BARLINE_GLYPH, SYMBOL_GLYPH,
    MODIFIER_GLYPH, NOTE_GREEK, PALETTE,
    GORGON_OPTIONS: GORGON_OPTIONS.map(({ value, label }) => ({ value, label })),
    TIME_OPTIONS: TIME_OPTIONS.map(({ value, label }) => ({ value, label })),
    VOCAL_OPTIONS: VOCAL_OPTIONS.map(({ value, label }) => ({ value, label })),
    FTHORA_OPTIONS: FTHORA_OPTIONS.map(({ value, label }) => ({ value, label })),
    ACCIDENTAL_OPTIONS: ACCIDENTAL_OPTIONS.map(({ value, label }) => ({ value, label })),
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
.font-neanes { font-family:"Neanes",serif; line-height:1.3; }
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
#center { flex:1; min-width:0; }
#docmeta { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:10px;
  background:var(--surface); border:1px solid var(--border);
  border-radius:12px; padding:10px; }
#docmeta input { flex:1; min-width:160px; }
#score { background:var(--paper); border-radius:6px; padding:34px 40px;
  box-shadow:0 10px 34px rgba(0,0,0,.3); color:#141414; }
#score h2 { text-align:center; margin:0 0 2px; font-size:22px; }
#score .author { text-align:center; margin:0 0 18px; font-size:16px; }
.line { display:flex; flex-wrap:wrap; align-items:flex-end; margin-bottom:14px; }
.cell { position:relative; display:inline-flex; flex-direction:column;
  align-items:center; justify-content:flex-end; border:none; background:none;
  min-width:calc(var(--neume-size) * .98); border-radius:6px; cursor:pointer;
  padding:calc(var(--neume-size) * .42) 2px 2px; min-height:0; }
.cell:hover { background:rgba(169,126,18,.12); }
.cell.selected { background:var(--gold-soft); outline:2px solid var(--gold);
  outline-offset:-1px; }
.cell.uncertain { background:rgba(217,119,6,.16); }
.stack { position:relative; display:inline-block; }
.overlay { position:absolute; left:50%; top:0; pointer-events:none;
  white-space:nowrap; }
.before { position:absolute; right:calc(100% - 2px); top:0; pointer-events:none; }
.after { position:absolute; left:calc(100% - 4px); top:0; pointer-events:none; }
.rubric { color:var(--rubric); }
.lyrics { min-height:20px; font-size:16px; line-height:1.2; }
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
.tabs { display:flex; gap:4px; margin-bottom:8px; }
.entry { border-bottom:1px solid var(--border); padding:6px 0; }
.entry button { min-height:0; padding:0 6px; float:right; }
.notice { background:#fff8dd; border:1px solid var(--gold); border-radius:10px;
  padding:8px 12px; margin:0 12px; font-family:system-ui,sans-serif;
  font-size:13px; }
@media (max-width:1000px) { main { flex-direction:column; }
  #palette, #side { width:100%; position:static; max-height:none; } }
@media print { header, #palette, #side, #docmeta, .notice { display:none !important; }
  body { background:#fff; } #score { box-shadow:none; } }
</style>
</head>
<body>
<header>
  <h1>Kratima — workspace local</h1>
  <select id="docSelect" aria-label="Document deschis"></select>
  <button id="newDoc" type="button">Partitură nouă</button>
  <button id="exportData" type="button" class="primary">Exportă date.json</button>
  <button id="importDataBtn" type="button">Importă date.json</button>
  <input id="importData" type="file" accept=".json,application/json" hidden>
  <button id="exportByzx" type="button">Exportă .byzx</button>
  <button id="printBtn" type="button">Printează</button>
  <span id="status" role="status"></span>
</header>
<p class="notice">Editor offline, pe calculatorul tău: salvarea e automată în
browser. Chatul AI, diortosirea și transcrierea din imagine rămân în varianta
web — editările de aici se întorc acolo prin „Exportă date.json” + import în
panoul „Workspace local”. Exportă date.json periodic, ca copie de siguranță.</p>
<main>
  <aside id="palette" aria-label="Paleta de neume">
    <input id="paletteSearch" type="text" placeholder="Caută neuma…" style="width:100%">
    <div class="row" style="margin-top:8px">
      <button id="paletteMode" type="button" aria-pressed="false">Mod: înlocuiește selecția</button>
    </div>
    <div id="paletteGroups"></div>
  </aside>
  <section id="center">
    <div id="docmeta">
      <input id="docTitle" type="text" aria-label="Titlu" placeholder="Titlu">
      <input id="docAuthor" type="text" aria-label="Autor" placeholder="Autor">
      <input id="docMode" type="text" aria-label="Glas" placeholder="Glas">
      <label style="font-family:system-ui,sans-serif;font-size:12px">Mărime neume
        <input id="zoom" type="range" min="24" max="48" value="34"></label>
      <button id="deleteDoc" type="button">Șterge documentul</button>
    </div>
    <div id="score" aria-label="Partitura"></div>
  </section>
  <aside id="side" aria-label="Panou lateral">
    <div class="tabs">
      <button type="button" data-tab="semn" aria-pressed="true">Semn</button>
      <button type="button" data-tab="glosar" aria-pressed="false">Glosar</button>
      <button type="button" data-tab="fraze" aria-pressed="false">Fraze</button>
      <button type="button" data-tab="corpus" aria-pressed="false">Corpus</button>
    </div>
    <div id="tab-sem"></div>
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
  data.documents.forEach(function (doc) {
    try { doc.elements = JSON.parse(doc.elementsJson || "[]"); }
    catch (e) { doc.elements = []; }
    if (!Array.isArray(doc.elements)) doc.elements = [];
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
var docIndex = 0;
var selection = null;
var insertMode = false;
function doc() { return data.documents[docIndex]; }
function save() {
  data.documents.forEach(function (d) {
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
  var g = v.toLowerCase(), M = G.MODIFIER_GLYPH;
  if (g.indexOf("triargon") >= 0) return M.triargon;
  if (g.indexOf("hemiolion") >= 0 || g.indexOf("diargon") >= 0) return M.diargon;
  if (g.indexOf("argon") >= 0) return M.argon;
  if (g.indexOf("trigorgon") >= 0) return M.trigorgon;
  if (g.indexOf("digorgon") >= 0) return M.digorgon;
  return g.indexOf("bottom") >= 0 ? M.gorgonBelow : M.gorgon;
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
  if (t.indexOf("psifiston") >= 0) return M.psifiston;
  if (t.indexOf("antikenoma") >= 0) return M.antikenoma;
  if (t.indexOf("omalon") >= 0 || t.indexOf("homalon") >= 0)
    return t.indexOf("connecting") >= 0 ? M.omalonConnecting : M.omalon;
  if (t.indexOf("heteron") >= 0)
    return t.indexOf("connecting") >= 0 ? M.heteronConnecting : M.heteron;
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
function fthoraGlyph(v) {
  if (!v) return "";
  var base = v.replace(/_(Top|Bottom)(Secondary|Tertiary)?$/, "")
    .replace(/^Fthora/, "").replace(/^Chroa/, "");
  var hex = FTHORA_HEX[base];
  if (!hex) return "";
  var code = parseInt(hex, 16) + (/_Bottom/.test(v) ? 0x30 : 0);
  return String.fromCodePoint(code);
}
function accidentalGlyph(v) {
  if (!v) return "";
  var map = { Diesis2:"\\uE1F0", Diesis4:"\\uE1F1", Diesis6:"\\uE1F2",
    Diesis8:"\\uE1F3", Yfesis2:"\\uE200", Yfesis4:"\\uE201", Yfesis6:"\\uE202",
    Yfesis8:"\\uE203" };
  var m = v.match(/^(Sharp|Flat)_(\\d)_(Left|Right)/);
  var key = m ? ((m[1] === "Sharp" ? "Diesis" : "Yfesis") + m[2])
    : v.replace(/_Top|_Bottom/g, "");
  return map[key] || "";
}
function cellHtml(el, index) {
  var sel = selection === index ? " selected" : "";
  var unc = el.uncertain ? " uncertain" : "";
  if (el.type === "text" || el.type === "modekey") {
    return '<div class="fullrow"><button type="button" class="cell' + sel +
      '" data-index="' + index + '" style="width:100%">' +
      '<span class="font-greek" style="font-size:19px;font-weight:bold;' +
      (el.type === "modekey" ? "color:var(--rubric)" : "") + '">' +
      esc(el.content || "") + "</span></button></div>";
  }
  if (el.type === "pagebreak") {
    return '<div class="fullrow" style="color:var(--rubric);font-family:system-ui;' +
      'font-size:12px">— rupere de pagină —</div>';
  }
  if (el.type === "dropcap") {
    return '<button type="button" class="cell' + sel + '" data-index="' + index +
      '"><span class="font-greek dropcap">' + esc(el.content || "") +
      '</span><span class="lyrics"></span></button>';
  }
  if (el.type === "barline" || el.type === "symbol") {
    var glyph = el.type === "barline"
      ? (G.BARLINE_GLYPH[el.content || "single"] || G.BARLINE_GLYPH.single)
      : ((G.SYMBOL_GLYPH[el.content || ""] || {}).glyph || "?");
    return '<button type="button" class="cell' + sel + '" data-index="' + index +
      '"><span class="font-neanes" style="font-size:var(--neume-size)">' + glyph +
      '</span><span class="lyrics"></span></button>';
  }
  if (el.type === "martyria") {
    var mg = G.MARTYRIA_GLYPH[el.note || "Pa"] || G.MARTYRIA_GLYPH.Pa;
    return '<button type="button" class="cell' + sel + '" data-index="' + index +
      '" title="Martirie ' + esc(el.note || "Pa") + '">' +
      '<span class="stack font-neanes rubric" style="font-size:calc(var(--neume-size) * .9)">' +
      mg.note + '<span class="overlay" style="left:70%">' + mg.root + "</span></span>" +
      '<span class="font-greek rubric" style="font-size:12px;font-weight:bold">' +
      esc(G.NOTE_GREEK[el.note || "Pa"] || el.note || "") + "</span></button>";
  }
  var M = G.MODIFIER_GLYPH;
  var overlays = "";
  if (el.vareia) overlays += '<span class="before">' + M.vareia + "</span>";
  if (el.ison) overlays += '<span class="overlay rubric">' +
    (G.ISON_GLYPH[el.ison] || "") + "</span>";
  if (el.gorgon) overlays += '<span class="overlay rubric">' +
    gorgonGlyph(el.gorgon) + "</span>";
  if (el.time) overlays += '<span class="overlay">' + timeGlyph(el.time) + "</span>";
  if (el.accidental) {
    var left = el.accidental.toLowerCase().indexOf("yfesis") >= 0 ||
      el.accidental.indexOf("Flat") === 0;
    overlays += '<span class="overlay rubric" style="left:' +
      (left ? "86%" : "14%") + '">' + accidentalGlyph(el.accidental) + "</span>";
  }
  if (el.fthora) overlays += '<span class="overlay rubric">' +
    fthoraGlyph(el.fthora) + "</span>";
  var vocal = vocalGlyph(el.vocal);
  if (vocal) overlays += '<span class="overlay">' + vocal + "</span>";
  if (el.breath) overlays += '<span class="after">' + M.breath + "</span>";
  if (el.stavros) overlays += '<span class="after">' + M.stavros + "</span>";
  var lyrics = el.lyrics ? esc(el.lyrics) + (el.hyphen ? "-" : "")
    : (el.melisma ? "‾" : "");
  return '<button type="button" class="cell' + sel + unc + '" data-index="' +
    index + '" title="' + esc(el.q || "") + '">' +
    '<span class="stack font-neanes" style="font-size:var(--neume-size)">' +
    (G.GLYPH[el.q || ""] || "?") + overlays + "</span>" +
    '<span class="lyrics font-greek" data-lyrics-for="' + index + '">' +
    lyrics + "</span></button>";
}
function renderScore() {
  var d = doc();
  var html = "<h2 class='font-greek'>" + esc(d.title) + "</h2>";
  if (d.author) html += "<p class='author font-greek'>" + esc(d.author) + "</p>";
  var line = "";
  function flush() { if (line) { html += '<div class="line">' + line + "</div>"; line = ""; } }
  d.elements.forEach(function (el, index) {
    if (el.type === "text" || el.type === "modekey" || el.type === "pagebreak") {
      flush(); html += cellHtml(el, index); return;
    }
    line += cellHtml(el, index);
    if (el.lineBreak) flush();
  });
  flush();
  document.getElementById("score").innerHTML = html;
  var cells = document.querySelectorAll("#score .cell");
  cells.forEach(function (cell) {
    cell.addEventListener("click", function () {
      selection = Number(cell.getAttribute("data-index"));
      renderScore(); renderSelected();
    });
  });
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
    data.documents.length + " documente, " + data.glossary.length +
    " intrări de glosar, " + data.phrases.length + " fraze, " +
    data.corpus.length + " surse în corpus. Date din pachet: " +
    String(INITIAL.exportedAt || "").slice(0, 10) +
    (fromLocal ? "; acum lucrezi pe datele salvate local în browser." : ".");
}
function renderPalette() {
  var query = document.getElementById("paletteSearch").value.toLowerCase();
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
}
function applyPalette(q) {
  var d = doc();
  var selected = selection != null ? d.elements[selection] : null;
  if (!insertMode && selected && selected.type === "note") {
    selected.q = q;
  } else {
    var at = selection != null ? selection + 1 : d.elements.length;
    d.elements.splice(at, 0, { id: uid("note"), type: "note", q: q, melisma: true });
    selection = at;
  }
  save(); renderScore(); renderSelected();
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
      optionsHtml(["Ni","Pa","Vu","Ga","Di","Ke","Zo"].map(function (n) {
        return { value: n, label: n }; }), el.ison) + "</select>";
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
    html += '<label><input type="checkbox" id="selVareia"' +
      (el.vareia ? " checked" : "") + "> vareia</label>";
    html += '<label><input type="checkbox" id="selStavros"' +
      (el.stavros ? " checked" : "") + "> stavros</label>";
    html += '<label><input type="checkbox" id="selBreath"' +
      (el.breath ? " checked" : "") + "> respirație</label>";
  } else if (el.type === "martyria") {
    html += '<label>Nota martiriei</label><select id="selNote">' +
      ["Ni","Pa","Vu","Ga","Di","Ke","Zo"].map(function (n) {
        return '<option value="' + n + '"' + (el.note === n ? " selected" : "") +
          ">" + n + "</option>"; }).join("") + "</select>";
  } else if (el.content != null) {
    html += '<label>Conținut</label><input type="text" id="selContent" value="' +
      esc(el.content || "") + '">';
  }
  html += '<label><input type="checkbox" id="selLineBreak"' +
    (el.lineBreak ? " checked" : "") + "> sfârșit de rând după acest semn</label>";
  html += '<div class="row"><button type="button" id="selDelete">' +
    "Șterge semnul</button></div>";
  html += insertToolsHtml();
  box.innerHTML = html;
  bindInsertTools();
  function patch(field, value) {
    if (value === "" || value === false) delete el[field]; else el[field] = value;
    save(); renderScore();
  }
  var lyrics = document.getElementById("selLyrics");
  if (lyrics) lyrics.addEventListener("input", function () {
    if (lyrics.value) el.lyrics = lyrics.value; else delete el.lyrics;
    save();
    var span = document.querySelector('[data-lyrics-for="' + selection + '"]');
    if (span) span.textContent = lyrics.value
      ? lyrics.value + (el.hyphen ? "-" : "") : (el.melisma ? "‾" : "");
  });
  [["selHyphen","hyphen"],["selMelisma","melisma"],["selUncertain","uncertain"],
   ["selVareia","vareia"],["selStavros","stavros"],["selBreath","breath"],
   ["selLineBreak","lineBreak"]].forEach(function (pair) {
    var input = document.getElementById(pair[0]);
    if (input) input.addEventListener("change", function () {
      patch(pair[1], input.checked); renderSelected();
    });
  });
  [["selIson","ison"],["selGorgon","gorgon"],["selTime","time"],
   ["selVocal","vocal"],["selFthora","fthora"],
   ["selAccidental","accidental"]].forEach(function (pair) {
    var input = document.getElementById(pair[0]);
    if (input) input.addEventListener("change", function () {
      patch(pair[1], input.value);
    });
  });
  var note = document.getElementById("selNote");
  if (note) note.addEventListener("change", function () {
    el.note = note.value; save(); renderScore();
  });
  var content = document.getElementById("selContent");
  if (content) content.addEventListener("input", function () {
    el.content = content.value; save(); renderScore();
  });
  document.getElementById("selDelete").addEventListener("click", function () {
    d.elements.splice(selection, 1); selection = null;
    save(); renderScore(); renderSelected();
  });
}
function insertToolsHtml() {
  return "<h2>Inserează după selecție</h2>" +
    '<label>Martirie</label><select id="insMartyria">' +
    ["Ni","Pa","Vu","Ga","Di","Ke","Zo"].map(function (n) {
      return '<option value="' + n + '">' + n + "</option>"; }).join("") +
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
    insert({ id: uid("mart"), type: "martyria",
      note: document.getElementById("insMartyria").value, rootSign: "Alpha" });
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
function exportDataJson() {
  save();
  var out = { format: "psaltic-workspace", version: 1,
    exportedAt: new Date().toISOString(),
    documents: data.documents.map(function (d) {
      var copy = {}; Object.keys(d).forEach(function (k) {
        if (k !== "elements") copy[k] = d[k]; });
      return copy;
    }),
    glossary: data.glossary, phrases: data.phrases,
    corpus: data.corpus, corrections: data.corrections || [] };
  download("date.json", JSON.stringify(out, null, 2));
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
  d.elements.forEach(function (el) {
    var base = {};
    if (el.lineBreak) base.lineBreak = true;
    if (el.type === "note") {
      base.elementType = "Note";
      base.quantitativeNeume = el.q || "Ison";
      if (el.lyrics) base.lyrics = el.lyrics;
      if (el.melisma) base.isMelisma = true;
      if (el.hyphen) base.isHyphen = true;
      if (el.ison) base.ison = "Ison." +
        (el.ison === "Vu" ? "Vou" : el.ison === "Di" ? "Thi" : el.ison);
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
        var m = el.accidental.match(/^(Diesis|Yfesis)(\\d)$/);
        base.accidental = m ? (m[1] === "Diesis" ? "Sharp_" + m[2] + "_Left"
          : "Flat_" + m[2] + "_Right") : el.accidental;
      }
      if (el.vareia) base.vareia = true;
      if (el.stavros) base.stavros = true;
      if (el.breath) base.breath = true;
    } else if (el.type === "martyria") {
      base.elementType = "Martyria"; base.note = el.note || "Pa";
      base.rootSign = el.rootSign || "Alpha"; base.scale = "Diatonic";
    } else if (el.type === "dropcap") {
      base.elementType = "DropCap"; base.content = el.content || "";
      base.fontSize = 42;
    } else if (el.type === "modekey") {
      base.elementType = "ModeKey"; base.alignment = "center"; base.mode = 1;
      base.scale = "Diatonic"; base.scaleNote = el.note || "Pa";
      base.content = el.content || "";
    } else if (el.type === "barline") {
      base.elementType = "Barline"; base.barlineType = el.content || "single";
    } else if (el.type === "symbol") {
      base.elementType = "Symbol"; base.symbol = el.content || "";
    } else if (el.type === "pagebreak") {
      var last = staff[staff.length - 1];
      if (last) { last.pageBreak = true; last.lineBreak = true; }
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
    staff: { elements: staff } }, null, 2));
}
function renderAll() {
  renderDocSelect(); renderScore(); renderSelected();
  renderGlossary(); renderPhrases(); renderCorpus();
}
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
  document.documentElement.style.setProperty("--neume-size", ev.target.value + "px");
});
document.getElementById("paletteSearch").addEventListener("input", renderPalette);
document.getElementById("paletteMode").addEventListener("click", function (ev) {
  insertMode = !insertMode;
  ev.target.setAttribute("aria-pressed", String(insertMode));
  ev.target.textContent = insertMode
    ? "Mod: inserează după selecție" : "Mod: înlocuiește selecția";
});
document.querySelectorAll(".tabs button").forEach(function (btn) {
  btn.addEventListener("click", function () {
    document.querySelectorAll(".tabs button").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b === btn));
    });
    ["sem","glosar","fraze","corpus"].forEach(function (tab) {
      document.getElementById("tab-" + tab).hidden =
        btn.getAttribute("data-tab") !== tab;
    });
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

// ---- Asamblarea pachetului ----

export function buildWorkspaceFiles(data: WorkspaceData): WorkspaceFile[] {
  const root = "Kratima-Workspace";
  const files: WorkspaceFile[] = [
    { path: `${root}/CITESTE-MA.txt`, content: README },
    {
      path: `${root}/DESCHIDE-KRATIMA.bat`,
      content: "@echo off\r\nstart \"\" \"%~dp0index.html\"\r\n",
    },
    { path: `${root}/index.html`, content: standaloneHtml(data) },
    {
      path: `${root}/date/date.json`,
      content: JSON.stringify(
        { format: "psaltic-workspace", version: 1, ...data }, null, 2),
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
    {
      path: `${root}/date/corpus.csv`,
      content: csv([
        ["Titlu", "Compozitor", "Glas", "Pagini", "Limbă", "Fișier", "Notă"],
        ...data.corpus.map((c) => [
          c.title, c.composer, c.mode, String(c.pages), c.language, c.filename, c.note,
        ]),
      ]),
    },
    {
      path: `${root}/date/corpus-normativ.json`,
      content: JSON.stringify({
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
      }, null, 2),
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
    { path: `${root}/dezvoltare/CITESTE-MA-dezvoltare.txt`, content: DEV_README },
    { path: `${root}/dezvoltare/client/src/App.tsx`, content: APP_SOURCE },
    { path: `${root}/dezvoltare/client/src/neumes.ts`, content: NEUMES_SOURCE },
    {
      path: `${root}/dezvoltare/client/src/localWorkspace.ts`,
      content: LOCAL_WORKSPACE_SOURCE,
    },
    { path: `${root}/dezvoltare/client/src/theme.css`, content: THEME_SOURCE },
    { path: `${root}/dezvoltare/client/src/TheoryPanel.tsx`, content: THEORY_PANEL_SOURCE },
    { path: `${root}/dezvoltare/client/src/theoryVerify.ts`, content: THEORY_VERIFY_SOURCE },
    { path: `${root}/dezvoltare/server/src/actions.ts`, content: ACTIONS_SOURCE },
    { path: `${root}/dezvoltare/server/src/theory.ts`, content: THEORY_SOURCE },
    { path: `${root}/dezvoltare/server/src/schema.ts`, content: SCHEMA_SOURCE },
  ];
  const usedNames = new Set<string>();
  for (const document of data.documents) {
    let name = slugify(document.title);
    if (usedNames.has(name)) name = `${name}-${document.id}`;
    usedNames.add(name);
    files.push({
      path: `${root}/partituri/${name}.byzx`,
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
