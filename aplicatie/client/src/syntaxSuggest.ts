// Subagentul „Sintaxă neumatică” la scriere: din modelul învățat pe
// documentele cu cântări liturgice (succesiuni, trigrame, formule de
// cadență, silabă–neumă) sugerează următoarele neume/formule
// probabile, cu sursa frazei. Nu scrie singur: Stefan apasă o
// sugestie sau o ignoră, iar alegerea devine lecție în istoric.
import type { ApiResponse } from "./api";
import type { api } from "./api";
import { neumeName, type ScoreElement } from "./neumes";

export type SyntaxModel = ApiResponse<typeof api, "getSyntaxModel">;

export type SyntaxSuggestion = {
  id: string;
  sequence: string[];
  label: string;
  detail: string;
  count: number;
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
  const prev = phrase[phrase.length - 2];
  const suggestions: SyntaxSuggestion[] = [];
  const seen = new Set<string>();

  const push = (sequence: string[], count: number, source: string, why: string) => {
    const key = sequence.join(" ");
    if (seen.has(key) || sequence.length === 0) return;
    seen.add(key);
    suggestions.push({
      id: key,
      sequence,
      label: sequence.map((q) => neumeName(q)).join(" → "),
      detail: `${why} · ${count}× în corpus · sursa: ${source}`,
      count,
      source,
    });
  };

  // 1) Trigrama: ultimele două neume -> următoarea.
  if (prev?.q) {
    const from = `${prev.q} ${last.q}`;
    for (const t of model.trigrams.filter((x) => x.from === from).slice(0, 2)) {
      push([t.to], t.count, t.source,
        `după ${neumeName(prev.q)} → ${neumeName(last.q)}`);
    }
  }
  // 2) Silaba curentă -> neuma următoare (legătura silabă–neumă).
  const syllable = last.lyrics?.trim().toLowerCase();
  if (syllable) {
    for (const s of model.syllableNext
      .filter((x) => x.syllable === syllable).slice(0, 1)) {
      push([s.to], s.count, s.source, `după silaba «${syllable}»`);
    }
  }
  // 3) Bigramă simplă.
  for (const t of model.transitions.filter((x) => x.from === last.q).slice(0, 3)) {
    push([t.to], t.count, t.source, `după ${neumeName(last.q)}`);
  }
  // 4) Formulă de cadență care începe cu neuma curentă: restul formulei.
  for (const formula of model.formulas) {
    if (formula.sequence[0] === last.q && formula.sequence.length >= 3) {
      push(formula.sequence.slice(1), formula.count, formula.source,
        `formula de cadență${formula.syllables ? ` «${formula.syllables}»` : ""}`);
      break;
    }
  }
  return suggestions
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);
}
