// Glasurile, variantele, scările cu moriile și martiriile lor, din
// corpusul normativ Theoreticon Mega (Hrisant din Madytos, Trieste 1832)
// instalat în Kratima. Fiecare variantă citează regulile și paginile din
// care vine; variantele cu încredere mică/medie în corpus sunt marcate
// „de verificat psaltic”, nu prezentate ca sigure.
//
// Morii: unitățile cărții — ton mare 12, ton mic 9, ton minim 7
// (TM-I-F-53-4, PDF 37, §53; diagrama §18, PDF 24: 9-7-12-12-9-7-12,
// suma 68). Cromaticul: hemiton/hemiton/trihemiton pe tetracord
// (TM-121-001/002, PDF 121, §§242–244), cu numerele 7-18-3 din diagrame
// (TM-121-009, încredere mică — ordinea exactă e greu de citit).
// Enarmonicul: cinci tonuri mari și două tetartemoria (sferturi de ton
// mare = 3) (TM-335-02, PDF 167, §335).

export type ModeCitation = { rule: string; pdf: string; para: string };
export type ModeVariant = {
  id: string;
  label: string;
  greek: string;
  modeNumber: number; // 1-4 principali, 5-8 plagali (5=pl.1, 6=pl.2, 7=varys, 8=pl.4)
  genus: "diatonic" | "cromatic moale" | "cromatic tare" | "enarmonic" | "mixt";
  system: string;
  ison: string;
  isonNote?: string;
  initialNote: string;
  rootSign: string;
  scaleName: string;
  // Treptele scării de la ison în sus (8 sunete) și moriile spre treapta
  // următoare (7 intervale).
  scaleNotes: string[];
  moriae: number[];
  dominants: string[];
  cadences: { incomplete: string; complete: string; final: string };
  apihima: string;
  // Martiria inițială ca în Neanes (src/models/ModeKeys.ts,
  // modeKeyTemplates): id-ul șablonului, semnul de glas (ModeSign) și
  // descrierea lui. Rădăcina (rootSign) e numele Neanes al semnului de
  // sub nota martiriei (RootSign), nu un nume inventat.
  neanesTemplateId: number;
  neanesMartyriaSign: string;
  neanesDescription: string;
  confidence: "mare" | "medie" | "mica";
  verifyNote?: string;
  citations: ModeCitation[];
  figurineId: string;
};

const c = (rule: string, pdf: string, para: string): ModeCitation => ({ rule, pdf, para });

// Scări diatonice (διαπασῶν) rotite pe treapta de pornire: tiparul
// 9-7-12-12-9-7-12 de la πα (TM-I-B-18-1..7, PDF 24, §18).
const DIATONIC_FROM: Record<"Pa"|"Vu"|"Ga"|"Di"|"Ke"|"Zo"|"Ni", { notes: string[]; moriae: number[] }> = {
  Pa: { notes: ["Pa", "Vu", "Ga", "Di", "Ke", "Zo", "Ni", "Pa"], moriae: [9, 7, 12, 12, 9, 7, 12] },
  Vu: { notes: ["Vu", "Ga", "Di", "Ke", "Zo", "Ni", "Pa", "Vu"], moriae: [7, 12, 12, 9, 7, 12, 9] },
  Ga: { notes: ["Ga", "Di", "Ke", "Zo", "Ni", "Pa", "Vu", "Ga"], moriae: [12, 12, 9, 7, 12, 9, 7] },
  Di: { notes: ["Di", "Ke", "Zo", "Ni", "Pa", "Vu", "Ga", "Di"], moriae: [12, 9, 7, 12, 9, 7, 12] },
  Ke: { notes: ["Ke", "Zo", "Ni", "Pa", "Vu", "Ga", "Di", "Ke"], moriae: [9, 7, 12, 9, 7, 12, 12] },
  Zo: { notes: ["Zo", "Ni", "Pa", "Vu", "Ga", "Di", "Ke", "Zo"], moriae: [7, 12, 9, 7, 12, 12, 9] },
  Ni: { notes: ["Ni", "Pa", "Vu", "Ga", "Di", "Ke", "Zo", "Ni"], moriae: [12, 9, 7, 12, 12, 9, 7] },
};

export const MODE_VARIANTS: ModeVariant[] = [
  {
    id: "glas1-argos", label: "Glasul 1 — argos (ἀνανὲς)", greek: "Ἦχος α΄ ἀργόν",
    modeNumber: 1, genus: "diatonic", system: "τροχός (roată)",
    ison: "Pa", isonNote: "după Papadică πα, după Stihirar κε (TM-121-174); tabelul §376 dă κε",
    initialNote: "Pa", rootSign: "Alpha",
    neanesTemplateId: 100, neanesMartyriaSign: "AlphaWithDeltaHat",
    neanesDescription: "irmologic și stihiraric, de la Pa", scaleName: "Diatonic",
    scaleNotes: DIATONIC_FROM.Pa.notes, moriae: DIATONIC_FROM.Pa.moriae,
    dominants: ["Pa", "Ga", "Ke"],
    cadences: { incomplete: "Ga", complete: "Pa, Ke", final: "Pa" },
    apihima: "ἀνανὲς — urcare de ton mare",
    confidence: "mare",
    citations: [c("TM-121-181", "160", "§321"), c("TM-121-185/186/187", "160", "§322"),
      c("TM-121-177", "159-160", "§320"), c("TM-121-174", "158", "§318")],
    figurineId: "scara-diatonica",
  },
  {
    id: "glas1-gorgon", label: "Glasul 1 — gorgon / sintomon", greek: "Ἦχος α΄ σύντομον",
    modeNumber: 1, genus: "diatonic", system: "τροχός (roată)",
    ison: "Pa", isonNote: "după Papadică πα, după Stihirar κε (TM-121-174)",
    initialNote: "Pa", rootSign: "Alpha",
    neanesTemplateId: 100, neanesMartyriaSign: "AlphaWithDeltaHat",
    neanesDescription: "irmologic și stihiraric, de la Pa", scaleName: "Diatonic",
    scaleNotes: DIATONIC_FROM.Pa.notes, moriae: DIATONIC_FROM.Pa.moriae,
    dominants: ["Pa", "Ke"],
    cadences: { incomplete: "Ga", complete: "Pa, Ke", final: "Pa" },
    apihima: "ἀνανὲς — urcare de ton mare",
    confidence: "medie",
    verifyNote: "Cartea atestă melosul gorgosyntheton cu dominanții πα/κε (TM-121-182); numele „sintomon” e din practica curentă, nu din corpus — de verificat psaltic.",
    citations: [c("TM-121-182", "160", "§321"), c("TM-121-185/186/187", "160", "§322")],
    figurineId: "scara-diatonica",
  },
  {
    id: "glas2-soft", label: "Glasul 2 — cromatic moale", greek: "Ἦχος β΄",
    modeNumber: 2, genus: "cromatic moale", system: "difonie asemănătoare",
    ison: "Vu", isonNote: "baza βου; prin difonie ia și δι și νη (TM-326-02/03)",
    initialNote: "Di", rootSign: "SoftChromaticSquiggle",
    neanesTemplateId: 200, neanesMartyriaSign: "SoftChromatic2",
    neanesDescription: "stihiraric și papadic, de la Di", scaleName: "SoftChromatic",
    scaleNotes: ["Di", "Ke", "Zo", "Ni", "Pa", "Vu", "Ga", "Di"],
    moriae: [7, 3, 18, 12, 7, 3, 18],
    dominants: ["Vu", "Di"],
    cadences: { incomplete: "Vu", complete: "Di", final: "Di (rar Vu)" },
    apihima: "de la βου la δι; arată ton minim + ton mare",
    confidence: "medie",
    verifyNote: "Moriile cromatice vin din diagramele §§242–245 (numere 7-18-3, încredere mică pentru ordinea exactă, TM-121-009) — de verificat psaltic.",
    citations: [c("TM-326-02", "163", "§326"), c("TM-328-01", "163", "§328"),
      c("TM-329-01", "164", "§329"), c("TM-330-01/02/03", "164", "§330"),
      c("TM-121-001/002", "121", "§§242–244")],
    figurineId: "scara-cromatica",
  },
  {
    id: "glas3-nana", label: "Glasul 3 — enarmonic (nana)", greek: "Ἦχος γ΄",
    modeNumber: 3, genus: "enarmonic", system: "διατεσσάρων / τριφωνία",
    ison: "Ga", isonNote: "ison γα; în papadică se ia și νη pe tonul γα (TM-333-02)",
    initialNote: "Ga", rootSign: "Nana",
    neanesTemplateId: 300, neanesMartyriaSign: "Nana",
    neanesDescription: "nana, de la Ga", scaleName: "EnharmonicGa",
    scaleNotes: ["Ga", "Di", "Ke", "Zo", "Ni", "Pa", "Vu", "Ga"],
    moriae: [12, 12, 3, 12, 12, 3, 12],
    dominants: ["Pa", "Ga", "Ke"],
    cadences: { incomplete: "Ke (rar Ni)", complete: "Pa", final: "Ga (rar Pa)" },
    apihima: "de la νη la γα; arată τρίτονον (mare+mic+minim)",
    confidence: "medie",
    verifyNote: "Scara: cinci tonuri mari și două tetartemoria (TM-335-02). Numele „nana” e din practica curentă, nu din corpus — de verificat psaltic. Martiriile sunt cele ale glasului 1, afară de ζω (TM-337-05).",
    citations: [c("TM-333-02", "166", "§333"), c("TM-335-01/02", "166-167", "§335"),
      c("TM-336-01", "167", "§336"), c("TM-337-01/02/03", "167", "§337")],
    figurineId: "scara-enarmonica",
  },
  {
    id: "glas4-legetos", label: "Glasul 4 — legetos (ison Vu)", greek: "Ἦχος δ΄ λέγετος",
    modeNumber: 4, genus: "diatonic", system: "διαπασῶν",
    ison: "Vu", initialNote: "Vu", rootSign: "Legetos",
    neanesTemplateId: 404, neanesMartyriaSign: "Legetos",
    neanesDescription: "irmologic legetos, de la Vu", scaleName: "Diatonic",
    scaleNotes: DIATONIC_FROM.Vu.notes, moriae: DIATONIC_FROM.Vu.moriae,
    dominants: ["Di", "Vu"],
    cadences: { incomplete: "Di, Vu", complete: "Vu", final: "Vu" },
    apihima: "«Λέγετος» — al doilea apihima al glasului 4, cu martiriile legetos la ambele capete",
    confidence: "mare",
    citations: [c("TM-342-03", "170", "§342"), c("TM-343-01", "170", "§343"),
      c("TM-344-01", "171", "§344"), c("TM-121-170", "157-158", "§317")],
    figurineId: "martirii-fthore-diatonice",
  },
  {
    id: "glas4-agia", label: "Glasul 4 — agia (ison Di)", greek: "Ἦχος δ΄ ἁγία",
    modeNumber: 4, genus: "diatonic", system: "διαπασῶν",
    ison: "Di", isonNote: "isonurile glasului 4: δι, πα și βου (TM-340-02)",
    initialNote: "Di", rootSign: "DeltaDotted",
    neanesTemplateId: 400, neanesMartyriaSign: "DeltaWithDeltaHat",
    neanesDescription: "papadic agia, de la Di", scaleName: "Diatonic",
    scaleNotes: DIATONIC_FROM.Di.notes, moriae: DIATONIC_FROM.Di.moriae,
    dominants: ["Pa", "Di", "Zo"],
    cadences: { incomplete: "Pa, Zo", complete: "Di", final: "Di" },
    apihima: "«Ἄγια» — rostire bărbătească/aspră",
    confidence: "mare",
    citations: [c("TM-340-01/02", "169", "§340"), c("TM-343-02", "170", "§343"),
      c("TM-344-02", "171", "§344"), c("TM-346-01", "171", "§346")],
    figurineId: "martirii-fthore-diatonice",
  },
  {
    id: "glas4-pa", label: "Glasul 4 — ison Pa", greek: "Ἦχος δ΄ (πα)",
    modeNumber: 4, genus: "diatonic", system: "διαπασῶν",
    ison: "Pa", initialNote: "Pa", rootSign: "Alpha",
    neanesTemplateId: 402, neanesMartyriaSign: "DeltaWithDeltaHat",
    neanesDescription: "stihiraric, de la Pa", scaleName: "Diatonic",
    scaleNotes: DIATONIC_FROM.Pa.notes, moriae: DIATONIC_FROM.Pa.moriae,
    dominants: ["Pa", "Di", "Zo"],
    cadences: { incomplete: "Di, Vu", complete: "Pa", final: "Pa (după cei mai noi Vu)" },
    apihima: "începe de la πα, unde încheie și versul premergător",
    confidence: "mare",
    citations: [c("TM-343-02", "170", "§343"), c("TM-344-03", "171", "§344"),
      c("TM-345-01", "171", "§345")],
    figurineId: "martirii-fthore-diatonice",
  },
  {
    id: "plagal1", label: "Plagalul 1 — diatonic", greek: "Ἦχος πλ. α΄",
    modeNumber: 5, genus: "diatonic", system: "διαπασῶν",
    ison: "Pa", isonNote: "irmologhica vrea ison κε cu fthora lui πα (TM-348-03)",
    initialNote: "Pa", rootSign: "Alpha",
    neanesTemplateId: 500, neanesMartyriaSign: "Alpha",
    neanesDescription: "stihiraric și papadic, de la Pa", scaleName: "Diatonic",
    scaleNotes: DIATONIC_FROM.Pa.notes, moriae: DIATONIC_FROM.Pa.moriae,
    dominants: ["Pa", "Di", "Ke"],
    cadences: { incomplete: "Di, Ke", complete: "Pa", final: "Pa" },
    apihima: "de la πα la πα; arată urcare/coborâre de două tonuri (mic+minim)",
    confidence: "mare",
    citations: [c("TM-348-02", "173", "§348"), c("TM-349-01", "173", "§349"),
      c("TM-350-01", "173-174", "§350"), c("TM-351-01", "174", "§351")],
    figurineId: "isonuri-glasuri",
  },
  {
    id: "plagal1-mixt", label: "Plagalul 1 — mixt (Zo cu yfesis)", greek: "Ἦχος πλ. α΄ (μικτός)",
    modeNumber: 5, genus: "mixt", system: "diatonic + enarmonic",
    ison: "Pa", initialNote: "Pa", rootSign: "Alpha",
    neanesTemplateId: 500, neanesMartyriaSign: "Alpha",
    neanesDescription: "stihiraric și papadic, de la Pa", scaleName: "Diatonic",
    scaleNotes: ["Pa", "Vu", "Ga", "Di", "Ke", "Zo", "Ni", "Pa"],
    moriae: [9, 7, 12, 12, 3, 12, 12],
    dominants: ["Pa", "Di", "Ke"],
    cadences: { incomplete: "Di, Ke", complete: "Pa", final: "Pa" },
    apihima: "de la πα la πα",
    confidence: "medie",
    verifyNote: "Scara mixtă: ζω cu ὕφεσις, intervalul κε–ζω tetartemorion (TM-349-02); moriile deduse din aceasta — de verificat psaltic.",
    citations: [c("TM-349-02/03", "173", "§349"), c("TM-353-01", "174-175", "§353")],
    figurineId: "isonuri-glasuri",
  },
  {
    id: "plagal2-nenano", label: "Plagalul 2 — cromatic tare (nenano)", greek: "Ἦχος πλ. β΄",
    modeNumber: 6, genus: "cromatic tare", system: "două tetracorduri cromatice asemănătoare",
    ison: "Pa", isonNote: "baza πα (stihiraric/papadic); irmologhica vrea κε sau δι (TM-355-02)",
    initialNote: "Pa", rootSign: "Squiggle",
    neanesTemplateId: 600, neanesMartyriaSign: "SoftChromatic6",
    neanesDescription: "stihiraric și papadic, de la Pa", scaleName: "HardChromatic",
    scaleNotes: ["Pa", "Vu", "Ga", "Di", "Ke", "Zo", "Ni", "Pa"],
    moriae: [7, 18, 3, 12, 7, 18, 3],
    dominants: ["Pa", "Di", "Ke"],
    cadences: { incomplete: "Di", complete: "Pa", final: "Pa (uneori Di)" },
    apihima: "ἡμιτόνιον + τριημιτόνιον + ἡμιτόνιον, urcare și coborâre",
    confidence: "medie",
    verifyNote: "Moriile 7-18-3 din diagramele §§242–245 (TM-121-009, încredere mică pentru ordine); numele „nenano” e din practica curentă — de verificat psaltic.",
    citations: [c("TM-355-01/02", "175-176", "§355"), c("TM-356-01", "176", "§356"),
      c("TM-357-01", "177", "§357"), c("TM-358-01", "177", "§358")],
    figurineId: "scara-cromatica",
  },
  {
    id: "plagal2-mixt", label: "Plagalul 2 — mixt", greek: "Ἦχος πλ. β΄ (μικτός)",
    modeNumber: 6, genus: "mixt", system: "tetracord cromatic + tetracord diatonic",
    ison: "Pa", initialNote: "Pa", rootSign: "Squiggle",
    neanesTemplateId: 600, neanesMartyriaSign: "SoftChromatic6",
    neanesDescription: "stihiraric și papadic, de la Pa", scaleName: "HardChromatic",
    scaleNotes: ["Pa", "Vu", "Ga", "Di", "Ke", "Zo", "Ni", "Pa"],
    moriae: [7, 18, 3, 12, 9, 7, 12],
    dominants: ["Pa", "Di", "Ke"],
    cadences: { incomplete: "Di", complete: "Pa", final: "Pa (uneori Di)" },
    apihima: "ἡμιτόνιον + τριημιτόνιον + ἡμιτόνιον",
    confidence: "medie",
    verifyNote: "Scara mixtă πα…δι, κε ζω νη Πα (TM-356-04); pe primul ton al tetracordului diatonic se pune fthora diatonică (§325) — de verificat psaltic.",
    citations: [c("TM-356-04", "176", "§356"), c("TM-121-014/015", "124-125", "§§249–250")],
    figurineId: "scara-cromatica",
  },
  {
    id: "varys-enarmonic", label: "Varys (plagalul 3) — enarmonic", greek: "Ἦχος βαρύς",
    modeNumber: 7, genus: "enarmonic", system: "ca glasul 3, cu κε–ζω ton minim",
    ison: "Zo", isonNote: "tabelul §376: ζω — Varis; apihima stihirarică merge de la γα la γα",
    initialNote: "Zo", rootSign: "Nana",
    neanesTemplateId: 702, neanesMartyriaSign: "VarysZo",
    neanesDescription: "enarmonic, de la Zo", scaleName: "EnharmonicZo",
    scaleNotes: ["Zo", "Ni", "Pa", "Vu", "Ga", "Di", "Ke", "Zo"],
    moriae: [12, 12, 3, 12, 12, 12, 7],
    dominants: ["Zo", "Di", "Vu"],
    cadences: { incomplete: "Di, Ni (rar Pa)", complete: "Ga", final: "Ga" },
    apihima: "stihiraric/irmologic de la γα la γα; papadic de la νη la ζω",
    confidence: "medie",
    verifyNote: "Scara enarmonică πα βου γα δι κε νη Πα, cu κε–ζω ton minim, nu tetartemorion ca la glasul 3 (TM-363-01); moriile deduse — de verificat psaltic.",
    citations: [c("TM-363-01", "179", "§363"), c("TM-364-01", "179", "§364"),
      c("TM-365-01", "180", "§365"), c("TM-376-04", "184", "§376")],
    figurineId: "scara-enarmonica",
  },
  {
    id: "varys-diatonic", label: "Varys — diatonic (stihiraric vechi / papadic)", greek: "Ἦχος βαρύς (διατονικός)",
    modeNumber: 7, genus: "diatonic", system: "διαπασῶν",
    ison: "Zo", initialNote: "Zo", rootSign: "Zo",
    neanesTemplateId: 701, neanesMartyriaSign: "VarysZo",
    neanesDescription: "diatonic, de la Zo", scaleName: "Diatonic",
    scaleNotes: DIATONIC_FROM.Zo.notes, moriae: DIATONIC_FROM.Zo.moriae,
    dominants: ["Zo", "Di", "Vu"],
    cadences: { incomplete: "Pa", complete: "Zo", final: "Zo" },
    apihima: "papadic/calofonic de la νη la ζω",
    confidence: "mare",
    citations: [c("TM-363-02", "179", "§363"), c("TM-365-02", "180", "§365"),
      c("TM-366-01", "180", "§366")],
    figurineId: "scara-diatonica",
  },
  {
    id: "plagal4", label: "Plagalul 4 — diatonic", greek: "Ἦχος πλ. δ΄",
    modeNumber: 8, genus: "diatonic", system: "διαπασῶν",
    ison: "Ni", isonNote: "baza νη; cu ison γα melodia merge ca de la νη (TM-369-03)",
    initialNote: "Ni", rootSign: "Delta",
    neanesTemplateId: 800, neanesMartyriaSign: "Delta",
    neanesDescription: "stihiraric și papadic, de la Ni", scaleName: "Diatonic",
    scaleNotes: DIATONIC_FROM.Ni.notes, moriae: DIATONIC_FROM.Ni.moriae,
    dominants: ["Ni", "Di", "Vu"],
    cadences: { incomplete: "Di, Vu, Ni", complete: "Ni (rar Di)", final: "Ni" },
    apihima: "de la νη la νη; arată unul, două, trei tonuri",
    confidence: "mare",
    citations: [c("TM-369-01/02", "181", "§369"), c("TM-370-01", "181-182", "§370"),
      c("TM-371-01", "182", "§371"), c("TM-372-01", "182", "§372")],
    figurineId: "isonuri-glasuri",
  },
];

export function modeVariantById(id: string | undefined): ModeVariant {
  return MODE_VARIANTS.find((v) => v.id === id) ?? MODE_VARIANTS[0]!;
}

// Rădăcina martiriei (semnul de sub nota martiriei), cu numele și
// regulile din Neanes, citite din sursă (25 dec 2026):
// - enumul RootSign: src/models/Neumes.ts (Delta, Alpha, Legetos, Nana,
//   Tilt, Zo=Varys, Squiggle, Zygos, SoftChromaticSquiggle,
//   DeltaDotted, AlphaDotted, SoftChromaticPaRootSign);
// - glifele SBMuFL: src/services/NeumeMappingService.ts
//   (Squiggle=martyriaHardChromaticPaBelow E157, Tilt=
//   martyriaHardChromaticDiBelow E158, SoftChromaticSquiggle=
//   martyriaSoftChromaticDiBelow E159, SoftChromaticPaRootSign=
//   martyriaSoftChromaticKeBelow E15A, Zo=martyriaZoBelow E150…);
// - regula de alegere: LayoutService.getRootSign + tabelele
//   diatonicRootSignMap / enharmonic*RootSignMap (nota socotită de la
//   Pa=0, cu octavă: Zo=-2, Ni=-1, Pa=0, Vu=1, Ga=2, Di=3, Ke=4,
//   Zo înalt=5, Ni înalt=6 … Ke jos=-3 … Zo jos=-9).
//   Cromaticul tare: notă pară Squiggle, impară Tilt. Cromaticul
//   moale: pară SoftChromaticPaRootSign, impară SoftChromaticSquiggle.
// - martiriile inițiale pe glasuri: src/models/ModeKeys.ts
//   (modeKeyTemplates 100–804), primul șablon al fiecărui glas, cu
//   variantele de pornire ale Kratimei (legetos 404, agia 400,
//   glas 4 de la Pa 402, varys enarmonic 702 / diatonic 701).
// Numele vechi ale Kratimei (HardChromaticPa, SoftChromaticDi…) sunt
// aduse la numele Neanes prin normalizeRootSignName, la încărcare.
// Rădăcinile din font: Below E150–E15B (sub nota de bază/înaltă) și
// Above E170–E17B (deasupra notei joase, rădăcinile *Low din Neanes).
export const MARTYRIA_ROOT_GLYPH: Record<string, string> = {
  Zo: "\uE150", Delta: "\uE151", Alpha: "\uE152", Legetos: "\uE153",
  Nana: "\uE154", DeltaDotted: "\uE155", AlphaDotted: "\uE156",
  Squiggle: "\uE157", Tilt: "\uE158",
  SoftChromaticSquiggle: "\uE159", SoftChromaticPaRootSign: "\uE15A",
  Zygos: "\uE15B",
  ZoLow: "\uE170", DeltaLow: "\uE171", AlphaLow: "\uE172",
  LegetosLow: "\uE173", NanaLow: "\uE174", DeltaDottedLow: "\uE175",
  AlphaDottedLow: "\uE176", SquiggleLow: "\uE177", TiltLow: "\uE178",
  SoftChromaticSquiggleLow: "\uE179",
  SoftChromaticPaRootSignLow: "\uE17A", ZygosLow: "\uE17B",
};

export const ROOT_SIGN_LABEL_RO: Record<string, string> = {
  Zo: "varys (ζω)", Delta: "delta", Alpha: "alfa", Legetos: "legetos",
  Nana: "nana", DeltaDotted: "delta punctat", AlphaDotted: "alfa punctat",
  Squiggle: "cromatic tare Pa", Tilt: "cromatic tare Di",
  SoftChromaticSquiggle: "cromatic moale Di",
  SoftChromaticPaRootSign: "cromatic moale Ke", Zygos: "zigos",
  ZoLow: "varys jos (ζω)", DeltaLow: "delta jos", AlphaLow: "alfa jos",
  LegetosLow: "legetos jos", NanaLow: "nana jos",
  DeltaDottedLow: "delta punctat jos",
  AlphaDottedLow: "alfa punctat jos",
  SquiggleLow: "cromatic tare Pa jos", TiltLow: "cromatic tare Di jos",
  SoftChromaticSquiggleLow: "cromatic moale Di jos",
  SoftChromaticPaRootSignLow: "cromatic moale Ke jos",
  ZygosLow: "zigos jos",
};

const LEGACY_ROOT_SIGN: Record<string, string> = {
  HardChromaticPa: "Squiggle", HardChromaticDi: "Tilt",
  SoftChromaticDi: "SoftChromaticSquiggle",
  SoftChromaticKe: "SoftChromaticPaRootSign",
  Varys: "Zo", VarysLow: "ZoLow",
};

// Rădăcina își păstrează octava: AlphaLow ≠ Alpha (glifa Above,
// deasupra notei joase). Doar numele vechi se aduc la numele Neanes.
export function normalizeRootSignName(
  rootSign: string | undefined,
): string | undefined {
  if (!rootSign) return undefined;
  const bare = rootSign.trim().slice(0, 60).replace(/^ModeSign\./, "");
  if (!bare) return undefined;
  return LEGACY_ROOT_SIGN[bare] ?? bare;
}

// Glifele notei martiriei cu octavă, din cmap-ul fontului încorporat:
// joase E130–E136, de bază E137–E13D, înalte E13E–E144.
export const MARTYRIA_NOTE_GLYPH: Record<string, string> = {
  ZoLow: "\uE130", NiLow: "\uE131", PaLow: "\uE132", VuLow: "\uE133",
  GaLow: "\uE134", DiLow: "\uE135", KeLow: "\uE136",
  Zo: "\uE137", Ni: "\uE138", Pa: "\uE139", Vu: "\uE13A",
  Ga: "\uE13B", Di: "\uE13C", Ke: "\uE13D",
  ZoHigh: "\uE13E", NiHigh: "\uE13F", PaHigh: "\uE140",
  VuHigh: "\uE141", GaHigh: "\uE142", DiHigh: "\uE143",
  KeHigh: "\uE144",
};

// Treapta notei de la Pa=0, ca în Neanes (ScaleNote), cu octavă:
// Zo=−2 (sub Ni), Zo înalt=5, Ni înalt=6 … Ke jos=−3 … Zo jos=−9.
const NOTE_STEP_FROM_PA: Record<string, number> = {
  ZoLow: -9, NiLow: -8, PaLow: -7, VuLow: -6, GaLow: -5, DiLow: -4,
  KeLow: -3, Zo: -2, Ni: -1, Pa: 0, Vu: 1, Ga: 2, Di: 3, Ke: 4,
  ZoHigh: 5, NiHigh: 6, PaHigh: 7, VuHigh: 8, GaHigh: 9, DiHigh: 10,
  KeHigh: 11,
};

// Tabelul diatonic Neanes (diatonicRootSignMap), pe trepte de la Pa,
// inclusiv treptele joase (rădăcini *Low) și înalte.
const DIATONIC_ROOT_SIGN: Record<number, string> = {
  [-9]: "NanaLow", [-8]: "DeltaLow", [-7]: "AlphaLow",
  [-6]: "LegetosLow", [-5]: "NanaLow", [-4]: "DeltaLow",
  [-3]: "AlphaLow", [-2]: "Zo", [-1]: "Delta", 0: "Alpha",
  1: "Legetos", 2: "Nana", 3: "DeltaDotted", 4: "AlphaDotted",
  5: "Legetos", 6: "Nana", 7: "Alpha", 8: "Legetos", 9: "Nana",
  10: "DeltaDotted", 11: "AlphaDotted",
};

// Scările de martirie, cu numele exacte din enumul Neanes Scale
// (src/models/Scales.ts, citit 31 decembrie 2026 din sursa locală
// Neanes; acordurile Z din documentația oficială,
// https://neanes.github.io/neanes/guide/keyboard.html, secțiunea
// Scales). Cele cinci enarmonice sunt distincte după ancora lor;
// Spathi (de la Ke, Z+[) și SpathiGa (de la Ga, doar din fișier —
// în seed-ul lui Stefan: 1×, Heruvic Pringgos glas 3, pe Zo înalt)
// sunt valori diferite, nu se aplatizează una în alta. Valoarea
// veche „Enharmonic” (scrisă de tastatura aplatizată de dinainte)
// nu e în enum: rămâne vizibilă ca valoare de verificat, nu se
// ghicește care dintre cele cinci era.
export const MARTYRIA_SCALES: Array<{
  value: string; labelRo: string; keys?: string;
}> = [
  { value: "Diatonic", labelRo: "diatonică", keys: "Z+J" },
  { value: "SoftChromatic", labelRo: "cromatică moale", keys: "Z+K" },
  { value: "HardChromatic", labelRo: "cromatică tare", keys: "Z+L" },
  { value: "EnharmonicGa", labelRo: "enarmonică de la Ga", keys: "Z+;" },
  { value: "EnharmonicZoHigh", labelRo: "enarmonică de la Zo înalt", keys: "Z+'" },
  { value: "EnharmonicVouHigh", labelRo: "enarmonică de la Vu înalt", keys: "Z+U" },
  { value: "EnharmonicVou", labelRo: "enarmonică de la Vu", keys: "Z+I" },
  { value: "EnharmonicZo", labelRo: "enarmonică de la Zo", keys: "Z+O" },
  { value: "Zygos", labelRo: "zigos", keys: "Z+P" },
  { value: "Spathi", labelRo: "spathi de la Ke", keys: "Z+[" },
  { value: "SpathiGa", labelRo: "spathi de la Ga" },
  { value: "Kliton", labelRo: "kliton", keys: "Z+]" },
];

export function isKnownMartyriaScale(scale: string | undefined): boolean {
  return MARTYRIA_SCALES.some((s) => s.value === scale);
}

export function martyriaScaleLabelRo(scale: string | undefined): string {
  const found = MARTYRIA_SCALES.find((s) => s.value === scale);
  if (found) return found.labelRo;
  if (scale === "Enharmonic") {
    return "enarmonică (valoare veche, de verificat — alege ancora)";
  }
  return scale ?? "diatonică";
}

// Hărțile de rădăcină Neanes (LayoutService: diatonicRootSignMap +
// suprascrierile zygos/kliton/spathiKe/spathiGa/enharmonic*
// RootSignMap, pe treapta de la Pa=0; cromaticele după paritate).
// Fiecare hartă e tabelul diatonic cu suprascrierile ei — inclusiv
// octavele joase (rădăcini *Low) și înalte din tabel.
const SCALE_ROOT_OVERRIDES: Record<string, Record<number, string>> = {
  Zygos: { 0: "Squiggle", 1: "Zygos", 2: "Squiggle", 3: "Zygos" },
  Kliton: { 0: "Delta", 1: "Alpha", 2: "Legetos", 3: "Nana" },
  Spathi: { 3: "Squiggle", 5: "Nana", 6: "DeltaDotted" },
  SpathiGa: {
    0: "DeltaDotted", 1: "AlphaDotted", 3: "Tilt", 4: "Squiggle",
  },
  EnharmonicGa: { [-1]: "Nana", 0: "Delta", 1: "Alpha" },
  EnharmonicZo: { [-2]: "Nana" },
  EnharmonicZoHigh: { 5: "Nana" },
  EnharmonicVou: { 1: "Nana", [-2]: "Nana" },
  EnharmonicVouHigh: { 6: "DeltaDotted", 7: "Alpha", 8: "Nana" },
};

function rootSignForScale(scale: string, step: number): string {
  // Sub Ke jos (treapta < −2) rădăcina e varianta Low (Above).
  const low = step < -2;
  if (scale === "HardChromatic") {
    const root = step % 2 === 0 ? "Squiggle" : "Tilt";
    return low ? `${root}Low` : root;
  }
  if (scale === "SoftChromatic") {
    const root = step % 2 === 0
      ? "SoftChromaticPaRootSign" : "SoftChromaticSquiggle";
    return low ? `${root}Low` : root;
  }
  const override = SCALE_ROOT_OVERRIDES[scale]?.[step];
  if (override) return override;
  return DIATONIC_ROOT_SIGN[step] ?? "Alpha";
}

// Scara Neanes a variantei, pentru rădăcina martiriei.
export function martyriaScaleName(variant: ModeVariant): string {
  switch (variant.genus) {
    case "cromatic tare": return "HardChromatic";
    case "cromatic moale": return "SoftChromatic";
    case "enarmonic":
      return variant.modeNumber === 7 ? "EnharmonicZo" : "EnharmonicGa";
    case "mixt":
      return variant.modeNumber === 6 ? "HardChromatic" : "Diatonic";
    default: return "Diatonic";
  }
}

// Rădăcina curată pentru o martirie pe o treaptă, în scara variantei
// alese — regula Neanes getRootSign, nu după genul aproximativ.
const canonicalScaleNote = (note: string): string => note
  .replace(/^Thi(?=High$|Low$|$)/, "Di")
  .replace(/^Vou(?=High$|Low$|$)/, "Vu");

export function martyriaRootFor(variant: ModeVariant, note: string): string {
  const step = NOTE_STEP_FROM_PA[canonicalScaleNote(note)] ?? 0;
  return rootSignForScale(martyriaScaleName(variant), step);
}

export function martyriaScaleFor(variant: ModeVariant): string {
  return martyriaScaleName(variant);
}

// Rădăcina martiriei din scara scrisă în partitură și nota ei, fără
// variantă aleasă: glas 2 (SoftChromatic, Di) → rădăcina cromatică
// moale Di, glas 6 (HardChromatic, Pa) → cromatică tare Pa, diatonic
// după tabelul Neanes. Așa martiria inițială importată fără rootSign
// nu mai cade pe alfa diatonic.
export function rootSignForScaleNote(
  scale: string | undefined, note: string,
): string {
  const step = NOTE_STEP_FROM_PA[canonicalScaleNote(note)] ?? 0;
  return rootSignForScale(scale ?? "Diatonic", step);
}

// Martiriile unui ihos, extrase din corpusul Theoreticon Mega:
// inițială (sunetul de început, TM-I-IB-102-1/2, PDF 61, §102),
// mediane pe dominante și pe sunetele de cadență (la fiecare cadență
// martiria sunetului de cadență, TM-121-188, PDF 160, §322; cea de
// mijloc verifică sunetul calculat, TM-I-IB-103-1, PDF 62, §103) și
// finală pe cadența finală a variantei. Toate se randează roșu, cu
// rădăcina genului; variantele cu încredere medie/mică rămân marcate
// „de verificat psaltic” prin câmpul confidence al variantei.
export type IhosMartyria = {
  kind: "inițială" | "mediană" | "finală";
  note: string;
  rootSign: string;
  citation: string;
};

const firstNote = (text: string): string =>
  text.split(/[ ,(/]/).filter(Boolean)[0] ?? "Pa";

export function martyriaeForVariant(variant: ModeVariant): IhosMartyria[] {
  const finalNote = firstNote(variant.cadences.final);
  const wanted = new Set([
    ...variant.dominants,
    firstNote(variant.cadences.incomplete),
    firstNote(variant.cadences.complete),
  ]);
  // Ordonate pe scară, de jos în sus (Ni–Pa–Vu–Ga–Di–Ke–Zo), ca în
  // tabelele de martirii — nu în ordinea întâmplătoare a dominantelor.
  const medianNotes = ["Ni", "Pa", "Vu", "Ga", "Di", "Ke", "Zo"]
    .filter((note) => wanted.has(note)
      && note !== variant.initialNote && note !== finalNote);
  const cite = variant.citations[0]
    ? `${variant.citations[0].rule}, PDF ${variant.citations[0].pdf}, ${variant.citations[0].para}`
    : "TM-I-IB-102-1, PDF 61, §102";
  return [
    {
      kind: "inițială", note: variant.initialNote,
      rootSign: variant.rootSign, citation: cite,
    },
    ...medianNotes.map((note): IhosMartyria => ({
      kind: "mediană", note,
      rootSign: martyriaRootFor(variant, note),
      citation: "TM-121-188, PDF 160, §322",
    })),
    {
      kind: "finală", note: finalNote,
      rootSign: martyriaRootFor(variant, finalNote),
      citation: "TM-I-IB-103-3, PDF 62, §103",
    },
  ];
}

// Cele opt ihosuri cu martiria lor inițială, în ordinea glasurilor
// 1–8, după primul șablon Neanes al fiecărui glas (ModeKeys.ts:
// 100, 200, 300, 400, 500, 600, 700, 800) — pentru tabelul roșu din
// panoul Scară. Nota și rădăcina sunt cele ale șablonului; semnul de
// glas (ModeSign) și descrierea vin tot de acolo.
export const IHOS_INITIAL_MARTYRIAE: Array<{
  modeNumber: number; variant: ModeVariant; martyria: IhosMartyria;
  neanesTemplateId: number; neanesMartyriaSign: string;
  neanesDescription: string;
}> = [
  { modeNumber: 1, note: "Pa", rootSign: "Alpha", template: 100,
    sign: "AlphaWithDeltaHat", desc: "irmologic și stihiraric" },
  { modeNumber: 2, note: "Di", rootSign: "SoftChromaticSquiggle",
    template: 200, sign: "SoftChromatic2", desc: "stihiraric și papadic" },
  { modeNumber: 3, note: "Ga", rootSign: "Nana", template: 300,
    sign: "Nana", desc: "nana" },
  { modeNumber: 4, note: "Di", rootSign: "DeltaDotted", template: 400,
    sign: "DeltaWithDeltaHat", desc: "papadic agia" },
  { modeNumber: 5, note: "Pa", rootSign: "Alpha", template: 500,
    sign: "Alpha", desc: "stihiraric și papadic" },
  { modeNumber: 6, note: "Pa", rootSign: "Squiggle", template: 600,
    sign: "SoftChromatic6", desc: "stihiraric și papadic" },
  { modeNumber: 7, note: "Ga", rootSign: "Nana", template: 700,
    sign: "VarysZo", desc: "stihiraric și irmologic, de la Ga" },
  { modeNumber: 8, note: "Ni", rootSign: "Delta", template: 800,
    sign: "Delta", desc: "stihiraric și papadic" },
].map((row) => {
  const variant = MODE_VARIANTS.find((v) => v.modeNumber === row.modeNumber)
    ?? MODE_VARIANTS[0]!;
  return {
    modeNumber: row.modeNumber, variant,
    martyria: {
      kind: "inițială" as const, note: row.note, rootSign: row.rootSign,
      citation: `Neanes ModeKeys ${row.template} (${row.sign})`,
    },
    neanesTemplateId: row.template,
    neanesMartyriaSign: row.sign,
    neanesDescription: row.desc,
  };
});

// Numele tonului după moriile lui (terminologia cărții).
export function moriaeName(moriae: number): string {
  if (moriae >= 18) return "trihemiton";
  if (moriae === 12) return "ton mare";
  if (moriae === 9) return "ton mic";
  if (moriae === 7) return "ton minim / hemiton";
  if (moriae === 3) return "tetartemorion";
  return `${moriae} morii`;
}
