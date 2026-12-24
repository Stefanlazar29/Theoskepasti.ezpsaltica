// Panoul Teorie: corpusul normativ Theoreticon Mega instalat în Kratima
// ca bază de verificare și lucru normativ — statistici, verificarea
// partiturii deschise după regulile cărții (cu citarea paginii) și
// căutare în cele 1.664 de reguli + 794 de termeni de glosar teoretic.
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen, Check, ChevronDown, ChevronUp, Download, Loader2,
  Scale, Search, ShieldCheck, TriangleAlert,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();
import type { ScoreElement } from "./neumes";
import { verifyScoreTheory, type TheoryFinding } from "./theoryVerify";

type Rule = ApiResponse<typeof api, "searchTheory">["rules"][number];
type Term = ApiResponse<typeof api, "searchTheory">["terms"][number];

const CATEGORY_LABELS: Record<string, string> = {
  "istorie-teorie": "Istorie și teorie",
  "timp-ritm": "Timp și ritm",
  "scari-genera": "Scări și genera",
  "intervale": "Intervale",
  "glasuri": "Glasuri",
  "semne-cantitative": "Semne cantitative",
  "melopeie-compozitie": "Melopeie și compoziție",
  "cadente-formule": "Cadențe și formule",
  "didactica": "Didactică",
  "fthore-alteratii": "Fthore și alterații",
  "martirii": "Martirii",
  "parallaghi-solfegiu": "Parallaghi / solfegiu",
  "semne-calitative": "Semne calitative",
  "ison": "Ison",
  "transpozitie-modulatie": "Transpoziție și modulație",
  "ortografie-pozitionare": "Ortografie și poziționare",
};

function citationOf(rule: Rule): string {
  const parts = [`PDF ${rule.paginaPdf}`];
  if (rule.paginaTiparita && rule.paginaTiparita !== "—") parts.push(`tipărit ${rule.paginaTiparita}`);
  if (rule.paragraf && rule.paragraf !== "—") parts.push(rule.paragraf);
  return `${rule.id} · ${parts.join(" · ")}`;
}

function RuleCard({ rule }: { rule: Rule }) {
  const [open, setOpen] = useState(false);
  const hasExtra = (rule.exceptii && rule.exceptii !== "—") ||
    (rule.conflicteNeanes && rule.conflicteNeanes !== "—") ||
    (rule.constrangereOcr && rule.constrangereOcr !== "—") ||
    (rule.relevantaDiortosire && rule.relevantaDiortosire !== "—");
  return (
    <li className="rounded-lg bg-[var(--surface-2)] px-2.5 py-2">
      <p className="font-semibold leading-snug">{rule.titlu}</p>
      <p className="mt-0.5 text-[11px] leading-snug text-[var(--dim)]">
        {citationOf(rule)} · {CATEGORY_LABELS[rule.categorie] ?? rule.categorie} · {rule.tipVerificare}
        {rule.actiuneEditor !== "niciuna" ? ` · editor: ${rule.actiuneEditor}` : ""} · încredere {rule.incredere}
      </p>
      <p className="mt-1 leading-snug">{rule.regula}</p>
      {rule.termeni.length > 0 && (
        <p className="font-greek mt-1 text-[13px] leading-snug text-[var(--dim)]">
          {rule.termeni.join(" · ")}
        </p>
      )}
      {rule.semne.length > 0 && (
        <p className="mt-0.5 text-[12px] leading-snug text-[var(--dim)]">
          Semne/glasuri/scări: {rule.semne.join(", ")}
        </p>
      )}
      {hasExtra && (
        <>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
            className="mt-1 flex items-center gap-1 text-[12px] font-medium text-[var(--accent)]">
            {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {open ? "Ascunde detaliile" : "Excepții, Neanes, OCR, diortosire"}
          </button>
          {open && (
            <div className="mt-1 flex flex-col gap-1 text-[12px] leading-snug text-[var(--dim)]">
              <p>{rule.capitol}{rule.sectiune ? ` — ${rule.sectiune}` : ""}</p>
              {rule.exceptii && rule.exceptii !== "—" && <p><strong>Excepții:</strong> {rule.exceptii}</p>}
              {rule.conflicteNeanes && rule.conflicteNeanes !== "—" && (
                <p><strong>Diferență față de Neanes:</strong> {rule.conflicteNeanes}</p>
              )}
              {rule.constrangereOcr && rule.constrangereOcr !== "—" && (
                <p><strong>Constrângere pentru transcriere/model:</strong> {rule.constrangereOcr}</p>
              )}
              {rule.relevantaDiortosire && rule.relevantaDiortosire !== "—" && (
                <p><strong>Relevanță pentru diortosire:</strong> {rule.relevantaDiortosire}</p>
              )}
            </div>
          )}
        </>
      )}
    </li>
  );
}

function TermRow({ term }: { term: Term }) {
  return (
    <li className="rounded-lg bg-[var(--surface-2)] px-2.5 py-1.5">
      <span className="font-greek font-semibold">{term.termenGrec}</span>
      {term.transliterare && <span className="text-[var(--dim)]"> ({term.transliterare})</span>}
      {" = "}{term.echivalentRoman}
      {term.definitie && <span className="block text-[12px] leading-snug text-[var(--dim)]">{term.definitie}</span>}
      <span className="block text-[11px] text-[var(--dim)]">
        PDF {term.paginiPdf}{term.paginiTiparite ? ` · tipărit ${term.paginiTiparite}` : ""}
        {term.aparitii > 1 ? ` · ${term.aparitii} apariții` : ""}
      </span>
    </li>
  );
}

export function TheoryPanel({ elements, onSelect, onNotice }: {
  elements: ScoreElement[];
  onSelect: (index: number) => void;
  onNotice: (notice: string) => void;
}) {
  const queryClient = useQueryClient();
  const stats = useQuery({ queryKey: ["theory-stats"], queryFn: () => api.theoryStats({}) });
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [categorie, setCategorie] = useState("");
  const [tip, setTip] = useState("");
  const [actiune, setActiune] = useState("");
  const [offset, setOffset] = useState(0);
  const [findings, setFindings] = useState<TheoryFinding[] | null>(null);
  const [openedRule, setOpenedRule] = useState<Rule | null>(null);

  const search = useQuery({
    queryKey: ["theory-search", submittedQuery, categorie, tip, actiune, offset],
    queryFn: () => api.searchTheory({
      query: submittedQuery, categorie, tipVerificare: tip,
      actiuneEditor: actiune, limit: 30, offset,
    }),
    enabled: stats.data?.installed === true,
  });

  const install = useMutation({
    mutationFn: () => api.installTheoryCorpus({}),
    onSuccess: (result) => {
      onNotice(`Corpusul normativ Theoreticon Mega e instalat: ${result.rules} reguli și ${result.terms} termeni de glosar teoretic, cu pagina sursă.`);
      void queryClient.invalidateQueries({ queryKey: ["theory-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["theory-search"] });
      void queryClient.invalidateQueries({ queryKey: ["state"] });
    },
    onError: (error) => onNotice(`Instalarea corpusului a eșuat: ${error instanceof Error ? error.message : "eroare necunoscută"}`),
  });

  const openRule = useMutation({
    mutationFn: (id: string) => api.getTheoryRule({ id }),
    onSuccess: (result) => {
      if (result.rule) setOpenedRule(result.rule);
      else onNotice("Regula nu a fost găsită în corpus (poate nu e instalat încă).");
    },
    onError: () => onNotice("Regula nu a putut fi deschisă."),
  });

  const counts = useMemo(() => {
    if (!findings) return null;
    return {
      erori: findings.filter((f) => f.severity === "eroare").length,
      avertismente: findings.filter((f) => f.severity === "avertisment").length,
      sugestii: findings.filter((f) => f.severity === "sugestie").length,
    };
  }, [findings]);

  if (stats.isPending) {
    return (
      <p className="flex items-center gap-2 font-ui text-sm text-[var(--dim)]">
        <Loader2 className="animate-spin" size={16} /> Se încarcă corpusul normativ…
      </p>
    );
  }
  const data = stats.data;

  return (
    <div className="flex flex-col gap-3 font-ui text-sm">
      <section>
        <h3 className="flex items-center gap-1.5 font-semibold">
          <Scale size={16} /> Corpus normativ — Theoreticon Mega
        </h3>
        <p className="mt-1 leading-snug text-[var(--dim)]">
          Toată teoria cărții lui Hrisant din Madytos (Trieste, 1832; cele 306 pagini studiate integral)
          e instalată aici ca bază de verificare și lucru normativ: reguli parafrazate, fiecare cu pagina
          PDF, pagina tipărită și paragraful sursă. Verificarea partiturii, chatul, diortosirea și
          transcrierea din imagine se sprijină pe aceste reguli și le citează.
        </p>
        {data && (
          <dl className="mt-2 grid grid-cols-2 gap-2">
            {[
              ["Reguli instalate", `${data.rules} / ${data.expectedRules}`],
              ["Termeni de glosar teoretic", `${data.terms} / ${data.expectedTerms}`],
              ["Reguli obligatorii", data.byTip.find((t) => t.name === "obligatorie")?.count ?? 0],
              ["Diferențe față de Neanes notate", data.conflicts],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-lg bg-[var(--surface-2)] px-2.5 py-2">
                <dt className="text-[11px] uppercase tracking-wide text-[var(--dim)]">{label}</dt>
                <dd className="text-xl font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {data && !data.installed && (
          <button type="button" onClick={() => install.mutate()} disabled={install.isPending}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-3 py-2 font-medium text-[var(--on-accent)] disabled:opacity-50">
            {install.isPending ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            {install.isPending ? "Instalez corpusul…" : "Instalează corpusul normativ în Kratima"}
          </button>
        )}
        {data?.installed && (
          <p className="mt-2 flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent)]">
            <Check size={15} /> Corpus instalat și activ ca bază de verificare.
          </p>
        )}
      </section>

      <section className="rounded-lg border border-[var(--border)] p-2">
        <h3 className="flex items-center gap-1.5 font-semibold">
          <ShieldCheck size={15} /> Verificarea partiturii după carte
        </h3>
        <p className="mt-0.5 text-xs leading-snug text-[var(--dim)]">
          Controlează documentul deschis după regulile verificabile ale cărții: martiria de pornire,
          kentemata/kentima, ipodroea, klasma, apli, vareia, omalon, psifiston, argon, gorgoni interziși,
          diesis/yfesis și martiriile față de intervale. Fiecare constatare citează regula și pagina;
          apăsarea ei selectează semnul în partitură.
        </p>
        <button type="button"
          onClick={() => setFindings(verifyScoreTheory(elements))}
          className="mt-1.5 flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 font-medium text-[var(--on-accent)]">
          <ShieldCheck size={15} /> Verifică documentul deschis
        </button>
        {findings && counts && (
          <div className="mt-2">
            <p className="text-[13px] font-semibold">
              {findings.length === 0
                ? "Nicio încălcare găsită după regulile verificabile ale cărții."
                : `${counts.erori} erori · ${counts.avertismente} avertismente · ${counts.sugestii} sugestii`}
            </p>
            <ul className="mt-1.5 flex flex-col gap-1.5">
              {findings.map((finding, i) => (
                <li key={i} className={`rounded-lg px-2.5 py-2 text-[13px] leading-snug ${
                  finding.severity === "eroare"
                    ? "bg-[rgba(193,39,45,0.14)]"
                    : finding.severity === "avertisment"
                      ? "bg-[rgba(217,119,6,0.16)]"
                      : "bg-[var(--surface-2)]"
                }`}>
                  <p className="flex items-start gap-1.5">
                    <TriangleAlert size={14} className="mt-0.5 shrink-0" />
                    <span>{finding.message}</span>
                  </p>
                  <p className="mt-1 flex flex-wrap gap-2 text-[11px] text-[var(--dim)]">
                    <span>{finding.citation}</span>
                    {finding.elementIndex !== null && (
                      <button type="button" onClick={() => onSelect(finding.elementIndex ?? 0)}
                        className="font-medium text-[var(--accent)] underline">
                        Arată semnul în partitură
                      </button>
                    )}
                    {finding.ruleId && data?.installed && (
                      <button type="button" onClick={() => openRule.mutate(finding.ruleId)}
                        className="font-medium text-[var(--accent)] underline">
                        Deschide regula
                      </button>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
        {openedRule && (
          <div className="mt-2">
            <ul className="flex flex-col gap-1.5"><RuleCard rule={openedRule} /></ul>
            <button type="button" onClick={() => setOpenedRule(null)}
              className="mt-1 text-[12px] font-medium text-[var(--accent)] underline">
              Închide regula
            </button>
          </div>
        )}
      </section>

      {data?.installed && (
        <section>
          <h3 className="flex items-center gap-1.5 font-semibold">
            <BookOpen size={15} /> Caută în corpus
          </h3>
          <form
            className="mt-1.5 flex gap-1.5"
            onSubmit={(e) => { e.preventDefault(); setOffset(0); setSubmittedQuery(query.trim()); }}
          >
            <input
              {...FIELDS.searchTheory.query}
              value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="ex. klasma, martirie, glas 2, fthora, κλάσμα…"
              aria-label="Caută în corpusul normativ Theoreticon Mega"
              className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5"
            />
            <button type="submit" aria-label="Caută"
              className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 font-medium text-[var(--on-accent)]">
              <Search size={15} /> Caută
            </button>
          </form>
          <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
            <label className="flex flex-col gap-0.5 text-[11px] text-[var(--dim)]">
              Categorie
              <select value={categorie} aria-label="Categorie de reguli"
                onChange={(e) => { setCategorie(e.target.value); setOffset(0); }}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-sm text-[var(--text)]">
                <option value="">Toate categoriile</option>
                {data.byCategory.map((c) => (
                  <option key={c.name} value={c.name}>
                    {CATEGORY_LABELS[c.name] ?? c.name} ({c.count})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] text-[var(--dim)]">
              Tip de verificare
              <select value={tip} aria-label="Tip de verificare"
                onChange={(e) => { setTip(e.target.value); setOffset(0); }}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-sm text-[var(--text)]">
                <option value="">Toate tipurile</option>
                {data.byTip.map((t) => (
                  <option key={t.name} value={t.name}>{t.name} ({t.count})</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] text-[var(--dim)]">
              Acțiune în editor
              <select value={actiune} aria-label="Acțiune în editor"
                onChange={(e) => { setActiune(e.target.value); setOffset(0); }}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-sm text-[var(--text)]">
                <option value="">Toate acțiunile</option>
                {data.byActiune.map((a) => (
                  <option key={a.name} value={a.name}>{a.name} ({a.count})</option>
                ))}
              </select>
            </label>
          </div>

          {search.isPending && (
            <p className="mt-2 flex items-center gap-2 text-[var(--dim)]">
              <Loader2 className="animate-spin" size={15} /> Caut în corpus…
            </p>
          )}
          {search.data && (
            <>
              <p className="mt-2 text-[13px] text-[var(--dim)]">
                {search.data.total} reguli găsite
                {search.data.terms.length > 0 ? ` · ${search.data.terms.length} termeni de glosar` : ""}
                {search.data.total > 30 ? ` · afișez ${offset + 1}–${offset + search.data.rules.length}` : ""}
              </p>
              {search.data.terms.length > 0 && (
                <>
                  <h4 className="mt-2 font-semibold">Glosar teoretic</h4>
                  <ul className="mt-1 flex flex-col gap-1">
                    {search.data.terms.map((term) => <TermRow key={term.id} term={term} />)}
                  </ul>
                </>
              )}
              <h4 className="mt-2 font-semibold">Reguli</h4>
              <ul className="mt-1 flex flex-col gap-1.5">
                {search.data.rules.map((rule) => <RuleCard key={rule.id} rule={rule} />)}
                {search.data.rules.length === 0 && (
                  <li className="text-[var(--dim)]">Nicio regulă pentru căutarea aceasta. Încearcă un termen mai scurt sau scoate filtrele.</li>
                )}
              </ul>
              <div className="mt-2 flex gap-2">
                <button type="button" disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - 30))}
                  className="rounded-lg border border-[var(--border)] px-3 py-1.5 disabled:opacity-40">
                  Înapoi
                </button>
                <button type="button" disabled={offset + 30 >= search.data.total}
                  onClick={() => setOffset(offset + 30)}
                  className="rounded-lg border border-[var(--border)] px-3 py-1.5 disabled:opacity-40">
                  Mai multe reguli
                </button>
              </div>
            </>
          )}
          <p className="mt-3 text-xs leading-snug text-[var(--dim)]">
            Încrederea regulilor: mare {data.byIncredere.find((i) => i.name === "mare")?.count ?? 0} ·
            medie {data.byIncredere.find((i) => i.name === "medie")?.count ?? 0} ·
            mică {data.byIncredere.find((i) => i.name === "mica")?.count ?? 0}.
            Regulile cu încredere mică nu se folosesc ca șablon strict — cer confirmarea ta sau o ediție
            mai clară. Unde cartea diferă de Neanes, diferența e notată pe regulă și nu se ascunde.
          </p>
        </section>
      )}
    </div>
  );
}
