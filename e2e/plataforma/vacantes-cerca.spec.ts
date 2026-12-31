import { vacantesSinCuenta } from "../apoyo/base";
import { expect, test } from "../apoyo/prueba";

// Parte C: "Vacantes cerca de ti" sin cuenta (D-034, D-149). Usa las vacantes de la semilla.

const resultado = "/vacantes-cerca?sector=salud&puesto=Enfermera&municipio=Toluca";

test("enseña el número real de vacantes del sector y deja crear la cuenta", async ({ page }) => {
  // Otras pruebas publican y borran vacantes a la vez: si el número cambió entre las dos lecturas, repite.
  await expect(async () => {
    const total = await vacantesSinCuenta("salud");
    expect(total, "la semilla trae vacantes de salud").toBeGreaterThan(0);
    await page.goto(resultado);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      new RegExp(`^${total} vacantes? de salud`),
      { timeout: 2000 },
    );
    await expect(page.getByRole("listitem")).toHaveCount(Math.min(total, 3), { timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  await page.getByRole("link", { name: "Crear mi cuenta para postularme" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Guarda tu búsqueda");
});

test("varias personas en el mismo wifi pueden mirar sin bloquearse", async ({ page }) => {
  for (let visita = 0; visita < 8; visita++) {
    await page.goto(resultado);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("de salud");
  }
});
