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


test("cria grupo reutilizável e propaga edições para todas as ocorrências", async ({ page }) => {
  await page.getByRole("button", { name: "Criar grupo" }).click();
  await page.getByLabel("Nome do grupo").fill("Base");
  await page.getByLabel("Ollie", { exact: true }).check();
  await page.getByLabel("Nollie", { exact: true }).check();
  await page.getByLabel("Nome da manobra personalizada").fill("Impossible");
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await expect(page.getByText("Impossible", { exact: true })).toBeVisible();

  await page.getByLabel("Nome da manobra personalizada").fill("impossible");
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await expect(page.getByText("Essa manobra já está selecionada.")).toBeVisible();

  const customTrickInput = page.getByLabel("Nome da manobra personalizada");
  await customTrickInput.fill("<img src=x onerror=alert(1)>");
  await expect(customTrickInput).not.toHaveValue(/<|>/);
  await customTrickInput.clear();

  await page.getByRole("button", { name: "Criar grupo" }).click();

  await expect(page.getByText("Base", { exact: true })).toBeVisible();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("cronograma-treinos") ?? "{}").groups?.length === 1);
  await page.reload();
  await expect(page.getByText("Base", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Adicionar ao dia" }).click();
  await expect(page.getByRole("button", { name: "Base", exact: true })).toBeVisible();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("cronograma-treinos") ?? "{}").seg?.some((entry: string) => entry.startsWith("brz-group-v1:")));
  await page.reload();
  await expect(page.getByRole("button", { name: "Base", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Ver próximo dia" }).click();
  await page.getByRole("button", { name: "Adicionar ao dia" }).click();

  await page.getByRole("button", { name: "Editar grupo Base" }).click();
  await page.getByLabel("Kickflip", { exact: true }).check();
  await page.getByRole("button", { name: "Salvar alterações" }).click();

  await page.getByRole("button", { name: "Base", exact: true }).click();
  await expect(page.getByRole("dialog").getByText("Kickflip")).toBeVisible();
  await expect(page.getByRole("dialog").getByText("Impossible")).toBeVisible();

  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Ver dia anterior" }).click();
  await page.getByRole("button", { name: "Base", exact: true }).click();
  await expect(page.getByRole("dialog").getByText("Kickflip")).toBeVisible();
});