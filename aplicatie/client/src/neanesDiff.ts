// Pipeline Neanes → Kratima: compară două versiuni ale aceleiași
// partituri (element cu element) și descrie activitatea reală de
// scriere a lui Stefan în Neanes: ce a inserat, șters, modificat,
// ce semne temporale a atașat și unde, martirii, silabe, capete de
// rând. Evenimentele intră în memoria activă a subagenților.
// Diferențele față de regula lui Stefan (gorgon sus, 2 mm, justify)
// devin sugestii galbene de aliniere, niciodată corecții automate.
import type { PageSetup, ScoreElement } from "./neumes";

export interface NeanesDiffEvent {
  kind: string;
  summary: string;
}

export interface NeanesDiff {
  inserted: number;
  deleted: number;
  modified: number;
  events: NeanesDiffEvent[];
  alignmentSuggestions: string[];
  summary: string;
}

function signature(el: ScoreElement): string {
  const { id: _id, ...rest } = el as ScoreElement & { id?: string };
  return JSON.stringify(rest);
}

function label(el: ScoreElement): string {
  if (el.type === "note") return el.q ?? "neumă";
  if (el.type === "martyria") return `martirie ${el.note}`;
  if (el.type === "modekey") return "cheie de glas";
  if (el.type === "text") return `text «${(el.content ?? "").slice(0, 24)}»`;
  return el.type;
}

function fieldChanges(before: ScoreElement, after: ScoreElement): string[] {
  const changes: string[] = [];
  const pairs: Array<[string, unknown, unknown]> = [
    ["gorgon/argon", before.gorgon, after.gorgon],
    ["semn temporal", before.time, after.time],
    ["fthora", before.fthora, after.fthora],
    ["alterație", before.accidental, after.accidental],
    ["expresie", before.vocal, after.vocal],
    ["ison", before.ison, after.ison],
    ["vareia", before.vareia, after.vareia],
    ["silabă", before.lyrics, after.lyrics],
    ["melismă", before.melisma, after.melisma],
    ["capăt de rând", before.lineBreak, after.lineBreak],
    ["deplasare", JSON.stringify(before.offsets ?? {}), JSON.stringify(after.offsets ?? {})],
  ];
  for (const [name, a, b] of pairs) {
    if (JSON.stringify(a ?? null) !== JSON.stringify(b ?? null)) {
      changes.push(`${name}: ${a ?? "—"} → ${b ?? "—"}`);
    }
  }
  if (before.q !== after.q && after.type === "note") {
    changes.unshift(`neumă: ${label(before)} → ${label(after)}`);
  }
  return changes;
}

// LCS pe semnăturile elementelor (partiturile au sute de elemente;
// plafonul protejează de fișiere uriașe).
function lcsPairs(a: string[], b: string[]): Array<[number, number]> {
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i]![j] = a[i] === b[j]
        ? (dp[i + 1]![j + 1] ?? 0) + 1
        : Math.max(dp[i + 1]![j] ?? 0, dp[i]![j + 1] ?? 0);
    }
  }
  const pairs: Array<[number, number]> = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { pairs.push([i, j]); i++; j++; }
    else if ((dp[i + 1]![j] ?? 0) >= (dp[i]![j + 1] ?? 0)) i++;
    else j++;
  }
  return pairs;
}

export function diffNeanesVersions(
  before: ScoreElement[],
  after: ScoreElement[],
  fileName: string,
  pageSetup?: PageSetup,
): NeanesDiff {
  const events: NeanesDiffEvent[] = [];
  let inserted = 0;
  let deleted = 0;
  let modified = 0;
  const cap = 1500;
  const a = before.slice(0, cap);
  const b = after.slice(0, cap);
  const pairs = lcsPairs(a.map(signature), b.map(signature));
  const matchedA = new Set(pairs.map(([i]) => i));
  const matchedB = new Set(pairs.map(([, j]) => j));
  const removed = a.filter((_, i) => !matchedA.has(i));
  const added = b.filter((_, j) => !matchedB.has(j));
  // Perechile șters+inserat de același tip = modificare (atașare de
  // semn, silabă, martirie schimbată) — procedeul, nu doar rezultatul.
  const usedAdded = new Set<number>();
  for (const oldEl of removed) {
    const idx = added.findIndex((el, k) => !usedAdded.has(k) && el.type === oldEl.type);
    if (idx >= 0) {
      usedAdded.add(idx);
      const newEl = added[idx]!;
      const changes = fieldChanges(oldEl, newEl);
      modified++;
      const kind = newEl.type === "martyria" ? "neanes_martirii"
        : changes.some((c) => c.startsWith("silabă") || c.startsWith("melismă")) ? "neanes_silaba"
        : changes.some((c) => c.startsWith("semn temporal") || c.startsWith("gorgon")) ? "neanes_asezare"
        : "neanes_modificat";
      events.push({
        kind,
        summary: `Neanes (${fileName}): ${label(newEl)} — ${changes.join("; ") || "modificat"}`,
      });
    } else {
      deleted++;
      events.push({ kind: "neanes_stergere", summary: `Neanes (${fileName}): a șters ${label(oldEl)}` });
    }
  }
  added.forEach((el, k) => {
    if (usedAdded.has(k)) return;
    inserted++;
    const kind = el.type === "martyria" ? "neanes_martirii" : "neanes_inserat";
    const extra = [
      el.gorgon ? `cu ${el.gorgon}` : el.time ? `cu ${el.time}` : "",
      el.lyrics ? `silaba «${el.lyrics}»` : "",
      el.lineBreak ? "capăt de rând" : "",
    ].filter(Boolean).join(", ");
    events.push({
      kind,
      summary: `Neanes (${fileName}): a inserat ${label(el)}${extra ? ` (${extra})` : ""}`,
    });
  });
  // Sugestii galbene de aliniere față de regula lui Stefan.
  const alignmentSuggestions: string[] = [];
  const gorgonBelow = after.filter((el) =>
    el.type === "note" && /below/i.test(el.gorgon ?? "")).length;
  if (gorgonBelow > 0) {
    alignmentSuggestions.push(
      `${gorgonBelow} gorgon sub neumă în fișierul Neanes — regula ta e gorgonul deasupra (sub oligon doar fără sprijin dedesubt). Sugestie galbenă de aliniere, fără corecție automată.`);
  }
  if (pageSetup && pageSetup.neumeGapMm !== 2) {
    alignmentSuggestions.push(
      `Spațierea din fișier e ${pageSetup.neumeGapMm} mm — regula ta e 2 mm între neume.`);
  }
  if (pageSetup && pageSetup.justify === false) {
    alignmentSuggestions.push("Rândurile din fișier nu sunt în justify — regula ta e justify pe rânduri complete.");
  }
  const summary = before.length === 0
    ? `Neanes (${fileName}): versiune nouă, ${after.length} elemente — subagenții au memorat structura.`
    : `Neanes (${fileName}): ${inserted} inserate, ${deleted} șterse, ${modified} modificate — activitatea a intrat în memoria activă a subagenților.`;
  return { inserted, deleted, modified, events: events.slice(0, 60), alignmentSuggestions, summary };
}
