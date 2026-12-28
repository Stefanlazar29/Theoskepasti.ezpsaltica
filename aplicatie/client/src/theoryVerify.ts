// Verificarea normativă a partiturii după corpusul Theoreticon Mega
// (Hrisant din Madytos, Trieste 1832). Fiecare constatare citează regula
// din corpus (id + pagina PDF/tipărită + paragraful), ca psaltul să poată
// deschide regula întreagă în panoul Teorie. Regulile sunt cele cu
// acțiune «refuza»/«avertizeaza» care se pot verifica determinist pe
// elementele partiturii; unde practica Neanes/modernă diferă de carte,
// constatarea e avertisment, nu eroare, și diferența e spusă explicit.
import { checkMartyriae, gorgonBottomAllowed, gorgonLabel, isArgonGorgon, neumeName, type ScoreElement } from "./neumes";

export type TheoryFinding = {
  severity: "eroare" | "avertisment" | "sugestie";
  elementIndex: number | null;
  message: string;
  ruleId: string;
  citation: string;
};

const cite = (id: string, pdf: string, printed: string, paragraph: string) =>
  `${id} · PDF ${pdf} · tipărit ${printed} · ${paragraph}`;

const RULES = {
  martyriaStart: cite("TM-I-E-44-1", "32", "16", "§44"),
  kentemataAlone: cite("TM-I-D-38-6", "29-30", "13-14", "§38"),
  kentimaAlone: cite("TM-I-D-38-7", "29-30", "13-14", "§38"),
  kentemataPosition: cite("TM-II-D-140-6", "77", "61", "§140"),
  hyporoeStart: cite("TM-II-D-142-5", "78", "62", "§142"),
  hyporoeAfterKentemata: cite("TM-II-D-142-6", "78", "62", "§142"),
  doubleApostrophos: cite("TM-II-D-142-8", "78", "62", "§142"),
  apliKentemata: cite("TM-II-B-119-9", "70", "54", "§119"),
  klasmaForbidden: cite("TM-II-B-120-2", "70", "54", "§120"),
  gorgonForbidden: cite("TM-II-B-124-2", "72", "56", "§124"),
  argonOnly: cite("TM-II-B-126-2", "72", "56", "§126"),
  vareiaKentemata: cite("TM-II-C-130-2", "74", "58", "§130"),
  omalonForbidden: cite("TM-II-C-131-2", "74", "58", "§131"),
  psifistonForbidden: cite("TM-II-C-133-2", "74-75", "58-59", "§133"),
  diesisYfesis: cite("TM-121-066", "135", "119", "§270"),
};

const isKentemataBearing = (q: string) =>
  q.includes("Kentemata") || q.includes("Kentimata");
const isPetasti = (q: string) => q.startsWith("Petasti");
const isDescending = (q: string) =>
  ["Apostrophos", "DoubleApostrophos", "Hyporoe", "Elaphron", "RunningElaphron",
   "ElaphronPlusApostrophos", "Hamili", "IsonPlusApostrophos"].includes(q) ||
  q.startsWith("Hamili") || q.startsWith("DoubleHamili") || q === "TripleHamili";

export function verifyScoreTheory(elements: ScoreElement[]): TheoryFinding[] {
  const findings: TheoryFinding[] = [];
  const notes = elements
    .map((el, index) => ({ el, index }))
    .filter(({ el }) => el.type === "note");
  if (notes.length === 0) return findings;

  // Martiria de pornire: în orice melodie stă o martirie care arată de
  // unde se începe, ca să se determine ftongii următori.
  const firstNoteIndex = notes[0]?.index ?? 0;
  const hasStartMartyria = elements
    .slice(0, firstNoteIndex + 1)
    .some((el) => el.type === "martyria" || el.type === "modekey");
  if (!hasStartMartyria) {
    findings.push({
      severity: "avertisment",
      elementIndex: firstNoteIndex,
      message: "Partitura pornește fără martirie / cheie de glas: cartea cere o martirie care să arate de unde se începe melodia, ca ftongii următori să fie determinați.",
      ruleId: "TM-I-E-44-1",
      citation: RULES.martyriaStart,
    });
  }

  let prevQ = "";
  let seenNote = false;
  let hasDiesis = false;
  let hasYfesis = false;
  let uncertainCount = 0;
  let firstUncertain: number | null = null;
  let gorgonBelowCount = 0;
  let firstGorgonBelow: number | null = null;

  elements.forEach((el, index) => {
    if (el.type !== "note" || !el.q) return;
    const q = el.q;
    const name = neumeName(q);
    const at = el.lyrics ? ` (silaba «${el.lyrics}»)` : "";

    if (el.uncertain) {
      uncertainCount += 1;
      if (firstUncertain === null) firstUncertain = index;
    }
    if (el.accidental?.startsWith("Diesis")) hasDiesis = true;
    if (el.accidental?.startsWith("Yfesis")) hasYfesis = true;

    if (q === "Kentemata") {
      findings.push({
        severity: "avertisment", elementIndex: index,
        message: `Kentemata singură${at}: cartea spune că nu se poate scrie singură, ci compusă cu alții. În notația modernă Neanes apare ca semn de sine stătător — verifică dacă aici nu lipsește oligonul compus.`,
        ruleId: "TM-I-D-38-6", citation: RULES.kentemataAlone,
      });
    }
    if (q === "Kentima") {
      findings.push({
        severity: "avertisment", elementIndex: index,
        message: `Kentima singură${at}: cartea spune că nu se poate scrie singură, ci compusă cu alții (oligon/petasti). Verifică compunerea.`,
        ruleId: "TM-I-D-38-7", citation: RULES.kentimaAlone,
      });
    }
    if (isKentemataBearing(q) && !seenNote) {
      findings.push({
        severity: "avertisment", elementIndex: index,
        message: `${name} la început${at}: kentemata nu se pun la început, ci în mijlocul celorlalte caractere.`,
        ruleId: "TM-II-D-140-6", citation: RULES.kentemataPosition,
      });
    } else if (isKentemataBearing(q) && isPetasti(prevQ)) {
      findings.push({
        severity: "avertisment", elementIndex: index,
        message: `${name} după petasti${at}: cartea spune că kentemata nu se pun după petasti; în notația modernă succesiunea apare des — verifică dacă e voită.`,
        ruleId: "TM-II-D-140-6", citation: RULES.kentemataPosition,
      });
    }
    if (q === "Hyporoe" && !seenNote) {
      findings.push({
        severity: "avertisment", elementIndex: index,
        message: `Ipodroe la început${at}: la început ipodroe nu se pune, ci urmează unui caracter precedent.`,
        ruleId: "TM-II-D-142-5", citation: RULES.hyporoeStart,
      });
    } else if (q === "Hyporoe" && isKentemataBearing(prevQ)) {
      findings.push({
        severity: "avertisment", elementIndex: index,
        message: `Ipodroe după kentemata${at}: cartea spune că ipodroea urmează tuturor caracterelor afară de kentemata; după un compus modern cu kentemata succesiunea e obișnuită — tensiune carte/practică modernă, de judecat psaltic.`,
        ruleId: "TM-II-D-142-6", citation: RULES.hyporoeAfterKentemata,
      });
    }
    if (q === "DoubleApostrophos") {
      findings.push({
        severity: "sugestie", elementIndex: index,
        message: `Apostrof dublu${at}: nu se pun doi apostrofi în loc de ipodroe, nici ipodroe în loc de apostrofi, dacă nu împiedică silaba — verifică alegerea.`,
        ruleId: "TM-II-D-142-8", citation: RULES.doubleApostrophos,
      });
    }

    const time = el.time ?? "";
    if (time.startsWith("Klasma") && (q === "Hyporoe" || isKentemataBearing(q))) {
      findings.push({
        severity: "eroare", elementIndex: index,
        message: `Klasma pe ${name}${at}: klasma se pune la toate caracterele, afară de ipodroe și kentemata.`,
        ruleId: "TM-II-B-120-2", citation: RULES.klasmaForbidden,
      });
    }
    if (/^(Apli|Dipli|Tripli|Tetrapli)/.test(time) && isKentemataBearing(q)) {
      findings.push({
        severity: "eroare", elementIndex: index,
        message: `${time} pe ${name}${at}: apli (și lungirile ei) se subscrie la toate caracterele, afară de kentemata, pentru că acestea nu cheltuiesc mai mult de un timp.`,
        ruleId: "TM-II-B-119-9", citation: RULES.apliKentemata,
      });
    }
    if (el.vareia && isKentemataBearing(q)) {
      findings.push({
        severity: "eroare", elementIndex: index,
        message: `Vareia pe ${name}${at}: vareia se subscrie la toate caracterele, afară de kentemata.`,
        ruleId: "TM-II-C-130-2", citation: RULES.vareiaKentemata,
      });
    }
    const vocal = el.vocal ?? "";
    if (vocal.startsWith("Omalon") && (isKentemataBearing(q) || isPetasti(q) || q === "Hyporoe")) {
      findings.push({
        severity: "eroare", elementIndex: index,
        message: `Omalon pe ${name}${at}: omalonul se subscrie la toate caracterele, afară de kentemata, petasti și ipodroe.`,
        ruleId: "TM-II-C-131-2", citation: RULES.omalonForbidden,
      });
    }
    if (vocal.startsWith("Psifiston") && (isKentemataBearing(q) || isDescending(q))) {
      findings.push({
        severity: "eroare", elementIndex: index,
        message: `Psifiston pe ${name}${at}: psifistonul se pune sub ison și sub caracterele ascendente, afară de kentemata.`,
        ruleId: "TM-II-C-133-2", citation: RULES.psifistonForbidden,
      });
    }
    const gorgon = el.gorgon ?? "";
    if (gorgon === "Gorgon_Bottom" && !gorgonBottomAllowed(q)) {
      gorgonBelowCount += 1;
      if (firstGorgonBelow === null) firstGorgonBelow = index;
    }
    if (isArgonGorgon(gorgon) && q !== "OligonPlusKentemata" && q !== "KentemataPlusOligon") {
      findings.push({
        severity: "eroare", elementIndex: index,
        message: `${gorgonLabel(gorgon)} pe ${name}${at}: argonul se pune numai pe oligon, sub care stau kentemata.`,
        ruleId: "TM-II-B-126-2", citation: RULES.argonOnly,
      });
    }
    if (/tetragorgon|pentagorgon/i.test(gorgon)) {
      findings.push({
        severity: "eroare", elementIndex: index,
        message: `${gorgon}${at}: tetragorgonul și pentagorgonul nu se admit, pentru că iuțeala nu permite.`,
        ruleId: "TM-II-B-124-2", citation: RULES.gorgonForbidden,
      });
    }

    prevQ = q;
    seenNote = true;
  });

  if (hasDiesis && hasYfesis) {
    findings.push({
      severity: "sugestie", elementIndex: null,
      message: "Partitura folosește și diesis, și yfesis: dintr-un ton se pot face două diesis-uri sau două yfesis-uri, dar nu amândouă în aceeași scară de diapason. Verifică dacă alterațiile țin de scări/genuri diferite (fthora).",
      ruleId: "TM-121-066", citation: RULES.diesisYfesis,
    });
  }

  // Martiriile față de intervalele cumulate (socoteală orientativă:
  // fthorele schimbă scara, deci nepotrivirea e avertisment de verificat).
  for (const check of checkMartyriae(elements)) {
    if (!check.ok) {
      findings.push({
        severity: "avertisment",
        elementIndex: check.elementIndex,
        message: `Martiria scrisă ${check.written} nu cade pe înălțimea cumulată din intervale (${check.computed})${check.phraseLyrics ? ` după «…${check.phraseLyrics}»` : ""}. Primul loc de căutat o eroare de transcriere; fthorele pot schimba socoteala, ochiul psaltului decide.`,
        ruleId: "TM-I-E-44-1", citation: RULES.martyriaStart,
      });
    }
  }

  if (gorgonBelowCount > 0) {
    findings.push({
      severity: "sugestie",
      elementIndex: firstGorgonBelow,
      message: `${gorgonBelowCount} ${gorgonBelowCount === 1 ? "gorgon stă" : "gorgoane stau"} dedesubt pe neume unde regula de așezare cere deasupra (dedesubt doar la oligonul fără sprijin dedesubt și la kentemata singură, cum se vede în partiturile încărcate). Butonul „Repoziționează semnele” le urcă deasupra.`,
      ruleId: "", citation: "regula de așezare din partiturile încărcate",
    });
  }

  if (uncertainCount > 0) {
    findings.push({
      severity: "sugestie",
      elementIndex: firstUncertain,
      message: `${uncertainCount} ${uncertainCount === 1 ? "neumă marcată nesigură" : "neume marcate nesigure"} de transcriere — verifică-le pe imaginea originală înainte de diortosire.`,
      ruleId: "", citation: "transcriere AI — de verificat psaltic",
    });
  }

  const order = { eroare: 0, avertisment: 1, sugestie: 2 } as const;
  return findings.sort((a, b) => order[a.severity] - order[b.severity]);
}
