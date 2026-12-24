import { expect, test } from "../apoyo/prueba";

// Parte C: una dirección que no existe no es un callejón sin salida.

test("una página que no existe responde 404 y deja regresar al inicio", async ({ page }) => {
  const respuesta = await page.goto("/esta-pagina-no-existe");
  expect(respuesta?.status()).toBe(404);
  await expect(page).toHaveTitle("No encontré esta página · InariMex");
  await page.getByRole("link", { name: "Ir al inicio" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Cada talento tiene");
});
