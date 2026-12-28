import { randomUUID } from "node:crypto";
import { problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { borrarEmpresa, borrarEvidencias, comoPersona } from "../apoyo/base";
import { entrarAlPanel, preparar } from "../apoyo/escenario";
import { desdeOtraConexion, entrar, expect, test } from "../apoyo/prueba";

const ROJA = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==",
  "base64",
);
const foto = (name: string, buffer = ROJA) => ({ name, mimeType: "image/png", buffer });

// Parte C: fotos o capturas al reportar (D-153).
test("un candidato reporta con fotos y solo el administrador las abre", async ({
  page,
  browser,
  cuentas,
}) => {
  test.setTimeout(90_000);
  const [deAna, deLaura] = [await cuentas.crear("candidato"), await cuentas.crear("empresa")];
  const [ana, laura] = [await comoPersona(deAna), await comoPersona(deLaura)];
  const empresa = randomUUID();
  let reporte = "";
  try {
    const { vacante } = await preparar(empresa, ana, laura);
    await entrar(page, deAna, `/reportar/vacante/${vacante}`);
    await page.getByRole("radio").first().check();
    await page.getByLabel("Cuéntanos qué pasó").fill("Relato de una prueba automática");
    const fotos = page.getByLabel("Fotos o capturas (opcional)");
    await fotos.setInputFiles([foto("a.png"), foto("falsa.png", Buffer.from("<svg></svg>"))]);
    await page.getByRole("button", { name: "Enviar reporte" }).click();
    await expect(page.getByText("Una de tus fotos no la pudimos leer")).toBeVisible();
    await expect(page.getByLabel("Cuéntanos qué pasó")).toHaveValue(/Relato/);
    // El logo de MarcoCandidato mide 36 px de alto: es de la Parte A y ya se le pidió (D-153).
    const problemas = await problemasDeAccesibilidad(page);
    expect(problemas.filter((p) => !p.includes('a "Ir a mi inicio"'))).toEqual([]);
    await page.screenshot({ path: "resultados/reportar.png", fullPage: true });
    await fotos.setInputFiles([foto("a.png"), foto("b.png")]);
    await page.getByRole("button", { name: "Enviar reporte" }).click();
    await expect(page.getByRole("heading", { name: "Recibimos tu reporte" })).toBeVisible();
    await expect(page.getByText("No pudimos guardar tus fotos")).toBeHidden();

    const contexto = await browser.newContext();
    await desdeOtraConexion(contexto);
    const panel = await contexto.newPage();
    await entrarAlPanel(panel, await cuentas.crear("admin"));
    await panel.goto(`/admin/empresas/${empresa}`);
    await panel.locator('a[href^="/admin/reportes/"]').click();
    const enlaces = panel.getByRole("link", { name: /^Ver foto/ });
    await expect(enlaces).toHaveCount(2);
    reporte = new URL(panel.url()).pathname.split("/").at(-1) ?? "";
    expect(await problemasDeAccesibilidad(panel)).toEqual([]);
    await panel.screenshot({ path: "resultados/reporte-fotos.png", fullPage: true });
    const direccion = (await enlaces.first().getAttribute("href")) ?? "";
    const abierta = await contexto.request.get(direccion);
    expect(abierta.headers()["content-type"]).toBe("image/png");
    expect(await abierta.body()).toEqual(ROJA);
    await panel.goto("/admin/bitacora");
    await expect(panel.getByText("Abrió una foto de un reporte").first()).toBeVisible();
    await contexto.close();

    // Quien la mandó no la puede abrir desde su cuenta.
    const suya = await page.request.get(direccion, { maxRedirects: 0 });
    expect(suya.status()).toBe(302);
  } finally {
    if (reporte) await borrarEvidencias(reporte);
    await borrarEmpresa(empresa);
  }
});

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
    await desdeOtraConexion(contexto);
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
