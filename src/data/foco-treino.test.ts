import { test } from "node:test";
import { ok, strictEqual } from "node:assert";
import { FOCOS, FOCO_LABELS, getFoco } from "./foco-treino";

/* A seção "O que quer treinar hoje?" tem exatamente estas três opções. */
test("a seção oferece Borda, Tricks solo e Alongamento nesta ordem", () => {
  strictEqual(FOCO_LABELS.join(" | "), "Borda | Tricks solo | Alongamento");
});

test("cada foco tem id único, tagline, duração e rotina com passos", () => {
  const ids = FOCOS.map((f) => f.id);
  strictEqual(new Set(ids).size, ids.length);

  for (const f of FOCOS) {
    ok(f.tagline.length > 0, `${f.id} sem tagline`);
    ok(/\d/.test(f.duracao), `${f.id} sem duração com número`);
    ok(f.exercicios.length >= 3, `${f.id} precisa de pelo menos 3 exercícios`);
    for (const e of f.exercicios) {
      ok(e.nome.trim().length > 0, `${f.id} tem exercício sem nome`);
      ok(e.detalhe.trim().length > 0, `${f.id}/${e.nome} sem explicação`);
    }
  }
});

test("getFoco devolve o foco pedido e nada para id inválido", () => {
  strictEqual(getFoco("borda")?.label, "Borda");
  strictEqual(getFoco("tricks-solo")?.label, "Tricks solo");
  strictEqual(getFoco("alongamento")?.label, "Alongamento");
  strictEqual(getFoco("nao-existe"), undefined);
  strictEqual(getFoco(null), undefined);
});
