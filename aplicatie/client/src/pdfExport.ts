// Export PDF funcțional, randat din partitura curentă: fiecare pagină
// deja paginată ca în Neanes (rânduri după lățimea reală a glifelor,
// justify cu plafon, spațiere strânsă sub 0 mm) se desenează pe canvas
// cu fontul Neanes încărcat în pagină, la 200 dpi, și se împachetează
// într-un PDF descărcabil (imagini JPEG, fără dependențe noi). Foaia e
// curată: fără căsuțe, fără selecție, fără stegulețe — ca la tipărire.
import {
  BARLINE_GLYPH, GLYPH, GLYPH_ADVANCE_EM, ISON_GLYPH, MARTYRIA_GLYPH,
  isBarlineAbove,
  MODIFIER_GLYPH, SYMBOL_GLYPH, accidentalGlyph, canonicalNoteName,
  elementWidthEm, fthoraGlyph, gorgonGlyph, isKnownNoteName,
  lineWidthEm, measureNumberGlyph, measureNumberText,
  martyriaPlacement, pageDimensionsMm, signPlacement, TEMPO_ADVANCE_EM,
  tempoGlyph,
  timeGlyph, vocalGlyph,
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
  // Reglajul fin de pe Planșa Diez, în PDF identic cu ecranul:
  // o treaptă = 0,03em vertical, pe fiecare parte în parte.
  const dy = (steps: number | undefined) => (steps ?? 0) * 0.03 * emPx;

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
          const glyph = isKnownNoteName(el.note)
            ? MARTYRIA_GLYPH[canonicalNoteName(el.note) ?? "Pa"]
            : undefined;
          ctx.fillStyle = RUBRIC;
          ctx.font = greekFont(mm(5.2), "bold");
          const label = el.content ?? "";
          const labelW = ctx.measureText(label).width;
          const startX = centerX - (labelW + emPx * 1.2) / 2;
          if (glyph) {
            const root = el.rootSign
              ? MARTYRIA_ROOT_GLYPH[normalizeRootSignName(el.rootSign) ?? "Alpha"]
              : glyph.root;
            const place = martyriaPlacement(el.note, root, el.fthora, el.tempo);
            const noteX = startX + emPx * place.leftReserveEm;
            const baseDy = dy(el.offsets?.base);
            drawGlyph(glyph.note, noteX, baseline + baseDy, RUBRIC);
            if (root) {
              drawGlyph(root, noteX + emPx * place.root.xEm,
                baseline + baseDy + dy(el.offsets?.root)
                  + emPx * place.root.yEm, RUBRIC);
            }
            if (el.fthora && place.fthora) {
              drawGlyph(fthoraGlyph(el.fthora),
                noteX + emPx * place.fthora.xEm,
                baseline + baseDy + dy(el.offsets?.fthora)
                  + emPx * place.fthora.yEm, RUBRIC);
            }
          } else if (el.note) {
            // Valoare brută necunoscută: se tipărește ca atare.
            ctx.fillStyle = RUBRIC;
            ctx.font = `bold ${Math.round(emPx * 0.42)}px Georgia, serif`;
            ctx.textAlign = "left";
            ctx.fillText(el.note, startX, baseline);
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
      // rândurile pline, cu plafon +1,4 mm; ultimul rând natural.
      const justifyLine = setup.justify && !line.paragraphEnd
        && line.cells.length >= 4;
      const { lineEm, emMm } = lineWidthEm(setup);
      const cellsEm = line.cells.reduce(
        (sum, cell) => sum + elementWidthEm(cell.el), 0);
      const gaps = Math.max(1, line.cells.length - 1);
      const stretchMm = justifyLine
        ? ((lineEm - cellsEm) * emMm) / gaps - setup.neumeGapMm : 0;
      const gapMm = justifyLine
        ? setup.neumeGapMm + Math.max(-0.3, Math.min(1.4, stretchMm))
        : setup.neumeGapMm;
      let x = columnX;
      for (const { el } of line.cells) {
        const cellW = elementWidthEm(el) * emPx;
        if (el.type === "note") {
          // Aceleași ancore ca pe ecran: fiecare parte a grupului pe
          // componenta purtătoare, vareia sus-stânga cu loc rezervat,
          // heteron sub grup, fthora lângă grup fără acoperire.
          const place = signPlacement(el);
          const glyphX = x + emPx * (place.leftReserveEm + 0.03);
          const at = (
            offset: { xEm: number; yEm: number } | undefined,
            glyph: string, color: string, steps?: number,
          ) => {
            if (offset && glyph) {
              drawGlyph(glyph, glyphX + emPx * offset.xEm,
                baseline + dy(steps) + emPx * offset.yEm, color);
            }
          };
          if (el.vareia) {
            drawGlyph(MODIFIER_GLYPH.vareia,
              glyphX + emPx * place.vareiaXEm,
              baseline + dy(el.offsets?.vareia), INK);
          }
          drawGlyph(GLYPH[el.q ?? ""] ?? "?", glyphX,
            baseline + dy(el.offsets?.base), INK);
          if (el.ison) at(place.ison, ISON_GLYPH[el.ison] ?? "", RUBRIC, el.offsets?.ison);
          if (el.gorgon) at(place.gorgon, gorgonGlyph(el.gorgon), RUBRIC, el.offsets?.gorgon);
          if (el.time) at(place.time, timeGlyph(el.time), RUBRIC, el.offsets?.time);
          if (el.accidental) {
            at(place.accidental, accidentalGlyph(el.accidental), RUBRIC,
              el.offsets?.accidental);
          }
          if (el.fthora) at(place.fthora, fthoraGlyph(el.fthora), RUBRIC, el.offsets?.fthora);
          // Semnele secundare/terțiare, aceleași ancore ca pe ecran.
          if (el.secondaryGorgon) {
            at(place.secondaryGorgon, gorgonGlyph(el.secondaryGorgon),
              RUBRIC, el.offsets?.secondaryGorgon);
          }
          if (el.secondaryFthora) {
            at(place.secondaryFthora, fthoraGlyph(el.secondaryFthora),
              RUBRIC, el.offsets?.secondaryFthora);
          }
          if (el.tertiaryFthora) {
            at(place.tertiaryFthora, fthoraGlyph(el.tertiaryFthora),
              RUBRIC, el.offsets?.tertiaryFthora);
          }
          if (el.secondaryAccidental) {
            at(place.secondaryAccidental,
              accidentalGlyph(el.secondaryAccidental),
              RUBRIC, el.offsets?.secondaryAccidental);
          }
          if (el.tertiaryAccidental) {
            at(place.tertiaryAccidental,
              accidentalGlyph(el.tertiaryAccidental),
              RUBRIC, el.offsets?.tertiaryAccidental);
          }
          const vocal = vocalGlyph(el.vocal);
          if (vocal) {
            at(place.vocal, vocal,
              el.vocal?.startsWith("Heteron") ? RUBRIC : INK,
              el.offsets?.vocal);
          }
          if (el.measureNumber) {
            const anchor = place.measure ?? { xEm: 0.17, yEm: -0.1 };
            const mx = glyphX + emPx * (anchor.xEm
              + (el.measureNumberOffsetX ?? 0));
            const my = baseline + emPx * (anchor.yEm
              + (el.measureNumberOffsetY ?? 0));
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
          if (el.breath) {
            drawGlyph(MODIFIER_GLYPH.breath,
              glyphX + emPx * place.breathXEm,
              baseline + dy(el.offsets?.breath), INK);
          }
          if (el.stavros) {
            drawGlyph(MODIFIER_GLYPH.stavros,
              glyphX + emPx * place.stavrosXEm,
              baseline + dy(el.offsets?.stavros), INK);
          }
          const lyric = el.lyrics
            ? el.lyrics + (el.hyphen ? "-" : "")
            : el.melisma ? "‾" : "";
          if (lyric) {
            ctx.fillStyle = INK;
            ctx.font = greekFont(lyricsPx);
            ctx.textAlign = "center";
            ctx.fillText(lyric, x + cellW / 2, baseline + emPx * 0.3 + lyricsPx);
          }
        } else if (el.type === "martyria") {
          const glyph = isKnownNoteName(el.note)
            ? MARTYRIA_GLYPH[canonicalNoteName(el.note) ?? "Pa"]
            : undefined;
          // Tempo lateral din fișier, în stânga martiriei.
          let attachedW = 0;
          const martyriaBaseDy = dy(el.offsets?.base);
          if (el.tempoLeft && tempoGlyph(el.tempoLeft)) {
            drawGlyph(tempoGlyph(el.tempoLeft), x + emPx * 0.04,
              baseline + martyriaBaseDy + dy(el.offsets?.tempo), RUBRIC);
            attachedW += emPx
              * ((TEMPO_ADVANCE_EM[el.tempoLeft] ?? 0.74) + 0.06);
          }
          // Neuma atașată martiriei aliniate la dreapta, în stânga ei.
          if (el.martyriaNeume) {
            const attachedGlyph = GLYPH[el.martyriaNeume];
            if (attachedGlyph) {
              drawGlyph(attachedGlyph, x + attachedW + emPx * 0.04,
                baseline, INK);
            } else {
              ctx.fillStyle = INK;
              ctx.font = `bold ${Math.round(emPx * 0.36)}px Georgia, serif`;
              ctx.textAlign = "left";
              ctx.fillText(el.martyriaNeume,
                x + attachedW + emPx * 0.04, baseline);
            }
            attachedW += emPx
              * ((GLYPH_ADVANCE_EM[el.martyriaNeume] ?? 1.3) + 0.1);
          }
          if (glyph) {
            const root = el.rootSign
              ? MARTYRIA_ROOT_GLYPH[normalizeRootSignName(el.rootSign) ?? "Alpha"]
              : glyph.root;
            const place = martyriaPlacement(el.note, root, el.fthora, el.tempo);
            const glyphX = el.alignRight && !el.martyriaNeume
              ? x + cellW - emPx
                * (place.advanceEm + place.rightReserveEm + 0.04)
              : x + attachedW + emPx * (place.leftReserveEm + 0.04);
            drawGlyph(glyph.note, glyphX, baseline + martyriaBaseDy, RUBRIC);
            if (root) {
              drawGlyph(root, glyphX + emPx * place.root.xEm,
                baseline + martyriaBaseDy + dy(el.offsets?.root)
                  + emPx * place.root.yEm, RUBRIC);
            }
            if (el.fthora && place.fthora) {
              drawGlyph(fthoraGlyph(el.fthora),
                glyphX + emPx * place.fthora.xEm,
                baseline + martyriaBaseDy + dy(el.offsets?.fthora)
                  + emPx * place.fthora.yEm, RUBRIC);
            }
            if (el.tempo && place.tempo) {
              drawGlyph(tempoGlyph(el.tempo),
                glyphX + emPx * place.tempo.xEm,
                baseline + martyriaBaseDy + dy(el.offsets?.tempo)
                  + emPx * place.tempo.yEm, RUBRIC);
            }
            if (el.tempoRight && tempoGlyph(el.tempoRight)) {
              drawGlyph(tempoGlyph(el.tempoRight),
                glyphX + emPx * (place.advanceEm + 0.06),
                baseline + martyriaBaseDy + dy(el.offsets?.tempo), RUBRIC);
            }
          } else if (el.note) {
            ctx.fillStyle = RUBRIC;
            ctx.font = `bold ${Math.round(emPx * 0.42)}px Georgia, serif`;
            ctx.textAlign = "left";
            ctx.fillText(el.note, x + attachedW + emPx * 0.04, baseline);
          }
        } else if (el.type === "barline") {
          // Aceeași glifă ca în partitură: scurtă = scurtă din font;
          // deasupra = avans zero, originea în centrul căsuței.
          drawGlyph(BARLINE_GLYPH[el.content ?? "single"] ?? BARLINE_GLYPH.single ?? "",
            isBarlineAbove(el.content)
              ? x + cellW / 2
              : x + cellW / 2 - emPx * 0.1, baseline, INK);
        } else if (el.type === "symbol") {
          drawGlyph(SYMBOL_GLYPH[el.content ?? ""]?.glyph ?? "?",
            x + emPx * 0.06, baseline + dy(el.offsets?.base), RUBRIC);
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
