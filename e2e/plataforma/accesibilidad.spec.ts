import type { Page } from "@playwright/test";
import { problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { entrar, esperarTurnstile, expect, test } from "../apoyo/prueba";
import { codigoTotp } from "../apoyo/segundoFactor";

// Parte C: accesibilidad de acceso, avisos, cuenta y administración (RNF-06).
// A y B: copien una de estas con sus direcciones.

/** Es de A y tiene el pedido en DECISIONES.md (D-116). No agregues más. */
const PENDIENTES = [/^difícil de tocar: a "Ir a mi inicio"/];

async function revisar(page: Page, direcciones: string[]) {
  for (const direccion of direcciones) {
    await page.goto(direccion);
    // Que no pase por haber revisado otra: /entrar, por ejemplo, si se perdió la sesión.
    expect(new URL(page.url()).pathname).toBe(new URL(direccion, page.url()).pathname);
    await revisarAbierta(page, direccion);
  }
}

async function revisarAbierta(page: Page, nombre: string) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const problemas = await problemasDeAccesibilidad(page);
  expect
    .soft(
      problemas.filter((p) => !PENDIENTES.some((pendiente) => pendiente.test(p))),
      nombre,
    )
    .toEqual([]);
}

test("la revisión encuentra los errores", async ({ page }) => {
  await page.goto("/entrar");
  await esperarTurnstile(page);
  await page.evaluate(() => {
    const mal = document.createElement("div");
    mal.innerHTML = `<button id="chico"></button><img src="/iconos/icono.svg"><p id="gris">Texto</p><p id="ancho">x</p>`;
    document.querySelector("main")?.prepend(mal);
    const estilo = (id: string, css: string) => {
      const e = document.getElementById(id);
      if (e) e.style.cssText = css;
    };
    estilo("chico", "width:20px;height:20px;outline:none");
    estilo("gris", "color:#ccc");
    estilo("ancho", "width:3000px");
  });
  const problemas = (await problemasDeAccesibilidad(page)).join("\n");
  for (const esperado of [
    "button-name: #chico",
    "image-alt",
    "color-contrast: #gris",
    "se sale a lo ancho",
    'difícil de tocar: button "chico" mide 20×20',
    'foco invisible: button "chico"',
  ]) {
    expect(problemas).toContain(esperado);
  }
});

test("las pantallas sin cuenta son accesibles", async ({ page }) => {
  await revisar(page, [
    "/",
    "/registro",
    "/registro?sector=salud&puesto=Enfermera&municipio=Toluca",
    "/entrar",
    "/entrar/codigo",
    "/recuperar",
    "/restablecer",
    "/confirmar",
    "/vacantes-cerca",
    "/vacantes-cerca?sector=salud&puesto=Enfermera&municipio=Toluca",
    "/cuenta/borrada",
    "/avisos/baja/no-sirve",
    "/no-existe",
  ]);
});

test("las preguntas de vacantes cerca son accesibles", async ({ page }) => {
  await page.goto("/vacantes-cerca");
  await page.locator("label").filter({ hasText: "Salud" }).click();
  await page.getByRole("button", { name: "Seguir" }).click();
  await expect(page.getByLabel("Puesto que buscas")).toBeVisible();
  await revisarAbierta(page, "puesto");
  await page.getByRole("button", { name: "Lo veo después" }).click();
  await expect(page.getByLabel("Municipio o alcaldía donde vives")).toBeVisible();
  await revisarAbierta(page, "municipio");
});

for (const rol of ["candidato", "empresa"] as const) {
  test(`avisos y cuenta son accesibles para ${rol}`, async ({ page, cuentas }) => {
    await entrar(page, await cuentas.crear(rol), "/avisos");
    await expect(page).toHaveURL("/avisos");
    await revisar(page, [
      "/avisos",
      "/avisos/preferencias",
      "/cuenta",
      "/cuenta/correo",
      "/cuenta/contrasena",
      "/cuenta/dispositivos",
      "/cuenta/datos",
      "/cuenta/borrar",
    ]);
  });
}

test("el panel de administración es accesible", async ({ page, cuentas }) => {
  test.setTimeout(90_000);
  const candidato = await cuentas.crear("candidato");
  await entrar(page, await cuentas.crear("admin"));
  await expect(page).toHaveURL(/\/admin\/segundo-factor/);
  await revisarAbierta(page, "segundo factor, paso 1");
  await page.getByRole("button", { name: "Ya la tengo, seguir" }).click();
  await page.getByText("No puedo escanearlo").click();
  const clave = ((await page.locator("code").textContent()) ?? "").trim();
  await revisarAbierta(page, "segundo factor, paso 2");
  await page.getByLabel("Código de 6 números").fill(codigoTotp(clave));
  await page.getByRole("button", { name: "Activar y entrar" }).click();
  await expect(page).toHaveURL("/admin");

  await revisar(page, [
    "/admin",
    "/admin/tablero",
    "/admin/salud",
    "/admin/coincidencia",
    "/admin/pre-registros",
    "/admin/exportar",
    "/admin/bitacora",
    "/admin/usuarios",
  ]);
  await page.goto(`/admin/usuarios?q=${encodeURIComponent(candidato.correo)}`);
  await revisarAbierta(page, "resultados de usuarios");
});
