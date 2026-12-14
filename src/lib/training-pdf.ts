import { PDFDocument } from "pdf-lib";

export type PdfDay = { label: string; activities: { name: string; context: string }[] };
type Row = { text: string; kind: "day" | "name" | "context" | "rest"; y: number };
const WIDTH = 595;
const HEIGHT = 842;
const MARGIN = 42;
const FILENAME = "cronograma-brauza.pdf";

/** Split even unbroken names, keeping every character within the paper margins. */
export function wrapPdfText(text: string, measure: (text: string) => number, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const char of text) {
    if (line && measure(line + char) > width) {
      const space = line.lastIndexOf(" ");
      if (space > 0) {
        lines.push(line.slice(0, space));
        line = line.slice(space + 1);
      } else {
        lines.push(line);
        line = "";
      }
    }
    line += char;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

export function layoutTrainingPdf(days: PdfDay[], measure: (text: string) => number): Row[][] {
  const pages: Row[][] = [[]];
  let y = 130;
  const add = (text: string, kind: Row["kind"], height: number) => {
    if (y + height > HEIGHT - 58) { pages.push([]); y = 130; }
    pages[pages.length - 1]?.push({ text, kind, y });
    y += height;
  };
  for (const day of days) {
    if (y + 70 > HEIGHT - 58) { pages.push([]); y = 130; }
    add(day.label, "day", 29);
    if (!day.activities.length) add("Descanso", "rest", 22);
    for (const activity of day.activities) {
      const names = wrapPdfText(activity.name, measure, WIDTH - 2 * MARGIN - 12);
      const contexts = activity.context ? wrapPdfText(activity.context, measure, WIDTH - 2 * MARGIN - 12) : [];
      const required = names.length * 19 + contexts.length * 16 + 8;
      if (y + required > HEIGHT - 58 && required < HEIGHT - 188) {
        pages.push([]); y = 130;
        add(`${day.label} - continuação`, "day", 29);
      }
      names.forEach(line => add(line, "name", 19));
      contexts.forEach(line => add(line, "context", 16));
      y += 8;
    }
    y += 12;
  }
  return pages;
}

/** Browser-only invocation; canvas preserves accents and Unicode without remote fonts. */
export async function createTrainingPdf(days: PdfDay[]): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * 2;
  canvas.height = HEIGHT * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível gerar o PDF.");
  ctx.scale(2, 2);
  ctx.font = "14px Arial, sans-serif";
  const pages = layoutTrainingPdf(days, text => ctx.measureText(text).width);
  const pdf = await PDFDocument.create();
  pdf.setTitle("Cronograma de treinos — Brauza Skate Co.");
  pdf.setAuthor("Brauza Skate Co.");
  for (const [index, rows] of pages.entries()) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = "#212121";
    ctx.font = "bold 16px Arial, sans-serif";
    ctx.fillText("Brauza Skate Co.", MARGIN, 50);
    ctx.font = "bold 25px Arial, sans-serif";
    ctx.fillText("Cronograma de treinos", MARGIN, 85);
    ctx.fillStyle = "#efad78";
    ctx.fillRect(MARGIN, 103, WIDTH - 2 * MARGIN, 3);
    for (const row of rows) {
      ctx.font = row.kind === "day" ? "bold 16px Arial, sans-serif" : row.kind === "context" ? "11px Arial, sans-serif" : "14px Arial, sans-serif";
      ctx.fillStyle = row.kind === "context" || row.kind === "rest" ? "#595959" : "#212121";
      ctx.fillText(row.text, MARGIN + (row.kind === "day" ? 0 : 12), row.y);
    }
    ctx.font = "10px Arial, sans-serif";
    ctx.fillStyle = "#595959";
    ctx.fillText(`Sua semana • ${index + 1} / ${pages.length}`, MARGIN, HEIGHT - 30);
    const image = await pdf.embedPng(canvas.toDataURL("image/png"));
    pdf.addPage([WIDTH, HEIGHT]).drawImage(image, { x: 0, y: 0, width: WIDTH, height: HEIGHT });
  }
  const bytes = await pdf.save();
  return new Blob([new Uint8Array(bytes).buffer], { type: "application/pdf" });
}

/** Opens the finished week in a new browser tab so it can be read before saving. */
export async function previewTrainingPdf(blob: Blob): Promise<void> {
  const file = new File([blob], FILENAME, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Cronograma de treinos" });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const tab = window.open(url, "_blank");
  if (!tab) {
    URL.revokeObjectURL(url);
    await deliverTrainingPdf(blob);
    return;
  }
  setTimeout(() => URL.revokeObjectURL(url), 300_000);
}

export async function deliverTrainingPdf(blob: Blob): Promise<void> {
  const file = new File([blob], FILENAME, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: "Cronograma de treinos" }); return; }
    catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = FILENAME;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
