// Raportul de analiză al Axionului Nașterii (Stanitsas, glas 1 argos),
// 25 decembrie 2026. Intrările sunt ancorate pe id-ul elementului din
// fișierul original (ax3, ax4, …), nu pe poziție: normalizarea separă
// stavrosul ca neumă proprie și pozițiile se deplasează — cu indici
// vechi, corecțiile cădeau pe alte neume.
//
// Regula simplă, după plângerea lui Stefan (25 dec, seara):
// - ce se poate corecta sigur are buton „Corectează” și schimbă
//   partitura vizibil (cratimele, martiria liniei alternative, pagina);
// - restul e „de verificat pe original”, fără buton — nu mai marcăm
//   nesigur și nu mai „înregistrăm decizii” ca și cum am corecta.
// Martiriile nu se schimbă din raport: sunt citite din original,
// derivele sunt în frazele dinaintea lor.

import type { ScoreElement } from "./neumes";
import type { ScoreIssue } from "./aiAdmin";

type ReportItem = Omit<ScoreIssue, "id" | "source"> & { reportNo: number };

const mark = (
  indices: number[], beforeLabel: string, afterLabel: string,
): ScoreIssue["reportFix"] => ({
  kind: "mark-uncertain", indices, beforeLabel, afterLabel,
});

const ITEMS: ReportItem[] = [
  {
    reportNo: 1, agent: "martirii", severity: "eroare", index: 39,
    rangeStart: 2, rangeEnd: 39,
    label: "Fraza 1 Μεγαλύνομεν…τιμιωτέραν nu cade pe martiria Di",
    messages: ["Martiria Di e citită din original, dar fraza dinaintea ei cade calculat mult mai jos. Eroarea e în neumele transcrise, nu în martirie [TM-I-IB-103-1 · PDF 62 · §103]."],
    proposal: "Recitește fraza din imagine, mai ales hyporoe și oligon+kentemata.",
    confidence: "mare că eroarea e în neume",
    reportFix: mark([7, 15, 20, 25, 27], "", ""),
  },
  {
    reportNo: 2, agent: "martirii", severity: "avertisment", index: 92,
    rangeStart: 78, rangeEnd: 92,
    label: "Fraza 3 Μυστήριον ξένον cade pe Ga, martiria scrie Pa",
    messages: ["Ga e cadența imperfectă a glasului 1: ori martiria din original e Ga, ori coada frazei e citită un pas prea sus [TM-121-185 · PDF 160 · §322]."],
    proposal: "Verifică în original martiria și coada ξένον.",
    confidence: "medie",
    reportFix: mark([88, 90, 91], "", ""),
  },
  {
    reportNo: 3, agent: "martirii", severity: "avertisment", index: 112,
    rangeStart: 93, rangeEnd: 112,
    label: "Fraza 4 ὁρῶ καὶ παράδοξον cade un pas sub martiria Pa",
    messages: ["Probabil un singur semn citit greșit, în melisma ξον de la capătul frazei [TM-I-IB-103-1 · PDF 62 · §103]."],
    proposal: "Recitește melisma ξον din imagine.",
    confidence: "medie",
    reportFix: mark([110, 111], "", ""),
  },
  {
    reportNo: 4, agent: "martirii", severity: "avertisment", index: 125,
    rangeStart: 113, rangeEnd: 125,
    label: "Fraza 5 οὐρανὸν τὸ σπήλαιον cade un pas peste martiria Pa",
    messages: ["Sunetul calculat nu e nici dominantă, nici cadență a glasului — nu e intenționat [TM-121-181 · §321]."],
    proposal: "Recitește τὸ σπήλαιον din imagine.",
    confidence: "mare",
    reportFix: mark([118, 122, 124], "", ""),
  },
  {
    reportNo: 5, agent: "martirii", severity: "avertisment", index: 152,
    rangeStart: 134, rangeEnd: 152,
    label: "Fraza 7 χερουβικὸν τὴν Παρθένον cade un pas peste martiria Pa",
    messages: ["Începutul frazei e curat; deriva pornește de la βι- încolo [TM-I-IB-103-1 · PDF 62 · §103]."],
    proposal: "Recitește de la βι- până la Παρθένον.",
    confidence: "medie-mare",
    reportFix: mark([139, 144, 151], "", ""),
  },
  {
    reportNo: 6, agent: "cadente", severity: "avertisment", index: 193,
    rangeStart: 182, rangeEnd: 206,
    label: "Frazele ἀχώρητος și Χριστὸς ὁ Θεός se încheie la fel, cu oligon+kentima",
    messages: ["Ambele fraze se încheie cu aceeași compusă finală; dacă e citită greșit, o singură corectură de citire le repară pe amândouă [TM-121-186 · PDF 160 · §322]."],
    proposal: "Verifică cele două compuse finale în imagine.",
    confidence: "medie-mare pentru tipar",
    reportFix: mark([192, 205], "", ""),
  },
  {
    reportNo: 7, agent: "cadente", severity: "avertisment", index: 238,
    rangeStart: 238, rangeEnd: 250,
    label: "Linia alternativă ἄνω στρατευ-… nu are martirie de început",
    messages: ["Linia alternativă e variantă a frazei din mijloc și nu are martirie proprie de început [TM-I-IB-102-1/102-2 · §102]."],
    proposal: "Pun martiria Ni de început după titlul liniei alternative. Se vede imediat și se anulează cu Undo.",
    confidence: "mare",
    reportFix: {
      kind: "insert-martyria", insertNote: "Ni",
      beforeLabel: "linia alternativă fără martirie de început",
      afterLabel: "linia alternativă cu martirie Ni de început",
    },
  },
  {
    reportNo: 8, agent: "martirii", severity: "eroare", index: 88,
    rangeStart: 88, rangeEnd: 232,
    label: "Trei fthore cromatice dure pe Di, două pe gazde greșite",
    messages: ["Cea de la ξέ- stă corect; cele de la κα- și μεν stau pe alt sunet decât Di. Trei semne identice în piesă scurtă sugerează citire sistematic greșită; fthora se folosește rar [TM-385-03 · PDF 188 · §385; TM-415-01/02 · PDF 200 · §415]."],
    proposal: "Verifică cele trei semne odată, în imagine mărită: fthora cromatică dură sau alt semn asemănător?",
    confidence: "mare că trebuie clarificat",
    reportFix: mark([88, 100, 232], "", ""),
  },
  {
    reportNo: 9, agent: "asezare", severity: "sugestie", index: 19,
    rangeStart: 19, rangeEnd: 164,
    label: "Kentemata după petasti, în 3 locuri certe",
    messages: ["Cartea spune că kentemata nu se pun după petasti; în notația modernă succesiunea apare des [TM-II-D-140-6 · PDF 77 · §140]."],
    proposal: "Dacă grafia e confirmată în original, rămâne ca transcriere fidelă.",
    confidence: "mare pentru regulă, medie pentru aplicare",
    reportFix: mark([19, 83, 137, 164], "", ""),
  },
  {
    reportNo: 10, agent: "asezare", severity: "sugestie", index: 60,
    rangeStart: 59, rangeEnd: 60,
    label: "Hyporoe după kentemata, un caz (τῶν ἄ-νω)",
    messages: ["Ipodroea urmează tuturor caracterelor afară de kentemata; după un compus modern succesiunea e obișnuită [TM-II-D-142-6 · PDF 78 · §142]."],
    proposal: "De verificat în original, fără corectare automată.",
    confidence: "medie",
    reportFix: mark([60], "", ""),
  },
  {
    reportNo: 11, agent: "asezare", severity: "sugestie", index: 2,
    rangeStart: 2, rangeEnd: 39,
    label: "Pagina: 2 mm între căsuțe și rânduri justify",
    messages: ["Regula ta de așezare: 2 mm între căsuțe, rândurile complete întinse până la marginea dreaptă."],
    proposal: "Setez pagina așa. Se vede imediat; Undo anulează.",
    confidence: "mare",
    reportFix: {
      kind: "settings",
      beforeLabel: "pagină fără justify / spațiere nestandard",
      afterLabel: "2 mm între căsuțe + justify pe rândurile complete",
    },
  },
  {
    reportNo: 13, agent: "asezare", severity: "sugestie", index: 2,
    rangeStart: 2, rangeEnd: 111,
    label: "Vareia, 2 cazuri: poziția sus-stânga de verificat vizual",
    messages: ["Din date se vede doar că vareia e prezentă, nu poziția ei. Purtătorii sunt admiși [TM-II-C-130-2 · §130]."],
    proposal: "Uită-te la cele două vareia în partitură.",
    confidence: "mare",
    reportFix: mark([2, 111], "", ""),
  },
  {
    reportNo: 14, agent: "asezare", severity: "sugestie", index: 33,
    rangeStart: 33, rangeEnd: 176,
    label: "Kentemata independentă cu silabă, 2 cazuri (ραν, κλί)",
    messages: ["Kentemata pe oligon nu ia silabă; cele două cazuri poartă silabă plină [TM-II-D-140-2 · §140]."],
    proposal: "De reverificat în original.",
    confidence: "mică-medie",
    reportFix: mark([33, 176], "", ""),
  },
  {
    reportNo: 16, agent: "text", severity: "avertisment", index: 9,
    rangeStart: 2, rangeEnd: 235,
    label: "10 silabe-ecou în plus (νο-νον, ραν+ρα-αν, κα-αὶ…)",
    messages: ["Vocalele-ecou au rămas silabe pline. Textul e complet: nicio silabă canonică nu lipsește."],
    proposal: "Convenția e alegerea ta: ecourile ca melismă (recomandat pentru diortosire). Nimic nu se șterge singur.",
    confidence: "mare că inconsistența există",
    reportFix: mark([6, 35, 36, 81, 85, 101, 159, 171, 205, 230, 239], "", ""),
  },
  {
    reportNo: 17, agent: "text", severity: "avertisment", index: 14,
    rangeStart: 2, rangeEnd: 78,
    label: "Cratime false (χή-, νω-) și cratime lipsă (ε, υ)",
    messages: ["χὴ- leagă ψυχή de μου și νω- leagă ἄνω de στρατευμάτων; ε și υ după inițiala decorativă n-au cratimă, deși cuvântul continuă."],
    proposal: "Scot cratimele false și adaug cratimă la ε și υ. Se vede imediat; Undo anulează.",
    confidence: "mare",
    reportFix: {
      kind: "patch",
      patches: [
        { index: 14, patch: { hyphen: false } },
        { index: 2, patch: { hyphen: true } },
        { index: 78, patch: { hyphen: true } },
        { index: 65, patch: { hyphen: false } },
      ],
      beforeLabel: "cratime false χή-, νω-; cratime lipsă la ε, υ",
      afterLabel: "χὴ μου și ἄνω στρατευμάτων fără cratimă falsă; ε- și υ- cu cratimă",
    },
  },
  {
    reportNo: 18, agent: "text", severity: "avertisment", index: 9,
    rangeStart: 9, rangeEnd: 248,
    label: "Silabă pe hyporoe: 15 cazuri",
    messages: ["Niciun sunet al ipodroei nu ia silabă semnificativă; probabil neuma e citită greșit (hyporoe în loc de pereche de apostrophoi, care pot purta silabă) [TM-II-D-142-3 · §142]."],
    proposal: "Se leagă de recitirile de la fraze.",
    confidence: "medie",
    reportFix: mark([9, 11, 45, 47, 55, 67, 69, 108, 144, 187, 189, 224, 239, 246, 248], "", ""),
  },
  {
    reportNo: 19, agent: "text", severity: "sugestie", index: 78,
    rangeStart: 77, rangeEnd: 171,
    label: "Tăieri de rând nefericite (Μυ-, ἐν ᾧ | ᾧ)",
    messages: ["Ortografia e corectă; tăierile de rând rup cuvântul nefericit."],
    proposal: "La reașezare, capetele de rând să nu rupă Μυστήριον și ἐν ᾧ.",
    confidence: "mare pentru ortografie",
    reportFix: mark([78, 169, 170, 171], "", ""),
  },
  {
    reportNo: 20, agent: "text", severity: "avertisment", index: 2,
    rangeStart: 2, rangeEnd: 237,
    label: "14 respirații pierdute; fraze lungi fără koronis",
    messages: ["14 marcaje de respirație s-au pierdut la construire; frazele 1, 2 și 12 au 30–37 de note fără koronis. Stavros = suflu nou [TM-II-C-135-1 · §135]."],
    proposal: "Recuperarea marcajelor din original, înainte de a judeca lungimea frazelor.",
    confidence: "mare pentru recuperare",
    reportFix: mark([2, 40, 207], "", ""),
  },
  {
    reportNo: 21, agent: "text", severity: "sugestie", index: 78,
    rangeStart: 78, rangeEnd: 229,
    label: "Isonul Ni, 8 marcaje; lipsește isonul Ga",
    messages: ["Dominantele argos sunt Pa/Ga/Ke; Ni nu e dominantă. De verificat dacă isonurile Ni sunt ale originalului [TM-121-181 · §321]."],
    proposal: "Verifică isonurile Ni în original, odată cu recitirea frazelor.",
    confidence: "medie",
    reportFix: mark([78, 85, 134, 139, 153, 161, 199, 229], "", ""),
  },
  {
    reportNo: 22, agent: "cadente", severity: "sugestie", index: 133,
    rangeStart: 126, rangeEnd: 152,
    label: "Fraza θρόνον, singură pe Di: cadență sau control?",
    messages: ["Dacă martiria Di după θρόνον e doar control, frazele din jur sunt o singură perioadă [TM-I-IB-102-1 · §102]."],
    proposal: "Confirmă rolul martiriei: cadență sau control.",
    confidence: "medie",
    reportFix: mark([133], "", ""),
  },
  {
    reportNo: 23, agent: "martirii", severity: "sugestie", index: 39,
    rangeStart: 39, rangeEnd: 237,
    label: "Grafemele martiriilor, de confruntat cu originalul",
    messages: ["Grafemele sunt generate de Neanes din ținte impuse manual, nu citite din original [TM-121-177 · §320]."],
    proposal: "Confruntare grafică a martiriilor cu originalul; sunetele nu se schimbă.",
    confidence: "mică-medie",
    reportFix: mark([39, 76, 92, 112, 125, 133, 152, 168, 181, 193, 206, 237], "", ""),
  },
];

// Indicii din raport sunt poziții în fișierul original (251 de
// elemente, id-uri ax3…ax253). Îi traducem la pozițiile curente după
// id, ca selecția și corecțiile să cadă pe elementul bun chiar după
// separarea stavrosului sau după inserări.
function remapIndex(
  rawIndex: number, indexById: Map<string, number>, length: number,
): number {
  const mapped = indexById.get(`ax${rawIndex + 3}`);
  if (mapped !== undefined) return mapped;
  return Math.min(Math.max(rawIndex, 0), Math.max(length - 1, 0));
}

export function axionReportIssues(
  elements: ScoreElement[], title: string,
): ScoreIssue[] {
  const isAxion = /Χριστουγέννων|Stanitsas|Axion/i.test(title)
    && elements.length >= 240;
  if (!isAxion) return [];
  const indexById = new Map(elements.map((el, i) => [el.id, i]));
  return ITEMS.map((item) => {
    const remap = (raw: number) => remapIndex(raw, indexById, elements.length);
    const fix = item.reportFix;
    return {
      ...item,
      id: `raport-axion-${item.reportNo}`,
      source: "raport-axion" as const,
      index: remap(item.index),
      rangeStart: item.rangeStart !== undefined ? remap(item.rangeStart) : undefined,
      rangeEnd: item.rangeEnd !== undefined ? remap(item.rangeEnd) : undefined,
      reportFix: fix ? {
        ...fix,
        indices: fix.indices?.map(remap),
        patches: fix.patches?.map((entry) => ({
          index: remap(entry.index), patch: entry.patch,
        })),
      } : undefined,
    };
  });
}

export const AXION_REPORT_SUMMARY =
  "Raport Axion Stanitsas (25 dec 2026). Martiriile sunt citite din "
  + "original; frazele care nu cad pe ele se recitesc pe original. "
  + "Doar corecțiile sigure au buton „Corectează”.";
