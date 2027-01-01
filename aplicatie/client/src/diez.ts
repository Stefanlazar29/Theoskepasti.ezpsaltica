// Modelul structural prestabilit „Diez”: 10 reguli presetate de
// îngrijire a partiturii, fiecare cu sursa ei din corpus (căutabilă
// din planșă și din chat), verificare deterministă în cod cu scor de
// îngrijire % și corecții galbene propuse — aplicate doar cu
// confirmarea lui Stefan. Tot aici: compunerea prestabilită a unui
// semn (părți + deplasări + spațiere) antrenată manual pe planșă și
// aplicarea ei întregii partituri dintr-o apăsare, fără dezordine
// (fără suprapuneri/striviri: combinațiile interzise se semnalează,
// deplasările se plafonează, glifele nu se scalează niciodată).
import {
  GLYPH, NEUME_GAP_STANDARD_MM, clampNeumeGapMm, clampOffset,
  canonicalNoteName, cleanOffsets, deriveModeVariantId,
  effectiveAcceptsLyrics, elementBaseKey, isRestNeume,
  martyriaPlacement, modifierBlockReason, neumeName, noteLabelRo,
  offsetSide, offsetSignValue, presentOffsetTargets, signPlacement,
  type OffsetTarget, type PageSetup, type ScoreElement,
} from "./neumes";
import { MARTYRIA_ROOT_GLYPH, normalizeRootSignName } from "./modes";
import { modeVariantById } from "./modes";

export type DiezRule = {
  id: string;
  title: string;
  rule: string;
  source: string;
  query: string;
};

export const DIEZ_RULES: DiezRule[] = [
  {
    id: "ancore",
    title: "Poziționare pe ancorele fontului",
    rule: "Fiecare parte (gorgon sus, sub oligon doar fără sprijin dedesubt; klasma/apli/dipli în partea lor; heteron sub grup; vareia sus-stânga; fthora/martirie lângă grup) stă pe ancora GPOS a fontului Neanes pentru baza ei, la aceeași mărime cu neuma, fără suprapuneri și fără striviri. Combinațiile interzise nu se scriu.",
    source: "Neanes (ancorele fontului încorporat) + Theoreticon Mega, corpus normativ căutabil",
    query: "gorgon klasma asezare semn deasupra dedesubt",
  },
  {
    id: "spatiere",
    title: "Spațiere strânsă, sub 0 mm",
    rule: "Spațierea laterală dintre căsuțe e standard −0,75 mm (sub 0, reglabilă −2…+4 mm): compensează marginile interne ale glifelor, golul real dintre cerneluri rămâne ~1,15 mm, ca în fișierele Neanes. Nu se împrăștie rândul.",
    source: "Fișierele Neanes ale lui Stefan (gol median măsurat 1,15 mm) + regula lui de așezare",
    query: "spatiere neume rand asezare",
  },
  {
    id: "justify",
    title: "Justify real pe rândurile complete",
    rule: "Rândurile complete se întind uniform până la marginea dreaptă a coloanei (spațiul crește egal, cu plafon anti-împrăștiere); ultimul rând al frazei/paginii rămâne natural, fără justify forțat.",
    source: "Neanes (paginație cu justify) + partiturile de referință ale lui Stefan",
    query: "rand pagina asezare justify",
  },
  {
    id: "paginatie",
    title: "Paginație ca în Neanes",
    rule: "Rândurile se împachetează după lățimea reală a glifelor (avans + rezerva de cerneală a părților), cu marginile și coloanele din setările paginii; nimic nu iese din pagină, nici pe telefon.",
    source: "Neanes (lățimi reale ale glifelor) + PDF-urile de referință ale lui Stefan",
    query: "pagina rand margine coloana",
  },
  {
    id: "martirii",
    title: "Martirii roșii, ordonate",
    rule: "Martiriile stau roșii, în ordinea frazei, cu nota și rădăcina ei dedesubt pe ancoră, fără acoperirea neumei; martiria inițială deschide cântarea cu glasul ei.",
    source: "Theoreticon Mega (martirii/ihos) + Ionașcu, lecțiile subagenților de martirii",
    query: "martirie ihos nota radacina",
  },
  {
    id: "glas",
    title: "Glasul din conținut, nu din titlu",
    rule: "Glasul se derivează din martiria inițială, scară și ftoralele scrise (ex. Heruvicul deschis: glas 2 cromatic moale, martirie Di + fthora moale; ftoralele tari de Di sunt modulații de glas 6 arătate explicit), nu din titlul documentului.",
    source: "Theoreticon Mega (glasuri/scări/ftorale) + Konstantinou, lecțiile subagenților",
    query: "glas fthora scara cromatic diatonic",
  },
  {
    id: "sugestii-galbene",
    title: "Sugestii galbene, nu corecții tăcute",
    rule: "Nesigurul și greșitul se propun galben, cu explicație și citare; nimic nu se schimbă în partitură fără confirmarea lui Stefan. Corecțiile lui devin exemple de antrenare și lecții în memoria activă.",
    source: "Regula de lucru a lui Stefan + corpusul normativ Theoreticon Mega",
    query: "corectie verificare regula exceptie",
  },
  {
    id: "flag-uri",
    title: "Flag-uri doar în fereastra deschisă",
    rule: "Marcajele de sugestie (flag-uri, chenare galbene) există doar cât fereastra de sugestii e deschisă; la scriere normală și la tipărire partitura rămâne curată, ca în Neanes.",
    source: "Regula de lucru a lui Stefan (fața minimalistă: partitură, paletă, chat)",
    query: "semn martirie verificare",
  },
  {
    id: "silabe",
    title: "Silabe sub neumele lor",
    rule: "Silaba stă centrată sub neuma care o acceptă; melisma continuă fără silabă nouă, kentemata și neuma de după ifen primesc doar continuare, stavrosul/respirația și vareia punctată nu primesc silabă.",
    source: "Neanes (acceptsLyrics) + Theoreticon Mega (text/silabe), căutabil în corpus",
    query: "silaba text melisma cuvant",
  },
  {
    id: "pdf-curat",
    title: "PDF curat, gata de tipar",
    rule: "Exportul PDF e foaie curată: fără căsuțe, fără flag-uri, fără selecție; doar titlul, martiria inițială, rândurile justify cu spațierea strânsă și numărul de pagină discret.",
    source: "Neanes (clean sheet) + PDF-urile de referință ale lui Stefan",
    query: "pagina tipar rand titlu",
  },
];

export type DiezResult = {
  rule: DiezRule;
  /** 0–10 puncte pentru regula aceasta. */
  points: number;
  status: "bine" | "atentie" | "de_corectat";
  detail: string;
  /** Pozițiile elementelor semnalate (sugestii galbene). */
  indices: number[];
  fixable: boolean;
  fixLabel: string;
};

export type DiezCheck = {
  scorePercent: number;
  results: DiezResult[];
  notes: number;
};

const MODIFIER_FIELDS: Array<{
  target: OffsetTarget; kind: string;
  get: (el: ScoreElement) => string | undefined;
}> = [
  { target: "gorgon", kind: "gorgon", get: (el) => el.gorgon },
  { target: "time", kind: "time", get: (el) => el.time },
  { target: "vocal", kind: "vocal", get: (el) => el.vocal },
  { target: "fthora", kind: "fthora", get: (el) => el.fthora },
  { target: "accidental", kind: "accidental", get: (el) => el.accidental },
];

function blockedModifiers(el: ScoreElement): string[] {
  if (el.type !== "note" || isRestNeume(el)) return [];
  const blocked: string[] = [];
  for (const field of MODIFIER_FIELDS) {
    const value = field.get(el);
    if (value && modifierBlockReason(el.q, field.kind, value)) {
      blocked.push(field.target);
    }
  }
  return blocked;
}

function pointsFor(violations: number, total: number): number {
  if (total <= 0) return violations === 0 ? 10 : 0;
  return Math.max(0, Math.round(10 * (1 - violations / total) * 10) / 10);
}

function statusFor(points: number): DiezResult["status"] {
  return points >= 9.5 ? "bine" : points >= 7 ? "atentie" : "de_corectat";
}

/** Verificarea Diez a partiturii curente contra celor 10 reguli. */
export function checkDiez(
  elements: ScoreElement[],
  pageSetup: PageSetup,
  options: { modeLabel?: string; suggestionsOpen?: boolean } = {},
): DiezCheck {
  const notes = elements.filter((el) => el.type === "note");
  const results: DiezResult[] = [];
  const push = (
    id: string, points: number, detail: string,
    indices: number[] = [], fixable = false, fixLabel = "",
  ) => {
    const rule = DIEZ_RULES.find((r) => r.id === id) ?? DIEZ_RULES[0]!;
    results.push({
      rule, points, status: statusFor(points), detail,
      indices: indices.slice(0, 24), fixable, fixLabel,
    });
  };

  // 1. Ancore: combinații interzise + deplasări extreme + glife necunoscute.
  const anchorBad: number[] = [];
  let blockedCount = 0;
  let extremeCount = 0;
  let unknownCount = 0;
  elements.forEach((el, index) => {
    if (el.type !== "note") return;
    const blocked = blockedModifiers(el);
    if (blocked.length > 0) { blockedCount += blocked.length; anchorBad.push(index); }
    if (el.q && !GLYPH[el.q] && !isRestNeume(el)) {
      unknownCount += 1; anchorBad.push(index);
    }
    for (const steps of Object.values(el.offsets ?? {})) {
      if (typeof steps === "number" && Math.abs(steps) > 16) {
        extremeCount += 1; anchorBad.push(index); break;
      }
    }
  });
  push("ancore",
    pointsFor(blockedCount + unknownCount + extremeCount, Math.max(notes.length, 1)),
    blockedCount + unknownCount + extremeCount === 0
      ? `Toate părțile stau pe ancorele fontului (${notes.length} neume verificate), fără combinații interzise.`
      : `${blockedCount} combinații interzise, ${unknownCount} glife necunoscute, ${extremeCount} deplasări extreme (>16 trepte) — semnalate galben.`,
    [...new Set(anchorBad)], blockedCount + extremeCount > 0,
    "Scoate combinațiile interzise și plafonează deplasările extreme");

  // 2. Spațiere sub 0 mm.
  const gap = pageSetup.neumeGapMm;
  push("spatiere",
    gap === NEUME_GAP_STANDARD_MM ? 10 : gap < 0 ? 9 : gap === 0 ? 6 : 3,
    gap === NEUME_GAP_STANDARD_MM
      ? `Spațierea e la standardul strâns ${gap.toLocaleString("ro-RO")} mm.`
      : `Spațierea e ${gap.toLocaleString("ro-RO")} mm; standardul Diez e −0,75 mm (sub 0, ca în Neanes).`,
    [], gap !== NEUME_GAP_STANDARD_MM, "Readu spațierea la −0,75 mm");

  // 3. Justify.
  push("justify", pageSetup.justify ? 10 : 4,
    pageSetup.justify
      ? "Justify pornit: rândurile complete ajung uniform la marginea dreaptă."
      : "Justify oprit: rândurile complete nu ajung la marginea dreaptă.",
    [], !pageSetup.justify, "Pornește justify");

  // 4. Paginație: margini/coloane sănătoase.
  const marginsOk = [pageSetup.marginTop, pageSetup.marginBottom,
    pageSetup.marginLeft, pageSetup.marginRight]
    .every((m) => m >= 8 && m <= 40);
  const columnsOk = pageSetup.columns >= 1 && pageSetup.columns <= 3;
  push("paginatie", marginsOk && columnsOk ? 10 : 5,
    marginsOk && columnsOk
      ? `${pageSetup.pageSize} ${pageSetup.orientation === "landscape" ? "landscape" : "portrait"}, ${pageSetup.columns} ${pageSetup.columns === 1 ? "coloană" : "coloane"}, margini ${pageSetup.marginLeft}/${pageSetup.marginRight}/${pageSetup.marginTop}/${pageSetup.marginBottom} mm — rândurile se împachetează după lățimea reală a glifelor.`
      : "Marginile sau coloanele ies din plaja sănătoasă (margini 8–40 mm, 1–3 coloane); rândul riscă să iasă din pagină.",
    [], !(marginsOk && columnsOk), "Readu marginile/coloanele la valori sănătoase");

  // 5. Martirii ordonate, cu notă + rădăcină.
  const martyriae = elements
    .map((el, index) => ({ el, index }))
    .filter(({ el }) => el.type === "martyria" || el.type === "modekey");
  const martyriaBad = martyriae
    .filter(({ el }) => el.type === "martyria" && (!el.note || !el.rootSign))
    .map(({ index }) => index);
  const hasInitial = elements.some((el) => el.type === "modekey");
  push("martirii",
    martyriae.length === 0 ? 6
      : pointsFor(martyriaBad.length + (hasInitial ? 0 : 1), martyriae.length + 1),
    martyriae.length === 0
      ? "Nicio martirie în partitură — glasul nu are ancoră scrisă."
      : `${martyriae.length} martirii roșii în ordinea frazei${hasInitial ? ", cu martirie inițială" : ", fără martirie inițială"}${martyriaBad.length ? `; ${martyriaBad.length} fără notă/rădăcină completă` : ", toate cu notă și rădăcină"}.`,
    martyriaBad, false, "");

  // 6. Glas din conținut.
  const derived = modeVariantById(deriveModeVariantId(elements));
  const modeOk = !options.modeLabel
    || options.modeLabel.toLowerCase().includes(`glasul ${derived.modeNumber}`)
    || options.modeLabel.toLowerCase().includes(`glas ${derived.modeNumber}`);
  push("glas", modeOk ? 10 : 5,
    `Din conținut (martirie inițială, scară, ftorale) glasul e ${derived.label}${options.modeLabel && !modeOk ? `, dar eticheta documentului spune „${options.modeLabel}” — verifică, nu schimb singur` : ""}.`,
    [], false, "");

  // 7. Sugestii galbene: nesigurele rămân propuse, nu corectate tăcut.
  const uncertain = elements
    .map((el, index) => ({ el, index }))
    .filter(({ el }) => el.uncertain)
    .map(({ index }) => index);
  push("sugestii-galbene",
    pointsFor(uncertain.length, Math.max(notes.length, 1)),
    uncertain.length === 0
      ? "Nicio neumă marcată nesigură; ce e de corectat se propune galben, cu confirmarea ta."
      : `${uncertain.length} neume marcate nesigure — rămân sugestii galbene până le confirmi tu pe original.`,
    uncertain, false, "");

  // 8. Flag-uri doar în fereastra deschisă (regulă structurală).
  push("flag-uri", 10,
    options.suggestionsOpen
      ? "Fereastra de sugestii e deschisă: flag-urile galbene se văd doar acum."
      : "Fereastra de sugestii e închisă: partitura e curată, fără flag-uri, ca în Neanes.",
    [], false, "");

  // 9. Silabe: silabă pe neumă care nu o acceptă / cratimă fără continuare.
  const syllableBad: number[] = [];
  elements.forEach((el, index) => {
    if (el.type !== "note") return;
    if (el.lyrics && effectiveAcceptsLyrics(elements, index) === "No") {
      syllableBad.push(index);
    }
  });
  const withLyrics = notes.filter((el) => el.lyrics).length;
  push("silabe",
    pointsFor(syllableBad.length, Math.max(withLyrics, 1)),
    syllableBad.length === 0
      ? `${withLyrics} silabe, toate sub neume care le acceptă; melisma continuă fără silabă nouă.`
      : `${syllableBad.length} silabe stau pe neume care nu acceptă silabă (stavros/respirație/vareia punctată) — semnalate galben.`,
    syllableBad, false, "");

  // 10. PDF curat.
  const pdfClean = !pageSetup.showElementBoxes;
  push("pdf-curat", pdfClean ? 10 : 7,
    pdfClean
      ? "Căsuțele de editor sunt oprite; PDF-ul iese foaie curată, fără flag-uri și fără selecție."
      : "Căsuțele de editor sunt pornite pe ecran (la PDF nu se văd niciodată); pentru foaie curată și pe ecran, oprește-le.",
    [], !pdfClean, "Oprește căsuțele (foaie curată)");

  const scorePercent = Math.round(
    results.reduce((sum, r) => sum + r.points, 0));
  return { scorePercent, results, notes: notes.length };
}

/** Corecțiile Diez confirmate de Stefan, aplicate determinist. */
export function applyDiezFixes(
  elements: ScoreElement[],
  pageSetup: PageSetup,
  ruleIds: string[],
): { elements: ScoreElement[]; pageSetup: PageSetup; changes: string[] } {
  let next = elements;
  let setup = pageSetup;
  const changes: string[] = [];
  for (const id of ruleIds) {
    if (id === "ancore") {
      let fixed = 0;
      next = next.map((el) => {
        if (el.type !== "note") return el;
        const blocked = blockedModifiers(el);
        const offsets = { ...(el.offsets ?? {}) };
        let clamped = false;
        for (const [key, steps] of Object.entries(offsets)) {
          if (typeof steps === "number" && Math.abs(steps) > 16) {
            offsets[key as OffsetTarget] = Math.sign(steps) * 16;
            clamped = true;
          }
        }
        if (blocked.length === 0 && !clamped) return el;
        fixed += 1;
        const cleaned: ScoreElement = { ...el, offsets: cleanOffsets(offsets) };
        for (const target of blocked) {
          if (target === "gorgon") cleaned.gorgon = undefined;
          if (target === "time") cleaned.time = undefined;
          if (target === "vocal") cleaned.vocal = undefined;
          if (target === "fthora") cleaned.fthora = undefined;
          if (target === "accidental") cleaned.accidental = undefined;
        }
        return cleaned;
      });
      if (fixed > 0) changes.push(`ancore: ${fixed} căsuțe curățate (combinații interzise scoase, deplasări plafonate)`);
    }
    if (id === "spatiere" && setup.neumeGapMm !== NEUME_GAP_STANDARD_MM) {
      setup = { ...setup, neumeGapMm: NEUME_GAP_STANDARD_MM, gapChosen: false };
      changes.push("spațierea readusă la −0,75 mm");
    }
    if (id === "justify" && !setup.justify) {
      setup = { ...setup, justify: true };
      changes.push("justify pornit");
    }
    if (id === "paginatie") {
      const clampMargin = (m: number) => Math.min(40, Math.max(8, m));
      setup = {
        ...setup,
        marginTop: clampMargin(setup.marginTop),
        marginBottom: clampMargin(setup.marginBottom),
        marginLeft: clampMargin(setup.marginLeft),
        marginRight: clampMargin(setup.marginRight),
        columns: Math.min(3, Math.max(1, setup.columns)),
      };
      changes.push("paginația readusă în plaja sănătoasă");
    }
    if (id === "pdf-curat" && setup.showElementBoxes) {
      setup = { ...setup, showElementBoxes: false, boxesChosen: false };
      changes.push("căsuțele oprite (foaie curată)");
    }
  }
  return { elements: next, pageSetup: setup, changes };
}

// ---- Compunerea prestabilită a unui semn (planșa) ----

export type CompositionPart = {
  target: OffsetTarget;
  /** Valoarea semnului (ex. Gorgon_Top, Klasma_Bottom, Di). */
  value: string;
  side: string;
  offsetSteps: number;
};

export type SignComposition = {
  /** Gazda compunerii (elementBaseKey): q-ul neumei, Martyria:Di,
   *  ModeKey:200:Di:SoftChromaticSquiggle:SoftChromatic2,
   *  Symbol:agogiGorgi — sau "*" pentru un simbol de glas/temporal
   *  reglat ca semn în sine, pe orice purtătoare. */
  baseQ: string;
  /** Eticheta românească a formei de pe planșă. */
  label?: string;
  /** Elementul-gazdă de previzualizare (purtătoarea semnului reglat
   *  ca semn în sine e doar context vizual, nu se reglează ea). */
  host?: Partial<ScoreElement>;
  parts: CompositionPart[];
  gapMm: number;
};

/** Partea implicită a compunerii pentru un semn de bază, din preseturi. */
export function compositionFromPresets(
  baseQ: string,
  presets: Array<{
    baseQ: string; signKind: string; signValue: string;
    side: string; offsetSteps: number; status: string;
  }>,
  gapMm: number,
): SignComposition {
  const parts = presets
    .filter((p) => p.baseQ === baseQ
      && (p.status === "confirmat" || p.status === "corectat"))
    .map((p) => ({
      target: p.signKind as OffsetTarget,
      value: p.signValue,
      side: p.side,
      offsetSteps: clampOffset(p.offsetSteps),
    }));
  return { baseQ, parts, gapMm: clampNeumeGapMm(gapMm) };
}

/** Elementul de previzualizare al compunerii, pentru planșă: gazda
 *  (neumă, martirie, martirie inițială, semn de sine stătător sau
 *  purtătoarea de context a unui simbol reglat ca semn în sine) cu
 *  părțile compunerii puse pe ea, fiecare cu glifa ei distinctă. */
export function compositionElement(composition: SignComposition): ScoreElement {
  const host = composition.host ?? {};
  const el: ScoreElement = {
    id: "plansa-preview",
    type: host.type ?? "note",
    q: host.q ?? (composition.baseQ === "*"
      || composition.baseQ.includes(":") ? "Oligon" : composition.baseQ),
    lyrics: "a",
    ...host,
  };
  // Părțile compunerii sunt adevărul previzualizării: gazda încărcată
  // din partitură își aduce semnele ei, dar partea scoasă pe planșă
  // trebuie să dispară și din previzualizare, nu să rămână din gazdă.
  el.gorgon = undefined;
  el.time = undefined;
  el.vocal = undefined;
  el.fthora = undefined;
  el.accidental = undefined;
  el.secondaryGorgon = undefined;
  el.secondaryFthora = undefined;
  el.tertiaryFthora = undefined;
  el.secondaryAccidental = undefined;
  el.tertiaryAccidental = undefined;
  el.ison = undefined;
  el.vareia = undefined;
  el.stavros = undefined;
  el.breath = undefined;
  el.rootSign = undefined;
  el.tempo = undefined;
  el.tempoLeft = undefined;
  el.tempoRight = undefined;
  const offsets: Partial<Record<OffsetTarget, number>> = {};
  for (const part of composition.parts) {
    if (part.offsetSteps !== 0) offsets[part.target] = part.offsetSteps;
    if (part.target === "gorgon") el.gorgon = part.value;
    if (part.target === "time") el.time = part.value;
    if (part.target === "vocal") el.vocal = part.value;
    if (part.target === "fthora") el.fthora = part.value;
    if (part.target === "accidental") el.accidental = part.value;
    if (part.target === "secondaryGorgon") el.secondaryGorgon = part.value;
    if (part.target === "secondaryFthora") el.secondaryFthora = part.value;
    if (part.target === "tertiaryFthora") el.tertiaryFthora = part.value;
    if (part.target === "secondaryAccidental") {
      el.secondaryAccidental = part.value;
    }
    if (part.target === "tertiaryAccidental") {
      el.tertiaryAccidental = part.value;
    }
    if (part.target === "ison") el.ison = part.value;
    if (part.target === "vareia") el.vareia = true;
    if (part.target === "stavros") el.stavros = true;
    if (part.target === "breath") el.breath = true;
    if (part.target === "root") el.rootSign = part.value;
    if (part.target === "tempo") {
      // Tempo deasupra martiriei vs lateral: câmpul urmează varianta.
      if (part.value.endsWith("Above")) el.tempo = part.value;
      else el.tempoLeft = part.value;
    }
  }
  el.offsets = cleanOffsets(offsets);
  return el;
}

/** Avertismente de dezordine ale compunerii: combinații interzise,
 *  părți cu ancore prea apropiate (suprapunere), deplasări extreme. */
export function compositionWarnings(composition: SignComposition): string[] {
  const warnings: string[] = [];
  const el = compositionElement(composition);
  for (const part of composition.parts) {
    if (Math.abs(part.offsetSteps) > 16) {
      warnings.push(
        `Deplasarea ${part.target} de ${part.offsetSteps} trepte e extremă — partea se desprinde de grup.`);
    }
    if (el.type !== "note" || part.target === "base"
      || part.target === "ison" || part.target === "vareia"
      || part.target === "stavros" || part.target === "breath"
      || part.target === "root" || part.target === "tempo") continue;
    const reason = modifierBlockReason(el.q, part.target, part.value);
    if (reason) warnings.push(reason);
  }
  const anchors: Array<{ label: string; x: number; y: number }> = [];
  const add = (label: string, offset: { xEm: number; yEm: number } | undefined,
    steps: number) => {
    if (offset) anchors.push({ label, x: offset.xEm, y: offset.yEm + steps * 0.03 });
  };
  const stepsOf = (target: OffsetTarget) =>
    composition.parts.find((p) => p.target === target)?.offsetSteps ?? 0;
  if (el.type === "martyria" || el.type === "modekey") {
    const rootGlyph = MARTYRIA_ROOT_GLYPH[
      normalizeRootSignName(el.rootSign) ?? "Alpha"];
    const place = martyriaPlacement(el.note, rootGlyph, el.fthora, el.tempo);
    add("rădăcina", place.root, stepsOf("root"));
    add("fthora", place.fthora, stepsOf("fthora"));
    add("tempo", place.tempo, stepsOf("tempo"));
  } else if (el.type === "note") {
    const place = signPlacement(el);
    add("gorgon", place.gorgon, stepsOf("gorgon"));
    add("timp", place.time, stepsOf("time"));
    add("fthora", place.fthora, stepsOf("fthora"));
    add("expresie vocală", place.vocal, stepsOf("vocal"));
    add("diesis/yfesis", place.accidental, stepsOf("accidental"));
    add("ison", place.ison, stepsOf("ison"));
    add("gorgon secundar", place.secondaryGorgon, stepsOf("secondaryGorgon"));
    add("fthora secundară", place.secondaryFthora, stepsOf("secondaryFthora"));
    add("fthora terțiară", place.tertiaryFthora, stepsOf("tertiaryFthora"));
    add("diesis/yfesis secundar", place.secondaryAccidental,
      stepsOf("secondaryAccidental"));
    add("diesis/yfesis terțiar", place.tertiaryAccidental,
      stepsOf("tertiaryAccidental"));
  }
  for (let i = 0; i < anchors.length; i += 1) {
    for (let j = i + 1; j < anchors.length; j += 1) {
      const a = anchors[i]!;
      const b = anchors[j]!;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist < 0.16) {
        warnings.push(
          `„${a.label}” și „${b.label}” stau prea aproape (ancore la ${dist.toFixed(2)}em) — risc de suprapunere; depărtează-le pe planșă.`);
      }
    }
  }
  return [...new Set(warnings)];
}

/** Gazda compunerii prinde elementul? Pentru martiria inițială,
 *  șablonul scris în document trebuie să fie același; unde șablonul
 *  lipsește (documente vechi), potrivirea se face pe notă + părțile
 *  exacte (rădăcină/fthora), fără inventarea unui șablon. Pentru
 *  simbolul reglat ca semn în sine ("*"), orice purtătoare cu
 *  varianta exactă a semnului. */
function compositionHostMatches(
  el: ScoreElement, composition: SignComposition,
): boolean {
  if (composition.baseQ === "*") {
    return composition.parts.some((part) =>
      part.target !== "base"
      && presentOffsetTargets(el).includes(part.target)
      && offsetSignValue(el, part.target) === part.value);
  }
  if (composition.baseQ.startsWith("ModeKey:")) {
    if (el.type !== "modekey") return false;
    const [, template, note] = composition.baseQ.split(":");
    if ((canonicalNoteName(el.note) ?? el.note) !== note) return false;
    const templateId = Number(template);
    return !el.templateId || !templateId || el.templateId === templateId;
  }
  return elementBaseKey(el) === composition.baseQ;
}

/** Aplică compunerea prestabilită întregii partituri dintr-o
 *  acțiune: deplasările părților pe toate aparițiile gazdei (sau,
 *  pentru simbolul reglat ca semn în sine, pe toate aparițiile
 *  variantei exacte, pe orice purtătoare). Partea se atinge doar
 *  unde semnul există deja cu valoarea exactă; nu se adaugă semne
 *  noi și nicio variantă nu cade tăcut în forma de bază. */
export function applyCompositionToElements(
  elements: ScoreElement[],
  composition: SignComposition,
): { elements: ScoreElement[]; changed: number; matched: number } {
  let changed = 0;
  let matched = 0;
  const next = elements.map((el) => {
    if (!compositionHostMatches(el, composition)) return el;
    matched += 1;
    const offsets = { ...(el.offsets ?? {}) };
    let touched = false;
    for (const part of composition.parts) {
      const present = part.target === "base"
        || presentOffsetTargets(el).includes(part.target);
      if (!present) continue;
      // Combinația exactă: aceeași valoare canonică a semnului.
      if (part.target !== "base" && part.value
        && offsetSignValue(el, part.target) !== part.value) continue;
      if ((offsets[part.target] ?? 0) !== part.offsetSteps) {
        if (part.offsetSteps === 0) delete offsets[part.target];
        else offsets[part.target] = clampOffset(part.offsetSteps);
        touched = true;
      }
    }
    if (!touched) return el;
    changed += 1;
    return { ...el, offsets: cleanOffsets(offsets) };
  });
  return { elements: next, changed, matched };
}

export function compositionLabel(composition: SignComposition): string {
  const parts = composition.parts
    .filter((p) => p.target !== "base" || p.offsetSteps !== 0)
    .map((p) => `${p.target}${p.value ? ` ${p.value}` : ""} (${p.side}) ${p.offsetSteps > 0 ? "+" : ""}${p.offsetSteps}`);
  const host = composition.label
    ?? (composition.baseQ.startsWith("Martyria:")
      ? `martirie ${noteLabelRo(composition.baseQ.slice("Martyria:".length))}`
      : composition.baseQ.startsWith("ModeKey:")
        ? "martirie inițială"
        : composition.baseQ.startsWith("Symbol:")
          ? composition.baseQ.slice("Symbol:".length)
          : composition.baseQ === "*" ? "simbol" : neumeName(composition.baseQ));
  return `${host}${parts.length ? ` + ${parts.join(", ")}` : ""}, spațiere ${composition.gapMm.toLocaleString("ro-RO")} mm`;
}

export function sideForPart(target: OffsetTarget, value: string): string {
  return offsetSide(target, value);
}

// ---- Planșa pe selecția din partitură ----
// Fiecare element al partiturii se poate selecta pe planșă: forma
// lui exactă (semn bazic + toate părțile prezente, cu valorile și
// deplasările scrise) devine compunerea de pe planșă, iar
// modificarea ei se aplică înapoi pe selecție — o neumă sau un
// interval întreg — nu doar ca presetare pentru toată partitura.

/** Compunerea exactă a unui element din partitură, pentru planșă:
 *  gazda e elementul însuși, părțile sunt cele prezente pe el, cu
 *  valoarea canonică și deplasarea scrisă. Nimic inventat, nimic
 *  pierdut: semnul secundar/terțiar călătorește cu valoarea lui. */
export function compositionFromElement(
  el: ScoreElement, gapMm: number,
): SignComposition {
  const baseQ = elementBaseKey(el);
  const parts = presentOffsetTargets(el).map((target) => {
    const value = offsetSignValue(el, target);
    return {
      target, value,
      side: offsetSide(target, value),
      offsetSteps: clampOffset(el.offsets?.[target] ?? 0),
    };
  });
  return {
    baseQ,
    host: { ...el },
    parts,
    gapMm: clampNeumeGapMm(gapMm),
  };
}

/** Familia elementului pentru aplicarea pe selecție: neumele se
 *  modifică între ele, martiriile (inclusiv inițiala) între ele,
 *  semnele de sine stătătoare între ele. Restul (text, bară,
 *  inițială decorativă, sfârșit de pagină) nu primește compunere. */
function selectionFamily(el: ScoreElement): string {
  if (el.type === "note") return "note";
  if (el.type === "martyria" || el.type === "modekey") return "martyria";
  if (el.type === "symbol") return "symbol";
  return el.type;
}

function setPartField(
  el: ScoreElement, target: OffsetTarget, value: string | undefined,
): void {
  switch (target) {
    case "gorgon": el.gorgon = value; break;
    case "time": el.time = value; break;
    case "vocal": el.vocal = value; break;
    case "fthora": el.fthora = value; break;
    case "accidental": el.accidental = value; break;
    case "ison": el.ison = value; break;
    case "vareia": el.vareia = value ? true : undefined; break;
    case "stavros": el.stavros = value ? true : undefined; break;
    case "breath": el.breath = value ? true : undefined; break;
    case "secondaryGorgon": el.secondaryGorgon = value; break;
    case "secondaryFthora": el.secondaryFthora = value; break;
    case "tertiaryFthora": el.tertiaryFthora = value; break;
    case "secondaryAccidental": el.secondaryAccidental = value; break;
    case "tertiaryAccidental": el.tertiaryAccidental = value; break;
    case "root": el.rootSign = value; break;
    case "tempo":
      // Cele trei câmpuri tempo sunt mutual exclusive în Neanes.
      el.tempo = value?.endsWith("Above") ? value : undefined;
      el.tempoLeft = value && !value.endsWith("Above") ? value : undefined;
      el.tempoRight = undefined;
      break;
    case "base": break;
  }
}

/** Aplică modificarea făcută pe planșă înapoi pe selecția din
 *  partitură, ca diferență față de compunerea inițială a elementului
 *  selectat: părțile adăugate/schimbate se scriu cu valoarea și
 *  deplasarea lor, părțile scoase se șterg, semnul bazic schimbat
 *  înlocuiește neuma/nota martiriei/semnul. Ce nu s-a atins pe
 *  planșă nu se atinge în partitură — pe un interval, fiecare
 *  element își păstrează restul semnelor. Combinațiile interzise
 *  nu se scriu (se numără ca blocate), elementele din altă familie
 *  se sar și se numără. */
export function applyCompositionDiffToSelection(
  elements: ScoreElement[],
  indices: number[],
  original: SignComposition,
  next: SignComposition,
): {
  elements: ScoreElement[]; changed: number; matched: number;
  skipped: number; blocked: number;
} {
  const wanted = new Set(indices);
  const family = original.host
    ? selectionFamily(original.host as ScoreElement) : "note";
  const originalParts = new Map(original.parts.map((p) => [p.target, p]));
  const nextParts = new Map(next.parts.map((p) => [p.target, p]));
  let changed = 0;
  let matched = 0;
  let skipped = 0;
  let blocked = 0;
  const result = elements.map((el, index) => {
    if (!wanted.has(index)) return el;
    if (selectionFamily(el) !== family
      || family === "text" || family === "barline"
      || family === "dropcap" || family === "pagebreak") {
      skipped += 1;
      return el;
    }
    matched += 1;
    const edited: ScoreElement = { ...el };
    const offsets = { ...(el.offsets ?? {}) };
    // Semnul bazic schimbat pe planșă înlocuiește gazda.
    if (next.baseQ !== original.baseQ) {
      if (family === "note") edited.q = next.baseQ;
      else if (family === "martyria" && next.baseQ.startsWith("Martyria:")) {
        edited.note = next.baseQ.slice("Martyria:".length);
      } else if (family === "symbol" && next.baseQ.startsWith("Symbol:")) {
        edited.content = next.baseQ.slice("Symbol:".length);
      }
    }
    for (const part of next.parts) {
      const before = originalParts.get(part.target);
      const valueChanged = !before || before.value !== part.value;
      const stepsChanged = !before
        || before.offsetSteps !== part.offsetSteps;
      if (!valueChanged && !stepsChanged) continue;
      if (part.target !== "base" && valueChanged) {
        if (edited.type === "note"
          && modifierBlockReason(edited.q, part.target, part.value)) {
          blocked += 1;
          continue;
        }
        setPartField(edited, part.target, part.value || undefined);
      }
      if (part.offsetSteps === 0) delete offsets[part.target];
      else offsets[part.target] = clampOffset(part.offsetSteps);
    }
    for (const part of original.parts) {
      if (part.target === "base" || nextParts.has(part.target)) continue;
      setPartField(edited, part.target, undefined);
      delete offsets[part.target];
    }
    edited.offsets = cleanOffsets(offsets);
    if (JSON.stringify(edited) === JSON.stringify(el)) return el;
    changed += 1;
    return edited;
  });
  return { elements: result, changed, matched, skipped, blocked };
}
