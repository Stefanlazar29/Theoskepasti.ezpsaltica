// Panoul subagenților de analiză și antrenare — în spate, în fila
// Dezvoltator. Antrenarea e simultană, automată și curentă: cele opt
// piste pornesc împreună la fiecare 30 de minute, fără aprobare, iar
// cele patru familii (Theoreticon, Konstantinou, Ionașcu, cântări
// liturgice cu vocabular Neanes) se importă automat în același
// ciclu. Aici se văd progresul pe pistă/familie/subagent, scorurile
// pe setul-test, contradicțiile semnalate și articolele vii.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen, Brain, ChevronDown, ChevronUp, FileText, Loader2,
  RefreshCw, TriangleAlert,
} from "lucide-react";
import { api, type ApiResponse } from "./api";

type Training = ApiResponse<typeof api, "getTraining">;
type Article = Training["articles"][number];
type Track = Training["tracks"][number];
type Family = Training["families"][number];

function fmt(value: number): string {
  return value.toLocaleString("ro-RO");
}

function score(value: number | null): string {
  return value === null ? "nemăsurat" : `${value.toLocaleString("ro-RO")}%`;
}

function statusLabel(status: string): string {
  return {
    aplicat: "aplicat",
    partial: "parțial",
    tinut: "ținut la evaluare",
    eroare: "eroare, se reia automat",
    la_zi: "la zi",
    asteptare: "urmează automat",
    importat: "importat automat",
    urmeaza: "urmează la ciclul automat",
    in_curs: "în curs",
    integral: "integral",
    in_coada: "în coadă",
    asteapta_acord: "așteaptă acordul creatorului",
    aprobat_creator: "aprobat de creator — la commit cu raport",
    pe_ramura: "pe ramură",
    testat: "testat",
    commit: "commit după verificare",
    respins: "respins",
  }[status] ?? status;
}

function ProgressBar({ percent, label }: { percent: number; label: string }) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--border)]" aria-hidden>
        <span className="progress-fill block h-full rounded-full bg-[var(--gold)]"
          style={{ width: `${clamped}%` }} />
      </span>
      <span className="shrink-0 font-semibold" role="status" aria-label={label}>
        {clamped.toLocaleString("ro-RO")}%
      </span>
    </span>
  );
}

function ArticleBody({ body }: { body: string }) {
  return (
    <div className="mt-1.5 space-y-1 text-[13px] leading-snug">
      {body.split("\n").map((line, i) => {
        if (line.startsWith("# ")) {
          return <p key={i} className="text-sm font-bold">{line.slice(2)}</p>;
        }
        if (line.startsWith("## ")) {
          return (
            <p key={i} className="pt-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
              {line.slice(3)}
            </p>
          );
        }
        if (!line.trim()) return null;
        const parts = line.split(/\*\*(.+?)\*\*/g);
        return (
          <p key={i} className={line.startsWith("- ") ? "pl-2" : ""}>
            {parts.map((part, j) => (j % 2 === 1
              ? <strong key={j}>{part}</strong> : <span key={j}>{part}</span>))}
          </p>
        );
      })}
    </div>
  );
}

function ArticleCard({ article, onRefresh, refreshing }: {
  article: Article;
  onRefresh: (article: Article) => void;
  refreshing: boolean;
}) {
  const [open, setOpen] = useState(false);
  const canRefresh = article.sourceId !== null || article.documentId !== null;
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2">
      <button type="button" aria-expanded={open}
        aria-label={`Articolul: ${article.title}, versiunea ${article.version}`}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-start gap-2 text-left">
        <FileText size={15} aria-hidden className="mt-0.5 shrink-0 text-[var(--gold)]" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{article.title}</span>
          <span className="block text-[11px] text-[var(--dim)]">
            v{article.version} · {article.summary}
            {article.stale ? " · se actualizează" : ""}
          </span>
        </span>
        {open ? <ChevronUp size={15} aria-hidden /> : <ChevronDown size={15} aria-hidden />}
      </button>
      {open && (
        <>
          <ArticleBody body={article.body} />
          <p className="mt-2 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
            Ce s-a schimbat
          </p>
          <ul className="mt-0.5 space-y-0.5 text-[11px] text-[var(--dim)]">
            {article.changes.map((change, i) => (
              <li key={i}>
                v{change.version} · {new Date(change.createdAt).toLocaleDateString("ro-RO")}
                {" — "}{change.summary}
              </li>
            ))}
          </ul>
          {canRefresh && (
            <button type="button" disabled={refreshing}
              onClick={() => onRefresh(article)}
              aria-label={`Reanalizează și actualizează articolul: ${article.title}`}
              className="mt-2 flex items-center gap-1 rounded-full border border-[var(--gold)] px-2.5 py-1 text-[11px] font-semibold disabled:opacity-45">
              <RefreshCw size={11} aria-hidden /> Reanalizează acum
            </button>
          )}
        </>
      )}
    </div>
  );
}

function TrackCard({ track }: { track: Track }) {
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span className="font-semibold">{track.label}</span>
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
          track.held || track.status === "eroare"
            ? "suggestion-flag"
            : "border border-[var(--border)] text-[var(--dim)]"}`}>
          {statusLabel(track.status)}
        </span>
        <span className="ml-auto text-[11px] text-[var(--dim)]">
          {track.scoreKind === "structura-test-set"
            ? "scor structură test "
            : track.scoreKind === "model-citire"
              ? "acuratețe model test " : "scor "}
          {score(track.scoreBefore)} → {score(track.scoreAfter)}
        </span>
      </div>
      <div className="mt-1.5">
        <ProgressBar percent={track.progressPercent}
          label={`Progresul pistei ${track.label}: ${track.progressPercent}%`} />
      </div>
      <p className="mt-1 break-words text-[11px] leading-snug text-[var(--dim)]">
        {track.summary}
      </p>
      <p className="mt-1 text-[11px] text-[var(--dim)]">
        {track.examples > 0 ? `${fmt(track.examples)} exemple · ` : ""}
        {track.pagesRead > 0 ? `${fmt(track.pagesRead)} pagini · ` : ""}
        {fmt(track.lessonsAdded)} lecții noi · {fmt(track.memoriesAdded)} memorii noi
        {track.lastRunAt
          ? ` · ultimul ciclu ${new Date(track.lastRunAt).toLocaleString("ro-RO")}`
          : " · primul ciclu simultan urmează automat"}
      </p>
    </div>
  );
}

function FamilyCard({ family }: { family: Family }) {
  return (
    <div className="rounded-lg border border-[var(--gold)] bg-[var(--surface)] px-2.5 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span className="font-semibold">{family.label}</span>
        <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px] font-bold text-[var(--dim)]">
          {statusLabel(family.status)}
        </span>
        <span className="ml-auto text-[11px] text-[var(--dim)]">
          {family.progressLabel}
        </span>
      </div>
      <div className="mt-1.5">
        <ProgressBar percent={family.progressPercent}
          label={`Progresul familiei ${family.label}: ${family.progressPercent}%`} />
      </div>
      <p className="mt-1 break-words text-[11px] leading-snug text-[var(--dim)]">
        {family.summary}
      </p>
      <p className="mt-1 text-[11px] leading-snug">
        Articole <strong>{fmt(family.articlesImported)}/{fmt(family.articlesTotal)}</strong>
        {family.articlesCore !== family.articlesTotal
          ? ` (${fmt(family.articlesCore)} de fond + indexuri)` : ""}
        {" · "}SVG <strong>{fmt(family.svgImported)}/{fmt(family.svgTotal)}</strong>
        {" · "}reguli <strong>{fmt(family.rulesImported)}/{fmt(family.rulesTotal)}</strong>
        {family.contradictionsTotal > 0
          ? <>{" · "}contradicții semnalate <strong>
              {fmt(family.contradictionsImported)}/{fmt(family.contradictionsTotal)}
            </strong></>
          : null}
        {family.vocabularyTotal > 0
          ? <>{" · "}vocabular Neanes <strong>
              {fmt(family.vocabularyImported)}/{fmt(family.vocabularyTotal)}
            </strong>{" · "}exemple reprezentate <strong>{fmt(family.examplesImported)}</strong>
            {" · "}test exclus <strong>{fmt(family.testExcluded)}</strong></>
          : null}
      </p>
      <p className="mt-1 break-words text-[11px] leading-snug text-[var(--dim)]">
        Scor/acoperire: {family.scoreLabel}
        {family.scoreBefore !== null || family.scoreAfter !== null
          ? ` (${score(family.scoreBefore)} → ${score(family.scoreAfter)})` : ""}
      </p>
      <p className="mt-1 break-words text-[11px] leading-snug text-[var(--dim)]">
        Subagenți: {family.agents.join(", ")}.
        {family.importedAt
          ? ` Importat ${new Date(family.importedAt).toLocaleString("ro-RO")}.`
          : " Intră automat la ciclul următor, fără aprobare."}
      </p>
    </div>
  );
}

export function TrainingPanel({ onNotice }: {
  onNotice: (notice: string) => void;
}) {
  const queryClient = useQueryClient();
  const training = useQuery({
    queryKey: ["training"],
    queryFn: () => api.getTraining({}),
  });
  const syntax = useQuery({
    queryKey: ["syntax"],
    queryFn: () => api.getSyntaxModel({}),
    staleTime: 60_000,
  });
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["training"] });
    void queryClient.invalidateQueries({ queryKey: ["state"] });
    void queryClient.invalidateQueries({ queryKey: ["syntax"] });
    void queryClient.invalidateQueries({ queryKey: ["theoreticon-assets"] });
  };
  const proposals = useQuery({
    queryKey: ["code-proposals"],
    queryFn: () => api.getCodeProposals({}),
  });
  const patchLibrary = useQuery({
    queryKey: ["patch-library"],
    queryFn: () => api.getPatchLibrary({}),
  });
  const curriculum = useQuery({
    queryKey: ["code-curriculum"],
    queryFn: () => api.getCodeCurriculum({}),
  });
  // Acordul creatorului: singura poartă spre aplicarea codului
  // propus de modelul local. Aprobat → commit automat cu raport la
  // ciclul orar; respins → lecție în memoria activă a modelului.
  const decideProposal = useMutation({
    mutationFn: (args: { id: number; decision: "aprobat" | "respins" }) =>
      api.decideCodeProposal({ ...args, note: "" }),
    onSuccess: (result) => {
      onNotice(result.message);
      void queryClient.invalidateQueries({ queryKey: ["code-proposals"] });
      void queryClient.invalidateQueries({ queryKey: ["patch-library"] });
    },
    onError: () => onNotice("Decizia nu a putut fi înregistrată acum; propunerea rămâne în așteptare."),
  });
  const trainNow = useMutation({
    mutationFn: () => api.runTrainingCycle({
      trigger: "dezvoltator_administrator", maxPages: 4,
    }),
    onSuccess: (result) => {
      onNotice(`Antrenare: ${result.message} Piste aplicate ${result.tracksApplied}, `
        + `ținute la evaluare ${result.tracksHeld}, lecții noi ${result.lessonsAdded}.`);
      invalidate();
    },
    onError: () => onNotice("Ciclul de antrenare nu a pornit acum; cel automat de 30 de minute rămâne programat."),
  });
  const refreshArticle = useMutation({
    mutationFn: (article: Article) => api.refreshArticle({
      sourceId: article.sourceId, documentId: article.documentId,
    }),
    onSuccess: (result) => {
      onNotice(result.changed
        ? `Articolul s-a actualizat la versiunea ${result.version}.`
        : "Articolul e deja la zi; nimic nu s-a schimbat.");
      invalidate();
    },
    onError: () => onNotice("Reanaliza nu a reușit. Încearcă din nou."),
  });
  const data = training.data;

  return (
    <section aria-label="Subagenți de analiză și antrenare, articole despre documente"
      className="rounded-xl border border-[var(--gold)] bg-[var(--surface-2)] px-3 py-2.5 font-ui text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
          <Brain size={13} aria-hidden />
          Antrenare simultană, automată și curentă — {data?.agents.length ?? 32} subagenți în spate
        </p>
        <button type="button"
          onClick={() => { void training.refetch(); void syntax.refetch(); }}
          disabled={training.isFetching}
          aria-label="Reîncarcă starea antrenării"
          className="ml-auto flex items-center gap-1 rounded-full border border-[var(--gold)] px-2.5 py-1 text-[11px] font-semibold disabled:opacity-45">
          {training.isFetching
            ? <Loader2 size={11} className="animate-spin" aria-hidden />
            : <RefreshCw size={11} aria-hidden />}
          Reîncarcă starea
        </button>
      </div>
      <div className="mt-2 rounded-lg border border-[var(--gold)] bg-[var(--surface)] px-2.5 py-2 text-xs"
        aria-label="Agentul Administrator: cod, aliniere și paginație, PDF, antrenare, model local">
        <p className="font-semibold">Agentul Administrator — în spate, comenzi simple în chat</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] leading-snug text-[var(--dim)]">
          <li><strong className="text-[var(--text)]">Codul softului, cu acordul creatorului:</strong> modelul local propune patch-uri cu diff, teste și scor înainte/după; nimic nu se aplică singur în producție. Aprobă → commit automat cu raport la ciclul orar; Respinge → lecție în memoria activă a modelului. În chat: „propune cod: …”.</li>
          <li><strong className="text-[var(--text)]">Programare pentru modelul local:</strong> curriculum în 10 limbaje (TypeScript, JavaScript, Python, Rust, Go, C++, C#, Java, SQL, Bash/PowerShell), exemple din codul Kratima, exerciții cu evaluare măsurată per limbaj, în antrenarea de noapte pe subseturi (2 limbaje pe noapte).</li>
          <li><strong className="text-[var(--text)]">Aliniază și paginează:</strong> „aliniază”, „paginează”, „gata de tipar” — spațiere sub 0 mm, justify, glas din conținut, scor și Undo.</li>
          <li><strong className="text-[var(--text)]">Imprimă PDF:</strong> „imprimă PDF” — export randat din partitura curentă, foaie curată.</li>
          <li><strong className="text-[var(--text)]">Se antrenează:</strong> cicluri simultane la 30 de minute, memorie activă; „antrenează” pornește un ciclu acum.</li>
          <li><strong className="text-[var(--text)]">Antrenează modelul local:</strong> Qwen — date verificate, LoRA de noapte, evaluare pe setul-test, GGUF/llama.cpp; „model local” raportează starea și scorurile.</li>
        </ul>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <button type="button" disabled={trainNow.isPending}
            onClick={() => trainNow.mutate()}
            aria-label="Pornește acum un ciclu de antrenare al Administratorului"
            className="flex items-center gap-1 rounded-full border border-[var(--gold)] px-2.5 py-1 text-[11px] font-semibold disabled:opacity-45">
            {trainNow.isPending
              ? <Loader2 size={11} className="animate-spin" aria-hidden />
              : <Brain size={11} aria-hidden />}
            Antrenează acum
          </button>
          <span className="text-[11px] text-[var(--dim)]" role="status">
            {proposals.data
              ? `Propuneri de cod: ${proposals.data.proposals.length}`
                + ` (${proposals.data.proposals.filter((item) => item.status === "asteapta_acord" || item.status === "in_coada").length} așteaptă acordul creatorului)`
              : "Coada de cod se încarcă…"}
          </span>
        </div>
        {proposals.data && proposals.data.proposals.length > 0 && (
          <ul className="mt-1.5 space-y-1.5" aria-label="Coada de propuneri de cod, cu acordul creatorului">
            {proposals.data.proposals.slice(0, 6).map((proposal) => {
              const waiting = proposal.status === "asteapta_acord"
                || proposal.status === "in_coada"
                || proposal.status === "pe_ramura"
                || proposal.status === "testat";
              return (
                <li key={proposal.id}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 text-[11px] leading-snug">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <strong>#{proposal.id}</strong>
                    <span className="min-w-0 flex-1 break-words font-semibold">{proposal.title}</span>
                    <span className="rounded-full border border-[var(--gold)] px-1.5 py-0.5 font-semibold">
                      {statusLabel(proposal.status)}
                    </span>
                  </div>
                  <p className="mt-0.5 break-words text-[var(--dim)]">
                    {proposal.origin === "model-local" ? "Propus de modelul local" : proposal.origin === "administrator" ? "Propus de Administrator" : "Propus de Stefan"}
                    {proposal.language ? ` · ${proposal.language}` : ""}
                    {proposal.files.length ? ` · fișiere: ${proposal.files.join(", ")}` : ""}
                    {proposal.scoreBefore !== null || proposal.scoreAfter !== null
                      ? ` · scor ${proposal.scoreBefore ?? "nemăsurat"}% → ${proposal.scoreAfter ?? "nemăsurat"}%`
                      : " · scor nemăsurat"}
                  </p>
                  {proposal.body && proposal.body !== proposal.title && (
                    <p className="mt-0.5 break-words">{proposal.body.slice(0, 600)}</p>
                  )}
                  {proposal.testReport && (
                    <p className="mt-0.5 break-words text-[var(--dim)]">
                      Teste: {proposal.testReport.slice(0, 600)}
                    </p>
                  )}
                  {proposal.diff && (
                    <details className="mt-1">
                      <summary className="cursor-pointer font-semibold">
                        Diff propus ({proposal.diff.split("\n").length} linii)
                      </summary>
                      <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded bg-[var(--surface)] p-2 font-mono text-[10px] leading-snug">{proposal.diff.slice(0, 8000)}</pre>
                    </details>
                  )}
                  {waiting && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <button type="button" disabled={decideProposal.isPending}
                        aria-label={`Aprobă propunerea de cod ${proposal.id} (acordul creatorului)`}
                        onClick={() => decideProposal.mutate({ id: proposal.id, decision: "aprobat" })}
                        className="rounded-full bg-[var(--accent)] px-3 py-1 font-semibold text-[var(--on-accent)] disabled:opacity-45">
                        Aprobă (acordul creatorului)
                      </button>
                      <button type="button" disabled={decideProposal.isPending}
                        aria-label={`Respinge propunerea de cod ${proposal.id}`}
                        onClick={() => decideProposal.mutate({ id: proposal.id, decision: "respins" })}
                        className="rounded-full border border-[var(--accent)] px-3 py-1 font-semibold text-[var(--accent)] disabled:opacity-45">
                        Respinge
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {patchLibrary.data && patchLibrary.data.entries.length > 0 && (
          <div className="mt-2" aria-label="Librăria de patch-uri">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
              Librăria de patch-uri — istoric cerere → aprobare → commit
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-[var(--dim)]">
              {patchLibrary.data.summary}
            </p>
            <ul className="mt-1 space-y-1">
              {patchLibrary.data.entries.slice(0, 8).map((entry) => (
                <li key={entry.id}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 text-[11px] leading-snug">
                  <strong>#{entry.id}</strong>{" "}
                  <span className="font-semibold">{entry.title}</span>
                  {" · "}{statusLabel(entry.status)}
                  {entry.sha ? ` · commit ${entry.sha.slice(0, 12)}` : ""}
                  {entry.decision ? ` · decizie creator: ${entry.decision}` : ""}
                  <span className="block break-words text-[var(--dim)]">
                    {entry.context ? `Context: ${entry.context.slice(0, 220)} · ` : ""}
                    {entry.diffLines ? `diff ${entry.diffLines} linii · ` : ""}
                    {entry.testReport ? `teste: ${entry.testReport.slice(0, 220)} · ` : ""}
                    scor {entry.scoreBefore ?? "nemăsurat"}% → {entry.scoreAfter ?? "nemăsurat"}%
                    {entry.report ? ` · raport: ${entry.report.slice(0, 220)}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {curriculum.data && (
          <div className="mt-2" aria-label="Curriculum de programare al modelului local">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
              Curriculum programare — modelul local · subsetul de noapte: {curriculum.data.tonight.join(" + ")}
            </p>
            <ul className="mt-1 grid gap-1 lg:grid-cols-2">
              {curriculum.data.languages.map((language) => (
                <li key={language.id}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 text-[11px] leading-snug">
                  <span className="font-semibold">{language.name}</span>
                  {" · "}
                  <span role="status">
                    {language.score === null
                      ? "scor nemăsurat (niciun exercițiu evaluat încă)"
                      : `scor măsurat ${language.score}%`}
                  </span>
                  <span className="block break-words text-[var(--dim)]">
                    {language.why} Exemplu Kratima: {language.exampleFile}.{" "}
                    Exerciții: {language.exercises.map((exercise) =>
                      `${exercise.id} (${exercise.bestScore === null ? "nemăsurat" : `${exercise.bestScore}%`}, ${exercise.attempts} încercări)`).join("; ")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <p className="mt-1 text-xs leading-snug text-[var(--dim)]">
        La fiecare 30 de minute cele 8 piste pornesc împreună, fără
        aprobare: sintaxă, cadențe, martirii, text, formatare, teorie,
        Neanes și citire/copie. Loturile liturgice avansează pe toate
        domeniile în același ciclu, toate cărțile cu fișier avansează
        împreună, iar componenta al cărei scor pe setul-test ar scădea
        e ținută separat. Datele servesc citirii partiturii
        (imagine/PDF → structură) și generării copiei editabile randate;
        eficiența scrierii rămâne întâi.
      </p>
      {training.isPending && <p className="mt-2 text-xs">Încarc subagenții…</p>}
      {training.isError && (
        <p className="mt-2 text-xs" role="alert">
          Starea antrenării nu a putut fi încărcată.
        </p>
      )}
      {data && (
        <>
          <p className="mt-2 text-xs leading-snug" role="status">
            <strong>{fmt(data.totals.lessons)}</strong> lecții ·{" "}
            <strong>{fmt(data.totals.sources)}</strong> surse ·{" "}
            <strong>{fmt(data.totals.articles)}</strong> articole vii ·{" "}
            <strong>{fmt(data.totals.contradictionsTotal)}</strong> contradicții semnalate ·{" "}
            <strong>{fmt(data.totals.queuedPages)}</strong> pagini în coada de citire
            {" "}· ciclu la <strong>{data.totals.cadenceMinutes} de minute</strong>
            {data.totals.lastRunAt
              ? ` · ultimul ciclu ${new Date(data.totals.lastRunAt).toLocaleString("ro-RO")} · următorul ~${new Date(new Date(data.totals.lastRunAt).getTime() + data.totals.cadenceMinutes * 60000).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" })}`
              : " · primul ciclu urmează automat"}
            <br />
            Familii: <strong>{data.totals.familiesImported}/{data.totals.familiesTotal}</strong> importate ·{" "}
            articole <strong>{fmt(data.totals.familyArticlesImported)}/{fmt(data.totals.familyArticlesTotal)}</strong> ·{" "}
            SVG <strong>{fmt(data.totals.familySvgImported)}/{fmt(data.totals.familySvgTotal)}</strong> ·{" "}
            reguli <strong>{fmt(data.totals.familyRulesImported)}/{fmt(data.totals.familyRulesTotal)}</strong> ·{" "}
            vocabular Neanes <strong>{fmt(data.totals.vocabularyImported)}/{fmt(data.totals.vocabularyTotal)}</strong>
            <br />
            Theoreticon: <strong>{fmt(data.totals.illustrationsImported)}</strong>
            /{fmt(data.totals.illustrationsTotal)} ilustrații SVG în Figurine ·{" "}
            <strong>{fmt(data.totals.chaptersTranslated)}</strong>
            /{fmt(data.totals.chaptersTotal)} articole de fond traduse
            <br />
            Pipeline Neanes: <strong>{fmt(data.totals.neanesNotes)}</strong> note reale
            analizate din <strong>{fmt(data.totals.neanesDocuments)}</strong> lucrări importate
            {syntax.data && (
              <>
                <br />
                Predicția neumei următoare (model învățat din{" "}
                <strong>{fmt(syntax.data.notes)}</strong> note,{" "}
                {syntax.data.documents} documente): top-1{" "}
                <strong>{syntax.data.evaluation.top1Percent.toLocaleString("ro-RO")}%</strong>,
                top-3{" "}
                <strong>{syntax.data.evaluation.top3Percent.toLocaleString("ro-RO")}%</strong>{" "}
                — măsurat leave-one-document-out pe{" "}
                {fmt(syntax.data.evaluation.samples)} poziții din{" "}
                {syntax.data.evaluation.documents} documente nevăzute la antrenare
              </>
            )}
          </p>

          <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
            Cele 8 piste simultane
          </p>
          <div className="mt-1 grid gap-1.5 lg:grid-cols-2" aria-label="Pistele de antrenare simultană">
            {data.tracks.map((track) => <TrackCard key={track.id} track={track} />)}
          </div>

          <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
            Cele 4 familii — import automat, fără acord
          </p>
          <div className="mt-1 grid gap-1.5 lg:grid-cols-2" aria-label="Familiile de antrenare importate automat">
            {data.families.map((family) => <FamilyCard key={family.id} family={family} />)}
          </div>

          <div className="mt-2 rounded-lg border border-[var(--gold)] bg-[var(--surface)] px-2.5 py-2 text-xs"
            aria-label="Citire și generarea copiei partiturii">
            <p className="font-semibold">Citire și copie — scopul datelor</p>
            <p className="mt-0.5 break-words text-[11px] leading-snug text-[var(--dim)]">
              Imagine/PDF → structură → copie editabilă randată funcțional.
              Set imagine→structură:{" "}
              <strong>{fmt(data.reading.dataset.pairsTotal)} perechi</strong>{" "}
              ({fmt(data.reading.dataset.originals)} originale + {fmt(data.reading.dataset.augmented)} augmentate; {fmt(data.reading.dataset.pairsUsable)}{" "}
              utilizabile, {fmt(data.reading.dataset.pairsExcluded)} excluse fără note) ·{" "}
              {fmt(data.reading.dataset.trainPairs)} antrenare /{" "}
              {fmt(data.reading.dataset.testPairs)} test utilizabile ·{" "}
              {data.reading.dataset.status === "importat"
                ? "importat automat, fără aprobare"
                : "intră automat la ciclul următor, fără aprobare"}.
              Neanes Stefan: 64 pagini / 8.814 note exacte, încredere 1,0,
              split pe lucrări. Cântări liturgice: 763 pagini, încredere
              medie 0,771 ca pondere. Imaginile (~{data.reading.dataset.imagesLocalMb} MB)
              rămân local; în Kratima intră manifestul agregat.
            </p>
            <p className="mt-1 text-[11px] leading-snug">
              Scor structură test (nu acuratețea modelului): neume{" "}
              <strong>{score(data.reading.dataset.test.structureScore.neumePercent)}</strong>
              {" "}({fmt(Math.round(data.reading.dataset.test.structureScore.neumeOk))}/{fmt(data.reading.dataset.test.structureScore.neumeTotal)}) ·{" "}
              martirii <strong>{score(data.reading.dataset.test.structureScore.martyriaPercent)}</strong>
              {" "}({fmt(data.reading.dataset.test.structureScore.martyriaOk)}/{fmt(data.reading.dataset.test.structureScore.martyriaTotal)}) ·{" "}
              silabe <strong>{score(data.reading.dataset.test.structureScore.syllablePercent)}</strong>
              {" "}({fmt(Math.round(data.reading.dataset.test.structureScore.syllableOk))}/{fmt(data.reading.dataset.test.structureScore.syllableTotal)}) ·{" "}
              total <strong>{score(data.reading.dataset.test.structureScore.overallPercent)}</strong> ·{" "}
              copie randabilă Neanes <strong>{score(data.reading.dataset.test.structureScore.renderPercent)}</strong>
              {" "}({fmt(data.reading.dataset.test.structureScore.renderOk)}/{fmt(data.reading.dataset.test.structureScore.renderTotal)})
            </p>
            <p className="mt-0.5 break-words text-[11px] leading-snug text-[var(--dim)]">
              În aplicație, perechi din transcrieri:{" "}
              <strong>{fmt(data.reading.pairsTotal)}</strong> total ·{" "}
              {fmt(data.reading.candidatePairs)} candidate ·{" "}
              {fmt(data.reading.verifiedTrainPairs)} train verificate ·{" "}
              {fmt(data.reading.verifiedTestPairs)} test verificate ·{" "}
              {fmt(data.reading.pagesTotal)} pagini ·{" "}
              {fmt(data.reading.predictionSnapshots)} predicții înghețate ·{" "}
              {fmt(data.reading.uncertainNotes)} neume nesigure în candidate.
              Setul-test nu intră în antrenare.
            </p>
            <p className="mt-1 text-[11px] leading-snug">
              Acuratețe model test: neume <strong>{score(data.reading.testScore.neumePercent)}</strong>
              {" "}({fmt(data.reading.testScore.neumeOk)}/{fmt(data.reading.testScore.neumeTotal)}) ·{" "}
              martirii <strong>{score(data.reading.testScore.martyriaPercent)}</strong>
              {" "}({fmt(data.reading.testScore.martyriaOk)}/{fmt(data.reading.testScore.martyriaTotal)}) ·{" "}
              silabe <strong>{score(data.reading.testScore.syllablePercent)}</strong>
              {" "}({fmt(data.reading.testScore.syllableOk)}/{fmt(data.reading.testScore.syllableTotal)}) ·{" "}
              total <strong>{score(data.reading.testScore.overallPercent)}</strong> ·{" "}
              structură completă pentru randare <strong>{score(data.reading.renderPercent)}</strong>
              {" "}({fmt(data.reading.renderOk)}/{fmt(data.reading.renderTotal)})
            </p>
            <p className="mt-1 break-words text-[11px] leading-snug text-[var(--dim)]">
              {data.reading.method}. Eficiența scrierii rămâne întâi;
              scrierea după imagini începe serios după antrenament,
              datele se pregătesc acum.
            </p>
            <p className="mt-1 text-[11px] leading-snug">
              Poziționarea caracterelor (set imagine→poziții din
              fișierele tale Neanes):{" "}
              <strong>{fmt(data.reading.positioning.groupsTotal)} grupuri</strong>{" "}
              ({fmt(data.reading.positioning.trainGroups)} antrenare /{" "}
              {fmt(data.reading.positioning.testGroups)} test,{" "}
              {fmt(data.reading.positioning.negativeGroups)} negative de
              dezorganizare, {fmt(data.reading.positioning.partsTotal)} părți
              cu rol/poziție, {fmt(data.reading.positioning.groupsWithCoordinates)}{" "}
              grupuri cu coordonate x/lățime).{" "}
              <strong>Poziții corecte % (baseline test):{" "}
              {score(data.reading.positioning.baselineTestPercent)}</strong>{" "}
              ({fmt(data.reading.positioning.testParts)} părți; grupuri
              integral corecte {score(data.reading.positioning.baselineTestGroupsPercent)}).
              Pe rol, slabe: fthora{" "}
              {score(data.reading.positioning.perRoleTestPercent.fthora ?? null)} ·
              accidentale {score(data.reading.positioning.perRoleTestPercent.accidental ?? null)} ·
              gorgon {score(data.reading.positioning.perRoleTestPercent.gorgon ?? null)};
              tari: temporal {score(data.reading.positioning.perRoleTestPercent.temporal ?? null)} ·
              expresie {score(data.reading.positioning.perRoleTestPercent.expresie ?? null)} ·
              vareia/martirie {score(data.reading.positioning.perRoleTestPercent.vareia ?? null)}.
            </p>
            <p className="mt-0.5 break-words text-[11px] leading-snug text-[var(--dim)]">
              Reguli măsurate: gorgon deasupra{" "}
              {score(data.reading.positioning.gorgonAbovePercent)}, dedesubt{" "}
              {score(data.reading.positioning.gorgonBelowPercent)} (kentimata
              singură {data.reading.positioning.kentimataGorgonBelow} dedesubt;
              regula ta acoperă {score(data.reading.positioning.gorgonRuleCoveragePercent)},
              poziția scrisă se păstrează) · klasma deasupra{" "}
              {fmt(data.reading.positioning.klasmaAbove)} / dedesubt{" "}
              {fmt(data.reading.positioning.klasmaBelow)} · apli/dipli
              dedesubt {fmt(data.reading.positioning.apliBelow)}/
              {fmt(data.reading.positioning.dipliBelow)} · heteron conectat
              sub grup {fmt(data.reading.positioning.heteronConnectingBelow)} ·
              vareia stânga-deasupra {fmt(data.reading.positioning.vareiaLeftAbove)} ·
              fthora deasupra {fmt(data.reading.positioning.fthoraAbove)} /
              dedesubt {fmt(data.reading.positioning.fthoraBelow)} (depinde de
              notă/context) · rădăcina martiriei dedesubt{" "}
              {data.reading.positioning.martyriaRootBelow}.{" "}
              {data.reading.positioning.spacingNote}{" "}
              {data.reading.positioning.modelScoreNote}
            </p>
            {data.reading.pairs.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-[11px] text-[var(--dim)]">
                {data.reading.pairs.map((pair) => (
                  <li key={pair.documentId} className="break-words">
                    {pair.title} · {pair.split} · {pair.status} · {pair.pageCount} pagini
                    {pair.hasPrediction ? " · predicție înghețată" : " · fără predicție înghețată"}
                    {pair.scorePercent !== null ? ` · scor ${score(pair.scorePercent)}` : ""}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-2 rounded-lg border border-[var(--gold)] bg-[var(--surface)] px-2.5 py-2 text-xs"
            aria-label="Antrenare prioritară pe antologia cântărilor liturgice">
            <p className="font-semibold">
              Antologia cântărilor liturgice — toate domeniile în același ciclu
            </p>
            <p className="mt-0.5 break-words text-[11px] leading-snug text-[var(--dim)]">
              Pagini procesate:{" "}
              <strong>{fmt(data.liturgy.pagesProcessed)}/{fmt(data.liturgy.pages)}</strong>
              {" "}(loturi de {data.liturgy.batchPages} pagini;{" "}
              {fmt(data.liturgy.scorePagesImported)}/{fmt(data.liturgy.scorePagesTotal)}{" "}
              pagini cu partitură) · exemple în memoria activă:{" "}
              <strong>{fmt(data.liturgy.examplesImported)}</strong>
              /{fmt(data.liturgy.examplesTotal)} de antrenare
              {" "}· set-test neatins:{" "}
              {fmt(data.liturgy.testExcluded)}/{fmt(data.liturgy.testTotal)} exemple excluse
              (paginile %10==0, {data.liturgy.testPages} pagini, doar pentru
              măsurare) · mapare fonturi BZ/MK: sigur{" "}
              {data.liturgy.confidenceSigurPct.toLocaleString("ro-RO")}%, probabil{" "}
              {data.liturgy.confidenceProbabilPct.toLocaleString("ro-RO")}% —
              încrederea e pondere (sigur=1, probabil=
              {data.liturgy.weightProbabil.toLocaleString("ro-RO")}), nu filtru.
              Vocabularul Neanes intră paralel pentru citire/copie; modelul
              vechi nu e înlocuit cât scorul lui pe setul-test e mai mare.
            </p>
            <ul className="mt-1.5 space-y-1.5">
              {data.liturgy.domains.map((domain) => (
                <li key={domain.domain} className="text-[11px] leading-snug">
                  <div className="flex flex-wrap items-center gap-x-2">
                    <strong>{domain.label}</strong>
                    <span className="text-[var(--dim)]">({domain.agents})</span>
                    <span className="ml-auto">{statusLabel(domain.status)}
                      {domain.nextBatch ? ` · lotul ${domain.nextBatch}/${domain.batchesTotal}` : ""}
                    </span>
                  </div>
                  <ProgressBar percent={domain.progressPercent}
                    label={`Progresul domeniului ${domain.label}: ${domain.progressPercent}%`} />
                  <span className="break-words text-[var(--dim)]">
                    {fmt(domain.examplesImported)}/{fmt(domain.examplesTotal)} exemple ·{" "}
                    {fmt(domain.pagesProcessed)} pagini · scor test{" "}
                    <strong className="text-[var(--text)]">
                      {score(domain.scoreBefore)} → {score(domain.scoreAfter)}
                    </strong>{" "}
                    ({domain.scoreLabel}
                    {domain.testSamples > 0
                      ? `, ${fmt(domain.testSamples)} poziții de test` : ""})
                    {domain.held
                      ? " · lotul e ținut separat, celelalte domenii avansează"
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-2 flex flex-col gap-1.5" aria-label="Subagenții: progres, nivel de inteligență și evoluție">
            {[...new Set(data.agents.map((agent) => agent.family))].map((family) => (
              <div key={family} className="contents">
                <p className="mt-2 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
                  {family} ({data.agents.filter((agent) => agent.family === family).length})
                </p>
                {data.agents.filter((agent) => agent.family === family).map((agent) => {
                  const levelLabel = agent.level === "avansat" ? "avansat"
                    : agent.level === "mediu" ? "mediu"
                    : agent.level === "incepator" ? "începător"
                    : "nemăsurat încă";
                  return (
                    <div key={agent.id}
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold">{agent.name}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          agent.level === "avansat"
                            ? "bg-[var(--gold)] text-black"
                            : "border border-[var(--border)] text-[var(--dim)]"}`}>
                          {levelLabel}
                          {agent.evalScore !== null ? ` · ${agent.evalScore}%` : ""}
                        </span>
                        <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px] text-[var(--dim)]">
                          pista {agent.trackLabel} · {statusLabel(agent.trackStatus)}
                        </span>
                        {agent.delta !== null && agent.delta !== 0 && (
                          <span className={`font-semibold ${
                            agent.delta > 0 ? "text-green-700" : "text-[var(--rubric)]"}`}
                            role="status"
                            aria-label={`Evoluție față de actualizarea anterioară: ${agent.delta > 0 ? "+" : ""}${agent.delta} puncte`}>
                            {agent.delta > 0 ? `▲ +${agent.delta}` : `▼ ${agent.delta}`}
                          </span>
                        )}
                        <span className="ml-auto font-medium" role="status">
                          {fmt(agent.lessons)} lecții · {fmt(agent.runs)} cicluri
                        </span>
                      </div>
                      <div className="mt-1.5">
                        <ProgressBar percent={agent.progressPercent}
                          label={`Progresul pistei pentru ${agent.name}: ${agent.progressPercent}%`} />
                      </div>
                      <p className="mt-1 break-words text-[11px] leading-snug text-[var(--dim)]">
                        {agent.cycleSummary}
                      </p>
                      <p className="mt-1 break-words text-[11px] leading-snug text-[var(--dim)]">
                        {agent.evalLabel
                          ? `Inteligență măsurată: ${agent.evalLabel}. `
                          : "Inteligența se măsoară la primul ciclu, pe date reale. "}
                        Memorie activă: {fmt(agent.memoryCount)} lecții/decizii
                        {agent.memoryUpdatedAt
                          ? `, actualizată ${new Date(agent.memoryUpdatedAt).toLocaleString("ro-RO")}`
                          : ", încă goală"}
                        {agent.familyLessons > 0 || agent.familyMemories > 0
                          ? `. Din cele 4 familii: ${fmt(agent.familyLessons)} lecții, ${fmt(agent.familyMemories)} memorii`
                          : ""}
                        {agent.memoryLatest
                          ? `. A reținut nou: ${agent.memoryLatest}`
                          : "."}
                      </p>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
            <BookOpen size={13} aria-hidden /> Surse de antrenare
          </p>
          <div className="mt-1 flex flex-col gap-1">
            {data.sources.map((source) => (
              <div key={source.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs">
                <p className="break-words font-semibold leading-snug">{source.title}</p>
                <p className="break-words text-[11px] text-[var(--dim)]">
                  {source.author ? `${source.author} · ` : ""}
                  {source.kind} · {fmt(source.pages)} pagini · citite{" "}
                  {fmt(source.pagesProcessed)}/{fmt(source.pages)} · {source.status}
                  {source.hasFile ? "" : " · pachetul extras intră automat; fișierul încărcat continuă citirea pe loturi"}
                </p>
                <p className="mt-0.5 break-words text-[11px] leading-snug text-[var(--dim)]">
                  {source.note}
                </p>
                <div className="mt-1">
                  <ProgressBar
                    percent={source.pages > 0
                      ? Math.min(100, source.pagesProcessed / source.pages * 100) : 0}
                    label={`Progresul citirii sursei ${source.title}`} />
                </div>
              </div>
            ))}
          </div>

          {data.jobs.length > 0 && (
            <>
              <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
                Încărcări acceptate de algoritmi
              </p>
              <ul className="mt-1 space-y-1 text-xs">
                {data.jobs.slice(0, 6).map((job) => (
                  <li key={job.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5">
                    <strong className="break-words">{job.filename}</strong>{" "}
                    <span className="text-[var(--dim)]">
                      · {job.kind} → {job.route} · {job.status}
                      {job.pages > 0 ? ` · ${job.pagesProcessed}/${job.pages} pagini` : ""}
                    </span>
                    <span className="block break-words text-[11px] text-[var(--dim)]">{job.message}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {data.contradictions.length > 0 && (
            <>
              <p className="mt-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--rubric)]">
                <TriangleAlert size={13} aria-hidden />
                Contradicții între surse ({fmt(data.totals.contradictionsTotal)} semnalate)
              </p>
              <ul className="mt-1 space-y-1 text-xs">
                {data.contradictions.map((lesson) => (
                  <li key={lesson.id} className="rounded-lg border border-[var(--rubric)] bg-[var(--surface)] px-2.5 py-1.5">
                    <strong className="break-words">{lesson.title}</strong>{" "}
                    <span className="break-words text-[var(--dim)]">[{lesson.citation}]</span>
                    <span className="block break-words text-[11px] text-[var(--dim)]">
                      Contrazice: {lesson.contradictionWith}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}

          <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
            Articole vii — cele mai recente {data.articles.length} din {fmt(data.totals.articles)}
          </p>
          <div className="mt-1 flex flex-col gap-1.5">
            {data.articles.length === 0 && (
              <p className="text-xs text-[var(--dim)]">
                Niciun articol încă; primul document încărcat primește fișa lui.
              </p>
            )}
            {data.articles.map((article) => (
              <ArticleCard key={article.id} article={article}
                refreshing={refreshArticle.isPending}
                onRefresh={(a) => refreshArticle.mutate(a)} />
            ))}
          </div>

          {data.recentLessons.length > 0 && (
            <>
              <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
                Lecții intrate automat, recent
              </p>
              <ul className="mt-1 space-y-0.5 text-[11px] leading-snug text-[var(--dim)]">
                {data.recentLessons.slice(0, 8).map((lesson) => (
                  <li key={lesson.id} className="break-words">
                    [{lesson.agent}] {lesson.title} — {lesson.citation}
                    {lesson.status === "contradictie" ? " ⚠ contradicție" : ""}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
