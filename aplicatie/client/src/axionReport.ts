// Raportul de analiză al Axionului Nașterii (Stanitsas, glas 1 argos),
// 25 decembrie 2026: analiza împărțită între 5 subagenți, deduplicată
// în 24 de sugestii numerotate. Nimic nu se aplică automat din raport:
// fiecare sugestie stă în chat, grupată pe subagent, cu elementul
// selectabil în partitură, citarea, Aplică / Respinge / Mai târziu și
// analiză video. „Aplică” înseamnă confirmarea lui Stefan: unde
// raportul cere recitire din imagine, aplicarea marchează fraza ca
// nesigură (de recitit), nu inventează corecția; unde propunerea e
// concretă (cratime, martirie de început, 2 mm + justify), o aplică
// cu Undo. Martiriile nu se schimbă din raport — sunt citite corect
// din original; derivele sunt în frazele dinaintea lor.

import type { ScoreElement } from "./neumes";
import type { ScoreIssue } from "./aiAdmin";

type ReportItem = Omit<ScoreIssue, "id" | "source"> & { reportNo: number };

const mark = (
  indices: number[], beforeLabel: string, afterLabel: string,
): ScoreIssue["reportFix"] => ({
  kind: "mark-uncertain", indices, beforeLabel, afterLabel,
});
const record = (
  beforeLabel: string, afterLabel: string,
): ScoreIssue["reportFix"] => ({ kind: "record", beforeLabel, afterLabel });

const ITEMS: ReportItem[] = [
  // A. Fraze de recitit (martirii/cadențe)
  {
    reportNo: 1, agent: "martirii", severity: "eroare", index: 39,
    rangeStart: 2, rangeEnd: 39,
    label: "1. Fraza 1 Μεγαλύνομεν…τιμιωτέραν — martiria Thi, calculat KeLow (−6)",
    messages: ["Cea mai mare neconcordanță: martiria Thi (Δ punctat) e citită corect din original, dar fraza dinaintea ei cade calculat pe KeLow, −6 trepte. Eroarea e în neumele transcrise, nu în martirie [TM-I-IB-103-1 · PDF 62 · §103; TM-SIN-006 · §§29/44/46]."],
    proposal: "Recitirea integrală a frazei din imagine, atenție la hyporoe vs. vareia+apostrophos și oligon+kentemata. Martiria nu se schimbă. Aplică = marchez fraza ca nesigură, de recitit.",
    confidence: "mare că eroarea e în neume",
    reportFix: mark([7, 15, 20, 25, 27],
      "fraza 1, calculat KeLow la martiria Thi",
      "locurile suspecte marcate nesigure, de recitit din imagine; martiria Thi neschimbată"),
  },
  {
    reportNo: 2, agent: "martirii", severity: "avertisment", index: 92,
    rangeStart: 78, rangeEnd: 92,
    label: "2. Fraza 3 Μυστήριον ξένον — martiria Pa, calculat Ga",
    messages: ["Ga e chiar cadența imperfectă canonică a glasului 1: ori martiria din original e Ga, ori coada frazei e citită un pas prea sus. Aici stă și fthora de la ξένον (sugestia 8) [TM-121-185 · PDF 160 · §322]."],
    proposal: "Verifică în original martiria și coada ξένον. Aplică = marchez fraza ca nesigură, de recitit.",
    confidence: "medie",
    reportFix: mark([88, 90, 91],
      "fraza 3, calculat Ga la martiria Pa",
      "coada ξένον marcată nesigură, de recitit; martiria Pa neschimbată"),
  },
  {
    reportNo: 3, agent: "martirii", severity: "avertisment", index: 112,
    rangeStart: 93, rangeEnd: 112,
    label: "3. Fraza 4 ὁρῶ καὶ παράδοξον — martiria Pa, calculat Ni (−1)",
    messages: ["Un singur semn citit greșit, probabil în melisma ξον de la capătul frazei [TM-I-IB-103-1 · PDF 62 · §103]."],
    proposal: "Recitește melisma ξον din imagine. Aplică = o marchez ca nesigură.",
    confidence: "medie",
    reportFix: mark([110, 111],
      "fraza 4, calculat Ni (−1) la martiria Pa",
      "melisma ξον marcată nesigură, de recitit; martiria Pa neschimbată"),
  },
  {
    reportNo: 4, agent: "martirii", severity: "avertisment", index: 125,
    rangeStart: 113, rangeEnd: 125,
    label: "4. Fraza 5 οὐρανὸν τὸ σπήλαιον — martiria Pa, calculat Vou (+1)",
    messages: ["Vou nu e nici dominantă argos (πα/γα/κε), nici cadență — nu e intenționat. Verifică petasti+elaphron de la τὸ și coborârea λαι-ον [TM-121-181 · §321]."],
    proposal: "Recitește τὸ σπήλαιον din imagine. Aplică = marchez locurile ca nesigure.",
    confidence: "mare că Vou nu e intenționat",
    reportFix: mark([118, 122, 124],
      "fraza 5, calculat Vou (+1) la martiria Pa",
      "τὸ și λαι-ον marcate nesigure, de recitit; martiria Pa neschimbată"),
  },
  {
    reportNo: 5, agent: "martirii", severity: "avertisment", index: 152,
    rangeStart: 134, rangeEnd: 152,
    label: "5. Fraza 7 χερουβικὸν τὴν Παρθένον — martiria Pa, calculat Vou (+1)",
    messages: ["Începutul frazei e curat; deriva pornește de la βι- încolo [TM-I-IB-103-1 · PDF 62 · §103]."],
    proposal: "Recitește de la βι- până la Παρθένον. Aplică = marchez porțiunea ca nesigură.",
    confidence: "medie-mare",
    reportFix: mark([139, 144, 151],
      "fraza 7, calculat Vou (+1) la martiria Pa",
      "porțiunea de la βι- marcată nesigură, de recitit; martiria Pa neschimbată"),
  },
  {
    reportNo: 6, agent: "cadente", severity: "avertisment", index: 193,
    rangeStart: 182, rangeEnd: 206,
    label: "6. Frazele 10–11 ἀχώρητος / Χριστὸς ὁ Θεός — martirii Thi, calculat Ke (+1 ambele)",
    messages: ["Tipar identic: ambele fraze se încheie cu oligon+kentima. Dacă compusa finală e citită greșit, o singură corectură de citire repară ambele fraze. Ke ar fi cadență perfectă legitimă, de aceea trece neobservat la cântat [TM-121-186 · PDF 160 · §322]."],
    proposal: "Verifică cele două compuse finale oligon+kentima în imagine. Aplică = le marchez ca nesigure.",
    confidence: "medie-mare pentru tipar",
    reportFix: mark([192, 205],
      "ambele fraze, calculat Ke (+1) la martiriile Thi",
      "compusele finale oligon+kentima marcate nesigure, de recitit; martiriile Thi neschimbate"),
  },
  {
    reportNo: 7, agent: "cadente", severity: "avertisment", index: 238,
    rangeStart: 238, rangeEnd: 250,
    label: "7. Linia alternativă ἄνω στρατευ-… fără martirie proprie",
    messages: ["Linia alternativă pornește calculat de pe Ni, dar în original e variantă a frazei din mijloc și nu are martirie de început proprie [TM-I-IB-102-1/102-2 · §102]."],
    proposal: "Martirie de început proprie (Ni) după titlul liniei alternative, sau marcare explicită ca fragment. Aplică = inserez martiria Ni propusă, cu Undo.",
    confidence: "mare",
    reportFix: {
      kind: "insert-martyria", insertNote: "Ni",
      beforeLabel: "linia alternativă fără martirie de început",
      afterLabel: "linia alternativă cu martirie Ni de început (propusă, cu Undo)",
    },
  },
  // B. Fthore
  {
    reportNo: 8, agent: "martirii", severity: "eroare", index: 88,
    rangeStart: 88, rangeEnd: 232,
    label: "8. Trei fthore cromatice dure pe Thi (ξέ-, κα-, μεν), fără λύσις",
    messages: ["Cea de la ξέ- stă corect pe Thi; cele de la κα- (gazdă Pa) și μεν (gazdă Ga) sunt pe alt sunet — după regula substituirii, gazda ar suna Thi și tot ce urmează se parallagizează de acolo, dar în fișier sunetele rămân diatonice. Trei semne identice în piesă scurtă, două pe gazde greșite, sugerează citire sistematic greșită; fthora se folosește rar [TM-385-03 · PDF 188 · §385; TM-415-01/02 · PDF 200 · §415]. Martiria Pa următoare poate ține loc de λύσις în practică [TM-383-03 · §383], dar de confirmat."],
    proposal: "Verifică cele trei semne odată, în imagine mărită: fthora cromatică dură pe δι sau alt semn asemănător (diesis/fthora diatonică)? Aplică = marchez cele trei gazde ca nesigure.",
    confidence: "mare că trebuie clarificat, mică asupra soluției fără imagine mărită",
    reportFix: mark([88, 100, 232],
      "trei fthore cromatice dure pe Thi, două pe gazde greșite, fără λύσις",
      "cele trei gazde marcate nesigure, de verificat odată în imagine mărită"),
  },
  // C. Așezare și succesiuni
  {
    reportNo: 9, agent: "asezare", severity: "avertisment", index: 19,
    rangeStart: 19, rangeEnd: 164,
    label: "9. Kentemata după petasti — 3 cazuri certe + 1 probabil",
    messages: ["Succesiune interzisă de carte: kentemata nu se pun după petasti. Cazuri certe la elementele 22, 86, 140 și unul probabil după petasti compusă (167) [TM-II-D-140-6 · PDF 77 · §140]."],
    proposal: "Reverificare în original; dacă grafia e confirmată, păstrare ca transcriere fidelă cu notă; alternativa teoretică e oligon [TM-II-D-140-7]. Aplică = marchez cazurile ca nesigure.",
    confidence: "mare pentru regulă, medie pentru aplicare",
    reportFix: mark([19, 83, 137, 164],
      "kentemata după petasti (3 certe + 1 probabil)",
      "cazurile marcate nesigure, de reverificat în original"),
  },
  {
    reportNo: 10, agent: "asezare", severity: "avertisment", index: 60,
    rangeStart: 59, rangeEnd: 60,
    label: "10. Hyporoe după kentemata — 1 caz (τῶν ἄ-νω)",
    messages: ["Ipodroea urmează tuturor caracterelor afară de kentemata [TM-II-D-142-6 · PDF 78 · §142]."],
    proposal: "Reverificare în original, fără corectare automată. Aplică = marchez hyporoe ca nesigură.",
    confidence: "medie pentru aplicare",
    reportFix: mark([60],
      "hyporoe după kentemata",
      "hyporoe marcată nesigură, de reverificat în original"),
  },
  {
    reportNo: 11, agent: "asezare", severity: "sugestie", index: 2,
    rangeStart: 2, rangeEnd: 39,
    label: "11. Spațierea 2 mm și rândurile justify",
    messages: ["În fișierul .byzx spațierea nu e codificată (neumeDefaultSpacing = 0) și preview-ul nu era justify — ține de randatorul Kratima, nu de date [regula lui Stefan: 2 mm între căsuțe]."],
    proposal: "În Kratima: spațiere 2 mm între căsuțe + justify pe rândurile complete (rândurile scurte rămân naturale). Aplică = setez pagina așa, cu Undo prin Setări.",
    confidence: "mare",
    reportFix: {
      kind: "settings",
      beforeLabel: "spațiere necodificată în fișier, rânduri ne-justify",
      afterLabel: "2 mm între căsuțe + justify pe rândurile complete",
    },
  },
  {
    reportNo: 12, agent: "asezare", severity: "sugestie", index: 59,
    rangeStart: 59, rangeEnd: 195,
    label: "12. Gorgon pe kentemata singură mereu sus (6 cazuri); oligon simplu cu gorgon sus (13)",
    messages: ["Nu e încălcare dacă „poate sta sub” e permisiv: gorgonul stă sus, sub oligon doar când acesta nu are sprijin dedesubt [regula lui Stefan; TM-II-D-140-3 · §140]."],
    proposal: "Confirmă intenția presetului: permisiv (sus, ca acum) sau preferință? Aplică = înregistrez decizia „permisiv, gorgon sus” în istoric, fără schimbare în partitură.",
    confidence: "mare pentru date",
    reportFix: record(
      "gorgon mereu sus pe kentemata (6) și oligon simplu (13)",
      "decizie înregistrată: permisiv — gorgonul sus, ca în partiturile de referință"),
  },
  {
    reportNo: 13, agent: "asezare", severity: "sugestie", index: 2,
    rangeStart: 2, rangeEnd: 111,
    label: "13. Vareia (2 cazuri): poziția sus-stânga de verificat vizual",
    messages: ["Din date se vede doar că vareia e prezentă, nu poziția ei sus-stânga. Purtătorii sunt admiși [TM-II-C-130-2 · §130]."],
    proposal: "Verificare vizuală în Kratima, la cele două vareia. Aplică = le marchez ca nesigure până la verificare.",
    confidence: "mare",
    reportFix: mark([2, 111],
      "vareia prezentă, poziție neverificabilă din date",
      "cele două vareia marcate nesigure, de verificat vizual sus-stânga"),
  },
  {
    reportNo: 14, agent: "asezare", severity: "avertisment", index: 33,
    rangeStart: 33, rangeEnd: 176,
    label: "14. Kentemata independentă cu silabă — 2 cazuri (ραν, κλί)",
    messages: ["Kentemata pe oligon nu ia silabă; cele două cazuri poartă silabă plină [TM-II-D-140-2 · §140]."],
    proposal: "Reverificare în original. Aplică = marchez cele două kentemata ca nesigure.",
    confidence: "mică-medie",
    reportFix: mark([33, 176],
      "kentemata independentă cu silabă (ραν, κλί)",
      "cele două kentemata marcate nesigure, de reverificat în original"),
  },
  {
    reportNo: 15, agent: "asezare", severity: "sugestie", index: 4,
    rangeStart: 4, rangeEnd: 195,
    label: "15. 18 kentemata ca element independent — nu sunt „semn singur”",
    messages: ["În Neanes kentemata independentă e normală; Kratima nu trebuie să o semnaleze ca semn singur (18 false pozitive) [TM-I-D-38-6 · §38]."],
    proposal: "Verificatorul Kratima nu mai semnalează kentemata singură ca greșeală. Aplică = înregistrez decizia în istoric.",
    confidence: "medie",
    reportFix: record(
      "18 kentemata independente semnalate ca „semn singur”",
      "kentemata independentă nu mai e semnalată ca greșeală în Kratima"),
  },
  // D. Text și silabe
  {
    reportNo: 16, agent: "text", severity: "avertisment", index: 9,
    rangeStart: 2, rangeEnd: 235,
    label: "16. 10 silabe-ecou în plus, de normalizat ca melismă",
    messages: ["Vocale-ecou rămase ca silabe pline: Μεγάλυνον (νο-νον, accent dublu); τιμιωτέραν (ραν+ρα-αν); Μυστήριον (η/ι ecou + ρί accentuat); κα-αὶ; φάτνην-ην; ἐν ᾧ ᾧ; Θεός ός; μεγαλύνο-με-μεν; linia alternativă ἄ-ἄ-νω. Textul e complet: 0 silabe canonice lipsă."],
    proposal: "O singură convenție, alegerea ta: normalizarea ecourilor ca melismă (recomandat pentru diortosire). Aplică = marchez locurile ca nesigure până alegi convenția; nimic nu se șterge singur.",
    confidence: "mare că inconsistența există",
    reportFix: mark([6, 35, 36, 81, 85, 101, 159, 171, 205, 230, 239],
      "10 silabe-ecou ca silabe pline",
      "ecourile marcate nesigure, de normalizat ca melismă după convenția aleasă"),
  },
  {
    reportNo: 17, agent: "text", severity: "avertisment", index: 14,
    rangeStart: 2, rangeEnd: 78,
    label: "17. Cratime false (χή-, νω-) și cratime lipsă (ε, υ după inițială)",
    messages: ["χὴ- leagă ψυχή de μου și νω- leagă ἄνω de στρατευμάτων; ε și υ după inițiala decorativă n-au cratimă, deși cuvântul continuă."],
    proposal: "Scoat cratimele false și adaug cratimă la ε și υ. Aplică = corectez cele patru locuri, cu Undo.",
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
    label: "18. Silabă pe hyporoe: 12 cazuri + 3 în linia alternativă",
    messages: ["Niciun sunet al ipodroei nu ia silabă semnificativă; probabil citire greșită a neumei (hyporoe vs. pereche de apostrophoi, care pot purta silabă) [TM-II-D-142-3 · §142; TM-II-D-141-1]."],
    proposal: "Se leagă de recitirile de la fraze. Aplică = marchez hyporoe cu silabă ca nesigure.",
    confidence: "medie",
    reportFix: mark([9, 11, 45, 47, 55, 67, 69, 108, 144, 187, 189, 224, 239, 246, 248],
      "15 hyporoe purtând silabă",
      "hyporoe cu silabă marcate nesigure, de recitit (poate apostrophoi)"),
  },
  {
    reportNo: 19, agent: "text", severity: "sugestie", index: 78,
    rangeStart: 77, rangeEnd: 171,
    label: "19. Ortografia e corectă; tăieri de rând nefericite (Μυ-, ἐν ᾧ | ᾧ)",
    messages: ["Spiritele, accentele grave și iota subscript sunt corecte. Tăierile Μυ- la sfârșit de rând și ἐν ᾧ | ᾧ rup cuvântul nefericit."],
    proposal: "La reașezare, capetele de rând să nu rupă Μυστήριον și ἐν ᾧ. Aplică = marchez locurile ca nesigure pentru reașezare.",
    confidence: "mare pentru ortografie, medie pentru tăieri",
    reportFix: mark([78, 169, 170, 171],
      "Μυ- la sfârșit de rând; ἐν ᾧ | ᾧ rupt",
      "locurile marcate nesigure, de reașezat fără ruperea cuvântului"),
  },
  {
    reportNo: 20, agent: "text", severity: "avertisment", index: 2,
    rangeStart: 2, rangeEnd: 237,
    label: "20. Respirația: 14 marcaje pierdute; fraze lungi fără koronis",
    messages: ["14 marcaje de respirație s-au pierdut la construire; frazele 1, 2 și 12 au 30–37 de note fără koronis. Stavros = suflu nou [TM-II-C-135-1 · §135]."],
    proposal: "Recuperarea marcajelor din original înainte de a judeca lungimea frazelor. Aplică = marchez începuturile frazelor lungi ca nesigure, de recuperat respirațiile.",
    confidence: "mare pentru recuperare",
    reportFix: mark([2, 40, 207],
      "fraze de 30–37 note fără koronis; 14 respirații pierdute",
      "începuturile frazelor lungi marcate nesigure, de recuperat respirațiile din original"),
  },
  {
    reportNo: 21, agent: "text", severity: "avertisment", index: 78,
    rangeStart: 78, rangeEnd: 229,
    label: "21. Isonul Ni (8 marcaje) și lipsa isonului Ga",
    messages: ["Dominantele argos sunt Pa/Ga/Ke; Ni nu e dominantă. De verificat dacă isonurile Ni sunt ale originalului sau consecința derivei de sunet [TM-121-181 · §321]."],
    proposal: "Verifică isonurile Ni în original, odată cu recitirea frazelor. Aplică = marchez purtătorii isonului Ni ca nesiguri.",
    confidence: "medie",
    reportFix: mark([78, 85, 134, 139, 153, 161, 199, 229],
      "8 isonuri Ni, niciun ison Ga",
      "purtătorii isonului Ni marcați nesiguri, de verificat în original"),
  },
  {
    reportNo: 22, agent: "cadente", severity: "sugestie", index: 133,
    rangeStart: 126, rangeEnd: 152,
    label: "22. Fraza 6 θρόνον izolat pe Thi (7 note) — cadență sau control?",
    messages: ["Dacă martiria Thi după θρόνον e doar control, frazele 5–7 sunt o singură perioadă [TM-I-IB-102-1 · §102]."],
    proposal: "Confirmă rolul martiriei: cadență sau control. Aplică = o marchez ca nesigură până decizi.",
    confidence: "medie",
    reportFix: mark([133],
      "θρόνον izolat pe Thi, rol neclar",
      "martiria Thi marcată nesigură: cadență sau control, de confirmat"),
  },
  {
    reportNo: 23, agent: "martirii", severity: "sugestie", index: 39,
    rangeStart: 39, rangeEnd: 237,
    label: "23. Sistemul martiriilor Trochos vs. Diapason — confruntare grafică",
    messages: ["Grafemele martiriilor sunt generate de Neanes din ținte impuse manual, nu citite din original; de confruntat grafic, mai ales Δ punctat [TM-121-177 · §320; TM-121-189 · §322]."],
    proposal: "Confruntare grafică a celor 13 martirii cu originalul. Aplică = le marchez ca nesigure până la confruntare; sunetele nu se schimbă.",
    confidence: "mică-medie",
    reportFix: mark([39, 76, 92, 112, 125, 133, 152, 168, 181, 193, 206, 237],
      "grafemele martiriilor generate, neconfruntate cu originalul",
      "martiriile marcate nesigure, de confruntat grafic (mai ales Δ punctat)"),
  },
  // E. Diortosire
  {
    reportNo: 24, agent: "corpus", severity: "sugestie", index: 2,
    rangeStart: 2, rangeEnd: 237,
    label: "24. Diortosirea propusă (12 fraze, neaplicată)",
    messages: ["„Mărește, suflete al meu, pe cea mai cinstită și mai mărită decât oștile cele de sus. Taină străină văd și preaslăvită: cer fiind peștera, scaun de heruvimi, Fecioara, ieslea, sălășluire, întru care S-a culcat Cel neîncăput, Hristos Dumnezeu, pe Care lăudându-L, Îl mărim.” Frazele 1, 2, 12 au sursă parțială în corpusul tău („mai cinstită”, „mai mărită”, „mărim”); restul sunt propuneri libere din textul liturgic consacrat. 5 fraze exacte silabic, 4 cer desfacerea unei melisme (+1 silabă), 3 concentrarea ei (−1)."],
    proposal: "Puncte de decizie: „pe cea mai cinstită” vs. „pe ceea ce este mai cinstită”; „mai mărită” (stilul tău) vs. „mai slăvită” (exact silabic); „întru care” vs. „în care”. Aplică = înregistrez propunerea ca bază de diortosire în istoric; textul partiturii nu se schimbă singur.",
    confidence: "medie-ridicată pe frazele cu sursă, medie pe cele libere",
    reportFix: record(
      "diortosire nepropusă încă în partitură",
      "diortosirea propusă înregistrată ca bază de lucru, cu punctele de decizie deschise"),
  },
];

// Cele 24 de sugestii, doar pentru Axionul Stanitsas deschis: dacă
// partitura e alta, raportul nu se lipește de ea.
export function axionReportIssues(
  elements: ScoreElement[], title: string,
): ScoreIssue[] {
  const isAxion = /Χριστουγέννων|Stanitsas|Axion/i.test(title)
    && elements.length >= 240;
  if (!isAxion) return [];
  return ITEMS
    .filter((item) => item.index < elements.length)
    .map((item) => ({
      ...item,
      id: `raport-axion-${item.reportNo}`,
      source: "raport-axion" as const,
    }));
}

export const AXION_REPORT_SUMMARY =
  "Raport Axion Stanitsas (25 dec 2026): 24 de sugestii de la cei 5 "
  + "subagenți. Martirii: 13 — 6 conforme, 7 de verificat; martiriile "
  + "par citite corect din original, derivele sunt în frazele dinaintea "
  + "lor. Nimic nu s-a aplicat automat din raport.";
