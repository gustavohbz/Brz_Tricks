import { test } from "node:test";
import { strict as assert } from "node:assert";
import { activeProductPhotoUrl, emptyProductDraft, extractProductPhotoFile, productFieldsSchema, productInputSchema, parsePrice, sanitizeProductText, mayEditProduct, mayHardDeleteProduct, whatsappLink } from "./products";
const input = { ...emptyProductDraft, name: "Shape 8-0", price: "150,90", pickup_location: "São Paulo - SP", whatsapp: "11987654321" };
test("prices accept comma decimals without floating rounding", () => { assert.equal(parsePrice("1.250,90"), 125090); assert.equal(parsePrice("0,01"), 1); assert.throws(() => parsePrice("-10,00")); assert.throws(() => parsePrice("10,123")); });
test("one photo required and maximum four", () => { const p = { ...input, id: "00000000-0000-4000-8000-000000000000" }; assert.equal(productInputSchema.safeParse({ ...p, photos: [] }).success, false); assert.equal(productInputSchema.safeParse({ ...p, photos: ["a"] }).success, true); assert.equal(productInputSchema.safeParse({ ...p, photos: ["a","b","c","d"] }).success, true); assert.equal(productInputSchema.safeParse({ ...p, photos: ["a","b","c","d","e"] }).success, false); });
test("text rejects markup and invisible control input", () => { assert.equal(productFieldsSchema.safeParse({ ...input, name: "<script>" }).success, false); assert.equal(productFieldsSchema.safeParse({ ...input, description: "hello\u200b" }).success, false); assert.equal(sanitizeProductText("Shape<script>\u0000"), "Shapescript"); });
test("only owners edit active products", () => { assert.equal(mayEditProduct("a", "a", null), true); assert.equal(mayEditProduct("a", "b", null), false); assert.equal(mayEditProduct("a", "a", "date"), false); });
test("hard deletion requires admin and soft-deleted item", () => { assert.equal(mayHardDeleteProduct(false, "date"), false); assert.equal(mayHardDeleteProduct(true, null), false); assert.equal(mayHardDeleteProduct(true, "date"), true); });
test("WhatsApp requires validated number and encodes message", () => { assert.ok(whatsappLink("5511987654321", "Shape 8,0").startsWith("https://wa.me/5511987654321?text=")); assert.throws(() => whatsappLink("javascript:alert(1)", "Shape")); });
test("product photo URLs extract only validated JPEG filenames", () => {
  const pid = "92d1cf79-aa45-46f6-b8e2-e5aa47b3dd18";
  const file = "f7791952-d173-46c7-87e4-9297b982f374.jpg";
  assert.equal(extractProductPhotoFile(`10e429db-25a7-43f0-b14a-0a3dc780c7f4/${pid}/${file}`), file);
  assert.equal(extractProductPhotoFile("../secret.png"), null);
  assert.equal(activeProductPhotoUrl(pid, `10e429db-25a7-43f0-b14a-0a3dc780c7f4/${pid}/${file}`), `/api/product-photo?productId=${pid}&photo=${file}`);
  assert.equal(activeProductPhotoUrl(pid, "bad/path.png"), "");
});