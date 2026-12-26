// Export PDF funcțional, randat din partitura curentă: fiecare pagină
// deja paginată ca în Neanes (rânduri după lățimea reală a glifelor,
// justify cu plafon, spațiere strânsă sub 0 mm) se desenează pe canvas
// cu fontul Neanes încărcat în pagină, la 200 dpi, și se împachetează
// într-un PDF descărcabil (imagini JPEG, fără dependențe noi). Foaia e
// curată: fără căsuțe, fără selecție, fără stegulețe — ca la tipărire.
import {
  BARLINE_GLYPH, GLYPH, ISON_GLYPH, MARTYRIA_GLYPH, MODIFIER_GLYPH,
  SYMBOL_GLYPH, accidentalGlyph, elementWidthEm, fthoraGlyph,
  gorgonGlyph, lineWidthEm, measureNumberGlyph, measureNumberText,
  pageDimensionsMm, signPlacement, timeGlyph,
  vocalGlyph,
  type PageSetup, type ScoreElement,
} from "./neumes";
import { MARTYRIA_ROOT_GLYPH, normalizeRootSignName } from "./modes";

export type PdfLine = {
  cells: Array<{ el: ScoreElement; index: number }>;
  paragraphEnd: boolean;
  header: boolean;
};

const RUBRIC = "#c1272d";
const INK = "#141414";

async function pageJpeg(
  pageLines: PdfLine[], pageIndex: number, pageCount: number,
  setup: PageSetup, title: string, author: string, mode: string,
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const dims = pageDimensionsMm(setup);
  const pxPerMm = 200 / 25.4;
  const width = Math.round(dims.width * pxPerMm);
  const height = Math.round(dims.height * pxPerMm);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponibil pentru PDF.");
  ctx.fillStyle = "#fdfcf8";
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = "alphabetic";

  const mm = (value: number) => value * pxPerMm;
  // Em-ul de neumă pe pagină, aceeași formulă ca randarea pe ecran.
  const emPx = mm(setup.neumeSize * 1.15 / 760 * dims.width);
  const lyricsPx = mm(setup.lyricsSize * 1.35 / 760 * dims.width);
  const neumeFont = `${emPx}px Neanes, serif`;
  const greekFont = (px: number, weight = "") =>
    `${weight} ${px}px "GFS Didot", Georgia, serif`.trim();

  let y = mm(setup.marginTop);
  const left = mm(setup.marginLeft);
  const contentW = width - mm(setup.marginLeft + setup.marginRight);
  const centerX = width / 2;

  if (!setup.cleanSheet && setup.headerText) {
    ctx.fillStyle = "#737373";
    ctx.font = `${mm(3.2)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(setup.headerText.toUpperCase(), centerX, y + mm(3.2));
    y += mm(8);
  }
  if (pageIndex === 0) {
    ctx.fillStyle = INK;
    ctx.font = greekFont(mm(7), "bold");
    ctx.textAlign = "center";
    ctx.fillText(title.toUpperCase(), centerX, y + mm(7), contentW);
    y += mm(9);
    if (!setup.cleanSheet && (author.trim() || mode.trim())) {
      ctx.font = greekFont(mm(4.4), "italic");
      ctx.fillText([author.trim(), mode.trim()].filter(Boolean).join("  ·  "),
        centerX, y + mm(4.4), contentW);
      y += mm(7);
    } else {
      y += mm(2);
    }
  }

  const columns = Math.max(1, setup.columns);
  const columnW = (contentW - mm(setup.columnGap) * (columns - 1)) / columns;
  const perColumn = Math.max(1, Math.ceil(pageLines.length / columns));
  const lineH = mm(setup.lineHeight);

  const drawGlyph = (
    glyph: string, x: number, baseline: number, color: string,
  ) => {
    if (!glyph) return;
    ctx.fillStyle = color;
    ctx.font = neumeFont;
    ctx.textAlign = "left";
    ctx.fillText(glyph, x, baseline);
  };

  for (let c = 0; c < columns; c += 1) {
    const columnLines = pageLines.slice(c * perColumn, (c + 1) * perColumn);
    const columnX = left + c * (columnW + mm(setup.columnGap));
    columnLines.forEach((line, lineIndex) => {
      const lineTop = y + lineIndex * lineH;
      // Linia de bază a neumelor: loc deasupra pentru gorgon/fthora/
      // ison, silaba dedesubt, ca în căsuța de pe ecran.
      const baseline = lineTop + emPx * 1.45;
      if (line.header) {
        const el = line.cells[0]?.el;
        if (!el) return;
        ctx.textAlign = "center";
        if (el.type === "modekey") {
          const glyph = MARTYRIA_GLYPH[el.note ?? "Pa"] ?? MARTYRIA_GLYPH.Pa;
          ctx.fillStyle = RUBRIC;
          ctx.font = greekFont(mm(5.2), "bold");
          const label = el.content ?? "";
          const labelW = ctx.measureText(label).width;
          const startX = centerX - (labelW + emPx * 1.2) / 2;
          if (glyph) {
            drawGlyph(glyph.note, startX, baseline, RUBRIC);
            const root = el.rootSign
              ? MARTYRIA_ROOT_GLYPH[normalizeRootSignName(el.rootSign) ?? "Alpha"]
              : glyph.root;
            if (root) drawGlyph(root, startX + emPx * 0.35, baseline, RUBRIC);
            if (el.fthora) {
              drawGlyph(fthoraGlyph(el.fthora), startX + emPx * 0.25, baseline, RUBRIC);
            }
          }
          ctx.fillStyle = RUBRIC;
          ctx.font = greekFont(mm(5.2), "bold");
          ctx.textAlign = "left";
          ctx.fillText(label, startX + emPx * 1.2, baseline);
        } else {
          ctx.fillStyle = INK;
          ctx.font = greekFont(mm(4.8), "bold");
          ctx.fillText(el.content ?? "", centerX, baseline, contentW);
        }
        return;
      }
      // Justify ca pe ecran: spațiul dintre căsuțe crește egal pe
      // rândurile pline, cu plafon +2,4 mm; ultimul rând natural.
      const justifyLine = setup.justify && !line.paragraphEnd
        && line.cells.length >= 4;
      const { lineEm, emMm } = lineWidthEm(setup);
      const cellsEm = line.cells.reduce(
        (sum, cell) => sum + Math.max(0.5, elementWidthEm(cell.el) - 0.05), 0);
      const gaps = Math.max(1, line.cells.length - 1);
      const stretchMm = justifyLine
        ? ((lineEm - cellsEm) * emMm) / gaps - setup.neumeGapMm : 0;
      const gapMm = justifyLine
        ? setup.neumeGapMm + Math.max(-0.3, Math.min(2.4, stretchMm))
        : setup.neumeGapMm;
      let x = columnX;
      for (const { el } of line.cells) {
        const cellW = Math.max(0.5, elementWidthEm(el) - 0.05) * emPx;
        const glyphX = x + Math.max(0, (cellW - emPx * 1.05) / 2);
        if (el.type === "note") {
          const place = signPlacement(el);
          const at = (percent: number) => glyphX + emPx * (percent / 100 - 0.5);
          if (el.vareia) drawGlyph(MODIFIER_GLYPH.vareia, glyphX - emPx * 0.32, baseline - emPx * 0.14, INK);
          drawGlyph(GLYPH[el.q ?? ""] ?? "?", glyphX, baseline, INK);
          if (el.ison) {
            drawGlyph(ISON_GLYPH[el.ison] ?? "", at(50),
              baseline - emPx * place.isonLiftEm, RUBRIC);
          }
          if (el.gorgon) drawGlyph(gorgonGlyph(el.gorgon), at(place.carrierX), baseline, RUBRIC);
          if (el.time) drawGlyph(timeGlyph(el.time), at(place.carrierX), baseline, RUBRIC);
          if (el.accidental) {
            drawGlyph(accidentalGlyph(el.accidental), at(place.accidentalX), baseline, RUBRIC);
          }
          if (el.fthora) drawGlyph(fthoraGlyph(el.fthora), at(place.fthoraX), baseline, RUBRIC);
          const vocal = vocalGlyph(el.vocal);
          if (vocal) {
            drawGlyph(vocal, at(place.vocalX), baseline,
              el.vocal?.startsWith("Heteron") ? RUBRIC : INK);
          }
          // Numărul de măsură, ca pe ecran: glifa 2–8 sus-stânga,
          // text pentru 9–12/brut, cu deplasarea Neanes (em).
          if (el.measureNumber) {
            const mx = at(14) + emPx * (el.measureNumberOffsetX ?? 0);
            const my = baseline + emPx * (el.measureNumberOffsetY ?? 0);
            const measureGlyph = measureNumberGlyph(el.measureNumber);
            if (measureGlyph) {
              drawGlyph(measureGlyph, mx, my, INK);
            } else {
              ctx.fillStyle = INK;
              ctx.font = `bold ${Math.round(emPx * 0.42)}px Georgia, serif`;
              ctx.textAlign = "center";
              ctx.fillText(measureNumberText(el.measureNumber), mx, my - emPx * 0.65);
            }
          }
          if (el.breath) drawGlyph(MODIFIER_GLYPH.breath, glyphX + emPx * 0.95, baseline, INK);
          if (el.stavros) drawGlyph(MODIFIER_GLYPH.stavros, glyphX + emPx * 0.95, baseline, INK);
          const lyric = el.lyrics
            ? el.lyrics + (el.hyphen ? "-" : "")
            : el.melisma ? "‾" : "";
          if (lyric) {
            ctx.fillStyle = INK;
            ctx.font = greekFont(lyricsPx);
            ctx.textAlign = "center";
            ctx.fillText(lyric, x + cellW / 2, baseline + emPx * 0.34 + lyricsPx);
          }
        } else if (el.type === "martyria") {
          const glyph = MARTYRIA_GLYPH[el.note ?? "Pa"] ?? MARTYRIA_GLYPH.Pa;
          if (glyph) {
            drawGlyph(glyph.note, glyphX, baseline, RUBRIC);
            const root = el.rootSign
              ? MARTYRIA_ROOT_GLYPH[normalizeRootSignName(el.rootSign) ?? "Alpha"]
              : glyph.root;
            if (root) drawGlyph(root, glyphX + emPx * 0.35, baseline, RUBRIC);
            if (el.fthora) drawGlyph(fthoraGlyph(el.fthora), glyphX + emPx * 0.25, baseline, RUBRIC);
          }
        } else if (el.type === "barline") {
          drawGlyph(BARLINE_GLYPH[el.content ?? "single"] ?? BARLINE_GLYPH.single ?? "",
            glyphX, baseline, INK);
        } else if (el.type === "symbol") {
          drawGlyph(SYMBOL_GLYPH[el.content ?? ""]?.glyph ?? "?", glyphX, baseline, RUBRIC);
        } else if (el.type === "dropcap") {
          ctx.fillStyle = RUBRIC;
          ctx.font = greekFont(emPx * 1.55, "bold");
          ctx.textAlign = "center";
          ctx.fillText(el.content ?? "", x + cellW / 2, baseline);
        }
        // pagebreak nu se tipărește.
        x += cellW + mm(gapMm);
      }
    });
  }

  const footerY = height - mm(setup.marginBottom) + mm(5);
  ctx.fillStyle = "#737373";
  ctx.font = `${mm(3.4)}px system-ui, sans-serif`;
  if (setup.cleanSheet) {
    if (setup.showPageNumbers) {
      ctx.textAlign = "center";
      ctx.fillText(String(pageIndex + 1), centerX, footerY);
    }
  } else {
    if (setup.footerText) {
      ctx.textAlign = "left";
      ctx.fillText(setup.footerText, left, footerY);
    }
    if (setup.showPageNumbers) {
      ctx.textAlign = "right";
      ctx.fillText(`${pageIndex + 1} / ${pageCount}`, width - mm(setup.marginRight), footerY);
    }
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) throw new Error("Nu am putut randa pagina pentru PDF.");
  return {
    bytes: new Uint8Array(await blob.arrayBuffer()), width, height,
  };
}

// PDF minimal, valid: câte o imagine JPEG pe pagină, MediaBox în puncte
// după formatul din setările fișierului.
export async function scoreToPdf(
  pages: PdfLine[][], setup: PageSetup,
  title: string, author: string, mode: string,
): Promise<Blob> {
  if (document.fonts?.ready) {
    await document.fonts.load(`${setup.neumeSize}px Neanes`).catch(() => undefined);
    await document.fonts.ready;
  }
  const dims = pageDimensionsMm(setup);
  const pageWPt = dims.width * 72 / 25.4;
  const pageHPt = dims.height * 72 / 25.4;
  const images = [];
  for (let i = 0; i < pages.length; i += 1) {
    images.push(await pageJpeg(pages[i] ?? [], i, pages.length, setup, title, author, mode));
  }
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (data: Uint8Array | string) => {
    const bytes = typeof data === "string" ? encoder.encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, body: string) => {
    offsets[id] = length;
    push(`${id} 0 obj\n${body}\nendobj\n`);
  };
  push("%PDF-1.4\n");
  const pageIds = images.map((_, i) => 3 + i * 3);
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${images.length} >>`);
  images.forEach((image, i) => {
    const pageId = 3 + i * 3;
    const contentId = pageId + 1;
    const imageId = pageId + 2;
    object(pageId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWPt.toFixed(2)} ${pageHPt.toFixed(2)}] `
      + `/Resources << /XObject << /Im${i} ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`);
    const stream = `q ${pageWPt.toFixed(2)} 0 0 ${pageHPt.toFixed(2)} 0 0 cm /Im${i} Do Q`;
    object(contentId, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    offsets[imageId] = length;
    push(`${imageId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${image.width} `
      + `/Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 `
      + `/Filter /DCTDecode /Length ${image.bytes.length} >>\nstream\n`);
    push(image.bytes);
    push("\nendstream\nendobj\n");
  });
  const xrefAt = length;
  const count = 3 + images.length * 3;
  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id += 1) {
    push(`${String(offsets[id] ?? 0).padStart(10, "0")} 00000 n \n`);
  }
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`);
  return new Blob(chunks as BlobPart[], { type: "application/pdf" });
}
