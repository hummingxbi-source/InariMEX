import { problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { entrarAlPanel } from "../apoyo/escenario";
import { expect, test } from "../apoyo/prueba";

// Parte C: lo que falla en el servidor se ve en el panel, sin datos de nadie (D-150).

test("un error del servidor aparece en Salud de la app", async ({ page, request, cuentas }) => {
  await entrarAlPanel(page, await cuentas.crear("admin"));

  // Una dirección que no existe no es una falla nuestra.
  await page.request.get("/no-existe-e2e");
  // Un formulario que no se puede leer: falla de verdad, y sin tener cuenta.
  const falla = await request.post("/entrar", {
    headers: { origin: "http://localhost:5173", "content-type": "application/json" },
    data: { correo: "ana@correo.test" },
  });
  expect(falla.status()).toBe(500);
  // Una tarea programada también cuenta.
  await request.get("/cdn-cgi/handler/scheduled?cron=5+5+5+5+5");

  await expect(async () => {
    await page.goto("/admin/salud");
    const servidor = page.locator("section", { hasText: "Errores en el servidor" });
    await expect(servidor.getByText("/entrar").first()).toBeVisible({ timeout: 1000 });
    await expect(servidor.getByText("tarea desconocida").first()).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
  await expect(page.getByText("no-existe-e2e")).toHaveCount(0);
  await expect(page.getByText("ana@correo.test")).toHaveCount(0);
  expect(await problemasDeAccesibilidad(page)).toEqual([]);
});
