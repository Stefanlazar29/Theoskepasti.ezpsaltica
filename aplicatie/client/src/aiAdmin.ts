// Profilul de administrator al modelului AI în Kratima.
//
// Stefan rămâne stăpânul partiturii. Administratorul (modelul AI, în web
// Muse, pe calculator Qwen3-VL prin motorul inclus) primește capacități
// reale, dar mărginite de permisiuni simple, comutabile în
// Setări > Modelul AI:
//   - poate corecta partitura (așezarea semnelor, combinațiile interzise,
//     spațierea strânsă sub 0 mm, căsuțele — conform corpusului și corecțiilor
//     confirmate);
//   - poate corecta textul (silabe sub neume, ortografie greacă/română,
//     aliniere silabă–neumă, glosar + memorie de fraze);
//   - verifică martiriile strict, cu fidelitate față de Theoreticon Mega.
// Fiecare corecție aplicată se raportează în chat (ce, unde, de ce, cu
// citarea regulii și a paginii) și se anulează cu Undo. Ce e nesigur se
// propune, nu se aplică singur; corectarea unei martirii se aplică doar
// cu confirmarea lui Stefan. Niciodată inventat: încrederea mică din
// corpus = „de verificat psaltic”, diferențele Neanes/practică modernă
// se arată explicit.
import {
  corpusPlacementReport, placeAccordingToCorpus, type CorpusPreset,
} from "./corpusPlacement";
import {
  martyriaRootFor, martyriaScaleFor, type ModeVariant
} from "./modes";
import {
  INTERVAL, NEUME_GAP_STANDARD_MM, NOTE_GREEK, barlineLabel, baseNoteName,
  checkMartyriae, isKnownNoteName, modifierBlockReason, neumeName,
  noteLabelRo, noteStep, stepName, type ScoreElement,
  isRestNeume,
} from "./neumes";
import { verifyScoreTheory } from "./theoryVerify";
import { analysisReport, buildScoreAnalysis } from "./analysis";

export type AdminPermissions = {
  canCorrectScore: boolean;
  canCorrectText: boolean;
  strictMartyriae: boolean;
};

export const DEFAULT_ADMIN_PERMISSIONS: AdminPermissions = {
  canCorrectScore: true,
  canCorrectText: true,
  strictMartyriae: true,
};

const PERMISSIONS_KEY = "kratima-admin-permissions-v1";

export function loadAdminPermissions(): AdminPermissions {
  try {
    const raw = window.localStorage.getItem(PERMISSIONS_KEY);
    if (!raw) return { ...DEFAULT_ADMIN_PERMISSIONS };
    const parsed = JSON.parse(raw) as Partial<AdminPermissions>;
    return {
      canCorrectScore: parsed.canCorrectScore !== false,
      canCorrectText: parsed.canCorrectText !== false,
      strictMartyriae: parsed.strictMartyriae !== false,
    };
  } catch {
    return { ...DEFAULT_ADMIN_PERMISSIONS };
  }
}

export function saveAdminPermissions(permissions: AdminPermissions): void {
  try {
    window.localStorage.setItem(PERMISSIONS_KEY, JSON.stringify(permissions));
  } catch { /* stocarea locală poate fi oprită; permisiunile rămân în sesiune */ }
}

export function adminPermissionsSummary(permissions: AdminPermissions): string {
  return [
    `partitura: ${permissions.canCorrectScore ? "poate corecta" : "doar propune"}`,
    `textul: ${permissions.canCorrectText ? "poate corecta" : "doar propune"}`,
    `martiriile: ${permissions.strictMartyriae ? "verificare strictă Theoreticon" : "verificare obișnuită"}`,
  ].join(" · ");
}

// Textul profilului, același în web, în prompturile serverului și în
// copia locală Windows (acolo e rescris în JS-ul standalone).
export const ADMIN_PROFILE_TEXT =
  "Administrator partitură — fidel Theoreticon Mega. Stefan rămâne stăpân: "
  + "fiecare corecție aplicată se raportează în chat (ce, unde, de ce, cu "
  + "citarea regulii și a paginii) și se anulează cu Undo; ce e nesigur se "
  + "propune, nu se aplică singur; corectarea unei martirii se aplică doar "
  + "cu confirmarea lui Stefan.";

// ---- Profilul modelului: Administrator sau Student ----------------------
// Se setează din secțiunea de setări a chatului (rotița din antetul
// chatului), cu o apăsare, și se păstrează pe dispozitiv. Administratorul
// corectează (cu raport, citare și Undo; nesigurul doar propus).
// Studentul învață: nu aplică singur nicio corecție — verifică, explică
// pedagogic (cu figurinele din toolbar), întreabă, iar corecțiile lui
// Stefan intră în istoric ca lecții pentru evoluția automată.
export type ModelProfile = "administrator" | "student";

const PROFILE_KEY = "kratima-model-profile-v1";

export function loadModelProfile(): ModelProfile {
  try {
    return window.localStorage.getItem(PROFILE_KEY) === "student"
      ? "student" : "administrator";
  } catch {
    return "administrator";
  }
}

export function saveModelProfile(profile: ModelProfile): void {
  try {
    window.localStorage.setItem(PROFILE_KEY, profile);
  } catch { /* stocarea locală poate fi oprită; profilul rămâne în sesiune */ }
}

export function modelProfileLabel(profile: ModelProfile): string {
  return profile === "student" ? "Student" : "Administrator";
}

export const STUDENT_PROFILE_TEXT =
  "Student — învață de la Stefan, fidel Theoreticon Mega. Nu aplică singur "
  + "nicio corecție în partitură sau în text: verifică, explică pedagogic "
  + "ce ar schimba și de ce (cu citarea regulii și a paginii și cu "
  + "figurina potrivită din toolbar, când ajută), întreabă și așteaptă "
  + "confirmarea lui Stefan. Corecțiile, mutările și confirmările lui "
  + "Stefan se înregistrează în istoric ca lecții, din care evoluția "
  + "automată învață preseturile și profilul. Stefan rămâne stăpân.";

// Textul de profil trimis modelului la fiecare cerere din chat, cu
// permisiunile curente ale administratorului.
export function modelProfilePromptText(
  profile: ModelProfile,
  permissions: AdminPermissions,
): string {
  return profile === "student"
    ? `Profil curent: STUDENT. ${STUDENT_PROFILE_TEXT}`
    : `Profil curent: ADMINISTRATOR. ${ADMIN_PROFILE_TEXT} `
      + `Permisiuni curente: ${adminPermissionsSummary(permissions)}.`;
}

// ---- Martiriile, strict -------------------------------------------------

export type MartyriaProposal = {
  index: number;
  from: string;
  to: string;
  rootSign: string;
  scale: string;
  label: string;
};

export type MartyriaAudit = {
  report: string;
  badIndices: number[];
  proposals: MartyriaProposal[];
  total: number;
  okCount: number;
};

const MARTYRIA_CITATIONS = {
  initial: "TM-I-IB-102-1 · PDF 61 · §102 (martiria arată de unde se începe)",
  median: "TM-I-IB-103-1 · PDF 62 · §103 (martiria de mijloc verifică sunetul calculat)",
  cadence: "TM-121-188 · PDF 160 · §322 (la fiecare cadență, martiria sunetului de cadență)",
  start: "TM-I-E-44-1 · PDF 32 · tipărit 16 · §44",
};

function cadenceNotes(text: string): string[] {
  return text.split(/[ ,(/]/).map((part) => part.trim()).filter(Boolean)
    .filter((part) => ["Pa", "Vu", "Ga", "Di", "Ke", "Zo", "Ni"].includes(part));
}

function variantCitation(variant: ModeVariant): string {
  const first = variant.citations[0];
  return first
    ? `Theoreticon Mega ${first.rule} · PDF ${first.pdf} · ${first.para}`
    : "corpusul normativ Theoreticon Mega";
}

export function auditMartyriae(
  elements: ScoreElement[],
  variant: ModeVariant,
  strict: boolean,
): MartyriaAudit {
  const checks = checkMartyriae(elements);
  const modeKeyIndex = elements.findIndex((el) => el.type === "modekey");
  const modeKey = modeKeyIndex >= 0 ? elements[modeKeyIndex] : undefined;
  const lines: string[] = [
    `**Verificarea martiriilor** — ${variant.label}`
    + `${strict ? ", strict, după Theoreticon Mega" : " (verificarea strictă e oprită în Setări > Modelul AI)"}.`,
    `Ison ${variant.ison}, martirie inițială ${variant.initialNote} `
    + `(${NOTE_GREEK[variant.initialNote] ?? ""}), dominante ${variant.dominants.join(", ")}, `
    + `cadențe incomplete ${variant.cadences.incomplete}, complete ${variant.cadences.complete}, `
    + `finale ${variant.cadences.final} [${variantCitation(variant)}].`,
  ];
  if (variant.confidence !== "mare") {
    lines.push(
      `Încredere ${variant.confidence} în corpus pentru varianta aceasta — de verificat psaltic`
      + `${variant.verifyNote ? `: ${variant.verifyNote}` : "."}`);
  }

  const badIndices: number[] = [];
  const proposals: MartyriaProposal[] = [];
  let okCount = 0;

  if (!modeKey && checks.length === 0) {
    lines.push(
      "Nu există martirie inițială și nici martirii în partitură. Cartea cere o martirie "
      + `care să arate de unde se începe melodia [${MARTYRIA_CITATIONS.start}]. `
      + `Martiria inițială a ihosului e ${variant.initialNote} (${NOTE_GREEK[variant.initialNote] ?? ""}), `
      + "roșie — o pui alegând glasul în Setări sau din paletă. Nu am schimbat nimic.");
    return { report: lines.join("\n"), badIndices, proposals, total: 0, okCount };
  }

  if (modeKey) {
    const written = modeKey.note ?? variant.initialNote;
    const rootExpected = martyriaRootFor(variant, written);
    const issues: string[] = [];
    if (written !== variant.initialNote) {
      issues.push(
        `martiria inițială scrisă e ${written}, dar ihosul ${variant.label} începe pe `
        + `${variant.initialNote} — de verificat pe original (poate fi altă variantă de glas aleasă)`);
    }
    // Rădăcina/scala diferite de tabel nu sunt greșeli: practica și
    // modulațiile le schimbă voit. Nu se semnalează, nu se suprascriu.
    if (issues.length === 0) {
      okCount += 1;
      lines.push(
        `✓ Martiria inițială ${written} (${NOTE_GREEK[written] ?? ""}), roșie, cu rădăcina `
        + `${modeKey.rootSign ?? rootExpected} [${MARTYRIA_CITATIONS.initial}].`);
    } else {
      badIndices.push(modeKeyIndex);
      lines.push(`⚠ Martiria inițială (poziția ${modeKeyIndex + 1}): ${issues.join("; ")} `
        + `[${MARTYRIA_CITATIONS.initial}; ${variantCitation(variant)}].`);
    }
  }

  // Fthora activă în fraza dinaintea fiecărei martirii: schimbă scara,
  // deci socoteala intervalelor poate cădea altfel — se spune explicit.
  const fthoraBefore = new Map<number, string>();
  let activeFthora = "";
  elements.forEach((el, index) => {
    if (el.type === "note" && el.fthora) activeFthora = el.fthora;
    if (el.type === "martyria") {
      if (activeFthora) fthoraBefore.set(index, activeFthora);
      activeFthora = "";
    }
    if (el.type === "modekey") activeFthora = "";
  });

  const incomplete = cadenceNotes(variant.cadences.incomplete);
  const complete = cadenceNotes(variant.cadences.complete);
  const finalNotes = cadenceNotes(variant.cadences.final);

  checks.forEach((check, i) => {
    const el = elements[check.elementIndex];
    const notesAfter = elements.slice(check.elementIndex + 1)
      .filter((item) => item.type === "note").length;
    const isLast = i === checks.length - 1;
    const kind = isLast && notesAfter <= 2 ? "finală" : "mediană";
    const fthora = fthoraBefore.get(check.elementIndex);
    const rootExpected = martyriaRootFor(variant, check.written);
    const scaleExpected = martyriaScaleFor(variant);
    const writtenBase = baseNoteName(check.written);
    const cadenceRole = finalNotes.includes(writtenBase)
      ? "cadență finală a glasului"
      : complete.includes(writtenBase)
        ? "cadență completă a glasului"
        : incomplete.includes(writtenBase)
          ? "cadență incompletă a glasului"
          : variant.dominants.includes(writtenBase)
            ? "sunet dominant al glasului"
            : "";
    const issues: string[] = [];
    if (!check.ok) {
      // Martiria e citită din original; deriva e în fraza dinaintea ei.
      // Nu propun niciodată schimbarea martiriei după socoteală —
      // fraza se recitește pe original.
      issues.push(
        `scrisă ${noteLabelRo(check.written)} (${NOTE_GREEK[check.written] ?? ""}), dar fraza dinainte `
        + `cade calculat pe ${noteLabelRo(check.computed)} (${NOTE_GREEK[check.computed] ?? ""})`
        + `${check.phraseLyrics ? ` după «…${check.phraseLyrics}»` : ""}`
        + `${fthora ? `; în frază e fthora ${fthora}, care schimbă scara, deci socoteala e orientativă` : ""}`
        + " — de verificat fraza pe original, martiria nu se schimbă");
    }
    void strict; void rootExpected; void scaleExpected; void el;
    const citation = kind === "finală"
      ? `${MARTYRIA_CITATIONS.median}; ${MARTYRIA_CITATIONS.cadence}`
      : MARTYRIA_CITATIONS.median;
    if (issues.length === 0) {
      okCount += 1;
      lines.push(
        `✓ Martiria ${i + 1} (${kind}) ${noteLabelRo(check.written)} (${NOTE_GREEK[check.written] ?? ""}) — `
        + `intervalele cumulate cad corect${cadenceRole ? `, ${cadenceRole}` : ""}`
        + `${fthora ? `, cu fthora ${fthora} activă în frază` : ""} [${citation}].`);
    } else {
      badIndices.push(check.elementIndex);
      lines.push(
        `⚠ Martiria ${i + 1} (${kind}, poziția ${check.elementIndex + 1}): ${issues.join("; ")} `
        + `[${citation}; ${variantCitation(variant)}]. Semnalată galben în fereastra de sugestii.`);
    }
  });

  const total = checks.length + (modeKey ? 1 : 0);
  lines.push(
    `Rezumat: ${okCount} din ${total} martirii conforme`
    + `${badIndices.length > 0 ? `, ${badIndices.length} de verificat` : ""}.`);
  if (badIndices.length > 0) {
    lines.push(
      "Martiriile rămân cum sunt scrise — sunt citite din original. "
      + "Frazele dinaintea lor se recitesc pe original; o singură neumă "
      + "citită greșit deplasează toată fraza, iar fthorele schimbă scara.");
  }
  return { report: lines.join("\n"), badIndices, proposals, total, okCount };
}

export function applyMartyriaProposals(
  elements: ScoreElement[],
  proposals: MartyriaProposal[],
): ScoreElement[] {
  const byIndex = new Map(proposals.map((proposal) => [proposal.index, proposal]));
  return elements.map((el, index) => {
    const proposal = byIndex.get(index);
    if (!proposal || el.type !== "martyria") return el;
    return { ...el, note: proposal.to, rootSign: proposal.rootSign, scale: proposal.scale };
  });
}

// ---- Corecția partiturii ------------------------------------------------

export type ScoreCorrection = {
  elements: ScoreElement[];
  changed: number;
  gapChanged: boolean;
  report: string;
};

export function correctScoreAdmin(
  elements: ScoreElement[],
  options: {
    presets: CorpusPreset[];
    variant: ModeVariant;
    gapMm: number;
    corpusTitles: string[];
    strictMartyriae: boolean;
    // Student: doar raport pedagogic, fără aplicare.
    dryRun?: boolean;
  },
): ScoreCorrection {
  const result = placeAccordingToCorpus(elements, {
    presets: options.presets,
    variant: options.variant,
  });
  const gapChanged = options.gapMm !== NEUME_GAP_STANDARD_MM;
  const placementReport = corpusPlacementReport(result, {
    corpusTitles: options.corpusTitles,
    gapMmBefore: options.gapMm,
    dryRun: options.dryRun,
  });
  // Ce rămâne după corecție se clasifică cinstit: erorile de regulă
  // obligatorie care nu s-au putut corecta automat, recomandările
  // (avertismente/sugestii) rămân propuse, iar diferențele față de
  // practica Neanes/modernă se arată explicit, nu se ascund.
  const findings = verifyScoreTheory(result.elements);
  const errors = findings.filter((finding) => finding.severity === "eroare");
  const recommendations = findings.filter((finding) => finding.severity !== "eroare");
  const audit = auditMartyriae(result.elements, options.variant, options.strictMartyriae);

  const lines: string[] = [
    options.dryRun
      ? "**Verificarea partiturii** — student, fidel Theoreticon Mega. Învăț de la tine: îți arăt ce aș corecta și de ce, dar nu aplic nimic fără confirmarea ta."
      : "**Corecția partiturii** — administrator, fidel Theoreticon Mega.",
    placementReport,
  ];
  if (errors.length > 0) {
    lines.push("Reguli obligatorii încălcate, necorectate automat (judecata psaltului decide):");
    for (const finding of errors.slice(0, 8)) {
      lines.push(`• ${finding.message} [${finding.citation}]`);
    }
  }
  if (recommendations.length > 0) {
    lines.push("Recomandări rămase propuse, neaplicate:");
    for (const finding of recommendations.slice(0, 8)) {
      const neanesDiff = /modern|Neanes/i.test(finding.message)
        ? " (diferență carte / practică Neanes-modernă, arătată explicit)"
        : "";
      lines.push(`• ${finding.message}${neanesDiff} [${finding.citation}]`);
    }
  }
  lines.push(
    `Martiriile (verificate strict, fără modificare): ${audit.okCount} din ${audit.total} conforme`
    + `${audit.badIndices.length > 0
      ? `; ${audit.badIndices.length} de verificat — apasă „Verifică martiriile” pentru raportul complet și corecția propusă`
      : ""}.`);
  if ((result.changes.length > 0 || gapChanged) && !options.dryRun) {
    lines.push("Corecția a intrat în istoric și se anulează cu Undo.");
  }
  return {
    elements: result.elements,
    changed: result.changes.length,
    gapChanged,
    report: lines.join("\n"),
  };
}

// ---- Corecția textului --------------------------------------------------

export type TextChange = {
  index: number;
  label: string;
  before: string;
  after: string;
  reason: string;
  source: string;
};

export type TextCorrection = {
  elements: ScoreElement[];
  changes: TextChange[];
  proposals: string[];
  report: string;
};

const ROMANIAN_CEDILLA: Record<string, string> = {
  "ş": "ș", "ţ": "ț", "Ş": "Ș", "Ţ": "Ț",
};

function fixRomanian(text: string): string {
  return text.replace(/[şţŞŢ]/g, (ch) => ROMANIAN_CEDILLA[ch] ?? ch);
}

// Sigma final în text întreg (cuvinte complete): σ la sfârșit de cuvânt
// devine ς, ς în mijloc de cuvânt devine σ. Ortografie greacă sigură.
function fixGreekSigmaWords(text: string): string {
  return text
    .replace(/σ(?=[\s.,;:·!?)\]]|$)/g, "ς")
    .replace(/ς(?=[\p{L}])/gu, "σ");
}

function normalizeTextContent(text: string): string {
  return fixGreekSigmaWords(fixRomanian(text.normalize("NFC")))
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:·!?])/g, "$1")
    .trim();
}

function stripAccents(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function correctTextAdmin(
  elements: ScoreElement[],
  options: {
    glossary: Array<{ greek: string; romanian: string; source: string }>;
    phrases: Array<{ greek: string; romanian: string; source: string }>;
    dryRun?: boolean;
  },
): TextCorrection {
  const changes: TextChange[] = [];
  const proposals: string[] = [];

  // Unde se termină fraza pentru fiecare neumă (bară/martirie/text):
  // pentru cratima rămasă fără silabă următoare și sigma de sfârșit.
  const laterLyricsInPhrase = elements.map((_, index) => {
    for (let i = index + 1; i < elements.length; i += 1) {
      const el = elements[i];
      if (!el) break;
      // Stavrosul/respirația e suflu, nu sfârșit de cuvânt: cratima
      // privește peste el la silaba următoare (μεγα-λύνομεν).
      if (el.type === "barline" || el.type === "martyria"
        || el.type === "modekey" || el.type === "text") return false;
      if (el.type === "note" && el.lyrics?.trim()) return true;
    }
    return false;
  });
  const phraseEndAfter = elements.map((_, index) => {
    const next = elements[index + 1];
    return !next || next.type === "barline" || next.type === "martyria"
      || next.type === "modekey" || next.type === "text"
      || next.type === "pagebreak" || isRestNeume(next);
  });

  let seenSyllableInPhrase = false;
  let notesWithoutSyllableAtStart = 0;

  const corrected = elements.map((original, index) => {
    const el = { ...original };
    const reasons: Array<{ reason: string; source: string }> = [];
    const addReason = (reason: string, source: string) => {
      if (!reasons.some((item) => item.reason === reason)) {
        reasons.push({ reason, source });
      }
    };

    if (el.type === "barline" || el.type === "martyria"
      || el.type === "modekey" || el.type === "text"
      || isRestNeume(el)) {
      // Stavrosul/respirația separată închide fraza; nu primește silabă
      // și nu e melismă.
      seenSyllableInPhrase = false;
    }

    if ((el.type === "text" || el.type === "dropcap") && el.content) {
      const fixed = normalizeTextContent(el.content);
      if (fixed !== el.content) {
        addReason(
          "ortografia textului a fost curățată (diacritice românești cu virgulă, "
          + "sigma final grecesc, spații)",
          "ortografie greacă/română",
        );
        el.content = fixed;
      }
    }

    if (el.type === "note" && isRestNeume(el)) {
      if (el.lyrics || el.melisma || el.hyphen) {
        addReason(
          "pauza separată (stavros/respirație) nu poartă silabă, melismă sau cratimă",
          "arhitectura de analiză",
        );
        el.lyrics = undefined;
        el.melisma = undefined;
        el.hyphen = undefined;
      }
    } else if (el.type === "note") {
      let lyrics = (el.lyrics ?? "").normalize("NFC");
      const romanianFixed = fixRomanian(lyrics);
      if (romanianFixed !== lyrics) {
        addReason("ș/ț cu sedilă au devenit ș/ț cu virgulă", "ortografie română");
        lyrics = romanianFixed;
      }
      const trimmed = lyrics.replace(/\s+/g, " ").trim();
      if (trimmed !== lyrics) {
        addReason("spațiile din jurul silabei au fost curățate", "aliniere silabă–neumă");
        lyrics = trimmed;
      }
      if (/^[‾_–—-]+$/.test(lyrics)) {
        addReason(
          "semnul de melismă scris ca text a devenit melismă adevărată sub neumă",
          "aliniere silabă–neumă",
        );
        lyrics = "";
        el.melisma = true;
      }
      if (lyrics.endsWith("-") && lyrics.length > 1) {
        addReason(
          "cratima din text a devenit cratimă de despărțire în silabe",
          "aliniere silabă–neumă",
        );
        lyrics = lyrics.slice(0, -1);
        el.hyphen = true;
      }
      if (lyrics.includes(" ")) {
        proposals.push(
          `poziția ${index + 1}: silaba «${lyrics}» conține un spațiu (două cuvinte pe o neumă) `
          + "— de împărțit pe neume sau de diortosit pe frază, nu am schimbat-o singur");
      }
      // Sigma: ς în mijloc de cuvânt (cratima arată că cuvântul continuă)
      // e sigur greșit; σ la sfârșit de frază e sigur sigma final.
      if (el.hyphen && lyrics.endsWith("ς")) {
        addReason("ς în mijloc de cuvânt a devenit σ", "ortografie greacă");
        lyrics = `${lyrics.slice(0, -1)}σ`;
      } else if (!el.hyphen && lyrics.endsWith("σ") && phraseEndAfter[index]) {
        addReason("σ la sfârșit de frază a devenit ς (sigma final)", "ortografie greacă");
        lyrics = `${lyrics.slice(0, -1)}ς`;
      }
      if (lyrics) {
        seenSyllableInPhrase = true;
        if (el.melisma) {
          addReason(
            "neuma are silabă, deci nu mai e marcată melismă",
            "aliniere silabă–neumă",
          );
          el.melisma = undefined;
        }
        if (el.hyphen && !laterLyricsInPhrase[index]) {
          addReason(
            "cratima a fost scoasă: nu urmează altă silabă în frază, cuvântul s-a încheiat",
            "aliniere silabă–neumă",
          );
          el.hyphen = undefined;
        }
      } else if (seenSyllableInPhrase && !el.melisma) {
        addReason(
          "neuma fără silabă nouă, după silaba frazei, a fost marcată melismă",
          "aliniere silabă–neumă",
        );
        el.melisma = true;
      } else if (!seenSyllableInPhrase && !el.melisma) {
        notesWithoutSyllableAtStart += 1;
      }
      el.lyrics = lyrics || undefined;
    }

    if (JSON.stringify(el) !== JSON.stringify(original)) {
      const before = original.type === "note"
        ? `«${original.lyrics ?? ""}»${original.melisma ? " (melismă)" : ""}${original.hyphen ? " (cratimă)" : ""}`
        : `«${original.content ?? ""}»`;
      const after = el.type === "note"
        ? `«${el.lyrics ?? ""}»${el.melisma ? " (melismă)" : ""}${el.hyphen ? " (cratimă)" : ""}`
        : `«${el.content ?? ""}»`;
      for (const { reason, source } of reasons) {
        changes.push({
          index,
          label: el.type === "note" ? `neuma de la poziția ${index + 1}` : `textul de la poziția ${index + 1}`,
          before, after, reason, source,
        });
      }
    }
    return el;
  });

  if (notesWithoutSyllableAtStart > 0) {
    proposals.push(
      `${notesWithoutSyllableAtStart} ${notesWithoutSyllableAtStart === 1 ? "neumă fără silabă" : "neume fără silabă"} `
      + "la începutul frazei — de verificat psaltic dacă lipsește silaba sau e melismă de pornire");
  }

  // Glosarul și memoria de fraze: ce se recunoaște în text se propune cu
  // sursa, pentru diortosire — nu se rescrie textul singur din ele.
  const reconstructed = elements
    .filter((el) => el.type === "note" && el.lyrics)
    .map((el) => `${el.lyrics}${el.hyphen ? "" : " "}`)
    .join("")
    .replace(/\s+/g, " ")
    .trim();
  const plainText = stripAccents(reconstructed);
  if (plainText) {
    const phraseHits = options.phrases.filter((phrase) => {
      const greek = stripAccents(phrase.greek).replace(/[.,;:·!?]/g, "").trim();
      return greek.length >= 12 && plainText.includes(greek.slice(0, 60));
    }).slice(0, 3);
    for (const phrase of phraseHits) {
      proposals.push(
        `fraza e în memoria de fraze: «${phrase.greek}» = «${phrase.romanian}» `
        + `[${phrase.source || "memoria de fraze"}] — selectează fraza și apasă `
        + "„Diortosește fraza” ca s-o aliniez pe neume, spre confirmarea ta");
    }
    const glossaryHits = options.glossary.filter((entry) => {
      const greek = stripAccents(entry.greek).replace(/[()]/g, "").trim();
      return greek.length >= 5 && plainText.includes(greek);
    }).slice(0, 5);
    for (const entry of glossaryHits) {
      proposals.push(
        `termen din glosar recunoscut în text: ${entry.greek} = ${entry.romanian} `
        + `[${entry.source || "glosarul tău"}]`);
    }
  }

  const lines: string[] = [options.dryRun
    ? "**Verificarea textului** — student, cu glosarul și memoria de fraze. Îți arăt ce aș corecta, dar nu aplic nimic fără confirmarea ta."
    : "**Corecția textului** — administrator, cu glosarul și memoria de fraze."];
  if (changes.length === 0) {
    lines.push(
      "Am verificat silabele de sub neume, ortografia greacă/română și alinierea "
      + "silabă–neumă: nu am găsit nimic de corectat sigur, nu am schimbat nimic.");
  } else {
    const groups = new Map<string, { count: number; examples: string[] }>();
    for (const change of changes) {
      const key = `${change.reason} [${change.source}]`;
      const group = groups.get(key) ?? { count: 0, examples: [] };
      group.count += 1;
      if (group.examples.length < 3) {
        group.examples.push(`${change.label}: ${change.before} → ${change.after}`);
      }
      groups.set(key, group);
    }
    lines.push(options.dryRun
      ? `Aș aplica ${changes.length} ${changes.length === 1 ? "corecție" : "corecții"} de text:`
      : `Am aplicat ${changes.length} ${changes.length === 1 ? "corecție" : "corecții"} de text:`);
    for (const [key, group] of groups) {
      lines.push(`• ${group.count}× ${key} — ex. ${group.examples.join(", ")}.`);
    }
    lines.push(options.dryRun
      ? "Nu am aplicat nimic: sunt student. Apasă „Aplică totuși” dacă ești de acord, sau comută pe Administrator din rotița chatului."
      : "Corecția a intrat în istoric și se anulează cu Undo.");
  }
  if (proposals.length > 0) {
    lines.push("Propuse, neaplicate (decizia e a ta):");
    for (const proposal of proposals.slice(0, 8)) lines.push(`• ${proposal}`);
  }
  return { elements: corrected, changes, proposals, report: lines.join("\n") };
}

// ---- Sugestii de analiză + selectarea greșelilor ------------------------
//
// Sugestiile se nasc din partitura deschisă și din selecție (câte
// martirii, câte fthore, ce semne temporale, dacă e frază selectată),
// ca pastile apăsabile în chat. Apăsarea rulează analiza determinist în
// cod, cu progres % pe etape și raport scurt cu citări — modelul doar
// explică mai departe, la cerere. „Greșeli” adună toate elementele cu
// probleme (combinații interzise, martirii neconforme, silabe
// nealiniate, așezare neconformă, neume nesigure), încadrate roșu, cu
// navigare Următoarea/Anterioara și explicația în chat.

export type AnalysisId =
  | "structura" | "martirii" | "cadenta" | "glas-fthore" | "temporale"
  | "text" | "corpus" | "greseli";

export type AnalysisSuggestion = {
  id: AnalysisId;
  label: string;
  hint: string;
  stages: [string, string, string];
};

export type AnalysisAgentId =
  | "structura" | "martirii" | "asezare" | "text" | "cadente" | "corpus"
  | "sintaxa";

export type ScoreIssue = {
  index: number;
  label: string;
  severity: "eroare" | "avertisment" | "sugestie";
  messages: string[];
  // Subagentul responsabil de verificare (împărțirea sarcinilor din chat).
  agent: AnalysisAgentId;
  // Sugestiile din raportul Axion Stanitsas (24, numerotate): id stabil,
  // fraza selectabilă, propunerea și încrederea din raport, plus
  // acțiunea sigură la „Aplică” (confirmarea lui Stefan, cu Undo).
  id?: string;
  source?: "raport-axion";
  reportNo?: number;
  rangeStart?: number;
  rangeEnd?: number;
  proposal?: string;
  confidence?: string;
  // Se poate corecta automat, cu schimbare reală în partitură.
  // Fals = doar „de verificat pe original”, fără buton Corectează.
  fixable?: boolean;
  reportFix?: {
    kind: "mark-uncertain" | "patch" | "insert-martyria" | "settings"
      | "record";
    indices?: number[];
    patches?: Array<{ index: number; patch: Partial<ScoreElement> }>;
    insertNote?: string;
    beforeLabel: string;
    afterLabel: string;
  };
};

// Subagenții de analiză, vizibili în chat cu împărțirea sarcinilor:
// fiecare verifică partea lui, în paralel, determinist în cod; modelul
// doar explică mai departe, la cerere.
export const ANALYSIS_AGENTS: Array<{
  id: AnalysisAgentId; name: string; task: string;
}> = [
  { id: "structura", name: "Structură/fraze", task: "nodurile de analiză: sunete, pauze (stavros separat), fraze și cadențe" },
  { id: "martirii", name: "Martirii", task: "martiriile față de ihosul glasului" },
  { id: "asezare", name: "Așezare/semne", task: "combinații interzise și partea semnelor" },
  { id: "text", name: "Text/silabe", task: "alinierea silabă–neumă și ortografia" },
  { id: "cadente", name: "Cadențe/glas", task: "cadențele frazelor și glasul" },
  { id: "corpus", name: "Corpus/diortosire", task: "așezarea față de corpus și diortosire" },
  { id: "sintaxa", name: "Sintaxă neumatică", task: "formule melodice, succesiuni de neume și legătura silabă–neumă din cântările liturgice; sugerează la scriere, fără să scrie singur" },
];

function issueLabel(el: ScoreElement | undefined, index: number): string {
  if (!el) return `poziția ${index + 1}`;
  if (el.type === "note") {
    return `${neumeName(el.q)}${el.lyrics ? ` «${el.lyrics}»` : ""} (poziția ${index + 1})`;
  }
  if (el.type === "martyria") return `Fraza dinaintea martiriei ${el.note ?? "Pa"} (poziția ${index + 1})`;
  if (el.type === "modekey") return `martiria inițială (poziția ${index + 1})`;
  return `${el.type} (poziția ${index + 1})`;
}

// Toate problemele partiturii, câte una pe element, cu mesajele adunate
// din toate verificările: reguli Theoreticon, martirii stricte,
// combinații interzise (Neanes), aliniere silabă–neumă și așezare
// conform corpusului. Nimic nu se schimbă aici — doar se arată.
export function findScoreIssues(
  elements: ScoreElement[],
  options: {
    variant: ModeVariant;
    strictMartyriae: boolean;
    presets: CorpusPreset[];
    glossary: Array<{ greek: string; romanian: string; source: string }>;
    phrases: Array<{ greek: string; romanian: string; source: string }>;
  },
): ScoreIssue[] {
  const byIndex = new Map<number, ScoreIssue>();
  const add = (
    index: number,
    severity: ScoreIssue["severity"],
    message: string,
    agent: AnalysisAgentId = "asezare",
  ) => {
    const existing = byIndex.get(index);
    if (existing) {
      if (!existing.messages.includes(message)) existing.messages.push(message);
      const order = { eroare: 0, avertisment: 1, sugestie: 2 } as const;
      if (order[severity] < order[existing.severity]) existing.severity = severity;
      if (agent === "martirii") existing.agent = "martirii";
      return;
    }
    byIndex.set(index, {
      index, label: issueLabel(elements[index], index), severity,
      messages: [message], agent,
    });
  };

  // 1) Regulile normative Theoreticon Mega (combinații interzise,
  // succesiuni, martirii față de intervale, gorgon dedesubt, nesigure).
  for (const finding of verifyScoreTheory(elements)) {
    if (finding.elementIndex === null) continue;
    // Sugestiile mărunte (apostrof dublu, diesis+yfesis) nu sunt
    // „greșeli” de selectat; rămân în raportul de corectare.
    if (finding.severity === "sugestie"
      && !/nesigur|gorgon/i.test(finding.message)) continue;
    // Kentemata independentă e normală în Neanes — nu e „semn singur”
    // de semnalat ca greșeală (raport Axion, sugestia 15).
    if (/kentemata singură/i.test(finding.message)) continue;
    // Martiriile și nesigurele au intrarea lor mai jos, cu explicația
    // bună — nu le dublăm din verificarea teoretică.
    if (/^Martiria scrisă/i.test(finding.message)) continue;
    if (/nesigur/i.test(finding.message)) continue;
    // Succesiuni pe care cartea le oprește, dar practica modernă le
    // folosește des (kentemata după petasti, ipodroe după kentemata):
    // semnalări false cunoscute — nu intră în lista de greșeli.
    // Rămân în analiza „Semnele temporale”, pentru cine o cere.
    if (/după petasti|după kentemata/i.test(finding.message)) continue;
    add(finding.elementIndex, finding.severity,
      `${finding.message} [${finding.citation}]`,
      /martiri/i.test(finding.message) ? "martirii"
        : /nesigur/i.test(finding.message) ? "text" : "asezare");
  }

  // 2) Martiriile: fraza dinainte nu cade pe martiria scrisă.
  // Martiria rămâne; fraza se verifică pe original.
  const audit = auditMartyriae(elements, options.variant, options.strictMartyriae);
  const checkByIndex = new Map(
    checkMartyriae(elements).map((check) => [check.elementIndex, check]));
  for (const index of audit.badIndices) {
    const check = checkByIndex.get(index);
    add(index, "avertisment",
      check
        ? `Fraza cade calculat pe ${check.computed}, dar martiria scrisă e ${check.written}. `
          + "Martiria e din original — recitește fraza dinaintea ei pe original "
          + "[TM-I-IB-103-1 · PDF 62 · §103]."
        : "Martiria inițială nu e a glasului ales — de verificat pe original "
          + "[TM-I-IB-102-1 · PDF 61 · §102].",
      "martirii");
  }

  // 3) Combinații interzise semn–neumă (listele Neanes), pe fiecare semn
  // ajutător prezent.
  const uncertainIndices: number[] = [];
  elements.forEach((el, index) => {
    if (el.type !== "note") return;
    const checks: Array<[string, string | undefined]> = [
      ["gorgon", el.gorgon], ["time", el.time], ["vocal", el.vocal],
    ];
    for (const [kind, value] of checks) {
      if (!value) continue;
      const blocked = modifierBlockReason(el.q, kind, value);
      if (blocked) add(index, "eroare", `Combinație interzisă: ${blocked}`);
    }
    if (el.vareia) {
      const blocked = modifierBlockReason(el.q, "flag", "vareia");
      if (blocked) add(index, "eroare", `Combinație interzisă: ${blocked}`);
    }
    // Nesigurele se strâng mai jos într-o singură intrare: câte una
    // per neumă ar umfla lista cu zeci de rânduri identice.
    if (el.uncertain) uncertainIndices.push(index);
    // Stavrosul/respirația sunt neume separate (Cross/Breath, ca în
    // Neanes): forma atașată e veche și se separă la încărcare.
    if (el.stavros || el.breath) {
      add(index, "sugestie",
        `${el.stavros ? "Stavrosul" : "Respirația"} e atașat${el.stavros ? "" : "ă"} neumei dinainte; `
        + "în arhitectura de analiză e neumă separată (nod de pauză), cu căsuța ei.",
        "structura");
    }
    if ((el.q === "Cross" || el.q === "Breath")
      && (el.lyrics || el.gorgon || el.time || el.vocal || el.fthora)) {
      add(index, "avertisment",
        "Stavrosul/respirația e neumă separată de pauză: nu poartă silabă "
        + "și nici semne ajutătoare.",
        "structura");
    }
  });

  if (uncertainIndices.length > 0) {
    const first = uncertainIndices[0] ?? 0;
    add(first, "sugestie",
      `${uncertainIndices.length} ${uncertainIndices.length === 1 ? "neumă marcată nesigură" : "neume marcate nesigure"} la transcriere — verifică-le pe imaginea originală, pe rând, din partitură (sunt încadrate portocaliu). Nu le confirm singur [transcriere AI — de verificat psaltic].`,
      "text");
    const entry = byIndex.get(first);
    if (entry && uncertainIndices.length > 1) {
      entry.label = `${uncertainIndices.length} neume marcate nesigure la transcriere`;
    }
  }

  // 4) Silabe nealiniate / ortografie (verificare uscată, fără aplicare).
  const text = correctTextAdmin(elements, {
    glossary: options.glossary, phrases: options.phrases, dryRun: true,
  });
  for (const change of text.changes) {
    add(change.index, "avertisment",
      `Silabă de aliniat: ${change.before} → ${change.after} — ${change.reason} [${change.source}].`,
      "text");
  }

  // 5) Așezare neconformă corpusului (partea semnelor, preseturi).
  const placed = placeAccordingToCorpus(elements, {
    presets: options.presets, variant: options.variant,
  });
  for (const change of placed.changes) {
    // Rădăcina/scala martiriilor e metadată, nu greșeală de arătat.
    const changedEl = elements[change.index];
    if (changedEl?.type === "martyria" || changedEl?.type === "modekey") continue;
    for (const reason of change.reasons) {
      add(change.index, "avertisment",
        `Așezare neconformă: ${reason.text} [${reason.source}].`, "corpus");
    }
  }

  // 6) Cadențe: frază încheiată cu bară, fără martirie la capăt —
  // cartea cere martiria sunetului de cadență la fiecare cadență.
  for (const phrase of phraseCadences(elements)) {
    const endEl = elements[phrase.end];
    if (phrase.martyria || endEl?.type !== "barline") continue;
    if (phrase.end - phrase.start < 4) continue;
    add(phrase.end, "sugestie",
      `Fraza «${phrase.lyrics.slice(0, 40)}» cade pe ${noteLabelRo(phrase.finalNote)} `
      + `(${cadenceRole(options.variant, phrase.finalNote)}), dar nu are `
      + "martirie la capăt. Propun martiria "
      + `${noteLabelRo(phrase.finalNote)} după bară [TM-121-188 · PDF 160 · §322].`,
      "cadente");
  }

  const order = { eroare: 0, avertisment: 1, sugestie: 2 } as const;
  return [...byIndex.values()].sort((a, b) =>
    order[a.severity] - order[b.severity] || a.index - b.index);
}

export function issueExplanation(
  issue: ScoreIssue,
  position: number,
  total: number,
  profile: ModelProfile,
): string {
  return `**Greșeala ${position} din ${total}** — ${issue.label}`
    + ` (${issue.severity}).\n`
    + issue.messages.map((message) => `• ${message}`).join("\n")
    + (profile === "student"
      ? "\nSunt student: ți-o arăt și te întreb — o corectăm? Apasă „Arată-mi corecția propusă” și ți-o explic înainte să aplicăm ceva."
      : "\nCa administrator îți propun corecția: apasă „Corectează greșelile” și o aplic cu raport și Undo; martiriile se corectează doar cu confirmarea ta.");
}

// Sugestiile de analiză, generate din partitura deschisă și selecție:
// etichetele poartă cifrele reale ale partiturii (martirii, fthore,
// semne temporale, greșeli), ca Stefan să vadă din prima ce merită
// analizat acum.
export function buildAnalysisSuggestions(
  elements: ScoreElement[],
  options: {
    variant: ModeVariant;
    selectionCount: number;
    selectionLyrics: string;
    issueCount: number;
    corpusCount: number;
  },
): AnalysisSuggestion[] {
  const notes = elements.filter((el) => el.type === "note");
  const martyriae = elements.filter(
    (el) => el.type === "martyria" || el.type === "modekey").length;
  const fthore = notes.filter((el) => el.fthora).length;
  const gorgons = notes.filter((el) => el.gorgon).length;
  const klasmas = notes.filter((el) => el.time).length;
  const syllables = notes.filter((el) => el.lyrics?.trim()).length;
  const uncertain = notes.filter((el) => el.uncertain).length;
  const suggestions: AnalysisSuggestion[] = [
    {
      id: "greseli",
      label: options.issueCount > 0
        ? `Greșeli (${options.issueCount})` : "Greșeli — verifică",
      hint: "Selectează pe rând toate elementele cu probleme, încadrate roșu, cu explicația în chat",
      stages: ["Adun problemele din toate verificările", "Le încadrez roșu în partitură", "Ți le arăt pe rând"],
    },
    {
      id: "structura",
      label: `Analiza structurii (${buildScoreAnalysis(elements).phrases.length} fraze)`,
      hint: "Nodurile de analiză: sunete, pauze (stavros separat), fraze cu cadențe și durate",
      stages: ["Transform elementele în noduri", "Tai frazele la pauze și martirii", "Raportez cadențele"],
    },
    {
      id: "martirii",
      label: `Analizează martiriile (${martyriae} martirii)`,
      hint: "Fiecare martirie față de ihosul ei din Theoreticon, cu corecția propusă",
      stages: ["Calculez sunetele din intervale", "Compar cu ihosul din Theoreticon", "Raportez fiecare martirie"],
    },
    {
      id: "cadenta",
      label: options.selectionCount > 0
        ? "Cadența frazei selectate" : "Analizează cadențele",
      hint: "Unde cad frazele față de cadențele incomplete/complete/finale ale glasului",
      stages: ["Împart partitura în fraze", "Calculez sunetul de cadență al fiecăreia", "Compar cu cadențele glasului"],
    },
    {
      id: "glas-fthore",
      label: fthore > 0
        ? `Glasul și fthorele (${fthore} fthore)` : "Glasul și fthorele",
      hint: `${options.variant.label}: ison, dominante, scară și unde schimbă fthora genul`,
      stages: ["Citesc glasul partiturii", "Urmăresc fthorele și isonul", "Raportez cu citări"],
    },
    {
      id: "temporale",
      label: `Semnele temporale (gorgon ${gorgons} · klasma ${klasmas})`,
      hint: "Gorgon, klasma, apli, argon: combinații interzise și așezarea sus/jos",
      stages: ["Număr semnele temporale", "Verific combinațiile și părțile", "Raportez cu citări"],
    },
    {
      id: "text",
      label: uncertain > 0
        ? `Textul și silabele (${syllables} silabe, ${uncertain} nesigure)`
        : `Textul și silabele (${syllables} silabe)`,
      hint: "Alinierea silabă–neumă, ortografia și melismele, cu glosarul",
      stages: ["Verific silabele și ortografia", "Compar cu glosarul și frazele", "Raportez ce e de aliniat"],
    },
    {
      id: "corpus",
      label: options.corpusCount > 0
        ? `Comparație cu corpusul (${options.corpusCount} surse)`
        : "Comparație cu corpusul",
      hint: "Fiecare căsuță față de partiturile-model și Theoreticon, fără să schimb nimic",
      stages: ["Compar fiecare căsuță cu corpusul", "Adun diferențele", "Raportez cu citări"],
    },
  ];
  return suggestions;
}

// Frazele partiturii (între martirii/bare), cu sunetul calculat la
// capătul fiecăreia — baza analizei de cadență.
function phraseCadences(elements: ScoreElement[]): Array<{
  start: number; end: number; lyrics: string; finalNote: string;
  martyria?: string;
}> {
  const phrases: Array<{
    start: number; end: number; lyrics: string; finalNote: string;
    martyria?: string;
  }> = [];
  let step = 0;
  let start = 0;
  let lyrics = "";
  let lastNoteIndex = -1;
  const close = (end: number, martyria?: string) => {
    if (lastNoteIndex >= start) {
      phrases.push({
        start, end, lyrics: lyrics.trim(), finalNote: stepName(step), martyria,
      });
    }
    start = end + 1;
    lyrics = "";
    lastNoteIndex = -1;
  };
  elements.forEach((el, index) => {
    if (el.type === "modekey") {
      if (isKnownNoteName(el.note)) step = noteStep(el.note);
      start = index + 1;
      lyrics = "";
    } else if (el.type === "note") {
      step += INTERVAL[el.q ?? ""] ?? 0;
      if (el.lyrics) lyrics += el.lyrics + (el.hyphen ? "" : " ");
      lastNoteIndex = index;
    } else if (el.type === "martyria") {
      close(index, el.note ?? "Pa");
      if (isKnownNoteName(el.note)) {
        step = noteStep(el.note);
        if (el.martyriaNeume) step += INTERVAL[el.martyriaNeume] ?? 0;
      }
    } else if (el.type === "barline") {
      close(index);
    }
  });
  close(elements.length - 1);
  return phrases;
}

function cadenceRole(variant: ModeVariant, note: string): string {
  // Rolul de cadență e pe clasa sunetului: Zo înalt e tot cadență Zo,
  // Ni înalt tot Ni; octava rămâne în raportare.
  const base = baseNoteName(note);
  if (cadenceNotes(variant.cadences.final).includes(base)) return "cadență finală";
  if (cadenceNotes(variant.cadences.complete).includes(base)) return "cadență completă";
  if (cadenceNotes(variant.cadences.incomplete).includes(base)) return "cadență incompletă";
  if (variant.dominants.includes(base)) return "sunet dominant";
  return "în afara cadențelor glasului — de verificat psaltic";
}

// Rulează o analiză sugerată, determinist, și întoarce raportul scurt
// cu citări pentru chat. Nu schimbă partitura niciodată.
export function runAnalysis(
  id: AnalysisId,
  elements: ScoreElement[],
  options: {
    variant: ModeVariant;
    strictMartyriae: boolean;
    presets: CorpusPreset[];
    corpusTitles: string[];
    glossary: Array<{ greek: string; romanian: string; source: string }>;
    phrases: Array<{ greek: string; romanian: string; source: string }>;
    gapMm: number;
    selection: { start: number; end: number } | null;
    profile: ModelProfile;
  },
): string {
  const variant = options.variant;
  const citation = variantCitation(variant);
  if (id === "structura") {
    return analysisReport(elements, variant);
  }
  if (id === "martirii") {
    return auditMartyriae(elements, variant, options.strictMartyriae).report;
  }
  if (id === "cadenta") {
    const phrases = phraseCadences(elements);
    const lines = [
      `**Analiza cadențelor** — ${variant.label}. Cadențe incomplete `
      + `${variant.cadences.incomplete}, complete ${variant.cadences.complete}, `
      + `finale ${variant.cadences.final}; dominante ${variant.dominants.join(", ")} `
      + `[${citation}; TM-121-188 · PDF 160 · §322].`,
    ];
    if (phrases.length === 0) {
      lines.push("Nu am găsit fraze cu neume în partitură.");
      return lines.join("\n");
    }
    const selection = options.selection;
    const shown = selection
      ? phrases.filter((phrase) =>
          phrase.end >= Math.min(selection.start, selection.end)
          && phrase.start <= Math.max(selection.start, selection.end))
      : phrases;
    const list = shown.length > 0 ? shown : phrases;
    if (selection && shown.length > 0) {
      lines.push(`Fraza selectată (${list.length} ${list.length === 1 ? "fraza" : "fraze"}):`);
    }
    for (const phrase of list.slice(0, 14)) {
      lines.push(
        `• «${phrase.lyrics.slice(0, 60) || "…"}» cade pe ${noteLabelRo(phrase.finalNote)} `
        + `(${NOTE_GREEK[phrase.finalNote] ?? ""}) — ${cadenceRole(variant, phrase.finalNote)}`
        + `${phrase.martyria ? `; martiria scrisă: ${phrase.martyria}` : "; fără martirie la capăt"}.`);
    }
    if (list.length > 14) lines.push(`… și încă ${list.length - 14} fraze.`);
    const last = phrases[phrases.length - 1];
    if (last) {
      lines.push(
        `Ultima frază cade pe ${noteLabelRo(last.finalNote)} — ${cadenceRole(variant, last.finalNote)}`
        + `${cadenceNotes(variant.cadences.final).includes(baseNoteName(last.finalNote))
          ? ", cum cere glasul la încheiere."
          : `; cadența finală a glasului e pe ${variant.cadences.final}, de verificat dacă aici se încheie cântarea.`}`);
    }
    lines.push("Socoteala e din intervalele cumulate; fthorele pot schimba scara — ochiul psaltului decide.");
    return lines.join("\n");
  }
  if (id === "glas-fthore") {
    const notes = elements
      .map((el, index) => ({ el, index }))
      .filter(({ el }) => el.type === "note");
    const fthore = notes.filter(({ el }) => el.fthora);
    const isons = notes.filter(({ el }) => el.ison);
    const wrongIson = isons.filter(({ el }) => el.ison !== variant.ison);
    const accidentals = notes.filter(({ el }) => el.accidental);
    const lines = [
      `**Glasul și fthorele** — ${variant.label} (${variant.greek}), gen `
      + `${variant.genus}, sistem ${variant.system}. Ison ${variant.ison}`
      + `${variant.isonNote ? ` (${variant.isonNote})` : ""}, martirie inițială `
      + `${variant.initialNote}, dominante ${variant.dominants.join(", ")}, `
      + `apihima ${variant.apihima} [${citation}].`,
      `Scara: ${variant.scaleNotes.join("–")} (morii ${variant.moriae.join("-")}).`,
    ];
    if (variant.confidence !== "mare") {
      lines.push(`Încredere ${variant.confidence} în corpus — de verificat psaltic`
        + `${variant.verifyNote ? `: ${variant.verifyNote}` : "."}`);
    }
    lines.push(fthore.length === 0
      ? "Nicio fthora în partitură: melodia rămâne în genul glasului de la început până la sfârșit."
      : `Fthore (${fthore.length}): ${fthore.slice(0, 10).map(({ el, index }) =>
          `${el.fthora} la poziția ${index + 1}${el.lyrics ? ` («${el.lyrics}»)` : ""}`).join("; ")}`
        + `${fthore.length > 10 ? `; … și încă ${fthore.length - 10}` : ""}. `
        + "Fiecare fthora schimbă scara/genul de acolo înainte — martiriile de după ea se socotesc în scara nouă.");
    lines.push(isons.length === 0
      ? `Niciun indicator de ison scris; isonul glasului e ${variant.ison}.`
      : `Indicatori de ison: ${isons.length}`
        + `${wrongIson.length > 0
          ? `, dintre care ${wrongIson.length} nu sunt pe ${variant.ison} (${wrongIson.slice(0, 6).map(({ el, index }) => `${el.ison} la poziția ${index + 1}`).join(", ")}) — de verificat dacă isonul se mută voit la cadență`
          : `, toți pe ${variant.ison}, isonul glasului`}.`);
    if (accidentals.length > 0) {
      lines.push(`Alterații (diesis/yfesis): ${accidentals.length} — `
        + `${accidentals.slice(0, 8).map(({ el, index }) => `${el.accidental} la poziția ${index + 1}`).join(", ")} `
        + "[TM-121-066 · PDF 135 · §270].");
    }
    return lines.join("\n");
  }
  if (id === "temporale") {
    const notes = elements
      .map((el, index) => ({ el, index }))
      .filter(({ el }) => el.type === "note");
    const count = (pick: (el: ScoreElement) => string | undefined) => {
      const map = new Map<string, number>();
      for (const { el } of notes) {
        const value = pick(el);
        if (value) map.set(value, (map.get(value) ?? 0) + 1);
      }
      return [...map.entries()].map(([k, v]) => `${k} ×${v}`).join(", ");
    };
    const findings = verifyScoreTheory(elements).filter((finding) =>
      /klasma|apli|gorgon|argon|vareia|omalon|psifiston/i.test(finding.message));
    const lines = [
      "**Semnele temporale și de expresie** — gorgonul deasupra (dedesubt "
      + "doar la oligonul fără sprijin dedesubt), klasma în partea ei, "
      + "spațiere strânsă sub 0 mm între căsuțe [regula lui Stefan, 26 dec 2026].",
      `Gorgon: ${count((el) => el.gorgon) || "niciunul"}.`,
      `Timp (klasma/apli/…): ${count((el) => el.time) || "niciunul"}.`,
      `Expresie vocală: ${count((el) => el.vocal) || "niciuna"}.`,
      `Vareia ×${notes.filter(({ el }) => el.vareia).length} · `
      + `stavros (neumă separată) ×${notes.filter(({ el }) => el.q === "Cross").length} · `
      + `respirații (neumă separată) ×${notes.filter(({ el }) => el.q === "Breath").length}.`,
    ];
    if (findings.length > 0) {
      lines.push("De verificat:");
      for (const finding of findings.slice(0, 8)) {
        lines.push(`• ${finding.message} [${finding.citation}]`);
      }
    } else {
      lines.push("Nicio combinație temporală interzisă și niciun gorgon așezat greșit dedesubt.");
    }
    return lines.join("\n");
  }
  if (id === "text") {
    const result = correctTextAdmin(elements, {
      glossary: options.glossary, phrases: options.phrases, dryRun: true,
    });
    return result.report.replace(
      "**Verificarea textului** — student, cu glosarul și memoria de fraze. Îți arăt ce aș corecta, dar nu aplic nimic fără confirmarea ta.",
      "**Analiza textului și a silabelor** — cu glosarul și memoria de fraze. Nu schimb nimic: îți arăt ce e de aliniat.");
  }
  if (id === "corpus") {
    const result = placeAccordingToCorpus(elements, {
      presets: options.presets, variant,
    });
    return corpusPlacementReport(result, {
      corpusTitles: options.corpusTitles,
      gapMmBefore: options.gapMm,
      dryRun: true,
    }).replace(/^/, "**Comparație cu corpusul** (analiză, fără schimbări).\n");
  }
  // greseli: rezumatul; selectarea pe rând o face butonul „Greșeli”.
  const issues = findScoreIssues(elements, {
    variant,
    strictMartyriae: options.strictMartyriae,
    presets: options.presets,
    glossary: options.glossary,
    phrases: options.phrases,
  });
  if (issues.length === 0) {
    return "**Greșeli** — am verificat combinațiile interzise, martiriile, "
      + "silabele și așezarea: niciun element cu probleme. Partitura e curată.";
  }
  const lines = [
    `**Greșeli** — ${issues.length} ${issues.length === 1 ? "element" : "elemente"} `
    + "cu probleme, încadrate roșu în partitură. Te duc pe rând la fiecare "
    + "cu Următoarea/Anterioara:",
  ];
  for (const issue of issues.slice(0, 10)) {
    lines.push(`• ${issue.label} (${issue.severity}): ${issue.messages[0]}`);
  }
  if (issues.length > 10) lines.push(`… și încă ${issues.length - 10}.`);
  lines.push(options.profile === "student"
    ? "Sunt student: ți le arăt și te întreb înainte de orice corecție."
    : "Ca administrator îți propun corecția din bara de greșeli, cu raport și Undo.");
  return lines.join("\n");
}

// ---- Sugestii de corectură + analiza video ------------------------------
//
// Fiecare sugestie din chat arată elementul (selectat automat la
// apăsare), explicația cu citare și Aplică / Respinge / Mai târziu.
// „Analiză video” redă corectura animat, pas cu pas, în partitură:
// selecția se mișcă element cu element, înainte → după corecție, cu
// Play/Pauză și progres % — Stefan vede corectura mișcându-se.

export type IssueFix = {
  // Elementul corectat (înlocuiește elementul de la index) sau elementul
  // de inserat după index (martirie de cadență lipsă).
  corrected?: ScoreElement;
  insertAfter?: ScoreElement;
  // Întreaga partitură după corecție (sugestii pe mai multe elemente).
  elements?: ScoreElement[];
  // Setări de pagină de aplicat (standard sub 0 mm + justify).
  settings?: { justify: boolean; neumeGapMm: number };
  // Doar înregistrare a deciziei, fără schimbare în partitură.
  recordOnly?: boolean;
  beforeLabel: string;
  afterLabel: string;
};

export function describeElement(el: ScoreElement | undefined): string {
  if (!el) return "—";
  if (el.type === "note") {
    const parts = [neumeName(el.q)];
    if (el.lyrics) parts.push(`«${el.lyrics}${el.hyphen ? "-" : ""}»`);
    if (el.melisma) parts.push("melismă");
    if (el.gorgon) parts.push(el.gorgon);
    if (el.time) parts.push(el.time);
    if (el.vocal) parts.push(el.vocal);
    if (el.fthora) parts.push(el.fthora);
    if (el.vareia) parts.push("vareia");
    if (el.ison) parts.push(`ison ${el.ison}`);
    if (el.uncertain) parts.push("nesigur");
    if (el.lineBreak) parts.push("capăt de rând");
    return parts.join(" · ");
  }
  if (el.type === "martyria") return `martirie ${el.note ?? "Pa"}`;
  if (el.type === "modekey") return `martirie inițială ${el.note ?? "Pa"}`;
  if (el.type === "barline") return barlineLabel(el.content);
  return el.type;
}

// Corecția concretă pentru o sugestie, calculată determinist (fără să
// schimbe partitura): martiria propusă, așezarea conform corpusului,
// silaba aliniată, combinația interzisă scoasă, nesigurul confirmat
// sau martiria de cadență inserată. Null = de judecat psaltic.
export function fixForIssue(
  elements: ScoreElement[],
  issue: ScoreIssue,
  options: {
    variant: ModeVariant;
    strictMartyriae: boolean;
    presets: CorpusPreset[];
    glossary: Array<{ greek: string; romanian: string; source: string }>;
    phrases: Array<{ greek: string; romanian: string; source: string }>;
    pageSetup?: { justify: boolean; neumeGapMm: number };
  },
): IssueFix | null {
  const el = elements[issue.index];
  if (!el) return null;
  const beforeLabel = describeElement(el);

  // Sugestiile din raportul Axion: acțiunea sigură, confirmată de
  // Stefan prin „Aplică” — marcare de recitit, corecție concretă,
  // martirie propusă, setări de pagină sau înregistrarea deciziei.
  if (issue.reportFix) {
    const fix = issue.reportFix;
    // „Marchează nesigur” și „înregistrează decizia” nu corectează
    // nimic: sunt de verificat pe original. Cădem pe corecția generică
    // (dacă există una reală pe element), altfel fără buton.
    if (fix.kind === "patch") {
      const patches = new Map((fix.patches ?? []).map(
        (entry) => [entry.index, entry.patch]));
      const next = elements.map((item, i) =>
        patches.has(i) ? { ...item, ...patches.get(i) } : item);
      if (JSON.stringify(next) === JSON.stringify(elements)) return null;
      return {
        corrected: next[issue.index] ?? el, elements: next,
        beforeLabel: fix.beforeLabel, afterLabel: fix.afterLabel,
      };
    }
    if (fix.kind === "insert-martyria") {
      const note = fix.insertNote ?? "Pa";
      const after = elements[issue.index + 1];
      if (after?.type === "martyria" && after.note === note) return null;
      return {
        insertAfter: {
          id: `mart-raport-${issue.reportNo ?? issue.index}`,
          type: "martyria", note,
          rootSign: martyriaRootFor(options.variant, note),
          scale: martyriaScaleFor(options.variant),
        },
        beforeLabel: fix.beforeLabel, afterLabel: fix.afterLabel,
      };
    }
    if (fix.kind === "settings") {
      if (options.pageSetup?.justify && options.pageSetup.neumeGapMm === 2) {
        return null;
      }
      return {
        corrected: el, settings: { justify: true, neumeGapMm: NEUME_GAP_STANDARD_MM },
        beforeLabel: fix.beforeLabel, afterLabel: fix.afterLabel,
      };
    }
  }

  if (issue.agent === "cadente" && el.type === "barline") {
    const phrase = phraseCadences(elements)
      .find((item) => item.end === issue.index);
    if (!phrase) return null;
    const martyria: ScoreElement = {
      id: `mart-video-${issue.index}`,
      type: "martyria",
      note: phrase.finalNote,
      rootSign: martyriaRootFor(options.variant, phrase.finalNote),
      scale: martyriaScaleFor(options.variant),
    };
    return {
      insertAfter: martyria,
      beforeLabel,
      afterLabel: `${beforeLabel} + ${describeElement(martyria)}`,
    };
  }

  // Martiria nu se schimbă după socoteală și cheia de glas nu se
  // rescrie singură: ambele sunt de verificat pe original.
  if (el.type === "martyria" || el.type === "modekey") return null;
  if (el.type !== "note") return null;

  const placed = placeAccordingToCorpus(elements, {
    presets: options.presets, variant: options.variant,
  }).elements[issue.index] ?? el;
  const textFixed = correctTextAdmin(elements, {
    glossary: options.glossary, phrases: options.phrases, dryRun: true,
  }).elements[issue.index] ?? el;
  let corrected: ScoreElement = {
    ...placed,
    lyrics: textFixed.lyrics,
    melisma: textFixed.melisma,
    hyphen: textFixed.hyphen,
    // Nesigurul rămâne nesigur până îl confirmă Stefan pe original;
    // corectarea altui semn nu îl confirmă pe tăcute.
  };
  // Combinațiile interzise rămase se scot după regulile Neanes.
  if (corrected.gorgon
    && modifierBlockReason(corrected.q, "gorgon", corrected.gorgon)) {
    corrected = { ...corrected, gorgon: undefined };
  }
  if (corrected.time
    && modifierBlockReason(corrected.q, "time", corrected.time)) {
    corrected = { ...corrected, time: undefined };
  }
  if (corrected.vocal
    && modifierBlockReason(corrected.q, "vocal", corrected.vocal)) {
    corrected = { ...corrected, vocal: undefined };
  }
  if (corrected.vareia
    && modifierBlockReason(corrected.q, "flag", "vareia")) {
    corrected = { ...corrected, vareia: false };
  }
  if (JSON.stringify(corrected) === JSON.stringify(el)) return null;
  return { corrected, beforeLabel, afterLabel: describeElement(corrected) };
}

export type VideoStep = {
  id?: string;
  index: number;
  rangeStart?: number;
  rangeEnd?: number;
  label: string;
  agent: AnalysisAgentId;
  beforeLabel: string;
  afterLabel: string;
  corrected?: ScoreElement;
  insertAfter?: ScoreElement;
  explanation: string;
};

// Pașii analizei video: câte un pas pe sugestie corectabilă, în ordinea
// partiturii, pornind de la sugestia apăsată (dacă e dată).
export function buildVideoSteps(
  elements: ScoreElement[],
  issues: ScoreIssue[],
  options: {
    variant: ModeVariant;
    strictMartyriae: boolean;
    presets: CorpusPreset[];
    glossary: Array<{ greek: string; romanian: string; source: string }>;
    phrases: Array<{ greek: string; romanian: string; source: string }>;
    startIndex?: number;
    startId?: string;
  },
): VideoStep[] {
  const steps: VideoStep[] = [];
  // Raportul se parcurge în ordinea numerotată; greșelile, în ordinea
  // partiturii.
  const sorted = [...issues].sort((a, b) =>
    a.source === "raport-axion" && b.source === "raport-axion"
      ? (a.reportNo ?? 0) - (b.reportNo ?? 0)
      : a.index - b.index);
  for (const issue of sorted) {
    const fix = fixForIssue(elements, issue, options);
    if (!fix) continue;
    steps.push({
      id: issue.id,
      index: issue.index,
      rangeStart: issue.rangeStart,
      rangeEnd: issue.rangeEnd,
      label: issue.label,
      agent: issue.agent,
      beforeLabel: fix.beforeLabel,
      afterLabel: fix.afterLabel,
      corrected: fix.corrected,
      insertAfter: fix.insertAfter,
      explanation: issue.messages[0] ?? "",
    });
  }
  if (options.startId !== undefined || options.startIndex !== undefined) {
    const at = steps.findIndex((step) =>
      options.startId !== undefined
        ? step.id === options.startId
        : step.index === options.startIndex);
    if (at > 0) return [...steps.slice(at), ...steps.slice(0, at)];
  }
  return steps;
}

// O singură intrare per element: raportul Axion și verificarea curentă
// nu mai arată același element de două-trei ori. Mesajele se adună,
// eticheta rămâne cea mai concretă (raportul), severitatea cea mai mare.
export function mergeIssues(groups: ScoreIssue[][]): ScoreIssue[] {
  const byIndex = new Map<number, ScoreIssue>();
  const order = { eroare: 0, avertisment: 1, sugestie: 2 } as const;
  for (const group of groups) {
    for (const issue of group) {
      const existing = byIndex.get(issue.index);
      if (!existing) {
        byIndex.set(issue.index, { ...issue, messages: [...issue.messages] });
        continue;
      }
      for (const message of issue.messages) {
        if (!existing.messages.includes(message)) existing.messages.push(message);
      }
      if (order[issue.severity] < order[existing.severity]) {
        existing.severity = issue.severity;
      }
      if (!existing.proposal && issue.proposal) existing.proposal = issue.proposal;
      else if (issue.proposal && existing.proposal
        && !existing.proposal.includes(issue.proposal)) {
        existing.proposal = `${existing.proposal} ${issue.proposal}`;
      }
      if (!existing.reportFix && issue.reportFix) {
        existing.reportFix = issue.reportFix;
        existing.source = issue.source;
        existing.id = issue.id;
        existing.reportNo = issue.reportNo;
      }
      if (existing.rangeStart === undefined && issue.rangeStart !== undefined) {
        existing.rangeStart = issue.rangeStart;
        existing.rangeEnd = issue.rangeEnd;
      }
    }
  }
  return [...byIndex.values()].sort((a, b) =>
    order[a.severity] - order[b.severity] || a.index - b.index);
}
