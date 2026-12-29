import { readFile } from "node:fs/promises";
import { PENDIENTES, problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { comoPersona, completarCv, guardar } from "../apoyo/base";
import { entrar, expect, otraVentana, test } from "../apoyo/prueba";

// Parte A: de la cuenta recién creada al CV completo (RF-10, D-109).
test("arma su CV desde cero y al final lo ve completo", async ({ page, cuentas }) => {
  test.setTimeout(90_000);
  await entrar(page, await cuentas.crear("candidato"));
  await expect(page).toHaveURL("/candidato");
  // La primera vez: la bienvenida, con su título y sin nada difícil de tocar (D-167).
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  expect(
    (await problemasDeAccesibilidad(page)).filter((p) => !PENDIENTES.some((x) => x.test(p))),
  ).toEqual([]);
  await page.getByRole("link", { name: "Saltar y empezar mi CV" }).click();

  // 1. Datos, en tres preguntas.
  const seguir = page.getByRole("button", { name: "Seguir", exact: true });
  await seguir.click();
  await expect(page.getByText("Escribe tu nombre")).toBeVisible();
  await page.getByLabel("Nombre completo").fill("Bety de Prueba");
  await page.getByLabel("Celular").fill("55 1234 5678");
  await seguir.click();
  await page.getByLabel("Municipio o alcaldía donde vives").fill("Toluca");
  await seguir.click();
  await page.locator("label").filter({ hasText: "Salud" }).click();
  await page.getByLabel("Puesto que buscas").fill("Enfermera");
  await page.getByRole("button", { name: "Guardar y seguir" }).click();

  // 2. Sin experiencia: se guarda al marcarla.
  await expect(page).toHaveURL("/candidato/cv/experiencia");
  await page.getByText("Aún no tengo experiencia").click();
  await expect(page.getByRole("button", { name: "Agregar", exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Seguir", exact: true }).click();

  // 3. Estudios. Si escribe algo y no lo agrega, se lo recuerda antes de avanzar.
  await expect(page).toHaveURL("/candidato/cv/formacion");
  await page.getByLabel("Grado de estudios").selectOption("tecnico");
  await page.getByLabel("Escuela").fill("Escuela Ficticia");
  await page.getByRole("link", { name: "Seguir", exact: true }).click();
  await expect(page.getByText("Escribiste algo pero no lo agregaste")).toBeVisible();
  await page.getByRole("button", { name: "Agregar estudios" }).click();
  await expect(page.getByRole("button", { name: "Borrar Escuela Ficticia" })).toBeVisible();
  await page.getByRole("link", { name: "Seguir", exact: true }).click();

  // 4. Qué puede y cuándo.
  await expect(page).toHaveURL("/candidato/cv/puesto");
  for (const opcion of ["Matutino", "De inmediato", "30 min"]) {
    await page.getByText(opcion, { exact: true }).click();
  }
  await page.getByRole("button", { name: "Guardar y seguir" }).click();

  // 5. Diseño, y listo.
  await expect(page).toHaveURL("/candidato/cv/diseno");
  await page.getByText("Moderno", { exact: true }).click();
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page).toHaveURL("/candidato/cv/listo");
  await expect(page.getByRole("heading", { name: "¡Lo lograste, Bety!" })).toBeVisible();

  await page.goto("/candidato/cv");
  await expect(page.getByText("Diseño Moderno.")).toBeVisible();
  await expect(page.getByText("Terminar mi CV")).toHaveCount(0);
  await page.getByRole("link", { name: "Mi cuenta" }).click();
  await expect(page).toHaveURL("/cuenta");
});

// RF-13 y RN-02, con la pasarela y el PDF de prueba (D-186).
test("paga su CV, lo descarga y al cambiarlo se vuelve a pagar", async ({
  page,
  browser,
  cuentas,
}) => {
  test.setTimeout(90_000);
  const [deAna, deBety] = [await cuentas.crear("candidato"), await cuentas.crear("candidato")];
  for (const persona of [await comoPersona(deAna), await comoPersona(deBety)]) {
    await guardar("candidatos", {
      perfil_id: persona.id,
      municipio: "Toluca",
      sector: "salud",
      turnos: ["matutino"],
    });
    await completarCv(persona.id);
  }
  await entrar(page, deAna, "/candidato/cv");
  const marcaDeAgua = page.locator("[data-marca-de-agua]");
  await expect(marcaDeAgua).toHaveCount(1);
  await page.getByRole("link", { name: "Descargar PDF · $49" }).click();
  await page.getByRole("button", { name: "Pagar $49" }).click();

  // La tarjeta no pasa: no hay archivo y puede intentar otra vez.
  await page.getByRole("button", { name: "La tarjeta no pasó" }).click();
  await expect(page.getByText("No se hizo el cobro.")).toBeVisible();
  await page.getByRole("link", { name: "Intentar otra vez" }).click();
  await page.getByRole("button", { name: "Pagar $49" }).click();

  // En tienda: queda en proceso. Regresar de la pasarela no cuenta como pago.
  await page.getByRole("link", { name: /^Pagar en tienda/ }).click();
  await expect(page.getByText("Tu pago está en proceso")).toBeVisible();
  const compra = new URL(page.url()).pathname;
  expect((await page.request.get(`${compra}/archivo`)).status()).toBe(404);
  await page.goto("/candidato/cv");
  await page.getByRole("link", { name: "Ver mi pago en proceso" }).click();
  await page.getByRole("button", { name: /regresar a pagar/ }).click();
  await page.getByRole("button", { name: "El pago pasó" }).click();

  // Pagado: lo descarga, y la vista previa ya no lleva marca de agua.
  await expect(page).toHaveURL(compra);
  await expect(page.getByRole("heading", { name: "Comprobante" })).toBeVisible();
  const [archivo] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Descargar PDF" }).click(),
  ]);
  expect(archivo.suggestedFilename()).toBe("CV Ana de Prueba.pdf");
  expect((await readFile(await archivo.path())).subarray(0, 5).toString()).toBe("%PDF-");
  expect(
    (await problemasDeAccesibilidad(page)).filter((p) => !PENDIENTES.some((x) => x.test(p))),
  ).toEqual([]);
  await page.goto("/candidato/cv");
  await expect(page.getByText(/^Ya lo pagaste/)).toBeVisible();
  await expect(marcaDeAgua).toHaveCount(0);

  // Otra persona no puede ver la compra ni bajar el archivo.
  const deOtra = await otraVentana(browser);
  await entrar(deOtra, deBety, compra);
  await expect(deOtra.getByText("No encontré esa compra.")).toBeVisible();
  expect((await deOtra.request.get(`${compra}/archivo`)).status()).toBe(404);
  await deOtra.context().close();

  // Con otro diseño es otra versión; la que pagó sigue en Mis compras.
  await page.goto("/candidato/cv/diseno");
  await page.getByText("Compacto", { exact: true }).click();
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page).toHaveURL("/candidato/cv/listo");
  await page.goto("/candidato/cv");
  await expect(page.getByRole("link", { name: "Descargar PDF · $49" })).toBeVisible();
  await page.getByRole("link", { name: "Mis compras" }).click();
  await expect(page.getByText(/^Descárgalo hasta el/)).toHaveCount(1);
  await expect(page.getByText("El pago no pasó")).toHaveCount(1);
  expect((await page.request.get(`${compra}/archivo`)).status()).toBe(200);
});
