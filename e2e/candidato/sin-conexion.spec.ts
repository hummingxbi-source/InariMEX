import type { Page } from "@playwright/test";
import { PENDIENTES, problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { comoPersona, completarCv, guardar } from "../apoyo/base";
import { entrar, expect, test } from "../apoyo/prueba";

// RF-92 y D-192: lo que escribe en su CV no se pierde sin señal ni al cerrar la app.

const borradores = (page: Page) =>
  page.evaluate(
    () => Object.keys(localStorage).filter((k) => k.startsWith("inarimex:borrador:")).length,
  );

/** Escribe y espera a que quede copiado: antes de que cargue la app, nadie está escuchando. */
async function escribir(page: Page, campos: Record<string, string>) {
  await expect(async () => {
    for (const [etiqueta, valor] of Object.entries(campos)) {
      await page.getByLabel(etiqueta, { exact: true }).fill("");
      await page.getByLabel(etiqueta, { exact: true }).fill(valor);
    }
    expect(await borradores(page)).toBe(1);
  }).toPass();
}

test("sin señal no pierde lo que escribió, y se manda solo al volver", async ({
  page,
  context,
  cuentas,
}) => {
  await entrar(page, await cuentas.crear("candidato"), "/candidato/cv/datos");
  await escribir(page, { "Nombre completo": "Bety de Prueba", Celular: "55 1234 5678" });
  const seguir = page.getByRole("button", { name: "Seguir", exact: true });
  await seguir.click();
  await page.getByLabel("Municipio o alcaldía donde vives").fill("Toluca");
  await seguir.click();
  await page.locator("label").filter({ hasText: "Salud" }).click();
  await page.getByLabel("Puesto que buscas").fill("Enfermera");

  await context.setOffline(true);
  await page.getByRole("button", { name: "Guardar y seguir" }).click();
  await expect(page.getByText("Todavía no se guarda")).toBeVisible();
  await expect(page.getByText(/se manda solo cuando vuelva/)).toBeVisible();
  await expect(page.getByLabel("Puesto que buscas")).toHaveValue("Enfermera");
  expect(
    (await problemasDeAccesibilidad(page)).filter((p) => !PENDIENTES.some((x) => x.test(p))),
  ).toEqual([]);

  await context.setOffline(false);
  await expect(page).toHaveURL("/candidato/cv/experiencia");
  expect(await borradores(page)).toBe(0);
  await page.goto("/candidato/cv/datos");
  await expect(page.getByLabel("Nombre completo")).toHaveValue("Bety de Prueba");
  await expect(page.getByText("Recuperé lo que escribiste")).toHaveCount(0);
});

test("cierra la app a medias, recupera lo escrito, lo descarta y al salir no queda nada", async ({
  page,
  cuentas,
}) => {
  test.setTimeout(90_000);
  const deAna = await cuentas.crear("candidato");
  const ana = await comoPersona(deAna);
  await guardar("candidatos", { perfil_id: ana.id, municipio: "Toluca", sector: "salud" });
  await completarCv(ana.id);

  // El sueldo lleva comas y el resumen lo controla React: los dos regresan, con los turnos.
  await entrar(page, deAna, "/candidato/cv/puesto");
  await escribir(page, { Desde: "9000" });
  await page.getByText("Nocturno", { exact: true }).click();
  await page.getByLabel("Sobre ti (opcional)").fill("Trato cálido con pacientes.");
  await page.reload();
  const recuperado = page.getByText("Recuperé lo que escribiste");
  await expect(recuperado).toBeVisible();
  await expect(page.getByLabel("Desde", { exact: true })).toHaveValue("9,000");
  await expect(page.getByLabel("Nocturno", { exact: true })).toBeChecked();
  await expect(page.getByLabel("Sobre ti (opcional)")).toHaveValue("Trato cálido con pacientes.");
  await expect(page.getByText("27/400")).toBeVisible();
  expect(
    (await problemasDeAccesibilidad(page)).filter((p) => !PENDIENTES.some((x) => x.test(p))),
  ).toEqual([]);

  // Mi CV lo recuerda y lleva de regreso. Al descartarlo, queda lo que ya estaba guardado.
  await page.goto("/candidato/cv");
  await expect(page.getByText("Escribiste algo que no se guardó")).toBeVisible();
  await page.getByRole("link", { name: "Seguir donde me quedé" }).click();
  await expect(recuperado).toBeVisible();
  await page.getByRole("button", { name: "Descartar" }).click();
  await expect(recuperado).toHaveCount(0);
  await expect(page.getByLabel("Desde", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("Nocturno", { exact: true })).not.toBeChecked();
  await expect(page.getByLabel("Sobre ti (opcional)")).toHaveValue("");
  await expect.poll(() => borradores(page)).toBe(0);

  // Un trabajo a medias: con "Trabajo aquí actualmente" no hay fecha de fin.
  await page.goto("/candidato/cv/experiencia");
  await page.getByText("Aún no tengo experiencia").click();
  await escribir(page, { Puesto: "Mesera", "Empresa o lugar": "Fonda Ficticia" });
  await page.getByText("Trabajo aquí actualmente").click();
  await expect(page.getByLabel("Terminaste en")).toHaveCount(0);
  await page.reload();
  await expect(recuperado).toBeVisible();
  await expect(page.getByLabel("Puesto", { exact: true })).toHaveValue("Mesera");
  await expect(page.getByLabel("Trabajo aquí actualmente")).toBeChecked();
  await expect(page.getByLabel("Terminaste en")).toHaveCount(0);
  await page.getByLabel("Empezaste en").fill("2025-03");
  await page.getByRole("button", { name: "Agregar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Borrar Mesera" })).toBeVisible();
  await expect(recuperado).toHaveCount(0);
  expect(await borradores(page)).toBe(0);

  await escribir(page, { Puesto: "Cajera" });
  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).not.toHaveURL(/candidato/);
  expect(await borradores(page)).toBe(0);
});
