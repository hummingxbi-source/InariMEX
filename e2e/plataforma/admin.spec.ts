import { entrar, expect, test } from "../apoyo/prueba";
import { codigoTotp } from "../apoyo/segundoFactor";

// Parte C: el panel solo abre con cuenta de administrador y segundo factor (RNF-32).

test("activar el segundo factor, y que lo pida al volver a entrar", async ({ page, cuentas }) => {
  const admin = await cuentas.crear("admin");
  await entrar(page, admin);
  await expect(page).toHaveURL(/\/admin\/segundo-factor/);

  // Sin terminar el segundo paso, ninguna pantalla del panel abre.
  await page.goto("/admin/usuarios");
  await expect(page).toHaveURL(/\/admin\/segundo-factor/);

  await page.getByRole("button", { name: "Ya la tengo, seguir" }).click();
  await page.getByText("No puedo escanearlo").click();
  const clave = ((await page.locator("code").textContent()) ?? "").trim();

  await page.getByLabel("Código de 6 números").fill(codigoTotp(clave));
  await page.getByRole("button", { name: "Activar y entrar" }).click();
  await expect(page).toHaveURL("/admin/usuarios");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL("/entrar");
  await entrar(page, admin);
  await expect(page.getByRole("heading", { name: "Escribe tu código" })).toBeVisible();
  await page.getByLabel("Código de 6 números").fill(codigoTotp(clave));
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL("/admin");
});

test("un candidato no llega al panel ni pidiéndolo por su dirección", async ({ page, cuentas }) => {
  await entrar(page, await cuentas.crear("candidato"), "/admin/usuarios");
  await expect(page).toHaveURL(/\/candidato/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/candidato/);
});
