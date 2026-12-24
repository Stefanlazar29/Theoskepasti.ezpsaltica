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
    }),
    response: z.object({
      pages: z.array(z.object({ dataBase64: z.string(), page: z.number() })),
      pageCount: z.number(),
    }),
    capabilities: ["process", "filesystem-temp"],
    timeoutMs: 120000,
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
      await execFileAsync(
        "pdftoppm",
        ["-png", "-r", "150", "-f", "1", "-l", String(args.maxPages), pdfPath, join(dir, "page")],
        { timeout: 90000 },
      );
      const files = (await readdir(dir)).filter((f) => f.startsWith("page") && f.endsWith(".png")).sort();
      const pages = [];
      for (const [index, file] of files.entries()) {
        const bytes = await readFile(join(dir, file));
        pages.push({ dataBase64: bytes.toString("base64"), page: index + 1 });
      }
      if (pages.length === 0) {
        throw new Error("PDF-ul nu a putut fi randat în imagini.");
      }
      return { pages, pageCount: pageCount || pages.length };
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  },
});
