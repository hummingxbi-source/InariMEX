import { randomUUID } from "node:crypto";
import type { APIRequestContext, APIResponse, Page } from "@playwright/test";
import { borrarEmpresa, comoPersona } from "../apoyo/base";
import { preparar } from "../apoyo/escenario";
import { conMinutoPorDelante, desdeOtraConexion, entrar, expect, test } from "../apoyo/prueba";
import { rutasDeLaApp } from "../apoyo/rutas";

// Parte C: la app vista por alguien que quiere hacerle daño (RNF-30, D-165). Pide las direcciones a
// mano, sin pasar por las pantallas. Las rutas salen de la app: una nueva queda cubierta sola.

const AJENO = "https://sitio-ajeno.example";

/** Todas las direcciones de la app, con datos inventados en lo variable. */
const TODAS = rutasDeLaApp().map(({ patron }) =>
  patron
    .replace(/\/:\w+\?/g, "")
    .replace("*", "x")
    .replace(/:\w+/g, () => randomUUID()),
);
/** Debajo de una parte privada, pero abiertas a propósito (rutas-con-permiso.test.ts). */
const ABIERTAS = /^\/(avisos\/baja|empresa\/mapa|cuenta\/borrada|video\/simulador)/;
const PRIVADAS = TODAS.filter(
  (r) =>
    /^\/(avisos|cuenta|reportar|video|candidato|empresa|admin)(\/|$)/.test(r) && !ABIERTAS.test(r),
);
/** Las llaman desde otros servidores, con llave o firma. El simulador de video solo existe en local. */
const DESDE_FUERA = /^\/(avisos\/baja|api\/correos|video\/simulador)/;

/** Lo que nunca debe salir en una respuesta: rastros del código, de la base o de una llave. */
const DETALLES =
  /\n\s+at \w|node_modules|\.server\.ts|PGRST\d|SQLSTATE|violates|supabase_|SUPABASE_|service_role|postgres:\/\//;

/** Pide sin seguir los envíos a otra página y avisa cuáles no cumplen. */
async function malas(
  rutas: string[],
  pedir: (ruta: string) => Promise<APIResponse>,
  bien: (r: APIResponse, cuerpo: string) => boolean,
): Promise<string[]> {
  const mal: string[] = [];
  for (let i = 0; i < rutas.length; i += 8) {
    const tanda = rutas.slice(i, i + 8).map(async (ruta) => {
      const r = await pedir(ruta);
      if (bien(r, await r.text())) return;
      mal.push(`${ruta} contestó ${r.status()} ${r.headers().location ?? ""}`);
    });
    await Promise.all(tanda);
  }
  return mal;
}
const sinSeguir = { maxRedirects: 0 } as const;
const aEntrar = (r: APIResponse) =>
  r.status() === 401 ||
  ([302, 303].includes(r.status()) && /^\/entrar(\?|$)/.test(r.headers().location ?? ""));

test.beforeEach(({ isMobile: _ }, info) => {
  test.skip(info.project.name !== "escritorio", "No depende del tamaño de la pantalla");
});

test("sin cuenta, nada privado contesta", async ({ request }) => {
  expect(PRIVADAS.length).toBeGreaterThan(80);
  // La campana no manda a nadie a entrar: sin cuenta dice cero.
  const campana = "/avisos/cuantos";
  expect(await (await request.get(campana)).json()).toEqual({ cuantos: 0 });
  const pantallas = PRIVADAS.filter((r) => r !== campana);
  // 400 y 404 son de las que solo reciben datos; las descargas mandan a su página, también privada.
  const nada = (r: APIResponse) =>
    aEntrar(r) ||
    [400, 404].includes(r.status()) ||
    (r.status() === 302 && pantallas.includes(r.headers().location ?? ""));
  const pedir = (r: string) => request.get(r, sinSeguir);
  expect(await malas(pantallas, pedir, nada)).toEqual([]);
  // Casi todas mandan a entrar: que no conteste 400 una pantalla por otra razón.
  const sinPantalla = (await malas(pantallas, pedir, aEntrar)).map((m) => m.split(" ")[0]);
  expect(sinPantalla.length).toBeLessThan(10);

  // Lo mismo, como lo pide la app al cambiar de pantalla.
  const datos = pantallas.filter((r) => !sinPantalla.includes(r)).map((r) => `${r}.data`);
  const sinDatos = (r: APIResponse, cuerpo: string) =>
    r.status() === 401 || (r.status() === 202 && cuerpo.includes("/entrar"));
  expect(await malas(datos, pedir, sinDatos)).toEqual([]);
});

test("cada respuesta lleva sus protecciones", async ({ request }) => {
  const protegida = (r: APIResponse) => {
    const h = r.headers();
    const html = h["content-type"]?.startsWith("text/html");
    const csp = h["content-security-policy"] ?? "";
    return (
      h["x-content-type-options"] === "nosniff" &&
      h["x-frame-options"] === "DENY" &&
      Boolean(h["referrer-policy"]) &&
      // Otros sitios no pueden leer nuestras respuestas.
      !h["access-control-allow-origin"] &&
      !h["x-powered-by"] &&
      (!html ||
        (/script-src 'nonce-[\w+/=]{20,}' 'strict-dynamic'/.test(csp) &&
          csp.includes("frame-ancestors 'none'") &&
          csp.includes("object-src 'none'")))
    );
  };
  const pedir = (ruta: string) => request.get(ruta, { ...sinSeguir, headers: { Origin: AJENO } });
  expect(await malas([...TODAS, "/no-existe"], pedir, protegida)).toEqual([]);

  // El permiso para los scripts cambia en cada respuesta: uno viejo no sirve.
  const nonce = async () =>
    /'nonce-([^']+)'/.exec(
      (await request.get("/")).headers()["content-security-policy"] ?? "",
    )?.[1];
  expect(await nonce()).not.toBe(await nonce());
});

test("otro sitio no puede mandar nada en tu nombre", async ({ page, cuentas }) => {
  const cuenta = await cuentas.crear("candidato");
  await entrar(page, cuenta, "/avisos");
  await expect(page).toHaveURL("/avisos");
  const rutas = TODAS.filter((r) => !DESDE_FUERA.test(r));
  // 400: React Router la rechaza primero. 403: nosotros. 405: esa pantalla no recibe nada.
  // Las dos descargas regresan a su página con un error.
  const rechazada = (r: APIResponse) =>
    [400, 403, 405].includes(r.status()) || /\?error=/.test(r.headers().location ?? "");
  const mandar = (origen: string | undefined, form: Record<string, string>) => (ruta: string) =>
    page.request.post(ruta, {
      ...sinSeguir,
      form,
      headers: origen ? { Origin: origen } : {},
    });
  for (const origen of [AJENO, "null"]) {
    expect(await malas(rutas, mandar(origen, { accion: "x" }), rechazada)).toEqual([]);
  }

  // Con todo lo demás correcto, lo único que cambia es de dónde viene: solo la nuestra entrega.
  const conClave = { contrasena: cuenta.contrasena };
  const descarga = "/cuenta/datos/archivo";
  for (const origen of [AJENO, "null", undefined]) {
    const r = await mandar(origen, conClave)(descarga);
    expect(r.status(), String(origen)).not.toBe(200);
    expect(await r.text()).not.toContain(cuenta.correo);
  }
  const propia = await mandar("http://localhost:5173", conClave)(descarga);
  expect(propia.status()).toBe(200);
  expect(await propia.text()).toContain(cuenta.correo);
});

test("los errores no cuentan cómo está hecha la app", async ({ page, request, cuentas }) => {
  await entrar(page, await cuentas.crear("candidato"), "/avisos");
  await expect(page).toHaveURL("/avisos");
  const raras = [
    "/candidato/vacantes/no-es-un-id",
    "/candidato/postulaciones/'%20or%201=1--",
    "/candidato/vacantes?q=%00&sector[]=x&sector=y&sueldo=1e999",
    `/candidato/vacantes?q=${"a".repeat(3000)}`,
    "/empleos/%3Cscript%3Ealert(1)%3C/script%3E",
    "/empleos/salud/..%2f..%2fetc%2fpasswd",
    "/video/%27",
    "/reportar/__proto__/constructor",
    "/avisos/baja/%F0%9F%A6%8A",
    "/%E0%A4%A",
  ];
  const discreta = (_: APIResponse, cuerpo: string) =>
    !DETALLES.test(cuerpo) && !cuerpo.includes("<script>alert(1)");
  expect(await malas(raras, (r) => page.request.get(r, sinSeguir), discreta)).toEqual([]);
  const sinFalla = (r: APIResponse) => r.status() < 500;
  expect(await malas(raras, (r) => page.request.get(r, sinSeguir), sinFalla)).toEqual([]);

  // El aviso de Resend, mal formado y sin firma.
  const roto = await request.post("/api/correos", { data: "{no es json", ...sinSeguir });
  expect([400, 401, 403, 503]).toContain(roto.status());
  expect(await roto.text()).not.toMatch(DETALLES);
});

test("los archivos internos no se descargan", async ({ request }) => {
  const internos = [
    "/.env",
    "/.dev.vars",
    "/.git/config",
    "/.git/HEAD",
    "/package.json",
    "/wrangler.jsonc",
    "/wrangler.json",
    "/server/index.js",
    "/build/server/index.js",
    "/assets/",
  ];
  expect(
    await malas(
      internos,
      (r) => request.get(r),
      (r) => r.status() === 404,
    ),
  ).toEqual([]);

  // Ni el código original, ni un secreto dentro de lo que sí baja el navegador.
  const inicio = await (await request.get("/entrar")).text();
  const guiones = [...new Set(inicio.match(/\/assets\/[\w.-]+\.js/g))];
  expect(guiones.length).toBeGreaterThan(3);
  expect(
    await malas(
      guiones,
      (r) => request.get(r),
      (_, c) => !DETALLES.test(c) && !c.includes("sourceMappingURL"),
    ),
  ).toEqual([]);
  expect(
    await malas(
      guiones.map((g) => `${g}.map`),
      (r) => request.get(r),
      (r) => r.status() === 404,
    ),
  ).toEqual([]);
});

test("al entrar no te manda a otro sitio", async ({ page, cuentas }) => {
  const cuenta = await cuentas.crear("candidato");
  for (const siguiente of [AJENO, "//sitio-ajeno.example", "/\\sitio-ajeno.example"]) {
    await page.context().clearCookies();
    await entrar(page, cuenta, siguiente);
    await expect(page).toHaveURL(/^http:\/\/localhost:5173\/candidato/);
  }
});

test("cada quien ve solo lo suyo", async ({ browser, cuentas }) => {
  test.setTimeout(90_000);
  const [deAna, deBeto, deLaura, deOtra, admin] = await Promise.all([
    cuentas.crear("candidato"),
    cuentas.crear("candidato"),
    cuentas.crear("empresa"),
    cuentas.crear("empresa"),
    cuentas.crear("admin"),
  ]);
  const empresa = randomUUID();
  const navegador = async (): Promise<Page> => {
    const context = await browser.newContext();
    await desdeOtraConexion(context);
    return context.newPage();
  };
  const abrir = async (cuenta: typeof deAna, ruta: string): Promise<Page> => {
    const page = await navegador();
    await entrar(page, cuenta, ruta);
    await expect(page).not.toHaveURL(/\/entrar/);
    return page;
  };
  try {
    const { postulacion, vacante } = await preparar(
      empresa,
      await comoPersona(deAna),
      await comoPersona(deLaura),
    );
    const ana = await abrir(deAna, "/candidato");
    const beto = await abrir(deBeto, "/avisos");
    const laura = await abrir(deLaura, "/empresa");
    const otra = await abrir(deOtra, "/avisos");
    const pide = (de: Page | APIRequestContext) => (ruta: string) =>
      ("request" in de ? de.request : de).get(ruta, sinSeguir);
    const abre = (r: APIResponse) => r.status() === 200;
    const noAbre = (r: APIResponse, cuerpo: string) =>
      r.status() !== 200 && !cuerpo.includes("Enfermería de prueba");

    // Sus dueñas sí las abren: así se sabe que las direcciones son buenas.
    const deLaEmpresa = [
      `/empresa/vacantes/${vacante}`,
      `/empresa/vacantes/${vacante}/puesto`,
      `/empresa/vacantes/${vacante}/postulantes`,
      `/empresa/vacantes/${vacante}/postulantes/${postulacion}`,
    ];
    expect(await malas(deLaEmpresa, pide(laura), abre)).toEqual([]);
    expect(await malas([`/candidato/postulaciones/${postulacion}`], pide(ana), abre)).toEqual([]);

    // Otra empresa y otro candidato, no.
    expect(await malas(deLaEmpresa, pide(otra), noAbre)).toEqual([]);
    expect(await malas([`/candidato/postulaciones/${postulacion}`], pide(beto), noAbre)).toEqual(
      [],
    );

    // Ni nadie entra a la parte de otro.
    const de = (parte: string) => PRIVADAS.filter((r) => r.startsWith(parte));
    expect(await malas([...de("/empresa"), ...de("/admin")], pide(beto), noAbre)).toEqual([]);
    expect(await malas([...de("/candidato"), ...de("/admin")], pide(laura), noAbre)).toEqual([]);

    // Un administrador con contraseña pero sin su segundo factor tampoco pasa.
    const sinFactor = await navegador();
    await entrar(sinFactor, admin);
    await expect(sinFactor).toHaveURL(/segundo-factor/);
    const panel = de("/admin").filter((r) => r !== "/admin/segundo-factor");
    expect(await malas(panel, pide(sinFactor), noAbre)).toEqual([]);
  } finally {
    await borrarEmpresa(empresa);
  }
});

test("una cookie copiada deja de servir al salir", async ({ page, request, cuentas }) => {
  await entrar(page, await cuentas.crear("candidato"), "/avisos");
  await expect(page).toHaveURL("/avisos");
  const cookies = await page.context().cookies();
  const copia = `__Host-sesion=${cookies.find((c) => c.name === "__Host-sesion")?.value}`;
  const conLaCopia = (ruta: string) =>
    request.get(ruta, { ...sinSeguir, headers: { Cookie: copia } });
  const rutas = ["/candidato", "/candidato/cv/datos", "/avisos", "/cuenta/dispositivos"];
  expect(await malas(rutas, conLaCopia, (r) => r.status() === 200)).toEqual([]);

  await page.goto("/candidato");
  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL("/entrar");
  expect(await malas(rutas, conLaCopia, aEntrar)).toEqual([]);
});

test("una sesión alterada no abre nada", async ({ page, cuentas }) => {
  await entrar(page, await cuentas.crear("candidato"), "/avisos");
  await expect(page).toHaveURL("/avisos");
  const cookies = await page.context().cookies();
  const sesion = cookies.find((c) => c.name === "__Host-sesion");
  if (!sesion) throw new Error("No hay sesión");
  const medio = Math.floor(sesion.value.length / 2);
  const otra = sesion.value[medio] === "A" ? "B" : "A";
  const valor = sesion.value.slice(0, medio) + otra + sesion.value.slice(medio + 1);
  await page.context().addCookies([{ ...sesion, value: valor }]);
  expect(aEntrar(await page.request.get("/avisos", sinSeguir))).toBe(true);
});

test("una cuenta no puede saturar la app", async ({ page, cuentas }) => {
  test.setTimeout(180_000);
  await entrar(page, await cuentas.crear("candidato"), "/cuenta");
  await expect(page).toHaveURL("/cuenta");

  // 60 envíos por minuto (D-170).
  await conMinutoPorDelante(20);
  const enviar = () =>
    page.request.post("/avisos/cuantos", { headers: { Origin: "http://localhost:5173" } });
  const envios = await Promise.all(Array.from({ length: 75 }, enviar));
  expect(envios.filter((r) => r.status() === 429).length).toBeGreaterThanOrEqual(10);
  // Leer va por su cuenta: la persona puede seguir viendo la app.
  await page.goto("/cuenta");
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Espera un minuto");

  // 600 lecturas por minuto.
  await conMinutoPorDelante(45);
  for (let vuelta = 0; vuelta < 13; vuelta++) {
    await Promise.all(Array.from({ length: 50 }, () => page.request.get("/avisos/cuantos")));
  }
  // Al cambiar de pantalla dentro de la app, y al abrirla de cero.
  await page.getByRole("link", { name: /dispositivos/i }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Espera un minuto");
  await page.goto("/cuenta");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Espera un minuto");
});
