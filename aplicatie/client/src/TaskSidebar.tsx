// Sidebar-ul de sarcini și dezvoltare autonomă (cererea lui Stefan,
// 30 dec 2026): o bară laterală deschizibilă dintr-un singur buton,
// fără aglomerarea feței (partitură + paletă + chat rămân). Aici se
// vede cum se rezolvă sarcinile din coada Administratorului / chatul
// de cod: fiecare sarcină cu sheet-ul ei (foaia de lucru: cererea,
// pașii de rezolvare în ordine, codul scris vizibil cu diff, testele
// și scorul, starea, commitul cu SHA când există), plus dezvoltarea
// autonomă Diez (antrenare, scoruri, librării, curriculum de
// programare). Date reale din coada/librăria existentă
// (getCodeProposals + getPatchLibrary + getDiezStatus + getTraining
// + getCodeCurriculum); starea goală se arată cinstit, fără exemple
// inventate. Aprobă/Respinge rămâne cu acordul creatorului
// (decideCodeProposal verifică proprietarul pe server).
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Brain, Check, ChevronDown, ChevronUp, Circle, ClipboardList,
  GitCommitHorizontal, Loader2, Plus, RefreshCw, Workflow, X,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { LiveNeuron } from "./LiveNeuron";

const FIELDS = actionFields<typeof Actions>();

type Proposal = ApiResponse<typeof api, "getCodeProposals">["proposals"][number];

const WAITING = ["asteapta_acord", "in_coada"];
const IN_WORK = ["aprobat_creator", "pe_ramura", "testat"];
const DONE = ["commit", "respins"];

function statusLabel(status: string): string {
  return {
    asteapta_acord: "așteaptă acordul creatorului",
    in_coada: "în așteptare, în coadă",
    aprobat_creator: "aprobat — urmează aplicarea la ciclul orar",
    pe_ramura: "în lucru, pe ramură",
    testat: "testat — urmează commitul",
    commit: "încheiat, cu commit",
    respins: "respins de creator",
  }[status] ?? status;
}

function originLabel(origin: string): string {
  return {
    stefan: "cerut de Stefan",
    "model-local": "propus de modelul local",
    administrator: "propus de Administrator",
    diez: "scris de Diez în chat",
  }[origin] ?? origin;
}

function fmtDate(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? "" : date.toLocaleString("ro-RO", {
      day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
    });
}

function scoreText(value: number | null): string {
  return value === null ? "nemăsurat" : `${value.toLocaleString("ro-RO")}%`;
}

type StepState = "gata" | "curent" | "urmeaza" | "oprit";
interface SheetStep { label: string; detail: string; state: StepState }

// Pașii de rezolvare ai sheet-ului, derivați din starea reală a
// sarcinii (diff/teste/scor/decizie/SHA înregistrate în coadă) —
// nimic nu e prezentat ca făcut dacă nu e înregistrat.
function sheetSteps(p: Proposal): SheetStep[] {
  const rejected = p.status === "respins" || p.decision === "respins";
  const approved = p.decision === "aprobat" || IN_WORK.includes(p.status)
    || p.status === "commit";
  const hasDiff = p.diff.trim().length > 0;
  const hasTests = p.testReport.trim().length > 0 || p.scoreAfter !== null;
  return [
    {
      label: "Cererea primită în coadă",
      detail: `${originLabel(p.origin)}${p.createdAt ? ` · ${fmtDate(p.createdAt)}` : ""}`,
      state: "gata",
    },
    {
      label: "Codul scris vizibil (diff)",
      detail: hasDiff
        ? `${p.diff.split("\n").length} linii de diff${p.language ? ` · ${p.language}` : ""}${p.files.length ? ` · fișiere: ${p.files.join(", ")}` : ""}`
        : rejected
          ? "sarcina s-a închis fără diff înregistrat"
          : "încă fără diff înregistrat — codul apare aici când e scris în chatul de cod",
      state: hasDiff ? "gata" : rejected ? "oprit" : "curent",
    },
    {
      label: "Teste și scor",
      detail: hasTests
        ? `scor ${scoreText(p.scoreBefore)} → ${scoreText(p.scoreAfter)}${p.testReport ? ` · ${p.testReport}` : ""}`
        : rejected
          ? "fără teste înregistrate"
          : "nemăsurat încă — testele și scorul înainte/după apar aici",
      state: hasTests ? "gata" : rejected ? "oprit" : "urmeaza",
    },
    {
      label: "Acordul creatorului",
      detail: rejected
        ? `respins${p.decisionNote ? `: ${p.decisionNote}` : ""} — motivul intră ca lecție în memoria modelului`
        : approved
          ? `aprobat de Stefan${p.decidedAt ? ` · ${fmtDate(p.decidedAt)}` : ""}${p.decisionNote ? ` · ${p.decisionNote}` : ""}`
          : "așteaptă Aprobă/Respinge mai jos — nimic nu se aplică fără acordul tău",
      state: rejected ? "oprit" : approved ? "gata" : "curent",
    },
    {
      label: "Aplicare pe ramură și testare",
      detail: p.status === "testat" || p.status === "commit"
        ? "aplicat și testat la ciclul orar"
        : p.status === "pe_ramura"
          ? "în lucru pe ramură acum"
          : p.status === "aprobat_creator"
            ? "urmează la ciclul orar: ramură, teste, raport"
            : rejected
              ? "oprit la respingere"
              : "după aprobare, la ciclul orar",
      state: p.status === "testat" || p.status === "commit" ? "gata"
        : p.status === "pe_ramura" || p.status === "aprobat_creator" ? "curent"
          : rejected ? "oprit" : "urmeaza",
    },
    {
      label: "Commit cu raport",
      detail: p.status === "commit" && p.sha
        ? `commit ${p.sha}${p.report ? ` · ${p.report}` : ""}`
        : p.sha
          ? `SHA înregistrat: ${p.sha}`
          : rejected
            ? "fără commit — sarcină respinsă"
            : "fără commit înregistrat încă; SHA-ul apare aici după verificare",
      state: p.status === "commit" ? "gata"
        : p.status === "testat" ? "curent"
          : rejected ? "oprit" : "urmeaza",
    },
  ];
}

function StepIcon({ state }: { state: StepState }) {
  if (state === "gata") {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--gold)] text-black" aria-hidden>
        <Check size={12} strokeWidth={3} />
      </span>
    );
  }
  if (state === "oprit") {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[var(--accent)] text-[var(--accent)]" aria-hidden>
        <X size={12} strokeWidth={3} />
      </span>
    );
  }
  if (state === "curent") {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-[var(--gold)]" aria-hidden>
        <span className="h-2 w-2 rounded-full bg-[var(--gold)]" />
      </span>
    );
  }
  return (
    <span className="flex h-5 w-5 shrink-0 items-center justify-center text-[var(--dim)]" aria-hidden>
      <Circle size={14} />
    </span>
  );
}

function DiffView({ diff }: { diff: string }) {
  const lines = diff.split("\n");
  const shown = lines.slice(0, 400);
  return (
    <div>
      <pre aria-label="Codul scris vizibil, diff"
        className="max-h-80 overflow-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 font-mono text-[11px] leading-snug">
        {shown.map((line, i) => (
          <div key={i}
            className={`whitespace-pre ${
              line.startsWith("+") && !line.startsWith("+++")
                ? "bg-[rgba(22,163,74,0.16)]"
                : line.startsWith("-") && !line.startsWith("---")
                  ? "bg-[rgba(220,38,38,0.14)]"
                  : line.startsWith("@@")
                    ? "font-semibold text-[var(--gold)]" : ""}`}>
            {line || " "}
          </div>
        ))}
      </pre>
      {lines.length > shown.length && (
        <p className="mt-1 text-[11px] text-[var(--dim)]">
          …încă {lines.length - shown.length} linii de diff în coadă.
        </p>
      )}
    </div>
  );
}

function TaskSheet({ proposal, onNotice }: {
  proposal: Proposal;
  onNotice: (notice: string) => void;
}) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState("");
  const waiting = WAITING.includes(proposal.status);
  const decide = useMutation({
    mutationFn: (decision: "aprobat" | "respins") =>
      api.decideCodeProposal({ id: proposal.id, decision, note: note.trim() }),
    onSuccess: (result) => {
      onNotice(result.message);
      setNote("");
      void queryClient.invalidateQueries({ queryKey: ["code-proposals"] });
      void queryClient.invalidateQueries({ queryKey: ["patch-library"] });
      void queryClient.invalidateQueries({ queryKey: ["diez-status"] });
    },
    onError: () => onNotice(
      "Decizia nu a putut fi înregistrată acum; sarcina rămâne în așteptare."),
  });
  const steps = sheetSteps(proposal);
  return (
    <div className="border-t border-[var(--border)] px-3 py-2.5">
      <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
        Cererea
      </p>
      <p className="mt-0.5 whitespace-pre-wrap break-words text-[13px] leading-snug">
        {proposal.body}
      </p>
      {proposal.context && (
        <p className="mt-1 break-words text-xs leading-snug text-[var(--dim)]">
          Context din chat: {proposal.context}
        </p>
      )}

      <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
        Cum se rezolvă — pașii sheet-ului
      </p>
      <ol className="mt-1.5 space-y-1.5" aria-label={`Pașii de rezolvare ai sarcinii ${proposal.id}`}>
        {steps.map((step, i) => (
          <li key={i} className="flex items-start gap-2 text-[13px] leading-snug">
            <StepIcon state={step.state} />
            <span className="min-w-0">
              <strong className={step.state === "urmeaza" ? "font-medium text-[var(--dim)]" : ""}>
                {i + 1}. {step.label}
              </strong>
              <span className="block break-words text-xs text-[var(--dim)]">
                {step.detail}
              </span>
            </span>
          </li>
        ))}
      </ol>

      {proposal.diff.trim() && (
        <>
          <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
            Codul scris vizibil
          </p>
          <div className="mt-1">
            <DiffView diff={proposal.diff} />
          </div>
        </>
      )}

      {(proposal.testReport || proposal.scoreBefore !== null
        || proposal.scoreAfter !== null) && (
        <>
          <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
            Teste și scor
          </p>
          <p className="mt-0.5 break-words text-[13px] leading-snug">
            Scor {scoreText(proposal.scoreBefore)} → {scoreText(proposal.scoreAfter)}
            {proposal.testReport ? ` · ${proposal.testReport}` : ""}
          </p>
        </>
      )}

      {proposal.sha && (
        <p className="mt-2 flex items-center gap-1.5 break-all font-mono text-xs">
          <GitCommitHorizontal size={14} aria-hidden className="shrink-0 text-[var(--gold)]" />
          {proposal.sha}
        </p>
      )}
      {proposal.report && (
        <p className="mt-1 break-words text-xs leading-snug text-[var(--dim)]">
          Raport: {proposal.report}
        </p>
      )}

      {waiting && (
        <div className="mt-3 rounded-lg border border-[var(--gold)] bg-[var(--surface)] px-2.5 py-2">
          <p className="text-[13px] font-semibold">
            Acordul creatorului
          </p>
          <p className="mt-0.5 text-xs leading-snug text-[var(--dim)]">
            Aprobă trimite sarcina la aplicare pe ramură, teste și commit
            automat cu raport la ciclul orar. Respinge o închide și
            motivul intră ca lecție în memoria modelului.
          </p>
          <label className="sr-only" htmlFor={`decizie-nota-${proposal.id}`}>
            Notă la decizie (opțional)
          </label>
          <input id={`decizie-nota-${proposal.id}`} {...FIELDS.decideCodeProposal.note}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Notă la decizie (opțional)…"
            className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-[13px]" />
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button type="button" disabled={decide.isPending}
              aria-label={`Aprobă sarcina ${proposal.id} (acordul creatorului)`}
              onClick={() => decide.mutate("aprobat")}
              className="flex items-center gap-1 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--on-accent)] disabled:opacity-45">
              {decide.isPending
                ? <Loader2 size={13} className="animate-spin" aria-hidden />
                : <Check size={13} aria-hidden />}
              Aprobă
            </button>
            <button type="button" disabled={decide.isPending}
              aria-label={`Respinge sarcina ${proposal.id}`}
              onClick={() => decide.mutate("respins")}
              className="flex items-center gap-1 rounded-full border border-[var(--accent)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--accent)] disabled:opacity-45">
              <X size={13} aria-hidden /> Respinge
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const QUEUE_MAX = 5;

function NewTaskForm({ documentContext, activeCount, onNotice, onCreated }: {
  documentContext: string;
  activeCount: number;
  onNotice: (notice: string) => void;
  onCreated: (id: number) => void;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [full, setFull] = useState("");
  const create = useMutation({
    mutationFn: () => api.proposeCodePatch({
      title: title.trim(), body: body.trim(), diff: "", language: "",
      files: [], testReport: "", scoreBefore: null, scoreAfter: null,
      origin: "stefan", context: documentContext,
    }),
    onSuccess: (result) => {
      // Volum plin (maxim 5 active): sarcina nu intră, dar textul
      // scris rămâne în formular și mesajul spune clar ce lipsește.
      if (result.status === "volum_plin") {
        setError("");
        setFull(result.message);
        void queryClient.invalidateQueries({ queryKey: ["code-proposals"] });
        return;
      }
      setFull("");
      onNotice(`Sarcina #${result.id} e în coadă, cu sheet-ul ei mai jos. `
        + "Codul, testele și scorul apar în sheet când sunt scrise; "
        + "aplicarea cere acordul tău de creator.");
      setTitle(""); setBody(""); setError(""); setOpen(false);
      onCreated(result.id);
      void queryClient.invalidateQueries({ queryKey: ["code-proposals"] });
      void queryClient.invalidateQueries({ queryKey: ["patch-library"] });
      void queryClient.invalidateQueries({ queryKey: ["diez-status"] });
    },
    onError: (failure) => setError(
      "Sarcina nu a putut fi pusă în coadă acum. Încearcă din nou."
      + (failure instanceof Error && failure.message
        ? ` (${failure.message})` : "")),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (title.trim().length < 3) {
      setError("Scrie un titlu scurt al sarcinii (cel puțin 3 caractere).");
      return;
    }
    if (body.trim().length < 3) {
      setError("Scrie cererea: ce trebuie rezolvat în cod.");
      return;
    }
    setError("");
    create.mutate();
  };
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        aria-label="Sarcină nouă pentru chatul de cod"
        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--gold)] px-3 py-2 text-sm font-semibold">
        <Plus size={15} aria-hidden /> Sarcină nouă pentru chatul de cod
        <span className="rounded-full bg-[var(--gold-soft)] px-2 py-0.5 text-xs font-bold"
          aria-label={`Volumul cozii: ${activeCount} din ${QUEUE_MAX} sarcini active`}>
          {activeCount}/{QUEUE_MAX}
        </span>
      </button>
    );
  }
  return (
    <form onSubmit={submit} aria-label="Sarcină nouă pentru chatul de cod"
      className="rounded-xl border border-[var(--gold)] bg-[var(--surface-2)] px-3 py-2.5">
      <p className="flex items-center gap-2 text-sm font-semibold">
        Sarcină nouă
        <span className="rounded-full bg-[var(--gold-soft)] px-2 py-0.5 text-xs font-bold"
          aria-label={`Volumul cozii: ${activeCount} din ${QUEUE_MAX} sarcini active`}>
          {activeCount}/{QUEUE_MAX}
        </span>
      </p>
      <p className="mt-0.5 text-xs leading-snug text-[var(--dim)]">
        Intră în coada Administratorului cu sheet propriu, maxim{" "}
        {QUEUE_MAX} sarcini active simultan. La fel intră
        și din chat: „propune cod: …” sau „Diez, scrie cod pentru …”.
      </p>
      <label className="mt-2 block text-xs font-semibold" htmlFor="sarcina-titlu">
        Titlul sarcinii
      </label>
      <input id="sarcina-titlu" {...FIELDS.proposeCodePatch.title} value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Ex.: Gorgonul punctat pe oligon+kentimata"
        className="mt-0.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-sm" />
      <label className="mt-2 block text-xs font-semibold" htmlFor="sarcina-cerere">
        Cererea
      </label>
      <textarea id="sarcina-cerere" {...FIELDS.proposeCodePatch.body} value={body} rows={3}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Ce trebuie rezolvat, pe ce caz concret, cum se verifică…"
        className="mt-0.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-sm" />
      {full && (
        <p role="status" className="mt-1.5 rounded-lg bg-[var(--gold-soft)] px-2.5 py-1.5 text-xs font-semibold">
          {full}
        </p>
      )}
      {error && <p role="alert" className="mt-1.5 text-xs font-semibold text-[var(--accent)]">{error}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button type="submit" disabled={create.isPending}
          aria-label="Pune sarcina în coadă"
          className="flex items-center gap-1 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--on-accent)] disabled:opacity-45">
          {create.isPending
            ? <Loader2 size={13} className="animate-spin" aria-hidden />
            : <Plus size={13} aria-hidden />}
          Pune în coadă
        </button>
        <button type="button" onClick={() => { setOpen(false); setError(""); }}
          aria-label="Renunță la sarcina nouă"
          className="rounded-full border border-[var(--border)] px-3.5 py-1.5 text-[13px] font-semibold">
          Renunță
        </button>
      </div>
    </form>
  );
}

function AutonomousTab() {
  const diez = useQuery({
    queryKey: ["diez-status"],
    queryFn: () => api.getDiezStatus({}),
    staleTime: 0, refetchOnMount: "always",
  });
  const training = useQuery({
    queryKey: ["training"],
    queryFn: () => api.getTraining({}),
    staleTime: 0, refetchOnMount: "always",
  });
  const curriculum = useQuery({
    queryKey: ["code-curriculum"],
    queryFn: () => api.getCodeCurriculum({}),
    staleTime: 0, refetchOnMount: "always",
  });
  const d = diez.data;
  const t = training.data;
  return (
    <div className="space-y-3">
      <LiveNeuron />

      <section aria-label="Dezvoltarea autonomă Diez"
        className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5">
        <h3 className="flex items-center gap-1.5 text-sm font-bold">
          <Brain size={15} aria-hidden className="text-[var(--gold)]" />
          Diez — dezvoltare autonomă
        </h3>
        {diez.isPending && <p className="mt-1 text-xs">Încarc starea Diez…</p>}
        {diez.isError && (
          <p className="mt-1 text-xs" role="alert">
            Starea Diez nu a putut fi încărcată acum.
          </p>
        )}
        {d && (
          <>
            <dl className="mt-2 grid grid-cols-2 gap-1.5 text-center">
              {[
                ["Lecții Diez", d.lessons.toLocaleString("ro-RO")],
                ["Memorii active", d.memories.toLocaleString("ro-RO")],
                ["Compuneri presetate", d.compositions.toLocaleString("ro-RO")],
                ["Scor de îngrijire", d.lastCareScore === null ? "nemăsurat" : `${d.lastCareScore}%`],
                ["Subagenți", d.trainingAgents.toLocaleString("ro-RO")],
                ["Surse de antrenare", d.trainingSources.toLocaleString("ro-RO")],
                ["Reguli Theoreticon", d.theoryRules.toLocaleString("ro-RO")],
                ["Cod în coadă", d.codeProposalsQueued.toLocaleString("ro-RO")],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5">
                  <dd className="text-base font-bold leading-tight">{value}</dd>
                  <dt className="text-[11px] text-[var(--dim)]">{label}</dt>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-xs leading-snug text-[var(--dim)]">{d.autonomy}</p>
            <p className="mt-2 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
              Librării din care învață singur
            </p>
            <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-xs leading-snug">
              {d.libraries.map((library) => <li key={library}>{library}</li>)}
            </ul>
            {d.recent.length > 0 && (
              <>
                <p className="mt-2 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
                  Ultimele lecții Diez
                </p>
                <ul className="mt-0.5 space-y-0.5 text-xs leading-snug">
                  {d.recent.map((lesson, i) => (
                    <li key={`${lesson.title}-${i}`} className="break-words">
                      {fmtDate(lesson.createdAt)} — {lesson.title}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </section>

      <section aria-label="Modelul de gândire fără bucle"
        className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5">
        <h3 className="flex items-center gap-1.5 text-sm font-bold">
          <Workflow size={15} aria-hidden className="text-[var(--gold)]" />
          Modelul de gândire fără bucle
        </h3>
        <p className="mt-1 text-xs leading-snug text-[var(--dim)]">
          Raportat la 30 decembrie 2026 (rulare locală, raportul din
          workspace-ul Kratima-model; scorurile de mai jos sunt acel
          raport datat, nu o măsurare live în Kratima):
        </p>
        <dl className="mt-2 grid grid-cols-2 gap-1.5 text-center">
          {[
            ["Diez Aciclic — toate părțile", "91,46%"],
            ["Diez Aciclic — top-3", "99,11%"],
            ["Non-bază (cel mai bun)", "84,26%"],
            ["Baseline de bătut", "92,04%"],
            ["Tensori KD64 antrenare", "173.270"],
            ["Tensori KD64 test", "21.280"],
            ["Modele rulate", "15"],
            ["Sarcini Python fără bucle", "32/32 OK"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5">
              <dd className="text-base font-bold leading-tight">{value}</dd>
              <dt className="text-[11px] text-[var(--dim)]">{label}</dt>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-xs leading-snug text-[var(--dim)]">
          Format KD64: exact 64 de octeți per exemplu, verificat
          dus-întors. Diez Aciclic (DAG, pași în ordine fixă, fără
          recurență) e cel mai aproape de baseline pe toate părțile și
          cel mai bun pe non-bază/top-3; niciun model nu bate încă
          baseline-ul de 92,04% pe toate părțile. Sistemul local de
          scriere cod: 32 de sarcini originale fără bucle, rulate OK;
          clasificator de concept 67,5% pe testul neatins; vizualizare
          neuroni/matrici/cale aciclică generată din greutățile reale.
          Commitul în repo-ul public Kratima-model e blocat (403:
          repo-ul nu e selectat în instalarea GitHub a Muse) —
          manifestul rămâne pregătit local pentru o singură
          reîncercare după selectare. Tensorii reali rămân locali.
        </p>
      </section>

      <section aria-label="Pistele de antrenare autonomă"
        className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5">
        <h3 className="text-sm font-bold">Antrenare — pistele simultane</h3>
        {training.isPending && <p className="mt-1 text-xs">Încarc pistele…</p>}
        {training.isError && (
          <p className="mt-1 text-xs" role="alert">
            Starea antrenării nu a putut fi încărcată acum.
          </p>
        )}
        {t && (
          <>
            <p className="mt-0.5 text-xs leading-snug text-[var(--dim)]" role="status">
              {t.totals.lessons.toLocaleString("ro-RO")} lecții · ciclu la{" "}
              {t.totals.cadenceMinutes} de minute
              {t.totals.lastRunAt
                ? ` · ultimul ciclu ${fmtDate(t.totals.lastRunAt)}`
                : " · primul ciclu urmează automat"}
              {" "}· {t.totals.tracksApplied}/{t.totals.tracksTotal} piste aplicate
              {t.totals.tracksHeld > 0
                ? ` · ${t.totals.tracksHeld} ținute la evaluare (scorul ar scădea)`
                : ""}
            </p>
            <ul className="mt-2 space-y-2">
              {t.tracks.map((track) => (
                <li key={track.id} className="text-xs leading-snug">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <strong>{track.label}</strong>
                    <span className="text-[var(--dim)]">
                      {track.held ? "ținută la evaluare" : track.status}
                    </span>
                    <span className="ml-auto font-semibold">
                      {scoreText(track.scoreBefore)} → {scoreText(track.scoreAfter)}
                    </span>
                  </div>
                  <span className="mt-1 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--border)]" aria-hidden>
                      <span className="progress-fill block h-full rounded-full bg-[var(--gold)]"
                        style={{ width: `${Math.max(0, Math.min(100, track.progressPercent))}%` }} />
                    </span>
                    <span role="status" aria-label={`Progresul pistei ${track.label}: ${track.progressPercent}%`}>
                      {track.progressPercent.toLocaleString("ro-RO")}%
                    </span>
                  </span>
                  <span className="mt-0.5 line-clamp-2 block break-words text-[11px] text-[var(--dim)]">
                    {track.summary}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section aria-label="Curriculumul de programare al modelului local"
        className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5">
        <h3 className="text-sm font-bold">Programare — curriculumul modelului local</h3>
        {curriculum.isPending && <p className="mt-1 text-xs">Încarc curriculumul…</p>}
        {curriculum.data && (
          <>
            <p className="mt-0.5 text-xs leading-snug text-[var(--dim)]">
              Subsetul de noapte: {curriculum.data.tonight.join(" + ") || "—"}.
              Scorurile sunt măsurate din exercițiile evaluate; fără
              exercițiu evaluat, scorul rămâne nemăsurat.
            </p>
            <ul className="mt-2 grid grid-cols-2 gap-1.5">
              {curriculum.data.languages.map((language) => (
                <li key={language.id}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-xs leading-snug">
                  <strong>{language.name}</strong>
                  <span className="block text-[var(--dim)]" role="status">
                    {language.score === null
                      ? "scor nemăsurat"
                      : `scor măsurat ${language.score}%`}
                    {" · "}
                    {language.exercises.reduce((sum, e) => sum + e.attempts, 0)} încercări
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

type Filter = "toate" | "asteapta" | "in_lucru" | "incheiate";

export function TaskSidebar({ documentContext, onClose, onNotice }: {
  documentContext: string;
  onClose: () => void;
  onNotice: (notice: string) => void;
}) {
  const [tab, setTab] = useState<"sarcini" | "autonom">("sarcini");
  const [filter, setFilter] = useState<Filter>("toate");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const proposals = useQuery({
    queryKey: ["code-proposals"],
    queryFn: () => api.getCodeProposals({}),
    staleTime: 0, refetchOnMount: "always",
    refetchInterval: 30_000,
  });
  const library = useQuery({
    queryKey: ["patch-library"],
    queryFn: () => api.getPatchLibrary({}),
    staleTime: 0, refetchOnMount: "always",
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const all = useMemo(() => proposals.data?.proposals ?? [], [proposals.data]);
  const counts = useMemo(() => ({
    asteapta: all.filter((p) => WAITING.includes(p.status)).length,
    inLucru: all.filter((p) => IN_WORK.includes(p.status)).length,
    incheiate: all.filter((p) => DONE.includes(p.status)).length,
  }), [all]);

  // Primul sheet deschis: prima sarcină care așteaptă acordul, altfel
  // cea mai recentă — ca rezolvarea să se vadă dintr-o privire.
  useEffect(() => {
    if (selectedId === null && all.length > 0) {
      const first = all.find((p) => WAITING.includes(p.status)) ?? all[0];
      if (first) setSelectedId(first.id);
    }
  }, [all, selectedId]);

  const visible = all.filter((p) =>
    filter === "toate" ? true
      : filter === "asteapta" ? WAITING.includes(p.status)
        : filter === "in_lucru" ? IN_WORK.includes(p.status)
          : DONE.includes(p.status));

  const refresh = () => {
    void proposals.refetch();
    void library.refetch();
  };

  return (
    <div className="no-print fixed inset-0 z-40" role="dialog" aria-modal="true"
      aria-label="Sidebar: sarcini cu sheet-uri, chat de cod și dezvoltare autonomă">
      <button type="button" aria-label="Închide sidebar-ul de sarcini"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-black/45" />
      <aside aria-label="Sarcini și dezvoltare autonomă"
        className="task-sidebar absolute inset-y-0 right-0 flex w-[min(440px,94vw)] flex-col border-l border-[var(--border)] bg-[var(--surface)] shadow-[-12px_0_36px_rgba(0,0,0,0.35)]">
        <header className="flex items-center gap-2 border-b border-[var(--border)] px-3 py-2.5">
          <ClipboardList size={18} aria-hidden className="shrink-0 text-[var(--accent)]" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-ui text-base font-bold leading-tight">
              Sarcini și dezvoltare
            </h2>
            <p className="truncate font-ui text-xs text-[var(--dim)]" role="status">
              {proposals.isPending
                ? "Încarc coada…"
                : `${all.length} sarcini · ${counts.asteapta} așteaptă acordul · ${counts.inLucru} în lucru`}
            </p>
          </div>
          <button type="button" onClick={refresh} disabled={proposals.isFetching}
            aria-label="Reîncarcă sarcinile și starea dezvoltării"
            className="flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] px-2 py-1.5 font-ui text-xs font-semibold disabled:opacity-45">
            {proposals.isFetching
              ? <Loader2 size={13} className="animate-spin" aria-hidden />
              : <RefreshCw size={13} aria-hidden />}
            <span className="hidden sm:inline">Reîncarcă</span>
          </button>
          <button type="button" onClick={onClose} autoFocus
            aria-label="Închide sidebar-ul"
            className="shrink-0 rounded-lg border border-[var(--border)] p-1.5">
            <X size={16} aria-hidden />
          </button>
        </header>

        <div className="flex gap-1.5 border-b border-[var(--border)] px-3 py-2 font-ui text-sm"
          role="tablist" aria-label="Sidebar: sarcini sau dezvoltare autonomă">
          <button type="button" role="tab" aria-selected={tab === "sarcini"}
            onClick={() => setTab("sarcini")}
            className={`flex-1 rounded-lg px-2 py-1.5 font-semibold ${
              tab === "sarcini"
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "border border-[var(--border)]"}`}>
            Sarcini{counts.asteapta > 0 ? ` (${counts.asteapta} de aprobat)` : ""}
          </button>
          <button type="button" role="tab" aria-selected={tab === "autonom"}
            onClick={() => setTab("autonom")}
            className={`flex-1 rounded-lg px-2 py-1.5 font-semibold ${
              tab === "autonom"
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "border border-[var(--border)]"}`}>
            Dezvoltare autonomă
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 pb-safe font-ui">
          {tab === "autonom" ? <AutonomousTab /> : (
            <div className="space-y-2.5">
              <NewTaskForm documentContext={documentContext}
                activeCount={counts.asteapta + counts.inLucru}
                onNotice={onNotice}
                onCreated={(id) => { setFilter("toate"); setSelectedId(id); }} />

              <div className="flex flex-wrap gap-1" role="group"
                aria-label="Filtrează sarcinile după stare">
                {([
                  ["toate", `Toate (${all.length})`],
                  ["asteapta", `Așteaptă acordul (${counts.asteapta})`],
                  ["in_lucru", `În lucru (${counts.inLucru})`],
                  ["incheiate", `Încheiate (${counts.incheiate})`],
                ] as Array<[Filter, string]>).map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={filter === value}
                    onClick={() => setFilter(value)}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      filter === value
                        ? "bg-[var(--gold)] text-black"
                        : "border border-[var(--border)] text-[var(--dim)]"}`}>
                    {label}
                  </button>
                ))}
              </div>

              {proposals.isPending && (
                <p className="flex items-center gap-2 text-sm text-[var(--dim)]">
                  <Loader2 size={15} className="animate-spin" aria-hidden />
                  Încarc sarcinile din coadă…
                </p>
              )}
              {proposals.isError && (
                <p role="alert" className="rounded-xl border border-[var(--accent)] px-3 py-2.5 text-sm">
                  Coada de sarcini nu a putut fi încărcată acum.
                  <button type="button" onClick={refresh}
                    className="ml-2 font-semibold underline">
                    Încearcă din nou
                  </button>
                </p>
              )}
              {!proposals.isPending && !proposals.isError && all.length === 0 && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-3 text-sm leading-snug">
                  <p className="font-semibold">Coada e goală — nicio sarcină înregistrată încă.</p>
                  <p className="mt-1 text-[var(--dim)]">
                    Sarcinile intră aici din chatul de cod („propune cod: …”,
                    „Diez, scrie cod pentru …”), de la modelul local sau
                    din butonul de mai sus. Fiecare primește sheet-ul ei:
                    cererea, pașii de rezolvare, codul scris vizibil cu
                    diff, testele și scorul, starea și commitul cu SHA.
                    Aplicarea rămâne cu acordul tău de creator.
                  </p>
                </div>
              )}
              {!proposals.isPending && all.length > 0 && visible.length === 0 && (
                <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5 text-sm text-[var(--dim)]">
                  Nicio sarcină în starea aceasta acum.
                </p>
              )}

              <ul className="space-y-2" aria-label="Sarcinile din coada Administratorului, fiecare cu sheet-ul ei">
                {visible.map((proposal) => {
                  const open = selectedId === proposal.id;
                  const waiting = WAITING.includes(proposal.status);
                  return (
                    <li key={proposal.id}
                      className={`overflow-hidden rounded-xl border bg-[var(--surface-2)] ${
                        waiting ? "border-[var(--gold)]" : "border-[var(--border)]"}`}>
                      <button type="button" aria-expanded={open}
                        aria-label={`Sheet-ul sarcinii ${proposal.id}: ${proposal.title}, ${statusLabel(proposal.status)}`}
                        onClick={() => setSelectedId(open ? null : proposal.id)}
                        className="flex w-full items-start gap-2 px-3 py-2.5 text-left">
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-sm font-semibold leading-snug">
                            #{proposal.id} · {proposal.title}
                          </span>
                          <span className="mt-0.5 block text-xs leading-snug text-[var(--dim)]">
                            {originLabel(proposal.origin)}
                            {proposal.updatedAt ? ` · actualizat ${fmtDate(proposal.updatedAt)}` : ""}
                            {proposal.scoreBefore !== null || proposal.scoreAfter !== null
                              ? ` · scor ${scoreText(proposal.scoreBefore)} → ${scoreText(proposal.scoreAfter)}`
                              : ""}
                            {proposal.sha ? ` · commit ${proposal.sha.slice(0, 12)}` : ""}
                          </span>
                          <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            waiting
                              ? "suggestion-flag"
                              : proposal.status === "commit"
                                ? "bg-[var(--gold)] text-black"
                                : proposal.status === "respins"
                                  ? "border border-[var(--accent)] text-[var(--accent)]"
                                  : "border border-[var(--border)] text-[var(--dim)]"}`}>
                            {statusLabel(proposal.status)}
                          </span>
                        </span>
                        {open
                          ? <ChevronUp size={16} aria-hidden className="mt-0.5 shrink-0" />
                          : <ChevronDown size={16} aria-hidden className="mt-0.5 shrink-0" />}
                      </button>
                      {open && (
                        <TaskSheet key={proposal.id} proposal={proposal}
                          onNotice={onNotice} />
                      )}
                    </li>
                  );
                })}
              </ul>

              {library.data && library.data.entries.length > 0 && (
                <p className="px-1 text-xs leading-snug text-[var(--dim)]" role="status">
                  {library.data.summary}
                </p>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
