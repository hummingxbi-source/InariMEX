import { describe, expect, it } from "vitest";
import { cookieDeSesion, NoAutenticado, sesionDesdeTokens } from "../../../server/nucleo";
import { entornoDePrueba, tokensDe } from "../../../server/nucleo/pruebas/apoyo";
import { errorConEncabezados, errorDeCarga } from "./acceso.server";
import { loader as cargarBitacora } from "./bitacora";
import { action as accionPesos, loader as cargarPesos } from "./coincidencia";
import { loader as cargarDocumento } from "./documento";
import { action as accionEmpresa, loader as cargarEmpresa } from "./empresa";
import { loader as cargarEvidencia } from "./evidencia";
import { loader as cargarExportar } from "./exportar";
import { action as accionExportar } from "./exportar-lista";
import { loader as cargarHeadhunting } from "./headhunting";
import { action as accionSolicitud, loader as cargarSolicitud } from "./headhunting-solicitud";
import { action as accionInicio, loader as cargarInicio } from "./inicio";
import { action as accionPre, loader as cargarPre } from "./pre-registros";
import { action as accionReporte, loader as cargarReporte } from "./reporte";
import { action as accionRevision, loader as cargarRevision } from "./revision";
import { loader as cargarSalud } from "./salud";
import { action as accionFactor, loader as cargarFactor } from "./segundo-factor";
import { action as accionTablero, loader as cargarTablero } from "./tablero";
import { action as accionUsuario, loader as cargarUsuario } from "./usuario";
import { action as accionUsuarios, loader as cargarUsuarios } from "./usuarios";

// Quién pasa y quién no a /admin. Ninguna de estas pruebas necesita Supabase: si alguna llegara a
// la base, fallaría por red.

const ORIGEN = "https://app.inarimex.test";
const EXP = Math.floor(Date.now() / 1000) + 3600;

type Quien = { rol: "candidato" | "empresa" | "admin"; aal?: "aal1" | "aal2" };

async function argumentos(
  ruta: string,
  { quien, cuerpo, origen = ORIGEN }: { quien?: Quien; cuerpo?: object; origen?: string } = {},
) {
  const encabezados = new Headers();
  if (quien) {
    const sesion = sesionDesdeTokens(tokensDe({ ...quien, exp: EXP }), { recordar: false });
    if (!sesion) throw new Error("sesión de prueba inválida");
    const [par] = (await cookieDeSesion(sesion, entornoDePrueba.SESION_SECRETO)).split(";");
    encabezados.set("Cookie", par ?? "");
  }
  if (cuerpo) encabezados.set("Origin", origen);
  return {
    request: new Request(`${ORIGEN}${ruta}`, {
      method: cuerpo ? "POST" : "GET",
      headers: encabezados,
      ...(cuerpo ? { body: new URLSearchParams({ ...cuerpo }) } : {}),
    }),
    params: {},
    context: { cloudflare: { env: entornoDePrueba } },
    // biome-ignore lint/suspicious/noExplicitAny: argumentos mínimos de una ruta en pruebas
  } as any;
}

async function destinoDe(promesa: Promise<unknown>) {
  const r = (await promesa.catch((e: unknown) => e)) as Response;
  expect(r).toBeInstanceOf(Response);
  expect(r.status).toBe(302);
  return r.headers.get("Location");
}

async function correr(fn: () => unknown) {
  try {
    return await fn();
  } catch (lanzado) {
    return lanzado;
  }
}

async function estadoDe(promesa: Promise<unknown>) {
  return ((await promesa) as { init?: { status?: number } }).init?.status;
}

describe("/admin", () => {
  it.each<[string, Quien | undefined, string]>([
    ["sin sesión", undefined, "/entrar?siguiente=%2Fadmin"],
    ["un candidato", { rol: "candidato" }, "/candidato"],
    ["una empresa", { rol: "empresa" }, "/empresa"],
    ["una empresa con segundo factor", { rol: "empresa", aal: "aal2" }, "/empresa"],
    [
      "un administrador sin segundo factor",
      { rol: "admin" },
      "/admin/segundo-factor?siguiente=%2Fadmin",
    ],
  ])("%s no entra", async (_caso, quien, destino) => {
    const args = await argumentos("/admin", quien ? { quien } : {});
    expect(await destinoDe(cargarInicio(args))).toBe(destino);
    const cambio = await argumentos("/admin", {
      ...(quien ? { quien } : {}),
      cuerpo: { administracion: "nunca" },
    });
    expect(await destinoDe(accionInicio(cambio))).toBe(destino);
  });

  it.each([
    ["otro sitio", "https://malo.test", 403],
    ["una opción inventada", ORIGEN, 400],
  ])("no cambia el correo de avisos con %s", async (_caso, origen, estado) => {
    const cuerpo = { administracion: "a veces" };
    const args = await argumentos("/admin", {
      quien: { rol: "admin", aal: "aal2" },
      cuerpo,
      origen,
    });
    expect(await estadoDe(accionInicio(args))).toBe(estado);
  });
});

describe("/admin/empresas/:id", () => {
  const ID = "e1000000-0000-4000-8000-000000000012";
  const RUTA = `/admin/empresas/${ID}`;
  const con = async (ruta: string, opciones: Parameters<typeof argumentos>[1], params = {}) => ({
    ...(await argumentos(ruta, opciones)),
    params: { id: ID, documento: "frente", ...params },
  });
  const NADIE: [string, Quien, string][] = [
    ["una empresa", { rol: "empresa" }, "/empresa"],
    ["un candidato", { rol: "candidato", aal: "aal2" }, "/candidato"],
    [
      "un administrador sin segundo factor",
      { rol: "admin" },
      `/admin/segundo-factor?siguiente=${encodeURIComponent(RUTA)}`,
    ],
  ];

  it.each(NADIE)("%s no ve el expediente", async (_caso, quien, destino) => {
    expect(await destinoDe(cargarEmpresa(await con(RUTA, { quien })))).toBe(destino);
  });

  it.each(NADIE)("%s no ve la INE", async (_caso, quien, destino) => {
    expect(await destinoDe(cargarDocumento(await con(RUTA, { quien })))).toBe(destino);
  });

  it.each(NADIE)("%s no resuelve", async (_caso, quien, destino) => {
    const args = await con(RUTA, { quien, cuerpo: { intento: "resolver" } });
    expect(await destinoDe(accionEmpresa(args))).toBe(destino);
  });

  const admin: Quien = { rol: "admin", aal: "aal2" };

  it("rechaza decisiones mandadas desde otro sitio", async () => {
    const cuerpo = { intento: "resolver" };
    const args = await con(RUTA, { quien: admin, cuerpo, origen: "https://sitio-malo.test" });
    expect(await estadoDe(accionEmpresa(args))).toBe(403);
  });

  it("rechaza una decisión incompleta antes de llegar a la base", async () => {
    const cuerpo = { intento: "resolver", tipo: "organizacion", id: ID, version: "1" };
    expect(await estadoDe(accionEmpresa(await con(RUTA, { quien: admin, cuerpo })))).toBe(400);
  });

  it("un id que no es UUID es 404", async () => {
    const args = await con(RUTA, { quien: admin }, { id: "../otra" });
    expect(((await cargarDocumento(args)) as Response).status).toBe(404);
    expect(await correr(() => cargarEmpresa(args))).toMatchObject({ init: { status: 404 } });
  });
});

describe("/admin/tablero", () => {
  const con = async (opciones: Parameters<typeof argumentos>[1]) => ({
    ...(await argumentos("/admin/tablero", opciones)),
    params: {},
  });
  const cuerpo = { empresas: "5", candidatos: "80" };

  it.each<[Quien, string]>([
    [{ rol: "empresa", aal: "aal2" }, "/empresa"],
    [{ rol: "admin" }, "/admin/segundo-factor?siguiente=%2Fadmin%2Ftablero"],
  ])("sin ser administrador con segundo factor no se ve ni se cambia: %j", async (quien, a) => {
    expect(await destinoDe(cargarTablero(await con({ quien })))).toBe(a);
    expect(await destinoDe(accionTablero(await con({ quien, cuerpo })))).toBe(a);
  });

  it("rechaza una meta inválida y otro origen antes de llegar a la base", async () => {
    const quien: Quien = { rol: "admin", aal: "aal2" };
    const mala = { ...cuerpo, empresas: "0" };
    expect(await estadoDe(accionTablero(await con({ quien, cuerpo: mala })))).toBe(400);
    const origen = "https://sitio-malo.test";
    expect(await estadoDe(accionTablero(await con({ quien, cuerpo, origen })))).toBe(403);
  });
});

describe("/admin/salud", () => {
  it.each<[Quien, string]>([
    [{ rol: "candidato" }, "/candidato"],
    [{ rol: "admin" }, "/admin/segundo-factor?siguiente=%2Fadmin%2Fsalud"],
  ])("solo la ve un administrador con segundo factor: %j", async (quien, a) => {
    const args = { ...(await argumentos("/admin/salud", { quien })), params: {} };
    expect(await destinoDe(cargarSalud(args))).toBe(a);
  });
});

describe("/admin/coincidencia", () => {
  const con = (opciones: Parameters<typeof argumentos>[1]) =>
    argumentos("/admin/coincidencia", opciones);
  const cuerpo = {
    zona: "25",
    turno: "20",
    sueldo: "20",
    habilidades: "20",
    experiencia: "10",
    escolaridad: "5",
  };

  it.each<[Quien, string]>([
    [{ rol: "candidato" }, "/candidato"],
    [{ rol: "empresa", aal: "aal2" }, "/empresa"],
    [{ rol: "admin" }, "/admin/segundo-factor?siguiente=%2Fadmin%2Fcoincidencia"],
  ])("sin ser administrador con segundo factor no se ve ni se cambia: %j", async (quien, a) => {
    expect(await destinoDe(cargarPesos(await con({ quien })))).toBe(a);
    expect(await destinoDe(accionPesos(await con({ quien, cuerpo })))).toBe(a);
  });

  it("rechaza pesos que no suman 100 y otro origen antes de llegar a la base", async () => {
    const quien: Quien = { rol: "admin", aal: "aal2" };
    const mala = { ...cuerpo, zona: "30" };
    expect(await estadoDe(accionPesos(await con({ quien, cuerpo: mala })))).toBe(400);
    const origen = "https://sitio-malo.test";
    expect(await estadoDe(accionPesos(await con({ quien, cuerpo, origen })))).toBe(403);
  });
});

describe("/admin/reportes/:id", () => {
  const id = "e2000000-0000-4000-8000-000000000002";
  const con = async (opciones: Parameters<typeof argumentos>[1]) => ({
    ...(await argumentos(`/admin/reportes/${id}`, opciones)),
    params: { id },
  });
  const cuerpo = { intento: "resolver", resultado: "procede", nota: "Lo revisé" };

  it.each<[Quien, string]>([
    [{ rol: "empresa", aal: "aal2" }, "/empresa"],
    [{ rol: "admin" }, `/admin/segundo-factor?siguiente=%2Fadmin%2Freportes%2F${id}`],
  ])("sin ser administrador con segundo factor no se ve ni se cierra: %j", async (quien, a) => {
    expect(await destinoDe(cargarReporte(await con({ quien })))).toBe(a);
    expect(await destinoDe(accionReporte(await con({ quien, cuerpo })))).toBe(a);
    const foto = { ...(await con({ quien })), params: { id, archivo: id } };
    expect(await destinoDe(cargarEvidencia(foto))).toBe(a);
  });

  it("una foto con un nombre raro es 404, sin llegar a Storage", async () => {
    const args = await con({ quien: { rol: "admin", aal: "aal2" } });
    const foto = { ...args, params: { id, archivo: "../otro" } };
    expect(((await cargarEvidencia(foto)) as Response).status).toBe(404);
  });

  it.each([
    { ...cuerpo, nota: "" },
    { ...cuerpo, resultado: "quizá" },
    { intento: "vacante", estado: "pausada", nota: "" },
    { intento: "respuesta", respuesta: "otra" },
    { ...cuerpo, intento: "corregir", nota: "" },
    { ...cuerpo, intento: "corregir", resultado: "abierto" },
    { intento: "borrar" },
  ])("rechaza %j antes de llegar a la base", async (malo) => {
    const quien: Quien = { rol: "admin", aal: "aal2" };
    expect(await estadoDe(accionReporte(await con({ quien, cuerpo: malo })))).toBe(400);
  });
});

describe("/admin/headhunting", () => {
  const id = "e2000000-0000-4000-8000-000000000003";
  const con = async (opciones: Parameters<typeof argumentos>[1]) => ({
    ...(await argumentos(`/admin/headhunting/${id}`, opciones)),
    params: { id },
  });
  const cuerpo = { intento: "mover", de: "recibida", a: "en_busqueda" };

  it("solo un administrador con segundo factor la ve y la mueve", async () => {
    const quien: Quien = { rol: "empresa", aal: "aal2" };
    expect(await destinoDe(cargarHeadhunting(await con({ quien })))).toBe("/empresa");
    expect(await destinoDe(cargarSolicitud(await con({ quien })))).toBe("/empresa");
    expect(await destinoDe(accionSolicitud(await con({ quien, cuerpo })))).toBe("/empresa");
    const a = `/admin/segundo-factor?siguiente=%2Fadmin%2Fheadhunting%2F${id}`;
    expect(await destinoDe(accionSolicitud(await con({ quien: { rol: "admin" }, cuerpo })))).toBe(
      a,
    );
  });

  it.each([
    { ...cuerpo, a: "ganada" },
    { ...cuerpo, a: "cancelada", mensaje: " " },
    { ...cuerpo, de: "en_busqueda", a: "cerrada" },
    { ...cuerpo, resultado: "ganada" },
    { intento: "nota", nota: "" },
    { intento: "poner", nombre: "Ana", resumen: "Diez años de experiencia" },
    { intento: "quitar", posicion: "4" },
    { intento: "borrar" },
  ])("rechaza %j antes de llegar a la base", async (malo) => {
    const quien: Quien = { rol: "admin", aal: "aal2" };
    expect(await estadoDe(accionSolicitud(await con({ quien, cuerpo: malo })))).toBe(400);
  });
});

describe("/admin/pre-registros", () => {
  const RUTA = "/admin/pre-registros";
  const admin: Quien = { rol: "admin", aal: "aal2" };
  const vaciar = { intento: "vaciar", confirmo: "on" };

  it.each<[Quien, string]>([
    [{ rol: "empresa", aal: "aal2" }, "/empresa"],
    [{ rol: "admin" }, "/admin/segundo-factor?siguiente=%2Fadmin%2Fpre-registros"],
  ])(
    "sin ser administrador con segundo factor no se ve, importa ni vacía: %j",
    async (quien, a) => {
      expect(await destinoDe(cargarPre(await argumentos(RUTA, { quien })))).toBe(a);
      expect(await destinoDe(accionPre(await argumentos(RUTA, { quien, cuerpo: vaciar })))).toBe(a);
    },
  );

  it("rechaza otro sitio, vaciar sin confirmar, sin archivo y uno enorme", async () => {
    const origen = "https://sitio-malo.test";
    const conCuerpo = (cuerpo: object) => argumentos(RUTA, { quien: admin, cuerpo });
    const ajeno = await argumentos(RUTA, { quien: admin, cuerpo: vaciar, origen });
    expect(await estadoDe(accionPre(ajeno))).toBe(403);
    expect(await estadoDe(accionPre(await conCuerpo({ intento: "vaciar" })))).toBe(400);
    expect(await estadoDe(accionPre(await conCuerpo({ intento: "importar" })))).toBe(400);
    const enorme = await conCuerpo({ intento: "importar" });
    enorme.request.headers.set("Content-Length", String(50 * 1024 * 1024));
    expect(await accionPre(enorme)).toMatchObject({
      data: { campos: { archivo: expect.stringContaining("4 MB") } },
    });
  });
});

describe("/admin/exportar", () => {
  const bajar = async (lista: string, opciones: Parameters<typeof argumentos>[1]) => ({
    ...(await argumentos(`/admin/exportar/${lista}`, { cuerpo: {}, ...opciones })),
    params: { lista },
  });

  it.each<[Quien, string]>([
    [{ rol: "empresa", aal: "aal2" }, "/empresa"],
    [{ rol: "candidato", aal: "aal2" }, "/candidato"],
    [{ rol: "admin" }, "/admin/segundo-factor?siguiente=%2Fadmin%2Fexportar"],
  ])("sin ser administrador con segundo factor no se ve ni se baja: %j", async (quien, a) => {
    const args = { ...(await argumentos("/admin/exportar", { quien })), params: {} };
    expect(await destinoDe(cargarExportar(args))).toBe(a);
    const destino = await destinoDe(accionExportar(await bajar("candidatos", { quien })));
    expect(destino).toBe(quien.rol === "admin" ? `${a}%2Fcandidatos` : a);
  });

  it("no baja una lista que no existe ni lo que pide otro sitio", async () => {
    const quien: Quien = { rol: "admin", aal: "aal2" };
    const error = "/admin/exportar?error=1";
    expect(await destinoDe(accionExportar(await bajar("pagos", { quien })))).toBe(error);
    const origen = "https://sitio-malo.test";
    expect(await destinoDe(accionExportar(await bajar("candidatos", { quien, origen })))).toBe(
      error,
    );
  });
});

describe("/admin/bitacora", () => {
  it.each<[Quien, string]>([
    [{ rol: "empresa", aal: "aal2" }, "/empresa"],
    [{ rol: "admin" }, "/admin/segundo-factor?siguiente=%2Fadmin%2Fbitacora"],
  ])("sin ser administrador con segundo factor no se ve: %j", async (quien, destino) => {
    const args = { ...(await argumentos("/admin/bitacora", { quien })), params: {} };
    expect(await destinoDe(cargarBitacora(args))).toBe(destino);
  });
});

describe("/admin/usuarios", () => {
  const ID = "e1000000-0000-4000-8000-000000000012";
  const RUTA = `/admin/usuarios/${ID}`;
  const con = async (opciones: Parameters<typeof argumentos>[1], ruta = RUTA, id = ID) => ({
    ...(await argumentos(ruta, opciones)),
    params: { id },
  });
  const admin: Quien = { rol: "admin", aal: "aal2" };

  it.each<[string, Quien, (ruta: string) => string]>([
    ["un candidato", { rol: "candidato", aal: "aal2" }, () => "/candidato"],
    [
      "un administrador sin segundo factor",
      { rol: "admin" },
      (ruta) => `/admin/segundo-factor?siguiente=${encodeURIComponent(ruta)}`,
    ],
  ])("%s no busca, no ve y no cambia nada", async (_caso, quien, destino) => {
    const LISTA = "/admin/usuarios";
    const buscar = { buscar: "ana" };
    const borrar = { intento: "borrar", nota: "x", confirmo: "on" };
    expect(await destinoDe(cargarUsuarios(await con({ quien }, LISTA)))).toBe(destino(LISTA));
    expect(await destinoDe(accionUsuarios(await con({ quien, cuerpo: buscar }, LISTA)))).toBe(
      destino(LISTA),
    );
    expect(await destinoDe(cargarUsuario(await con({ quien })))).toBe(destino(RUTA));
    expect(await destinoDe(accionUsuario(await con({ quien, cuerpo: borrar })))).toBe(
      destino(RUTA),
    );
  });

  it.each([
    [{ intento: "estado", estado: "suspendido", nota: " " }],
    [{ intento: "borrar", nota: "x" }],
    [{ intento: "otra" }],
  ])("rechaza %j antes de llegar a la base", async (cuerpo) => {
    expect(await estadoDe(accionUsuario(await con({ quien: admin, cuerpo })))).toBe(400);
    const origen = "https://sitio-malo.test";
    expect(await estadoDe(accionUsuario(await con({ quien: admin, cuerpo, origen })))).toBe(403);
  });

  it("un id que no es UUID es 404", async () => {
    const args = await con({ quien: admin }, RUTA, "1");
    expect(await correr(() => cargarUsuario(args))).toMatchObject({ init: { status: 404 } });
  });
});

describe("/admin/revisiones/:tipo/:id", () => {
  const ID = "e1000000-0000-4000-8000-000000000012";
  const RUTA = `/admin/revisiones/vacante/${ID}`;
  const con = async (opciones: Parameters<typeof argumentos>[1], params = {}) => ({
    ...(await argumentos(RUTA, opciones)),
    params: { tipo: "vacante", id: ID, ...params },
  });
  const admin: Quien = { rol: "admin", aal: "aal2" };

  it.each<[string, Quien, string]>([
    ["una empresa", { rol: "empresa", aal: "aal2" }, "/empresa"],
    [
      "un administrador sin segundo factor",
      { rol: "admin" },
      `/admin/segundo-factor?siguiente=${encodeURIComponent(RUTA)}`,
    ],
  ])("%s no la ve ni decide", async (_caso, quien, destino) => {
    expect(await destinoDe(cargarRevision(await con({ quien })))).toBe(destino);
    const cuerpo = { version: "1", resultado: "aprobada" };
    expect(await destinoDe(accionRevision(await con({ quien, cuerpo })))).toBe(destino);
  });

  it("rechaza otro sitio, y regresar sin motivo", async () => {
    const cuerpo = { version: "1", resultado: "rechazada", nota: " " };
    const origen = "https://sitio-malo.test";
    expect(await estadoDe(accionRevision(await con({ quien: admin, cuerpo, origen })))).toBe(403);
    expect(await estadoDe(accionRevision(await con({ quien: admin, cuerpo })))).toBe(400);
  });

  it.each([{ tipo: "rfc" }, { id: "1" }])("%j es 404", async (params) => {
    const args = await con({ quien: admin }, params);
    expect(await correr(() => cargarRevision(args))).toMatchObject({ init: { status: 404 } });
  });
});

describe("/admin/segundo-factor", () => {
  const RUTA = "/admin/segundo-factor";

  it.each<[string, Quien | undefined, string]>([
    ["sin sesión", undefined, "/entrar?siguiente=%2Fadmin%2Fsegundo-factor"],
    ["un candidato", { rol: "candidato" }, "/candidato"],
    ["quien ya puso su código", { rol: "admin", aal: "aal2" }, "/admin"],
  ])("%s no ve la pantalla", async (_caso, quien, destino) => {
    const args = await argumentos(RUTA, quien ? { quien } : {});
    expect(await destinoDe(cargarFactor(args))).toBe(destino);
  });

  it("no redirige fuera de la app", async () => {
    const args = await argumentos(`${RUTA}?siguiente=//sitio-malo.test`, {
      quien: { rol: "admin", aal: "aal2" },
    });
    expect(await destinoDe(cargarFactor(args))).toBe("/admin");
  });

  it("un candidato no puede empezar la activación", async () => {
    const args = await argumentos(RUTA, {
      quien: { rol: "candidato" },
      cuerpo: { intento: "empezar" },
    });
    expect(await destinoDe(accionFactor(args))).toBe("/candidato");
  });

  it("rechaza peticiones de otro sitio", async () => {
    const args = await argumentos(RUTA, {
      quien: { rol: "admin" },
      cuerpo: { codigo: "123456" },
      origen: "https://sitio-malo.test",
    });
    expect(await estadoDe(accionFactor(args))).toBe(403);
  });

  it("rechaza un código incompleto antes de llegar a la base", async () => {
    const args = await argumentos(RUTA, { quien: { rol: "admin" }, cuerpo: { codigo: "123" } });
    expect(await estadoDe(accionFactor(args))).toBe(400);
  });
});

describe("sesión que Supabase ya cerró", () => {
  it.each([
    ["al abrir la pantalla", () => errorDeCarga(new NoAutenticado())],
    ["al mandar el código", () => errorConEncabezados(new NoAutenticado(), new Headers())],
  ])("%s borra la cookie y manda a entrar", async (_caso, fn) => {
    const r = (await correr(fn)) as Response;
    expect(r.headers.get("Location")).toBe("/entrar?siguiente=%2Fadmin");
    expect(r.headers.get("Set-Cookie")).toContain("Max-Age=0");
  });
});
