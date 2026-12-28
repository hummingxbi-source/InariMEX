import { randomUUID } from "node:crypto";
import { problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { borrarEmpresa, comoPersona } from "../apoyo/base";
import { entrarAlPanel, preparar } from "../apoyo/escenario";
import { desdeOtraConexion, entrar, expect, test } from "../apoyo/prueba";

// Parte C: las solicitudes de headhunting en el panel (RF-71, RF-72, D-154, D-155).
test("la empresa pide headhunting y el administrador presenta una terna y la cierra", async ({
  page,
  browser,
  cuentas,
}) => {
  test.setTimeout(120_000);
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
    await desdeOtraConexion(contexto);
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

    // La terna (RF-72, D-155): sin su permiso no se guarda, y lo escrito no se pierde.
    await panel.locator("summary", { hasText: "Agregar a una persona" }).click();
    await panel.getByLabel("Nombre").fill("Persona de prueba");
    await panel.getByLabel("Por qué la presentas").fill("Diez años de cocina en hoteles");
    await panel.getByLabel("Su correo en InariMex (opcional)").fill(deAna.correo);
    await panel.getByRole("button", { name: "Agregar a la terna" }).click();
    await expect(panel.getByText("Confirma que está de acuerdo")).toBeVisible();
    await expect(panel.getByLabel("Nombre")).toHaveValue("Persona de prueba");
    expect(await problemasDeAccesibilidad(panel)).toEqual([]);
    await panel.getByText("Esta persona está de acuerdo").click();
    await panel.getByRole("button", { name: "Agregar a la terna" }).click();
    await expect(panel.getByText("La agregué a la terna")).toBeVisible();
    await expect(panel.getByRole("link", { name: "Ver su cuenta" })).toBeVisible();
    await panel.screenshot({ path: "resultados/headhunting-terna.png", fullPage: true });
    await panel.getByRole("button", { name: "Mandar la terna" }).click();
    await expect(panel.getByText("La empresa todavía no contesta")).toBeVisible();

    await entrar(page, deLaura, "/empresa/headhunting");
    const suya = page.locator("li", { hasText: puesto });
    await expect(suya).toContainText("Persona de prueba");
    await suya.getByRole("button", { name: "Me interesa" }).click();
    await expect(page).toHaveURL(/hecho=1/);
    await panel.goto("/admin");
    const enCola = panel.locator("li", { hasText: puesto });
    await expect(enCola).toContainText("Contestó la terna");
    await enCola.getByRole("link").click();
    await expect(panel.getByText("A la empresa le interesa")).toBeVisible();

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

    await page.goto("/empresa/headhunting");
    await expect(page.locator("li", { hasText: puesto })).toContainText("Cerrada");
    await expect(page.getByText("Nota secreta")).toHaveCount(0);
    await page.goto("/admin/headhunting");
    await expect(page).not.toHaveURL(/admin/);
  } finally {
    await borrarEmpresa(empresa);
  }
});
