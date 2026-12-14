import { test } from "node:test";
import { strict as assert } from "node:assert";
import { layoutTrainingPdf, wrapPdfText } from "./training-pdf";

test("PDF includes all seven days, rest days and complete activity names", () => {
  const days = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"].map(label => ({ label, activities: label === "Segunda" ? [{ name: "Alongamento", context: "Fortalecimento · Alongamento" }] : [] }));
  const rows = layoutTrainingPdf(days, text => text.length * 7).flat();
  assert.deepEqual(rows.filter(row => row.kind === "day").map(row => row.text), days.map(day => day.label));
  assert.equal(rows.filter(row => row.kind === "rest").length, 6);
  assert.ok(rows.some(row => row.text === "Alongamento"));
});

test("long schedules paginate without losing entries or drawing outside paper", () => {
  const activities = Array.from({ length: 30 }, (_, i) => ({ name: `Manobra ${i} - ${"A".repeat(100)}`, context: "Tricks · Subindo obstáculo" }));
  const pages = layoutTrainingPdf([{ label: "Segunda", activities }], text => text.length * 7);
  assert.ok(pages.length > 1);
  const rows = pages.flat();
  for (let i = 0; i < 30; i++) assert.ok(rows.some(row => row.text.startsWith(`Manobra ${i} -`)));
  assert.ok(rows.every(row => row.y >= 130 && row.y < 784));
});

test("unbroken Unicode names wrap without dropping characters", () => {
  const name = "Á".repeat(100);
  const lines = wrapPdfText(name, text => text.length * 8, 100);
  assert.equal(lines.join(""), name);
  assert.ok(lines.every(line => line.length * 8 <= 100));
});