// Progresul răspunsurilor și acțiunilor lungi din chat: bară + procent
// vizibil în conversație, pe etape reale (citesc selecția → caut în
// corpus/Theoreticon → compun răspunsul → verific). Procentul e cinstit:
// crește cu timpul petrecut în fiecare etapă și rămâne sub 100% cât timp
// răspunsul nu a sosit; 100% apare doar când răspunsul e gata. În copia
// locală procentul crește cu tokenii primiți prin streaming (același
// aspect, rescris în JS-ul standalone din localWorkspace.ts).
import { useEffect, useRef, useState } from "react";

export type ProgressStage = {
  // Eticheta etapei, scrisă simplu, în română.
  label: string;
  // La câte secunde de la pornire începe etapa.
  atSec: number;
  // Plafonul procentului în etapa aceasta (ultima etapă: sub 100).
  cap: number;
};

// Etapele unui răspuns din chat (serverul chiar le parcurge în ordinea
// aceasta: selecție → glosar/corpus/Theoreticon → compunere → verificare).
export const CHAT_PROGRESS_STAGES: ProgressStage[] = [
  { label: "Citesc selecția din partitură", atSec: 0, cap: 18 },
  { label: "Caut în corpus și în Theoreticon Mega", atSec: 1.2, cap: 45 },
  { label: "Compun răspunsul", atSec: 4, cap: 82 },
  { label: "Verific răspunsul", atSec: 14, cap: 92 },
];

export const DIORTOSIS_PROGRESS_STAGES: ProgressStage[] = [
  { label: "Citesc fraza selectată", atSec: 0, cap: 18 },
  { label: "Caut în glosar și în memoria de fraze", atSec: 1.2, cap: 45 },
  { label: "Diortosesc și aliniez silabele pe neume", atSec: 4, cap: 82 },
  { label: "Verific cadența și accentul", atSec: 14, cap: 92 },
];

export const TRANSCRIBE_PROGRESS_STAGES: ProgressStage[] = [
  { label: "Citesc imaginea partiturii", atSec: 0, cap: 15 },
  { label: "Recunosc neumele și silabele", atSec: 3, cap: 55 },
  { label: "Așez semnele în căsuțele lor", atSec: 18, cap: 82 },
  { label: "Verific martiriile și semnele nesigure", atSec: 40, cap: 92 },
];

export const EVOLUTION_PROGRESS_STAGES: ProgressStage[] = [
  { label: "Adun lecțiile noi din istoric", atSec: 0, cap: 18 },
  { label: "Analizez ce am învățat din corecțiile tale", atSec: 1.5, cap: 55 },
  { label: "Evaluez pe setul-test neatins", atSec: 8, cap: 82 },
  { label: "Aplic actualizarea doar dacă evaluarea nu scade", atSec: 20, cap: 92 },
];

// Procentul la un moment dat: în fiecare etapă crește spre plafonul
// etapei, fără să-l depășească; nu ajunge niciodată la 100 înainte de
// răspuns. Monoton crescător.
export function stagedPercent(elapsedSec: number, stages: ProgressStage[]): {
  percent: number;
  stageLabel: string;
} {
  let stage = stages[0] ?? { label: "Lucrez", atSec: 0, cap: 92 };
  let previousCap = 0;
  for (const candidate of stages) {
    if (elapsedSec >= candidate.atSec) {
      if (candidate !== stage) previousCap = stage.cap;
      stage = candidate;
    }
  }
  const stageIndex = stages.indexOf(stage);
  const next = stages[stageIndex + 1];
  const stageSpan = Math.max(1, (next ? next.atSec : stage.atSec + 30) - stage.atSec);
  const inStage = Math.max(0, elapsedSec - stage.atSec);
  const fraction = 1 - Math.exp(-inStage / (stageSpan / 1.6));
  const percent = Math.min(
    stage.cap,
    Math.round(previousCap + (stage.cap - previousCap) * fraction),
  );
  return { percent: Math.max(1, percent), stageLabel: stage.label };
}

// Urmărește progresul cât timp acțiunea rulează (active). La oprire
// revine la 0; apelantul arată scurt 100% când răspunsul a sosit.
export function useStagedProgress(active: boolean, stages: ProgressStage[]): {
  percent: number;
  stageLabel: string;
  elapsedSec: number;
} {
  const [elapsedSec, setElapsedSec] = useState(0);
  const startedRef = useRef<number | null>(null);
  useEffect(() => {
    if (!active) {
      startedRef.current = null;
      setElapsedSec(0);
      return;
    }
    startedRef.current = Date.now();
    setElapsedSec(0);
    const timer = window.setInterval(() => {
      if (startedRef.current !== null) {
        setElapsedSec((Date.now() - startedRef.current) / 1000);
      }
    }, 150);
    return () => window.clearInterval(timer);
  }, [active]);
  if (!active) return { percent: 0, stageLabel: "", elapsedSec: 0 };
  const { percent, stageLabel } = stagedPercent(elapsedSec, stages);
  return { percent, stageLabel, elapsedSec };
}

// Bula de progres din conversație: puncte care pulsează (indicatorul de
// „scrie/gândește”), etapa curentă, bara și procentul. La 100% arată
// „Gata” o clipă, apoi răspunsul îi ia locul.
export function ProgressBubble({ percent, stageLabel, doneLabel }: {
  percent: number;
  stageLabel: string;
  doneLabel?: string;
}) {
  const done = percent >= 100;
  return (
    <div role="status" aria-live="polite"
      aria-label={done ? (doneLabel ?? "Gata") : `${stageLabel} — ${percent}%`}
      className="chat-msg-in mr-4 rounded-2xl rounded-bl-md bg-[var(--surface-2)] px-3 py-2.5 font-ui text-sm">
      <p className="flex items-center gap-2">
        <span className="typing-dots" aria-hidden>
          <span /><span /><span />
        </span>
        <span className="min-w-0 flex-1 leading-snug">
          {done ? (doneLabel ?? "Gata") : `${stageLabel}…`}
        </span>
        <strong className="shrink-0 tabular-nums">{percent}%</strong>
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--border)]"
        role="progressbar" aria-valuemin={0} aria-valuemax={100}
        aria-valuenow={percent} aria-label="Progresul răspunsului">
        <div className="progress-fill h-full rounded-full bg-[var(--accent)]"
          style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
