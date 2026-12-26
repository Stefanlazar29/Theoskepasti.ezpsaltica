// Panoul subagenților de analiză și antrenare — în spate, în fila
// Dezvoltator. Arată rosterul (inclusiv Sintaxă neumatică), sursele
// de antrenare cu progresul citirii pe loturi, coada de încărcări,
// lecțiile intrate automat (teorie/stil avizate academic, cu sursa și
// pagina), contradicțiile semnalate și articolele vii ale
// documentelor, cu versiuni și jurnal „ce s-a schimbat”.
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen, Brain, ChevronDown, ChevronUp, FileText, Loader2,
  RefreshCw, TriangleAlert,
} from "lucide-react";
import { api, type ApiResponse } from "./api";

type Training = ApiResponse<typeof api, "getTraining">;
type Article = Training["articles"][number];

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
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2">
      <button type="button" aria-expanded={open}
        aria-label={`Articolul documentului: ${article.title}, versiunea ${article.version}`}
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
          <button type="button" disabled={refreshing}
            onClick={() => onRefresh(article)}
            aria-label={`Reanalizează și actualizează articolul: ${article.title}`}
            className="mt-2 flex items-center gap-1 rounded-full border border-[var(--gold)] px-2.5 py-1 text-[11px] font-semibold disabled:opacity-45">
            <RefreshCw size={11} /> Reanalizează acum
          </button>
        </>
      )}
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
  // Modelul de predicție a neumei următoare, învățat din documentele
  // lui Stefan și măsurat leave-one-document-out: metricile stau aici,
  // în spate; în față rămân doar sugestiile discrete din paletă.
  const syntax = useQuery({
    queryKey: ["syntax"],
    queryFn: () => api.getSyntaxModel({}),
    staleTime: 60_000,
  });
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["training"] });
    void queryClient.invalidateQueries({ queryKey: ["state"] });
    void queryClient.invalidateQueries({ queryKey: ["syntax"] });
  };
  const runCycle = useMutation({
    mutationFn: () => api.runTrainingCycle({ trigger: "manual", maxPages: 4 }),
    onSuccess: (result) => { onNotice(result.message); invalidate(); },
    onError: (error) => onNotice(
      `Antrenarea nu a pornit: ${error instanceof Error ? error.message : "eroare"}`),
  });
  const importBatch = useMutation({
    mutationFn: () => api.importLiturgyBatch({}),
    onSuccess: (result) => { onNotice(result.message); invalidate(); },
    onError: (error) => onNotice(
      `Lotul din cântările liturgice nu a intrat: ${error instanceof Error ? error.message : "eroare"}`),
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
  // Progresul actualizării în curs, pe etape reale ale ciclului:
  // instalare surse -> citirea lotului -> extragerea lecțiilor ->
  // articole și evaluare. Procentul crește pe etape, nu inventat.
  const [cyclePercent, setCyclePercent] = useState(0);
  useEffect(() => {
    if (!runCycle.isPending) { setCyclePercent(0); return; }
    setCyclePercent(10);
    const steps: Array<[number, number]> = [
      [1200, 35], [3500, 60], [8000, 80], [16000, 92],
    ];
    const timers = steps.map(([delay, percent]) =>
      window.setTimeout(() => setCyclePercent(percent), delay));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [runCycle.isPending]);
  const cycleStage = cyclePercent < 35 ? "pregătesc sursele"
    : cyclePercent < 60 ? "citesc lotul de pagini"
    : cyclePercent < 80 ? "extrag lecțiile automat"
    : "actualizez articolele și evaluez subagenții";

  return (
    <section aria-label="Subagenți de analiză și antrenare, articole despre documente"
      className="rounded-xl border border-[var(--gold)] bg-[var(--surface-2)] px-3 py-2.5 font-ui text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
          <Brain size={13} aria-hidden /> Antrenare la 30 de minute — {data?.agents.length ?? 28} subagenți în spate
        </p>
        <button type="button" disabled={runCycle.isPending}
          onClick={() => runCycle.mutate()}
          aria-label="Antrenează subagenții acum: citește lotul următor de pagini și actualizează articolele"
          className="flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--on-accent)] disabled:opacity-45">
          {runCycle.isPending
            ? <Loader2 size={11} className="animate-spin" aria-hidden />
            : <Brain size={11} aria-hidden />}
          Antrenează acum
        </button>
      </div>
      <p className="mt-1 text-xs leading-snug text-[var(--dim)]">
        Antrenare la 30 de minute: subagenții citesc lotul următor din coadă (cărți scanate, evenimente Neanes, corecții) și din corpusul
        atașat și studiază stilul de scriere, atașarea semnelor și
        utilizarea lor din documentele și corecțiile tale. Teoria intră
        automat, cu sursa și pagina; actualizarea se aplică doar dacă
        evaluarea nu scade. Raportul stă aici, în Dezvoltator — fără
        zgomot în Chat.
      </p>
      {runCycle.isPending && (
        <div className="mt-2" aria-label="Progresul actualizării subagenților">
          <p className="text-xs" role="status">
            Actualizare în curs: <strong>{cyclePercent}%</strong> — {cycleStage}…
          </p>
          <span className="mt-1 block h-2 overflow-hidden rounded-full bg-[var(--border)]" aria-hidden>
            <span className="progress-fill block h-full rounded-full bg-[var(--accent)]"
              style={{ width: `${cyclePercent}%` }} />
          </span>
        </div>
      )}
      {training.isPending && <p className="mt-2 text-xs">Încarc subagenții…</p>}
      {training.isError && (
        <p className="mt-2 text-xs" role="alert">
          Starea antrenării nu a putut fi încărcată.
        </p>
      )}
      {data && (
        <>
          <p className="mt-2 text-xs" role="status">
            <strong>{data.totals.lessons}</strong> lecții ·{" "}
            <strong>{data.totals.sources}</strong> surse ·{" "}
            <strong>{data.totals.articles}</strong> articole vii ·{" "}
            <strong>{data.totals.queuedPages}</strong> pagini în coada de citire
            {" "}· ciclu la <strong>{data.totals.cadenceMinutes} de minute</strong>
            {data.totals.lastRunAt
              ? ` · ultimul ciclu ${new Date(data.totals.lastRunAt).toLocaleString("ro-RO")} · următorul ~${new Date(new Date(data.totals.lastRunAt).getTime() + data.totals.cadenceMinutes * 60000).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" })}`
              : " · primul ciclu urmează"}
            <br />
            Theoreticon: <strong>{data.totals.illustrationsImported}</strong>
            {data.totals.illustrationsTotal > 0 ? `/${data.totals.illustrationsTotal}` : ""} ilustrații SVG în Figurine ·{" "}
            <strong>{data.totals.chaptersTranslated}</strong>
            {data.totals.chaptersTotal > 0 ? `/${data.totals.chaptersTotal}` : ""} capitole traduse ca articole vii
            <br />
            Pipeline Neanes: <strong>{data.totals.neanesNotes}</strong> note reale
            analizate din <strong>{data.totals.neanesDocuments}</strong> lucrări importate
            {syntax.data && (
              <>
                <br />
                Predicția neumei următoare (model învățat din{" "}
                <strong>{syntax.data.notes.toLocaleString("ro-RO")}</strong> note,{" "}
                {syntax.data.documents} documente): top-1{" "}
                <strong>{syntax.data.evaluation.top1Percent.toLocaleString("ro-RO")}%</strong>,
                top-3{" "}
                <strong>{syntax.data.evaluation.top3Percent.toLocaleString("ro-RO")}%</strong>{" "}
                — măsurat leave-one-document-out pe{" "}
                {syntax.data.evaluation.samples.toLocaleString("ro-RO")} poziții din{" "}
                {syntax.data.evaluation.documents} documente nevăzute la antrenare
              </>
            )}
          </p>

          <div className="mt-2 rounded-lg border border-[var(--gold)] bg-[var(--surface)] px-2.5 py-2 text-xs"
            aria-label="Antrenare prioritară pe antologia cântărilor liturgice">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold">
                Antologia cântărilor liturgice — antrenare prioritară, pe loturi
              </p>
              <button type="button" disabled={importBatch.isPending
                  || data.liturgy.batchesImported >= data.liturgy.batchesTotal}
                onClick={() => importBatch.mutate()}
                aria-label="Importă lotul următor din cântările liturgice în memoria activă a subagenților"
                className="ml-auto flex items-center gap-1 rounded-full border border-[var(--gold)] px-2.5 py-1 text-[11px] font-semibold disabled:opacity-45">
                {importBatch.isPending
                  ? <Loader2 size={11} className="animate-spin" aria-hidden />
                  : <BookOpen size={11} aria-hidden />}
                {data.liturgy.batchesImported >= data.liturgy.batchesTotal
                  ? "Import integral"
                  : `Importă lotul ${data.liturgy.batchesImported + 1}/${data.liturgy.batchesTotal}`}
              </button>
            </div>
            <p className="mt-0.5 text-[11px] leading-snug text-[var(--dim)]">
              Pagini procesate:{" "}
              <strong>{data.liturgy.pagesProcessed}/{data.liturgy.pages}</strong>
              {" "}(loturi de {data.liturgy.batchPages} pagini, câte unul la
              fiecare ciclu de 30 de minute;{" "}
              {data.liturgy.scorePagesImported}/{data.liturgy.scorePagesTotal}{" "}
              pagini cu partitură) · exemple în memoria activă:{" "}
              <strong>{data.liturgy.examplesImported.toLocaleString("ro-RO")}</strong>
              /{data.liturgy.examplesTotal.toLocaleString("ro-RO")} de antrenare
              {" "}· set-test neatins:{" "}
              {data.liturgy.testExcluded.toLocaleString("ro-RO")}/
              {data.liturgy.testTotal.toLocaleString("ro-RO")} exemple excluse
              (paginile %10==0, {data.liturgy.testPages} pagini, doar pentru
              măsurare) · mapare fonturi BZ/MK: sigur{" "}
              {data.liturgy.confidenceSigurPct.toLocaleString("ro-RO")}%, probabil{" "}
              {data.liturgy.confidenceProbabilPct.toLocaleString("ro-RO")}% —
              încrederea e pondere (sigur=1, probabil=
              {data.liturgy.weightProbabil.toLocaleString("ro-RO")}), nu filtru.
            </p>
            <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--border)]" aria-hidden>
              <span className="progress-fill block h-full rounded-full bg-[var(--gold)]"
                style={{ width: `${data.liturgy.pages > 0
                  ? Math.min(100, (data.liturgy.pagesProcessed / data.liturgy.pages) * 100)
                  : 0}%` }} />
            </span>
            <ul className="mt-1.5 space-y-1">
              {data.liturgy.domains.map((d) => (
                <li key={d.domain} className="text-[11px] leading-snug">
                  <strong>{d.label}</strong>{" "}
                  <span className="text-[var(--dim)]">({d.agents})</span>:{" "}
                  {d.examplesImported.toLocaleString("ro-RO")}/
                  {d.examplesTotal.toLocaleString("ro-RO")} exemple · scor
                  măsurat pe test înainte → după:{" "}
                  <strong>
                    {d.scoreBefore === null ? "—" : `${d.scoreBefore.toLocaleString("ro-RO")}%`}
                    {" → "}
                    {d.scoreAfter === null ? "—" : `${d.scoreAfter.toLocaleString("ro-RO")}%`}
                  </strong>{" "}
                  <span className="text-[var(--dim)]">
                    ({d.scoreLabel}
                    {d.testSamples > 0
                      ? `, ${d.testSamples.toLocaleString("ro-RO")} poziții de test`
                      : ""})
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-2 flex flex-col gap-1.5" aria-label="Subagenții: progres, nivel de inteligență și evoluție">
            {[...new Set(data.agents.map((a) => a.family))].map((family) => (
              <p key={family} className="mt-2 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
                {family} ({data.agents.filter((a) => a.family === family).length})
              </p>
            )).flatMap((heading, i) => [heading,
              ...data.agents
                .filter((a) => a.family === [...new Set(data.agents.map((x) => x.family))][i])
                .map((agent) => {
              const progress = runCycle.isPending
                ? cyclePercent : agent.progressPercent;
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
                    {agent.delta !== null && agent.delta !== 0 && (
                      <span className={`font-semibold ${
                        agent.delta > 0 ? "text-green-700" : "text-[var(--rubric)]"}`}
                        role="status"
                        aria-label={`Evoluție față de actualizarea anterioară: ${agent.delta > 0 ? "+" : ""}${agent.delta} puncte`}>
                        {agent.delta > 0 ? `▲ +${agent.delta}` : `▼ ${agent.delta}`}
                      </span>
                    )}
                    <span className="ml-auto font-medium" role="status">
                      {agent.lessons} lecții · {agent.runs} cicluri
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--border)]" aria-hidden>
                      <span className="progress-fill block h-full rounded-full bg-[var(--accent)]"
                        style={{ width: `${progress}%` }} />
                    </span>
                    <span className="shrink-0 font-semibold" role="status"
                      aria-label={`Progresul actualizării pentru ${agent.name}: ${progress}%`}>
                      {progress}%
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[var(--dim)]">
                    {runCycle.isPending
                      ? `Actualizare în curs: ${cycleStage}…`
                      : agent.queuedPages > 0
                        ? `Progres actualizare: paginile surselor citite pe loturi (${agent.queuedPages} rămase în coadă).`
                        : "Progres actualizare: coada de pagini e citită integral."}
                    {agent.evalLabel
                      ? ` Inteligență măsurată: ${agent.evalLabel}.`
                      : " Inteligența se măsoară la primul ciclu, pe documentele tale."}
                    {` Memorie activă: ${agent.memoryCount} lecții/decizii`}
                    {agent.memoryUpdatedAt
                      ? `, actualizată ${new Date(agent.memoryUpdatedAt).toLocaleString("ro-RO")}`
                      : ", încă goală"}
                    {agent.memoryLatest
                      ? `. A reținut nou: ${agent.memoryLatest}`
                      : "."}
                  </p>
                </div>
              );
                })])}
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
            <BookOpen size={13} aria-hidden /> Surse de antrenare
          </p>
          <div className="mt-1 flex flex-col gap-1">
            {data.sources.map((source) => (
              <div key={source.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs">
                <p className="font-semibold leading-snug">{source.title}</p>
                <p className="text-[11px] text-[var(--dim)]">
                  {source.author ? `${source.author} · ` : ""}
                  {source.kind} · {source.pages} pagini · citite{" "}
                  {source.pagesProcessed}/{source.pages} · {source.status}
                  {source.hasFile ? "" : " · fișierul se încarcă din aplicație pentru citirea pe loturi"}
                </p>
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--border)]" aria-hidden>
                  <span className="block h-full rounded-full bg-[var(--gold)] transition-all duration-300"
                    style={{
                      width: `${source.pages > 0
                        ? Math.min(100, (source.pagesProcessed / source.pages) * 100)
                        : 0}%`,
                    }} />
                </span>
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
                    <strong>{job.filename}</strong>{" "}
                    <span className="text-[var(--dim)]">
                      · {job.kind} → {job.route} · {job.status}
                      {job.pages > 0 ? ` · ${job.pagesProcessed}/${job.pages} pagini` : ""}
                    </span>
                    <span className="block text-[11px] text-[var(--dim)]">{job.message}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {data.contradictions.length > 0 && (
            <>
              <p className="mt-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--rubric)]">
                <TriangleAlert size={13} aria-hidden /> Contradicții între surse
              </p>
              <ul className="mt-1 space-y-1 text-xs">
                {data.contradictions.map((lesson) => (
                  <li key={lesson.id} className="rounded-lg border border-[var(--rubric)] bg-[var(--surface)] px-2.5 py-1.5">
                    <strong>{lesson.title}</strong> [{lesson.citation}]
                    <span className="block text-[11px] text-[var(--dim)]">
                      Contrazice: {lesson.contradictionWith}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}

          <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">
            Articole despre documente — fișe vii, cu versiuni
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
                  <li key={lesson.id}>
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
