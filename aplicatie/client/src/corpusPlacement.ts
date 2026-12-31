// Așezarea conform corpusului: fiecare element (căsuță) din partitură
// e comparat cu modelele din corpusul lui Stefan și reașezat după ele:
//   1. partiturile încărcate + imaginile de referință — gorgonul
//      deasupra semnului de bază (sub oligon doar fără sprijin
//      dedesubt, și pe kentemata singură), klasma în partea ei,
//      semnele temporale pe componenta purtătoare, fără acoperirea
//      neumei de bază (regulile din neumes.ts, extrase din acele
//      partituri);
//   2. corpusul normativ Theoreticon Mega — combinațiile interzise de
//      carte se scot, martiriile primesc rădăcina genului glasului,
//      isonul de pornire urmează glasul; fiecare schimbare citează
//      regula și pagina;
//   3. corecțiile confirmate ale lui Stefan (preseturile de așezare)
//      — modelul lui personal, aplicat tuturor căsuțelor de același
//      fel. Corecțiile noi pe care le face după aceea intră în istoric
//      și devin, la rândul lor, model pentru așezările viitoare.
// Ce nu se poate decide sigur (semne nesigure, martirii care nu cad pe
// intervale, kentemata singură) nu se inventează: rămâne raportat ca
// „de verificat psaltic”, fără modificare.
import {
  NEUME_GAP_STANDARD_MM, formatGapMm,
  canonicalizeElement, cleanOffsets, modifierBlockReason, neumeName,
  elementBaseKey, normalizeNoteModifiers, offsetComboKey, offsetSide,
  offsetSignValue,
  presentOffsetTargets, repositionElement,
  type OffsetTarget, type ScoreElement,
} from "./neumes";
import { martyriaRootFor, martyriaScaleFor, type ModeVariant } from "./modes";
import { verifyScoreTheory } from "./theoryVerify";

export type CorpusPreset = {
  comboKey: string;
  baseQ: string;
  signKind: string;
  signValue: string;
  side: string;
  offsetSteps: number;
  samples: number;
  status: string;
};

export type CorpusChange = {
  index: number;
  elementId: string;
  label: string;
  reasons: Array<{ text: string; source: string }>;
};

export type CorpusPlacementResult = {
  elements: ScoreElement[];
  changes: CorpusChange[];
  checked: number;
  conform: number;
  warnings: string[];
  confirmedPresets: number;
};

const REFERENCE_MODEL =
  "regula extrasă din partiturile-model din corpus și din imaginile de referință ale lui Stefan";

function elementLabel(el: ScoreElement): string {
  if (el.type === "note") {
    return `${neumeName(el.q)}${el.lyrics ? ` «${el.lyrics}»` : ""}`;
  }
  if (el.type === "martyria") return `martirie ${el.note ?? "Pa"}`;
  if (el.type === "modekey") return `martirie inițială ${el.content ?? ""}`.trim();
  if (el.type === "text") return `text «${(el.content ?? "").slice(0, 32)}»`;
  if (el.type === "dropcap") return `inițială ${el.content ?? ""}`;
  if (el.type === "barline") return "bară";
  if (el.type === "symbol") return "semn de sine stătător";
  return el.type;
}

// Citarea din Theoreticon Mega pentru combinația interzisă scoasă.
function forbiddenCitation(field: string, value: string): string {
  const v = value.toLowerCase();
  if (field === "time" && v.startsWith("klasma")) {
    return "Theoreticon Mega TM-II-B-120-2 · PDF 70 · §120";
  }
  if (field === "time" && /^(apli|hapli|dipli|tripli|tetrapli)/.test(v)) {
    return "Theoreticon Mega TM-II-B-119-9 · PDF 70 · §119";
  }
  if (field === "gorgon" && /(argon|hemiolion)/.test(v)) {
    return "Theoreticon Mega TM-II-B-126-2 · PDF 72 · §126";
  }
  if (field === "vareia") return "Theoreticon Mega TM-II-C-130-2 · PDF 74 · §130";
  if (field === "vocal" && v.includes("omalon")) {
    return "Theoreticon Mega TM-II-C-131-2 · PDF 74 · §131";
  }
  if (field === "vocal" && v.includes("psifiston")) {
    return "Theoreticon Mega TM-II-C-133-2 · PDF 74-75 · §133";
  }
  return "regula de combinație din corpusul normativ / practica Neanes";
}

const FIELD_LABEL: Record<string, string> = {
  gorgon: "gorgonul", time: "semnul temporal", vocal: "expresia vocală",
  vareia: "vareia",
};

export function placeAccordingToCorpus(
  elements: ScoreElement[],
  options: {
    presets: CorpusPreset[];
    variant: ModeVariant;
  },
): CorpusPlacementResult {
  const { variant } = options;
  const confirmed = new Map(
    options.presets
      .filter((p) => p.status === "confirmat" || p.status === "corectat")
      .map((p) => [p.comboKey, p]),
  );
  const variantCitation = variant.citations[0]
    ? `Theoreticon Mega ${variant.citations[0].rule} · PDF ${variant.citations[0].pdf} · ${variant.citations[0].para}`
    : "corpusul normativ Theoreticon Mega";
  const hasModeKey = elements.some((el) => el.type === "modekey");
  const firstNoteIndex = elements.findIndex((el) => el.type === "note");
  const changes: CorpusChange[] = [];

  const placed = elements.map((original, index) => {
    const reasons: Array<{ text: string; source: string }> = [];
    const addReason = (reason: string, source: string) => {
      if (!reasons.some((r) => r.text === reason)) {
        reasons.push({ text: reason, source });
      }
    };

    let el = canonicalizeElement({ ...original });

    if (el.type === "note") {
      // 1) Partea semnelor temporale, ca în partiturile-model.
      const repositioned = repositionElement(el);
      if (el.gorgon === "Gorgon_Bottom" && repositioned.gorgon === "Gorgon_Top") {
        addReason(
          "gorgonul a urcat deasupra semnului de bază (dedesubt stă doar la oligonul fără sprijin dedesubt și la kentemata singură)",
          REFERENCE_MODEL,
        );
      }
      if (el.time?.startsWith("Klasma") && repositioned.time !== el.time) {
        addReason(
          repositioned.time
            ? `klasma a trecut ${repositioned.time === "Klasma_Bottom" ? "dedesubt" : "deasupra"}, în partea ei pentru ${neumeName(el.q)}`
            : `klasma a fost scoasă de pe ${neumeName(el.q)}, unde nu are voie`,
          repositioned.time ? REFERENCE_MODEL : forbiddenCitation("time", el.time),
        );
      }
      el = repositioned;

      // 2) Combinațiile interzise de carte se scot, cu citare.
      const normalized = normalizeNoteModifiers(el);
      for (const field of ["gorgon", "time", "vocal"] as const) {
        const before = el[field];
        if (before && !normalized[field]) {
          // Dacă semnul ridicat la pasul 1 e scos aici ca interzis,
          // motivul ridicării nu mai are sens în raport.
          for (let i = reasons.length - 1; i >= 0; i -= 1) {
            if (field === "gorgon" && reasons[i]?.text.startsWith("gorgonul a urcat")) {
              reasons.splice(i, 1);
            }
          }
          const blocked = modifierBlockReason(el.q, field, before);
          addReason(
            `${FIELD_LABEL[field]} (${before}) a fost scos de pe ${neumeName(el.q)}${blocked ? `: ${blocked}` : ""}`,
            forbiddenCitation(field, before),
          );
        }
      }
      if (el.vareia && !normalized.vareia) {
        addReason(
          `vareia a fost scoasă de pe ${neumeName(el.q)}: vareia se pune la toate caracterele, afară de kentemata`,
          forbiddenCitation("vareia", "Vareia"),
        );
      }
      el = normalized;

      // Isonul de pornire urmează glasul, când lipsește pe prima neumă.
      if (hasModeKey && index === firstNoteIndex && !el.ison) {
        el = { ...el, ison: variant.ison };
        addReason(
          `isonul de pornire ${variant.ison} a fost pus pe prima neumă, după glasul ${variant.label}`,
          variantCitation,
        );
      }
    }

    if (el.type === "martyria" || el.type === "modekey") {
      // Martirie curată, roșie, cu rădăcina genului din Theoreticon.
      // O rădăcină deja scrisă diferit nu se suprascrie: poate fi o
      // modulație (fthora) voită de psalt.
      const note = el.note ?? variant.initialNote;
      const root = martyriaRootFor(variant, note);
      const scale = martyriaScaleFor(variant);
      const patch: Partial<ScoreElement> = {};
      if (!el.rootSign) patch.rootSign = root;
      if (!el.scale) patch.scale = scale;
      if (el.type === "modekey" && !el.variant) patch.variant = variant.id;
      if (Object.keys(patch).length > 0) {
        el = { ...el, ...patch };
        // Doar rădăcina lipsă e schimbare vizibilă; scara/varianta sunt
        // metadate și nu se raportează ca o corecție a partiturii.
        if (patch.rootSign) {
          addReason(
            `martiria ${note} a primit rădăcina genului (${root}), curată și roșie`,
            variantCitation,
          );
        }
      }
    }

    // 3) Corecțiile confirmate ale lui Stefan, ca model personal:
    // deplasarea fină sus/jos a fiecărei părți din căsuță urmează
    // presetul confirmat pentru combinația exactă.
    const offsets = { ...(el.offsets ?? {}) };
    let offsetsChanged = false;
    for (const target of presentOffsetTargets(el)) {
      const signValue = offsetSignValue(el, target);
      if (target !== "base" && !signValue) continue;
      const side = offsetSide(target, signValue);
      const comboKey = offsetComboKey(
        elementBaseKey(el), target, signValue, side);
      // Presetarea exactă a purtătoarei, altfel cea a simbolului
      // reglat ca semn în sine pe Planșă ("*").
      const preset = confirmed.get(comboKey)
        ?? (target === "base" ? undefined
          : confirmed.get(offsetComboKey("*", target, signValue, side)));
      if (!preset) continue;
      const current = offsets[target as OffsetTarget] ?? 0;
      if (current === preset.offsetSteps) continue;
      if (preset.offsetSteps === 0) delete offsets[target as OffsetTarget];
      else offsets[target as OffsetTarget] = preset.offsetSteps;
      offsetsChanged = true;
      addReason(
        `așezarea fină a urmat corecția ta confirmată (${preset.offsetSteps > 0 ? "+" : ""}${preset.offsetSteps} trepte, din ${preset.samples} ${preset.samples === 1 ? "probă" : "probe"})`,
        "istoricul tău de învățare — preset confirmat de tine",
      );
    }
    if (offsetsChanged) el = { ...el, offsets: cleanOffsets(offsets) };

    const stripMeta = (item: ScoreElement) => {
      const { scale: _scale, variant: _variant, ...rest } = item;
      return JSON.stringify(rest);
    };
    if (stripMeta(el) !== stripMeta(original)) {
      changes.push({
        index, elementId: el.id, label: elementLabel(el), reasons,
      });
    }
    return el;
  });

  // Ce rămâne de judecat psaltic nu se modifică automat.
  const warnings = verifyScoreTheory(placed)
    .filter((finding) => finding.severity !== "sugestie"
      || finding.message.includes("nesigur"))
    .slice(0, 6)
    .map((finding) => `${finding.message} [${finding.citation}]`);

  return {
    elements: placed,
    changes,
    checked: elements.length,
    conform: elements.length - changes.length,
    warnings,
    confirmedPresets: confirmed.size,
  };
}

// Raportul citit de Stefan în chat: câte căsuțe s-au comparat, câte s-au
// schimbat și de ce, grupat pe motiv, cu sursa fiecărui motiv.
export function corpusPlacementReport(
  result: CorpusPlacementResult,
  options: { corpusTitles: string[]; gapMmBefore: number; dryRun?: boolean },
): string {
  const models = [
    options.corpusTitles.length > 0
      ? `regulile extrase din partiturile tale din corpus (${options.corpusTitles.slice(0, 4).join("; ")}${options.corpusTitles.length > 4 ? ` și încă ${options.corpusTitles.length - 4}` : ""}) și din imaginile de referință`
      : "regulile extrase din imaginile de referință",
    "regulile din corpusul normativ Theoreticon Mega",
    result.confirmedPresets > 0
      ? `corecțiile tale confirmate (${result.confirmedPresets} ${result.confirmedPresets === 1 ? "preset" : "preseturi"})`
      : "istoricul tău de învățare",
  ].join(", ");
  const lines: string[] = [
    `Am comparat fiecare dintre cele ${result.checked} căsuțe cu ${models}.`,
  ];
  if (options.gapMmBefore !== NEUME_GAP_STANDARD_MM) {
    lines.push(options.dryRun
      ? `Spațierea dintre căsuțe ar reveni la standard: ${formatGapMm(NEUME_GAP_STANDARD_MM)} mm (acum e ${formatGapMm(options.gapMmBefore)} mm).`
      : `Spațierea dintre căsuțe a revenit la standard: ${formatGapMm(NEUME_GAP_STANDARD_MM)} mm (era ${formatGapMm(options.gapMmBefore)} mm).`);
  }
  if (result.changes.length === 0 && options.gapMmBefore === NEUME_GAP_STANDARD_MM) {
    lines.push(
      "Toate căsuțele erau deja așezate conform corpusului — nu am schimbat nimic.");
  } else if (result.changes.length > 0) {
    lines.push(options.dryRun
      ? `Aș reașeza ${result.changes.length} ${result.changes.length === 1 ? "căsuță" : "căsuțe"}; ${result.conform} ${result.conform === 1 ? "e deja conformă" : "sunt deja conforme"}. De ce:`
      : `Am reașezat ${result.changes.length} ${result.changes.length === 1 ? "căsuță" : "căsuțe"}; ${result.conform} ${result.conform === 1 ? "era deja conformă" : "erau deja conforme"}. De ce:`);
    const groups = new Map<string, { count: number; examples: string[] }>();
    for (const change of result.changes) {
      change.reasons.forEach(({ text, source }) => {
        const key = `${text} [${source}]`;
        const group = groups.get(key) ?? { count: 0, examples: [] };
        group.count += 1;
        if (group.examples.length < 3) {
          group.examples.push(`poziția ${change.index + 1} (${change.label})`);
        }
        groups.set(key, group);
      });
    }
    for (const [key, group] of groups) {
      lines.push(`• ${group.count}× ${key} — ex. ${group.examples.join(", ")}.`);
    }
  }
  if (result.warnings.length > 0) {
    lines.push("Rămân de verificat psaltic, fără modificare automată:");
    for (const warning of result.warnings) lines.push(`• ${warning}`);
  }
  if (result.changes.length > 0 || options.gapMmBefore !== NEUME_GAP_STANDARD_MM) {
    lines.push(options.dryRun
      ? "Nu am aplicat nimic: sunt student și învăț de la tine. Dacă ești de acord, apasă „Aplică totuși” sau comută pe Administrator din rotița chatului; corecțiile tale intră în istoric ca lecții pentru mine."
      : "Schimbarea a intrat în istoric. Dacă o căsuță nu stă cum vrei, corecteaz-o cu Mai sus / Mai jos: corecția ta devine model pentru așezările viitoare. Undo (Setări > Avansat) readuce starea dinainte.");
  }
  return lines.join("\n");
}
