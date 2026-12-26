// Curriculum de programare pentru modelul local Qwen (cererea lui
// Stefan, 26 dec 2026): „Să-l înveți pe modelul local DIEZ limbaj de
// programare și să îi dai accesul să aibă capacitatea de a-și scrie
// propriul cod pentru a se îmbunătăți cu acordul creatorului.”
//
// Zece limbaje relevante pentru Kratima și pentru unealta din jurul
// ei. Fiecare limbaj are concepte, un exemplu din codul Kratima
// însuși (fișierul real unde se vede tiparul) și exerciții cu
// evaluare măsurată determinist (verificări de conținut pe răspuns,
// scor procentual per limbaj — nimic inventat: fără răspuns trimis,
// scorul e „nemăsurat”). Lecțiile intră în antrenarea de noapte pe
// subseturi (2 limbaje pe noapte, rotație după ziua anului), prin
// ciclul de antrenare existent; progresul și scorurile se văd în
// Dezvoltator. Codul propus de model nu se aplică singur: intră în
// coada Administratorului cu diff, teste și scor înainte/după, iar
// aplicarea cere acordul creatorului (Stefan) — vezi acțiunile
// proposeCodePatch / decideCodeProposal din actions.ts.

import { eq } from "drizzle-orm";
import type { Ctx } from "@hatch/space-sdk";
import * as schema from "./schema";

export type CodeExercise = {
  id: string;
  prompt: string;
  // Verificări deterministe pe răspuns: fiecare grup e o alternativă
  // acceptată (oricare termen din grup contează). Scorul = grupuri
  // trecute / grupuri totale.
  checks: string[][];
};

export type CodeLanguage = {
  id: string;
  name: string;
  why: string;
  concepts: string[];
  kratimaExample: { file: string; lesson: string };
  exercises: CodeExercise[];
};

export const CODE_CURRICULUM: CodeLanguage[] = [
  {
    id: "typescript",
    name: "TypeScript",
    why: "Limbajul Kratimei: client React, acțiuni server tipizate, scheme Zod.",
    concepts: [
      "tipuri stricte, noUncheckedIndexedAccess: indexarea dă T | undefined, se păzește cu ?? / ?.",
      "import type pentru tipuri (verbatimModuleSyntax)",
      "uniuni discriminate pentru acțiuni (kind: \"neume\" | \"modifier\" | …)",
      "funcții pure testabile pentru reguli (neumes.ts), UI separat",
    ],
    kratimaExample: {
      file: "client/src/neanesKeyboard.ts",
      lesson: "KeyboardAction e o uniune discriminată; keyboardAction(category, key, shift) e pură și se testează fără UI.",
    },
    exercises: [
      {
        id: "ts-uniune",
        prompt: "Scrie o uniune discriminată MeasureAction cu variantele set (value: string) și clear, plus o funcție apply care o tratează exhaustiv.",
        checks: [["type", "interface"], ["kind"], ["set"], ["clear"], ["switch", "if"]],
      },
      {
        id: "ts-index",
        prompt: "Ai const items: string[]. Scrie cod sigur care ia items[0] fără non-null assertion și întoarce \"—\" când lipsește.",
        checks: [["??", "?.", "undefined"], ["items[0]"]],
      },
    ],
  },
  {
    id: "javascript",
    name: "JavaScript",
    why: "Editorul local offline (index.html autonom) și logica din browser.",
    concepts: [
      "evenimente DOM, delegare, preventDefault doar pe combinațiile tratate",
      "localStorage cu normalizare la citire, niciodată încredere oarbă în date",
      "funcții mici, fără framework, în copia locală Windows",
    ],
    kratimaExample: {
      file: "client/src/localWorkspace.ts",
      lesson: "Editorul local oglindește webul în JS simplu: tastatură, istoric Undo/Redo, export .byzx — aceleași reguli, fără dependențe.",
    },
    exercises: [
      {
        id: "js-eveniment",
        prompt: "Scrie un handler keydown care ignoră câmpurile INPUT/TEXTAREA/SELECT și tratează cifra 2 doar în afara lor.",
        checks: [["keydown", "addEventListener"], ["INPUT"], ["TEXTAREA"], ["preventDefault"]],
      },
    ],
  },
  {
    id: "python",
    name: "Python",
    why: "Pipeline-ul de corpus: extragere, agregare, generare de seturi de date.",
    concepts: [
      "scripturi deterministe, idempotente, cu raport la final",
      "JSON/JSONL ca format de schimb între etape",
      "măsurare pe set-test neatins, niciodată antrenare pe test",
    ],
    kratimaExample: {
      file: "scripts/generate-reading-dataset.py",
      lesson: "Setul imagine→structură se generează cu split train/test fix și încredere ca pondere, nu ca adevăr.",
    },
    exercises: [
      {
        id: "py-jsonl",
        prompt: "Scrie o funcție Python care citește un JSONL și întoarce câte rânduri au câmpul split == \"test\".",
        checks: [["def "], ["json"], ["split"], ["test"], ["return"]],
      },
    ],
  },
  {
    id: "rust",
    name: "Rust",
    why: "Motorul local și uneltele rapide, sigure pe memorie (llama.cpp în jur).",
    concepts: [
      "ownership și borrowing: o singură scriere, multe citiri",
      "Result<T, E> în loc de excepții; ? propagă eroarea",
      "enum cu date = uniunile discriminate din TypeScript, dar exhaustive prin match",
    ],
    kratimaExample: {
      file: "client/src/neumes.ts (tiparul, în TS)",
      lesson: "ScoreElement cu câmpuri opționale ar fi în Rust un enum Note/Martyria/Text — compilatorul cere toate cazurile.",
    },
    exercises: [
      {
        id: "rs-result",
        prompt: "Scrie o funcție Rust parse_beats(s: &str) -> Result<u8, String> care acceptă doar 2..=12.",
        checks: [["fn "], ["Result"], ["Ok", "Err"], ["2", "12"]],
      },
    ],
  },
  {
    id: "go",
    name: "Go",
    why: "Servicii mici, concurență simplă, binare unice pentru unelte.",
    concepts: [
      "goroutine + channel pentru piste paralele, ca cele 8 piste de antrenare",
      "erori ca valori, întoarse explicit",
      "structuri și interfețe mici, compoziție peste moștenire",
    ],
    kratimaExample: {
      file: "server/src/training.ts (tiparul, în TS)",
      lesson: "Pistele simultane cu Promise.allSettled = în Go, goroutine-uri cu rezultate colectate pe canal, o pistă căzută nu le oprește pe celelalte.",
    },
    exercises: [
      {
        id: "go-canal",
        prompt: "Scrie în Go două goroutine-uri care trimit rezultate pe un canal și colectează ambele valori.",
        checks: [["go func", "go "], ["chan"], ["<-"]],
      },
    ],
  },
  {
    id: "cpp",
    name: "C++",
    why: "llama.cpp și randarea rapidă: motorul modelului local e C++.",
    concepts: [
      "RAII: resursa se eliberează la ieșirea din scop",
      "referințe const pentru citire fără copiere",
      "măsurare înainte de optimizare: profil, nu presupunere",
    ],
    kratimaExample: {
      file: "motorul local (llama.cpp, descărcat automat)",
      lesson: "Modelul Qwen rulează prin llama.cpp: cuantizare GGUF, cache de prompt, fire CPU după procesor.",
    },
    exercises: [
      {
        id: "cpp-raii",
        prompt: "Explică și arată cu cod scurt RAII: o clasă care deschide un fișier în constructor și îl închide în destructor.",
        checks: [["class", "struct"], ["~"], ["constructor", "deschide", "open"]],
      },
    ],
  },
  {
    id: "csharp",
    name: "C#",
    why: "Unelte Windows și automatizări pe PC-ul lui Stefan.",
    concepts: [
      "using pentru eliberarea resurselor (IDisposable)",
      "async/await pentru I/O fără blocarea UI",
      "LINQ pentru transformări de liste, ca map/filter în TS",
    ],
    kratimaExample: {
      file: "client/src/localWorkspace.ts (pipeline PowerShell generat)",
      lesson: "Pe Windows, pipeline-ul citește .byzx și compară cu setul-test; același tipar în C# ar fi async + using pe fișiere.",
    },
    exercises: [
      {
        id: "cs-async",
        prompt: "Scrie o metodă async C# care citește un fișier text cu using și întoarce numărul de linii.",
        checks: [["async"], ["await"], ["using"], ["Task"]],
      },
    ],
  },
  {
    id: "java",
    name: "Java",
    why: "Aplicații mari, tipizare strictă, ecosistem matur de unelte.",
    concepts: [
      "interfețe și implementări separate; dependențe prin constructor",
      "record pentru date imutabile, ca tipurile din Kratima",
      "excepții verificate vs. neverificate: eroarea face parte din contract",
    ],
    kratimaExample: {
      file: "server/src/actions.ts (tiparul, în TS)",
      lesson: "Fiecare acțiune are schemă de cerere/răspuns: în Java ar fi un record + validare la graniță, ca Zod aici.",
    },
    exercises: [
      {
        id: "java-record",
        prompt: "Definește un record Java MeasureNumber(int beats) care respinge valorile în afara 2..12 în constructorul compact.",
        checks: [["record"], ["beats"], ["throw", "IllegalArgumentException"]],
      },
    ],
  },
  {
    id: "sql",
    name: "SQL",
    why: "Baza Kratimei: documente, lecții, memorie activă, coada de propuneri.",
    concepts: [
      "migrări înainte, niciodată editarea unei migrări aplicate",
      "index pe coloanele de căutare; EXPLAIN înainte de ghicit",
      "idempotență: aceeași inserare repetată nu dublează rândurile (hash unic)",
    ],
    kratimaExample: {
      file: "server/src/schema.ts + drizzle/",
      lesson: "agent_memory ține lecțiile și coada de cod; hash-ul face inserările idempotente la fiecare ciclu.",
    },
    exercises: [
      {
        id: "sql-coada",
        prompt: "Scrie un SELECT care ia propunerile de cod în așteptarea acordului, cele mai noi primele, limitat la 10.",
        checks: [["select"], ["where"], ["order by"], ["limit"]],
      },
    ],
  },
  {
    id: "bash-powershell",
    name: "Bash / PowerShell",
    why: "Pipeline-ul local Windows și automatizările din workspace.",
    concepts: [
      "script idempotent: rulat de două ori, același rezultat",
      "erori oprite devreme ($ErrorActionPreference / set -e), raport clar",
      "niciodată secrete în scripturi sau în loguri",
    ],
    kratimaExample: {
      file: "DESCHIDE-KRATIMA.bat / ACTUALIZEAZA-KRATIMA.bat (generate)",
      lesson: "Un singur dublu-click deschide editorul + motorul și rulează pipeline-ul doar când e ceva nou, fără pauze.",
    },
    exercises: [
      {
        id: "ps-idempotent",
        prompt: "Scrie PowerShell care creează folderul invatare doar dacă nu există și raportează ce a făcut.",
        checks: [["Test-Path", "if"], ["New-Item", "mkdir"], ["Write-Host", "Write-Output"]],
      },
    ],
  },
];

export const CODE_CURRICULUM_VERSION = "2026-12-26.1";

// Subsetul de noapte: 2 limbaje pe noapte, rotație deterministă după
// ziua anului (Europe/Bucharest prin data locală a serverului nu e
// garantată, deci rotația folosește ziua UTC — subsetul e același
// pentru toată noaptea, indiferent de fus).
export function tonightSubset(date = new Date()): CodeLanguage[] {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const day = Math.floor((date.getTime() - start) / 86_400_000);
  const perNight = 2;
  const offset = (day * perNight) % CODE_CURRICULUM.length;
  return Array.from({ length: perNight }, (_, i) =>
    CODE_CURRICULUM[(offset + i) % CODE_CURRICULUM.length]!)
    .filter(Boolean);
}

// Evaluare măsurată a unui răspuns de exercițiu: procent de grupuri
// de verificări trecute. Determinist, fără model.
export function scoreExercise(
  languageId: string, exerciseId: string, answer: string,
): { score: number; passed: number; total: number } | null {
  const language = CODE_CURRICULUM.find((item) => item.id === languageId);
  const exercise = language?.exercises.find((item) => item.id === exerciseId);
  if (!language || !exercise) return null;
  const text = answer.toLowerCase();
  const passed = exercise.checks.filter((group) =>
    group.some((term) => text.includes(term.toLowerCase()))).length;
  return {
    score: exercise.checks.length
      ? Math.round((passed / exercise.checks.length) * 100) : 0,
    passed,
    total: exercise.checks.length,
  };
}

// Lecțiile subsetului de noapte intră în memoria activă a agentului
// de programare, idempotent pe hash (versiune + limbaj). Apelată din
// ciclul de antrenare; întoarce câte lecții noi au intrat.
export async function ensureCodeCurriculum(ctx: Ctx): Promise<number> {
  const db = ctx.db<typeof schema>();
  const existing = await db.select({ hash: schema.agentMemory.hash })
    .from(schema.agentMemory)
    .where(eq(schema.agentMemory.agent, "programare-model-local"));
  const known = new Set(existing.map((row) => row.hash));
  let added = 0;
  const now = new Date();
  for (const language of tonightSubset(now)) {
    const hash = `curriculum:${CODE_CURRICULUM_VERSION}:${language.id}`;
    if (known.has(hash)) continue;
    await db.insert(schema.agentMemory).values({
      agent: "programare-model-local",
      kind: "lectie_programare",
      title: `Programare ${language.name} — curriculum model local`,
      body: [
        language.why,
        ...language.concepts.map((concept) => `- ${concept}`),
        `Exemplu Kratima (${language.kratimaExample.file}): ${language.kratimaExample.lesson}`,
        ...language.exercises.map((exercise) =>
          `Exercițiu ${exercise.id}: ${exercise.prompt}`),
        "Regula de aur: codul propus nu se aplică singur; diff + teste + scor înainte/după în coada Administratorului, aplicare doar cu acordul creatorului (Stefan).",
      ].join("\n").slice(0, 6000),
      source: "curriculum programare, subset de noapte",
      hash,
      createdAt: now,
      updatedAt: now,
    });
    added += 1;
  }
  return added;
}
