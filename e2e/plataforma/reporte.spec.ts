import { randomUUID } from "node:crypto";
import { problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { borrarEmpresa, comoPersona } from "../apoyo/base";
import { entrarAlPanel, preparar } from "../apoyo/escenario";
import { entrar, expect, test } from "../apoyo/prueba";

// Parte C: lo que la empresa contesta a un reporte regresa a "Por revisar" (D-145).

test("la empresa contesta un reporte, el administrador lo lee y corrige el resultado", async ({
  page,
  browser,
  cuentas,
}) => {
  test.setTimeout(90_000);
  const [deAna, deLaura] = [await cuentas.crear("candidato"), await cuentas.crear("empresa")];
  const [ana, laura] = [await comoPersona(deAna), await comoPersona(deLaura)];
  const empresa = randomUUID();
  try {
    const { vacante } = await preparar(empresa, ana, laura);
    await ana.llamar("reportar", {
      p_tipo: "vacante",
      p_id: vacante,
      p_motivo: "oferta_falsa",
      p_relato: "Relato de una prueba automática",
    });

    await entrarAlPanel(page, await cuentas.crear("admin"));
    // El nombre lo comparten otras pruebas que corren a la vez: se abre por su dirección.
    await page.goto(`/admin/empresas/${empresa}`);
    await page.locator('a[href^="/admin/reportes/"]').click();
    await page.getByText("Sí pasó").click();
    await page.getByLabel("Qué revisaste y qué decidiste").fill("Nota interna de prueba");
    await page.getByRole("button", { name: "Cerrar reporte" }).click();
    await expect(page.getByText("Cerré el reporte.")).toBeVisible();
    await expect(page.getByText("Qué contestó la empresa")).toBeHidden();
    const reporte = new URL(page.url()).pathname;

    const contexto = await browser.newContext();
    const deEmpresa = await contexto.newPage();
    await entrar(deEmpresa, deLaura, "/empresa/seguridad");
    const respuesta = "El domicilio real es Calle Uno 1";
    await deEmpresa.getByLabel("Tu respuesta").fill(respuesta);
    await deEmpresa.getByRole("button", { name: "Enviar respuesta" }).click();
    await expect(deEmpresa.getByText("Mandé tu respuesta")).toBeVisible();

    await page.goto("/admin");
    const pendiente = page.locator(`a[href="${reporte}"]`);
    await expect(pendiente).toHaveAccessibleName(/Contestó un reporte/);
    await pendiente.click();
    await expect(page.getByText(respuesta)).toBeVisible();
    await expect(page.getByText(/Sin leer/)).toBeVisible();
    expect(await problemasDeAccesibilidad(page)).toEqual([]);
    await page.getByRole("button", { name: "Marcar como leída" }).click();
    await expect(page.getByText("Listo, la marqué como leída.")).toBeVisible();
    await expect(page.getByText(respuesta)).toBeVisible();
    await expect(page.getByText(/Sin leer/)).toBeHidden();

    // Fue un error: se corrige y la empresa deja de verlo (D-146).
    await page.getByText('Cambiar a "No procede"').click();
    await page.getByRole("button", { name: "Cambiar el resultado" }).click();
    await expect(page.getByText("Escribe qué revisaste y qué decidiste")).toBeVisible();
    await page.getByLabel("Por qué cambia").fill("Mandó su contrato de renta");
    expect(await problemasDeAccesibilidad(page)).toEqual([]);
    await page.getByRole("button", { name: "Cambiar el resultado" }).click();
    await expect(page.getByText("Cambié el resultado del reporte.")).toBeVisible();
    await expect(page.getByText("Cambió a: No procede")).toBeVisible();
    await expect(page.getByText("Nota interna de prueba")).toBeVisible();
    await deEmpresa.goto("/empresa/seguridad");
    await expect(deEmpresa.getByText("Todo en orden")).toBeVisible();
    await contexto.close();

    await page.goto("/admin");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(pendiente).toHaveCount(0);
  } finally {
    await borrarEmpresa(empresa);
  }
});
