import { codigoDelCorreo, enlaceDelCorreo } from "../apoyo/correo";
import { entrar, esperarTurnstile, expect, test } from "../apoyo/prueba";

// Parte C: crear cuenta, entrar, salir y recuperar la contraseña (RF-01, RF-02).

test("crear cuenta con el código del correo, salir y volver a entrar", async ({
  page,
  cuentas,
}) => {
  const persona = cuentas.nueva();
  await page.goto("/registro");
  await esperarTurnstile(page);
  await page.getByLabel("Tu nombre").fill("Persona de Prueba");
  await page.getByLabel("Correo").fill(persona.correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(persona.contrasena);
  await page.getByLabel(/^Acepto el Aviso/).check();
  await page.getByLabel(/^Soy mayor/).check();
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();

  await expect(page.getByRole("heading", { name: "Te mandé un código" })).toBeVisible();
  // Con los 6 números se confirma solo.
  await page.getByLabel("Código de 6 números").fill(await codigoDelCorreo(persona.correo));
  await expect(page).toHaveURL("/candidato/cv/datos");

  // La sesión va en una cookie que el navegador no deja leer a la página.
  const cookie = (await page.context().cookies()).find((c) => c.name === "__Host-sesion");
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });

  await page.goto("/candidato");
  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL("/entrar");
  await page.goto("/candidato/vacantes");
  await expect(page).toHaveURL(/\/entrar/);
  await entrar(page, persona, "/avisos");
  await expect(page).toHaveURL("/avisos");
});

test("quien no confirmó su correo puede pedir otro código al entrar", async ({ page, cuentas }) => {
  const persona = cuentas.nueva();
  await page.goto("/registro");
  await esperarTurnstile(page);
  await page.getByLabel("Tu nombre").fill("Persona de Prueba");
  await page.getByLabel("Correo").fill(persona.correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(persona.contrasena);
  await page.getByLabel(/^Acepto el Aviso/).check();
  await page.getByLabel(/^Soy mayor/).check();
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await expect(page.getByRole("heading", { name: "Te mandé un código" })).toBeVisible();

  await entrar(page, persona);
  await expect(page.getByText("Tu cuenta todavía no está confirmada.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mandarme el código" })).toBeVisible();

  // Entrar con un código también confirma, y su contraseña sigue siendo la misma.
  const primero = await codigoDelCorreo(persona.correo);
  await page.goto(`/entrar/codigo?correo=${persona.correo}`);
  await esperarTurnstile(page);
  await page.getByRole("button", { name: "Mandarme el código" }).click();
  await expect(page.getByRole("heading", { name: "Revisa tu correo" })).toBeVisible();
  let codigo = primero;
  await expect(async () => {
    codigo = await codigoDelCorreo(persona.correo);
    expect(codigo).not.toBe(primero);
  }).toPass();
  await page.getByLabel("Código de 6 números").fill(codigo);
  await expect(page).toHaveURL("/candidato");
  await page.context().clearCookies();
  await entrar(page, persona, "/avisos");
  await expect(page).toHaveURL("/avisos");
});

test("recuperar la contraseña con el enlace del correo", async ({ page, cuentas }) => {
  const cuenta = await cuentas.crear("candidato");
  await page.goto("/recuperar");
  await esperarTurnstile(page);
  await page.getByLabel("Correo").fill(cuenta.correo);
  await page.getByRole("button", { name: "Enviarme el enlace" }).click();
  await expect(page.getByText("Revisa tu correo")).toBeVisible();

  const enlace = await enlaceDelCorreo(cuenta.correo);
  await page.goto(enlace);
  const nueva = { ...cuenta, contrasena: `${cuenta.contrasena}-nueva` };
  await page.getByLabel("Contraseña nueva", { exact: true }).fill(nueva.contrasena);
  await page.getByLabel("Repite tu contraseña nueva").fill(nueva.contrasena);
  await page.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(page).toHaveURL(/\/candidato/);

  await page.context().clearCookies();
  await entrar(page, cuenta);
  await expect(page.getByText("El correo o la contraseña no coinciden")).toBeVisible();
  await entrar(page, nueva);
  await expect(page).toHaveURL(/\/candidato/);
});

test("después de varios intentos seguidos hay que esperar", async ({ page, cuentas }) => {
  const { correo } = await cuentas.crear("candidato");
  await page.goto("/entrar");
  // Directo, sin la pantalla: el límite se cuenta por minuto y así caben todos en el mismo.
  const intentar = () =>
    page.evaluate(async (de) => {
      const respuesta = await fetch("/entrar", {
        method: "POST",
        body: new URLSearchParams({
          correo: de,
          contrasena: "esta-no-es-la-buena",
          "cf-turnstile-response": "prueba",
        }),
      });
      return (await respuesta.text()).includes("Hiciste muchos intentos");
    }, correo);

  let intentos = 1;
  // Son 5 por minuto. Si justo cambia el minuto a la mitad, la cuenta empieza otra vez.
  while (!(await intentar()) && intentos <= 11) intentos++;
  expect(intentos).toBeGreaterThan(5);
  expect(intentos).toBeLessThanOrEqual(11);
});

test("entrar con un código por correo, sin contraseña", async ({ page, cuentas }) => {
  const cuenta = await cuentas.crear("candidato");
  await page.goto("/entrar?siguiente=%2Favisos");
  await page.getByLabel("Correo").fill(cuenta.correo);
  await page.getByRole("link", { name: "Entrar con un código por correo" }).click();
  await expect(page.getByLabel("Correo")).toHaveValue(cuenta.correo);
  await esperarTurnstile(page);
  await page.getByLabel("Recordarme en este dispositivo").uncheck();
  await page.getByRole("button", { name: "Mandarme el código" }).click();
  await expect(page.getByRole("heading", { name: "Revisa tu correo" })).toBeVisible();

  const codigo = await codigoDelCorreo(cuenta.correo);
  await page.getByLabel("Código de 6 números").fill(codigo === "111111" ? "222222" : "111111");
  await expect(page.getByText("Ese código no coincide o ya venció.")).toBeVisible();
  await page.getByLabel("Código de 6 números").fill(codigo);
  await expect(page).toHaveURL("/avisos");
  const cookie = (await page.context().cookies()).find((c) => c.name === "__Host-sesion");
  expect(cookie?.expires, "sin recordar se cierra con el navegador").toBe(-1);
});

test("pedir un código no dice si la cuenta existe", async ({ page, cuentas }) => {
  const nadie = cuentas.nueva();
  await page.goto(`/entrar/codigo?correo=${nadie.correo}`);
  await esperarTurnstile(page);
  await page.getByRole("button", { name: "Mandarme el código" }).click();
  await expect(page.getByRole("heading", { name: "Revisa tu correo" })).toBeVisible();
  await page.getByLabel("Código de 6 números").fill("123456");
  await expect(page.getByText("Ese código no coincide o ya venció.")).toBeVisible();
});
