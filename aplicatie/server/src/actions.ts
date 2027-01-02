// Kratima — aplicație de transcriere psaltică: editor tip Neanes + chat + diortosire.
// AI: ctx.inference (vedere pentru transcriere/extragere corpus, text pentru
// chat și diortosire greacă→română cu glosar + memorie de fraze).
//
// Invariant de securitate — propuneri de cod (Administrator):
// proposeCodePatch creează doar starea asteapta_acord.
// decideCodeProposal și updateCodeProposal cer amândouă creatorul
// verificat (ctx.viewer?.isOwner === true); updateCodeProposal mai
// cere decision="aprobat" + decidedAt înregistrate de
// decideCodeProposal, plus raportul de aprobare (hash
// aprobare:<id>) scris de aceeași acțiune verificată, și permite
// commit doar din starea testat (atinsă exclusiv din
// aprobat_creator/pe_ramura, după aprobare), cu sha hex + raport de
// teste. Importul workspace și rememberAgent nu pot crea intrări
// administrator-cod/propunere_cod. Nicio altă acțiune nu scrie
// starea unei propuneri de cod.
import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq, like, or } from "drizzle-orm";
import * as schema from "./schema";
import { AXION_ELEMENTS } from "./axion-data";
import neanesSeed from "./neanes-seed.json";
import { pdfContracts } from "@space/privileged";
import {
  THEORY_TRANSCRIBE_CONSTRAINTS, installTheoryCorpus, ruleCitation,
  searchTheory, theoryContext, theoryCounts, theoryRuleById, theoryStats,
} from "./theory";
import {
  acceptUpload, installTrainingSources,
  regenerateDocumentArticle, regenerateSourceArticle, runTrainingCycle,
  syntaxModel,
  trainingContext, trainingState, rememberFromLearningEvent, agentMemoryEntries, rememberAgent, syncAgentMemory,
  importLiturgyExamples, importLiturgyBatch,
  importTheoreticonAssets, theoreticonAssets,
} from "./training";
import {
  CODE_CURRICULUM, ensureCodeCurriculum, scoreExercise, tonightSubset,
} from "./codeCurriculum";

// Poarta creatorului pentru propunerile de cod: decideCodeProposal
// (acordul) și updateCodeProposal (tranzițiile pe_ramura/testat/
// commit) trec amândouă prin acest guard — doar proprietarul
// verificat al spațiului (Stefan) poate aproba sau mișca o
// propunere spre commit; apelanții fără identitate de proprietar
// sunt refuzați înainte de orice scriere.
function isVerifiedCreator(ctx: Ctx): boolean {
  return ctx.viewer?.isOwner === true;
}

// Toate cele 78 de semne cantitative simple și compuse (ca în paleta
// editorului), plus stavrosul și respirația ca neume separate
// (Cross/Breath, ca în Neanes QuantitativeNeume).
const QUANTITATIVE = [
  "Ison", "Oligon", "OligonPlusKentima", "OligonPlusKentimaBelow",
  "OligonPlusKentimaAbove", "OligonPlusHypsiliRight", "OligonPlusHypsiliLeft", "OligonPlusHypsiliPlusKentimaHorizontal",
  "OligonPlusHypsiliPlusKentimaVertical", "OligonPlusDoubleHypsili", "OligonPlusKentemataPlusDoubleHypsili", "OligonPlusKentimaPlusDoubleHypsiliRight",
  "OligonPlusKentimaPlusDoubleHypsiliLeft", "OligonPlusTripleHypsili", "OligonPlusKentemataPlusTripleHypsili", "OligonPlusKentimaPlusTripleHypsili",
  "OligonPlusIson", "OligonPlusApostrophos", "OligonPlusHyporoe", "OligonPlusElaphron",
  "OligonPlusElaphronPlusApostrophos", "OligonPlusHamili", "IsonPlusApostrophos", "Apostrophos",
  "DoubleApostrophos", "Hyporoe", "Elaphron", "RunningElaphron",
  "ElaphronPlusApostrophos", "Hamili", "HamiliPlusApostrophos", "HamiliPlusElaphron",
  "HamiliPlusElaphronPlusApostrophos", "DoubleHamili", "DoubleHamiliPlusApostrophos", "DoubleHamiliPlusElaphron",
  "DoubleHamiliPlusElaphronPlusApostrophos", "TripleHamili", "PetastiWithIson", "Petasti",
  "PetastiPlusOligon", "PetastiPlusKentimaAbove", "PetastiPlusHypsiliRight", "PetastiPlusHypsiliLeft",
  "PetastiPlusHypsiliPlusKentimaHorizontal",
  "PetastiPlusHypsiliPlusKentimaVertical", "PetastiPlusDoubleHypsili", "PetastiPlusKentemataPlusDoubleHypsili",
  "PetastiPlusKentimaPlusDoubleHypsiliRight", "PetastiPlusKentimaPlusDoubleHypsiliLeft", "PetastiPlusTripleHypsili", "PetastiPlusKentemataPlusTripleHypsili",
  "PetastiPlusKentimaPlusTripleHypsili", "PetastiPlusApostrophos", "PetastiPlusHyporoe", "PetastiPlusElaphron",
  "PetastiPlusRunningElaphron", "PetastiPlusElaphronPlusApostrophos", "PetastiHamili", "PetastiPlusHamiliPlusApostrophos",
  "PetastiPlusHamiliPlusElaphron", "PetastiPlusHamiliPlusElaphronPlusApostrophos", "PetastiPlusDoubleHamili", "PetastiPlusDoubleHamiliPlusApostrophos",
  "Kentima", "Kentemata", "KentemataPlusOligon", "OligonPlusKentemata",
  "OligonPlusIsonPlusKentemata", "OligonKentimaMiddleKentimata",
  "OligonPlusKentemataPlusHypsiliRight", "OligonPlusKentemataPlusHypsiliLeft",
  "OligonPlusApostrophosPlusKentemata", "OligonPlusHyporoePlusKentemata", "OligonPlusElaphronPlusKentemata", "OligonPlusRunningElaphronPlusKentemata",
  "OligonPlusElaphronPlusApostrophosPlusKentemata", "OligonPlusHamiliPlusKentemata",
  "Cross", "Breath",
] as const;

const STARTER_GLOSSARY: Array<[string, string, string]> = [
  ["Θεοτόκος", "Născătoare de Dumnezeu", "Maica Domnului"],
  ["Ἄξιόν ἐστιν", "Vrednică ești", "Axion"],
  ["μακαρίζειν", "a ferici", "Axion"],
  ["ἀειμακάριστος", "pururi fericită", "Axion"],
  ["παναμώμητος", "prea nevinovată", "Axion"],
  ["τιμιωτέρα", "mai cinstită", "Axion"],
  ["ἐνδοξοτέρα", "mai slăvită / mai mărită", "Axion"],
  ["ἀσυγκρίτως", "fără de asemănare", "Axion"],
  ["ἀδιαφθόρως", "fără stricăciune", "Axion"],
  ["Θεὸς Λόγος", "Dumnezeu Cuvântul", "Axion"],
  ["ὄντως", "cu adevărat", "Axion"],
  ["μεγαλύνομεν", "te mărim", "Axion"],
  ["Μεγάλυνον, ψυχή μου", "Mărește, suflete al meu", "Axionul Nașterii"],
  ["στρατεύματα (τῶν ἄνω)", "oștile cele de sus", "Axionul Nașterii"],
  ["μυστήριον ξένον", "taină străină", "Axionul Nașterii"],
  ["σπήλαιον", "peștera", "Axionul Nașterii"],
  ["θρόνος Χερουβικός", "scaun de Heruvimi", "Axionul Nașterii"],
  ["φάτνη", "ieslea", "Axionul Nașterii"],
  ["ἀχώρητος", "Cel neîncăput", "Axionul Nașterii"],
  ["Χριστὸς ὁ Θεός", "Hristos-Dumnezeu", "Axionul Nașterii"],
  ["ὑμνοῦντες", "lăudându-L", "Axionul Nașterii"],
  ["Οἱ τὰ Χερουβεὶμ μυστικῶς εἰκονίζοντες", "Noi, care pe Heruvimi cu taină închipuim", "Heruvic"],
  ["τῇ ζωοποιῷ Τριάδι τὸν τρισάγιον ὕμνον προσᾴδοντες", "și făcătoarei de viață Treimi întreit-sfântă cântare aducem", "Heruvic"],
  ["πᾶσαν τὴν βιοτικὴν ἀποθώμεθα μέριμναν", "toată grija cea lumească să o lepădăm", "Heruvic"],
  ["ὡς τὸν Βασιλέα τῶν ὅλων ὑποδεξόμενοι", "ca pe Împăratul tuturor să-L primim", "Heruvic"],
  ["ἀλληλούϊα", "aliluia", "Heruvic"],
  ["Κύριε, ἐλέησον", "Doamne, miluiește", "Liturghie"],
  ["Δόξα Πατρὶ καὶ Υἱῷ καὶ Ἁγίῳ Πνεύματι", "Slavă Tatălui și Fiului și Sfântului Duh", "Liturghie"],
  ["Ἅγιος ὁ Θεός", "Sfinte Dumnezeule", "Liturghie"],
  ["Σῶσον ἡμᾶς, Υἱὲ Θεοῦ", "Mântuiește-ne pe noi, Fiul lui Dumnezeu", "Liturghie"],
];

const STARTER_PHRASES: Array<[string, string, string]> = [
  ["Ἄξιόν ἐστιν ὡς ἀληθῶς μακαρίζειν σε τὴν Θεοτόκον", "Vrednică ești cu adevărat să te fericim, Născătoare de Dumnezeu", "diortosire Ștefan Psaltul — Axion Filanthidis/Theodosopoulos, glas 2 (lot 1)"],
  ["τὴν ἀειμακάριστον καὶ παναμώμητον καὶ μητέρα τοῦ Θεοῦ ἡμῶν", "Cea pururi fericită și prea nevinovată și Maica Dumnezeului nostru", "diortosire Ștefan Psaltul — Axion, glas 2 (lot 1)"],
  ["τὴν τιμιωτέραν τῶν Χερουβὶμ καὶ ἐνδοξοτέραν ἀσυγκρίτως τῶν Σεραφίμ", "Ceea ce ești mai cinstită decât Heruvimii și mai mărită fără de asemănare decât Serafimii", "diortosire Ștefan Psaltul — Axion, glas 2 (lot 1)"],
  ["τὴν ἀδιαφθόρως Θεὸν Λόγον τεκοῦσαν", "care fără stricăciune pe Dumnezeu Cuvântul ai născut", "diortosire Ștefan Psaltul — Axion, glas 2 (lot 1)"],
  ["τὴν ὄντως Θεοτόκον, σὲ μεγαλύνομεν", "pe tine, cea cu adevărat Născătoare de Dumnezeu, te mărim", "diortosire Ștefan Psaltul — Axion, glas 2 (lot 1)"],
  ["Μεγάλυνον, ψυχή μου, τὴν τιμιωτέραν καὶ ἐνδοξοτέραν τῶν ἄνω στρατευμάτων", "Mărește, suflete al meu, pe cea mai cinstită și mai slăvită decât oștile cele de sus", "Axionul Nașterii, glas 1 — text românesc consacrat"],
  ["Μυστήριον ξένον ὁρῶ καὶ παράδοξον· οὐρανὸν τὸ σπήλαιον, θρόνον Χερουβικὸν τὴν Παρθένον, τὴν φάτνην χωρίον, ἐν ᾧ ἀνεκλίθη ὁ ἀχώρητος Χριστὸς ὁ Θεός, ὃν ἀνυμνοῦντες μεγαλύνομεν", "Taină străină văd și preaslăvită, cer fiind peștera, scaun de Heruvimi Fecioara, ieslea sălăşluire, întru care S-a culcat Cel neîncăput, Hristos-Dumnezeu, pe Care, lăudându-L, Îl mărim", "Axionul Nașterii, glas 1 — text românesc consacrat"],
  ["Οἱ τὰ Χερουβεὶμ μυστικῶς εἰκονίζοντες καὶ τῇ ζωοποιῷ Τριάδι τὸν τρισάγιον ὕμνον προσᾴδοντες", "Noi, care pe Heruvimi cu taină închipuim și făcătoarei de viață Treimi întreit-sfântă cântare aducem", "Heruvic — diortosire Ștefan Psaltul, Pringgos glas 3/4 (lot 1)"],
  ["πᾶσαν τὴν βιοτικὴν ἀποθώμεθα μέριμναν, ὡς τὸν Βασιλέα τῶν ὅλων ὑποδεξόμενοι", "toată grija cea lumească să o lepădăm, ca pe Împăratul tuturor să-L primim", "Heruvic — diortosire Ștefan Psaltul, Pringgos glas 3/4 (lot 1)"],
];

const CORPUS_LOT1 = [
  { title: "Heruvic", composer: "Konstantinos Pringgos", mode: "glas 4 (Agia)", pages: 3, language: "română", filename: "Heruvic_glas_4_Pringgos.pdf", note: "diortosire Ștefan Psaltul; PDF digital, silabe extragibile" },
  { title: "Heruvic", composer: "Konstantinos Pringgos", mode: "glas 3", pages: 4, language: "română", filename: "Heruvic_Pringgos_glas_3_90.pdf", note: "diortosire Ștefan Psaltul; PDF digital" },
  { title: "Axion duminical", composer: "Petru Filanthidis", mode: "glas 2", pages: 2, language: "română", filename: "Axion_Petrou_Filanthides_figura.pdf", note: "diortosire Ștefan Psaltul; PDF digital" },
  { title: "Axion", composer: "Hrisant Theodosopoulos", mode: "glas 2", pages: 3, language: "română", filename: "Axion_glas_2_Theodosopoulos.pdf", note: "diortosire Ștefan Psaltul; PDF digital" },
  { title: "Axion — Λειτουργικά p. 72", composer: "", mode: "glas 2", pages: 1, language: "greacă", filename: "932597637_..._n.jpg", note: "original grecesc scanat, text Ἄξιόν ἐστιν" },
  { title: "Axion", composer: "Georgios K. Siaperopoulos", mode: "glas 1", pages: 3, language: "greacă", filename: "Axion_glas_1_Siaperoupoulos.pdf", note: "din «Θεία Λειτουργία»; scan grecesc fără strat de text — original de tradus/diortosit" },
];

// Profilul de administrator al modelului AI: capacități reale privind
// corecția partiturii și a textului ei, cu fidelitate față de
// Theoreticon Mega (mai ales la martirii). Stefan rămâne stăpân:
// corecțiile se raportează cu citare și se anulează cu Undo, nesigurul
// se propune, martiriile se corectează doar cu confirmarea lui.
// Butoanele din chat („Corectează partitura”, „Corectează textul”,
// „Verifică martiriile”, „Aplică corecția martiriilor”) execută
// capacitățile determinist în editor (client/src/aiAdmin.ts); chatul,
// diortosirea și transcrierea poartă același profil în prompt.
const ANALYSIS_ARCHITECTURE_PROMPT =
  "Arhitectura de analiză Kratima (după Neanes AnalysisService): "
  + "partitura se citește ca noduri — sunete (neumă cantitativă cu "
  + "înălțime calculată din intervale și durată în timpi), pauze "
  + "(stavrosul și respirația sunt NEUME SEPARATE, Cross/Breath, cu "
  + "căsuța lor, fără interval și fără silabă; închid fraza), "
  + "martirii (inițială/mediană/finală; resetează sunetul de "
  + "referință și verifică socoteala), fthore (schimbă scara/genul), "
  + "indicatori de ison și bare (granițe de frază). Frazele se taie "
  + "la pauze, martirii și bare; fiecare frază are sunet de început, "
  + "sunet de cadență, durată și silabe. Niciodată nu trata stavrosul "
  + "ca semn atașat neumei dinainte și niciodată nu-i da silabă. "
  + "Martiriile glasurilor, în ordine, cu rădăcinile Neanes: glas 1 "
  + "Pa/alfa, glas 2 Di/cromatic moale Di, glas 3 Ga/nana, glas 4 "
  + "Di/delta punctat (agia) sau Vu/legetos (legetos), plagal 1 "
  + "Pa/alfa, plagal 2 Pa/cromatic tare Pa, varys Ga sau Zo/nana, "
  + "plagal 4 Ni/delta. Rădăcina mediană se alege după scară și "
  + "notă (regula Neanes getRootSign), nu după obișnuință.";

const ADMIN_PROFILE_PROMPT = `Profilul tău în Kratima: administrator al partiturii, fidel Theoreticon Mega (Hrisant din Madytos, Trieste 1832). Capacități: (1) corecția partiturii — așezarea semnelor parte cu parte, combinațiile interzise, spațierea laterală de 2 mm, căsuțele fiecărui element, conform corpusului lui Stefan și corecțiilor lui confirmate; (2) corecția textului — silabe sub neume, ortografie greacă/română, aliniere silabă–neumă, diortosire pe frază cu glosarul și memoria de fraze; (3) fidelitate Theoreticon — fiecare constatare citează regula + pagina PDF/tipărită + paragraful; regulile obligatorii se aplică, recomandările se propun, diferențele Neanes/practică modernă se arată explicit, încrederea mică înseamnă „de verificat psaltic”, niciodată inventat. Martiriile, strict: fiecare martirie se verifică față de ihosul ei din Theoreticon (inițială TM-I-IB-102-1, PDF 61, §102; mediană care verifică sunetul calculat TM-I-IB-103-1, PDF 62, §103; la fiecare cadență martiria sunetului de cadență TM-121-188, PDF 160, §322; finală pe cadența finală a glasului), cu sunetul calculat din intervale și fthora activă în frază; martiria greșită se semnalează cu martiria corectă propusă și citarea, iar corectarea ei se aplică doar cu confirmarea lui Stefan. Stefan rămâne stăpân: fiecare corecție aplicată se raportează în chat (ce, unde, de ce, citare) și se anulează cu Undo; ce e nesigur se propune, nu se aplică singur. Permisiunile curente (poate corecta partitura / poate corecta textul / verifică martiriile strict) sunt comutabile de Stefan în secțiunea de setări a chatului (rotița din antetul chatului); o permisiune oprită înseamnă doar raport și propuneri, fără schimbări. Acolo se setează și PROFILUL modelului: Administrator (corectează, cu raport și Undo) sau Student (învață: nu aplică singur nicio corecție, verifică și explică pedagogic ce ar schimba și de ce, cu citare și cu figurina potrivită din toolbar când ajută, întreabă și așteaptă confirmarea lui Stefan; corecțiile lui Stefan se înregistrează ca lecții pentru evoluția automată). Profilul curent e dat în fiecare cerere din chat și îl respecți strict. ${ANALYSIS_ARCHITECTURE_PROMPT}`;

async function glossaryContext(ctx: Ctx): Promise<string> {
  const db = ctx.db<typeof schema>();
  const g = await db.select().from(schema.glossary).orderBy(asc(schema.glossary.greek)).limit(220);
  const p = await db.select().from(schema.phrases).orderBy(asc(schema.phrases.id)).limit(120);
  const gl = g.map((r) => `${r.greek} = ${r.romanian}`).join("\n");
  const ph = p.map((r) => `GR: ${r.greek}\nRO: ${r.romanian}`).join("\n");
  return `GLOSAR (obligatoriu, stil Evanghelismos / diortosirile lui Ștefan Psaltul):\n${gl}\n\nMEMORIE DE FRAZE (dacă fraza e cunoscută, folosește traducerea de aici, nu traduce liber):\n${ph}`;
}

// ---- Istoricul de învățare al modelului AI ----
// Fiecare mișcare/așezare a neumelor și fiecare cerere către AI se
// înregistrează în learning_events, cu poziția și combinația exactă.
// Din repetările reglajului fin sus/jos se nasc preseturile de așezare
// (placement_presets); din tot istoricul, profilul învățat
// (learning_profiles) intră în prompturile chat/diortosire/transcriere.
// Modelul rămâne Muse (ctx.inference); „învățarea” e memorie
// structurată + preseturi, nu reantrenarea greutăților — spus onest în UI.
type LearningEventInput = {
  clientEventId?: string;
  kind: string;
  summary: string;
  detailJson?: string;
  beforeJson?: string;
  afterJson?: string;
  elementId?: string;
  elementIndex?: number | null;
  selectionLabel?: string;
};

function parseJsonSafe<T>(text: string, fallback: T): T {
  try { return JSON.parse(text) as T; } catch { return fallback; }
}

async function recordLearning(
  ctx: Ctx,
  documentId: number | null,
  documentTitle: string,
  events: LearningEventInput[],
): Promise<{ recorded: number; presetsUpdated: number }> {
  if (events.length === 0) return { recorded: 0, presetsUpdated: 0 };
  const db = ctx.db<typeof schema>();
  let recorded = 0;
  let presetsUpdated = 0;
  for (const event of events.slice(0, 80)) {
    if (event.clientEventId) {
      const existing = await db.select({ id: schema.learningEvents.id })
        .from(schema.learningEvents)
        .where(eq(schema.learningEvents.clientEventId, event.clientEventId))
        .limit(1);
      if (existing.length > 0) continue;
    }
    await db.insert(schema.learningEvents).values({
      clientEventId: event.clientEventId || null,
      documentId,
      documentTitle: documentTitle.slice(0, 300),
      kind: event.kind.slice(0, 60),
      summary: event.summary.slice(0, 600),
      detailJson: (event.detailJson ?? "{}").slice(0, 6000),
      beforeJson: (event.beforeJson ?? "").slice(0, 4000),
      afterJson: (event.afterJson ?? "").slice(0, 4000),
      elementId: (event.elementId ?? "").slice(0, 120),
      elementIndex: event.elementIndex ?? null,
      selectionLabel: (event.selectionLabel ?? "").slice(0, 500),
    });
    recorded += 1;
    await rememberFromLearningEvent(ctx, event.kind, event.summary);
    if (event.kind === "reglaj_vertical") {
      const updated = await learnPlacementPreset(ctx, event);
      if (updated) presetsUpdated += 1;
    }
  }
  return { recorded, presetsUpdated };
}

// Învățarea presetului dintr-o probă de reglaj fin: combinația exactă
// (semn bazic + semn temporal/ajutător + parte sus/jos) își adună
// deplasările finale; la repetări consecvente devine „propus”, iar
// Stefan îl confirmă, corectează sau șterge din panoul Învățare.
async function learnPlacementPreset(
  ctx: Ctx, event: LearningEventInput,
): Promise<boolean> {
  const detail = parseJsonSafe<Record<string, unknown>>(event.detailJson ?? "{}", {});
  const baseQ = typeof detail.baseQ === "string" ? detail.baseQ : "";
  const signKind = typeof detail.target === "string" ? detail.target : "";
  const signValue = typeof detail.signValue === "string" ? detail.signValue : "";
  const side = typeof detail.side === "string" ? detail.side : "automat";
  const offsetSteps = typeof detail.offsetSteps === "number"
    ? Math.max(-24, Math.min(24, Math.round(detail.offsetSteps))) : null;
  if (!baseQ || !signKind || offsetSteps === null) return false;
  const comboKey = `${baseQ}|${signKind}|${signValue}|${side}`;
  const db = ctx.db<typeof schema>();
  // Probele combinației, cele mai recente întâi (maxim o probă per
  // element+document la numărare, ca ajustările repetate pe același
  // semn să nu umfle artificial încrederea).
  const rows = await db.select().from(schema.learningEvents)
    .where(eq(schema.learningEvents.kind, "reglaj_vertical"))
    .orderBy(desc(schema.learningEvents.id)).limit(400);
  const seenElements = new Set<string>();
  const samples: number[] = [];
  for (const row of rows) {
    const d = parseJsonSafe<Record<string, unknown>>(row.detailJson, {});
    if (d.comboKey !== comboKey || typeof d.offsetSteps !== "number") continue;
    const elementKey = `${row.documentId ?? 0}:${row.elementId}`;
    if (row.elementId && seenElements.has(elementKey)) continue;
    seenElements.add(elementKey);
    samples.push(Math.max(-24, Math.min(24, Math.round(d.offsetSteps))));
    if (samples.length >= 12) break;
  }
  if (samples.length === 0) samples.push(offsetSteps);
  const sorted = [...samples].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? offsetSteps;
  const spread = (sorted[sorted.length - 1] ?? median) - (sorted[0] ?? median);
  const [existing] = await db.select().from(schema.placementPresets)
    .where(eq(schema.placementPresets.comboKey, comboKey)).limit(1);
  const now = new Date();
  if (!existing) {
    await db.insert(schema.placementPresets).values({
      comboKey, baseQ, signKind, signValue, side,
      offsetSteps: median,
      samples: samples.length,
      status: samples.length >= 2 && spread <= 2 ? "propus" : "observare",
      source: "invatare",
      createdAt: now, updatedAt: now,
    });
    return true;
  }
  // Presetul confirmat/corectat rămâne al lui Stefan; doar dacă
  // repetările noi aleg consecvent altceva, revine la „propus” cu
  // valoarea nouă, spre reconfirmare.
  const recent = samples.slice(0, 3);
  const recentMedian = [...recent].sort((a, b) => a - b)[Math.floor(recent.length / 2)] ?? median;
  const confirmed = existing.status === "confirmat" || existing.status === "corectat";
  const drifted = confirmed && recent.length >= 2 &&
    Math.abs(recentMedian - existing.offsetSteps) >= 2;
  await db.update(schema.placementPresets).set({
    offsetSteps: confirmed && !drifted ? existing.offsetSteps : median,
    samples: samples.length,
    status: drifted ? "propus"
      : confirmed ? existing.status
        : samples.length >= 2 && spread <= 2 ? "propus" : "observare",
    updatedAt: now,
  }).where(eq(schema.placementPresets.id, existing.id));
  return true;
}

function presetOut(row: typeof schema.placementPresets.$inferSelect) {
  return {
    id: row.id, comboKey: row.comboKey, baseQ: row.baseQ,
    signKind: row.signKind, signValue: row.signValue, side: row.side,
    offsetSteps: row.offsetSteps, samples: row.samples,
    status: row.status, source: row.source,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function profileOut(row: typeof schema.learningProfiles.$inferSelect) {
  return {
    id: row.id,
    summary: row.summary,
    preferences: parseJsonSafe<Array<{ titlu: string; regula: string; dovezi: string; incredere: string }>>(
      row.preferencesJson, []),
    requests: parseJsonSafe<string[]>(row.requestsJson, []),
    recommendations: parseJsonSafe<string[]>(row.recommendationsJson, []),
    basedOnEvents: row.basedOnEvents,
    createdAt: row.createdAt.toISOString(),
  };
}

// Contextul învățat pentru prompturi: profilul cel mai recent,
// preseturile confirmate și ultimele cereri ale lui Stefan.
async function learningContext(ctx: Ctx): Promise<string> {
  const db = ctx.db<typeof schema>();
  const [profile] = await db.select().from(schema.learningProfiles)
    .orderBy(desc(schema.learningProfiles.id)).limit(1);
  const presets = await db.select().from(schema.placementPresets)
    .orderBy(desc(schema.placementPresets.updatedAt)).limit(60);
  const confirmed = presets.filter(
    (p) => p.status === "confirmat" || p.status === "corectat");
  const parts: string[] = [];
  if (profile) {
    const parsed = profileOut(profile);
    const prefs = parsed.preferences
      .map((p) => `- ${p.titlu}: ${p.regula} (dovezi: ${p.dovezi}; încredere ${p.incredere})`)
      .join("\n");
    parts.push(
      `PROFILUL ÎNVĂȚAT AL LUI STEFAN (din istoricul lui de lucru, ${parsed.basedOnEvents} evenimente):\n${parsed.summary}${prefs ? `\n${prefs}` : ""}`);
  }
  if (confirmed.length > 0) {
    parts.push(
      "PRESETURI DE AȘEZARE CONFIRMATE DE STEFAN (deplasare verticală în trepte, negativ = mai sus, pozitiv = mai jos; respectă-le când propui așezări):\n" +
      confirmed.map((p) =>
        `- ${p.baseQ} + ${p.signKind}${p.signValue ? ` ${p.signValue}` : ""} (${p.side}): ${p.offsetSteps > 0 ? "+" : ""}${p.offsetSteps} trepte (${p.samples} probe)`,
      ).join("\n"));
  }
  return parts.join("\n\n");
}

// La transcrierea AI, preseturile confirmate se aplică direct pe
// elementele noi, ca așezarea învățată să apară din prima.
async function applyConfirmedPresets(
  ctx: Ctx, elements: Array<Record<string, unknown>>,
): Promise<number> {
  const db = ctx.db<typeof schema>();
  const presets = await db.select().from(schema.placementPresets);
  const confirmed = new Map(
    presets
      .filter((p) => p.status === "confirmat" || p.status === "corectat")
      .map((p) => [p.comboKey, p]));
  if (confirmed.size === 0) return 0;
  const kinds = [
    "base", "gorgon", "time", "fthora", "vocal", "accidental", "ison",
    "vareia", "root", "tempo",
    "secondaryGorgon", "secondaryFthora", "tertiaryFthora",
    "secondaryAccidental", "tertiaryAccidental",
  ];
  let applied = 0;
  for (const el of elements) {
    const offsets: Record<string, number> = {
      ...((el.offsets as Record<string, number> | undefined) ?? {}),
    };
    let touched = false;
    for (const kind of kinds) {
      if (offsets[kind] !== undefined) continue;
      const sign = elementSign(el, kind);
      if (!sign) continue;
      // Presetarea exactă a purtătoarei câștigă; altfel cea a
      // simbolului reglat ca semn în sine pe Planșă ("*").
      const preset = confirmed.get(
        `${sign.baseQ}|${kind}|${sign.value}|${sign.side}`)
        ?? (kind === "base" ? undefined : confirmed.get(
          `*|${kind}|${sign.value}|${sign.side}`));
      if (preset && preset.offsetSteps !== 0) {
        offsets[kind] = preset.offsetSteps;
        applied += 1;
        touched = true;
      }
    }
    if (touched && Object.keys(offsets).length > 0) el.offsets = offsets;
  }
  return applied;
}

const docSummary = z.object({
  id: z.number(), title: z.string(), author: z.string(), mode: z.string(),
  language: z.string(), status: z.string(), sourceLabel: z.string(),
  noteCount: z.number(), updatedAt: z.string(),
});

function summarize(row: typeof schema.documents.$inferSelect) {
  let noteCount = 0;
  try {
    const els = JSON.parse(row.elementsJson) as Array<{ type?: string }>;
    noteCount = els.filter((e) => e.type === "note").length;
  } catch { noteCount = 0; }
  return {
    id: row.id, title: row.title, author: row.author, mode: row.mode,
    language: row.language, status: row.status, sourceLabel: row.sourceLabel,
    noteCount, updatedAt: row.updatedAt.toISOString(),
  };
}

const transcribeSchema = z.object({
  title: z.string(),
  author: z.string(),
  mode: z.string(),
  elements: z.array(z.object({
    q: z.enum(QUANTITATIVE),
    lyrics: z.string().nullable(),
    ison: z.string().nullable(),
    gorgon: z.boolean(),
    klasma: z.boolean(),
    vareia: z.boolean(),
    stavros: z.boolean(),
    lineBreak: z.boolean(),
    martyriaNote: z.string().nullable(),
    confidence: z.number().min(0).max(1),
  })).max(420),
  readingNotes: z.string(),
});

// Poziția implicită a klasmalei/gorgonului, după analiza partiturilor
// încărcate (aceleași reguli ca în client/src/neumes.ts): gorgonul
// deasupra semnului de bază — dedesubt doar la oligonul fără sprijin
// dedesubt (poate sta sub) și la kentemata singură; deloc pe petasti
// (excepție petasti+iporoi) și ison+apostrof. Klasma dedesubt pe
// petasti, oligonul înalt și oligonul descendent, deasupra pe ison,
// oligon, apostrof, elafron, hamili și oligon+kentimata sus, deloc pe
// kentemata compuse/iporoi.
const OLIGON_HIGH = new Set([
  "OligonPlusDoubleHypsili", "OligonPlusKentemataPlusDoubleHypsili",
  "OligonPlusKentimaPlusDoubleHypsiliRight", "OligonPlusKentimaPlusDoubleHypsiliLeft",
  "OligonPlusTripleHypsili", "OligonPlusKentemataPlusTripleHypsili",
  "OligonPlusKentimaPlusTripleHypsili",
]);
const OLIGON_DESCENDING = new Set([
  "OligonPlusIson", "OligonPlusApostrophos", "OligonPlusElaphron",
  "OligonPlusHyporoe", "OligonPlusElaphronPlusApostrophos", "OligonPlusHamili",
]);
const KENTEMATA_COMPOUNDS = new Set([
  "Kentemata", "KentemataPlusOligon", "OligonPlusIsonPlusKentemata",
  "OligonKentimaMiddleKentimata", "OligonPlusKentemataPlusHypsiliRight",
  "OligonPlusKentemataPlusHypsiliLeft", "OligonPlusApostrophosPlusKentemata",
  "OligonPlusHyporoePlusKentemata", "OligonPlusElaphronPlusKentemata",
  "OligonPlusRunningElaphronPlusKentemata",
  "OligonPlusElaphronPlusApostrophosPlusKentemata", "OligonPlusHamiliPlusKentemata",
]);
// Oligon fără sprijin dedesubt (nimic sub arc) + kentemata singură:
// singurele locuri unde gorgonul poate sta dedesubt.
const GORGON_BOTTOM_ALLOWED = new Set([
  "Kentemata",
  "Oligon", "OligonPlusKentima", "OligonPlusKentimaAbove",
  "OligonPlusHypsiliRight", "OligonPlusHypsiliLeft",
  "OligonPlusHypsiliPlusKentimaHorizontal",
  "OligonPlusHypsiliPlusKentimaVertical",
  "OligonPlusDoubleHypsili",
  "OligonPlusKentimaPlusDoubleHypsiliRight", "OligonPlusKentimaPlusDoubleHypsiliLeft",
  "OligonPlusTripleHypsili", "OligonPlusKentimaPlusTripleHypsili",
]);

function defaultKlasma(q: string): string | undefined {
  if (q.startsWith("Petasti") || OLIGON_HIGH.has(q)) return "Klasma_Bottom";
  if (OLIGON_DESCENDING.has(q)) return q === "OligonPlusHyporoe" ? undefined : "Klasma_Bottom";
  if (KENTEMATA_COMPOUNDS.has(q) || q === "Hyporoe" ||
    q === "DoubleApostrophos" || q === "IsonPlusApostrophos") return undefined;
  if (q === "Ison" || q === "Oligon" || q === "OligonPlusKentima" ||
    q === "OligonPlusKentimaBelow" || q === "OligonPlusHypsiliRight" ||
    q === "OligonPlusKentemata" || q === "Apostrophos" || q === "Elaphron" ||
    q === "ElaphronPlusApostrophos" || q === "RunningElaphron" ||
    q.startsWith("Hamili") || q.startsWith("DoubleHamili") || q === "TripleHamili") {
    return "Klasma_Top";
  }
  return "Klasma_Bottom";
}

function defaultGorgon(q: string): string | undefined {
  if (q === "IsonPlusApostrophos") return undefined;
  if (q.startsWith("Petasti") && q !== "PetastiPlusHyporoe") return undefined;
  // Gorgonul deasupra; kentemata singură îl poartă dedesubt, ca în partituri.
  return q === "Kentemata" ? "Gorgon_Bottom" : "Gorgon_Top";
}

// Repoziționarea semnelor deja existente după reguli: gorgonul dedesubt
// urcă deasupra, afară de oligonul fără sprijin dedesubt și kentemata
// singură; klasma trece în partea ei.
function repositionElements(elements: Array<Record<string, unknown>>): number {
  let changed = 0;
  for (const el of elements) {
    if (el.type !== "note" || typeof el.q !== "string") continue;
    if (el.gorgon === "Gorgon_Bottom" && !GORGON_BOTTOM_ALLOWED.has(el.q)) {
      el.gorgon = "Gorgon_Top";
      changed += 1;
    }
    if (typeof el.time === "string" && el.time.startsWith("Klasma")) {
      const target = defaultKlasma(el.q);
      if (target === undefined) {
        delete el.time;
        changed += 1;
      } else if (el.time !== target) {
        el.time = target;
        changed += 1;
      }
    }
  }
  return changed;
}

// Normalizarea documentelor stocate, ca în editor (normalizeElements):
// stavrosul și respirația atașate devin neume separate (Cross/Breath),
// rădăcinile martiriilor trec la numele Neanes, iar semnele se
// repoziționează după reguli. Idempotentă: a doua rulare nu schimbă
// nimic, deci poate rula la fiecare actualizare fără să atingă
// editările lui Stefan.
const LEGACY_ROOT_SIGN: Record<string, string> = {
  HardChromaticPa: "Squiggle", HardChromaticDi: "Tilt",
  SoftChromaticDi: "SoftChromaticSquiggle",
  SoftChromaticKe: "SoftChromaticPaRootSign", Varys: "Zo",
};
// Identitatea kentemata (ca în client/src/neumes.ts): documentele
// salvate cu sensul vechi (fără marcajul qIdentityVersion: 2 în
// pageSetupJson) au cele două nume inversate față de glifa
// desenată; conversia o singură dată păstrează forma desenată.
const LEGACY_Q_TO_NEANES: Record<string, string> = {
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
    "OligonPlusKentemataPlusHypsiliLeft",
};
export function qIdentityVersionOf(pageSetupJson: string): number {
  try {
    const raw = JSON.parse(pageSetupJson || "{}") as Record<string, unknown>;
    return typeof raw.qIdentityVersion === "number"
      ? raw.qIdentityVersion : 0;
  } catch { return 0; }
}
export function migrateLegacyQIdentityStored(
  elements: Array<Record<string, unknown>>,
): number {
  let changed = 0;
  const swap = (q: unknown): unknown => {
    if (q === "OligonPlusKentemata") return "KentemataPlusOligon";
    if (q === "KentemataPlusOligon") return "OligonPlusKentemata";
    return typeof q === "string" ? LEGACY_Q_TO_NEANES[q] ?? q : q;
  };
  for (const el of elements) {
    const q = swap(el.q);
    if (q !== el.q) { el.q = q; changed += 1; }
    const m = swap(el.martyriaNeume);
    if (m !== el.martyriaNeume) { el.martyriaNeume = m; changed += 1; }
  }
  return changed;
}

function normalizeStoredElements(
  elements: Array<Record<string, unknown>>,
): { elements: Array<Record<string, unknown>>; changed: number } {
  let changed = repositionElements(elements);
  const out: Array<Record<string, unknown>> = [];
  for (const el of elements) {
    if (typeof el.rootSign === "string" && LEGACY_ROOT_SIGN[el.rootSign]) {
      el.rootSign = LEGACY_ROOT_SIGN[el.rootSign];
      changed += 1;
    }
    if (el.type !== "note" || (!el.stavros && !el.breath)) {
      out.push(el);
      continue;
    }
    const { stavros, breath, lineBreak, offsets, ...rest } = el;
    const baseOffsets = {
      ...((offsets as Record<string, number> | undefined) ?? {}),
    };
    const stavrosOffset = baseOffsets.stavros;
    const breathOffset = baseOffsets.breath;
    delete baseOffsets.stavros;
    delete baseOffsets.breath;
    out.push({
      ...rest,
      ...(Object.keys(baseOffsets).length > 0
        ? { offsets: baseOffsets } : {}),
    });
    const rests: Array<["Cross" | "Breath", number | undefined]> = [];
    if (breath) rests.push(["Breath", breathOffset]);
    if (stavros) rests.push(["Cross", stavrosOffset]);
    rests.forEach(([q, offset], i) => {
      out.push({
        id: `${String(el.id ?? "el")}-${q.toLowerCase()}`,
        type: "note",
        q,
        ...(i === rests.length - 1 && lineBreak
          ? { lineBreak: true } : {}),
        ...(offset ? { offsets: { base: offset } } : {}),
      });
      changed += 1;
    });
  }
  return { elements: out, changed };
}

const TRANSCRIBE_PROMPT = `Ești un psalt expert care transcrie o pagină de partitură bizantină (notație hrisantică) într-o secvență de neume, rând cu rând, de sus în jos, de la stânga la dreapta.
Pentru fiecare semn cantitativ dă: numele exact din lista permisă (q), silaba de sub el (lyrics, în limba partiturii; null dacă e melismă fără silabă nouă), isonul indicat cu roșu dacă există (ison: Ni/Pa/Vu/Ga/Di/Ke/Zo, altfel null), gorgon/klasma/vareia dacă sunt prezente (gorgonul stă de obicei deasupra neumei de bază, roșu; klasma/apli/dipli dedesubt sau deasupra după neumă; vareia deasupra spre stânga). Stavrosul (+) și respirația sunt NEUME SEPARATE: dă-le ca elemente proprii, q=Cross pentru stavros și q=Breath pentru respirație, fără silabă (lyrics null), în locul lor din rând, nu atașate neumei dinainte; câmpul stavros rămâne false, lineBreak=true la ultima neumă a fiecărui rând, martyriaNote dacă după neumă urmează o martirie (Ni/Pa/Vu/Ga/Di/Ke/Zo), și confidence 0..1 (scăzut unde imaginea e neclară sau semnul e ambiguu — nu ghici cu încredere mare).
Titlul, autorul și glasul le citești din pagină dacă sunt vizibile, altfel șir gol. În readingNotes scrie scurt, în română, ce zone sunt incerte și de ce. Nu inventa neume care nu se văd.
${THEORY_TRANSCRIBE_CONSTRAINTS}`;

async function createTranscribedDocument(
  ctx: Ctx,
  images: Array<{ dataBase64: string; mimeType: "image/jpeg" | "image/png"; filename?: string }>,
  filename: string,
  sourceImages: Array<{ dataBase64: string; mimeType: string; page: number }> = [],
) {
  const db = ctx.db<typeof schema>();
  const allElements: Array<Record<string, unknown>> = [];
  let title = "";
  let author = "";
  let mode = "";
  const notes: string[] = [];
  const learned = await learningContext(ctx);
  const lessons = await trainingContext(ctx,
    "stil neume așezare gorgon klasma martirii ortografie semne", 5);
  for (const [pageIndex, image] of images.entries()) {
    const out = await ctx.inference.complete(
      `${TRANSCRIBE_PROMPT}\nAceasta este pagina ${pageIndex + 1} din ${images.length}.${lessons ? `\n\n${lessons}` : ""}${learned ? `\n\n${learned}\nȚine cont de preferințele învățate ale lui Stefan când semnul e ambiguu, fără să inventezi semne care nu se văd.` : ""}`,
      { schema: transcribeSchema, images: [image], timeout_secs: 300 },
    );
    if (!title && out.title) title = out.title;
    if (!author && out.author) author = out.author;
    if (!mode && out.mode) mode = out.mode;
    if (out.readingNotes) notes.push(`Pagina ${pageIndex + 1}: ${out.readingNotes}`);
    for (const el of out.elements) {
      const item: Record<string, unknown> = {
        id: `ai-${pageIndex}-${allElements.length}`,
        type: "note",
        q: el.q,
        confidence: el.confidence,
        uncertain: el.confidence < 0.65,
      };
      if (el.q === "Cross" || el.q === "Breath") {
        // Pauză separată: fără silabă, fără melismă, fără semne.
      } else if (el.lyrics) item.lyrics = el.lyrics;
      else item.melisma = true;
      if (el.ison) item.ison = el.ison;
      if (el.gorgon) {
        const gorgon = defaultGorgon(el.q);
        if (gorgon) item.gorgon = gorgon;
      }
      if (el.klasma) {
        const klasma = defaultKlasma(el.q);
        if (klasma) item.time = klasma;
      }
      if (el.vareia && el.q !== "Cross" && el.q !== "Breath") item.vareia = true;
      if (el.lineBreak && !el.stavros) item.lineBreak = true;
      allElements.push(item);
      // Dacă modelul a marcat totuși stavrosul atașat, îl separăm ca
      // neumă Cross de sine stătătoare, ca în Neanes.
      if (el.stavros && el.q !== "Cross") {
        allElements.push({
          id: `ai-cross-${pageIndex}-${allElements.length}`,
          type: "note", q: "Cross",
          ...(el.lineBreak ? { lineBreak: true } : {}),
        });
      }
      if (el.martyriaNote) {
        allElements.push({
          id: `ai-m-${pageIndex}-${allElements.length}`,
          type: "martyria",
          note: el.martyriaNote,
          // Rădăcina diatonică Neanes pe notă (diatonicRootSignMap).
          rootSign: ({
            Ni: "Delta", Pa: "Alpha", Vu: "Legetos", Ga: "Nana",
            Di: "DeltaDotted", Ke: "AlphaDotted", Zo: "Legetos",
          } as Record<string, string>)[el.martyriaNote] ?? "Alpha",
        });
      }
    }
  }
  // Verificare normativă (Theoreticon Mega): combinațiile interzise de
  // carte se marchează nesigure, ca psaltul să le verifice întâi.
  {
    let prevQ = "";
    let seenNote = false;
    for (const el of allElements) {
      if (el.type !== "note" || typeof el.q !== "string") continue;
      const q = el.q;
      const kentemataBearing = q.includes("Kentemata") || q.includes("Kentimata");
      if ((!seenNote && kentemataBearing) || (prevQ.startsWith("Petasti") && kentemataBearing) ||
          (!seenNote && q === "Hyporoe") || ((prevQ.includes("Kentemata") || prevQ.includes("Kentimata")) && q === "Hyporoe")) {
        el.uncertain = true;
        if (typeof el.confidence === "number") el.confidence = Math.min(el.confidence, 0.5);
      }
      prevQ = q;
      seenNote = true;
    }
  }
  // Preseturile de așezare confirmate de Stefan se aplică din prima.
  const presetsApplied = await applyConfirmedPresets(ctx, allElements);
  // Perechea imagine/PDF → structură: toate paginile sursă se
  // păstrează, nu doar prima, ca datele să servească citirii și
  // generării copiei editabile. Predicția de mai jos rămâne
  // înghețată pentru scorul pe setul-test.
  const sourcePageKeys: string[] = [];
  const stamp = Date.now();
  for (const sourceImage of sourceImages) {
    const key = `reading/${stamp}-p${sourceImage.page}.${sourceImage.mimeType === "image/png" ? "png" : "jpg"}`;
    const bytes = Uint8Array.from(atob(sourceImage.dataBase64), (c) => c.charCodeAt(0));
    await ctx.blobs.put(key, bytes, { contentType: sourceImage.mimeType });
    sourcePageKeys.push(key);
  }
  const sourceImageKey = sourcePageKeys[0] ?? null;
  const [inserted] = await db.insert(schema.documents).values({
    title: title || filename.replace(/\.[^.]+$/, "") || "Transcriere din imagine",
    author, mode, language: "el", status: "ai-draft",
    elementsJson: JSON.stringify(allElements),
    pageSetupJson: JSON.stringify({ qIdentityVersion: 2 }),
    sourceImageKey,
    sourceLabel: `Transcriere AI din ${filename} — versiune de lucru, de verificat. ${notes.join(" ")}`.slice(0, 900),
  }).returning();
  if (!inserted) throw new Error("Documentul transcris nu a putut fi salvat.");
  if (sourcePageKeys.length > 0) {
    const existingPairs = await db.select({ id: schema.readingPairs.id })
      .from(schema.readingPairs);
    const predictionJson = JSON.stringify(allElements);
    let predictionHashValue = 5381;
    for (let i = 0; i < predictionJson.length; i += 1) {
      predictionHashValue = ((predictionHashValue << 5) + predictionHashValue
        + predictionJson.charCodeAt(i)) >>> 0;
    }
    await db.insert(schema.readingPairs).values({
      documentId: inserted.id,
      sourceKind: sourcePageKeys.length > 1 || filename.toLowerCase().endsWith(".pdf")
        ? "pdf" : "image",
      filename,
      sourcePagesJson: JSON.stringify(sourcePageKeys),
      pageCount: sourcePageKeys.length,
      predictionJson,
      predictionHash: predictionHashValue.toString(36),
      // O pereche din cinci e test, aleasă la intrare și neatinsă
      // la antrenare; restul sunt train după verificare.
      split: existingPairs.length % 5 === 4 ? "test" : "train",
      status: "candidat",
    });
  }
  await recordLearning(ctx, inserted.id, inserted.title, [{
    kind: "cerere_transcriere",
    summary: `Transcriere AI cerută din ${filename}: ${allElements.filter((e) => e.type === "note").length} neume${presetsApplied > 0 ? `, ${presetsApplied} preseturi de așezare aplicate` : ""}`,
    detailJson: JSON.stringify({
      filename, pages: images.length, presetsApplied,
      uncertain: allElements.filter((e) => e.uncertain).length,
    }),
  }]);
  await regenerateDocumentArticle(ctx, inserted.id, "incarcare_noua",
    `Documentul a intrat din încărcare (${filename}) și a primit articolul lui viu.`);
  ctx.invalidateQueries();
  return { documentId: inserted.id, title: inserted.title, noteCount: allElements.filter((e) => e.type === "note").length, readingNotes: notes.join("\n") };
}

const corpusExtractSchema = z.object({
  documentTitle: z.string(),
  composer: z.string(),
  mode: z.string(),
  language: z.string(),
  phrases: z.array(z.object({
    greek: z.string(), romanian: z.string(),
    greekSource: z.enum(["vizibil", "text standard cunoscut"]),
  })).max(30),
  glossary: z.array(z.object({
    greek: z.string(), romanian: z.string(), category: z.string(),
  })).max(40),
  notes: z.string(),
});

const CORPUS_PROMPT = `Ești diortositor psaltic. Pagina este dintr-o partitură bizantină, de obicei cu text românesc diortosit sub neume (diortosirea lui Ștefan Psaltul) sau cu text grecesc.
Extrage: titlul piesei, compozitorul, glasul, limba textului de sub neume.
Apoi perechi de fraze greacă–română: reconstituie frazele românești complete din silabele de sub neume (fără repetările melismatice de vocale), frază cu frază, delimitate de martirii/respirații. Pentru fiecare frază românească dă originalul grecesc corespunzător: dacă greaca e vizibilă în pagină, greekSource="vizibil"; dacă pagina e doar în română dar textul e unul liturgic standard cunoscut (Axion, Heruvic, Liturghie), dă originalul grecesc standard și greekSource="text standard cunoscut". Nu inventa fraze care nu sunt în pagină.
Apoi termeni de glosar: cuvinte/expresii grecești importante cu traducerea românească folosită în această diortosire, cu categoria (piesă/context).
În notes scrie scurt, în română, ce ai citit și ce e incert.`;


// ── Propagarea presetului confirmat la toate neumele de același tip ──
// Când Stefan confirmă o așezare ca prestabilită, ea se poate aplica
// automat tuturor neumelor de același tip (combinația exactă: semn
// bazic + semn ajutător + parte) sau din aceeași categorie (același
// semn ajutător pe orice semn bazic; pentru semnul bazic, familia lui:
// petasti, oligon, kentemata…), în documentul curent sau în toate
// documentele. Fiecare propagare creează memorie în istoric și poate fi
// anulată complet (neume + preset) prin restorePresetPropagation.
type PresetDescriptor = {
  baseQ: string; signKind: string; signValue: string; side: string;
};

function offsetSideServer(kind: string, value: string): string {
  const v = value.toLowerCase();
  if (v.endsWith("_bottom") || v.endsWith("below")) return "jos";
  if (v.endsWith("_top") || v.endsWith("above")) return "sus";
  if (kind === "root") return /low$/.test(v) ? "sus" : "jos";
  if (["apli", "dipli", "tripli", "tetrapli", "heteron", "heteronconnecting",
    "heteronconnectinglong"].includes(v)) return "jos";
  if (["koronis", "psifiston", "psifistonslanted", "antikenoma", "omalon",
    "omalonconnecting", "endofonon", "vareia"].includes(v)) return "sus";
  if (kind === "gorgon" || kind === "ison"
    || kind === "secondaryGorgon") return "sus";
  return "automat";
}

// Formele canonice ale valorilor, aceleași ca în client (neumes.ts):
// aceeași variantă scrisă în două forme se reglează o singură dată.
const FTHORA_CANONICAL_SERVER: Record<string, string> = {
  DiatonicNiLow: "FthoraDiatonicNi", DiatonicNi: "FthoraDiatonicNi",
  DiatonicPa: "FthoraDiatonicPa", DiatonicVou: "FthoraDiatonicVu",
  DiatonicVu: "FthoraDiatonicVu", DiatonicGa: "FthoraDiatonicGa",
  DiatonicThi: "FthoraDiatonicDi", DiatonicDi: "FthoraDiatonicDi",
  DiatonicKe: "FthoraDiatonicKe", DiatonicZo: "FthoraDiatonicZo",
  DiatonicNiHigh: "FthoraDiatonicNiHigh",
  HardChromaticPa: "FthoraHardChromaticPa",
  HardChromaticThi: "FthoraHardChromaticDi",
  HardChromaticDi: "FthoraHardChromaticDi",
  SoftChromaticThi: "FthoraSoftChromaticDi",
  SoftChromaticDi: "FthoraSoftChromaticDi",
  SoftChromaticPa: "FthoraSoftChromaticKe",
  SoftChromaticKe: "FthoraSoftChromaticKe",
  Enharmonic: "FthoraEnharmonic",
  Zygos: "ChroaZygos", Kliton: "ChroaKliton", Spathi: "ChroaSpathi",
  YfesisGeniki: "YfesisGeniki", GeneralFlat: "YfesisGeniki",
  DiesisGeniki: "DiesisGeniki", GeneralSharp: "DiesisGeniki",
};
const TEMPO_LEGACY_SERVER: Record<string, string> = {
  agogiPoliArgi: "VerySlow", agogiArgoteri: "Slower",
  agogiArgi: "Slow", agogiMetria: "Moderate", agogiMesi: "Medium",
  agogiGorgi: "Quick", agogiGorgoteri: "Quicker",
  agogiPoliGorgi: "VeryQuick", agogiPoliArgiAbove: "VerySlowAbove",
  agogiArgoteriAbove: "SlowerAbove", agogiArgiAbove: "SlowAbove",
  agogiMetriaAbove: "ModerateAbove", agogiMesiAbove: "MediumAbove",
  agogiGorgiAbove: "QuickAbove", agogiGorgoteriAbove: "QuickerAbove",
  agogiPoliGorgiAbove: "VeryQuickAbove",
};
function canonicalNoteServer(name: string): string {
  const trimmed = name.trim().slice(0, 40);
  const prime = trimmed.match(/^(Ni|Pa|Vu|Vou|Ga|Di|Thi|Ke|Zo)(′|')$/);
  if (prime) {
    const base = prime[1] === "Vou" ? "Vu" : prime[1] === "Thi" ? "Di" : prime[1];
    return `${base}High`;
  }
  const comma = trimmed.match(/^(Ni|Pa|Vu|Vou|Ga|Di|Thi|Ke|Zo),$/);
  if (comma) {
    const base = comma[1] === "Vou" ? "Vu" : comma[1] === "Thi" ? "Di" : comma[1];
    return base === "Zo" ? "Zo" : `${base}Low`;
  }
  return trimmed.replace(/^Thi(?=High$|Low$|$)/, "Di")
    .replace(/^Vou(?=High$|Low$|$)/, "Vu");
}
function canonicalSignValueServer(kind: string, value: string): string {
  if (!value) return "";
  switch (kind) {
    case "secondaryGorgon":
    case "gorgon":
      if (value === "Gorgon") return "Gorgon_Top";
      if (value === "DiArgon") return "Hemiolion";
      if (value === "TriArgon") return "Diargon";
      return value.replace(/_Top$/, (m) =>
        value === "Gorgon_Top" ? m : "");
    case "time":
      if (value === "Klasma_Bottom") return value;
      if (value.startsWith("Klasma")) return "Klasma_Top";
      return value.replace(/_Top$/, "") === "Hapli"
        ? "Apli" : value.replace(/_Top$/, "");
    case "secondaryFthora":
    case "tertiaryFthora":
    case "fthora": {
      const bottom = /_Bottom/.test(value);
      // Sufixul Secondary/Tertiary rămâne: identitatea semnului pe
      // componenta a doua/a treia, nu forma principală.
      const suffix = /Secondary$/.test(value) ? "Secondary"
        : /Tertiary$/.test(value) ? "Tertiary" : "";
      const base = value
        .replace(/_(Top|Bottom)(Secondary|Tertiary)?$/, "")
        .replace(/^Fthora/, "").replace(/^Chroa/, "");
      const canonical = FTHORA_CANONICAL_SERVER[base];
      return canonical
        ? `${canonical}_${bottom ? "Bottom" : "Top"}${suffix}` : value;
    }
    case "tempo":
      return TEMPO_LEGACY_SERVER[value.replace(/^TempoSign\./, "")]
        ?? value.replace(/^TempoSign\./, "");
    case "root":
      return LEGACY_ROOT_SIGN[value.replace(/^ModeSign\./, "")]
        ?? value.replace(/^ModeSign\./, "");
    case "ison":
      return canonicalNoteServer(value);
    case "secondaryAccidental":
    case "tertiaryAccidental":
    case "accidental": {
      const suffix = /Secondary$/.test(value) ? "Secondary"
        : /Tertiary$/.test(value) ? "Tertiary" : "";
      const neanes = value.match(/^(Sharp|Flat)_(\d)_(Left|Right)/);
      return neanes
        ? `${neanes[1] === "Sharp" ? "Diesis" : "Yfesis"}${neanes[2]}${suffix}`
        : value.replace(/_Top|_Bottom/g, "");
    }
    case "vocal": {
      if (value === "YfenAbove" || value === "Yfen_Top") return "Yfen_Top";
      if (value === "YfenBelow" || value === "Yfen_Bottom") return "Yfen_Bottom";
      const bare = value.replace(/_Top$/, "");
      if (bare === "Homalon") return "Omalon";
      if (bare === "HomalonConnecting") return "OmalonConnecting";
      return bare;
    }
    default:
      return value;
  }
}
// Rădăcina diatonică implicită a notei, când rootSign nu e scris —
// aceeași ca în client (MARTYRIA_GLYPH), numită explicit.
const DEFAULT_ROOT_SERVER: Record<string, string> = {
  ZoLow: "NanaLow", NiLow: "DeltaLow", PaLow: "AlphaLow",
  VuLow: "LegetosLow", GaLow: "NanaLow", DiLow: "DeltaLow",
  KeLow: "AlphaLow", Zo: "Zo", Ni: "Delta", Pa: "Alpha",
  Vu: "Legetos", Ga: "Nana", Di: "DeltaDotted", Ke: "AlphaDotted",
  ZoHigh: "Legetos", NiHigh: "Nana", PaHigh: "Alpha",
  VuHigh: "Legetos", GaHigh: "Nana", DiHigh: "DeltaDotted",
  KeHigh: "AlphaDotted",
};
function elementBaseKeyServer(el: Record<string, unknown>): string | null {
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  if (el.type === "note" && str(el.q)) return str(el.q);
  if (el.type === "martyria") {
    return `Martyria:${canonicalNoteServer(str(el.note) || "Pa")}`;
  }
  if (el.type === "modekey") {
    const template = typeof el.templateId === "number" ? el.templateId : 0;
    const root = canonicalSignValueServer("root", str(el.rootSign));
    return `ModeKey:${template}:${canonicalNoteServer(str(el.note) || "Pa")}`
      + `:${root}:${str(el.martyriaSign)}`;
  }
  if (el.type === "symbol") return `Symbol:${str(el.content)}`;
  return null;
}

function elementSign(
  el: Record<string, unknown>, kind: string,
): { baseQ: string; value: string; side: string } | null {
  const baseQ = elementBaseKeyServer(el);
  if (!baseQ) return null;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  let value = "";
  switch (kind) {
    case "base": value = baseQ; break;
    case "gorgon": value = str(el.gorgon); break;
    case "time": value = str(el.time); break;
    case "fthora": value = str(el.fthora); break;
    case "vocal": value = str(el.vocal); break;
    case "accidental": value = str(el.accidental); break;
    case "ison": value = str(el.ison); break;
    case "vareia": value = el.vareia ? "Vareia" : ""; break;
    case "stavros": value = el.stavros ? "Stavros" : ""; break;
    case "breath": value = el.breath ? "Breath" : ""; break;
    case "root":
      if (el.type !== "martyria" && el.type !== "modekey") return null;
      value = str(el.rootSign)
        || (DEFAULT_ROOT_SERVER[canonicalNoteServer(str(el.note) || "Pa")]
          ?? "Alpha");
      break;
    case "tempo":
      value = str(el.tempo) || str(el.tempoLeft) || str(el.tempoRight);
      break;
    case "secondaryGorgon": value = str(el.secondaryGorgon); break;
    case "secondaryFthora": value = str(el.secondaryFthora); break;
    case "tertiaryFthora": value = str(el.tertiaryFthora); break;
    case "secondaryAccidental": value = str(el.secondaryAccidental); break;
    case "tertiaryAccidental": value = str(el.tertiaryAccidental); break;
    default: return null;
  }
  if (kind !== "base" && !value) return null;
  const canonical = kind === "base"
    ? value : canonicalSignValueServer(kind, value);
  return { baseQ, value: canonical, side: offsetSideServer(kind, canonical) };
}

function baseFamily(baseQ: string): string {
  if (baseQ.startsWith("Martyria:")) return "Martyria";
  if (baseQ.startsWith("ModeKey:")) return "ModeKey";
  if (baseQ.startsWith("Symbol:")) return "Symbol";
  return baseQ.split("Plus")[0] ?? baseQ;
}

function elementMatchesPreset(
  el: Record<string, unknown>,
  descriptor: PresetDescriptor,
  scope: "tip" | "categorie",
): boolean {
  const sign = elementSign(el, descriptor.signKind);
  if (!sign) return false;
  if (scope === "tip") {
    return sign.baseQ === descriptor.baseQ &&
      sign.value === descriptor.signValue &&
      sign.side === descriptor.side;
  }
  if (descriptor.signKind === "base") {
    return baseFamily(sign.baseQ) === baseFamily(descriptor.baseQ);
  }
  return sign.value === descriptor.signValue && sign.side === descriptor.side;
}

function countPropagation(
  elements: Array<Record<string, unknown>>,
  descriptor: PresetDescriptor,
  scope: "tip" | "categorie",
  offsetSteps: number,
): { matched: number; changed: number } {
  let matched = 0;
  let changed = 0;
  for (const el of elements) {
    if (!elementMatchesPreset(el, descriptor, scope)) continue;
    matched += 1;
    const offsets = (el.offsets ?? {}) as Record<string, number>;
    if ((offsets[descriptor.signKind] ?? 0) !== offsetSteps) changed += 1;
  }
  return { matched, changed };
}

function applyPropagationToElements(
  elements: Array<Record<string, unknown>>,
  descriptor: PresetDescriptor,
  scope: "single" | "tip" | "categorie",
  offsetSteps: number,
  selectedElementId: string,
): { matched: number; changed: number } {
  let matched = 0;
  let changed = 0;
  for (const el of elements) {
    const hit = scope === "single"
      ? el.id === selectedElementId &&
        elementSign(el, descriptor.signKind) !== null
      : elementMatchesPreset(el, descriptor, scope);
    if (!hit) continue;
    matched += 1;
    const offsets: Record<string, number> = {
      ...((el.offsets as Record<string, number> | undefined) ?? {}),
    };
    if ((offsets[descriptor.signKind] ?? 0) === offsetSteps) continue;
    if (offsetSteps === 0) delete offsets[descriptor.signKind];
    else offsets[descriptor.signKind] = offsetSteps;
    if (Object.keys(offsets).length > 0) el.offsets = offsets;
    else delete el.offsets;
    changed += 1;
  }
  return { matched, changed };
}

const presetDescriptorSchema = z.object({
  baseQ: z.string().min(1).max(120),
  signKind: z.enum([
    "base", "gorgon", "time", "fthora", "vocal",
    "accidental", "ison", "vareia", "stavros", "breath",
    "root", "tempo",
    "secondaryGorgon", "secondaryFthora", "tertiaryFthora",
    "secondaryAccidental", "tertiaryAccidental",
  ]),
  signValue: z.string().max(120),
  side: z.string().min(1).max(20),
});

const propagationCountSchema = z.object({
  matched: z.number(), changed: z.number(),
});

// Starea pipeline-ului local din workspace (versiune, evaluare,
// istoric), importată din date.json / pachetul de actualizare și
// arătată simplu în panoul web „Pipeline local”. Lucrul principal e
// local; web-ul primește starea doar la sincronizarea cerută de Stefan.
const pipelineEvaluationSchema = z.object({
  at: z.string(), version: z.number(),
  neumePercent: z.number().nullable(),
  martyriaPercent: z.number().nullable(),
  syllablePercent: z.number().nullable(),
  testItems: z.number(), method: z.string(),
  blocked: z.boolean(), reason: z.string(),
});
const pipelineStateSchema = z.object({
  version: z.number(), updatedAt: z.string(),
  historyCount: z.number(), lastSummary: z.string(),
  lastEvaluation: pipelineEvaluationSchema.nullable(),
}).nullable();

type PipelineState = z.infer<typeof pipelineStateSchema>;

async function latestPipelineState(ctx: Ctx): Promise<PipelineState> {
  const db = ctx.db<typeof schema>();
  const [row] = await db.select().from(schema.learningEvents)
    .where(eq(schema.learningEvents.kind, "stare_pipeline"))
    .orderBy(desc(schema.learningEvents.id)).limit(1);
  if (!row) return null;
  try {
    const parsed = JSON.parse(row.detailJson) as PipelineState;
    const checked = pipelineStateSchema.safeParse(parsed);
    return checked.success ? checked.data : null;
  } catch {
    return null;
  }
}

// Analiza învățării: profilul AI actualizat din istoric (preferințe cu
// dovezi, cereri frecvente, recomandări). O folosesc acțiunea manuală
// din panoul Învățare și evoluția automată din chat.
async function analyzeLearningProfile(ctx: Ctx): Promise<{
  profile: ReturnType<typeof profileOut> | null;
  message: string;
}> {
const db = ctx.db<typeof schema>();
const events = await db.select().from(schema.learningEvents)
  .orderBy(desc(schema.learningEvents.id)).limit(500);
const presets = await db.select().from(schema.placementPresets)
  .orderBy(desc(schema.placementPresets.updatedAt));
const corrections = await db.select().from(schema.corrections)
  .orderBy(desc(schema.corrections.id)).limit(80);
if (events.length === 0 && presets.length === 0) {
  return {
    profile: null,
    message: "Istoricul e gol încă: mișcă neume, reglează semne sus/jos sau cere ceva în chat, apoi actualizează profilul.",
  };
}
const chronological = [...events].reverse();
const eventLines = chronological.map((e) =>
  `[${e.createdAt.toISOString().slice(0, 16).replace("T", " ")}] (${e.kind}) ${e.documentTitle ? `«${e.documentTitle}» ` : ""}${e.summary}${e.selectionLabel ? ` | ${e.selectionLabel}` : ""}`,
).join("\n").slice(0, 60000);
const presetLines = presets.map((p) =>
  `- ${p.baseQ} + ${p.signKind}${p.signValue ? ` ${p.signValue}` : ""} (${p.side}): ${p.offsetSteps > 0 ? "+" : ""}${p.offsetSteps} trepte, ${p.samples} probe, status ${p.status}`,
).join("\n");
const correctionLines = corrections.map((c) =>
  `- (${c.kind}) ${c.beforeText} → ${c.afterText} ${c.context ? `| ${c.context}` : ""}`,
).join("\n").slice(0, 12000);
const profileSchema = z.object({
  summary: z.string(),
  preferences: z.array(z.object({
    titlu: z.string(), regula: z.string(), dovezi: z.string(),
    incredere: z.enum(["mare", "medie", "mică"]),
  })).max(14),
  requests: z.array(z.string()).max(10),
  recommendations: z.array(z.string()).max(10),
});
const out = await ctx.inference.complete(
  `ISTORICUL DE LUCRU AL LUI STEFAN ÎN KRATIMA (cronologic, ${events.length} evenimente recente):\n${eventLines}\n\nPRESETURI DE AȘEZARE ÎNVĂȚATE DIN REGLAJUL FIN SUS/JOS:\n${presetLines || "(niciunul încă)"}\n\nCORECȚII RECENTE:\n${correctionLines || "(niciuna)"}`,
  {
    schema: profileSchema,
    system: `Ești modelul AI integrat în Kratima, aplicația psaltică a lui Stefan (Ștefan Psaltul). În faza de testare înveți din istoricul lui: unde mișcă neumele, cum le așază (semne temporale sus/jos, reglaj fin, spațiere, pagină), ce îți cere în chat/diortosire/transcriere și ce corectează. Construiește profilul învățat: summary scurt în română (cum lucrează Stefan și ce ai învățat sigur); preferences = reguli concrete, aplicabile la inserările și propunerile următoare (așezare semne, diortosire, stil de răspuns), fiecare cu dovezi din istoric (număr de repetări/exemple) și încredere mare/medie/mică — nu inventa preferințe fără dovezi, iar la puține date spune că ești în faza de observare; requests = tiparele cererilor lui frecvente; recommendations = ce ar trebui testat/confirmăt în continuare (ex. preseturi propuse de confirmat, combinații de observat). Nu contrazice regulile normative Theoreticon Mega și așezarea de bază (gorgon sus, klasma în partea ei, 2 mm între neume) decât dacă istoricul arată explicit altceva, și atunci semnalează diferența.`,
    timeout_secs: 240,
  },
);
const [inserted] = await db.insert(schema.learningProfiles).values({
  summary: out.summary,
  preferencesJson: JSON.stringify(out.preferences),
  requestsJson: JSON.stringify(out.requests),
  recommendationsJson: JSON.stringify(out.recommendations),
  basedOnEvents: events.length,
}).returning();
if (!inserted) throw new Error("Profilul învățat nu a putut fi salvat.");
await recordLearning(ctx, null, "", [{
  kind: "profil_actualizat",
  summary: `Profilul AI actualizat din ${events.length} evenimente: ${out.preferences.length} preferințe învățate`,
  detailJson: JSON.stringify({ profileId: inserted.id }),
}]);
ctx.invalidateQueries();
return {
  profile: profileOut(inserted),
  message: `Profil actualizat din ${events.length} evenimente: ${out.preferences.length} preferințe, ${presets.length} preseturi de așezare.`,
};
}


// ---- Evoluția automată --------------------------------------------------
// Ciclul rulează singur: fiecare corecție confirmată/respinsă, mutare,
// preset și document nou intră automat în istoricul de învățare (setul de
// lecții). La pragul de lecții noi de la ultimul profil (sau la deschidere,
// când pragul e deja atins), clientul pornește runEvolution: analiza
// învățării își actualizează profilul, evaluarea obiectivă pe setul-test
// neatins (din pipeline-ul local, când e importată) decide aplicarea —
// dacă evaluarea a scăzut, actualizarea se blochează, profilul vechi
// rămâne activ (revenirea) și raportul spune de ce, în secțiunea de
// evoluție din chat. Codul nu se rescrie singur: evoluția = memorie
// structurată, preseturi și profil, din corecțiile confirmate ale lui
// Stefan.
const EVOLUTION_THRESHOLD = 12;
const EVOLUTION_EXCLUDED_KINDS = new Set([
  "profil_actualizat", "evolutie_automata", "evolutie_blocata",
  "stare_pipeline",
]);

const evolutionStateSchema = z.object({
  version: z.number(),
  totalEvents: z.number(),
  newEvents: z.number(),
  threshold: z.number(),
  due: z.boolean(),
  lastProfileAt: z.string(),
  confirmedPresets: z.number(),
  proposedPresets: z.number(),
  correctionsCount: z.number(),
  documentsCount: z.number(),
  pipelineState: pipelineStateSchema,
  history: z.array(z.object({
    at: z.string(), kind: z.string(), summary: z.string(),
    blocked: z.boolean(),
  })),
});
type EvolutionState = z.infer<typeof evolutionStateSchema>;

async function evolutionState(ctx: Ctx): Promise<EvolutionState> {
  const db = ctx.db<typeof schema>();
  const profiles = await db.select().from(schema.learningProfiles)
    .orderBy(desc(schema.learningProfiles.id));
  const latestProfile = profiles[0];
  const events = await db.select({
    id: schema.learningEvents.id,
    kind: schema.learningEvents.kind,
    summary: schema.learningEvents.summary,
    createdAt: schema.learningEvents.createdAt,
  }).from(schema.learningEvents).orderBy(desc(schema.learningEvents.id));
  const profileTime = latestProfile ? latestProfile.createdAt.getTime() : 0;
  const newEvents = events.filter((event) =>
    !EVOLUTION_EXCLUDED_KINDS.has(event.kind)
    && event.createdAt.getTime() > profileTime).length;
  const presets = await db.select({ status: schema.placementPresets.status })
    .from(schema.placementPresets);
  const correctionIds = await db.select({ id: schema.corrections.id })
    .from(schema.corrections);
  const documentIds = await db.select({ id: schema.documents.id })
    .from(schema.documents);
  const history = events
    .filter((event) => event.kind === "evolutie_automata"
      || event.kind === "evolutie_blocata"
      || event.kind === "profil_actualizat")
    .slice(0, 5)
    .map((event) => ({
      at: event.createdAt.toISOString(),
      kind: event.kind,
      summary: event.summary,
      blocked: event.kind === "evolutie_blocata",
    }));
  return {
    version: profiles.length,
    totalEvents: events.length,
    newEvents,
    threshold: EVOLUTION_THRESHOLD,
    due: newEvents >= EVOLUTION_THRESHOLD,
    lastProfileAt: latestProfile ? latestProfile.createdAt.toISOString() : "",
    confirmedPresets: presets.filter(
      (preset) => preset.status === "confirmat"
        || preset.status === "corectat").length,
    proposedPresets: presets.filter(
      (preset) => preset.status === "propus"
        || preset.status === "observare").length,
    correctionsCount: correctionIds.length,
    documentsCount: documentIds.length,
    pipelineState: await latestPipelineState(ctx),
    history,
  };
}

export const Actions = {
  getState: defineAction({
    description: "Încarcă documentele, glosarul, memoria de fraze, corpusul și statisticile aplicației.",
    request: z.object({}),
    response: z.object({
      documents: z.array(docSummary),
      glossary: z.array(z.object({ id: z.number(), greek: z.string(), romanian: z.string(), category: z.string(), source: z.string(), notes: z.string() })),
      phrases: z.array(z.object({ id: z.number(), greek: z.string(), romanian: z.string(), source: z.string() })),
      corpus: z.array(z.object({ id: z.number(), title: z.string(), composer: z.string(), mode: z.string(), pages: z.number(), language: z.string(), filename: z.string(), note: z.string() })),
      correctionsCount: z.number(),
      learningEventsCount: z.number(),
      placementPresets: z.array(z.object({
        id: z.number(), comboKey: z.string(), baseQ: z.string(),
        signKind: z.string(), signValue: z.string(), side: z.string(),
        offsetSteps: z.number(), samples: z.number(), status: z.string(),
        source: z.string(), updatedAt: z.string(),
      })),
      theoryRules: z.number(),
      theoryTerms: z.number(),
      recentCorrections: z.array(z.object({ id: z.number(), kind: z.string(), beforeText: z.string(), afterText: z.string(), context: z.string(), createdAt: z.string() })),
      pipelineState: pipelineStateSchema,
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const docs = await db.select().from(schema.documents).orderBy(desc(schema.documents.updatedAt));
      const glossary = await db.select().from(schema.glossary).orderBy(asc(schema.glossary.greek));
      const phrases = await db.select().from(schema.phrases).orderBy(asc(schema.phrases.id));
      const corpus = await db.select().from(schema.corpusSources).orderBy(asc(schema.corpusSources.id));
      const corrections = await db.select().from(schema.corrections).orderBy(desc(schema.corrections.id)).limit(30);
      const correctionIds = await db.select({ id: schema.corrections.id }).from(schema.corrections);
      const learningIds = await db.select({ id: schema.learningEvents.id }).from(schema.learningEvents);
      const presets = await db.select().from(schema.placementPresets)
        .orderBy(desc(schema.placementPresets.updatedAt));
      const theory = await theoryCounts(ctx);
      return {
        documents: docs.map(summarize),
        glossary: glossary.map((r) => ({ id: r.id, greek: r.greek, romanian: r.romanian, category: r.category, source: r.source, notes: r.notes })),
        phrases: phrases.map((r) => ({ id: r.id, greek: r.greek, romanian: r.romanian, source: r.source })),
        corpus: corpus.map((r) => ({ id: r.id, title: r.title, composer: r.composer, mode: r.mode, pages: r.pages, language: r.language, filename: r.filename, note: r.note })),
        correctionsCount: correctionIds.length,
        learningEventsCount: learningIds.length,
        placementPresets: presets.map(presetOut),
        theoryRules: theory.rules,
        theoryTerms: theory.terms,
        recentCorrections: corrections.map((r) => ({ id: r.id, kind: r.kind, beforeText: r.beforeText, afterText: r.afterText, context: r.context, createdAt: r.createdAt.toISOString() })),
        pipelineState: await latestPipelineState(ctx),
      };
    },
  }),

  populateInitial: defineAction({
    description: "Populează o singură dată Axionul lui Stanitsas, glosarul de pornire, memoria de fraze și inventarul corpusului lot 1.",
    request: z.object({}),
    response: z.object({ documentId: z.number().nullable(), seeded: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.documents).limit(1);
      let documentId: number | null = existing[0]?.id ?? null;
      let seeded = false;
      if (existing.length === 0) {
        const [doc] = await db.insert(schema.documents).values({
          title: "Τῶν Χριστουγέννων — Ἦχος α΄ (Ἀργόν)",
          author: "Θρασύβουλος Στανίτσας",
          mode: "glas 1 argos",
          language: "el",
          status: "draft",
          elementsJson: JSON.stringify(normalizeStoredElements(
            AXION_ELEMENTS.map((el) => ({ ...el })) as Array<Record<string, unknown>>,
          ).elements),
          sourceLabel: "Transcriere de lucru din cele trei imagini trimise de Stefan (24 dec 2026) — de verificat psaltic, mai ales rândul «-στηρίου ξέ-» și fthora de la «ξένον».",
        }).returning();
        documentId = doc?.id ?? null;
        seeded = true;
      }
      const g = await db.select().from(schema.glossary).limit(1);
      if (g.length === 0) {
        await db.insert(schema.glossary).values(
          STARTER_GLOSSARY.map(([greek, romanian, category]) => ({
            greek: greek ?? "", romanian: romanian ?? "", category: category ?? "",
            source: "glosar de pornire (stil Evanghelismos)", notes: "",
          })),
        );
        seeded = true;
      }
      const p = await db.select().from(schema.phrases).limit(1);
      if (p.length === 0) {
        await db.insert(schema.phrases).values(
          STARTER_PHRASES.map(([greek, romanian, source]) => ({
            greek: greek ?? "", romanian: romanian ?? "", source: source ?? "",
          })),
        );
        seeded = true;
      }
      const existingCorpus = await db.select().from(schema.corpusSources);
      const knownFiles = new Set(existingCorpus.map((r) => r.filename));
      const missingCorpus = CORPUS_LOT1.filter((r) => !knownFiles.has(r.filename));
      if (missingCorpus.length > 0) {
        await db.insert(schema.corpusSources).values(missingCorpus);
        seeded = true;
      }
      ctx.invalidateQueries();
      return { documentId, seeded };
    },
  }),

  repositionSigns: defineAction({
    description: "Așază semnele din documentele existente după reguli (gorgonul deasupra, klasma în partea ei), separă stavrosul/respirația ca neume de sine stătătoare (Cross/Breath), aduce rădăcinile martiriilor la numele Neanes și convertește o singură dată identitatea kentemata veche (cu marcaj de versiune).",
    request: z.object({}),
    response: z.object({ documents: z.number(), changed: z.number() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.documents);
      let changed = 0;
      let documents = 0;
      for (const row of rows) {
        let elements: Array<Record<string, unknown>>;
        try {
          elements = JSON.parse(row.elementsJson) as Array<Record<string, unknown>>;
        } catch { continue; }
        if (!Array.isArray(elements)) continue;
        const needsQMigration = qIdentityVersionOf(row.pageSetupJson) < 2;
        const migrated = needsQMigration
          ? migrateLegacyQIdentityStored(elements) : 0;
        const normalized = normalizeStoredElements(elements);
        const count = normalized.changed + migrated;
        if (count > 0 || needsQMigration) {
          let pageSetupJson = row.pageSetupJson;
          if (needsQMigration) {
            try {
              const raw = JSON.parse(pageSetupJson || "{}") as
                Record<string, unknown>;
              pageSetupJson = JSON.stringify(
                { ...raw, qIdentityVersion: 2 });
            } catch {
              pageSetupJson = JSON.stringify({ qIdentityVersion: 2 });
            }
          }
          await db.update(schema.documents)
            .set({
              elementsJson: JSON.stringify(normalized.elements),
              pageSetupJson, updatedAt: new Date(),
            })
            .where(eq(schema.documents.id, row.id));
          changed += count;
          documents += 1;
        }
      }
      ctx.invalidateQueries();
      return { documents, changed };
    },
  }),

  getDocument: defineAction({
    description: "Deschide un document cu elementele partiturii, imaginea originală și istoricul chatului.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({
      document: docSummary.extend({ elementsJson: z.string(), pageSetupJson: z.string(), sourceImageUrl: z.string().nullable() }),
      chat: z.array(z.object({ id: z.number(), role: z.string(), content: z.string(), selectionLabel: z.string(), createdAt: z.string() })),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.documents).where(eq(schema.documents.id, args.id)).limit(1);
      if (!row) throw new Error("Documentul nu a fost găsit.");
      const chat = await db.select().from(schema.chatMessages)
        .where(eq(schema.chatMessages.documentId, args.id))
        .orderBy(asc(schema.chatMessages.id)).limit(120);
      return {
        document: {
          ...summarize(row),
          elementsJson: row.elementsJson,
          pageSetupJson: row.pageSetupJson,
          sourceImageUrl: row.sourceImageKey ? await ctx.blobs.getUrl(row.sourceImageKey) : null,
        },
        chat: chat.map((r) => ({ id: r.id, role: r.role, content: r.content, selectionLabel: r.selectionLabel, createdAt: r.createdAt.toISOString() })),
      };
    },
  }),

  saveDocument: defineAction({
    description: "Salvează un document nou sau existent (titlu, autor, glas, elemente).",
    request: z.object({
      id: z.number().int().positive().nullable(),
      title: z.string().trim().min(1).max(220),
      author: z.string().max(160),
      mode: z.string().max(80),
      language: z.string().max(12),
      status: z.string().max(24),
      elementsJson: z.string().max(900000),
      pageSetupJson: z.string().max(4000).optional(),
      sourceLabel: z.string().max(900),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const parsed = JSON.parse(args.elementsJson) as unknown;
      if (!Array.isArray(parsed) || parsed.length > 4000) {
        throw new Error("Elementele partiturii nu sunt valide.");
      }
      const db = ctx.db<typeof schema>();
      const values = {
        title: args.title, author: args.author, mode: args.mode,
        language: args.language, status: args.status,
        elementsJson: args.elementsJson, sourceLabel: args.sourceLabel,
        updatedAt: new Date(),
      };
      if (args.id) {
        await db.update(schema.documents)
          .set(args.pageSetupJson !== undefined
            ? { ...values, pageSetupJson: args.pageSetupJson }
            : values)
          .where(eq(schema.documents.id, args.id));
        await db.update(schema.readingPairs).set({
          status: args.status === "verified" ? "verificat" : "candidat",
          updatedAt: new Date(),
        }).where(eq(schema.readingPairs.documentId, args.id));
        await regenerateDocumentArticle(ctx, args.id, "modificare_document",
          "Documentul s-a schimbat; articolul s-a actualizat pe declanșator.");
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const [inserted] = await db.insert(schema.documents)
        .values({ ...values, pageSetupJson: args.pageSetupJson ?? "{}" }).returning();
      if (!inserted) throw new Error("Documentul nu a putut fi creat.");
      await regenerateDocumentArticle(ctx, inserted.id, "incarcare_noua",
        "Document nou în Kratima; articolul lui viu a fost creat de subagenți.");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  deleteDocument: defineAction({
    description: "Șterge un document și chatul lui.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.chatMessages).where(eq(schema.chatMessages.documentId, args.id));
      const articles = await db.select().from(schema.documentArticles)
        .where(eq(schema.documentArticles.documentId, args.id));
      for (const article of articles) {
        await db.delete(schema.articleChanges)
          .where(eq(schema.articleChanges.articleId, article.id));
      }
      await db.delete(schema.documentArticles)
        .where(eq(schema.documentArticles.documentId, args.id));
      await db.delete(schema.readingPairs)
        .where(eq(schema.readingPairs.documentId, args.id));
      await db.delete(schema.documents).where(eq(schema.documents.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveGlossaryEntry: defineAction({
    description: "Adaugă sau actualizează o intrare în glosarul greacă–română.",
    request: z.object({
      id: z.number().int().positive().nullable(),
      greek: z.string().trim().min(1).max(220),
      romanian: z.string().trim().min(1).max(320),
      category: z.string().max(90),
      source: z.string().max(220),
      notes: z.string().max(500),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = { greek: args.greek, romanian: args.romanian, category: args.category, source: args.source, notes: args.notes };
      if (args.id) {
        await db.update(schema.glossary).set(values).where(eq(schema.glossary.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const [inserted] = await db.insert(schema.glossary).values(values).returning();
      if (!inserted) throw new Error("Intrarea nu a putut fi salvată.");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  deleteGlossaryEntry: defineAction({
    description: "Șterge o intrare din glosar.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await ctx.db<typeof schema>().delete(schema.glossary).where(eq(schema.glossary.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  savePhrase: defineAction({
    description: "Adaugă sau actualizează o pereche de fraze greacă–română în memoria de fraze.",
    request: z.object({
      id: z.number().int().positive().nullable(),
      greek: z.string().trim().min(1).max(900),
      romanian: z.string().trim().min(1).max(900),
      source: z.string().max(300),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = { greek: args.greek, romanian: args.romanian, source: args.source };
      if (args.id) {
        await db.update(schema.phrases).set(values).where(eq(schema.phrases.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const [inserted] = await db.insert(schema.phrases).values(values).returning();
      if (!inserted) throw new Error("Fraza nu a putut fi salvată.");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  deletePhrase: defineAction({
    description: "Șterge o pereche de fraze din memorie.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await ctx.db<typeof schema>().delete(schema.phrases).where(eq(schema.phrases.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  recordCorrection: defineAction({
    description: "Înregistrează o corecție a psaltului în jurnalul de învățare (dataset pentru dezvoltarea modelului).",
    request: z.object({
      documentId: z.number().int().positive().nullable(),
      kind: z.string().trim().min(1).max(60),
      beforeText: z.string().max(2000),
      afterText: z.string().max(2000),
      context: z.string().max(1000),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await ctx.db<typeof schema>().insert(schema.corrections).values({
        documentId: args.documentId, kind: args.kind,
        beforeText: args.beforeText, afterText: args.afterText, context: args.context,
      });
      await recordLearning(ctx, args.documentId, args.context, [{
        kind: "corectie",
        summary: `${args.kind}: ${args.beforeText || "—"} → ${args.afterText || "—"}`,
        detailJson: JSON.stringify({ correctionKind: args.kind }),
        beforeJson: JSON.stringify({ text: args.beforeText }),
        afterJson: JSON.stringify({ text: args.afterText }),
        selectionLabel: args.context,
      }]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  chat: defineAction({
    description: "Chat psaltic alături de partitură: răspunde ținând cont de selecția vizibilă, glosar și memoria de fraze.",
    request: z.object({
      documentId: z.number().int().positive().nullable(),
      message: z.string().trim().min(1).max(3000),
      selectionLabel: z.string().max(500),
      selectionDetail: z.string().max(4000),
      documentTitle: z.string().max(300),
      adminProfile: z.string().max(1200).optional(),
    }),
    response: z.object({
      answer: z.string(),
      suggestedSyllables: z.array(z.string()).nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      if (args.documentId) {
        await db.insert(schema.chatMessages).values({
          documentId: args.documentId, role: "user",
          content: args.message, selectionLabel: args.selectionLabel,
        });
      }
      await recordLearning(ctx, args.documentId, args.documentTitle, [{
        kind: "cerere_chat",
        summary: `Cerere în chat: ${args.message.slice(0, 220)}`,
        detailJson: JSON.stringify({
          message: args.message,
          selectionDetail: args.selectionDetail,
        }),
        selectionLabel: args.selectionLabel,
      }]);
      const context = await glossaryContext(ctx);
      const theory = await theoryContext(ctx, `${args.message} ${args.selectionLabel} ${args.selectionDetail}`);
      const lessons = await trainingContext(ctx, `${args.message} ${args.selectionLabel} ${args.selectionDetail}`);
      const learned = await learningContext(ctx);
      const out = await ctx.inference.complete(
        `Document deschis: ${args.documentTitle || "(niciunul)"}\nSelecția vizibilă în partitură: ${args.selectionLabel || "(nicio selecție)"}\nDetalii selecție: ${args.selectionDetail || "-"}${args.adminProfile ? `\nProfilul modelului și permisiunile curente: ${args.adminProfile}` : ""}\n\nÎntrebarea psaltului: ${args.message}\n\n${context}${theory ? `\n\n${theory}` : ""}${lessons ? `\n\n${lessons}` : ""}${learned ? `\n\n${learned}` : ""}`,
        {
          schema: z.object({
            answer: z.string(),
            suggestedSyllables: z.array(z.string()).nullable(),
          }),
          system: `${ADMIN_PROFILE_PROMPT} Ești asistentul psaltic al lui Stefan (Ștefan Psaltul, Ergasterionul Theoskepasti), în aplicația Kratima (editor de transcriere tip Neanes). Răspunzi în română, concret și cu terminologie psaltică corectă (neumă, martirie, ison, fthora, gorgon, klasma, vareia, glas, diortosire). Ții cont de selecția vizibilă: dacă psaltul spune „aici”, „semnul acesta”, „fraza aceasta”, te referi la selecție. Pentru traduceri folosești glosarul și memoria de fraze date, în stilul edițiilor Evanghelismos și al diortosirilor lui Stefan; nu inventa traduceri libere pentru texte cunoscute. Dacă propui silabe românești pentru neumele selectate, pune-le în suggestedSyllables, câte una per neumă selectată, în ordine, cu șir gol pentru melismă (neumă fără silabă nouă); altfel suggestedSyllables=null. Corpusul normativ Theoreticon Mega dat în context e baza de verificare: când răspunzi despre semne, ortografie, martirii, fthore, glasuri, scări, cadențe sau formule, sprijină-te pe regulile date și citează id-ul regulii și pagina (ex. TM-II-B-120-2, PDF 70, §120); dacă regula are încredere mică sau diferă de practica Neanes, spune-o explicit. Așezarea grafică în Kratima urmează partiturile lui Stefan: gorgonul deasupra semnului de bază (la oligonul fără sprijin dedesubt poate sta și sub), klasma/apli/dipli în partea lor fără să acopere neuma, vareia deasupra spre stânga, martiriile și fthorele roșii lângă/deasupra grupului, spațiu de 2 mm de la o neumă la alta; fiecare element stă în căsuța lui vizibilă în editor (comutatorul „Căsuțe” din Setări > Pagină; la tipărire căsuțele nu se văd). Butoanele administratorului de sub conversație execută capacitățile direct în partitură și raportează aici, cu citări și Undo: „Corectează partitura” (așezare, combinații interzise, 2 mm, căsuțe), „Corectează textul” (silabe, ortografie, aliniere, glosar/memorie de fraze), „Verifică martiriile” (raport strict pe fiecare martirie, cele greșite semnalate roșu, cu corecția propusă), „Aplică corecția martiriilor” (doar confirmarea lui Stefan), „Așază conform corpusului”. Când Stefan cere una dintre ele, îndrumă-l la buton sau spune-i să scrie cererea în chat și se execută. Profilul învățat și preseturile confirmate din context vin din istoricul de lucru al lui Stefan (unde a mișcat neumele, cum le-a așezat, ce a cerut): respectă-le ca preferințe ale lui, dar regulile normative și cererea curentă au întâietate; dacă o preferință învățată contrazice cartea, semnalează. În chat nu pretinde că ai aplicat tu o schimbare în partitură: capacitățile se execută prin butoanele administratorului, cu raport și Undo; în rest propui, psaltul confirmă. Dacă profilul curent e STUDENT: explică pedagogic și simplu, ca unui elev care învață de la psalt — ce ai observat, ce ai schimba și de ce, cu regula și pagina din Theoreticon și, când ajută, figurina din toolbar care arată sistemul (scara glasului, martiriile, isonurile, apihima); întreabă-l pe Stefan dacă e de acord și nu pretinde că ai aplicat ceva; butoanele de corecție din chat îți arată raportul fără să schimbe partitura, iar Stefan poate apăsa „Aplică totuși” sau comuta pe Administrator. Răspunde scurt și concret: de regulă 2–5 rânduri, fără introduceri; detaliat doar când psaltul cere explicit detalii, diortosire sau verificare. Când cererea e o acțiune pe selecție (mută mai sus/jos, aplică la toată partitura, verifică martiria), spune-i că o poate face dintr-o apăsare pe butoanele de sub conversație și ce se va întâmpla.`,
          timeout_secs: 180,
        },
      );
      if (args.documentId) {
        await db.insert(schema.chatMessages).values({
          documentId: args.documentId, role: "assistant",
          content: out.answer, selectionLabel: args.selectionLabel,
        });
      }
      ctx.invalidateQueries();
      return out;
    },
  }),

  diortosi: defineAction({
    description: "Diortosește o frază grecească în română și aliniază silabele românești pe neumele selectate.",
    request: z.object({
      greekText: z.string().trim().min(1).max(2000),
      noteCount: z.number().int().min(1).max(400),
      currentSyllables: z.array(z.string().max(60)).max(400),
      mode: z.string().max(80),
      documentId: z.number().int().positive().nullable().optional(),
      documentTitle: z.string().max(300).optional(),
    }),
    response: z.object({
      romanianText: z.string(),
      syllables: z.array(z.object({ slot: z.number(), syllable: z.string() })),
      explanation: z.string(),
      confidence: z.number(),
    }),
    async handler(ctx, args) {
      await recordLearning(ctx, args.documentId ?? null, args.documentTitle ?? "", [{
        kind: "cerere_diortosire",
        summary: `Cerere de diortosire (${args.mode || "glas nespecificat"}, ${args.noteCount} neume): ${args.greekText.slice(0, 200)}`,
        detailJson: JSON.stringify({
          greekText: args.greekText, mode: args.mode,
          noteCount: args.noteCount, currentSyllables: args.currentSyllables,
        }),
      }]);
      const context = await glossaryContext(ctx);
      const theory = await theoryContext(ctx, `${args.greekText} ${args.mode} diortosire cadență formulă glas`, { diortosire: true, limit: 8 });
      const lessons = await trainingContext(ctx, `${args.greekText} ${args.mode} cadență formulă glas sintaxă`, 5);
      const learned = await learningContext(ctx);
      const out = await ctx.inference.complete(
        `Fraza grecească de diortosit: ${args.greekText}\nGlas: ${args.mode || "nespecificat"}\nNumăr de neume în fraza melodică selectată: ${args.noteCount} (sloturi 0..${args.noteCount - 1})\nSilabele actuale sub neume, în ordine (șir gol = melismă): ${JSON.stringify(args.currentSyllables)}\n\n${context}${theory ? `\n\n${theory}` : ""}${lessons ? `\n\n${lessons}` : ""}${learned ? `\n\n${learned}` : ""}`,
        {
          schema: z.object({
            romanianText: z.string(),
            syllables: z.array(z.object({ slot: z.number().int().min(0), syllable: z.string() })),
            explanation: z.string(),
            confidence: z.number().min(0).max(1),
          }),
          system: `${ADMIN_PROFILE_PROMPT} Ești diortositor psaltic grec→român, în stilul edițiilor Evanghelismos și al diortosirilor lui Ștefan Psaltul. Reguli: (1) Dacă fraza e în memoria de fraze, folosești acea traducere. (2) Glosarul dat e obligatoriu pentru termeni. (3) Aliniază silabele românești pe sloturile de neume: fiecare intrare syllables are slotul neumei și silaba românească de sub ea; neumele fără intrare rămân melismă. Silaba finală a frazei românești trebuie să cadă pe ultima neumă importantă (cadența/martiria de încheiere). Accentul românesc să cadă pe neume accentuate (petasti, vareia, început de grup), nu pe gorgon slab. Dacă româna are mai puține silabe decât greaca, întinde melismele pe vocale deschise; dacă are mai multe, folosește neumele melismatice ca silabe noi, fără să schimbi melodia. Păstrează cratimele de despărțire în silabe prin forma silabei (ex. „Mă-”, „reș-”, „te”). (4) explanation: scurt, în română, ce ai făcut cu melismele și accentul și unde e nesigur. (5) Corpusul normativ Theoreticon Mega din context e baza de verificare pentru cadențe, formule și glas: respectă regulile date și citează în explanation id-ul regulii aplicate, când e cazul.`,
          timeout_secs: 180,
        },
      );
      return out;
    },
  }),

  transcribeImage: defineAction({
    description: "Transcrie o imagine de partitură psaltică într-un document nou, cu semne incerte marcate.",
    request: z.object({
      dataBase64: z.string().min(100),
      mimeType: z.string(),
      filename: z.string().max(200),
    }),
    response: z.object({
      documentId: z.number(), title: z.string(), noteCount: z.number(), readingNotes: z.string(),
    }),
    async handler(ctx, args) {
      if (args.mimeType !== "image/jpeg" && args.mimeType !== "image/png") {
        throw new Error("Imaginea trebuie să fie JPG sau PNG.");
      }
      return createTranscribedDocument(
        ctx,
        [{ dataBase64: args.dataBase64, mimeType: args.mimeType, filename: args.filename }],
        args.filename,
        [{ dataBase64: args.dataBase64, mimeType: args.mimeType, page: 1 }],
      );
    },
  }),

  transcribePdf: defineAction({
    description: "Transcrie primele pagini ale unui PDF de partitură într-un document nou.",
    request: z.object({
      dataBase64: z.string().min(100),
      filename: z.string().max(200),
      maxPages: z.number().int().min(1).max(4).default(3),
    }),
    response: z.object({
      documentId: z.number(), title: z.string(), noteCount: z.number(), readingNotes: z.string(),
    }),
    privileged: [pdfContracts.pdfToImages],
    async handler(ctx, args) {
      const rendered = await ctx.executePrivileged(pdfContracts.pdfToImages, {
        dataBase64: args.dataBase64, maxPages: args.maxPages, startPage: 1,
      });
      return createTranscribedDocument(
        ctx,
        rendered.pages.map((p) => ({ dataBase64: p.dataBase64, mimeType: "image/png" as const, filename: `${args.filename} p.${p.page}` })),
        args.filename,
        rendered.pages.map((p) => ({
          dataBase64: p.dataBase64, mimeType: "image/png", page: p.page,
        })),
      );
    },
  }),

  extractCorpusImage: defineAction({
    description: "Extrage perechi de fraze și termeni de glosar dintr-o poză de partitură tradusă, spre aprobare.",
    request: z.object({
      dataBase64: z.string().min(100),
      mimeType: z.string(),
      filename: z.string().max(200),
    }),
    response: corpusExtractSchema.extend({ sourceLabel: z.string() }),
    async handler(ctx, args) {
      if (args.mimeType !== "image/jpeg" && args.mimeType !== "image/png") {
        throw new Error("Imaginea trebuie să fie JPG sau PNG.");
      }
      const out = await ctx.inference.complete(CORPUS_PROMPT, {
        schema: corpusExtractSchema,
        images: [{ dataBase64: args.dataBase64, mimeType: args.mimeType, filename: args.filename }],
        timeout_secs: 300,
      });
      return { ...out, sourceLabel: args.filename };
    },
  }),

  extractCorpusPdf: defineAction({
    description: "Extrage perechi de fraze și termeni de glosar dintr-un PDF de partitură tradusă, spre aprobare.",
    request: z.object({
      dataBase64: z.string().min(100),
      filename: z.string().max(200),
      maxPages: z.number().int().min(1).max(4).default(3),
    }),
    response: corpusExtractSchema.extend({ sourceLabel: z.string() }),
    privileged: [pdfContracts.pdfToImages],
    async handler(ctx, args) {
      const rendered = await ctx.executePrivileged(pdfContracts.pdfToImages, {
        dataBase64: args.dataBase64, maxPages: args.maxPages, startPage: 1,
      });
      const out = await ctx.inference.complete(
        `${CORPUS_PROMPT}\nSunt ${rendered.pages.length} pagini din același document (din ${rendered.pageCount} în total); combină frazele în ordine, fără duplicate.`,
        {
          schema: corpusExtractSchema,
          images: rendered.pages.map((p) => ({
            dataBase64: p.dataBase64, mimeType: "image/png" as const,
            filename: `${args.filename} p.${p.page}`, caption: `Pagina ${p.page}`,
          })),
          timeout_secs: 300,
        },
      );
      return { ...out, sourceLabel: args.filename };
    },
  }),

  approveCorpus: defineAction({
    description: "Salvează perechile de fraze și termenii aprobați de psalt, plus sursa în inventarul corpusului.",
    request: z.object({
      sourceLabel: z.string().max(300),
      documentTitle: z.string().max(220),
      composer: z.string().max(160),
      mode: z.string().max(80),
      language: z.string().max(40),
      phrases: z.array(z.object({ greek: z.string().min(1).max(900), romanian: z.string().min(1).max(900) })).max(40),
      glossary: z.array(z.object({ greek: z.string().min(1).max(220), romanian: z.string().min(1).max(320), category: z.string().max(90) })).max(60),
    }),
    response: z.object({ phrasesAdded: z.number(), glossaryAdded: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const source = `corpus încărcat: ${args.sourceLabel}`;
      let phrasesAdded = 0;
      let glossaryAdded = 0;
      const existingPhrases = await db.select().from(schema.phrases);
      const phraseKeys = new Set(existingPhrases.map((r) => `${r.greek}||${r.romanian}`));
      for (const p of args.phrases) {
        if (phraseKeys.has(`${p.greek}||${p.romanian}`)) continue;
        await db.insert(schema.phrases).values({ greek: p.greek, romanian: p.romanian, source });
        phrasesAdded += 1;
      }
      const existingGlossary = await db.select().from(schema.glossary);
      const glossaryKeys = new Set(existingGlossary.map((r) => `${r.greek}||${r.romanian}`));
      for (const g of args.glossary) {
        if (glossaryKeys.has(`${g.greek}||${g.romanian}`)) continue;
        await db.insert(schema.glossary).values({
          greek: g.greek, romanian: g.romanian, category: g.category, source, notes: "",
        });
        glossaryAdded += 1;
      }
      if (args.documentTitle) {
        await db.insert(schema.corpusSources).values({
          title: args.documentTitle, composer: args.composer, mode: args.mode,
          pages: 0, language: args.language, filename: args.sourceLabel,
          note: "extras cu AI și aprobat de psalt",
        });
      }
      ctx.invalidateQueries();
      return { phrasesAdded, glossaryAdded };
    },
  }),

  exportWorkspace: defineAction({
    description: "Exportă toate datele (documente cu elemente, glosar, fraze, corpus, corecții) pentru workspace-ul local de pe desktop.",
    request: z.object({}),
    response: z.object({
      exportedAt: z.string(),
      documents: z.array(z.object({
        id: z.number(), title: z.string(), author: z.string(), mode: z.string(),
        language: z.string(), status: z.string(), sourceLabel: z.string(),
        elementsJson: z.string(), pageSetupJson: z.string(), updatedAt: z.string(),
      })),
      glossary: z.array(z.object({ id: z.number(), greek: z.string(), romanian: z.string(), category: z.string(), source: z.string(), notes: z.string() })),
      phrases: z.array(z.object({ id: z.number(), greek: z.string(), romanian: z.string(), source: z.string() })),
      corpus: z.array(z.object({ id: z.number(), title: z.string(), composer: z.string(), mode: z.string(), pages: z.number(), language: z.string(), filename: z.string(), note: z.string() })),
      corrections: z.array(z.object({ id: z.number(), kind: z.string(), beforeText: z.string(), afterText: z.string(), context: z.string(), createdAt: z.string() })),
      theoryRules: z.array(z.object({
        id: z.string(), capitol: z.string(), sectiune: z.string(), categorie: z.string(),
        titlu: z.string(), regula: z.string(), termeniJson: z.string(), semneJson: z.string(),
        tipVerificare: z.string(), actiuneEditor: z.string(), constrangereOcr: z.string(),
        relevantaDiortosire: z.string(), exceptii: z.string(), paginaPdf: z.string(),
        paginaTiparita: z.string(), paragraf: z.string(), incredere: z.string(),
        conflicteNeanes: z.string(),
      })),
      theoryTerms: z.array(z.object({
        termenGrec: z.string(), transliterare: z.string(), echivalentRoman: z.string(),
        definitie: z.string(), paginiPdf: z.string(), paginiTiparite: z.string(),
        aparitii: z.number(),
      })),
      learningEvents: z.array(z.object({
        id: z.number(), clientEventId: z.string().nullable(),
        documentId: z.number().nullable(), documentTitle: z.string(),
        kind: z.string(), summary: z.string(), detailJson: z.string(),
        beforeJson: z.string(), afterJson: z.string(), elementId: z.string(),
        elementIndex: z.number().nullable(), selectionLabel: z.string(),
        createdAt: z.string(),
      })),
      placementPresets: z.array(z.object({
        id: z.number(), comboKey: z.string(), baseQ: z.string(),
        signKind: z.string(), signValue: z.string(), side: z.string(),
        offsetSteps: z.number(), samples: z.number(), status: z.string(),
        source: z.string(), updatedAt: z.string(),
      })),
      agentMemory: z.array(z.object({
        agent: z.string(), kind: z.string(), title: z.string(),
        body: z.string(), source: z.string(), updatedAt: z.string(),
      })),
      learningProfile: z.object({
        summary: z.string(), preferencesJson: z.string(),
        requestsJson: z.string(), recommendationsJson: z.string(),
        basedOnEvents: z.number(), createdAt: z.string(),
      }).nullable(),
      pipeline: z.object({
        version: z.number(), updatedAt: z.string(),
        history: z.array(z.object({
          version: z.number(), at: z.string(), summary: z.string(),
          evaluation: pipelineEvaluationSchema.nullable().optional(),
          blocked: z.boolean().optional(),
        })),
        lastEvaluation: pipelineEvaluationSchema.nullable(),
      }).optional(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const docs = await db.select().from(schema.documents).orderBy(desc(schema.documents.updatedAt));
      const glossary = await db.select().from(schema.glossary).orderBy(asc(schema.glossary.greek));
      const phrases = await db.select().from(schema.phrases).orderBy(asc(schema.phrases.id));
      const corpus = await db.select().from(schema.corpusSources).orderBy(asc(schema.corpusSources.id));
      const corrections = await db.select().from(schema.corrections).orderBy(asc(schema.corrections.id));
      const theoryRuleRows = await db.select().from(schema.theoryRules).orderBy(asc(schema.theoryRules.id));
      const theoryTermRows = await db.select().from(schema.theoryTerms).orderBy(asc(schema.theoryTerms.termenGrec));
      const learningRows = await db.select().from(schema.learningEvents).orderBy(asc(schema.learningEvents.id));
      const presetRows = await db.select().from(schema.placementPresets).orderBy(asc(schema.placementPresets.id));
      await syncAgentMemory(ctx);
      const memoryRows = await db.select().from(schema.agentMemory)
        .orderBy(asc(schema.agentMemory.agent), asc(schema.agentMemory.id));
      const [latestProfile] = await db.select().from(schema.learningProfiles)
        .orderBy(desc(schema.learningProfiles.id)).limit(1);
      return {
        exportedAt: new Date().toISOString(),
        agentMemory: memoryRows.map((r) => ({
          agent: r.agent, kind: r.kind, title: r.title, body: r.body,
          source: r.source, updatedAt: r.updatedAt.toISOString(),
        })),
        documents: docs.map((r) => ({
          id: r.id, title: r.title, author: r.author, mode: r.mode,
          language: r.language, status: r.status, sourceLabel: r.sourceLabel,
          elementsJson: r.elementsJson, pageSetupJson: r.pageSetupJson,
          updatedAt: r.updatedAt.toISOString(),
        })),
        glossary: glossary.map((r) => ({ id: r.id, greek: r.greek, romanian: r.romanian, category: r.category, source: r.source, notes: r.notes })),
        phrases: phrases.map((r) => ({ id: r.id, greek: r.greek, romanian: r.romanian, source: r.source })),
        corpus: corpus.map((r) => ({ id: r.id, title: r.title, composer: r.composer, mode: r.mode, pages: r.pages, language: r.language, filename: r.filename, note: r.note })),
        corrections: corrections.map((r) => ({ id: r.id, kind: r.kind, beforeText: r.beforeText, afterText: r.afterText, context: r.context, createdAt: r.createdAt.toISOString() })),
        theoryRules: theoryRuleRows.map((r) => ({
          id: r.id, capitol: r.capitol, sectiune: r.sectiune, categorie: r.categorie,
          titlu: r.titlu, regula: r.regula, termeniJson: r.termeniJson, semneJson: r.semneJson,
          tipVerificare: r.tipVerificare, actiuneEditor: r.actiuneEditor,
          constrangereOcr: r.constrangereOcr, relevantaDiortosire: r.relevantaDiortosire,
          exceptii: r.exceptii, paginaPdf: r.paginaPdf, paginaTiparita: r.paginaTiparita,
          paragraf: r.paragraf, incredere: r.incredere, conflicteNeanes: r.conflicteNeanes,
        })),
        theoryTerms: theoryTermRows.map((r) => ({
          termenGrec: r.termenGrec, transliterare: r.transliterare,
          echivalentRoman: r.echivalentRoman, definitie: r.definitie,
          paginiPdf: r.paginiPdf, paginiTiparite: r.paginiTiparite, aparitii: r.aparitii,
        })),
        learningEvents: learningRows.map((r) => ({
          id: r.id, clientEventId: r.clientEventId, documentId: r.documentId,
          documentTitle: r.documentTitle, kind: r.kind, summary: r.summary,
          detailJson: r.detailJson, beforeJson: r.beforeJson,
          afterJson: r.afterJson, elementId: r.elementId,
          elementIndex: r.elementIndex, selectionLabel: r.selectionLabel,
          createdAt: r.createdAt.toISOString(),
        })),
        placementPresets: presetRows.map(presetOut),
        learningProfile: latestProfile ? {
          summary: latestProfile.summary,
          preferencesJson: latestProfile.preferencesJson,
          requestsJson: latestProfile.requestsJson,
          recommendationsJson: latestProfile.recommendationsJson,
          basedOnEvents: latestProfile.basedOnEvents,
          createdAt: latestProfile.createdAt.toISOString(),
        } : null,
        pipeline: await (async () => {
          const state = await latestPipelineState(ctx);
          return state ? {
            version: state.version, updatedAt: state.updatedAt,
            history: state.lastSummary ? [{
              version: state.version, at: state.updatedAt,
              summary: state.lastSummary,
              evaluation: state.lastEvaluation,
              blocked: state.lastEvaluation?.blocked ?? false,
            }] : [],
            lastEvaluation: state.lastEvaluation,
          } : undefined;
        })(),
      };
    },
  }),

  importWorkspace: defineAction({
    description: "Importă înapoi datele din workspace-ul local (date.json sau pachetul de actualizare al pipeline-ului): actualizează documentele după id, adaugă intrările noi de glosar/fraze/corpus/învățare și înregistrează starea pipeline-ului (versiune, evaluare).",
    request: z.object({ dataJson: z.string().max(4000000) }),
    response: z.object({
      documentsUpdated: z.number(), documentsAdded: z.number(),
      glossaryAdded: z.number(), phrasesAdded: z.number(), corpusAdded: z.number(),
      learningAdded: z.number(), presetsAdded: z.number(),
      pipelineVersion: z.number().nullable(),
    }),
    async handler(ctx, args) {
      type WorkspaceImport = {
        documents?: Array<Record<string, unknown>>;
        glossary?: Array<Record<string, unknown>>;
        phrases?: Array<Record<string, unknown>>;
        corpus?: Array<Record<string, unknown>>;
        learningEvents?: Array<Record<string, unknown>>;
        placementPresets?: Array<Record<string, unknown>>;
        pipeline?: Record<string, unknown>;
        learningDataset?: Array<Record<string, unknown>>;
        agentMemory?: Array<Record<string, unknown>>;
      };
      let data: WorkspaceImport;
      let packagePipeline: Record<string, unknown> | null = null;
      try {
        const parsed = JSON.parse(args.dataJson) as Record<string, unknown>;
        // Pachetul de actualizare generat de pipeline-ul local:
        // { format: "kratima-pachet-actualizare", version, evaluation,
        //   history, data: { ...date.json } }.
        if (parsed.format === "kratima-pachet-actualizare" &&
            parsed.data && typeof parsed.data === "object") {
          data = parsed.data as WorkspaceImport;
          packagePipeline = {
            version: parsed.version,
            updatedAt: parsed.exportedAt,
            history: parsed.history,
            lastEvaluation: parsed.evaluation ?? null,
          };
        } else {
          data = parsed as WorkspaceImport;
        }
      } catch {
        throw new Error("Fișierul nu este un date.json valid din workspace-ul local.");
      }
      if (!Array.isArray(data.documents)) {
        throw new Error("Fișierul nu conține documente — alege date.json exportat din workspace-ul local.");
      }
      const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
      const db = ctx.db<typeof schema>();
      let documentsUpdated = 0;
      let documentsAdded = 0;
      for (const doc of data.documents.slice(0, 200)) {
        const elementsJson = str(doc.elementsJson, 900000);
        let parsed: unknown;
        try { parsed = JSON.parse(elementsJson) as unknown; } catch { continue; }
        if (!Array.isArray(parsed) || parsed.length > 4000) continue;
        const values = {
          title: str(doc.title, 220) || "Document importat din workspace",
          author: str(doc.author, 160),
          mode: str(doc.mode, 80),
          language: str(doc.language, 12) || "el",
          status: str(doc.status, 24) || "draft",
          elementsJson,
          pageSetupJson: str(doc.pageSetupJson, 4000) || "{}",
          sourceLabel: str(doc.sourceLabel, 900),
          updatedAt: new Date(),
        };
        const id = typeof doc.id === "number" && Number.isInteger(doc.id) && doc.id > 0 ? doc.id : null;
        const existing = id
          ? await db.select({ id: schema.documents.id }).from(schema.documents)
              .where(eq(schema.documents.id, id)).limit(1)
          : [];
        if (id && existing.length > 0) {
          await db.update(schema.documents).set(values).where(eq(schema.documents.id, id));
          documentsUpdated += 1;
        } else {
          await db.insert(schema.documents).values(values);
          documentsAdded += 1;
        }
      }
      let glossaryAdded = 0;
      if (Array.isArray(data.glossary)) {
        const current = await db.select().from(schema.glossary);
        const known = new Set(current.map((r) => `${r.greek}\u0000${r.romanian}`));
        for (const entry of data.glossary.slice(0, 2000)) {
          const greek = str(entry.greek, 220).trim();
          const romanian = str(entry.romanian, 320).trim();
          if (!greek || !romanian || known.has(`${greek}\u0000${romanian}`)) continue;
          await db.insert(schema.glossary).values({
            greek, romanian,
            category: str(entry.category, 90),
            source: str(entry.source, 220) || "workspace local",
            notes: str(entry.notes, 500),
          });
          known.add(`${greek}\u0000${romanian}`);
          glossaryAdded += 1;
        }
      }
      let phrasesAdded = 0;
      if (Array.isArray(data.phrases)) {
        const current = await db.select().from(schema.phrases);
        const known = new Set(current.map((r) => `${r.greek}\u0000${r.romanian}`));
        for (const entry of data.phrases.slice(0, 2000)) {
          const greek = str(entry.greek, 900).trim();
          const romanian = str(entry.romanian, 900).trim();
          if (!greek || !romanian || known.has(`${greek}\u0000${romanian}`)) continue;
          await db.insert(schema.phrases).values({
            greek, romanian, source: str(entry.source, 300) || "workspace local",
          });
          known.add(`${greek}\u0000${romanian}`);
          phrasesAdded += 1;
        }
      }
      let corpusAdded = 0;
      if (Array.isArray(data.corpus)) {
        const current = await db.select().from(schema.corpusSources);
        const known = new Set(current.map((r) => `${r.title}\u0000${r.filename}`));
        for (const entry of data.corpus.slice(0, 500)) {
          const title = str(entry.title, 220).trim();
          const filename = str(entry.filename, 300);
          if (!title || known.has(`${title}\u0000${filename}`)) continue;
          await db.insert(schema.corpusSources).values({
            title,
            composer: str(entry.composer, 160),
            mode: str(entry.mode, 80),
            pages: typeof entry.pages === "number" ? Math.max(0, Math.floor(entry.pages)) : 0,
            language: str(entry.language, 40),
            filename,
            note: str(entry.note, 500),
          });
          known.add(`${title}\u0000${filename}`);
          corpusAdded += 1;
        }
      }
      // Istoricul de învățare din workspace-ul local (mișcări, reglaje
      // sus/jos, cereri notate local) se adaugă fără duplicate, după
      // clientEventId; preseturile confirmate local se importă ca atare.
      let learningAdded = 0;
      if (Array.isArray(data.learningEvents)) {
        const current = await db.select({ clientEventId: schema.learningEvents.clientEventId })
          .from(schema.learningEvents);
        const known = new Set(current.map((r) => r.clientEventId).filter(Boolean));
        for (const entry of data.learningEvents.slice(0, 5000)) {
          const clientEventId = str(entry.clientEventId, 120) || null;
          if (clientEventId && known.has(clientEventId)) continue;
          const kind = str(entry.kind, 60).trim();
          const summary = str(entry.summary, 600).trim();
          if (!kind || !summary) continue;
          const result = await recordLearning(ctx,
            typeof entry.documentId === "number" ? entry.documentId : null,
            str(entry.documentTitle, 300),
            [{
              clientEventId: clientEventId ?? undefined,
              kind, summary,
              detailJson: str(entry.detailJson, 6000) || "{}",
              beforeJson: str(entry.beforeJson, 4000),
              afterJson: str(entry.afterJson, 4000),
              elementId: str(entry.elementId, 120),
              elementIndex: typeof entry.elementIndex === "number"
                ? entry.elementIndex : null,
              selectionLabel: str(entry.selectionLabel, 500),
            }]);
          learningAdded += result.recorded;
          if (clientEventId) known.add(clientEventId);
        }
      }
      let presetsAdded = 0;
      if (Array.isArray(data.placementPresets)) {
        const current = await db.select().from(schema.placementPresets);
        const known = new Map(current.map((r) => [r.comboKey, r]));
        for (const entry of data.placementPresets.slice(0, 1000)) {
          const comboKey = str(entry.comboKey, 300).trim();
          if (!comboKey) continue;
          const status = str(entry.status, 30) || "observare";
          const offsetSteps = typeof entry.offsetSteps === "number"
            ? Math.max(-24, Math.min(24, Math.round(entry.offsetSteps))) : 0;
          const existing = known.get(comboKey);
          if (!existing) {
            await db.insert(schema.placementPresets).values({
              comboKey,
              baseQ: str(entry.baseQ, 120),
              signKind: str(entry.signKind, 40) || "base",
              signValue: str(entry.signValue, 120),
              side: str(entry.side, 30) || "automat",
              offsetSteps,
              samples: typeof entry.samples === "number" ? entry.samples : 0,
              status,
              source: str(entry.source, 80) || "workspace local",
            });
            presetsAdded += 1;
          } else if ((status === "confirmat" || status === "corectat") &&
            existing.status !== "confirmat" && existing.status !== "corectat") {
            await db.update(schema.placementPresets).set({
              offsetSteps, status, source: "confirmat în workspace local",
              updatedAt: new Date(),
            }).where(eq(schema.placementPresets.id, existing.id));
            presetsAdded += 1;
          }
        }
      }
      for (const entry of (data.agentMemory ?? []).slice(0, 2000)) {
        // Propunerile de cod nu intră prin import: coada
        // Administratorului se alimentează doar prin
        // proposeCodePatch (asteapta_acord) și decideCodeProposal
        // (creator verificat), ca un fișier importat să nu poată
        // purta o aprobare sau o stare de commit prefabricată.
        if (str(entry.agent, 60) === "administrator-cod") continue;
        await rememberAgent(ctx, str(entry.agent, 60) || "corpus",
          str(entry.kind, 40) || "lectie", str(entry.title, 240),
          str(entry.body, 1600), str(entry.source, 240) || "workspace local");
      }
      // Starea pipeline-ului local (versiune, evaluare obiectivă,
      // istoric) se înregistrează ca eveniment, ca panoul web
      // „Pipeline local” să arate starea reală după sincronizare.
      let pipelineVersion: number | null = null;
      const pipelineRaw = packagePipeline ??
        (data.pipeline && typeof data.pipeline === "object"
          ? data.pipeline : null);
      if (pipelineRaw && typeof pipelineRaw.version === "number") {
        const history = Array.isArray(pipelineRaw.history)
          ? pipelineRaw.history as Array<Record<string, unknown>> : [];
        const last = history[history.length - 1];
        const evaluationRaw = pipelineRaw.lastEvaluation &&
          typeof pipelineRaw.lastEvaluation === "object"
          ? pipelineRaw.lastEvaluation as Record<string, unknown> : null;
        const numOrNull = (v: unknown) =>
          typeof v === "number" && Number.isFinite(v) ? v : null;
        const state: PipelineState = {
          version: Math.max(1, Math.floor(pipelineRaw.version)),
          updatedAt: str(pipelineRaw.updatedAt, 60) ||
            new Date().toISOString(),
          historyCount: history.length,
          lastSummary: last ? str(last.summary, 600) : "",
          lastEvaluation: evaluationRaw ? {
            at: str(evaluationRaw.at, 60),
            version: typeof evaluationRaw.version === "number"
              ? evaluationRaw.version : Math.floor(pipelineRaw.version),
            neumePercent: numOrNull(evaluationRaw.neumePercent),
            martyriaPercent: numOrNull(evaluationRaw.martyriaPercent),
            syllablePercent: numOrNull(evaluationRaw.syllablePercent),
            testItems: typeof evaluationRaw.testItems === "number"
              ? evaluationRaw.testItems : 0,
            method: str(evaluationRaw.method, 200),
            blocked: evaluationRaw.blocked === true,
            reason: str(evaluationRaw.reason, 600),
          } : null,
        };
        pipelineVersion = state.version;
        await recordLearning(ctx, null, "", [{
          kind: "stare_pipeline",
          summary: `Stare pipeline local importată: versiunea ${state.version}` +
            (state.lastEvaluation
              ? `, evaluare neume ${state.lastEvaluation.neumePercent ?? "nemăsurat"}%, ` +
                `martirii ${state.lastEvaluation.martyriaPercent ?? "nemăsurat"}%, ` +
                `silabe ${state.lastEvaluation.syllablePercent ?? "nemăsurat"}%` +
                (state.lastEvaluation.blocked ? " (actualizare blocată)" : "")
              : ", fără evaluare măsurată"),
          detailJson: JSON.stringify(state),
        }]);
      }
      ctx.invalidateQueries();
      return {
        documentsUpdated, documentsAdded, glossaryAdded, phrasesAdded,
        corpusAdded, learningAdded, presetsAdded, pipelineVersion,
      };
    },
  }),

  installTheoryCorpus: defineAction({
    description: "Instalează corpusul normativ Theoreticon Mega (1.664 de reguli + 794 de termeni, cu pagina sursă) în baza de date, ca bază de verificare a aplicației.",
    request: z.object({}),
    response: z.object({ rules: z.number(), terms: z.number(), installed: z.boolean() }),
    async handler(ctx) {
      return installTheoryCorpus(ctx);
    },
  }),

  theoryStats: defineAction({
    description: "Statistici ale corpusului normativ Theoreticon Mega: reguli, termeni, categorii, tipuri de verificare, încredere, conflicte cu Neanes.",
    request: z.object({}),
    response: z.object({
      installed: z.boolean(), rules: z.number(), terms: z.number(),
      expectedRules: z.number(), expectedTerms: z.number(), conflicts: z.number(),
      byCategory: z.array(z.object({ name: z.string(), count: z.number() })),
      byTip: z.array(z.object({ name: z.string(), count: z.number() })),
      byActiune: z.array(z.object({ name: z.string(), count: z.number() })),
      byIncredere: z.array(z.object({ name: z.string(), count: z.number() })),
      sourceLabel: z.string(),
    }),
    async handler(ctx) {
      return theoryStats(ctx);
    },
  }),

  searchTheory: defineAction({
    description: "Caută în corpusul normativ Theoreticon Mega după cuvinte-cheie, categorie, tip de verificare și acțiune în editor; întoarce reguli și termeni de glosar teoretic cu pagina sursă.",
    request: z.object({
      query: z.string().max(200),
      categorie: z.string().max(60),
      tipVerificare: z.string().max(30),
      actiuneEditor: z.string().max(30),
      limit: z.number().int().min(1).max(80),
      offset: z.number().int().min(0).max(10000),
    }),
    response: z.object({
      total: z.number(),
      rules: z.array(z.object({
        id: z.string(), capitol: z.string(), sectiune: z.string(), categorie: z.string(),
        titlu: z.string(), regula: z.string(), termeni: z.array(z.string()),
        semne: z.array(z.string()), tipVerificare: z.string(), actiuneEditor: z.string(),
        constrangereOcr: z.string(), relevantaDiortosire: z.string(), exceptii: z.string(),
        paginaPdf: z.string(), paginaTiparita: z.string(), paragraf: z.string(),
        incredere: z.string(), conflicteNeanes: z.string(),
      })),
      terms: z.array(z.object({
        id: z.number(), termenGrec: z.string(), transliterare: z.string(),
        echivalentRoman: z.string(), definitie: z.string(), paginiPdf: z.string(),
        paginiTiparite: z.string(), aparitii: z.number(),
      })),
    }),
    async handler(ctx, args) {
      return searchTheory(ctx, args);
    },
  }),

  getTheoryRule: defineAction({
    description: "Deschide o regulă din corpusul normativ după id (ex. TM-II-B-120-2), cu citarea completă a paginii sursă.",
    request: z.object({ id: z.string().trim().min(1).max(40) }),
    response: z.object({
      rule: z.object({
        id: z.string(), capitol: z.string(), sectiune: z.string(), categorie: z.string(),
        titlu: z.string(), regula: z.string(), termeni: z.array(z.string()),
        semne: z.array(z.string()), tipVerificare: z.string(), actiuneEditor: z.string(),
        constrangereOcr: z.string(), relevantaDiortosire: z.string(), exceptii: z.string(),
        paginaPdf: z.string(), paginaTiparita: z.string(), paragraf: z.string(),
        incredere: z.string(), conflicteNeanes: z.string(), citation: z.string(),
      }).nullable(),
    }),
    async handler(ctx, args) {
      const rule = await theoryRuleById(ctx, args.id);
      return { rule: rule ? { ...rule, citation: ruleCitation(rule) } : null };
    },
  }),

  recordLearningEvents: defineAction({
    description: "Înregistrează în istoricul de învățare mișcările și așezările neumelor (inserări, mutări, reglaj fin sus/jos, semne temporale, pagină) și cererile către AI.",
    request: z.object({
      documentId: z.number().int().positive().nullable(),
      documentTitle: z.string().max(300),
      events: z.array(z.object({
        clientEventId: z.string().max(120).optional(),
        kind: z.string().trim().min(1).max(60),
        summary: z.string().trim().min(1).max(600),
        detailJson: z.string().max(6000).optional(),
        beforeJson: z.string().max(4000).optional(),
        afterJson: z.string().max(4000).optional(),
        elementId: z.string().max(120).optional(),
        elementIndex: z.number().int().min(0).max(10000).nullable().optional(),
        selectionLabel: z.string().max(500).optional(),
      })).min(1).max(80),
    }),
    response: z.object({ recorded: z.number(), presetsUpdated: z.number() }),
    async handler(ctx, args) {
      const result = await recordLearning(
        ctx, args.documentId, args.documentTitle, args.events);
      const touching = args.events.some((e) =>
        /corect|preset|sintaxa|aplicat|confirmat/i.test(e.kind));
      if (touching && args.documentId) {
        await regenerateDocumentArticle(ctx, args.documentId,
          "corectie_confirmata",
          "Corecție/alegere confirmată de Stefan; articolul s-a actualizat.");
      }
      ctx.invalidateQueries();
      return result;
    },
  }),

  getLearning: defineAction({
    description: "Istoricul de învățare: evenimente recente, statistici, preseturile de așezare învățate și profilul AI cel mai recent.",
    request: z.object({
      limit: z.number().int().min(1).max(300).default(120),
      kind: z.string().max(60).default(""),
    }),
    response: z.object({
      total: z.number(),
      byKind: z.array(z.object({ kind: z.string(), count: z.number() })),
      events: z.array(z.object({
        id: z.number(), documentId: z.number().nullable(),
        documentTitle: z.string(), kind: z.string(), summary: z.string(),
        detailJson: z.string(), elementIndex: z.number().nullable(),
        selectionLabel: z.string(), createdAt: z.string(),
      })),
      presets: z.array(z.object({
        id: z.number(), comboKey: z.string(), baseQ: z.string(),
        signKind: z.string(), signValue: z.string(), side: z.string(),
        offsetSteps: z.number(), samples: z.number(), status: z.string(),
        source: z.string(), updatedAt: z.string(),
      })),
      profile: z.object({
        id: z.number(), summary: z.string(),
        preferences: z.array(z.object({
          titlu: z.string(), regula: z.string(), dovezi: z.string(),
          incredere: z.string(),
        })),
        requests: z.array(z.string()),
        recommendations: z.array(z.string()),
        basedOnEvents: z.number(), createdAt: z.string(),
      }).nullable(),
      profilesCount: z.number(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const allKinds = await db.select({ kind: schema.learningEvents.kind })
        .from(schema.learningEvents);
      const byKindMap = new Map<string, number>();
      for (const row of allKinds) {
        byKindMap.set(row.kind, (byKindMap.get(row.kind) ?? 0) + 1);
      }
      const rows = args.kind
        ? await db.select().from(schema.learningEvents)
            .where(eq(schema.learningEvents.kind, args.kind))
            .orderBy(desc(schema.learningEvents.id)).limit(args.limit)
        : await db.select().from(schema.learningEvents)
            .orderBy(desc(schema.learningEvents.id)).limit(args.limit);
      const presets = await db.select().from(schema.placementPresets)
        .orderBy(desc(schema.placementPresets.updatedAt));
      const profiles = await db.select().from(schema.learningProfiles)
        .orderBy(desc(schema.learningProfiles.id));
      return {
        total: allKinds.length,
        byKind: [...byKindMap.entries()]
          .map(([kind, count]) => ({ kind, count }))
          .sort((a, b) => b.count - a.count),
        events: rows.map((r) => ({
          id: r.id, documentId: r.documentId,
          documentTitle: r.documentTitle, kind: r.kind, summary: r.summary,
          detailJson: r.detailJson, elementIndex: r.elementIndex,
          selectionLabel: r.selectionLabel,
          createdAt: r.createdAt.toISOString(),
        })),
        presets: presets.map(presetOut),
        profile: profiles[0] ? profileOut(profiles[0]) : null,
        profilesCount: profiles.length,
      };
    },
  }),

  analyzeLearning: defineAction({
    description: "AI-ul își actualizează profilul învățat din istoric: preferințe de așezare și diortosire cu dovezi, cereri frecvente și recomandări pentru faza de testare.",
    request: z.object({}),
    response: z.object({
      profile: z.object({
        id: z.number(), summary: z.string(),
        preferences: z.array(z.object({
          titlu: z.string(), regula: z.string(), dovezi: z.string(),
          incredere: z.string(),
        })),
        requests: z.array(z.string()),
        recommendations: z.array(z.string()),
        basedOnEvents: z.number(), createdAt: z.string(),
      }).nullable(),
      message: z.string(),
    }),
    async handler(ctx) {
      const result = await analyzeLearningProfile(ctx);
      ctx.invalidateQueries();
      return result;
    },
  }),


  getEvolution: defineAction({
    description: "Starea evoluției automate: versiune, lecții noi de la ultimul profil, pragul de pornire, evaluarea obiectivă și istoricul scurt al actualizărilor.",
    request: z.object({}),
    response: evolutionStateSchema,
    async handler(ctx) {
      return evolutionState(ctx);
    },
  }),

  runEvolution: defineAction({
    description: "Rulează ciclul de evoluție automată: analiza învățării din lecțiile noi, cu evaluarea obiectivă pe setul-test neatins; actualizarea se aplică doar dacă evaluarea nu scade, altfel se blochează cu motivul și profilul vechi rămâne activ.",
    request: z.object({
      force: z.boolean().default(false),
    }),
    response: z.object({
      ran: z.boolean(),
      applied: z.boolean(),
      blocked: z.boolean(),
      message: z.string(),
      evolution: evolutionStateSchema,
    }),
    async handler(ctx, args) {
      const before = await evolutionState(ctx);
      if (!args.force && !before.due) {
        return {
          ran: false, applied: false, blocked: false,
          message: `Evoluția pornește singură la ${before.threshold} lecții noi de la ultimul profil; acum sunt ${before.newEvents}.`,
          evolution: before,
        };
      }
      const evaluation = before.pipelineState?.lastEvaluation ?? null;
      if (evaluation?.blocked) {
        const reason = evaluation.reason
          || "evaluarea obiectivă pe setul-test a scăzut";
        const alreadyReported = before.history.some((entry) =>
          entry.blocked && entry.summary.includes(reason.slice(0, 80)));
        if (!alreadyReported) {
          await recordLearning(ctx, null, "", [{
            kind: "evolutie_blocata",
            summary: `Evoluție automată blocată: ${reason}. Profilul vechi (versiunea ${before.version}) rămâne activ.`,
            detailJson: JSON.stringify({
              version: before.version, newEvents: before.newEvents,
              evaluation,
            }),
          }]);
          ctx.invalidateQueries();
        }
        return {
          ran: true, applied: false, blocked: true,
          message: `Actualizarea s-a blocat: ${reason}. Nu am aplicat nimic; profilul vechi (versiunea ${before.version}) rămâne activ, ca revenire. Lecțiile noi (${before.newEvents}) rămân înregistrate pentru următorul ciclu.`,
          evolution: await evolutionState(ctx),
        };
      }
      // Modelul poate fi indisponibil (credite/eroare de inferență):
      // ciclul se amână cu mesaj cinstit, fără 500 la deschidere și
      // fără a atinge profilul activ; lecțiile rămân înregistrate.
      let result: Awaited<ReturnType<typeof analyzeLearningProfile>>;
      try {
        result = await analyzeLearningProfile(ctx);
      } catch {
        return {
          ran: true, applied: false, blocked: false,
          message: "Evoluția automată nu a putut rula acum (modelul nu a răspuns); lecțiile rămân înregistrate și ciclul reîncearcă singur la următoarea deschidere. Profilul activ nu s-a schimbat.",
          evolution: await evolutionState(ctx),
        };
      }
      if (!result.profile) {
        return {
          ran: true, applied: false, blocked: false,
          message: result.message,
          evolution: await evolutionState(ctx),
        };
      }
      const after = await evolutionState(ctx);
      const evaluationText = evaluation
        ? ` Evaluarea pe setul-test neatins (${evaluation.testItems} documente-test): neume ${evaluation.neumePercent ?? "nemăsurat"}%, martirii ${evaluation.martyriaPercent ?? "nemăsurat"}%, silabe ${evaluation.syllablePercent ?? "nemăsurat"}% — fără scădere, actualizarea s-a aplicat.`
        : " Evaluarea cu cifre pe setul-test vine din pipeline-ul local (test/ neatins); aici actualizarea s-a aplicat din lecțiile confirmate de tine.";
      await recordLearning(ctx, null, "", [{
        kind: "evolutie_automata",
        summary: `Evoluție automată aplicată: versiunea ${after.version}, din ${before.newEvents} lecții noi (${result.profile.basedOnEvents} evenimente analizate)`,
        detailJson: JSON.stringify({
          version: after.version,
          basedOnEvents: result.profile.basedOnEvents,
          newEvents: before.newEvents,
          evaluation,
        }),
      }]);
      ctx.invalidateQueries();
      return {
        ran: true, applied: true, blocked: false,
        message: `Evoluție automată gata: versiunea ${after.version}, învățată din ${before.newEvents} lecții noi (${result.profile.basedOnEvents} evenimente analizate, ${after.confirmedPresets} preseturi confirmate).${evaluationText}`,
        evolution: await evolutionState(ctx),
      };
    },
  }),

  updatePlacementPreset: defineAction({
    description: "Confirmă, corectează (altă deplasare) sau șterge un preset de așezare învățat din repetări.",
    request: z.object({
      id: z.number().int().positive(),
      action: z.enum(["confirm", "setOffset", "delete"]),
      offsetSteps: z.number().int().min(-24).max(24).optional(),
    }),
    response: z.object({ ok: z.boolean(), status: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [preset] = await db.select().from(schema.placementPresets)
        .where(eq(schema.placementPresets.id, args.id)).limit(1);
      if (!preset) throw new Error("Presetul nu a fost găsit.");
      const label = `${preset.baseQ} + ${preset.signKind}${preset.signValue ? ` ${preset.signValue}` : ""} (${preset.side})`;
      if (args.action === "delete") {
        await db.delete(schema.placementPresets)
          .where(eq(schema.placementPresets.id, args.id));
        await recordLearning(ctx, null, "", [{
          kind: "preset_sters",
          summary: `Preset de așezare șters de Stefan: ${label} la ${preset.offsetSteps > 0 ? "+" : ""}${preset.offsetSteps} trepte`,
          detailJson: JSON.stringify({ comboKey: preset.comboKey }),
        }]);
        ctx.invalidateQueries();
        return { ok: true, status: "sters" };
      }
      const nextOffset = args.action === "setOffset"
        ? (args.offsetSteps ?? preset.offsetSteps) : preset.offsetSteps;
      const nextStatus = args.action === "setOffset" &&
        nextOffset !== preset.offsetSteps ? "corectat" : "confirmat";
      await db.update(schema.placementPresets).set({
        offsetSteps: nextOffset, status: nextStatus,
        source: "confirmat de Stefan", updatedAt: new Date(),
      }).where(eq(schema.placementPresets.id, args.id));
      await recordLearning(ctx, null, "", [{
        kind: nextStatus === "corectat" ? "preset_corectat" : "preset_confirmat",
        summary: `Preset de așezare ${nextStatus} de Stefan: ${label} la ${nextOffset > 0 ? "+" : ""}${nextOffset} trepte — se aplică la inserările următoare`,
        detailJson: JSON.stringify({
          comboKey: preset.comboKey, offsetSteps: nextOffset,
        }),
      }]);
      ctx.invalidateQueries();
      return { ok: true, status: nextStatus };
    },
  }),


  previewPresetPropagation: defineAction({
    description: "Numără câte neume ar fi modificate dacă presetul confirmat se propagă la toate de același tip sau din aceeași categorie, în documentul curent și în toate documentele.",
    request: z.object({
      descriptor: presetDescriptorSchema,
      offsetSteps: z.number().int().min(-24).max(24),
      currentDocumentId: z.number().int().positive(),
      currentElementsJson: z.string().max(2000000),
    }),
    response: z.object({
      tip: z.object({
        current: propagationCountSchema, all: propagationCountSchema,
      }),
      categorie: z.object({
        current: propagationCountSchema, all: propagationCountSchema,
      }),
      documentsTotal: z.number(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const current = parseJsonSafe<Array<Record<string, unknown>>>(
        args.currentElementsJson, []);
      const docs = await db.select().from(schema.documents);
      const totals = {
        tip: { matched: 0, changed: 0 },
        categorie: { matched: 0, changed: 0 },
      };
      const currentCounts = {
        tip: countPropagation(current, args.descriptor, "tip", args.offsetSteps),
        categorie: countPropagation(
          current, args.descriptor, "categorie", args.offsetSteps),
      };
      totals.tip.matched += currentCounts.tip.matched;
      totals.tip.changed += currentCounts.tip.changed;
      totals.categorie.matched += currentCounts.categorie.matched;
      totals.categorie.changed += currentCounts.categorie.changed;
      for (const doc of docs) {
        if (doc.id === args.currentDocumentId) continue;
        const elements = parseJsonSafe<Array<Record<string, unknown>>>(
          doc.elementsJson, []);
        const tip = countPropagation(
          elements, args.descriptor, "tip", args.offsetSteps);
        const categorie = countPropagation(
          elements, args.descriptor, "categorie", args.offsetSteps);
        totals.tip.matched += tip.matched;
        totals.tip.changed += tip.changed;
        totals.categorie.matched += categorie.matched;
        totals.categorie.changed += categorie.changed;
      }
      return {
        tip: { current: currentCounts.tip, all: totals.tip },
        categorie: { current: currentCounts.categorie, all: totals.categorie },
        documentsTotal: docs.length,
      };
    },
  }),

  propagatePreset: defineAction({
    description: "Confirmă presetul ca prestabilită și îl aplică automat tuturor neumelor de același tip sau din aceeași categorie (documentul curent sau toate documentele), cu memorie în istoric și date de anulare completă.",
    request: z.object({
      descriptor: presetDescriptorSchema,
      offsetSteps: z.number().int().min(-24).max(24),
      scope: z.enum(["single", "tip", "categorie"]),
      allDocuments: z.boolean().default(false),
      currentDocumentId: z.number().int().positive(),
      currentElementsJson: z.string().max(2000000),
      selectedElementId: z.string().max(120).default(""),
    }),
    response: z.object({
      presetId: z.number(),
      presetBefore: z.object({
        existed: z.boolean(), offsetSteps: z.number(), status: z.string(),
      }),
      presetAfter: z.object({
        offsetSteps: z.number(), status: z.string(),
      }),
      matchedCount: z.number(),
      changedCount: z.number(),
      documentsChanged: z.number(),
      currentElementsJson: z.string(),
      documentsBefore: z.array(z.object({
        id: z.number(), elementsJson: z.string(),
      })),
      documentsAfter: z.array(z.object({
        id: z.number(), elementsJson: z.string(),
      })),
      message: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { descriptor } = args;
      const comboKey = `${descriptor.baseQ}|${descriptor.signKind}|${descriptor.signValue}|${descriptor.side}`;
      const [existing] = await db.select().from(schema.placementPresets)
        .where(eq(schema.placementPresets.comboKey, comboKey)).limit(1);
      const presetBefore = existing
        ? { existed: true, offsetSteps: existing.offsetSteps, status: existing.status }
        : { existed: false, offsetSteps: 0, status: "" };
      const nextStatus = existing && existing.offsetSteps !== args.offsetSteps
        ? "corectat" : "confirmat";
      const now = new Date();
      let presetId: number;
      if (existing) {
        presetId = existing.id;
        await db.update(schema.placementPresets).set({
          offsetSteps: args.offsetSteps, status: nextStatus,
          source: "confirmat de Stefan", updatedAt: now,
        }).where(eq(schema.placementPresets.id, existing.id));
      } else {
        const [inserted] = await db.insert(schema.placementPresets).values({
          comboKey, baseQ: descriptor.baseQ, signKind: descriptor.signKind,
          signValue: descriptor.signValue, side: descriptor.side,
          offsetSteps: args.offsetSteps, samples: 1, status: nextStatus,
          source: "confirmat de Stefan", createdAt: now, updatedAt: now,
        }).returning();
        if (!inserted) throw new Error("Presetul nu a putut fi salvat.");
        presetId = inserted.id;
      }

      const docs = await db.select().from(schema.documents);
      const documentsBefore: Array<{ id: number; elementsJson: string }> = [];
      const documentsAfter: Array<{ id: number; elementsJson: string }> = [];
      let matchedCount = 0;
      let changedCount = 0;
      let currentElementsJson = args.currentElementsJson;
      let currentTitle = "";
      for (const doc of docs) {
        const isCurrent = doc.id === args.currentDocumentId;
        if (!isCurrent && !args.allDocuments) continue;
        if (isCurrent) currentTitle = doc.title;
        const beforeJson = isCurrent ? args.currentElementsJson : doc.elementsJson;
        const elements = parseJsonSafe<Array<Record<string, unknown>>>(
          beforeJson, []);
        const result = applyPropagationToElements(
          elements, descriptor, args.scope, args.offsetSteps,
          args.selectedElementId);
        matchedCount += result.matched;
        changedCount += result.changed;
        const afterJson = JSON.stringify(elements);
        if (isCurrent) currentElementsJson = afterJson;
        if (result.changed > 0 || isCurrent) {
          documentsBefore.push({ id: doc.id, elementsJson: beforeJson });
          documentsAfter.push({ id: doc.id, elementsJson: afterJson });
          await db.update(schema.documents).set({
            elementsJson: afterJson, updatedAt: now,
          }).where(eq(schema.documents.id, doc.id));
        }
      }
      const documentsChanged = documentsAfter.filter(
        (entry, i) => entry.elementsJson !== documentsBefore[i]?.elementsJson,
      ).length;
      const label = `${descriptor.baseQ} + ${descriptor.signKind}${descriptor.signValue ? ` ${descriptor.signValue}` : ""} (${descriptor.side})`;
      const scopeLabel = args.scope === "single" ? "doar neuma selectată"
        : args.scope === "tip" ? "toate neumele de același tip"
          : "toate neumele din categorie";
      const docsLabel = args.allDocuments
        ? `în toate documentele (${documentsChanged} modificate)`
        : "în documentul curent";
      await recordLearning(ctx, args.currentDocumentId, currentTitle, [{
        kind: "preset_propagat",
        summary: `Prestabilită actualizată și propagată: ${label} ${presetBefore.existed ? `${presetBefore.offsetSteps > 0 ? "+" : ""}${presetBefore.offsetSteps}` : "(nou)"} → ${args.offsetSteps > 0 ? "+" : ""}${args.offsetSteps} trepte; ${scopeLabel}, ${docsLabel}: ${changedCount} neume modificate din ${matchedCount} potrivite. Regula rămâne pentru inserările viitoare.`,
        detailJson: JSON.stringify({
          comboKey, descriptor, scope: args.scope,
          allDocuments: args.allDocuments,
          presetBefore, presetAfter: { offsetSteps: args.offsetSteps, status: nextStatus },
          matchedCount, changedCount, documentsChanged,
          documentIds: documentsAfter.map((d) => d.id),
        }),
      }]);
      ctx.invalidateQueries();
      return {
        presetId,
        presetBefore,
        presetAfter: { offsetSteps: args.offsetSteps, status: nextStatus },
        matchedCount, changedCount, documentsChanged,
        currentElementsJson, documentsBefore, documentsAfter,
        message: `Prestabilita ${label} e ${nextStatus} la ${args.offsetSteps > 0 ? "+" : ""}${args.offsetSteps} trepte și s-a aplicat la ${changedCount} ${changedCount === 1 ? "neumă" : "neume"} (${scopeLabel}, ${docsLabel}). Se aplică automat și la inserările viitoare; Undo readuce neumele și presetul.`,
      };
    },
  }),

  restorePresetPropagation: defineAction({
    description: "Anulează sau reface o propagare de preset: readuce neumele din documentele atinse și presetul la starea dinainte (sau îl șterge dacă nu exista).",
    request: z.object({
      presetId: z.number().int().positive(),
      descriptor: presetDescriptorSchema,
      preset: z.object({
        existed: z.boolean(),
        offsetSteps: z.number().int().min(-24).max(24),
        status: z.string().max(30),
      }),
      documents: z.array(z.object({
        id: z.number().int().positive(),
        elementsJson: z.string().max(2000000),
      })).max(200),
      direction: z.enum(["anulare", "refacere"]),
    }),
    response: z.object({ ok: z.boolean(), documentsRestored: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { descriptor } = args;
      const comboKey = `${descriptor.baseQ}|${descriptor.signKind}|${descriptor.signValue}|${descriptor.side}`;
      const now = new Date();
      if (!args.preset.existed) {
        await db.delete(schema.placementPresets)
          .where(eq(schema.placementPresets.id, args.presetId));
      } else {
        const [existing] = await db.select().from(schema.placementPresets)
          .where(eq(schema.placementPresets.id, args.presetId)).limit(1);
        if (existing) {
          await db.update(schema.placementPresets).set({
            offsetSteps: args.preset.offsetSteps,
            status: args.preset.status || existing.status,
            updatedAt: now,
          }).where(eq(schema.placementPresets.id, args.presetId));
        } else {
          await db.insert(schema.placementPresets).values({
            comboKey, baseQ: descriptor.baseQ, signKind: descriptor.signKind,
            signValue: descriptor.signValue, side: descriptor.side,
            offsetSteps: args.preset.offsetSteps, samples: 1,
            status: args.preset.status || "confirmat",
            source: "confirmat de Stefan", createdAt: now, updatedAt: now,
          });
        }
      }
      let restored = 0;
      for (const entry of args.documents) {
        await db.update(schema.documents).set({
          elementsJson: entry.elementsJson, updatedAt: now,
        }).where(eq(schema.documents.id, entry.id));
        restored += 1;
      }
      const label = `${descriptor.baseQ} + ${descriptor.signKind}${descriptor.signValue ? ` ${descriptor.signValue}` : ""} (${descriptor.side})`;
      await recordLearning(ctx, null, "", [{
        kind: args.direction === "anulare"
          ? "preset_propagare_anulata" : "preset_propagare_refacuta",
        summary: args.direction === "anulare"
          ? `Propagarea prestabilitei ${label} a fost anulată (Undo): neumele din ${restored} ${restored === 1 ? "document" : "documente"} și presetul au revenit la starea dinainte${args.preset.existed ? ` (${args.preset.offsetSteps > 0 ? "+" : ""}${args.preset.offsetSteps} trepte, ${args.preset.status})` : " (presetul nu exista)"}.`
          : `Propagarea prestabilitei ${label} a fost refăcută (Redo) la ${args.preset.offsetSteps > 0 ? "+" : ""}${args.preset.offsetSteps} trepte, în ${restored} ${restored === 1 ? "document" : "documente"}.`,
        detailJson: JSON.stringify({
          comboKey, descriptor, preset: args.preset,
          documentIds: args.documents.map((d) => d.id),
        }),
      }]);
      ctx.invalidateQueries();
      return { ok: true, documentsRestored: restored };
    },
  }),

  deleteLearningHistory: defineAction({
    description: "Șterge istoricul de învățare (evenimente și profiluri); preseturile confirmate rămân doar dacă Stefan cere explicit ștergerea lor separată.",
    request: z.object({
      includePresets: z.boolean().default(false),
    }),
    response: z.object({
      eventsDeleted: z.number(), profilesDeleted: z.number(),
      presetsDeleted: z.number(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const eventIds = await db.select({ id: schema.learningEvents.id })
        .from(schema.learningEvents);
      const profileIds = await db.select({ id: schema.learningProfiles.id })
        .from(schema.learningProfiles);
      await db.delete(schema.learningEvents);
      await db.delete(schema.learningProfiles);
      let presetsDeleted = 0;
      if (args.includePresets) {
        const presetIds = await db.select({ id: schema.placementPresets.id })
          .from(schema.placementPresets);
        presetsDeleted = presetIds.length;
        await db.delete(schema.placementPresets);
      }
      ctx.invalidateQueries();
      return {
        eventsDeleted: eventIds.length,
        profilesDeleted: profileIds.length,
        presetsDeleted,
      };
    },
  }),

  exportDataset: defineAction({
    description: "Exportă datasetul de învățare (corecții, fraze, glosar) ca JSONL pentru dezvoltarea modelului.",
    request: z.object({}),
    response: z.object({ jsonl: z.string(), lines: z.number() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const corrections = await db.select().from(schema.corrections).orderBy(asc(schema.corrections.id));
      const phrases = await db.select().from(schema.phrases).orderBy(asc(schema.phrases.id));
      const glossary = await db.select().from(schema.glossary).orderBy(asc(schema.glossary.id));
      const theoryRuleRows = await db.select().from(schema.theoryRules).orderBy(asc(schema.theoryRules.id));
      const theoryTermRows = await db.select().from(schema.theoryTerms).orderBy(asc(schema.theoryTerms.id));
      const learningRows = await db.select().from(schema.learningEvents).orderBy(asc(schema.learningEvents.id));
      const presetRows = await db.select().from(schema.placementPresets).orderBy(asc(schema.placementPresets.id));
      const profileRows = await db.select().from(schema.learningProfiles).orderBy(asc(schema.learningProfiles.id));
      const rows: string[] = [];
      for (const c of corrections) {
        rows.push(JSON.stringify({ type: "correction", kind: c.kind, before: c.beforeText, after: c.afterText, context: c.context, at: c.createdAt.toISOString() }));
      }
      for (const p of phrases) {
        rows.push(JSON.stringify({ type: "phrase_pair", greek: p.greek, romanian: p.romanian, source: p.source }));
      }
      for (const g of glossary) {
        rows.push(JSON.stringify({ type: "glossary", greek: g.greek, romanian: g.romanian, category: g.category, source: g.source }));
      }
      for (const r of theoryRuleRows) {
        rows.push(JSON.stringify({
          type: "theory_rule", id: r.id, capitol: r.capitol, sectiune: r.sectiune,
          categorie: r.categorie, titlu: r.titlu, regula: r.regula,
          tip_verificare: r.tipVerificare, actiune_editor: r.actiuneEditor,
          constrangere_ocr_model: r.constrangereOcr,
          relevanta_diortosire: r.relevantaDiortosire, exceptii: r.exceptii,
          pagina_pdf: r.paginaPdf, pagina_tiparita: r.paginaTiparita,
          paragraf: r.paragraf, incredere: r.incredere,
          conflicte_neanes: r.conflicteNeanes,
          source: "Theoreticon Mega — Hrisant din Madytos, Trieste 1832",
        }));
      }
      for (const t of theoryTermRows) {
        rows.push(JSON.stringify({
          type: "theory_term", termen_grec: t.termenGrec,
          transliterare: t.transliterare, echivalent_roman: t.echivalentRoman,
          definitie: t.definitie, pagini_pdf: t.paginiPdf,
          pagini_tiparite: t.paginiTiparite, aparitii: t.aparitii,
          source: "Theoreticon Mega — Hrisant din Madytos, Trieste 1832",
        }));
      }
      for (const e of learningRows) {
        rows.push(JSON.stringify({
          type: "learning_event", kind: e.kind, summary: e.summary,
          document: e.documentTitle, element_index: e.elementIndex,
          selection: e.selectionLabel,
          detail: parseJsonSafe(e.detailJson, {}),
          before: parseJsonSafe(e.beforeJson, null),
          after: parseJsonSafe(e.afterJson, null),
          at: e.createdAt.toISOString(),
        }));
      }
      for (const p of presetRows) {
        rows.push(JSON.stringify({
          type: "placement_preset", combo: p.comboKey, base: p.baseQ,
          sign_kind: p.signKind, sign_value: p.signValue, side: p.side,
          offset_steps: p.offsetSteps, samples: p.samples, status: p.status,
        }));
      }
      for (const p of profileRows) {
        rows.push(JSON.stringify({
          type: "learning_profile", summary: p.summary,
          preferences: parseJsonSafe(p.preferencesJson, []),
          requests: parseJsonSafe(p.requestsJson, []),
          recommendations: parseJsonSafe(p.recommendationsJson, []),
          based_on_events: p.basedOnEvents, at: p.createdAt.toISOString(),
        }));
      }
      return { jsonl: rows.join("\n"), lines: rows.length };
    },
  }),

  // ---- Subagenți de analiză și antrenare (în spate) ----
  installTrainingSources: defineAction({
    description: "Instalează cărțile de antrenare încărcate de Stefan (Konstantinou, Ionașcu, Tabele psaltice, cartea grecească de cântări): sursele, lecțiile extrase automat cu sursa și pagina, și articolele vii ale documentelor.",
    request: z.object({}),
    response: z.object({
      sources: z.number(), lessonsAdded: z.number(), articles: z.number(),
    }),
    async handler(ctx) {
      const result = await installTrainingSources(ctx);
      ctx.invalidateQueries();
      return result;
    },
  }),

  getTraining: defineAction({
    description: "Starea antrenării simultane, automate și curente: cele 8 piste (sintaxă, cadențe, martirii, text, formatare, teorie, Neanes, citire și copie), cele patru familii importate automat fără aprobare (Theoreticon, Konstantinou, Ionașcu, cântări liturgice cu vocabular Neanes), setul imagine→structură pentru citire/generare copie (1.465 perechi, split antrenare/test, scor structură test), progresul și scorul fiecărui subagent, domeniile cântărilor liturgice pe loturi, sursele, lecțiile, contradicțiile și articolele vii.",
    request: z.object({}),
    response: z.object({
      tracks: z.array(z.object({
        id: z.string(), label: z.string(), status: z.string(),
        summary: z.string(), progressPercent: z.number(),
        scoreBefore: z.number().nullable(), scoreAfter: z.number().nullable(),
        scoreKind: z.string(),
        held: z.boolean(), agents: z.array(z.string()),
        examples: z.number(), pagesRead: z.number(),
        lessonsAdded: z.number(), memoriesAdded: z.number(),
        lastRunAt: z.string().nullable(),
      })),
      families: z.array(z.object({
        id: z.string(), label: z.string(), source: z.string(),
        summary: z.string(), status: z.string(),
        progressLabel: z.string(), progressPercent: z.number(),
        scoreLabel: z.string(),
        scoreBefore: z.number().nullable(), scoreAfter: z.number().nullable(),
        agents: z.array(z.string()), agentIds: z.array(z.string()),
        articlesImported: z.number(), articlesTotal: z.number(),
        articlesCore: z.number(),
        svgImported: z.number(), svgTotal: z.number(),
        rulesImported: z.number(), rulesTotal: z.number(),
        contradictionsImported: z.number(), contradictionsTotal: z.number(),
        vocabularyImported: z.number(), vocabularyTotal: z.number(),
        examplesImported: z.number(), testExcluded: z.number(),
        importedAt: z.string().nullable(), version: z.string(),
      })),
      agents: z.array(z.object({
        id: z.string(), name: z.string(), task: z.string(), family: z.string(),
        track: z.string(), trackLabel: z.string(), trackStatus: z.string(),
        cycleSummary: z.string(),
        lessons: z.number(), runs: z.number(), status: z.string(),
        lastSummary: z.string(), lastRunAt: z.string().nullable(),
        evalScore: z.number().nullable(),
        prevEvalScore: z.number().nullable(),
        evalLabel: z.string(), level: z.string(),
        delta: z.number().nullable(),
        progressPercent: z.number(), queuedPages: z.number(),
        memoryCount: z.number(), memoryUpdatedAt: z.string().nullable(),
        memoryLatest: z.string(),
        familyLessons: z.number(), familyMemories: z.number(),
      })),
      sources: z.array(z.object({
        id: z.number(), slug: z.string(), title: z.string(),
        author: z.string(), kind: z.string(), language: z.string(),
        filename: z.string(), pages: z.number(),
        pagesProcessed: z.number(), status: z.string(),
        hasFile: z.boolean(), note: z.string(),
      })),
      jobs: z.array(z.object({
        id: z.number(), filename: z.string(), kind: z.string(),
        route: z.string(), status: z.string(), pages: z.number(),
        pagesProcessed: z.number(), message: z.string(),
        createdAt: z.string(),
      })),
      recentLessons: z.array(z.object({
        id: z.number(), agent: z.string(), kind: z.string(),
        title: z.string(), citation: z.string(), status: z.string(),
        contradictionWith: z.string(),
      })),
      contradictions: z.array(z.object({
        id: z.number(), agent: z.string(), title: z.string(),
        citation: z.string(), contradictionWith: z.string(),
      })),
      articles: z.array(z.object({
        id: z.number(), sourceId: z.number().nullable(),
        documentId: z.number().nullable(), title: z.string(),
        summary: z.string(), body: z.string(), version: z.number(),
        stale: z.boolean(), updatedAt: z.string(),
        changes: z.array(z.object({
          version: z.number(), triggerKind: z.string(),
          summary: z.string(), createdAt: z.string(),
        })),
      })),
      liturgy: z.object({
        title: z.string(), pages: z.number(), pagesProcessed: z.number(),
        batchesImported: z.number(), batchesTotal: z.number(),
        batchPages: z.number(),
        examplesImported: z.number(), examplesTotal: z.number(),
        testExcluded: z.number(), testTotal: z.number(),
        testPages: z.number(),
        scorePagesImported: z.number(), scorePagesTotal: z.number(),
        confidenceSigurPct: z.number(), confidenceProbabilPct: z.number(),
        weightProbabil: z.number(),
        domains: z.array(z.object({
          domain: z.string(), label: z.string(), agents: z.string(),
          batchesImported: z.number(), batchesTotal: z.number(),
          pagesProcessed: z.number(),
          examplesImported: z.number(), examplesTotal: z.number(),
          testExcluded: z.number(), testTotal: z.number(),
          scoreBefore: z.number().nullable(),
          scoreAfter: z.number().nullable(),
          scoreLabel: z.string(), testSamples: z.number(),
          held: z.boolean(), complete: z.boolean(),
          nextBatch: z.number().nullable(), status: z.string(),
          progressPercent: z.number(),
        })),
      }),
      reading: z.object({
        pairsTotal: z.number(), candidatePairs: z.number(),
        verifiedPairs: z.number(), trainPairs: z.number(),
        testPairs: z.number(), verifiedTrainPairs: z.number(),
        verifiedTestPairs: z.number(), predictionSnapshots: z.number(),
        legacyPairs: z.number(), pagesTotal: z.number(),
        uncertainNotes: z.number(),
        testScore: z.object({
          measuredPairs: z.number(),
          neumePercent: z.number().nullable(),
          martyriaPercent: z.number().nullable(),
          syllablePercent: z.number().nullable(),
          overallPercent: z.number().nullable(),
          neumeOk: z.number(), neumeTotal: z.number(),
          martyriaOk: z.number(), martyriaTotal: z.number(),
          syllableOk: z.number(), syllableTotal: z.number(),
        }),
        trainScore: z.object({
          measuredPairs: z.number(),
          neumePercent: z.number().nullable(),
          martyriaPercent: z.number().nullable(),
          syllablePercent: z.number().nullable(),
          overallPercent: z.number().nullable(),
          neumeOk: z.number(), neumeTotal: z.number(),
          martyriaOk: z.number(), martyriaTotal: z.number(),
          syllableOk: z.number(), syllableTotal: z.number(),
        }),
        renderPercent: z.number().nullable(),
        renderOk: z.number(), renderTotal: z.number(),
        method: z.string(),
        pairs: z.array(z.object({
          documentId: z.number(), title: z.string(), split: z.string(),
          status: z.string(), sourceKind: z.string(),
          pageCount: z.number(), hasPrediction: z.boolean(),
          scorePercent: z.number().nullable(),
        })),
        dataset: z.object({
          version: z.string(), manifest: z.string(), report: z.string(),
          imagesLocalMb: z.number(), pairsTotal: z.number(),
          pairsUsable: z.number(), pairsExcluded: z.number(),
          excludedReason: z.string(), originals: z.number(),
          augmented: z.number(), trainPairs: z.number(),
          testPairs: z.number(),
          bySource: z.record(z.string(), z.object({
            pairs: z.number(), originals: z.number(),
            augmented: z.number(), train: z.number(), test: z.number(),
            confidenceMean: z.number(),
          })),
          works: z.array(z.object({
            id: z.string(), title: z.string(), pages: z.number(),
            notes: z.number(), split: z.string(), pairs: z.number(),
          })),
          augmentations: z.record(z.string(), z.number()),
          train: z.object({
            neanes: z.object({
              pages: z.number(), notes: z.number(), martyriae: z.number(),
              syllables: z.number(), renderOk: z.number(),
              renderTotal: z.number(),
            }),
            liturgy: z.object({
              pages: z.number(), rows: z.number(), columns: z.number(),
              baseColumns: z.number(), syllableColumns: z.number(),
              martyriaColumns: z.number(), martyriaNoteColumns: z.number(),
              elements: z.number(), confidenceWeighted: z.number(),
              confidenceMean: z.number().nullable(),
            }),
            structureScore: z.object({
              neumePercent: z.number().nullable(), neumeOk: z.number(),
              neumeTotal: z.number(),
              martyriaPercent: z.number().nullable(),
              martyriaOk: z.number(), martyriaTotal: z.number(),
              syllablePercent: z.number().nullable(),
              syllableOk: z.number(), syllableTotal: z.number(),
              overallPercent: z.number().nullable(),
              renderPercent: z.number().nullable(),
              renderOk: z.number(), renderTotal: z.number(),
            }),
          }),
          test: z.object({
            neanes: z.object({
              pages: z.number(), notes: z.number(), martyriae: z.number(),
              syllables: z.number(), renderOk: z.number(),
              renderTotal: z.number(),
            }),
            liturgy: z.object({
              pages: z.number(), rows: z.number(), columns: z.number(),
              baseColumns: z.number(), syllableColumns: z.number(),
              martyriaColumns: z.number(), martyriaNoteColumns: z.number(),
              elements: z.number(), confidenceWeighted: z.number(),
              confidenceMean: z.number().nullable(),
            }),
            structureScore: z.object({
              neumePercent: z.number().nullable(), neumeOk: z.number(),
              neumeTotal: z.number(),
              martyriaPercent: z.number().nullable(),
              martyriaOk: z.number(), martyriaTotal: z.number(),
              syllablePercent: z.number().nullable(),
              syllableOk: z.number(), syllableTotal: z.number(),
              overallPercent: z.number().nullable(),
              renderPercent: z.number().nullable(),
              renderOk: z.number(), renderTotal: z.number(),
            }),
          }),
          limits: z.array(z.string()),
          status: z.string(), importedAt: z.string().nullable(),
          progressPercent: z.number(), summary: z.string(),
          agents: z.array(z.string()),
        }),
        positioning: z.object({
          source: z.string(),
          groupsTotal: z.number(), notes: z.number(),
          martyriae: z.number(), partsTotal: z.number(),
          trainGroups: z.number(), testGroups: z.number(),
          negativeGroups: z.number(), compoundGroups: z.number(),
          groupsWithCoordinates: z.number(), testParts: z.number(),
          baselineTestPercent: z.number(),
          baselineTestGroupsPercent: z.number(),
          baselineTrainPercent: z.number(),
          perRoleTestPercent: z.record(z.string(), z.number()),
          gorgonAbovePercent: z.number(),
          gorgonBelowPercent: z.number(),
          gorgonRuleCoveragePercent: z.number(),
          kentimataGorgonBelow: z.string(),
          klasmaAbove: z.number(), klasmaBelow: z.number(),
          apliBelow: z.number(), dipliBelow: z.number(),
          heteronConnectingBelow: z.number(),
          vareiaLeftAbove: z.number(),
          fthoraAbove: z.number(), fthoraBelow: z.number(),
          martyriaRootBelow: z.string(),
          spacingMedianMm: z.number(), spacingMinMm: z.number(),
          spacingNeverNegative: z.boolean(),
          spacingNote: z.string(), modelScoreNote: z.string(),
        }),
      }),
      totals: z.object({
        cadenceMinutes: z.number(), simultaneous: z.boolean(),
        automatic: z.boolean(), tracksTotal: z.number(),
        tracksApplied: z.number(), tracksPartial: z.number(),
        tracksHeld: z.number(), tracksFailed: z.number(),
        lastRunAt: z.string().nullable(),
        lessons: z.number(), sources: z.number(), articles: z.number(),
        contradictionsTotal: z.number(),
        familiesImported: z.number(), familiesTotal: z.number(),
        familyArticlesImported: z.number(), familyArticlesTotal: z.number(),
        familySvgImported: z.number(), familySvgTotal: z.number(),
        familyRulesImported: z.number(), familyRulesTotal: z.number(),
        vocabularyImported: z.number(), vocabularyTotal: z.number(),
        readingPairsTotal: z.number(), readingPairsUsable: z.number(),
        readingTrainPairs: z.number(), readingTestPairs: z.number(),
        readingDatasetImported: z.number(),
        queuedPages: z.number(),
        illustrationsImported: z.number(), illustrationsTotal: z.number(),
        chaptersTranslated: z.number(), chaptersTotal: z.number(),
        neanesNotes: z.number(), neanesDocuments: z.number(),
      }),
    }),
    async handler(ctx) {
      return trainingState(ctx);
    },
  }),

  importNeanesSeed: defineAction({
    description: "Importă fișierele Neanes reale ale lui Stefan ca documente editabile și repară ce s-a pierdut la importul vechi (metadatele martiriilor și semnele pe componentele secundară/terțiară ale compuselor: 29 de gorgon secundar și 1 fthora secundară), fără să atingă neumele scrise de el.",
    request: z.object({}),
    response: z.object({ imported: z.number(), message: z.string() }),
    async handler(ctx) {
      const seed = neanesSeed as {
        documents: Array<{
          title: string; author: string;
          elements: Array<Record<string, unknown>>;
          pageSetup: Record<string, unknown>; sourceLabel: string;
        }>;
      };
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.documents);
      const byLabel = new Map(existing.map((d) => [d.sourceLabel, d]));
      let imported = 0;
      let repaired = 0;
      for (const doc of seed.documents) {
        const already = byLabel.get(doc.sourceLabel);
        if (already) {
          // Reparare pierderi la importul vechi: metadatele
          // martiriilor (26 dec 2026) și semnele pe componentele
          // secundară/terțiară ale compuselor (31 dec 2026:
          // gorgonSecondary ×26 + fthoraSecondary ×1 în cele două
          // .byztex și secondaryGorgonNeume ×3 în .byz, pierdute
          // tăcut cât timp importul căuta alte nume de câmpuri).
          // Se completează doar câmpurile lipsă, pe elementele cu
          // același id; neumele lui Stefan și orice câmp deja
          // scris rămân neatins.
          try {
            const current = JSON.parse(already.elementsJson) as
              Array<Record<string, unknown>>;
            const seedById = new Map(
              doc.elements.map((e) => [String(e.id), e]));
            let changed = 0;
            for (const el of current) {
              const seedEl = seedById.get(String(el.id));
              if (!seedEl) continue;
              const fields = el.type === "modekey"
                || el.type === "martyria"
                ? ["variant", "templateId", "martyriaSign",
                  "rootSign", "scale", "fthora"]
                : el.type === "note"
                  ? ["secondaryGorgon", "secondaryFthora",
                    "tertiaryFthora", "secondaryAccidental",
                    "tertiaryAccidental",
                    "secondaryChromaticFthoraNote",
                    "tertiaryChromaticFthoraNote",
                    "secondaryFthoraCarry", "tertiaryFthoraCarry",
                    "secondaryGorgonOffsetX", "secondaryGorgonOffsetY",
                    "secondaryFthoraOffsetX", "secondaryFthoraOffsetY",
                    "tertiaryFthoraOffsetX", "tertiaryFthoraOffsetY",
                    "secondaryAccidentalOffsetX",
                    "secondaryAccidentalOffsetY",
                    "tertiaryAccidentalOffsetX",
                    "tertiaryAccidentalOffsetY"]
                  : [];
              for (const field of fields) {
                if (el[field] === undefined && seedEl[field] !== undefined) {
                  el[field] = seedEl[field];
                  changed += 1;
                }
              }
            }
            if (changed > 0) {
              await db.update(schema.documents)
                .set({ elementsJson: JSON.stringify(current),
                  updatedAt: new Date() })
                .where(eq(schema.documents.id, already.id));
              repaired += 1;
            }
          } catch { /* documentul rămâne cum e */ }
          continue;
        }
        const notes = doc.elements.filter((e) => e.type === "note");
        const count = (pred: (e: Record<string, unknown>) => boolean) =>
          notes.filter(pred).length;
        const analysis = [
          `${notes.length} note`,
          `gorgon sus ${count((e) => e.gorgon === "Gorgon_Top")}, jos ${count((e) => e.gorgon === "Gorgon_Bottom")}`,
          `digorgon ${count((e) => String(e.gorgon ?? "").startsWith("Digorgon"))}, trigorgon ${count((e) => String(e.gorgon ?? "").startsWith("Trigorgon"))}, gorgon punctat ${count((e) => /Dotted/.test(String(e.gorgon ?? "")))}, argon/hemiolion/diargon ${count((e) => /^(Argon|Hemiolion|Diargon|DiArgon|TriArgon)$/.test(String(e.gorgon ?? "")))}`,
          `klasma ${count((e) => String(e.time ?? "").startsWith("Klasma"))}`,
          `silabe ${count((e) => !!e.lyrics)}, melisme ${count((e) => !!e.melisma)}`,
          `martirii ${doc.elements.filter((e) => e.type === "martyria").length}`,
        ].join("; ");
        await db.insert(schema.documents).values({
          title: doc.title, author: doc.author, mode: "",
          language: "el", status: "draft",
          elementsJson: JSON.stringify(doc.elements),
          pageSetupJson: JSON.stringify(doc.pageSetup),
          sourceLabel: doc.sourceLabel,
        });
        for (const agent of ["sintaxa", "paleta-contextuala", "gorgon-klasma", "martirii", "text"]) {
          await rememberAgent(ctx, agent, "lectie",
            `Neanes: ${doc.title}`,
            `Scrierea reală a lui Stefan în Neanes (${doc.sourceLabel}): ${analysis}. Succesiunile și atașarea semnelor din această lucrare sunt material de antrenare pentru sintaxă, paleta contextuală și așezare.`,
            doc.sourceLabel);
        }
        imported++;
      }
      ctx.invalidateQueries();
      return {
        imported,
        message: imported > 0
          ? `Am importat ${imported} lucrări Neanes (Heruvic Pringgos + Anastasimatar pe lucrări); analiza a intrat în memoria activă a subagenților.`
          : repaired > 0
            ? `Am reparat în ${repaired} documente ce se pierduse la importul vechi (metadatele martiriilor și semnele pe componenta a doua/a treia a compuselor, din fișierele Neanes), fără să ating neumele scrise.`
            : "Lucrările Neanes sunt deja importate și reparate.",
      };
    },
  }),

  importTheoreticonAssets: defineAction({
    description: "Importă un lot din manifestul Theoreticon Mega: ilustrații SVG în Figurine și articole traduse în română ca articole vii + lecții în memoria activă, cu progres în Dezvoltator.",
    request: z.object({
      illustrations: z.array(z.object({
        id: z.string().max(120), title: z.string().max(300),
        svg: z.string().max(400000), page: z.string().max(40),
        paragraph: z.string().max(80), explanation: z.string().max(4000),
        agent: z.string().max(60),
      })).max(60).default([]),
      articles: z.array(z.object({
        id: z.string().max(120), title: z.string().max(300),
        bodyRo: z.string().max(30000), page: z.string().max(40),
        paragraph: z.string().max(80), agent: z.string().max(60),
      })).max(60).default([]),
      totals: z.object({
        illustrations: z.number().int().min(0).max(100000),
        chapters: z.number().int().min(0).max(100000),
      }),
    }),
    response: z.object({
      illustrations: z.number(), articles: z.number(), message: z.string(),
    }),
    async handler(ctx, args) {
      const result = await importTheoreticonAssets(ctx, args);
      ctx.invalidateQueries();
      return result;
    },
  }),

  getTheoreticonAssets: defineAction({
    description: "Ilustrațiile SVG din Theoreticon, Konstantinou și Ionașcu, pentru fila Figurine (zoom de la 25%, sursa, pagina și explicația; corpurile mari stau în blob-uri).",
    request: z.object({}),
    response: z.object({
      illustrations: z.array(z.object({
        id: z.string(), title: z.string(), svg: z.string(),
        url: z.string().nullable(), family: z.string(),
        sourceLabel: z.string(),
        page: z.string(), paragraph: z.string(), explanation: z.string(),
      })),
    }),
    async handler(ctx) {
      return theoreticonAssets(ctx);
    },
  }),

  getAgentMemory: defineAction({
    description: "Memoria activă persistentă a subagenților ceruți: lecții, corecții, preseturi și decizii acceptate/respinse, consultată înainte de sugestii.",
    request: z.object({ agents: z.array(z.string().max(60)).max(28).default([]) }),
    response: z.object({
      entries: z.array(z.object({
        id: z.number(), agent: z.string(), kind: z.string(),
        title: z.string(), body: z.string(), source: z.string(),
        updatedAt: z.string(),
      })),
    }),
    async handler(ctx, args) {
      return { entries: await agentMemoryEntries(ctx, args.agents) };
    },
  }),

  runTrainingCycle: defineAction({
    description: "Ciclul de antrenare simultană, automată și curentă: sintaxa, cadențele, martiriile, textul, formatarea, teoria, Neanes și citirea/copia pornesc împreună la fiecare 30 de minute, fără aprobare; cele patru familii (Theoreticon, Konstantinou, Ionașcu, cântări liturgice cu vocabular Neanes) și setul imagine→structură pentru citire/generare copie se importă automat în același ciclu; loturile liturgice avansează pe toate domeniile, toate cărțile cu fișier din coadă avansează în același ciclu, documentele/corecțiile curente sunt analizate, iar componentele al căror scor pe setul-test ar scădea sunt ținute separat.",
    request: z.object({
      trigger: z.string().max(60).default("manual"),
      maxPages: z.number().int().min(1).max(6).default(4),
    }),
    response: z.object({
      ran: z.boolean(), message: z.string(), lessonsAdded: z.number(),
      pagesRead: z.number(), articlesUpdated: z.number(),
      sourceTitle: z.string(),
      tracks: z.array(z.object({
        id: z.string(), label: z.string(), status: z.string(),
        summary: z.string(), progressPercent: z.number(),
        scoreBefore: z.number().nullable(), scoreAfter: z.number().nullable(),
        scoreKind: z.string(),
        held: z.boolean(), agents: z.array(z.string()),
        examples: z.number(), pagesRead: z.number(),
        lessonsAdded: z.number(), memoriesAdded: z.number(),
      })),
      tracksApplied: z.number(), tracksPartial: z.number(),
      tracksHeld: z.number(), tracksFailed: z.number(),
      families: z.array(z.object({
        id: z.string(), label: z.string(), status: z.string(),
        summary: z.string(), progressPercent: z.number(),
        progressLabel: z.string(),
        scoreBefore: z.number().nullable(), scoreAfter: z.number().nullable(),
        scoreLabel: z.string(), agents: z.array(z.string()),
        articlesAdded: z.number(), svgAdded: z.number(),
        lessonsAdded: z.number(), memoriesAdded: z.number(),
        examples: z.number(),
      })),
      familiesImported: z.number(),
      readingDataset: z.object({
        status: z.string(), summary: z.string(),
        lessonsAdded: z.number(), memoriesAdded: z.number(),
        trainPairs: z.number(), testPairs: z.number(),
      }),
    }),
    privileged: [pdfContracts.pdfToImages],
    async handler(ctx, args) {
      const result = await runTrainingCycle(ctx, {
        trigger: args.trigger, maxPages: args.maxPages,
      });
      ctx.invalidateQueries();
      return result;
    },
  }),

  importLiturgyExamples: defineAction({
    description: "Importă exemple JSONL extrase din antologia grecească a cântărilor liturgice (812 pagini), fiecare cu pagina sursă, în memoria activă a subagenților prioritari (sintaxă, cadență, martirii, text, formatare); returnează exemplele, notele, paginile și scorul înainte/după.",
    request: z.object({
      jsonl: z.string().min(2).max(2000000),
      filename: z.string().max(240).default("antologie-liturgica.jsonl"),
    }),
    response: z.object({
      examples: z.number(), notes: z.number(),
      pages: z.array(z.number()), skipped: z.number(),
      testSkipped: z.number(),
      scores: z.array(z.object({
        agent: z.string(),
        before: z.number().nullable(), after: z.number().nullable(),
      })),
      message: z.string(),
    }),
    async handler(ctx, args) {
      const result = await importLiturgyExamples(ctx, args);
      ctx.invalidateQueries();
      return result;
    },
  }),

  importLiturgyBatch: defineAction({
    description: "Avansarea simultană a loturilor din antologia grecească a cântărilor liturgice (812 pagini) pe sintaxă, cadențe, martirii, text și formatare, cu pagina sursă și încrederea mapării BZ/MK ca pondere (sigur=1, probabil=0,5); setul-test (paginile %10==0) rămâne neatins, iar domeniul al cărui scor ar scădea e ținut separat, fără să le blocheze pe celelalte. Ciclul automat de 30 de minute o face prin piste.",
    request: z.object({}),
    response: z.object({
      imported: z.boolean(), batch: z.number(), batchesTotal: z.number(),
      pageStart: z.number(), pageEnd: z.number(),
      examples: z.number(), testExcluded: z.number(),
      message: z.string(),
      appliedDomains: z.array(z.string()), heldDomains: z.array(z.string()),
      scores: z.array(z.object({
        domain: z.string(), label: z.string(),
        before: z.number(), after: z.number(),
      })),
    }),
    async handler(ctx) {
      const result = await importLiturgyBatch(ctx);
      ctx.invalidateQueries();
      return result;
    },
  }),

  acceptUpload: defineAction({
    description: "Poarta de încărcare: clasifică orice fișier încărcat din aplicație (partitură, carte de teorie, tabel, text, Neanes) și îl rutează spre transcriere, antrenarea subagenților sau import — nimic nu se respinge fără drum. Teoria/stilul intră automat, cu pagina.",
    request: z.object({
      filename: z.string().trim().min(1).max(240),
      mimeType: z.string().max(120),
      sizeBytes: z.number().int().min(0).max(60000000),
      dataBase64: z.string().min(10),
    }),
    response: z.object({
      jobId: z.number(), kind: z.string(), route: z.string(),
      pages: z.number(), sourceId: z.number().nullable(),
      message: z.string(),
    }),
    privileged: [pdfContracts.pdfInfo],
    async handler(ctx, args) {
      const isPdf = args.mimeType === "application/pdf"
        || args.filename.toLowerCase().endsWith(".pdf");
      let pages = 0;
      let textSample = "";
      if (isPdf) {
        const info = await ctx.executePrivileged(pdfContracts.pdfInfo, {
          dataBase64: args.dataBase64,
        });
        pages = info.pageCount;
        textSample = `${info.title} ${info.textSample}`;
      }
      const result = await acceptUpload(ctx, { ...args, pages, textSample });
      ctx.invalidateQueries();
      return result;
    },
  }),

  getSyntaxModel: defineAction({
    description: "Modelul subagentului Sintaxă neumatică, învățat din documentele cu cântări liturgice: succesiuni de neume, trigrame, formule de cadență și legătura silabă–neumă, cu probabilități și sursa frazei, pentru sugestiile la scriere; evaluat obiectiv leave-one-document-out (top-1/top-3 pe documente nevăzute la antrenare).",
    request: z.object({}),
    response: z.object({
      documents: z.number(), notes: z.number(),
      transitions: z.array(z.object({
        from: z.string(), to: z.string(), count: z.number(),
        total: z.number(), source: z.string(),
      })),
      trigrams: z.array(z.object({
        from: z.string(), to: z.string(), count: z.number(),
        total: z.number(), source: z.string(),
      })),
      formulas: z.array(z.object({
        sequence: z.array(z.string()), count: z.number(),
        source: z.string(), syllables: z.string(),
      })),
      syllableNext: z.array(z.object({
        syllable: z.string(), to: z.string(), count: z.number(),
        total: z.number(), source: z.string(),
      })),
      evaluation: z.object({
        top1Percent: z.number(), top3Percent: z.number(),
        samples: z.number(), documents: z.number(),
      }),
    }),
    async handler(ctx) {
      return syntaxModel(ctx);
    },
  }),

  refreshArticle: defineAction({
    description: "Reanalizează un document/sursă și rescrie articolul lui viu (versiune nouă doar dacă s-a schimbat ceva), cu jurnalul actualizat.",
    request: z.object({
      sourceId: z.number().int().positive().nullable(),
      documentId: z.number().int().positive().nullable(),
    }),
    response: z.object({
      ok: z.boolean(), version: z.number(), changed: z.boolean(),
    }),
    async handler(ctx, args) {
      const result = args.sourceId
        ? await regenerateSourceArticle(ctx, args.sourceId, "reanaliza_manuala",
            "Reanaliză cerută din Dezvoltator.")
        : args.documentId
          ? await regenerateDocumentArticle(ctx, args.documentId,
              "reanaliza_manuala", "Reanaliză cerută din Dezvoltator.")
          : null;
      ctx.invalidateQueries();
      return {
        ok: Boolean(result), version: result?.version ?? 0,
        changed: result?.changed ?? false,
      };
    },
  }),

  // Agentul Administrator — codul softului: propunerile de patch
  // intră în coadă (memoria activă a agentului), ciclul orar le ia pe
  // ramură, le testează și le măsoară, iar commitul automat vine doar
  // după verificare; producția nu se modifică netestat. Starea fiecărei
  // propuneri (in_coada / pe_ramura / testat / commit / respins) se
  // vede în Dezvoltator și se raportează în chat.
  // Agentul Administrator — codul softului, cu acordul creatorului
  // (cererea lui Stefan, 26 dec 2026): modelul local (și Stefan, din
  // chat) propune patch-uri în coadă, cu diff vizibil, teste și scor
  // înainte/după; NIMIC nu se aplică singur în producție. Aplicarea
  // cere acordul creatorului: butoanele Aprobă/Respinge din
  // Dezvoltator (decideCodeProposal). Aprobat → intră în coada de
  // commit a ciclului orar (commit automat + raport, starea se
  // actualizează prin updateCodeProposal); respins → lecție în
  // memoria activă, ca modelul să nu mai propună la fel.
  proposeCodePatch: defineAction({
    description: "Pune în coada Administratorului o propunere de patch de cod (de la modelul local sau de la Stefan), cu diff, teste și scor înainte/după; aplicarea cere acordul creatorului, nimic nu se aplică singur.",
    request: z.object({
      title: z.string().trim().min(3).max(240),
      body: z.string().trim().min(3).max(4000),
      diff: z.string().max(20000).default(""),
      language: z.string().trim().max(40).default(""),
      files: z.array(z.string().trim().max(200)).max(30).default([]),
      testReport: z.string().max(4000).default(""),
      scoreBefore: z.number().min(0).max(100).nullable().default(null),
      scoreAfter: z.number().min(0).max(100).nullable().default(null),
      origin: z.enum(["stefan", "model-local", "administrator", "diez"])
        .default("stefan"),
      // Contextul cererii din chat: documentul, selecția și glasul,
      // ca ciclul orar să corecteze codul pe cazul concret.
      context: z.string().max(2000).default(""),
    }),
    response: z.object({ id: z.number(), status: z.string(), message: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      // Volumul cozii (cererea lui Stefan, 31 dec 2026): maxim 5
      // sarcini active simultan — în așteptare, aprobate, în lucru
      // sau testate; cele încheiate (commit/respins) nu ocupă loc.
      // A șasea nu intră și nu se pierde: răspunsul spune clar că
      // volumul e plin (5/5) și că trebuie încheiată una întâi.
      const activeStatuses = [
        "asteapta_acord", "in_coada", "aprobat_creator",
        "pe_ramura", "testat",
      ];
      const queueRows = await db.select({
        kind: schema.agentMemory.kind,
        source: schema.agentMemory.source,
      }).from(schema.agentMemory)
        .where(eq(schema.agentMemory.agent, "administrator-cod"));
      const active = queueRows.filter((row) =>
        row.kind === "propunere_cod"
        && activeStatuses.includes(row.source)).length;
      if (active >= 5) {
        return {
          id: 0, status: "volum_plin",
          message: `Volumul cozii e plin (${active}/5 sarcini active). `
            + "Încheie una întâi (commit sau respingere), apoi pune "
            + "sarcina nouă — textul scris rămâne, nu se pierde.",
        };
      }
      const now = new Date();
      const payload = JSON.stringify({
        body: args.body, diff: args.diff, language: args.language,
        files: args.files, testReport: args.testReport,
        scoreBefore: args.scoreBefore, scoreAfter: args.scoreAfter,
        origin: args.origin, context: args.context,
        // Acordul pornește gol și e scris DOAR de decideCodeProposal
        // (creator verificat); propunerea nu-și poate purta aprobarea.
        decision: "", decisionNote: "", decidedAt: "", sha: "",
      });
      const [inserted] = await db.insert(schema.agentMemory).values({
        agent: "administrator-cod",
        kind: "propunere_cod",
        title: args.title,
        body: payload.slice(0, 30000),
        source: "asteapta_acord",
        // Indexul unic (agent, hash) din migrația 0007: hash-ul gol
        // lăsa o singură propunere în coadă vreodată — prima intra,
        // toate celelalte cădeau pe constrângere și sarcina nu se
        // mai putea pune în coadă. Fiecare propunere își poartă
        // hash-ul ei unic.
        hash: `propunere:${now.getTime()}-${
          Math.random().toString(36).slice(2, 10)}`,
        createdAt: now,
        updatedAt: now,
      }).returning();
      ctx.invalidateQueries();
      return {
        id: inserted?.id ?? 0,
        status: "asteapta_acord",
        message: "Propunerea de cod așteaptă acordul creatorului în Dezvoltator (diff, teste și scor vizibile). Nimic nu se aplică singur; aprobat, intră la commit automat cu raport la ciclul orar.",
      };
    },
  }),

  getCodeProposals: defineAction({
    description: "Coada de propuneri de cod a Administratorului, cu sheet-ul fiecărei sarcini (cerere, diff, teste, scor înainte/după, starea acordului creatorului, nota deciziei, raport și SHA), pentru sidebar-ul de sarcini, Dezvoltator și raportul din chat.",
    request: z.object({}),
    response: z.object({
      proposals: z.array(z.object({
        id: z.number(), title: z.string(), body: z.string(),
        diff: z.string(), language: z.string(),
        files: z.array(z.string()), testReport: z.string(),
        scoreBefore: z.number().nullable(),
        scoreAfter: z.number().nullable(),
        origin: z.string(), context: z.string(),
        sha: z.string(), decision: z.string(),
        decisionNote: z.string(), decidedAt: z.string(),
        report: z.string(),
        status: z.string(), createdAt: z.string(), updatedAt: z.string(),
      })),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.agentMemory)
        .where(eq(schema.agentMemory.agent, "administrator-cod"))
        .orderBy(desc(schema.agentMemory.updatedAt)).limit(30);
      return {
        proposals: rows.filter((row) => row.kind === "propunere_cod")
          .map((row) => {
            let parsed: Record<string, unknown> = {};
            try {
              const value = JSON.parse(row.body) as unknown;
              if (value && typeof value === "object") {
                parsed = value as Record<string, unknown>;
              }
            } catch { parsed = {}; }
            const text = (key: string) =>
              typeof parsed[key] === "string" ? parsed[key] as string : "";
            const num = (key: string) =>
              typeof parsed[key] === "number" ? parsed[key] as number : null;
            return {
              id: row.id, title: row.title,
              body: text("body") || row.body,
              diff: text("diff"), language: text("language"),
              files: Array.isArray(parsed.files)
                ? parsed.files.filter((f): f is string =>
                  typeof f === "string") : [],
              testReport: text("testReport"),
              scoreBefore: num("scoreBefore"),
              scoreAfter: num("scoreAfter"),
              origin: text("origin") || "stefan",
              context: text("context"),
              sha: text("sha"),
              decision: text("decision"),
              decisionNote: text("decisionNote"),
              decidedAt: text("decidedAt"),
              report: text("report"),
              status: row.source || "asteapta_acord",
              createdAt: row.createdAt.toISOString(),
              updatedAt: row.updatedAt.toISOString(),
            };
          }),
      };
    },
  }),

  // Acordul creatorului: singura poartă spre aplicare. Doar
  // propunerile în așteptare pot fi decise; decizia se înregistrează,
  // respingerea devine lecție în memoria activă a modelului.
  decideCodeProposal: defineAction({
    description: "Acordul creatorului (Stefan) pe o propunere de cod: Aprobă o trimite la commit automat cu raport la ciclul orar, Respinge o închide și o scrie ca lecție în memoria activă a modelului local.",
    request: z.object({
      id: z.number().int().positive(),
      decision: z.enum(["aprobat", "respins"]),
      note: z.string().trim().max(1000).default(""),
    }),
    response: z.object({
      ok: z.boolean(), status: z.string(), message: z.string(),
    }),
    async handler(ctx, args) {
      // Doar creatorul verificat (Stefan, proprietarul spațiului)
      // poate da acordul; modelul, subagenții și apelurile fără
      // identitate verificată nu pot aproba în locul lui.
      if (!isVerifiedCreator(ctx)) {
        return { ok: false, status: "fara_acord",
          message: "Acordul poate fi dat doar de creator (Stefan), din contul lui. Propunerea rămâne în așteptare." };
      }
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.agentMemory)
        .where(eq(schema.agentMemory.id, args.id)).limit(1);
      if (!row || row.agent !== "administrator-cod"
        || row.kind !== "propunere_cod") {
        return { ok: false, status: "negasit",
          message: "Propunerea nu a fost găsită în coadă." };
      }
      if (row.source !== "asteapta_acord") {
        return { ok: false, status: row.source,
          message: `Propunerea e deja decisă (${row.source}); nu se mai schimbă de aici.` };
      }
      const now = new Date();
      const status = args.decision === "aprobat"
        ? "aprobat_creator" : "respins";
      let body = row.body;
      try {
        const parsed = JSON.parse(row.body) as Record<string, unknown>;
        parsed.decision = args.decision;
        parsed.decisionNote = args.note;
        parsed.decidedAt = now.toISOString();
        body = JSON.stringify(parsed).slice(0, 30000);
      } catch {
        body = `${row.body}\n[${status}] ${args.note}`.slice(0, 30000);
      }
      await db.update(schema.agentMemory).set({
        source: status, body, updatedAt: now,
      }).where(eq(schema.agentMemory.id, args.id));
      if (args.decision === "aprobat") {
        // Raportul aprobării, verificabil în coadă: ciclul orar ia
        // propunerea aprobată, o aplică pe ramură, rulează testele,
        // face commit automat și scrie hash-ul înapoi prin
        // updateCodeProposal (status commit). Până atunci starea e
        // aprobat_creator — commitul nu e prezentat ca realizat.
        await db.insert(schema.agentMemory).values({
          agent: "administrator-cod",
          kind: "raport_aprobare_cod",
          title: `Aprobat de creator: ${row.title}`.slice(0, 240),
          body: `Propunerea #${row.id} a primit acordul creatorului (Stefan)${args.note ? `: ${args.note}` : ""}. Următorul pas, la ciclul orar: aplicare pe ramură, teste, commit automat și raport cu hash în coadă. Dacă testele cad, propunerea revine cu raport de eșec, fără commit.`,
          source: "acordul creatorului",
          hash: `aprobare:${row.id}`,
          createdAt: now, updatedAt: now,
        });
      }
      if (args.decision === "respins") {
        await db.insert(schema.agentMemory).values({
          agent: "programare-model-local",
          kind: "lectie_respingere_cod",
          title: `Respins de creator: ${row.title}`.slice(0, 240),
          body: `Propunerea #${row.id} a fost respinsă de Stefan (creatorul)${args.note ? `: ${args.note}` : ""}. Nu mai propune aceeași schimbare la fel; învață din motiv și propune altfel, cu diff, teste și scor înainte/după.`,
          source: "acordul creatorului",
          hash: `respingere:${row.id}`,
          createdAt: now, updatedAt: now,
        });
      }
      ctx.invalidateQueries();
      return {
        ok: true, status,
        message: args.decision === "aprobat"
          ? "Aprobat de creator: raportul aprobării e în coadă; ciclul orar aplică pe ramură, testează, face commit automat și scrie hash-ul înapoi. Până la acel commit, producția nu s-a schimbat."
          : "Respins de creator: propunerea e închisă și motivul a intrat ca lecție în memoria activă a modelului local.",
      };
    },
  }),

  updateCodeProposal: defineAction({
    description: "Doar creatorul verificat (ctx.viewer.isOwner): actualizează starea unei propuneri de cod cu decision=aprobat înregistrată de decideCodeProposal (pe_ramura/testat, commit doar din testat, cu sha și raport de teste). Apelanții neverificați ca proprietar sunt refuzați.",
    request: z.object({
      id: z.number().int().positive(),
      status: z.enum(["pe_ramura", "testat", "commit", "respins"]),
      note: z.string().max(1000).default(""),
      sha: z.string().trim().max(64).default(""),
      testReport: z.string().max(4000).default(""),
      scoreAfter: z.number().min(0).max(100).nullable().default(null),
    }),
    response: z.object({ ok: z.boolean(), status: z.string() }),
    async handler(ctx, args) {
      // Tranzițiile de stare (pe_ramura/testat/commit) sunt ale
      // creatorului verificat sau ale procesului intern de încredere
      // (ciclul orar acționează ca proprietar); altcineva nu poate
      // mișca o propunere spre commit, nici după aprobare. Împreună cu
      // mașina de stări de mai jos, commit e atins doar din stări
      // accesibile exclusiv după acordul creatorului.
      // Verificarea explicită a proprietarului verificat, direct aici:
      // fără ctx.viewer.isOwner === true, nicio tranziție de stare.
      if (ctx.viewer?.isOwner !== true || !isVerifiedCreator(ctx)) {
        return { ok: false, status: "doar_creatorul" };
      }
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.agentMemory)
        .where(eq(schema.agentMemory.id, args.id)).limit(1);
      if (!row || row.agent !== "administrator-cod"
        || row.kind !== "propunere_cod") {
        return { ok: false, status: "negasit" };
      }
      // Dovada acordului, înregistrată doar de decideCodeProposal
      // (creator verificat, ctx.viewer.isOwner) în corpul propunerii:
      // fără decision="aprobat" nicio tranziție nu e permisă, nici
      // dacă rândul ar purta cumva o stare avansată. Astfel commit
      // e atins exclusiv după aprobarea verificată a creatorului.
      let recordedDecision = "";
      let recordedDecidedAt = "";
      try {
        const parsed = JSON.parse(row.body) as Record<string, unknown>;
        recordedDecision = typeof parsed.decision === "string"
          ? parsed.decision : "";
        recordedDecidedAt = typeof parsed.decidedAt === "string"
          ? parsed.decidedAt : "";
      } catch { recordedDecision = ""; recordedDecidedAt = ""; }
      if (recordedDecision !== "aprobat" || !recordedDecidedAt
        || Number.isNaN(Date.parse(recordedDecidedAt))) {
        return { ok: false, status: "fara_acord_creator" };
      }
      // A doua dovadă, independentă de corpul propunerii: raportul de
      // aprobare scris de decideCodeProposal (creator verificat) la
      // momentul acordului, cu hash-ul aprobare:<id>. Fără el, nicio
      // tranziție — chiar dacă rândul ar purta decision="aprobat".
      const approvalRows = await db.select({
        id: schema.agentMemory.id,
        agent: schema.agentMemory.agent,
        kind: schema.agentMemory.kind,
        source: schema.agentMemory.source,
        body: schema.agentMemory.body,
        createdAt: schema.agentMemory.createdAt,
      }).from(schema.agentMemory)
        .where(eq(schema.agentMemory.hash, `aprobare:${args.id}`))
        .limit(5);
      // Raportul trebuie să numească chiar această propunere și să
      // fie scris la momentul acordului înregistrat (nu înaintea
      // lui): o intrare cu același hash, dar alt conținut sau din
      //ainte de decizie, nu deschide poarta.
      const approvalReport = approvalRows.find((entry) =>
        entry.agent === "administrator-cod"
        && entry.kind === "raport_aprobare_cod"
        && entry.source === "acordul creatorului"
        && entry.body.includes(`Propunerea #${args.id} `)
        && entry.createdAt.getTime()
          >= Date.parse(recordedDecidedAt) - 1000);
      if (!approvalReport) {
        return { ok: false, status: "fara_raport_aprobare" };
      }
      // Poarta acordului, ca mașină de stări: din așteptare nu se
      // poate ieși decât prin decideCodeProposal (creator verificat).
      // Stările pe_ramura/testat/commit sunt atinse doar după
      // aprobare, deci nu pot fi folosite ca ocolire.
      const allowed: Record<string, string[]> = {
        aprobat_creator: ["pe_ramura", "testat", "respins"],
        pe_ramura: ["testat", "respins"],
        testat: ["commit", "respins"],
      };
      // Commitul cere dovada testării: hash + raport de teste.
      // Fără ele, starea rămâne „testat”, nu avansează.
      if (args.status === "commit"
        && (!/^[0-9a-f]{7,64}$/i.test(args.sha) || !args.testReport)) {
        return { ok: false, status: "commit_cere_sha_si_teste" };
      }
      if (!(allowed[row.source] ?? []).includes(args.status)) {
        return { ok: false, status: row.source };
      }
      let body = row.body;
      try {
        const parsed = JSON.parse(row.body) as Record<string, unknown>;
        if (args.sha) parsed.sha = args.sha;
        if (args.testReport) parsed.testReport = args.testReport;
        if (args.scoreAfter !== null) parsed.scoreAfter = args.scoreAfter;
        if (args.note) parsed.report = args.note;
        body = JSON.stringify(parsed).slice(0, 30000);
      } catch {
        body = args.note
          ? `${row.body}\n[${args.status}] ${args.note}`.slice(0, 30000)
          : row.body;
      }
      await db.update(schema.agentMemory).set({
        source: args.status, body, updatedAt: new Date(),
      }).where(eq(schema.agentMemory.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, status: args.status };
    },
  }),

  // Librăria de patch-uri: istoricul complet al modificărilor de
  // programare cerute în chat — cerere cu context, diff, teste, scor
  // înainte/după, aprobarea creatorului, SHA-ul commitului și
  // raportul ciclului orar. Vizibilă în Dezvoltator; chatul răspunde
  // cu rezultatul la „rezultat cod” / „librărie patch-uri”.
  getPatchLibrary: defineAction({
    description: "Librăria de patch-uri: istoricul modificărilor de programare (cerere, context, diff, teste, scor, aprobarea creatorului, SHA, raport), pentru Dezvoltator și răspunsul din chat.",
    request: z.object({}),
    response: z.object({
      entries: z.array(z.object({
        id: z.number(), title: z.string(), status: z.string(),
        origin: z.string(), context: z.string(), language: z.string(),
        files: z.array(z.string()), diffLines: z.number(),
        testReport: z.string(),
        scoreBefore: z.number().nullable(),
        scoreAfter: z.number().nullable(),
        decision: z.string(), sha: z.string(), report: z.string(),
        updatedAt: z.string(),
      })),
      summary: z.string(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.agentMemory)
        .where(eq(schema.agentMemory.agent, "administrator-cod"))
        .orderBy(desc(schema.agentMemory.updatedAt)).limit(60);
      const entries = rows
        .filter((row) => row.kind === "propunere_cod")
        .map((row) => {
          let parsed: Record<string, unknown> = {};
          try {
            const value = JSON.parse(row.body) as unknown;
            if (value && typeof value === "object") {
              parsed = value as Record<string, unknown>;
            }
          } catch { parsed = {}; }
          const text = (key: string) =>
            typeof parsed[key] === "string" ? parsed[key] as string : "";
          const num = (key: string) =>
            typeof parsed[key] === "number" ? parsed[key] as number : null;
          return {
            id: row.id, title: row.title, status: row.source,
            origin: text("origin") || "stefan",
            context: text("context"), language: text("language"),
            files: Array.isArray(parsed.files)
              ? parsed.files.filter((f): f is string =>
                typeof f === "string") : [],
            diffLines: text("diff")
              ? text("diff").split("\n").length : 0,
            testReport: text("testReport"),
            scoreBefore: num("scoreBefore"),
            scoreAfter: num("scoreAfter"),
            decision: text("decision"), sha: text("sha"),
            report: text("report"),
            updatedAt: row.updatedAt.toISOString(),
          };
        });
      const waiting = entries.filter((e) =>
        e.status === "asteapta_acord" || e.status === "in_coada").length;
      const approved = entries.filter((e) =>
        e.status === "aprobat_creator" || e.status === "pe_ramura"
        || e.status === "testat").length;
      const committed = entries.filter((e) => e.status === "commit").length;
      const rejected = entries.filter((e) => e.status === "respins").length;
      return {
        entries,
        summary: `Librăria de patch-uri: ${entries.length} cereri de programare — ${waiting} așteaptă acordul creatorului, ${approved} aprobate (la ciclul orar: ramură, teste, commit automat cu raport), ${committed} cu commit înregistrat, ${rejected} respinse (lecții în memoria activă).`,
      };
    },
  }),

  // Curriculumul de programare al modelului local: 10 limbaje,
  // concepte, exemplu din codul Kratima, exerciții și scorul măsurat
  // per limbaj (din răspunsurile trimise; fără răspuns = nemăsurat),
  // plus subsetul de noapte curent.
  getCodeCurriculum: defineAction({
    description: "Curriculumul de programare al modelului local Qwen: 10 limbaje cu concepte, exemplu din codul Kratima, exerciții, scor măsurat per limbaj și subsetul de antrenare de noapte.",
    request: z.object({}),
    response: z.object({
      tonight: z.array(z.string()),
      languages: z.array(z.object({
        id: z.string(), name: z.string(), why: z.string(),
        concepts: z.array(z.string()),
        exampleFile: z.string(), exampleLesson: z.string(),
        exercises: z.array(z.object({
          id: z.string(), prompt: z.string(),
          bestScore: z.number().nullable(),
          attempts: z.number(),
        })),
        score: z.number().nullable(),
      })),
    }),
    async handler(ctx) {
      await ensureCodeCurriculum(ctx).catch(() => 0);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.agentMemory)
        .where(eq(schema.agentMemory.agent, "programare-model-local"));
      const attempts = new Map<string, { best: number; count: number }>();
      for (const row of rows) {
        if (row.kind !== "exercitiu_cod") continue;
        try {
          const parsed = JSON.parse(row.body) as {
            languageId?: string; exerciseId?: string; score?: number;
          };
          if (!parsed.languageId || !parsed.exerciseId
            || typeof parsed.score !== "number") continue;
          const key = `${parsed.languageId}/${parsed.exerciseId}`;
          const current = attempts.get(key) ?? { best: 0, count: 0 };
          current.best = Math.max(current.best, parsed.score);
          current.count += 1;
          attempts.set(key, current);
        } catch { /* rând vechi, ignorat */ }
      }
      return {
        tonight: tonightSubset().map((language) => language.name),
        languages: CODE_CURRICULUM.map((language) => {
          const exercises = language.exercises.map((exercise) => {
            const attempt = attempts.get(`${language.id}/${exercise.id}`);
            return {
              id: exercise.id, prompt: exercise.prompt,
              bestScore: attempt ? attempt.best : null,
              attempts: attempt ? attempt.count : 0,
            };
          });
          const scored = exercises.filter((e) => e.bestScore !== null);
          return {
            id: language.id, name: language.name, why: language.why,
            concepts: language.concepts,
            exampleFile: language.kratimaExample.file,
            exampleLesson: language.kratimaExample.lesson,
            exercises,
            score: scored.length
              ? Math.round(scored.reduce(
                (sum, e) => sum + (e.bestScore ?? 0), 0) / scored.length)
              : null,
          };
        }),
      };
    },
  }),

  // Planșa de antrenare manuală a semnelor + modelul structural
  // prestabilit „Diez”: compunerea aleasă de Stefan pe planșă
  // (selecție cu mouse-ul/degetul, rânduire liberă prin tragere)
  // se salvează ca presetare confirmată pe fiecare parte, exemplu
  // de antrenare în istoric și lecție în memoria activă a lui Diez.
  saveSignComposition: defineAction({
    description: "Salvează compunerea prestabilită a unui semn de pe planșă (părți, deplasări, spațiere) ca presetări confirmate, exemplu de antrenare și lecție în memoria activă Diez.",
    request: z.object({
      baseQ: z.string().trim().min(1).max(120),
      baseLabel: z.string().max(120),
      gapMm: z.number().min(-2).max(4),
      parts: z.array(z.object({
        target: z.enum(["base", "gorgon", "time", "fthora", "vocal",
          "accidental", "ison", "vareia", "stavros", "breath",
          "root", "tempo",
          "secondaryGorgon", "secondaryFthora", "tertiaryFthora",
          "secondaryAccidental", "tertiaryAccidental"]),
        value: z.string().max(120),
        side: z.string().max(20),
        offsetSteps: z.number().int().min(-24).max(24),
      })).max(17),
      boardJson: z.string().max(20000),
      documentId: z.number().int().positive().nullable(),
      documentTitle: z.string().max(300),
    }),
    response: z.object({
      ok: z.boolean(),
      presets: z.array(z.object({
        id: z.number(), comboKey: z.string(), baseQ: z.string(),
        signKind: z.string(), signValue: z.string(), side: z.string(),
        offsetSteps: z.number(), samples: z.number(), status: z.string(),
        source: z.string(), updatedAt: z.string(),
      })),
      message: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const saved: Array<typeof schema.placementPresets.$inferSelect> = [];
      // Înainte/după per parte, pentru exemplul de antrenare și
      // lecția din memoria activă: reglarea veche (sau lipsa ei)
      // față de cea aleasă acum pe planșă.
      const beforeAfter: Array<{
        target: string; value: string; side: string;
        beforeSteps: number | null; afterSteps: number;
      }> = [];
      for (const part of args.parts) {
        const comboKey = `${args.baseQ}|${part.target}|${part.value}|${part.side}`;
        const [existing] = await db.select().from(schema.placementPresets)
          .where(eq(schema.placementPresets.comboKey, comboKey)).limit(1);
        beforeAfter.push({
          target: part.target, value: part.value, side: part.side,
          beforeSteps: existing ? existing.offsetSteps : null,
          afterSteps: part.offsetSteps,
        });
        const status = existing
          && existing.offsetSteps !== part.offsetSteps
          ? "corectat" : "confirmat";
        if (existing) {
          await db.update(schema.placementPresets).set({
            offsetSteps: part.offsetSteps, status,
            samples: existing.samples + 1,
            source: "planșă Diez, confirmat de Stefan", updatedAt: now,
          }).where(eq(schema.placementPresets.id, existing.id));
          const [row] = await db.select().from(schema.placementPresets)
            .where(eq(schema.placementPresets.id, existing.id)).limit(1);
          if (row) saved.push(row);
        } else {
          const [row] = await db.insert(schema.placementPresets).values({
            comboKey, baseQ: args.baseQ, signKind: part.target,
            signValue: part.value, side: part.side,
            offsetSteps: part.offsetSteps, samples: 1, status,
            source: "planșă Diez, confirmat de Stefan",
            createdAt: now, updatedAt: now,
          }).returning();
          if (row) saved.push(row);
        }
      }
      const label = args.baseLabel || args.baseQ;
      const stepsText = (steps: number | null) => steps === null
        ? "fără presetare (poziție automată)"
        : `${steps > 0 ? "+" : ""}${steps} trepte`;
      const partsText = beforeAfter.map((p) =>
        `${p.target}${p.value ? ` ${p.value}` : ""} (${p.side}): ${stepsText(p.beforeSteps)} → ${stepsText(p.afterSteps)}`).join(", ");
      const summary = `Planșă Diez: compunere prestabilită pentru ${label} — ${partsText || "fără părți"}; spațiere ${args.gapMm} mm. Selecția și așezarea alese de Stefan, exemplu de antrenare cu înainte/după.`;
      await recordLearning(ctx, args.documentId, args.documentTitle, [{
        kind: "plansa_compunere_diez",
        summary: summary.slice(0, 600),
        detailJson: JSON.stringify({
          baseQ: args.baseQ, gapMm: args.gapMm, parts: args.parts,
          beforeAfter,
          board: parseJsonSafe(args.boardJson, {}),
        }).slice(0, 6000),
      }]);
      await db.insert(schema.trainingLessons).values({
        sourceId: null, agent: "diez", kind: "compunere_semn",
        title: `Compunere prestabilită: ${label}`.slice(0, 240),
        body: summary.slice(0, 1600),
        sourcePage: "",
        citation: "planșa Diez — selecție și așezare confirmate de Stefan",
        status: "confirmat",
        contradictionWith: "",
        searchText: `diez plansa compunere ${args.baseQ} ${label} ${partsText}`.toLowerCase().slice(0, 1000),
        createdAt: now,
      });
      await rememberAgent(ctx, "diez", "compunere_semn",
        `Compunere ${label}`, summary,
        "planșa Diez, confirmat de Stefan");
      await rememberAgent(ctx, "asezare", "compunere_semn",
        `Compunere ${label}`, summary,
        "planșa Diez, confirmat de Stefan");
      ctx.invalidateQueries();
      return {
        ok: true,
        presets: saved.map(presetOut),
        message: `Compunerea pentru ${label} e salvată ca presetare (${saved.length} ${saved.length === 1 ? "parte" : "părți"}), exemplu de antrenare și lecție în memoria activă Diez.`,
      };
    },
  }),

  // Modelul Diez caută în surse: corpusul normativ Theoreticon Mega
  // (reguli + termeni, cu pagina), lecțiile subagenților
  // (Ionașcu/Konstantinou/cântări liturgice), sursele de antrenare
  // și memoria activă. Fiecare rezultat își poartă citarea.
  searchDiezSources: defineAction({
    description: "Modelul structural Diez caută în surse (Theoreticon Mega, lecțiile subagenților din Ionașcu/Konstantinou, sursele de antrenare, memoria activă) și întoarce rezultate cu citare.",
    request: z.object({
      query: z.string().trim().min(1).max(200),
      limit: z.number().int().min(1).max(30),
    }),
    response: z.object({
      results: z.array(z.object({
        kind: z.string(), title: z.string(), body: z.string(),
        citation: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const results: Array<{
        kind: string; title: string; body: string; citation: string;
      }> = [];
      const theory = await searchTheory(ctx, {
        query: args.query, categorie: "", tipVerificare: "",
        actiuneEditor: "", limit: Math.min(args.limit, 12), offset: 0,
      });
      for (const rule of theory.rules) {
        results.push({
          kind: "Theoreticon Mega",
          title: rule.titlu || rule.id,
          body: rule.regula.slice(0, 500),
          citation: ruleCitation(rule),
        });
      }
      for (const term of theory.terms.slice(0, 4)) {
        results.push({
          kind: "Glosar Theoreticon",
          title: `${term.termenGrec} (${term.transliterare}) = ${term.echivalentRoman}`,
          body: term.definitie.slice(0, 400),
          citation: `Theoreticon Mega, PDF ${term.paginiPdf || "?"}`,
        });
      }
      const tokens = args.query.toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .split(/\s+/).filter((t) => t.length >= 3).slice(0, 4);
      if (tokens.length > 0) {
        const lessonWhere = or(...tokens.map((token) =>
          like(schema.trainingLessons.searchText,
            `%${token.replace(/[%_]/g, "")}%`)));
        const lessons = await db.select().from(schema.trainingLessons)
          .where(lessonWhere)
          .orderBy(desc(schema.trainingLessons.id)).limit(10);
        for (const lesson of lessons) {
          results.push({
            kind: `Lecție subagent ${lesson.agent}`,
            title: lesson.title,
            body: lesson.body.slice(0, 500),
            citation: lesson.citation
              || (lesson.sourcePage ? `pagina ${lesson.sourcePage}` : "lecție din corpus"),
          });
        }
        const memoryWhere = or(...tokens.map((token) =>
          like(schema.agentMemory.body, `%${token.replace(/[%_]/g, "")}%`)));
        const memories = await db.select().from(schema.agentMemory)
          .where(memoryWhere)
          .orderBy(desc(schema.agentMemory.id)).limit(6);
        for (const memory of memories) {
          results.push({
            kind: `Memorie activă ${memory.agent}`,
            title: memory.title,
            body: memory.body.slice(0, 500),
            citation: memory.source || "memorie activă",
          });
        }
        const sourceWhere = or(...tokens.map((token) =>
          like(schema.trainingSources.title, `%${token.replace(/[%_]/g, "")}%`)));
        const sources = await db.select().from(schema.trainingSources)
          .where(sourceWhere).limit(6);
        for (const source of sources) {
          results.push({
            kind: "Sursă de antrenare",
            title: source.title,
            body: `${source.author ? `${source.author} · ` : ""}${source.pages} pagini, ${source.pagesProcessed} citite (${source.status}). ${source.note}`.slice(0, 500),
            citation: source.filename || source.slug,
          });
        }
      }
      return { results: results.slice(0, args.limit) };
    },
  }),

  // Verificarea Diez cerută de Stefan se înregistrează ca exemplu
  // de antrenare + lecție în memoria activă, cu scorul de îngrijire.
  recordDiezCheck: defineAction({
    description: "Înregistrează verificarea Diez a partiturii (scor de îngrijire %, reguli, sugestii galbene) ca exemplu de antrenare și lecție în memoria activă.",
    request: z.object({
      scorePercent: z.number().int().min(0).max(100),
      summary: z.string().trim().min(1).max(600),
      detailJson: z.string().max(6000),
      documentId: z.number().int().positive().nullable(),
      documentTitle: z.string().max(300),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      await recordLearning(ctx, args.documentId, args.documentTitle, [{
        kind: "verificare_diez",
        summary: args.summary,
        detailJson: args.detailJson,
      }]);
      await db.insert(schema.trainingLessons).values({
        sourceId: null, agent: "diez", kind: "verificare_ingrijire",
        title: `Îngrijire partitură: ${args.scorePercent}% — ${args.documentTitle || "document"}`.slice(0, 240),
        body: args.summary.slice(0, 1600),
        sourcePage: "",
        citation: "modelul structural Diez, 10 reguli presetate",
        status: "automat",
        contradictionWith: "",
        searchText: `diez ingrijire verificare scor ${args.scorePercent} ${args.summary}`.toLowerCase().slice(0, 1000),
        createdAt: now,
      });
      await rememberAgent(ctx, "diez", "verificare_ingrijire",
        `Scor de îngrijire ${args.scorePercent}%`, args.summary,
        "modelul structural Diez");
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  // Starea antrenării autonome Diez, vizibilă în Dezvoltator:
  // lecții și memorie activă Diez, compuneri presetate confirmate,
  // ultimul scor de îngrijire, propuneri de cod în coadă și
  // librăriile din care învață (Neanes, corpus, cod Kratima,
  // 10 limbaje). Ciclurile autonome de 30 de minute și antrenarea
  // de noapte merg în spate; aplicarea codului cere acordul
  // creatorului, nimic netestat în producție.
  getDiezStatus: defineAction({
    description: "Starea modelului Diez: antrenare autonomă, lecții, memorie activă, compuneri presetate, ultimul scor de îngrijire, propuneri de cod în coadă și librăriile învățate.",
    request: z.object({}),
    response: z.object({
      lessons: z.number(), memories: z.number(),
      compositions: z.number(), lastCareScore: z.number().nullable(),
      codeProposalsQueued: z.number(), trainingAgents: z.number(),
      trainingSources: z.number(), theoryRules: z.number(),
      recent: z.array(z.object({
        title: z.string(), kind: z.string(), createdAt: z.string(),
      })),
      libraries: z.array(z.string()),
      autonomy: z.string(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const lessons = await db.select().from(schema.trainingLessons)
        .where(eq(schema.trainingLessons.agent, "diez"))
        .orderBy(desc(schema.trainingLessons.id)).limit(200);
      const memories = await db.select({ id: schema.agentMemory.id })
        .from(schema.agentMemory)
        .where(eq(schema.agentMemory.agent, "diez"));
      const presets = await db.select().from(schema.placementPresets);
      const compositions = presets.filter((preset) =>
        preset.source.includes("Diez")
        && (preset.status === "confirmat" || preset.status === "corectat")).length;
      const lastCheck = lessons.find(
        (lesson) => lesson.kind === "verificare_ingrijire");
      const scoreMatch = lastCheck?.title.match(/(\d+)%/);
      const proposals = await db.select().from(schema.agentMemory)
        .where(eq(schema.agentMemory.agent, "administrator-cod"))
        .orderBy(desc(schema.agentMemory.updatedAt)).limit(60);
      const queued = proposals.filter((row) =>
        row.kind === "propunere_cod"
        && (row.source === "asteapta_acord" || row.source === "in_coada")).length;
      const agents = await db.select({ id: schema.trainingAgents.id })
        .from(schema.trainingAgents);
      const sources = await db.select({ id: schema.trainingSources.id })
        .from(schema.trainingSources);
      const theory = await theoryCounts(ctx);
      return {
        lessons: lessons.length,
        memories: memories.length,
        compositions,
        lastCareScore: scoreMatch ? Number(scoreMatch[1]) : null,
        codeProposalsQueued: queued,
        trainingAgents: agents.length,
        trainingSources: sources.length,
        theoryRules: theory.rules,
        recent: lessons.slice(0, 5).map((lesson) => ({
          title: lesson.title, kind: lesson.kind,
          createdAt: lesson.createdAt.toISOString(),
        })),
        libraries: [
          "Neanes (font, ancore GPOS, paletă, paginație, .byzx)",
          "Theoreticon Mega (corpus normativ căutabil)",
          "Ionașcu + Konstantinou (lecțiile subagenților)",
          "Cântări liturgice (vocabular Neanes)",
          "Codul Kratima însuși (exemple + patch-uri aprobate)",
          "10 limbaje: TypeScript, JavaScript, Python, Rust, Go, C++, C#, Java, SQL, Bash/PowerShell",
        ],
        autonomy: "Antrenare autonomă în spate: cicluri simultane la 30 de minute + antrenare de noapte a modelului local; Diez învață singur din librării și din corecțiile confirmate. Codul scris de Diez apare vizibil în chat ca model de creare (propunere cu diff, teste și scor), dar aplicarea rămâne cu acordul creatorului Stefan — nimic netestat în producție.",
      };
    },
  }),

  submitCodeExercise: defineAction({
    description: "Trimite răspunsul modelului local la un exercițiu de programare și îl evaluează măsurat (verificări deterministe), cu scor per limbaj în Dezvoltator.",
    request: z.object({
      languageId: z.string().trim().min(1).max(40),
      exerciseId: z.string().trim().min(1).max(60),
      answer: z.string().trim().min(1).max(8000),
    }),
    response: z.object({
      ok: z.boolean(), score: z.number().nullable(),
      passed: z.number(), total: z.number(), message: z.string(),
    }),
    async handler(ctx, args) {
      const result = scoreExercise(
        args.languageId, args.exerciseId, args.answer);
      if (!result) {
        return { ok: false, score: null, passed: 0, total: 0,
          message: "Exercițiul nu există în curriculum." };
      }
      const now = new Date();
      const db = ctx.db<typeof schema>();
      await db.insert(schema.agentMemory).values({
        agent: "programare-model-local",
        kind: "exercitiu_cod",
        title: `Exercițiu ${args.languageId}/${args.exerciseId}: ${result.score}%`,
        body: JSON.stringify({
          languageId: args.languageId, exerciseId: args.exerciseId,
          score: result.score, passed: result.passed,
          total: result.total, answer: args.answer.slice(0, 4000),
        }),
        source: "evaluare măsurată curriculum",
        // Același index unic (agent, hash): fiecare trimitere e o
        // înregistrare nouă în istoric, cu hash-ul ei unic — altfel
        // al doilea exercițiu evaluat cădea pe constrângere.
        hash: `exercitiu:${args.languageId}/${args.exerciseId}:${
          now.getTime()}-${Math.random().toString(36).slice(2, 10)}`,
        createdAt: now, updatedAt: now,
      });
      ctx.invalidateQueries();
      return {
        ok: true, score: result.score,
        passed: result.passed, total: result.total,
        message: `Evaluat măsurat: ${result.passed}/${result.total} verificări trecute (${result.score}%).`,
      };
    },
  }),
} satisfies ActionsModule;
