import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.route("**/auth/v1/**", (route) =>
    route.fulfill({ json: { user: null, access_token: null } }),
  );
  await page.route("**/rest/v1/**", (route) => route.fulfill({ json: [] }));
  await page.goto("/treinos");
});

test("navega entre os dias pelo carrossel e mostra somente o dia selecionado", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Monte o treino de Segunda" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Treino de Segunda" })).toBeVisible();

  await page.getByRole("button", { name: "Ver próximo dia" }).click();
  await expect(page.getByRole("heading", { name: "Monte o treino de Terça" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Treino de Terça" })).toBeVisible();
  await expect(page.getByText("Dia de descanso. Adicione manobras ou atividades para montar seu treino.")).toBeVisible();

  await page.getByRole("button", { name: "Ver dia anterior" }).click();
  await expect(page.getByRole("heading", { name: "Treino de Segunda" })).toBeVisible();
});

test("as setas percorrem a semana de forma circular", async ({ page }) => {
  await page.getByRole("button", { name: "Ver dia anterior" }).click();
  await expect(page.getByRole("heading", { name: "Monte o treino de Domingo" })).toBeVisible();

  await page.getByRole("button", { name: "Ver próximo dia" }).click();
  await expect(page.getByRole("heading", { name: "Monte o treino de Segunda" })).toBeVisible();
});
