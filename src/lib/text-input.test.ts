import { test } from "node:test";
import { strict as assert } from "node:assert";
import { sanitizeTextInput, textInputSchema } from "./text-input";
import { normalizeProfileName } from "./profile-name";
import { readSavedSetup, sanitizeSetupValue } from "./setup";
import { productFieldsSchema, emptyProductDraft } from "./products";
import { activityEntrySchema, emptyPlan, ENTRY_PREFIX, normalizePlan, validatePlanChanges } from "./training-plan";

test("free text accepts letters, accents, numbers, spaces and hyphens", () => {
  const value = "São Paulo - 50-50 treino 123";
  assert.equal(sanitizeTextInput(value), value);
  assert.equal(textInputSchema(1).parse(value), value);
});

test("free text blocks every other ASCII symbol, markup, controls and emoji", () => {
  const invalid = "<>!@#$%&*()_+={}[]|\\:;\"'.,/?`~\t\n\u0000\u200b😀";
  assert.equal(sanitizeTextInput(invalid), "");
  for (const character of invalid) assert.equal(textInputSchema().safeParse(`Ollie${character}`).success, false);
});

test("free text accepts 100 characters and rejects 101 on submission", () => {
  assert.equal(sanitizeTextInput("a".repeat(101)).length, 100);
  assert.equal(textInputSchema().safeParse("a".repeat(100)).success, true);
  assert.equal(textInputSchema().safeParse("a".repeat(101)).success, false);
  assert.equal(textInputSchema(1).safeParse("   ").success, false);
});

test("profile and setup use the same 100 character allowlist", () => {
  assert.equal(normalizeProfileName(" João-50<>! "), "João-50");
  assert.equal(sanitizeSetupValue("Truck-139<>/."), "Truck-139");
  assert.equal(normalizeProfileName("a".repeat(101)).length, 100);
  assert.equal(sanitizeSetupValue("a".repeat(101)).length, 100);
});

test("product name, description and location reject invalid text and 101 characters", () => {
  const product = { ...emptyProductDraft, name: "Shape-8", price: "150,00", pickup_location: "São Paulo", whatsapp: "11987654321" };
  for (const field of ["name", "description", "pickup_location"]) {
    assert.equal(productFieldsSchema.safeParse({ ...product, [field]: "a".repeat(100) }).success, true);
    assert.equal(productFieldsSchema.safeParse({ ...product, [field]: "a".repeat(101) }).success, false);
    assert.equal(productFieldsSchema.safeParse({ ...product, [field]: "<script>" }).success, false);
    assert.equal(productFieldsSchema.safeParse({ ...product, [field]: "a.b" }).success, false);
  }
});

test("planner validates names without truncating its structured metadata", () => {
  const encoded = (name: string) => ENTRY_PREFIX + JSON.stringify({ type: "TRICKS", category: "flat", name });
  const value = encoded("a".repeat(100));
  const plan = { ...emptyPlan(), ter: [value] };
  assert.equal(validatePlanChanges(plan, emptyPlan()).ter[0], value);
  assert.equal(activityEntrySchema.safeParse(encoded("a".repeat(101))).success, false);
  assert.equal(activityEntrySchema.safeParse(encoded("50-50")).success, true);
  assert.equal(activityEntrySchema.safeParse(encoded("<Ollie>")).success, false);
  assert.equal(activityEntrySchema.safeParse("<Ollie>").success, false);
  assert.equal(activityEntrySchema.safeParse(ENTRY_PREFIX + "invalid JSON").success, false);
  assert.equal(normalizePlan(plan).ter[0], value);
});
test("legacy entries remain unchanged but cannot be submitted as new activities", () => {
  const old = { ...emptyPlan(), ter: ["Ollie (Frontside)"] };
  assert.equal(normalizePlan(old).ter[0], "Ollie (Frontside)");
  assert.equal(validatePlanChanges(old, old).ter[0], "Ollie (Frontside)");
  assert.throws(() => validatePlanChanges(old, emptyPlan()));
  assert.equal(readSavedSetup({ shape: '8.0"' }).shape, '8.0"');
});
test("days cannot grow beyond 30, while existing overflowing days stay editable", () => {
  const old = { ...emptyPlan(), ter: Array.from({ length: 31 }, (_, i) => `Treino-${i}`) };
  assert.equal(validatePlanChanges(old, old).ter.length, 31);
  assert.throws(() => validatePlanChanges(old, emptyPlan()));
  assert.throws(() => validatePlanChanges({ ...old, ter: [...old.ter, "Extra"] }, old));
});
