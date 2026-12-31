import { randomInt } from "node:crypto";
import {
  type Browser,
  type BrowserContext,
  test as base,
  expect,
  type Page,
} from "@playwright/test";
import { borrarCuenta, type Cuenta, crearCuenta, personaNueva } from "./base";
import { borrarCorreos } from "./correo";

type Apoyos = {
  /** Una dirección de internet por prueba, para que el límite de intentos no las mezcle. */
  conexionPropia: undefined;
  /** Cuentas que se borran solas al terminar, pase o falle la prueba. */
  cuentas: {
    nueva: () => Cuenta;
    crear: (rol: "candidato" | "empresa" | "admin") => Promise<Cuenta>;
  };
};

/** Para otro navegador dentro de la misma prueba: sin esto, todos comparten el límite de intentos. */
export async function desdeOtraConexion(
  context: BrowserContext,
  baseURL = "http://localhost:5173",
) {
  // 198.18.0.0/15 está reservada para pruebas. En internet este encabezado lo pone Cloudflare
  // y nadie lo puede cambiar. Solo va a la app, no a Turnstile.
  const ip = `198.18.${randomInt(256)}.${randomInt(1, 255)}`;
  await context.route(`${baseURL}/**`, (ruta) =>
    ruta.continue({ headers: { ...ruta.request().headers(), "CF-Connecting-IP": ip } }),
  );
}

/** Otra persona en otro navegador, con su propia conexión. Ciérrala con `page.context().close()`. */
export async function otraVentana(browser: Browser): Promise<Page> {
  const contexto = await browser.newContext();
  await desdeOtraConexion(contexto);
  return contexto.newPage();
}

/**
 * Los límites de peticiones se cuentan por minuto de reloj. Si a este minuto le queda menos de lo que
 * tarda la prueba, espera al siguiente: si no, la cuenta empezaría de cero a la mitad.
 */
export async function conMinutoPorDelante(segundos: number): Promise<void> {
  const falta = 60_000 - (Date.now() % 60_000);
  if (falta < segundos * 1000) await new Promise((listo) => setTimeout(listo, falta + 250));
}

export const test = base.extend<Apoyos>({
  conexionPropia: [
    async ({ context, baseURL }, usar) => {
      await desdeOtraConexion(context, baseURL);
      await usar(undefined);
    },
    { auto: true },
  ],

  // biome-ignore lint/correctness/noEmptyPattern: Playwright exige desestructurar aunque no use nada.
  cuentas: async ({}, usar) => {
    const creadas: Cuenta[] = [];
    const anotar = (cuenta: Cuenta) => {
      creadas.push(cuenta);
      return cuenta;
    };
    await usar({
      nueva: () => anotar(personaNueva()),
      crear: async (rol) => anotar(await crearCuenta(rol)),
    });
    for (const cuenta of creadas) {
      await borrarCuenta(cuenta);
      await borrarCorreos(cuenta.correo);
    }
  },
});

/** Espera a que Turnstile (con la llave de prueba de Cloudflare) dé su visto bueno. */
export async function esperarTurnstile(page: Page): Promise<void> {
  await expect(page.locator('[name="cf-turnstile-response"]')).toHaveValue(/.+/, {
    timeout: 20_000,
  });
}

/** Llena "Inicia sesión" y toca Entrar. No espera el resultado: eso lo revisa cada prueba. */
export async function entrar(page: Page, cuenta: Cuenta, siguiente?: string): Promise<void> {
  await page.goto(siguiente ? `/entrar?siguiente=${encodeURIComponent(siguiente)}` : "/entrar");
  await esperarTurnstile(page);
  await page.getByLabel("Correo").fill(cuenta.correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(cuenta.contrasena);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}

export { expect };
