import { randomUUID } from "node:crypto";
import { entrarAlPanel } from "../apoyo/escenario";
import { entrar, expect, test } from "../apoyo/prueba";
import { codigoTotp } from "../apoyo/segundoFactor";
import { envejecerSesion } from "../apoyo/sesion";

// Parte C: el panel solo abre con cuenta de administrador y segundo factor (RNF-32).

test("activar el segundo factor, y que lo pida al volver a entrar", async ({ page, cuentas }) => {
  const admin = await cuentas.crear("admin");
  await entrar(page, admin);
  await expect(page).toHaveURL(/\/admin\/segundo-factor/);

  // Sin terminar el segundo paso, ninguna pantalla del panel abre.
  await page.goto("/admin/usuarios");
  await expect(page).toHaveURL(/\/admin\/segundo-factor/);

  await page.getByRole("button", { name: "Ya la tengo, seguir" }).click();
  await page.getByText("No puedo escanearlo").click();
  const clave = ((await page.locator("code").textContent()) ?? "").trim();

  await page.getByLabel("Código de 6 números").fill(codigoTotp(clave));
  await page.getByRole("button", { name: "Activar y entrar" }).click();
  await expect(page).toHaveURL("/admin/usuarios");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL("/entrar");
  await entrar(page, admin);
  await expect(page.getByRole("heading", { name: "Escribe tu código" })).toBeVisible();
  await page.getByLabel("Código de 6 números").fill(codigoTotp(clave));
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL("/admin");
});

test("un candidato no llega al panel ni pidiéndolo por su dirección", async ({ page, cuentas }) => {
  await entrar(page, await cuentas.crear("candidato"), "/admin/usuarios");
  await expect(page).toHaveURL(/\/candidato/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/candidato/);
});

test("la velocidad y los errores del navegador llegan a la salud de la app", async ({
  page,
  cuentas,
}) => {
  await entrar(page, await cuentas.crear("admin"));
  await page.getByRole("button", { name: "Ya la tengo, seguir" }).click();
  await page.getByText("No puedo escanearlo").click();
  const clave = ((await page.locator("code").textContent()) ?? "").trim();
  await page.getByLabel("Código de 6 números").fill(codigoTotp(clave));
  await page.getByRole("button", { name: "Activar y entrar" }).click();
  await expect(page).toHaveURL("/admin");

  // Una pantalla que falla al pintarse, con un correo en el mensaje.
  const falla = `Prueba ${randomUUID()}`;
  await page.route(/\/assets\/tablero-[^/]+\.js$/, (ruta) =>
    ruta.fulfill({
      contentType: "text/javascript",
      body: `export default function T() { throw new Error("${falla} de ana@correo.test"); }`,
    }),
  );
  const anotado = page.waitForResponse("**/api/medicion");
  await page.getByRole("link", { name: "Ver el tablero" }).click();
  await expect(page.getByRole("heading", { name: "Algo salió mal" })).toBeVisible();
  expect((await anotado).status()).toBe(204);

  await page.goto("/admin/salud");
  const renglon = page.getByRole("listitem").filter({ hasText: falla });
  await expect(renglon).toContainText(`${falla} de [correo]`);
  await expect(renglon).toContainText("admin/tablero · /assets/tablero-");
  await expect(renglon).toContainText("1 vez");
  // Al salir de cada pantalla se mandó cuánto tardó.
  await expect(async () => {
    await page.reload();
    await expect(page.getByRole("listitem").filter({ hasText: "Tarda en aparecer" })).toContainText(
      / s(Dentro|Fuera) de la meta/,
      { timeout: 1000 },
    );
  }).toPass();
});

test("la sesión de un administrador dura máximo 12 horas", async ({ page, cuentas }) => {
  const HORA = 3600;
  await entrarAlPanel(page, await cuentas.crear("admin"));
  // Lleva 11 horas, con el token recién renovado: sigue.
  await envejecerSesion(page, ({ creadaEn }) => ({ creadaEn: creadaEn - 11 * HORA }));
  await page.goto("/admin/usuarios");
  await expect(page).toHaveURL("/admin/usuarios");
  // Lleva 13: a entrar, y de regreso a donde iba.
  await envejecerSesion(page, ({ creadaEn }) => ({ creadaEn: creadaEn - 2 * HORA }));
  await page.goto("/admin/usuarios");
  await expect(page).toHaveURL("/entrar?siguiente=%2Fadmin%2Fusuarios");
  expect(await page.context().cookies()).toEqual(
    expect.not.arrayContaining([expect.objectContaining({ name: "__Host-sesion" })]),
  );
});

test("sin usarla, la sesión de un administrador se cierra y las demás no", async ({
  browser,
  page,
  cuentas,
}) => {
  const sinUsar = ({ expiraEn }: { expiraEn: number }) => ({ expiraEn: expiraEn - 2 * 3600 });
  await entrarAlPanel(page, await cuentas.crear("admin"));
  await envejecerSesion(page, sinUsar);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/entrar/);

  const otra = await (await browser.newContext()).newPage();
  await entrar(otra, await cuentas.crear("candidato"), "/cuenta");
  await expect(otra).toHaveURL("/cuenta");
  await envejecerSesion(otra, sinUsar);
  await otra.goto("/cuenta");
  await expect(otra).toHaveURL("/cuenta");
  await otra.context().close();
});

test("los intentos de entrar que fallan se cuentan, sin decir de quién", async ({
  browser,
  page,
  cuentas,
}) => {
  await entrarAlPanel(page, await cuentas.crear("admin"));
  const renglon = page.getByRole("listitem").filter({ hasText: "Contraseña equivocada" });
  const cuantos = async () => {
    await page.goto("/admin/salud");
    return Number(((await renglon.locator("span").last().textContent()) ?? "").replaceAll(",", ""));
  };
  const antes = await cuantos();

  const persona = await cuentas.crear("candidato");
  const otra = await (await browser.newContext()).newPage();
  await entrar(otra, { ...persona, contrasena: "no-es-esta-12345" });
  await expect(otra.getByText("El correo o la contraseña no coinciden.")).toBeVisible();
  await otra.context().close();

  expect(await cuantos()).toBeGreaterThan(antes);
  await expect(renglon).toContainText("en las últimas 24 horas");
  await expect(page.getByText(persona.correo)).toHaveCount(0);
});
