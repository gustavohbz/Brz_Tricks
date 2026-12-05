import { describe, test } from "node:test";
import { strictEqual } from "node:assert";
import { FORTALECIMENTO_NOTE } from "./treino-notas";

describe("nota de fortalecimento", () => {
  test("o popup traz exatamente a frase pedida", () => {
    strictEqual(
      FORTALECIMENTO_NOTE,
      "O fortalecimento serve para que você previna lesões e tenha mais longevidade no seu rolê, tão importante quanto manobrar é ter longevidade",
    );
  });
});
