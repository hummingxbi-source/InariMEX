import { otroDispositivo } from "../apoyo/base";
import { entrar, expect, test } from "../apoyo/prueba";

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
