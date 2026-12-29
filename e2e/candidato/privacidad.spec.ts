import { randomUUID } from "node:crypto";
import { PENDIENTES, problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { borrarEmpresa, comoPersona, completarCv } from "../apoyo/base";
import { preparar } from "../apoyo/escenario";
import { entrar, expect, otraVentana, test } from "../apoyo/prueba";

// D-048, D-189, D-190: la persona decide qué empresas no la encuentran, y la empresa no se entera.
test("se oculta de una empresa, deja de salirle y puede quitarla", async ({
  page,
  browser,
  cuentas,
}) => {
  test.setTimeout(90_000);
  const [deAna, deLaura] = [await cuentas.crear("candidato"), await cuentas.crear("empresa")];
  const [ana, laura] = [await comoPersona(deAna), await comoPersona(deLaura)];
  const empresa = randomUUID();
  try {
    await preparar(empresa, ana, laura);
    await completarCv(ana.id);
    await laura.llamar("activar_prueba_gratis", { p_plan_id: "basico" });
    const deEmpresa = await otraVentana(browser);
    const enLaBusqueda = deEmpresa.locator(`a[href*="/empresa/talento/${ana.id}"]`).first();
    await entrar(deEmpresa, deLaura, "/empresa/talento?sector=salud&municipio=Toluca");
    await expect(enLaBusqueda).toBeVisible();

    await entrar(page, deAna, "/candidato/cv");
    await page.getByRole("link", { name: "Quién ve mi CV" }).click();
    await expect(page).toHaveURL("/candidato/cv/privacidad");
    await page.getByLabel("Nombre de la empresa").fill("clinica e2e");
    await page.getByRole("button", { name: "Buscar", exact: true }).click();
    // Puede haber más de una "E2E Clínica de prueba" si otra prueba corre a la vez.
    const ocultar = page
      .getByRole("listitem")
      .filter({ has: page.locator(`input[name="empresa"][value="${empresa}"]`) })
      .getByRole("button", { name: /^Ocultar mi CV a/ });
    await ocultar.click();
    const quitar = page.getByRole("button", { name: /^Quitar de la lista a E2E Clínica/ });
    await expect(quitar).toBeVisible();
    expect(
      (await problemasDeAccesibilidad(page)).filter((p) => !PENDIENTES.some((x) => x.test(p))),
    ).toEqual([]);

    await deEmpresa.reload();
    await expect(deEmpresa.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(enLaBusqueda).toHaveCount(0);

    await quitar.click();
    await expect(quitar).toHaveCount(0);
    await deEmpresa.reload();
    await expect(enLaBusqueda).toBeVisible();
    await deEmpresa.context().close();
  } finally {
    await borrarEmpresa(empresa);
  }
});
