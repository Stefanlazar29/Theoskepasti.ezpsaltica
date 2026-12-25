// Figurinele pedagogice din Theoreticon Mega (Hrisant din Madytos,
// Trieste 1832 — domeniu public, uzul personal al lui Stefan): decupaje
// din randările celor 306 pagini ale cărții lui, comprimate pentru web
// și pentru pachetul local. Fiecare figurină are pagina PDF/tipărită,
// paragraful și regulile din corpusul normativ care o explică; schema
// curată redesenată stă alături de original, nu îl înlocuiește.

import scaraDiatonica from "./assets/figurine/scara-diatonica.jpg";
import monocordTrohos from "./assets/figurine/monocord-trohos.jpg";
import martiriiTabel from "./assets/figurine/martirii-tabel.jpg";
import martiriiRegistre from "./assets/figurine/martirii-registre.jpg";
import scaraCromatica from "./assets/figurine/scara-cromatica.jpg";
import scaraEnarmonica from "./assets/figurine/scara-enarmonica.jpg";
import glasuriPentacord from "./assets/figurine/glasuri-pentacord.jpg";
import martiriiFthore from "./assets/figurine/martirii-fthore-diatonice.jpg";
import isonuriGlasuri from "./assets/figurine/isonuri-glasuri.jpg";
import apihimaParallage from "./assets/figurine/apihima-parallage.jpg";
import chironomie from "./assets/figurine/chironomie.jpg";
import sintezaGrupuri from "./assets/figurine/sinteza-grupuri.jpg";

export type Figurine = {
  id: string;
  title: string;
  greek: string;
  image: string;
  pdfPage: string;
  printedPage: string;
  paragraph: string;
  // Explicație pedagogică simplă, din corpusul normativ.
  explanation: string;
  // Cum se citește figurina, pas cu pas.
  howToRead: string[];
  rules: string[];
  // Variantele de glas la care se leagă figurina.
  variantIds: string[];
  schema?: "diatonic-scale" | "trohos" | "chromatic" | "enharmonic" | "isons";
};

export const FIGURINES: Figurine[] = [
  {
    id: "scara-diatonica",
    title: "Scara diatonică după diapason",
    greek: "Ἡ Διατονικὴ Κλῖμαξ κατὰ τὸ Διαπασῶν",
    image: scaraDiatonica, pdfPage: "24", printedPage: "8", paragraph: "§18",
    explanation: "Diagrama de bază a cărții: cele opt sunete πα βου γα δι κε ζω νη Πα, cu martiriile în stânga și intervalele dintre ele. Intervalele nu sunt egale: ton mic 9, ton minim 7, ton mare 12, ton mare 12, ton mic 9, ton minim 7, ton mare 12 — în total 68 de morii pe octavă. Toate glasurile diatonice se nasc din această scară, doar că pornesc de pe trepte diferite.",
    howToRead: [
      "Citește de jos în sus: πα este baza, Πα de sus e octava lui.",
      "Numerele dintre trepte sunt moriile: 9 = ton mic, 7 = ton minim, 12 = ton mare.",
      "Semnele roșii din stânga sunt martiriile fiecărui sunet — cheia care spune unde ești în scară.",
      "Observă simetria: cele două jumătăți (πα–δι și κε–Πα) au aceleași intervale.",
    ],
    rules: ["TM-I-B-18-1..7 (PDF 24, §18)", "TM-I-F-53-4 (PDF 37, §53)",
      "TM-081-199 (PDF 113, §225)", "TM-081-229 (PDF 115, §228)"],
    variantIds: ["glas1-argos", "glas1-gorgon", "glas4-legetos", "glas4-agia",
      "glas4-pa", "plagal1", "varys-diatonic", "plagal4"],
    schema: "diatonic-scale",
  },
  {
    id: "monocord-trohos",
    title: "Monocordul și sistemul trohos (roata)",
    greek: "Τροχός",
    image: monocordTrohos, pdfPage: "44", printedPage: "28", paragraph: "§§63–66",
    explanation: "Trohosul e „roata”: un pentacord (cinci sunete, patru intervale: ton mare, ton mic, ton minim, ton mare) care se repetă ca o roată, fără sfârșit. Glasul 1 merge după trohos, nu după diapason: de aceea martiriile lui diferă de ale glasului 4, deși scara e aceeași. Monocordul din figurină arată împărțirea coardei care dă rapoartele intervalelor.",
    howToRead: [
      "Pentacordul: πα βου γα δι Πα — patru intervale mărginite de cinci sunete.",
      "Intervalele: mare (12), mic (9), minim (7), mare (12).",
      "Roata se învârte: după Πα urmează din nou același tipar, o octavă mai sus.",
      "Glasurile principale stau în tetracordul acut al roții, plagalii în cel grav.",
    ],
    rules: ["TM-I-TH-66-1 (PDF 44-45, §66)", "TM-I-TH-74-1 (PDF 49-50, §74-76)",
      "TM-121-126 (PDF 147, §299)", "TM-121-177 (PDF 159-160, §320)"],
    variantIds: ["glas1-argos", "glas1-gorgon"],
    schema: "trohos",
  },
  {
    id: "martirii-tabel",
    title: "Tabelul martiriilor",
    greek: "Μαρτυρίαι",
    image: martiriiTabel, pdfPage: "65", printedPage: "49", paragraph: "§111",
    explanation: "Toate martiriile se nasc din patru martirii arhetipale — δι, πα, βου, γα — câte una pentru fiecare melos inițial. Tabelul le așază pe rânduri: arhetipale, prime, a cincea spre acut, a opta, a douăsprezecea, a patra spre grav, a opta spre grav. Martiria are loc de cheie: din ea cunoști sunetul de început și determini toate sunetele următoare.",
    howToRead: [
      "Cele patru coloane sunt cele patru rădăcini: γα, βου, πα, δι.",
      "Rândurile urcă spre acut (a cincea, a opta, a douăsprezecea) și coboară spre grav.",
      "Martiria se pune la început, adesea în mijloc și uneori la sfârșit.",
      "Cea de mijloc e verificare: dacă sunetul calculat coincide cu martiria, ai cântat drept.",
    ],
    rules: ["TM-I-IB-101-1/2 (PDF 61, §101)", "TM-I-IB-102-1 (PDF 61, §102)",
      "TM-I-IB-103-1 (PDF 62, §103)", "TM-I-IB-104-1/2 (PDF 62, §104)",
      "TM-I-IB-111-4 (PDF 65, §111)"],
    variantIds: [],
  },
  {
    id: "martirii-registre",
    title: "Martiriile pe registre: ipatoeid, mesoeid, netoeid",
    greek: "Ὑπατοειδής · Μεσοειδής · Νητοειδής",
    image: martiriiRegistre, pdfPage: "66", printedPage: "50", paragraph: "§111",
    explanation: "Același sunet își schimbă martiria după registrul în care cântă melodia: jos (ipatoeid, locul sunetelor grave), la mijloc (mesoeid) sau sus (netoeid, locul sunetelor acute). Tabelul vertical așază martiriile de la Ζω la Ζω, ca să vezi dintr-o privire ce semn cere fiecare registru.",
    howToRead: [
      "Jos: melodiile ipatoeide; mijloc: mesoeide; sus: netoeide.",
      "Urmărește un sunet (de pildă πα) pe verticală: semnul se schimbă cu registrul.",
      "Unele celule sunt goale — nu orice registru folosește orice martirie.",
    ],
    rules: ["TM-I-IB-111-1/2/3 (PDF 64-65, §111)", "TM-I-IB-111-5 (PDF 66, §111)"],
    variantIds: [],
  },
  {
    id: "scara-cromatica",
    title: "Scările cromatice",
    greek: "Γένος χρωματικόν",
    image: scaraCromatica, pdfPage: "122", printedPage: "106", paragraph: "§§244–245",
    explanation: "Genul cromatic colorează scara cu hemitonuri (jumătăți de ton) prin diesis și yfesis. Tetracordul cromatic merge, spre acut: hemiton, hemiton, trihemiton (un ton și jumătate) — saltul mare din mijloc e semnul auzibil al glasului 2 și al plagalului 2. Cartea dă două scări integral cromatice (A și B) și două mixte.",
    howToRead: [
      "Liniile orizontale sunt scările; semnele mici de pe trepte sunt diesis/yfesis.",
      "Caută saltul mare (trihemitonul): el dă culoarea cromatică.",
      "Scara A merge prin tricorduri conjuncte; scara B prin tetracorduri egale.",
      "Aceleași nume de sunete, intervale diferite între A și B.",
    ],
    rules: ["TM-121-001/002 (PDF 121, §§242–244)", "TM-121-004 (PDF 121, §243)",
      "TM-121-005/007 (PDF 121-122, §§244–245)", "TM-328-01 (PDF 163, §328)",
      "TM-356-01 (PDF 176, §356)"],
    variantIds: ["glas2-soft", "plagal2-nenano", "plagal2-mixt"],
    schema: "chromatic",
  },
  {
    id: "scara-enarmonica",
    title: "Scările enarmonice",
    greek: "Γένος ἐναρμόνιον",
    image: scaraEnarmonica, pdfPage: "131", printedPage: "115", paragraph: "§§260–262",
    explanation: "Genul enarmonic folosește sferturi de ton (tetartemoria): intervale atât de mici încât βου–γα și κε–ζω abia se mișcă. Scara glasului 3 are cinci tonuri mari și două sferturi de ton; melosul începe de la γα și cere consonanță cu γα sau cu yfesis-ul lui ζω. De aceea glasul 3 și Varys sună „îngust” și luminos.",
    howToRead: [
      "Treapta aproape nemișcată (sfertul de ton) e semnul enarmonicului.",
      "În loc de tetrafonie (cvartă) se lucrează prin trifonie (terță): νη πα γα / γα δι κε.",
      "La glasul 3, βου cu diesis urcă spre κε; βου natural coboară spre πα.",
    ],
    rules: ["TM-121-031 (PDF 129, §257)", "TM-121-037 (PDF 130, §260)",
      "TM-121-038/039 (PDF 130-131, §§261–262)", "TM-335-02 (PDF 167, §335)"],
    variantIds: ["glas3-nana", "varys-enarmonic"],
    schema: "enharmonic",
  },
  {
    id: "glasuri-pentacord",
    title: "Cele opt glasuri din pentacord",
    greek: "Οἱ ὀκτὼ ἦχοι",
    image: glasuriPentacord, pdfPage: "146", printedPage: "130", paragraph: "§298",
    explanation: "Cele patru glasuri principale se alcătuiesc din cei patru toni ai pentacordului — mare 12, mic 9, minim 7, mare 12. Glasul I cuprinde un ton mare, glasul II mare+mic, glasul III mare+mic+minim, glasul IV toate patru. Privind tonii de la acut la grav se nasc plagalii. Fiecare glas are șapte intervale și opt sunete.",
    howToRead: [
      "Pentacordul: 12 – 9 – 7 – 12 (mare, mic, minim, mare).",
      "Glasul I = primul ton; II = primele două; III = primele trei; IV = toate.",
      "Plagalii sunt aceeași privire, de sus în jos.",
      "Un glas nu se încheie cu o singură scară: adesea cere multe scări.",
    ],
    rules: ["TM-121-118..122 (PDF 146-147, §298)", "TM-121-125 (PDF 147, §299)",
      "TM-121-112 (PDF 145, §295)", "TM-121-148 (PDF 150-151, §305)"],
    variantIds: [],
    schema: "trohos",
  },
  {
    id: "martirii-fthore-diatonice",
    title: "Martiriile și fthorele diatonice: trohos vs diapason",
    greek: "Αἱ φθοραὶ τοῦ Διατονικοῦ Γένους",
    image: martiriiFthore, pdfPage: "162", printedPage: "146", paragraph: "§325",
    explanation: "Tabelul de referință al cărții: martiriile după trohos față în față cu cele după diapason, plus fthorele genului diatonic. Cele două sisteme nu se amestecă: același sunet poate avea două grafeme legitime, după sistem. Glasul 4, plagalul 1 și plagalul 4 folosesc martiriile diapasonului; glasul 1, pe ale trohosului.",
    howToRead: [
      "Coloanele opun cele două sisteme: κατὰ τὸν Τροχόν și κατὰ τὸ Διαπασῶν.",
      "Numerele 7, 9, 12 sunt intervalele: minim, mic, mare.",
      "Fthora pusă pe un ton îl face să-și lase sunetul și să sune ce arată ea.",
    ],
    rules: ["TM-325-01/02 (PDF 162, §325)", "TM-344-04 (PDF 171, §344)",
      "TM-351-04 (PDF 174, §351)", "TM-372-02 (PDF 182, §372)"],
    variantIds: ["glas4-legetos", "glas4-agia", "glas4-pa", "plagal1", "plagal4"],
  },
  {
    id: "isonuri-glasuri",
    title: "Isonurile și martiriile celor opt glasuri",
    greek: "Πίναξ τῶν ὀκτὼ ἤχων",
    image: isonuriGlasuri, pdfPage: "184", printedPage: "168", paragraph: "§376",
    explanation: "Tabelul care leagă totul: baza (isonul) fiecărui glas, martiria care îl arată înaintea melodiei și martiriile sunetelor din mijlocul ei. κε — glasul 1; δι — glasul 2; γα — glasul 3; βου — glasul 4; πα — plagalii 1 și 2; νη — plagalul 4; ζω — Varys. Șapte sunete nu pot da opt isonuri, de aceea πα e ison comun plagalilor 1 și 2.",
    howToRead: [
      "Citește pe rânduri: glas, ison, martirie inițială.",
      "Ordinea e păstrată de la acut spre grav, ca în trohos.",
      "Plagalul 2 nu are rând separat: împarte isonul πα cu plagalul 1.",
    ],
    rules: ["TM-376-01/04 (PDF 183-184, §376)", "TM-376-02 (PDF 184, §376)",
      "TM-376-03 (PDF 184, §376)"],
    variantIds: ["plagal1", "plagal1-mixt", "plagal4"],
    schema: "isons",
  },
  {
    id: "apihima-parallage",
    title: "Apihima și parallagea",
    greek: "Ἀπήχημα · Παραλλαγή",
    image: apihimaParallage, pdfPage: "153", printedPage: "137", paragraph: "§§307–309",
    explanation: "Apihima e intonația de pregătire a glasului: o frază scurtă care așază vocea pe ison și arată scara, înainte de melodie. Sunt zece apihime pentru opt glasuri, pentru că glasul IV (legetos) și plagalul II au câte două. Parallagea e solfegiul cu silabele πα βου γα δι…: înainte de ea privești martiria, din ea deduci sunetul de pornire.",
    howToRead: [
      "Apihima pregătește glasul; versul premergător o poate înlocui.",
      "Forma veche, melodia după tradiție și forma monosilabică stau una sub alta.",
      "Parallagea numește fiecare sunet cu silaba lui, ca să verifici intervalele.",
    ],
    rules: ["TM-121-152/153/154 (PDF 151-152, §307)", "TM-121-169 (PDF 157-158, §317)",
      "TM-121-161 (PDF 153, §309)", "TM-121-024 (PDF 127, §254)"],
    variantIds: [],
  },
  {
    id: "chironomie",
    title: "Chironomia — mâna care cântă",
    greek: "Χειρονομία",
    image: chironomie, pdfPage: "107", printedPage: "91", paragraph: "§§208–209",
    explanation: "Chironomia era mișcarea mâinii care arăta ideea melodiei și timpul cheltuit în ea, după canoanele ritmicii. Psaltul care o știa bine deosebea caracterele cantității și calității din care se scria toată melodia și cânta cu armonie, ritm și ordine. Azi folosește la etimologia semnelor care și-au luat numele de la mișcările mâinii.",
    howToRead: [
      "Mâna desena melodia în aer: urcări, coborâri, opriri, întoarceri.",
      "Multe ipostasuri vechi (paraklitiki, tromikon, kylisma…) sunt nume de gesturi.",
      "Cine vrea să înțeleagă melodiile vechi o face prin parallage.",
    ],
    rules: ["TM-208 (PDF 107, §208)", "TM-201-105 (PDF 211, §436)"],
    variantIds: [],
  },
  {
    id: "sinteza-grupuri",
    title: "Sinteza: cum cresc grupurile de neume",
    greek: "Σύνθεσις",
    image: sintezaGrupuri, pdfPage: "31", printedPage: "15", paragraph: "§42",
    explanation: "Tabelul pur grafic al sintezei: rânduri de grupuri neumate care arată cum se mărește o teză adăugând semne — de la ison și oligon la compusele cu kentima, hipsili și kentemata. E harta paletei din editor: cele 78 de semne simple și compuse se nasc prin această creștere treptată.",
    howToRead: [
      "Urmărește un rând de la stânga la dreapta: grupul crește semn cu semn.",
      "Fiecare adăugare schimbă intervalul sau timpul, nu doar desenul.",
      "Compară cu paleta Kratima: simple, oligon compus, petasti compus, kentemata compuse.",
    ],
    rules: ["TM-I-E-42 (PDF 30-31, §42)"],
    variantIds: [],
  },
];

export function figurineById(id: string): Figurine {
  return FIGURINES.find((f) => f.id === id) ?? FIGURINES[0]!;
}
