import { problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { vacantesSinCuenta } from "../apoyo/base";
import { expect, test } from "../apoyo/prueba";

// Parte C: páginas públicas de empleos (RF-94, D-161). Usa las vacantes de la semilla.

test("de un sector a un municipio y a crear la cuenta, sin entrar", async ({ page }) => {
  await page.goto("/empleos");
  await expect(page).toHaveTitle(/^Empleos en CDMX y Estado de México/);
  expect(await problemasDeAccesibilidad(page)).toEqual([]);
  await page.screenshot({ path: "resultados/empleos.png", fullPage: true });
  await page.getByRole("link", { name: /^Ver \d+ vacantes? de salud$/ }).click();

  await expect(page).toHaveURL("/empleos/salud");
  const lista = page.getByRole("region", { name: "Vacantes" }).getByRole("listitem");
  // Otras pruebas publican y borran vacantes al mismo tiempo: se cuenta otra vez hasta que coincida.
  await expect(async () => {
    const total = await vacantesSinCuenta("salud");
    expect(total, "la semilla trae vacantes de salud").toBeGreaterThan(0);
    await page.reload();
    const hoy = page.getByText(new RegExp(`^Hoy hay ${total} vacantes?\\.`));
    await expect(hoy).toBeVisible({ timeout: 1_000 });
    await expect(lista).toHaveCount(Math.min(total, 100), { timeout: 1_000 });
  }).toPass({ timeout: 25_000 });
  expect(await problemasDeAccesibilidad(page)).toEqual([]);
  await page.screenshot({ path: "resultados/empleos-salud.png", fullPage: true });

  const municipio = page.getByRole("navigation", { name: "Salud por municipio" }).getByRole("link");
  const [, nombre, cuantas] =
    /^(.*) \((\d+)\)$/.exec((await municipio.first().innerText()).trim()) ?? [];
  await municipio.first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Empleos de salud en ${nombre}`);
  await expect(lista).toHaveCount(Number(cuantas));
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    new RegExp(`${new URL(page.url()).pathname}$`),
  );
  expect(await problemasDeAccesibilidad(page)).toEqual([]);

  await page.getByRole("link", { name: "Crear mi cuenta para postularme" }).click();
  await expect(page).toHaveURL(/\/registro\?/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Guarda tu búsqueda");
});

test("lo que leen los buscadores", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.headers()["content-type"]).toContain("text/plain");
  // Es la app local: nada se registra.
  expect(await robots.text()).toBe("User-agent: *\nDisallow: /\n");

  const mapa = await request.get("/sitemap.xml");
  expect(mapa.headers()["content-type"]).toContain("application/xml");
  const rutas = [...(await mapa.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, url]) => new URL(url ?? "").pathname,
  );
  expect(rutas).toContain("/empleos/salud");
  const deMunicipio = rutas.find((r) => /^\/empleos\/salud\/./.test(r)) ?? "";
  for (const ruta of ["/empleos/salud", deMunicipio]) {
    const pagina = await request.get(ruta, { maxRedirects: 0 });
    expect(pagina.status(), ruta).toBe(200);
  }

  const enMayusculas = await request.get(
    deMunicipio.replace(/[^/]+$/, (slug) => slug.toUpperCase()),
    { maxRedirects: 0 },
  );
  expect(enMayusculas.status()).toBe(301);
  expect(enMayusculas.headers().location).toBe(deMunicipio);
  for (const ruta of ["/empleos/astronautas", "/empleos/salud/atlantida"]) {
    expect((await request.get(ruta)).status(), ruta).toBe(404);
  }
});
