import { entrarAlPanel } from "../apoyo/escenario";
import { expect, test } from "../apoyo/prueba";

// Parte C: cambiar los límites y plazos desde el panel (RF-55, D-179).

test("un administrador cambia un ajuste y queda en la bitácora", async ({ page, cuentas }) => {
  await entrarAlPanel(page, await cuentas.crear("admin"));
  await page.goto("/admin/ajustes");
  const reportes = page.getByLabel("Reportes por día");
  const antes = await reportes.inputValue();
  const nuevo = antes === "11" ? "12" : "11";
  const guardar = page.getByRole("button", { name: "Guardar ajustes" });

  await reportes.fill("5000");
  await guardar.click();
  await expect(page.getByText("Escribe un número entero, de 3 a 50")).toBeVisible();
  await expect(page.getByText("No guardé nada. Corrige los campos marcados.")).toBeVisible();

  try {
    await reportes.fill(nuevo);
    await guardar.click();
    await expect(page.getByText("Guardé los ajustes.")).toBeVisible();
    await page.reload();
    await expect(reportes).toHaveValue(nuevo);
    await page.goto("/admin/bitacora");
    await expect(page.getByText(`Cambió un ajuste de ${antes} a ${nuevo}`).first()).toBeVisible();
    await expect(page.getByText("Reportes por día").first()).toBeVisible();
  } finally {
    await page.goto("/admin/ajustes");
    await reportes.fill(antes);
    await guardar.click();
    await expect(page.getByText("Guardé los ajustes.")).toBeVisible();
  }
});
