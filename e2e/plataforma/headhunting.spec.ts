import { randomUUID } from "node:crypto";
import { problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { borrarEmpresa, comoPersona } from "../apoyo/base";
import { entrarAlPanel, preparar } from "../apoyo/escenario";
import { entrar, expect, test } from "../apoyo/prueba";

// Parte C: las solicitudes de headhunting en el panel (RF-71, D-154).
test("la empresa pide headhunting y el administrador la atiende y la cierra", async ({
  page,
  browser,
  cuentas,
}) => {
  test.setTimeout(90_000);
  const [deAna, deLaura] = [await cuentas.crear("candidato"), await cuentas.crear("empresa")];
  const [ana, laura] = [await comoPersona(deAna), await comoPersona(deLaura)];
  const empresa = randomUUID();
  const puesto = `Chef ejecutivo ${empresa.slice(0, 6)}`;
  try {
    await preparar(empresa, ana, laura);
    // Con la sesión de la empresa, pero sin su pantalla: todavía no guarda la solicitud. Es de la
    // Parte B y ya se le pidió (D-154).
    const [sucursal] = (await laura.leer(`sucursales?select=id&organizacion_id=eq.${empresa}`)) as {
      id: string;
    }[];
    await laura.guardar("headhunting_solicitudes", {
      organizacion_id: empresa,
      sucursal_id: sucursal?.id,
      puesto,
      sector: "restaurantes",
      sueldo_min: 20000,
      detalles: "Solicitud de una prueba automática",
    });

    const contexto = await browser.newContext();
    const panel = await contexto.newPage();
    await entrarAlPanel(panel, await cuentas.crear("admin"));
    await panel.locator("li", { hasText: puesto }).getByRole("link").click();
    await expect(panel.getByRole("heading", { level: 1, name: puesto })).toBeVisible();
    expect(await problemasDeAccesibilidad(panel)).toEqual([]);
    await panel.screenshot({ path: "resultados/headhunting.png", fullPage: true });

    await panel.getByRole("button", { name: "Empezar la búsqueda" }).click();
    await expect(panel.getByText("Listo, está en búsqueda")).toBeVisible();
    await panel.getByLabel("Nota nueva").fill("Nota secreta de la prueba");
    await panel.getByRole("button", { name: "Guardar la nota" }).click();
    await expect(panel.getByText("Guardé la nota.")).toBeVisible();
    await expect(panel.getByLabel("Nota nueva")).toHaveValue("");

    await panel.locator("summary", { hasText: "Cerrar la solicitud" }).click();
    await panel.getByRole("button", { name: "Cerrar la solicitud" }).click();
    await expect(panel.getByText("Elige cómo terminó")).toBeVisible();
    await panel.getByText("Se contrató").click();
    await panel.getByRole("button", { name: "Cerrar la solicitud" }).click();
    await expect(panel.getByText("Cerré la solicitud")).toBeVisible();
    expect(await problemasDeAccesibilidad(panel)).toEqual([]);

    await panel.goto("/admin/headhunting");
    await expect(panel.locator("li", { hasText: puesto })).toContainText("Cerrada");
    expect(await problemasDeAccesibilidad(panel)).toEqual([]);
    await panel.screenshot({ path: "resultados/headhunting-lista.png", fullPage: true });
    await contexto.close();

    await entrar(page, deLaura, "/empresa/headhunting");
    await expect(page.locator("li", { hasText: puesto })).toContainText("Cerrada");
    await expect(page.getByText("Nota secreta")).toHaveCount(0);
    await page.goto("/admin/headhunting");
    await expect(page).not.toHaveURL(/admin/);
  } finally {
    await borrarEmpresa(empresa);
  }
});
