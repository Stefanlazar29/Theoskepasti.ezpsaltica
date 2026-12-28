// Subagentul „Sintaxă neumatică” la scriere: din modelul învățat pe
// documentele cu cântări liturgice (succesiuni, trigrame, formule de
// cadență, silabă–neumă) sugerează următoarele neume/formule
// probabile, cu sursa frazei. Nu scrie singur: Stefan apasă o
// sugestie sau o ignoră, iar alegerea devine lecție în istoric.
import type { ApiResponse } from "./api";
import type { api } from "./api";
import { neumeName, type ScoreElement } from "./neumes";

export type SyntaxModel = ApiResponse<typeof api, "getSyntaxModel">;

// Tabelul măsurat pe cele 7 fișiere Neanes ale lui Stefan (8.814
// note): neuma curentă → cele mai probabile 3 următoare. Validare pe
// fișier scos din antrenare: top-3 prinde 57,2% — atât, nu mai mult.
// Numele din măsurătoare (camelCase byztex) sunt traduse aici în
// enum-ul Neanes: kentimata = Kentemata, oligonKentimataAbove =
// OligonPlusKentemata (forma de sus, frecventă, 2,76%),
// oligonKentimataBelow = KentemataPlusOligon (forma de jos,
// 1,82%), runningElafron = RunningElaphron. Rândul kentemata din
// măsurătoare cade pe aceeași glifă ca kentimata, deci rămâne
// rândul formei frecvente.
const MEASURED_NEXT: Record<string, [string, string, string]> = {
  Apostrophos: ["Apostrophos", "Ison", "Oligon"],
  Ison: ["Ison", "Apostrophos", "Oligon"],
  Oligon: ["Apostrophos", "Ison", "Oligon"],
  Hyporoe: ["Oligon", "Apostrophos", "Kentemata"],
  OligonPlusKentimaBelow: ["Apostrophos", "Hyporoe", "Ison"],
  Kentemata: ["Ison", "Oligon", "OligonPlusKentimaBelow"],
  OligonPlusKentemata: ["Apostrophos", "Ison", "Elaphron"],
  KentemataPlusOligon: ["Apostrophos", "Ison", "OligonPlusKentimaBelow"],
  Petasti: ["Apostrophos", "Hyporoe", "Elaphron"],
  RunningElaphron: ["Oligon", "Ison", "Apostrophos"],
  Elaphron: ["Oligon", "Ison", "OligonPlusKentemata"],
  OligonPlusApostrophosPlusKentemata: ["Apostrophos", "Ison", "Elaphron"],
  OligonPlusIsonPlusKentemata: [
    "Ison", "Apostrophos", "OligonPlusApostrophosPlusKentemata",
  ],
  OligonPlusKentimaAbove: ["Apostrophos", "Ison", "Hyporoe"],
};

const MEASURED_FALLBACK: [string, string, string] = [
  "Apostrophos", "Ison", "Oligon",
];

const Q_CANON: Record<string, string> = {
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
  RunningElafron: "RunningElaphron",
  PetastiPlusIson: "PetastiWithIson",
  PetastiIson: "PetastiWithIson",
};

// Cele 3 continuări probabile după neuma dată, din tabelul măsurat;
// pentru neume din afara tabelului, fallback apostrof–ison–oligon.
export function measuredNext(q: string | undefined): string[] {
  if (!q || q === "Cross" || q === "Breath" || q === "Stavros"
    || q.startsWith("VareiaDotted") || q.startsWith("Leimma")) return [];
  const canon = Q_CANON[q] ?? q;
  return [...(MEASURED_NEXT[canon] ?? MEASURED_FALLBACK)];
}

export function canonNeumeQ(q: string): string {
  return Q_CANON[q] ?? q;
}

export type SyntaxSuggestion = {
  id: string;
  sequence: string[];
  label: string;
  detail: string;
  count: number;
  // Probabilitatea învățată din corpus (count/total), în procente.
  percent?: number;
  source: string;
};

export function syntaxSuggestions(
  model: SyntaxModel | undefined,
  elements: ScoreElement[],
  selectionEnd: number | null,
): SyntaxSuggestion[] {
  if (!model || model.notes < 8) return [];
  const upto = selectionEnd === null
    ? elements.length - 1
    : Math.min(selectionEnd, elements.length - 1);
  // Ultimele neume ale frazei curente (până la selecție).
  const phrase: ScoreElement[] = [];
  for (let i = upto; i >= 0; i -= 1) {
    const el = elements[i];
    if (!el) continue;
    if (el.type === "note" && el.q && el.q !== "Cross" && el.q !== "Breath") {
      phrase.unshift(el);
      if (phrase.length >= 4) break;
    } else if (el.type === "martyria" || el.type === "barline"
      || el.type === "modekey" || el.q === "Cross" || el.q === "Breath") {
      break;
    }
  }
  const last = phrase[phrase.length - 1];
  if (!last?.q) return [];
  const suggestions: SyntaxSuggestion[] = [];
  const seen = new Set<string>();

  const push = (
    sequence: string[], count: number, total: number,
    source: string, why: string,
  ) => {
    const key = sequence.join(" ");
    if (seen.has(key) || sequence.length === 0) return;
    seen.add(key);
    const percent = total > 0 ? Math.round(count / total * 100) : undefined;
    suggestions.push({
      id: key,
      sequence,
      label: sequence.map((q) => neumeName(q)).join(" → "),
      detail: total > 0
        ? `${why} · ${count}× din ${total} în corpus (${percent}%) · sursa: ${source}`
        : `${why} · ${count}× în corpus · sursa: ${source}`,
      count,
      percent,
      source,
    });
  };

  // Primele 3 neume probabile după cea curentă (bigramă învățată din
  // corpusul lui Stefan; plafon măsurat top-3 65,9% pe cele 8.814
  // note Neanes, mai mic pe partitură nouă). Acceptare = o apăsare.
  // 6 candidați: paleta arată primele 3 după filtrul memoriei respinse,
  // ca rândul „Continuă:” să aibă mereu 3 chip-uri când corpusul le are.
  for (const t of model.transitions.filter((x) => x.from === last.q).slice(0, 6)) {
    push([t.to], t.count, t.total, t.source, `după ${neumeName(last.q)}`);
  }
  // Ordonate după probabilitatea învățată, nu după numărul brut:
  // sugestia cea mai probabilă prima, ca scrierea să fie mai rapidă.
  return suggestions
    .sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0)
      || b.count - a.count)
    .slice(0, 6);
}
