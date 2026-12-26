// Arhitectura de analiză a agenților Kratimei, după modelul Neanes
// (src/services/audio/AnalysisService.ts, citit din sursă 25 dec 2026):
// partitura nu se analizează ca listă brută de elemente, ci se
// transformă întâi în noduri de analiză, iar agenții (martirii,
// cadențe, așezare, text, corpus, structură) lucrează pe noduri:
//
//   element neumă cantitativă  -> nod de sunet (înălțime calculată,
//                                 durată în timpi, silabă)
//   stavros / respirație       -> nod de pauză (RestNode în Neanes):
//                                 neume separate (Cross/Breath), fără
//                                 interval, închid fraza
//   martirie inițială/mediană  -> nod de martirie (resetează sunetul
//                                 de referință și verifică socoteala)
//   fthora pe neumă            -> nod de fthora (schimbă scara/genul)
//   indicator de ison          -> nod de ison
//   bară / semn de pagină      -> graniță de frază
//
// Frazele se taie la pauze (stavros/respirație), martirii și bare.
// Fiecare frază își știe sunetul de început, sunetul de cadență,
// durata și silabele — pe ele se sprijină analiza de cadență,
// verificarea martiriilor și diortosirea. Nimic nu se schimbă în
// partitură aici: analiza doar citește și raportează.
import {
  INTERVAL, NOTE_GREEK, canonicalNoteName, isKnownNoteName, isRestNeume,
  neumeName, noteLabelRo, noteStep, stepName,
  type ScoreElement,
} from "./neumes";
import { martyriaRootFor, ROOT_SIGN_LABEL_RO, type ModeVariant } from "./modes";

export type AnalysisNodeKind =
  | "sunet" | "pauza" | "martirie" | "martirie-initiala"
  | "fthora" | "ison" | "bara" | "semn" | "text";

export type AnalysisNode = {
  kind: AnalysisNodeKind;
  elementIndex: number;
  label: string;
  // Sunetul calculat după nod (treaptă de la Pa=0), pentru nodurile
  // care mișcă sau resetează înălțimea.
  stepAfter?: number;
  noteAfter?: string;
  duration: number; // timpi (0 la pauze/martirii)
  lyrics?: string;
};

export type AnalysisPhrase = {
  startIndex: number;
  endIndex: number;
  startNote: string;
  finalNote: string;
  duration: number;
  noteCount: number;
  lyrics: string;
  // Ce a închis fraza: stavros, respirație, martirie, bară, sfârșit.
  closedBy: "stavros" | "respiratie" | "martirie" | "bara" | "sfarsit";
  martyriaNote?: string;
  martyriaOk?: boolean;
};

export type ScoreAnalysis = {
  nodes: AnalysisNode[];
  phrases: AnalysisPhrase[];
  counts: {
    notes: number; stavros: number; breath: number;
    legacyAttachedRests: number; martyriae: number; modeKeys: number;
    fthore: number; isons: number; syllables: number; uncertain: number;
    totalDuration: number;
  };
  martyriaChecks: Array<{
    elementIndex: number; written: string; computed: string; ok: boolean;
  }>;
};

// Durata unui nod de sunet, în timpi: 1 de bază, klasma/apli +1,
// dipli +2, tripli +3, tetrapli +4, koronis dublează (ca în Neanes).
function noteDuration(el: ScoreElement): number {
  let duration = 1;
  const time = (el.time ?? "").toLowerCase();
  if (time.startsWith("klasma") || time.startsWith("apli")
    || time.startsWith("hapli")) duration += 1;
  else if (time.startsWith("dipli")) duration += 2;
  else if (time.startsWith("tripli")) duration += 3;
  else if (time.startsWith("tetrapli")) duration += 4;
  if (time.startsWith("koronis")) duration *= 2;
  return duration;
}

export function buildScoreAnalysis(elements: ScoreElement[]): ScoreAnalysis {
  const nodes: AnalysisNode[] = [];
  const phrases: AnalysisPhrase[] = [];
  const martyriaChecks: ScoreAnalysis["martyriaChecks"] = [];
  const counts: ScoreAnalysis["counts"] = {
    notes: 0, stavros: 0, breath: 0, legacyAttachedRests: 0,
    martyriae: 0, modeKeys: 0, fthore: 0, isons: 0, syllables: 0,
    uncertain: 0, totalDuration: 0,
  };

  let step = 0; // Pa
  let phraseStart = 0;
  let phraseStartStep = 0;
  let phraseDuration = 0;
  let phraseNotes = 0;
  let phraseLyrics = "";

  const closePhrase = (
    endIndex: number,
    closedBy: AnalysisPhrase["closedBy"],
    martyriaNote?: string,
    martyriaOk?: boolean,
  ) => {
    if (phraseNotes > 0) {
      phrases.push({
        startIndex: phraseStart,
        endIndex,
        startNote: stepName(phraseStartStep),
        finalNote: stepName(step),
        duration: phraseDuration,
        noteCount: phraseNotes,
        lyrics: phraseLyrics.trim(),
        closedBy,
        martyriaNote,
        martyriaOk,
      });
    }
    phraseStart = endIndex + 1;
    phraseStartStep = step;
    phraseDuration = 0;
    phraseNotes = 0;
    phraseLyrics = "";
  };

  elements.forEach((el, index) => {
    if (el.type === "modekey") {
      counts.modeKeys += 1;
      if (isKnownNoteName(el.note)) step = noteStep(el.note);
      nodes.push({
        kind: "martirie-initiala", elementIndex: index,
        label: `martirie inițială ${noteLabelRo(el.note)}`,
        stepAfter: step, noteAfter: stepName(step), duration: 0,
      });
      phraseStart = index + 1;
      phraseStartStep = step;
      phraseDuration = 0;
      phraseNotes = 0;
      phraseLyrics = "";
      return;
    }
    if (el.type === "martyria") {
      counts.martyriae += 1;
      const written = canonicalNoteName(el.note) ?? "Pa";
      if (!isKnownNoteName(written)) {
        // Valoare brută necunoscută: fără verificare falsă, fără
        // resetarea socotelii.
        nodes.push({
          kind: "martirie", elementIndex: index,
          label: `martirie ${written} (valoare necunoscută, păstrată brut)`,
          stepAfter: step, noteAfter: stepName(step), duration: 0,
        });
        closePhrase(index, "martirie", written, undefined);
        phraseStartStep = step;
        return;
      }
      const writtenStep = noteStep(written);
      // Octava contează (Ni înalt ≠ Ni); martiria de bază fără
      // octavă scrisă se compară pe clasă, fără galben fals.
      const ok = step === writtenStep
        || (!/(High|Low)$/.test(written)
          && ((step - writtenStep) % 7 + 7) % 7 === 0);
      martyriaChecks.push({
        elementIndex: index, written, computed: stepName(step), ok,
      });
      nodes.push({
        kind: "martirie", elementIndex: index,
        label: `martirie ${noteLabelRo(written)}`,
        stepAfter: writtenStep, noteAfter: written, duration: 0,
      });
      closePhrase(index, "martirie", written, ok);
      step = writtenStep;
      if (el.martyriaNeume) step += INTERVAL[el.martyriaNeume] ?? 0;
      phraseStartStep = step;
      return;
    }
    if (el.type === "barline") {
      nodes.push({
        kind: "bara", elementIndex: index, label: "bară", duration: 0,
      });
      closePhrase(index, "bara");
      return;
    }
    if (el.type !== "note") {
      nodes.push({
        kind: el.type === "text" || el.type === "dropcap" ? "text" : "semn",
        elementIndex: index,
        label: el.type === "text" ? `text «${(el.content ?? "").slice(0, 30)}»`
          : el.type,
        duration: 0,
      });
      return;
    }
    // Pauzele: stavros și respirația, neume separate (Cross/Breath).
    if (isRestNeume(el)) {
      const isCross = el.q === "Cross";
      if (isCross) counts.stavros += 1;
      else counts.breath += 1;
      nodes.push({
        kind: "pauza", elementIndex: index,
        label: isCross ? "stavros +" : "respirație",
        stepAfter: step, noteAfter: stepName(step), duration: 0,
      });
      closePhrase(index, isCross ? "stavros" : "respiratie");
      return;
    }
    counts.notes += 1;
    if (el.uncertain) counts.uncertain += 1;
    if (el.lyrics?.trim()) counts.syllables += 1;
    if (el.stavros || el.breath) counts.legacyAttachedRests += 1;
    step += INTERVAL[el.q ?? ""] ?? 0;
    const duration = noteDuration(el);
    counts.totalDuration += duration;
    phraseDuration += duration;
    phraseNotes += 1;
    if (el.lyrics) phraseLyrics += el.lyrics + (el.hyphen ? "" : " ");
    nodes.push({
      kind: "sunet", elementIndex: index,
      label: `${neumeName(el.q)}${el.lyrics ? ` «${el.lyrics}»` : ""}`,
      stepAfter: step, noteAfter: stepName(step), duration,
      lyrics: el.lyrics,
    });
    if (el.fthora) {
      counts.fthore += 1;
      nodes.push({
        kind: "fthora", elementIndex: index,
        label: `fthora ${el.fthora}`,
        stepAfter: step, noteAfter: stepName(step), duration: 0,
      });
    }
    if (el.ison) {
      counts.isons += 1;
      nodes.push({
        kind: "ison", elementIndex: index,
        label: `ison ${noteLabelRo(el.ison)}`, duration: 0,
      });
    }
    // Semn vechi, atașat: fraza se închide tot aici, dar se semnalează
    // ca de separat (normalizarea o face la încărcare).
    if (el.stavros || el.breath) {
      closePhrase(index, el.stavros ? "stavros" : "respiratie");
    }
  });
  closePhrase(elements.length - 1, "sfarsit");

  return { nodes, phrases, counts, martyriaChecks };
}

const CLOSED_BY_RO: Record<AnalysisPhrase["closedBy"], string> = {
  stavros: "stavros +",
  respiratie: "respirație",
  martirie: "martirie",
  bara: "bară",
  sfarsit: "sfârșitul partiturii",
};

// Raportul analizei de structură pentru chat: nodurile, frazele cu
// cadențele lor și martiriile, cu rădăcinile Neanes ale glasului.
export function analysisReport(
  elements: ScoreElement[],
  variant: ModeVariant,
): string {
  const analysis = buildScoreAnalysis(elements);
  const { counts } = analysis;
  const lines: string[] = [
    `**Analiza structurii** — ${variant.label}. Partitura e citită ca `
    + "noduri de analiză (ca în Neanes): sunete, pauze (stavros și "
    + "respirația sunt neume separate, Cross/Breath), martirii, fthore "
    + "și ison; frazele se taie la pauze, martirii și bare.",
    `Noduri: ${counts.notes} sunete · ${counts.stavros} stavros · `
    + `${counts.breath} respirații · ${counts.martyriae} martirii`
    + `${counts.modeKeys ? ` + ${counts.modeKeys} inițială` : ""} · `
    + `${counts.fthore} fthore · ${counts.isons} indicatori de ison · `
    + `${counts.syllables} silabe · durată totală ≈ ${counts.totalDuration} timpi`
    + `${counts.uncertain ? ` · ${counts.uncertain} neume nesigure` : ""}.`,
  ];
  if (counts.legacyAttachedRests > 0) {
    lines.push(
      `⚠ ${counts.legacyAttachedRests} stavros/respirații sunt încă atașate `
      + "neumei dinainte (formă veche). La încărcare se separă automat ca "
      + "neume de sine stătătoare, cu căsuța lor.");
  }
  if (analysis.phrases.length === 0) {
    lines.push("Nu am găsit fraze cu neume în partitură.");
    return lines.join("\n");
  }
  lines.push(`Fraze (${analysis.phrases.length}):`);
  for (const phrase of analysis.phrases.slice(0, 16)) {
    lines.push(
      `• «${phrase.lyrics.slice(0, 56) || "…"}» — ${noteLabelRo(phrase.startNote)} → `
      + `${noteLabelRo(phrase.finalNote)} (${NOTE_GREEK[phrase.finalNote] ?? ""}), `
      + `${phrase.noteCount} neume, ≈${phrase.duration} timpi, închisă de `
      + `${CLOSED_BY_RO[phrase.closedBy]}`
      + `${phrase.martyriaNote
        ? `; martiria scrisă ${noteLabelRo(phrase.martyriaNote)} `
          + `(${ROOT_SIGN_LABEL_RO[martyriaRootFor(variant, phrase.martyriaNote)] ?? ""})`
          + `${phrase.martyriaOk ? " ✓ cade pe sunetul calculat" : " ⚠ nu cade pe sunetul calculat"}`
        : ""}.`);
  }
  if (analysis.phrases.length > 16) {
    lines.push(`… și încă ${analysis.phrases.length - 16} fraze.`);
  }
  const bad = analysis.martyriaChecks.filter((check) => !check.ok);
  lines.push(bad.length === 0
    ? "Toate martiriile cad pe sunetul calculat din intervale."
    : `Martirii care nu cad pe socoteală: ${bad.map((check) =>
      `poziția ${check.elementIndex + 1} scrisă ${noteLabelRo(check.written)}, calculat ${noteLabelRo(check.computed)}`).join("; ")} `
      + "— verificarea completă e la „Analizează martiriile”.");
  lines.push(
    "Socoteala e din intervalele cumulate între martirii; fthorele pot "
    + "schimba scara — ochiul psaltului decide.");
  return lines.join("\n");
}

// Textul de arhitectură trimis agenților/modelului în prompturi, ca
// toate capacitățile să vorbească aceeași limbă: noduri, fraze,
// stavros separat, martirii cu rădăcinile Neanes.
export const ANALYSIS_ARCHITECTURE_TEXT =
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
