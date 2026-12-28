import { problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { entrarAlPanel } from "../apoyo/escenario";
import { expect, test } from "../apoyo/prueba";

// Parte C: el tablero dice hasta dónde llegan los que se registran (RNF-54, D-152).

test("el tablero enseña los dos embudos y cambia de periodo", async ({ page, cuentas }) => {
  await cuentas.crear("candidato");
  await entrarAlPanel(page, await cuentas.crear("admin"));
  await page.getByRole("link", { name: "Ver el tablero" }).click();

  const embudos = page.getByRole("region", { name: "Hasta dónde llegan" });
  await expect(embudos.getByText("Confirmaron su correo")).toBeVisible();
  await expect(embudos.getByText("Quedaron verificadas")).toBeVisible();
  await expect(embudos.getByText("en los últimos 30 días")).toBeVisible();
  expect(await problemasDeAccesibilidad(page)).toEqual([]);

  await embudos.getByRole("link", { name: "Ver desde el inicio" }).click();
  await expect(page).toHaveURL("/admin/tablero?periodo=todo");
  await expect(embudos.getByText("desde que empezamos")).toBeVisible();
});
