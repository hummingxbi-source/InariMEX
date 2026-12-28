import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { otroDispositivo } from "../apoyo/base";
import { codigoDelCorreo } from "../apoyo/correo";
import { entrar, expect, test } from "../apoyo/prueba";
import { firmarComoResend } from "../apoyo/resend";

// Parte C: Mi cuenta (RF-06).

test("cambiar la contraseña desde la cuenta", async ({ page, cuentas }) => {
  const cuenta = await cuentas.crear("candidato");
  const sigueDentro = await otroDispositivo(cuenta);
  const nueva = { ...cuenta, contrasena: `${cuenta.contrasena}-nueva` };
  await entrar(page, cuenta, "/cuenta");
  await expect(page.getByText(cuenta.correo)).toBeVisible();
  await page.getByRole("link", { name: /^Cambiar mi contraseña/ }).click();

  const guardar = async (actual: string) => {
    await page.getByLabel("Tu contraseña actual").fill(actual);
    await page.getByLabel("Contraseña nueva", { exact: true }).fill(nueva.contrasena);
    await page.getByLabel("Repite tu contraseña nueva").fill(nueva.contrasena);
    await page.getByRole("button", { name: "Guardar contraseña" }).click();
  };
  await guardar("esta-no-es-la-buena");
  await expect(page.getByText("Esa no es tu contraseña. Vuelve a intentar")).toBeVisible();
  await guardar(cuenta.contrasena);
  await expect(page.getByText("Listo, ya cambiaste tu contraseña.")).toBeVisible();

  // Aquí sigue dentro y le llegó el aviso; el otro dispositivo ya no puede seguir.
  await page.goto("/avisos");
  await expect(page.getByText("Cambió la contraseña de tu cuenta de InariMex")).toBeVisible();
  expect(await sigueDentro()).toBe(false);

  await page.context().clearCookies();
  await entrar(page, cuenta);
  await expect(page.getByText("El correo o la contraseña no coinciden")).toBeVisible();
  await entrar(page, nueva);
  await expect(page).toHaveURL(/\/candidato/);
});

test("cambiar el correo con un código en cada buzón", async ({ page, cuentas }) => {
  const cuenta = await cuentas.crear("empresa");
  const nueva = { ...cuenta, correo: cuentas.nueva().correo };
  await entrar(page, cuenta, "/cuenta/correo");
  await page.getByLabel("Tu correo nuevo").fill(nueva.correo);
  await page.getByLabel("Tu contraseña").fill("esta-no-es-la-buena");
  await page.getByRole("button", { name: "Mandarme los códigos" }).click();
  await expect(page.getByText("Esa no es tu contraseña. Vuelve a intentar")).toBeVisible();
  await page.getByLabel("Tu contraseña").fill(cuenta.contrasena);
  await page.getByRole("button", { name: "Mandarme los códigos" }).click();

  await expect(page.getByText("Código 1 de 2")).toBeVisible();
  await page.getByLabel("Código de 6 números").fill(await codigoDelCorreo(cuenta.correo));
  await page.getByRole("button", { name: "Seguir" }).click();
  await expect(page.getByText("Código 2 de 2")).toBeVisible();
  await page.getByLabel("Código de 6 números").fill(await codigoDelCorreo(nueva.correo));
  await page.getByRole("button", { name: "Cambiar mi correo" }).click();

  await expect(page.getByText("Listo, ya cambiaste tu correo.")).toBeVisible();
  await expect(page.getByText(nueva.correo)).toBeVisible();

  await page.context().clearCookies();
  await entrar(page, cuenta);
  await expect(page.getByText("El correo o la contraseña no coinciden")).toBeVisible();
  await entrar(page, nueva, "/cuenta");
  await expect(page).toHaveURL("/cuenta");
});

test("descargar mis datos", async ({ page, cuentas }) => {
  const cuenta = await cuentas.crear("candidato");
  await entrar(page, cuenta, "/cuenta/datos");
  const boton = page.getByRole("button", { name: "Descargar mis datos" });
  await page.getByLabel("Tu contraseña").fill("esta-no-es-la-buena");
  await boton.click();
  await expect(page.getByText("Esa no es tu contraseña. Vuelve a intentar")).toBeVisible();

  await page.getByLabel("Tu contraseña").fill(cuenta.contrasena);
  const [descarga] = await Promise.all([page.waitForEvent("download"), boton.click()]);
  expect(descarga.suggestedFilename()).toBe("mis-datos-inarimex.txt");
  const texto = await readFile(await descarga.path(), "utf8");
  expect(texto).toContain(`Correo: ${cuenta.correo}`);
  expect(texto).toContain("TUS POSTULACIONES\r\n  Nada guardado.");
});

test("un correo que rebota se avisa en la cuenta y se puede reintentar", async ({
  page,
  cuentas,
}) => {
  const cuenta = await cuentas.crear("candidato");
  const cuerpo = JSON.stringify({
    type: "email.bounced",
    data: { email_id: randomUUID(), to: [cuenta.correo], bounce: { type: "Permanent" } },
  });
  const avisar = (firma: Record<string, string>) =>
    page.request.post("/api/correos", { data: cuerpo, headers: firma });
  expect((await avisar({})).status()).toBe(400);
  expect((await avisar(firmarComoResend(cuerpo))).status()).toBe(204);

  await entrar(page, cuenta, "/avisos");
  await page.getByText("No te llegan mis correos. Revisa tu dirección").click();
  await expect(page).toHaveURL("/cuenta");
  await expect(page.getByText("Tu buzón me regresó un correo.")).toBeVisible();
  const problemas = await problemasDeAccesibilidad(page);
  // El logo es de A y ya tiene su pedido (D-128).
  expect(problemas.filter((p) => !p.includes("Ir a mi inicio"))).toEqual([]);
  await page.getByRole("button", { name: "Volver a escribirme" }).click();
  await expect(page.getByText("Listo, vuelvo a escribirte a este correo.")).toBeVisible();
  await expect(page.getByText("Tu buzón me regresó un correo.")).toBeHidden();
});

test("entrar desde un dispositivo nuevo avisa; desde el mismo, no", async ({ page, cuentas }) => {
  const cuenta = await cuentas.crear("candidato");
  const aviso = page.getByText(/Entraron a tu cuenta desde Chrome/);
  const salir = () => page.context().clearCookies({ name: "__Host-sesion" });

  await entrar(page, cuenta, "/avisos");
  await expect(page).toHaveURL("/avisos");
  await expect(aviso).toHaveCount(0);
  await salir();
  await entrar(page, cuenta, "/avisos");
  await expect(page).toHaveURL("/avisos");
  await expect(aviso).toHaveCount(0);

  await page.context().clearCookies();
  await entrar(page, cuenta, "/avisos");
  await expect(page).toHaveURL("/avisos");
  await expect(aviso).toHaveCount(1);
});

test("ver y cerrar los dispositivos con mi cuenta abierta", async ({ page, cuentas }) => {
  const cuenta = await cuentas.crear("candidato");
  const uno = await otroDispositivo(cuenta);
  const dos = await otroDispositivo(cuenta);
  await entrar(page, cuenta, "/cuenta");
  await page.getByRole("link", { name: /^Mis dispositivos/ }).click();

  const lista = page.getByRole("main").getByRole("listitem");
  await expect(lista).toHaveCount(3);
  await expect(lista.first()).toContainText("Es el que usas ahora");
  // El último en entrar va primero.
  await page.getByRole("button", { name: "Cerrar Otro dispositivo" }).first().click();
  await expect(lista).toHaveCount(2);
  await expect(page.getByText("Listo. Ahí ya no se puede usar tu cuenta.")).toBeVisible();
  expect(await dos()).toBe(false);
  expect(await uno()).toBe(true);

  await otroDispositivo(cuenta);
  await page.reload();
  await page.getByRole("button", { name: "Cerrar todos los demás" }).click();
  await expect(page.getByText("Tu cuenta solo está abierta en este dispositivo.")).toBeVisible();
  await expect(lista).toHaveCount(1);
  expect(await uno()).toBe(false);
});
