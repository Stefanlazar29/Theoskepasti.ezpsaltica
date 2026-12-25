// Host-capable handlers: PDF page rendering with pdftoppm (poppler).
// Action code imports only the contract descriptors via "@space/privileged".
import { definePrivilegedContracts, definePrivilegedHandlers, z } from "@hatch/space-sdk";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export const pdfContracts = definePrivilegedContracts({
  pdfToImages: {
    request: z.object({
      dataBase64: z.string().min(100),
      maxPages: z.number().int().min(1).max(6).default(4),
      startPage: z.number().int().min(1).max(5000).default(1),
    }),
    response: z.object({
      pages: z.array(z.object({ dataBase64: z.string(), page: z.number() })),
      pageCount: z.number(),
    }),
    capabilities: ["process", "filesystem-temp"],
    timeoutMs: 120000,
  },
  // Poarta de încărcare: câte pagini are PDF-ul și un eșantion de text
  // de pe primele pagini, ca algoritmul de intrare să clasifice
  // fișierul (partitură / teorie / tabel) înainte de rutare.
  pdfInfo: {
    request: z.object({
      dataBase64: z.string().min(100),
    }),
    response: z.object({
      pageCount: z.number(),
      title: z.string(),
      textSample: z.string(),
    }),
    capabilities: ["process", "filesystem-temp"],
    timeoutMs: 60000,
  },
});

export const pdfHandlers = definePrivilegedHandlers(pdfContracts, {
  async pdfToImages(args) {
    const dir = await mkdtemp(join(tmpdir(), "psaltic-pdf-"));
    try {
      const pdfPath = join(dir, "input.pdf");
      await writeFile(pdfPath, Buffer.from(args.dataBase64, "base64"));
      let pageCount = 0;
      try {
        const { stdout } = await execFileAsync("pdfinfo", [pdfPath], { timeout: 30000 });
        const match = stdout.match(/^Pages:\s+(\d+)/m);
        pageCount = match?.[1] ? Number(match[1]) : 0;
      } catch {
        pageCount = 0;
      }
      const first = args.startPage ?? 1;
      await execFileAsync(
        "pdftoppm",
        ["-png", "-r", "150", "-f", String(first), "-l",
          String(first + args.maxPages - 1), pdfPath, join(dir, "page")],
        { timeout: 90000 },
      );
      const files = (await readdir(dir)).filter((f) => f.startsWith("page") && f.endsWith(".png")).sort();
      const pages = [];
      for (const [index, file] of files.entries()) {
        const bytes = await readFile(join(dir, file));
        pages.push({
          dataBase64: bytes.toString("base64"),
          page: (args.startPage ?? 1) + index,
        });
      }
      if (pages.length === 0) {
        throw new Error("PDF-ul nu a putut fi randat în imagini.");
      }
      return { pages, pageCount: pageCount || pages.length };
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  },

  async pdfInfo(args) {
    const dir = await mkdtemp(join(tmpdir(), "psaltic-pdfinfo-"));
    try {
      const pdfPath = join(dir, "input.pdf");
      await writeFile(pdfPath, Buffer.from(args.dataBase64, "base64"));
      let pageCount = 0;
      let title = "";
      try {
        const { stdout } = await execFileAsync("pdfinfo", [pdfPath], { timeout: 30000 });
        const pagesMatch = stdout.match(/^Pages:\s+(\d+)/m);
        pageCount = pagesMatch?.[1] ? Number(pagesMatch[1]) : 0;
        const titleMatch = stdout.match(/^Title:\s+(.+)$/m);
        title = titleMatch?.[1]?.trim() ?? "";
      } catch {
        pageCount = 0;
      }
      let textSample = "";
      try {
        const { stdout } = await execFileAsync(
          "pdftotext", ["-f", "1", "-l", "3", pdfPath, "-"],
          { timeout: 30000, maxBuffer: 1024 * 1024 },
        );
        textSample = stdout.replace(/\s+/g, " ").trim().slice(0, 2000);
      } catch {
        textSample = "";
      }
      return { pageCount, title, textSample };
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  },
});
