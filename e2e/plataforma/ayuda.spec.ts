import { problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { entrar, expect, test } from "../apoyo/prueba";

// Parte C: preguntas frecuentes (RF-94, D-162).

test("se leen sin cuenta y se llega desde los empleos", async ({ page }) => {
  await page.goto("/empleos");
  await page.getByRole("link", { name: "Preguntas frecuentes" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Preguntas frecuentes");
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(14);
  expect(await problemasDeAccesibilidad(page)).toEqual([]);
  await page.screenshot({
    path: `resultados/ayuda-${test.info().project.name}.png`,
    fullPage: true,
  });

  await page.goto("/ayuda#equipo");
  await expect(page.getByRole("heading", { name: "¿Puede entrar más gente" })).toBeInViewport();
});

test("también desde Mi cuenta", async ({ page, cuentas }) => {
  await entrar(page, await cuentas.crear("candidato"), "/cuenta");
  await page.getByRole("link", { name: /^Preguntas frecuentes/ }).click();
  await expect(page).toHaveURL("/ayuda");
});
