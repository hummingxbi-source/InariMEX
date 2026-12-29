import { describe, expect, it } from "vitest";
import { cookieDeSesion, sesionDesdeTokens } from "../../../server/nucleo";
import { entornoDePrueba, ID_ANA, tokensDe } from "../../../server/nucleo/pruebas/apoyo";
import { loader as cargarBienvenida } from "../inicio";
import { cuentaDelBorrador } from "./acceso.server";
import { action as accionCompra } from "./cv-compra";
import { loader as cargarArchivo } from "./cv-compra-archivo";
import { loader as cargarCompras } from "./cv-compras";
import { action as accionDatos, loader as cargarDatos } from "./cv-datos";
import { action as accionExperiencia } from "./cv-experiencia";
import { action as accionFoto, loader as cargarFoto } from "./cv-foto";
import { loader as cargarListo } from "./cv-listo";
import { action as accionPagoDePrueba, loader as cargarPagoDePrueba } from "./cv-pago-de-prueba";
import { action as accionComprar, loader as cargarDescarga } from "./cv-pdf";
import { action as accionPrivacidad, loader as cargarPrivacidad } from "./cv-privacidad";
import { action as accionPuesto } from "./cv-puesto";
import { loader as cargarGuardadas } from "./guardadas";
import { loader as cargarInicio } from "./inicio";
import { action as accionRechazar } from "./invitacion-rechazar";
import { loader as contarSinLeer } from "./mensajes-sin-leer";
import { loader as cargarMiCv } from "./mi-cv";
import { action as accionRetirar, loader as cargarPostulacion } from "./postulacion";
import { action as accionEncuesta, loader as cargarEncuesta } from "./postulacion-encuesta";
import { loader as cargarPostulaciones } from "./postulaciones";
import { action as accionPostular, loader as cargarVacante } from "./vacante";
import { loader as cargarEmpresa } from "./vacante-empresa";
import { action as accionGuardar } from "./vacante-guardar";
import { action as accionEnviarRevision, loader as cargarRevision } from "./vacante-postularme";
import { action as accionVista } from "./vacante-vista";
import { loader as cargarVacantes } from "./vacantes";

// Las rutas del candidato rechazan sin sesión, con rol equivocado, desde otro origen y con
// entrada inválida, antes de llegar a la base (CONTRIBUTING 6).

const ORIGEN = "https://app.inarimex.test";
const UNA_HORA = Math.floor(Date.now() / 1000) + 3600;

async function cookieDe(rol: "candidato" | "empresa") {
  const sesion = sesionDesdeTokens(tokensDe({ id: ID_ANA, rol, exp: UNA_HORA }), {
    recordar: false,
  });
  if (!sesion) throw new Error("sesión de prueba inválida");
  const [par] = (await cookieDeSesion(sesion, entornoDePrueba.SESION_SECRETO)).split(";");
  return par ?? "";
}

function argumentos(
  ruta: string,
  opciones: { cookie?: string; cuerpo?: FormData; origen?: string },
) {
  const encabezados = new Headers();
  if (opciones.cookie) encabezados.set("Cookie", opciones.cookie);
  if (opciones.cuerpo) encabezados.set("Origin", opciones.origen ?? ORIGEN);
  return {
    request: new Request(`${ORIGEN}${ruta}`, {
      method: opciones.cuerpo ? "POST" : "GET",
      headers: encabezados,
      ...(opciones.cuerpo ? { body: opciones.cuerpo } : {}),
    }),
    params: {},
    context: { cloudflare: { env: entornoDePrueba } },
    // biome-ignore lint/suspicious/noExplicitAny: argumentos mínimos de una ruta en pruebas
  } as any;
}

/** Ejecuta la ruta y devuelve la respuesta, sea que la regrese o la lance. */
async function correr(fn: () => Promise<unknown>) {
  try {
    return await fn();
  } catch (lanzado) {
    return lanzado;
  }
}

function formulario(datos: Record<string, string | string[]>) {
  const f = new FormData();
  for (const [clave, valor] of Object.entries(datos)) {
    for (const v of Array.isArray(valor) ? valor : [valor]) f.append(clave, v);
  }
  return f;
}

describe("rutas del candidato sin sesión", () => {
  it("el inicio manda a /entrar y recuerda a dónde iba", async () => {
    const r = (await correr(() => cargarInicio(argumentos("/candidato", {})))) as Response;
    expect(r.status).toBe(302);
    expect(r.headers.get("Location")).toBe("/entrar?siguiente=%2Fcandidato");
  });

  it("un paso del CV manda a /entrar", async () => {
    const r = (await correr(() => cargarDatos(argumentos("/candidato/cv/datos", {})))) as Response;
    expect(r.headers.get("Location")).toContain("/entrar");
  });

  it("guardar sin sesión manda a /entrar", async () => {
    const r = (await correr(() =>
      accionDatos(argumentos("/candidato/cv/datos", { cuerpo: formulario({ nombre: "x" }) })),
    )) as Response;
    expect(r.status).toBe(302);
    expect(r.headers.get("Location")).toContain("/entrar");
  });
});

describe("rutas del candidato con rol de empresa", () => {
  it("el inicio manda a la empresa a su propio inicio", async () => {
    const cookie = await cookieDe("empresa");
    const r = (await correr(() => cargarInicio(argumentos("/candidato", { cookie })))) as Response;
    expect(r.headers.get("Location")).toBe("/empresa");
  });

  it("una empresa no puede guardar un CV", async () => {
    const cookie = await cookieDe("empresa");
    const r = (await correr(() =>
      accionPuesto(
        argumentos("/candidato/cv/puesto", { cookie, cuerpo: formulario({ turnos: "mixto" }) }),
      ),
    )) as Response;
    expect(r.headers.get("Location")).toBe("/empresa");
  });
});

describe("acciones del candidato", () => {
  it("rechaza peticiones de otro origen (CSRF)", async () => {
    const cookie = await cookieDe("candidato");
    const r = (await correr(() =>
      accionDatos(
        argumentos("/candidato/cv/datos", {
          cookie,
          cuerpo: formulario({ nombre: "Ana" }),
          origen: "https://malicioso.test",
        }),
      ),
    )) as { data: { error: string }; init: ResponseInit };
    expect(r.init.status).toBe(403);
  });

  it("paso 1: entrada inválida devuelve 400 con el campo marcado", async () => {
    const cookie = await cookieDe("candidato");
    const r = (await accionDatos(
      argumentos("/candidato/cv/datos", {
        cookie,
        cuerpo: formulario({
          nombre: "Ana",
          celular: "123",
          municipio: "Metepec",
          sector: "salud",
          puestoDeseado: "Enfermera",
        }),
      }),
    )) as { data: { campos: Record<string, string> }; init: ResponseInit };
    expect(r.init.status).toBe(400);
    expect(Object.keys(r.data.campos)).toEqual(["celular"]);
    expect(new Headers(r.init.headers).get("Cache-Control")).toContain("no-store");
  });

  it("paso 4: pide al menos un turno", async () => {
    const cookie = await cookieDe("candidato");
    const r = (await accionPuesto(
      argumentos("/candidato/cv/puesto", {
        cookie,
        cuerpo: formulario({ disponibilidad: "inmediata", trasladoMin: "30" }),
      }),
    )) as { data: { campos: Record<string, string> }; init: ResponseInit };
    expect(r.init.status).toBe(400);
    expect(r.data.campos.turnos).toBeDefined();
  });

  it("experiencia: rechaza una acción desconocida", async () => {
    const cookie = await cookieDe("candidato");
    const r = (await accionExperiencia(
      argumentos("/candidato/cv/experiencia", { cookie, cuerpo: formulario({ intencion: "x" }) }),
    )) as { init: ResponseInit };
    expect(r.init.status).toBe(400);
  });

  it("experiencia: no deja borrar formaciones desde esta pantalla", async () => {
    const cookie = await cookieDe("candidato");
    const r = (await accionExperiencia(
      argumentos("/candidato/cv/experiencia", {
        cookie,
        cuerpo: formulario({
          intencion: "borrar",
          tipo: "formaciones",
          id: "6f1c2a52-6a5e-4d4c-9b7e-1f2a3b4c5d6e",
        }),
      }),
    )) as { init: ResponseInit };
    expect(r.init.status).toBe(400);
  });

  it("experiencia: borrar exige un id válido", async () => {
    const cookie = await cookieDe("candidato");
    const r = (await accionExperiencia(
      argumentos("/candidato/cv/experiencia", {
        cookie,
        cuerpo: formulario({ intencion: "borrar", tipo: "experiencias", id: "1 or 1=1" }),
      }),
    )) as { init: ResponseInit };
    expect(r.init.status).toBe(400);
  });
});

describe("foto del CV", () => {
  it("sin sesión no sirve ninguna foto", async () => {
    const r = (await correr(() => cargarFoto(argumentos("/candidato/cv/foto", {})))) as Response;
    expect(r.headers.get("Location")).toContain("/entrar");
  });

  it("una empresa no sube fotos de candidato", async () => {
    const cookie = await cookieDe("empresa");
    const f = formulario({});
    f.append("foto", new Blob([new Uint8Array([0xff, 0xd8, 0xff])]), "foto.jpg");
    const r = (await correr(() =>
      accionFoto(argumentos("/candidato/cv/foto", { cookie, cuerpo: f })),
    )) as Response;
    expect(r.headers.get("Location")).toBe("/empresa");
  });

  it("rechaza un archivo que no es imagen aunque diga .webp", async () => {
    const cookie = await cookieDe("candidato");
    const f = formulario({});
    f.append("foto", new Blob(['<svg onload="alert(1)"/>'], { type: "image/webp" }), "foto.webp");
    const r = (await accionFoto(argumentos("/candidato/cv/foto", { cookie, cuerpo: f }))) as {
      data: { campos: Record<string, string> };
      init: ResponseInit;
    };
    expect(r.init.status).toBe(400);
    expect(r.data.campos.foto).toBeDefined();
  });

  it("rechaza si no viene archivo", async () => {
    const cookie = await cookieDe("candidato");
    const r = (await accionFoto(
      argumentos("/candidato/cv/foto", { cookie, cuerpo: formulario({ foto: "texto" }) }),
    )) as { init: ResponseInit };
    expect(r.init.status).toBe(400);
  });

  it("rechaza desde otro origen", async () => {
    const cookie = await cookieDe("candidato");
    const r = (await accionFoto(
      argumentos("/candidato/cv/foto", {
        cookie,
        cuerpo: formulario({ intencion: "quitar" }),
        origen: "https://malicioso.test",
      }),
    )) as { init: ResponseInit };
    expect(r.init.status).toBe(403);
  });
});

describe("recorrido del candidato", () => {
  it.each([
    ["/candidato/cv", cargarMiCv],
    ["/candidato/cv/listo", cargarListo],
    ["/candidato/cv/privacidad", cargarPrivacidad],
    ["/candidato/vacantes", cargarVacantes],
    ["/candidato/vacantes/abc", cargarVacante],
    ["/candidato/vacantes/abc/empresa", cargarEmpresa],
    ["/candidato/vacantes/abc/postularme", cargarRevision],
    ["/candidato/postulaciones", cargarPostulaciones],
    ["/candidato/postulaciones/abc", cargarPostulacion],
    ["/candidato/postulaciones/abc/encuesta", cargarEncuesta],
    ["/candidato/vacantes/guardadas", cargarGuardadas],
  ] as const)("%s sin sesión manda a /entrar", async (ruta, cargar) => {
    const r = (await correr(() => cargar(argumentos(ruta, {})))) as Response;
    expect(r.status).toBe(302);
    expect(r.headers.get("Location")).toBe(`/entrar?siguiente=${encodeURIComponent(ruta)}`);
  });

  it.each([
    ["/candidato/cv", cargarMiCv],
    ["/candidato/cv/listo", cargarListo],
    ["/candidato/vacantes", cargarVacantes],
    ["/candidato/vacantes/abc", cargarVacante],
    ["/candidato/vacantes/abc/empresa", cargarEmpresa],
    ["/candidato/vacantes/abc/postularme", cargarRevision],
    ["/candidato/postulaciones", cargarPostulaciones],
    ["/candidato/postulaciones/abc", cargarPostulacion],
    ["/candidato/postulaciones/abc/encuesta", cargarEncuesta],
  ] as const)("%s con rol de empresa manda a /empresa", async (ruta, cargar) => {
    const cookie = await cookieDe("empresa");
    const r = (await correr(() => cargar(argumentos(ruta, { cookie })))) as Response;
    expect(r.headers.get("Location")).toBe("/empresa");
  });

  it("la bienvenida sin sesión se muestra", async () => {
    expect(await cargarBienvenida(argumentos("/", {}))).toBeNull();
  });

  it("la bienvenida con sesión manda a su inicio", async () => {
    const candidata = await cookieDe("candidato");
    const r1 = (await correr(() =>
      cargarBienvenida(argumentos("/", { cookie: candidata })),
    )) as Response;
    expect(r1.headers.get("Location")).toBe("/candidato");
    const empresa = await cookieDe("empresa");
    const r2 = (await correr(() =>
      cargarBienvenida(argumentos("/", { cookie: empresa })),
    )) as Response;
    expect(r2.headers.get("Location")).toBe("/empresa");
  });
});

describe("postularme y retirar (RF-33, RF-36)", () => {
  it.each([
    ["/candidato/vacantes/abc", accionPostular],
    ["/candidato/vacantes/abc/postularme", accionEnviarRevision],
    ["/candidato/postulaciones/abc", accionRetirar],
    ["/candidato/postulaciones/abc/encuesta", accionEncuesta],
  ] as const)("%s rechaza desde otro origen (CSRF)", async (ruta, accion) => {
    const cookie = await cookieDe("candidato");
    const r = (await correr(() =>
      accion(
        argumentos(ruta, { cookie, cuerpo: formulario({}), origen: "https://malicioso.test" }),
      ),
    )) as { init: ResponseInit };
    expect(r.init.status).toBe(403);
  });

  it.each([
    ["/candidato/vacantes/abc", accionPostular],
    ["/candidato/vacantes/abc/postularme", accionEnviarRevision],
    ["/candidato/postulaciones/abc", accionRetirar],
    ["/candidato/postulaciones/abc/encuesta", accionEncuesta],
  ] as const)("%s con rol de empresa manda a /empresa", async (ruta, accion) => {
    const cookie = await cookieDe("empresa");
    const r = (await correr(() =>
      accion(argumentos(ruta, { cookie, cuerpo: formulario({}) })),
    )) as Response;
    expect(r.headers.get("Location")).toBe("/empresa");
  });

  it("al pasarse del límite no se postula y lo explica con un 429 (D-090)", async () => {
    const cookie = await cookieDe("candidato");
    const args = argumentos("/candidato/vacantes/abc", { cookie, cuerpo: formulario({}) });
    const claves: string[] = [];
    args.context.cloudflare.env = {
      ...entornoDePrueba,
      LIMITE_POSTULAR: {
        limit: async ({ key }: { key: string }) => {
          claves.push(key);
          return { success: false };
        },
      },
    };
    const r = (await accionPostular(args)) as {
      data: { rechazo: string };
      init: ResponseInit;
    };
    expect(r.init.status).toBe(429);
    expect(r.data.rechazo).toBe("muy_seguido");
    expect(new Headers(r.init.headers).get("Retry-After")).toBe("60");
    expect(claves).toEqual([`postular:${ID_ANA}`]);
  });

  it("retirar con un id que no es válido da 404 sin llegar a la base", async () => {
    const cookie = await cookieDe("candidato");
    const args = argumentos("/candidato/postulaciones/abc", { cookie, cuerpo: formulario({}) });
    args.params = { id: "abc" };
    const r = (await correr(() => accionRetirar(args))) as { init?: { status?: number } };
    expect(r.init?.status).toBe(404);
  });
});

describe("contestar una entrevista (RF-43)", () => {
  const ID = "e5000000-0000-4000-8000-000000000001";
  it.each([
    ["una acción que no existe", { intent: "contratarme" }, null],
    [
      "un id de entrevista que no es válido",
      { intent: "entrevista", entrevistaId: "1", respuesta: "confirmada" },
      "entrevistaId",
    ],
    [
      "una respuesta que solo da la empresa",
      { intent: "entrevista", entrevistaId: ID, respuesta: "realizada" },
      "respuesta",
    ],
  ])("rechaza %s sin llegar a la base", async (_nombre, datos, campo) => {
    const cookie = await cookieDe("candidato");
    const args = argumentos(`/candidato/postulaciones/${ID}`, {
      cookie,
      cuerpo: formulario(datos as Record<string, string>),
    });
    args.params = { id: ID };
    const r = (await correr(() => accionRetirar(args))) as {
      data: { campos: Record<string, string> };
      init: ResponseInit;
    };
    expect(r.init.status).toBe(400);
    expect(Object.keys(r.data.campos)).toEqual(campo ? [campo] : []);
  });
});

describe("mensajes sin leer (RF-115)", () => {
  it.each([
    [null, "/entrar?siguiente=%2Fcandidato%2Fmensajes%2Fsin-leer"],
    ["empresa", "/empresa"],
  ] as const)("con sesión de %s no contesta: manda a %s", async (rol, destino) => {
    const args = argumentos(
      "/candidato/mensajes/sin-leer",
      rol ? { cookie: await cookieDe(rol) } : {},
    );
    const r = (await correr(() => contarSinLeer(args))) as Response;
    expect(r.headers.get("Location")).toBe(destino);
  });

  it("un mensaje vacío se rechaza sin llegar a la base", async () => {
    const id = "e5000000-0000-4000-8000-000000000001";
    const args = argumentos(`/candidato/postulaciones/${id}`, {
      cookie: await cookieDe("candidato"),
      cuerpo: formulario({ intent: "mensaje", texto: "   " }),
    });
    args.params = { id };
    const r = (await correr(() => accionRetirar(args))) as {
      data: { campos: Record<string, string> };
      init: ResponseInit;
    };
    expect(r.init.status).toBe(400);
    expect(r.data.campos.texto).toBe("Escribe un mensaje");
  });
});

describe("guardar vacantes (RF-37)", () => {
  const ID = "e2000000-0000-4000-8000-000000000001";
  const conId = (r: ReturnType<typeof argumentos>, id: string) => ({ ...r, params: { id } });

  it("desde otro origen se rechaza (CSRF)", async () => {
    const cookie = await cookieDe("candidato");
    const r = (await correr(() =>
      accionGuardar(
        conId(
          argumentos("/candidato/vacantes/x/guardar", {
            cookie,
            cuerpo: formulario({ intento: "guardar" }),
            origen: "https://malicioso.test",
          }),
          ID,
        ),
      ),
    )) as { init: ResponseInit };
    expect(r.init.status).toBe(403);
  });

  it("con rol de empresa manda a /empresa", async () => {
    const cookie = await cookieDe("empresa");
    const r = (await correr(() =>
      accionGuardar(
        conId(
          argumentos("/candidato/vacantes/x/guardar", {
            cookie,
            cuerpo: formulario({ intento: "guardar" }),
          }),
          ID,
        ),
      ),
    )) as Response;
    expect(r.headers.get("Location")).toBe("/empresa");
  });

  it.each([
    ["un id que no es uuid", "../x", "guardar"],
    ["un intento desconocido", ID, "borrar-todo"],
  ])("%s se rechaza antes de llegar a la base", async (_n, id, intento) => {
    const cookie = await cookieDe("candidato");
    const r = (await correr(() =>
      accionGuardar(
        conId(
          argumentos("/candidato/vacantes/x/guardar", { cookie, cuerpo: formulario({ intento }) }),
          id,
        ),
      ),
    )) as { init?: ResponseInit };
    expect(r.init?.status).toBe(400);
  });
});

describe("No me interesa en una invitación (RF-116)", () => {
  const ruta = "/candidato/invitaciones/e2000000-0000-4000-8000-000000000001/rechazar";

  it("sin sesión manda a /entrar", async () => {
    const r = (await correr(() =>
      accionRechazar(argumentos(ruta, { cuerpo: formulario({}) })),
    )) as Response;
    expect(r.headers.get("Location")).toContain("/entrar");
  });

  it("una empresa no contesta invitaciones", async () => {
    const cookie = await cookieDe("empresa");
    const r = (await correr(() =>
      accionRechazar(argumentos(ruta, { cookie, cuerpo: formulario({}) })),
    )) as Response;
    expect(r.headers.get("Location")).toBe("/empresa");
  });

  it("desde otro origen se rechaza (CSRF)", async () => {
    const cookie = await cookieDe("candidato");
    const r = (await accionRechazar(
      argumentos(ruta, { cookie, cuerpo: formulario({}), origen: "https://malicioso.test" }),
    )) as { init: ResponseInit };
    expect(r.init.status).toBe(403);
  });

  it("un id que no es válido da 404 sin llegar a la base", async () => {
    const cookie = await cookieDe("candidato");
    const args = argumentos(ruta, { cookie, cuerpo: formulario({}) });
    args.params = { id: "abc" };
    const r = (await accionRechazar(args)) as { init: ResponseInit };
    expect(r.init.status).toBe(404);
  });
});

describe("contar la vista de una vacante (D-136)", () => {
  const ruta = "/candidato/vacantes/e2000000-0000-4000-8000-000000000001/vista";

  it("sin sesión manda a /entrar", async () => {
    const r = (await correr(() =>
      accionVista(argumentos(ruta, { cuerpo: formulario({}) })),
    )) as Response;
    expect(r.headers.get("Location")).toContain("/entrar");
  });

  it("una empresa no cuenta como vista", async () => {
    const cookie = await cookieDe("empresa");
    const r = (await correr(() =>
      accionVista(argumentos(ruta, { cookie, cuerpo: formulario({}) })),
    )) as Response;
    expect(r.headers.get("Location")).toBe("/empresa");
  });

  it("rechaza desde otro origen (CSRF)", async () => {
    const cookie = await cookieDe("candidato");
    const r = (await accionVista(
      argumentos(ruta, { cookie, cuerpo: formulario({}), origen: "https://malicioso.test" }),
    )) as { init: ResponseInit };
    expect(r.init.status).toBe(403);
  });

  it("un id que no es de una vacante da 404 sin llegar a la base", async () => {
    const cookie = await cookieDe("candidato");
    const args = argumentos("/candidato/vacantes/abc/vista", { cookie, cuerpo: formulario({}) });
    args.params = { id: "abc" };
    const r = (await accionVista(args)) as { init: ResponseInit };
    expect(r.init.status).toBe(404);
  });
});

describe("comprar y descargar el CV (RF-13, D-186)", () => {
  const ID = "e2000000-0000-4000-8000-000000000001";
  // biome-ignore lint/suspicious/noExplicitAny: argumentos mínimos de una ruta en pruebas
  const con = (args: any, id: string, AMBIENTE = "local") => ({
    ...args,
    params: { id },
    context: { cloudflare: { env: { ...entornoDePrueba, AMBIENTE } } },
  });
  const estado = (r: unknown) =>
    r instanceof Response ? r.status : (r as { init?: ResponseInit }).init?.status;

  it.each([
    ["la descarga", cargarDescarga],
    ["mis compras", cargarCompras],
    ["el archivo", cargarArchivo],
    ["el pago de prueba", cargarPagoDePrueba],
  ])("%s pide sesión y no abre para una empresa", async (_n, cargar) => {
    const sin = (await correr(() => cargar(con(argumentos("/x", {}), ID)))) as Response;
    expect(sin.headers.get("Location")).toContain("/entrar");
    const cookie = await cookieDe("empresa");
    const deEmpresa = (await correr(() =>
      cargar(con(argumentos("/x", { cookie }), ID)),
    )) as Response;
    expect(deEmpresa.headers.get("Location")).toBe("/empresa");
  });

  it.each([
    ["comprar", accionComprar],
    ["regresar a pagar", accionCompra],
    ["simular un pago", accionPagoDePrueba],
  ])("%s se rechaza desde otro origen (CSRF)", async (_n, accion) => {
    const cookie = await cookieDe("candidato");
    const args = argumentos("/x", {
      cookie,
      cuerpo: formulario({ centavos: "4900", resultado: "pagada" }),
      origen: "https://malicioso.test",
    });
    expect(estado(await correr(() => accion(con(args, ID))))).toBe(403);
  });

  it.each(["", "gratis", "-1", "49.5"])("un precio raro (%j) se rechaza", async (centavos) => {
    const cookie = await cookieDe("candidato");
    const args = argumentos("/x", { cookie, cuerpo: formulario({ centavos }) });
    expect(estado(await correr(() => accionComprar(con(args, ID))))).toBe(400);
  });

  it("un id mal escrito no llega a la base", async () => {
    const cookie = await cookieDe("candidato");
    const archivo = (await cargarArchivo(con(argumentos("/x", { cookie }), "abc"))) as Response;
    expect(archivo.status).toBe(404);
    expect(archivo.headers.get("Content-Type")).toContain("text/plain");
    const args = argumentos("/x", { cookie, cuerpo: formulario({}) });
    expect(estado(await correr(() => accionCompra(con(args, "abc"))))).toBe(404);
  });

  it.each(["staging", "produccion"])("en %s no existe el pago de prueba", async (ambiente) => {
    const cookie = await cookieDe("candidato");
    const ver = con(argumentos("/x", { cookie }), ID, ambiente);
    expect(estado(await correr(() => cargarPagoDePrueba(ver)))).toBe(404);
    const cuerpo = formulario({ resultado: "pagada" });
    const pagar = con(argumentos("/x", { cookie, cuerpo }), ID, ambiente);
    expect(estado(await correr(() => accionPagoDePrueba(pagar)))).toBe(404);
  });
});

describe("quién ve mi CV (D-190)", () => {
  const RUTA = "/candidato/cv/privacidad";
  const mandar = async (
    datos: Record<string, string>,
    rol: "candidato" | "empresa" = "candidato",
    origen?: string,
  ) => {
    const cookie = await cookieDe(rol);
    return correr(() =>
      accionPrivacidad(
        argumentos(RUTA, { cookie, cuerpo: formulario(datos), ...(origen ? { origen } : {}) }),
      ),
    );
  };

  it("una empresa no entra ni cambia nada", async () => {
    const cookie = await cookieDe("empresa");
    const r = (await correr(() => cargarPrivacidad(argumentos(RUTA, { cookie })))) as Response;
    expect(r.headers.get("Location")).toBe("/empresa");
    const a = (await mandar({ intencion: "ya_no_busco" }, "empresa")) as Response;
    expect(a.headers.get("Location")).toBe("/empresa");
  });

  it("rechaza otro origen, una acción inventada y una empresa que no es un id", async () => {
    const fuera = await mandar({ intencion: "sigo_buscando" }, "candidato", "https://malo.test");
    expect((fuera as { init: ResponseInit }).init.status).toBe(403);
    for (const datos of [
      { intencion: "borrar_todo" },
      { intencion: "ocultar", empresa: "1 or 1=1" },
      { intencion: "mostrar" },
    ]) {
      const r = (await mandar(datos as Record<string, string>)) as { init: ResponseInit };
      expect(r.init.status, JSON.stringify(datos)).toBe(400);
    }
  });
});

describe("la clave del borrador en el dispositivo (D-192)", () => {
  it("cambia con la cuenta y no deja ver su id", async () => {
    type Acceso = Parameters<typeof cuentaDelBorrador>[0];
    const de = (id: string) => cuentaDelBorrador({ usuario: { id } } as Acceso);
    const ana = await de(ID_ANA);
    expect(ana).toMatch(/^[0-9a-f]{16}$/);
    expect(ID_ANA.replaceAll("-", "")).not.toContain(ana);
    expect(await de(ID_ANA)).toBe(ana);
    expect(await de("otra")).not.toBe(ana);
  });
});

describe("la encuesta después de la entrevista (RF-101, D-193)", () => {
  const ruta = (id: string) => `/candidato/postulaciones/${id}/encuesta`;
  const ID = "e5000000-0000-4000-8000-000000000031";
  const args = async (id: string, datos?: Record<string, string>, origen?: string) => ({
    ...argumentos(ruta(id), {
      cookie: await cookieDe("candidato"),
      ...(datos ? { cuerpo: formulario(datos) } : {}),
      ...(origen ? { origen } : {}),
    }),
    params: { id },
  });

  it("con un id que no existe regresa a la postulación, que ya explica qué pasó", async () => {
    const r = (await correr(async () => cargarEncuesta(await args("abc")))) as Response;
    expect(r.headers.get("Location")).toBe("/candidato/postulaciones/abc");
  });

  it("rechaza otro origen y dice qué falta contestar, sin llegar a la base", async () => {
    const mandar = async (datos: Record<string, string>, origen?: string) =>
      (await accionEncuesta(await args(ID, datos, origen))) as {
        data: { campos?: Record<string, string> };
        init: ResponseInit;
      };
    expect((await mandar({ seHizo: "no_fui" }, "https://malo.test")).init.status).toBe(403);
    const vacia = await mandar({});
    expect(vacia.init.status).toBe(400);
    expect(Object.keys(vacia.data.campos ?? {})).toEqual(["seHizo"]);
    const aMedias = await mandar({ seHizo: "si", comoSeAcordo: "si", conRespeto: "si" });
    expect(Object.keys(aMedias.data.campos ?? {})).toEqual([
      "comoSeAnuncio",
      "pidieronDinero",
      "seSintioSeguro",
    ]);
    expect((await mandar({ cual: "respuesta" })).init.status).toBe(400);
  });
});
