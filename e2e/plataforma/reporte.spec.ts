import { randomUUID } from "node:crypto";
import { problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { borrarEmpresa, comoPersona } from "../apoyo/base";
import { entrarAlPanel, preparar } from "../apoyo/escenario";
import { entrar, expect, test } from "../apoyo/prueba";

// Parte C: lo que la empresa contesta a un reporte regresa a "Por revisar" (D-145).

test("la empresa contesta un reporte y el administrador lo lee", async ({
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
    await contexto.close();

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

    await page.goto("/admin");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(pendiente).toHaveCount(0);
  } finally {
    await borrarEmpresa(empresa);
  }
});
