import { describe, expect, it } from "vitest";
import { cookieDeSesion, sesionDesdeTokens } from "../../../server/nucleo";
import { entornoDePrueba, ID_BETO, tokensDe } from "../../../server/nucleo/pruebas/apoyo";
import { action as accionAcceso, loader as cargarAcceso } from "./acceso";
import { loader as cargarComparativo } from "./comparativo";
import { loader as cargarConstancia } from "./constancia";
import { loader as cargarCvAbiertos } from "./cv-abiertos";
import { action as accionDocumento } from "./documento";
import { action as accionEmpezar, loader as cargarEmpezar } from "./empezar";
import { action as accionEquipo, loader as cargarEquipo } from "./equipo";
import { action as accionInvitar, loader as cargarInvitar } from "./equipo-invitar";
import { action as accionPersona, loader as cargarPersona } from "./equipo-persona";
import { loader as cargarFactura } from "./factura";
import { loader as cargarInicio } from "./inicio";
import { loader as cargarMapa } from "./mapa";
import { action as accionMisDatos, loader as cargarMisDatos } from "./mis-datos";
import { action as accionPagos, loader as cargarPagos } from "./pagos";
import { action as accionPerfil, loader as cargarPerfil } from "./perfil";
import { action as accionPostulante, loader as cargarPostulante } from "./postulante";
import { loader as cargarPostulantes } from "./postulantes";
import { action as accionRecorrido, loader as cargarRecorrido } from "./recorrido";
import { action as accionSucursal, loader as cargarSucursal } from "./sucursal";
import { loader as cargarSucursales } from "./sucursales";
import { action as accionUbicacion } from "./ubicacion";
import { action as accionVacante } from "./vacante";
import { action as accionCondiciones } from "./vacante-condiciones";
import { action as accionPuesto, loader as cargarPuesto } from "./vacante-puesto";
import { action as accionRequisitos } from "./vacante-requisitos";
import { action as accionRevisar } from "./vacante-revisar";
import { action as accionVacantes, loader as cargarVacantes } from "./vacantes";
import { action as accionVerificacion, loader as cargarVerificacion } from "./verificacion";
import { action as accionContacto, loader as cargarContacto } from "./verificacion-contacto";
import { action as accionDomicilio, loader as cargarDomicilio } from "./verificacion-domicilio";
import {
  action as accionIdentificacion,
  loader as cargarIdentificacion,
} from "./verificacion-identificacion";
import { action as accionEnviar, loader as cargarRevisar } from "./verificacion-revisar";

// Las rutas de la empresa rechazan sin sesión, con rol equivocado, desde otro origen y con
// entrada inválida, antes de llegar a la base (CONTRIBUTING 6). Ninguna de estas pruebas
// necesita Supabase: si alguna llegara a la base, fallaría por red.

const ORIGEN = "https://app.inarimex.test";
const UNA_HORA = Math.floor(Date.now() / 1000) + 3600;
const ID_VACANTE = "e2000000-0000-4000-8000-000000000001";

async function cookieDe(rol: "candidato" | "empresa") {
  const sesion = sesionDesdeTokens(tokensDe({ id: ID_BETO, rol, exp: UNA_HORA }), {
    recordar: false,
  });
  if (!sesion) throw new Error("sesión de prueba inválida");
  const [par] = (await cookieDeSesion(sesion, entornoDePrueba.SESION_SECRETO)).split(";");
  return par ?? "";
}

function argumentos(
  ruta: string,
  opciones: { cookie?: string; cuerpo?: FormData; origen?: string; params?: object },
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
    params: opciones.params ?? {},
    context: { cloudflare: { env: entornoDePrueba } },
    // biome-ignore lint/suspicious/noExplicitAny: argumentos mínimos de una ruta en pruebas
  } as any;
}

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

/** Estado y cuerpo de lo que devuelve una action (Response o data()). */
function resultado(r: unknown): { estado: number; cuerpo: Record<string, unknown> } {
  const x = r as { init?: { status?: number }; data?: Record<string, unknown> };
  return { estado: x.init?.status ?? 200, cuerpo: x.data ?? {} };
}

describe("rutas de la empresa sin sesión", () => {
  it("el inicio manda a /entrar y recuerda a dónde iba", async () => {
    const r = (await correr(() => cargarInicio(argumentos("/empresa", {})))) as Response;
    expect(r.status).toBe(302);
    expect(r.headers.get("Location")).toBe("/entrar?siguiente=%2Fempresa");
  });

  it("publicar una vacante nueva manda a /entrar", async () => {
    const r = (await correr(() =>
      cargarPuesto(argumentos("/empresa/vacantes/nueva", {})),
    )) as Response;
    expect(r.headers.get("Location")).toContain("/entrar");
  });

  it("guardar el perfil sin sesión manda a /entrar", async () => {
    const r = (await correr(() =>
      accionPerfil(argumentos("/empresa/perfil", { cuerpo: formulario({ nombreComercial: "x" }) })),
    )) as Response;
    expect(r.headers.get("Location")).toContain("/entrar");
  });
});

describe("rutas de la empresa con rol equivocado", () => {
  it("un candidato que entra a /empresa regresa a su inicio", async () => {
    const r = (await correr(async () =>
      cargarPerfil(argumentos("/empresa/perfil", { cookie: await cookieDe("candidato") })),
    )) as Response;
    expect(r.status).toBe(302);
    expect(r.headers.get("Location")).toBe("/candidato");
  });

  it("un candidato no puede crear una vacante", async () => {
    const r = (await correr(async () =>
      accionPuesto(
        argumentos("/empresa/vacantes/nueva", {
          cookie: await cookieDe("candidato"),
          cuerpo: formulario({ titulo: "Vacante falsa" }),
        }),
      ),
    )) as Response;
    expect(r.headers.get("Location")).toBe("/candidato");
  });
});

describe("rutas de la empresa desde otro origen (CSRF)", () => {
  it("rechaza publicar si la petición viene de otro sitio", async () => {
    const r = await correr(async () =>
      accionRevisar(
        argumentos(`/empresa/vacantes/${ID_VACANTE}/revisar`, {
          cookie: await cookieDe("empresa"),
          cuerpo: formulario({ accion: "publicar" }),
          origen: "https://sitio-malo.test",
          params: { id: ID_VACANTE },
        }),
      ),
    );
    expect(resultado(r).estado).toBe(403);
  });
});

describe("rutas de la empresa con entrada inválida", () => {
  it("el perfil sin datos dice qué falta, campo por campo", async () => {
    const r = await correr(async () =>
      accionPerfil(
        argumentos("/empresa/perfil", {
          cookie: await cookieDe("empresa"),
          cuerpo: formulario({ nombreComercial: "", celular: "123" }),
        }),
      ),
    );
    const { estado, cuerpo } = resultado(r);
    expect(estado).toBe(400);
    // El perfil ya no pide municipio ni contacto (D-073): son de la sucursal y de la persona.
    expect(Object.keys(cuerpo.campos as object).sort()).toEqual(["nombreComercial", "sector"]);
  });

  it("tus datos y el contacto del registro piden puesto y un celular de 10 dígitos", async () => {
    for (const [ruta, accion] of [
      ["/empresa/mis-datos", accionMisDatos],
      ["/empresa/verificacion/contacto", accionContacto],
    ] as const) {
      const r = await correr(async () =>
        accion(
          argumentos(ruta, {
            cookie: await cookieDe("empresa"),
            cuerpo: formulario({ puesto: "", celular: "123" }),
          }),
        ),
      );
      expect(resultado(r).estado).toBe(400);
      expect(Object.keys(resultado(r).cuerpo.campos as object).sort()).toEqual([
        "celular",
        "puesto",
      ]);
    }
  });

  it("no acepta una vacante con campos discriminatorios: simplemente no existen", async () => {
    const r = await correr(async () =>
      accionPuesto(
        argumentos("/empresa/vacantes/nueva", {
          cookie: await cookieDe("empresa"),
          cuerpo: formulario({ titulo: "", edad: "18 a 25", sexo: "mujer" }),
        }),
      ),
    );
    const { estado, cuerpo } = resultado(r);
    expect(estado).toBe(400);
    expect(cuerpo.campos).not.toHaveProperty("edad");
    expect(cuerpo.campos).toHaveProperty("titulo");
  });

  it("condiciones: el sueldo es obligatorio", async () => {
    const r = await correr(async () =>
      accionCondiciones(
        argumentos(`/empresa/vacantes/${ID_VACANTE}/condiciones`, {
          cookie: await cookieDe("empresa"),
          cuerpo: formulario({ turno: "matutino", contrato: "planta", municipio: "Toluca" }),
          params: { id: ID_VACANTE },
        }),
      ),
    );
    const { estado, cuerpo } = resultado(r);
    expect(estado).toBe(400);
    expect(cuerpo.campos).toHaveProperty("sueldoMin");
  });

  it("requisitos: si pide video, pide la pregunta", async () => {
    const r = await correr(async () =>
      accionRequisitos(
        argumentos(`/empresa/vacantes/${ID_VACANTE}/requisitos`, {
          cookie: await cookieDe("empresa"),
          cuerpo: formulario({ experienciaMinMeses: "0", pideVideo: "on" }),
          params: { id: ID_VACANTE },
        }),
      ),
    );
    expect(resultado(r).cuerpo.campos).toHaveProperty("preguntaVideo");
  });

  it("una acción desconocida no se acepta", async () => {
    const r = await correr(async () =>
      accionRevisar(
        argumentos(`/empresa/vacantes/${ID_VACANTE}/revisar`, {
          cookie: await cookieDe("empresa"),
          cuerpo: formulario({ accion: "aprobar" }),
          params: { id: ID_VACANTE },
        }),
      ),
    );
    expect(resultado(r).estado).toBe(400);
  });

  it("un id que no es UUID es 'no encontrada', no un error", async () => {
    const r = await correr(async () =>
      accionCondiciones(
        argumentos("/empresa/vacantes/../../admin/condiciones", {
          cookie: await cookieDe("empresa"),
          cuerpo: formulario({ sueldoMin: "10000" }),
          params: { id: "../../admin" },
        }),
      ),
    );
    expect(resultado(r).estado).toBe(404);
  });
});

describe("acciones sobre una vacante (RF-22)", () => {
  it("pausar sin sesión manda a /entrar", async () => {
    const r = (await correr(() =>
      accionVacante(
        argumentos(`/empresa/vacantes/${ID_VACANTE}`, {
          cuerpo: formulario({ accion: "pausar" }),
          params: { id: ID_VACANTE },
        }),
      ),
    )) as Response;
    expect(r.headers.get("Location")).toContain("/entrar");
  });

  it("un candidato no puede cerrar una vacante", async () => {
    const r = (await correr(async () =>
      accionVacante(
        argumentos(`/empresa/vacantes/${ID_VACANTE}`, {
          cookie: await cookieDe("candidato"),
          cuerpo: formulario({ accion: "cerrar" }),
          params: { id: ID_VACANTE },
        }),
      ),
    )) as Response;
    expect(r.headers.get("Location")).toBe("/candidato");
  });

  it("rechaza cerrar desde otro sitio", async () => {
    const r = await correr(async () =>
      accionVacante(
        argumentos(`/empresa/vacantes/${ID_VACANTE}`, {
          cookie: await cookieDe("empresa"),
          cuerpo: formulario({ accion: "cerrar" }),
          origen: "https://sitio-malo.test",
          params: { id: ID_VACANTE },
        }),
      ),
    );
    expect(resultado(r).estado).toBe(403);
  });

  it("no acepta acciones inventadas ni ids que no son UUID", async () => {
    const cookie = await cookieDe("empresa");
    const inventada = await correr(() =>
      accionVacante(
        argumentos(`/empresa/vacantes/${ID_VACANTE}`, {
          cookie,
          cuerpo: formulario({ accion: "verificar" }),
          params: { id: ID_VACANTE },
        }),
      ),
    );
    expect(resultado(inventada).estado).toBe(400);
    const sinUuid = await correr(() =>
      accionVacante(
        argumentos("/empresa/vacantes/1", {
          cookie,
          cuerpo: formulario({ accion: "cerrar" }),
          params: { id: "1" },
        }),
      ),
    );
    expect(resultado(sinUuid).estado).toBe(404);
  });
});

describe("bandeja de postulantes (RF-40 a RF-42)", () => {
  const ID_POSTULACION = "f0000000-0000-4000-8000-000000000001";
  const ruta = `/empresa/vacantes/${ID_VACANTE}/postulantes/${ID_POSTULACION}`;
  const params = { id: ID_VACANTE, postulacionId: ID_POSTULACION };

  it.each([
    ["bandeja", cargarPostulantes, `/empresa/vacantes/${ID_VACANTE}/postulantes`],
    ["postulante", cargarPostulante, ruta],
  ] as const)("la %s sin sesión manda a /entrar", async (_n, cargar, r) => {
    const x = (await correr(() => cargar(argumentos(r, { params })))) as Response;
    expect(x.headers.get("Location")).toBe(`/entrar?siguiente=${encodeURIComponent(r)}`);
  });

  it("un candidato no puede ver la bandeja", async () => {
    const x = (await correr(async () =>
      cargarPostulantes(
        argumentos(`/empresa/vacantes/${ID_VACANTE}/postulantes`, {
          cookie: await cookieDe("candidato"),
          params,
        }),
      ),
    )) as Response;
    expect(x.headers.get("Location")).toBe("/candidato");
  });

  it("un candidato no puede mover a un postulante", async () => {
    const x = (await correr(async () =>
      accionPostulante(
        argumentos(ruta, {
          cookie: await cookieDe("candidato"),
          cuerpo: formulario({ a: "contratado" }),
          params,
        }),
      ),
    )) as Response;
    expect(x.headers.get("Location")).toBe("/candidato");
  });

  it("mover desde otro sitio se rechaza (CSRF)", async () => {
    const r = await correr(async () =>
      accionPostulante(
        argumentos(ruta, {
          cookie: await cookieDe("empresa"),
          cuerpo: formulario({ a: "en_revision" }),
          origen: "https://sitio-malo.test",
          params,
        }),
      ),
    );
    expect(resultado(r).estado).toBe(403);
  });

  it("un estado que la empresa no puede pedir no se acepta (ni 'retirada' ni 'vista')", async () => {
    for (const a of ["retirada", "vista", "enviada"]) {
      const r = await correr(async () =>
        accionPostulante(
          argumentos(ruta, {
            cookie: await cookieDe("empresa"),
            cuerpo: formulario({ a }),
            params,
          }),
        ),
      );
      expect(resultado(r).estado).toBe(400);
    }
  });

  it("un id de postulación que no es UUID es 404", async () => {
    const r = await correr(async () =>
      accionPostulante(
        argumentos(ruta, {
          cookie: await cookieDe("empresa"),
          cuerpo: formulario({ a: "en_revision" }),
          params: { id: ID_VACANTE, postulacionId: "../x" },
        }),
      ),
    );
    expect(resultado(r).estado).toBe(404);
  });
});

describe("registro y verificación (RF-95, RF-110)", () => {
  const ID_SUCURSAL = "e4000000-0000-4000-8000-000000000011";

  it.each([
    ["/empresa/empezar", cargarEmpezar],
    ["/empresa/verificacion", cargarVerificacion],
    ["/empresa/verificacion/domicilio", cargarDomicilio],
    ["/empresa/verificacion/identificacion", cargarIdentificacion],
    ["/empresa/verificacion/constancia", cargarConstancia],
    ["/empresa/sucursales/nueva", cargarSucursal],
    ["/empresa/sucursales", cargarSucursales],
    ["/empresa/vacantes", cargarVacantes],
    ["/empresa/mis-datos", cargarMisDatos],
    ["/empresa/verificacion/contacto", cargarContacto],
    ["/empresa/verificacion/revisar", cargarRevisar],
  ] as const)(
    "%s: sin sesión manda a /entrar y un candidato regresa a su inicio",
    async (r, cargar) => {
      const sin = (await correr(() => cargar(argumentos(r, {})))) as Response;
      expect(sin.headers.get("Location")).toBe(`/entrar?siguiente=${encodeURIComponent(r)}`);
      const candidato = (await correr(async () =>
        cargar(argumentos(r, { cookie: await cookieDe("candidato") })),
      )) as Response;
      expect(candidato.headers.get("Location")).toBe("/candidato");
    },
  );

  const enviar = async (cuerpo: FormData, extra: object = {}) =>
    resultado(
      await correr(async () =>
        accionVerificacion(
          argumentos("/empresa/verificacion", {
            cookie: await cookieDe("empresa"),
            cuerpo,
            ...extra,
          }),
        ),
      ),
    );

  it("ninguna pantalla guarda desde otro sitio (CSRF)", async () => {
    for (const accion of [
      accionVerificacion,
      accionDomicilio,
      accionIdentificacion,
      accionSucursal,
      accionContacto,
      accionMisDatos,
      accionEnviar,
      accionUbicacion,
      accionVacantes,
    ]) {
      const r = await correr(async () =>
        accion(
          argumentos("/empresa/verificacion", {
            cookie: await cookieDe("empresa"),
            cuerpo: formulario({ intento: "enviar" }),
            origen: "https://sitio-malo.test",
          }),
        ),
      );
      // La búsqueda del mapa responde JSON (Response); las demás, data().
      expect(r instanceof Response ? r.status : resultado(r).estado).toBe(403);
    }
  });

  it("seguir con datos fiscales vacíos dice todo lo que falta de una vez", async () => {
    const r = await enviar(formulario({ intento: "seguir" }));
    expect(r.estado).toBe(400);
    expect(Object.keys(r.cuerpo.campos as object).sort()).toEqual(
      ["cpFiscal", "razonSocial", "rfc"].sort(),
    );
  });

  it("guardar y salir a medias pide completar los tres datos fiscales", async () => {
    const r = await enviar(formulario({ intento: "salir", rfc: "HFJ010101AA1" }));
    expect(Object.keys(r.cuerpo.campos as object).sort()).toEqual(["cpFiscal", "razonSocial"]);
  });

  it("el domicilio revisa sus campos antes de enviar", async () => {
    const r = await correr(async () =>
      accionDomicilio(
        argumentos("/empresa/verificacion/domicilio", {
          cookie: await cookieDe("empresa"),
          cuerpo: formulario({ domicilio: "", municipio: "", cp: "64000", intento: "enviar" }),
        }),
      ),
    );
    expect(Object.keys(resultado(r).cuerpo.campos as object).sort()).toEqual(
      ["cp", "domicilio", "municipio"].sort(),
    );
  });

  const subir = async (cuerpo: FormData, extra: object = {}) =>
    (await correr(async () =>
      accionDocumento(
        argumentos("/empresa/verificacion/documento", {
          cookie: await cookieDe("empresa"),
          cuerpo,
          ...extra,
        }),
      ),
    )) as Response;

  it("un documento se rechaza si pesa de más, viene vacío o no lo conocemos", async () => {
    const pesado = formulario({ documento: "constancia" });
    pesado.append("archivo", new File([new Uint8Array(10 * 1024 * 1024 + 1)], "c.pdf"));
    const casos = [
      [pesado, /10 MB/],
      [formulario({ documento: "constancia" }), /Elige un archivo/],
      [formulario({ documento: "../otra-empresa" }), /No reconocemos/],
    ] as const;
    for (const [cuerpo, mensaje] of casos) {
      const r = await subir(cuerpo);
      expect(r.status).toBe(400);
      expect(((await r.json()) as { error: string }).error).toMatch(mensaje);
    }
  });

  it("los documentos no se suben ni quitan desde otro sitio, sin sesión o como candidato", async () => {
    const quitar = () => formulario({ documento: "constancia", accion: "quitar" });
    expect((await subir(quitar(), { origen: "https://sitio-malo.test" })).status).toBe(403);
    expect((await subir(quitar(), { cookie: undefined })).headers.get("Location")).toContain(
      "/entrar",
    );
    expect(
      (await subir(quitar(), { cookie: await cookieDe("candidato") })).headers.get("Location"),
    ).toBe("/candidato");
  });

  it("una sucursal pide sus datos y un id que no es UUID es 404", async () => {
    const guardar = (id: string) =>
      correr(async () =>
        accionSucursal(
          argumentos(`/empresa/sucursales/${id}`, {
            cookie: await cookieDe("empresa"),
            cuerpo: formulario({ nombreCorto: "" }),
            params: { id },
          }),
        ),
      );
    expect(resultado(await guardar(ID_SUCURSAL)).cuerpo.campos).toHaveProperty("nombreCorto");
    expect(resultado(await guardar("../x")).estado).toBe(404);
  });
});

describe("equipo y acceso (RF-104, RF-110)", () => {
  const ID = "e0000000-0000-4000-8000-000000000012";
  const acciones = [
    ["empezar", accionEmpezar],
    ["acceso", accionAcceso],
    ["equipo", accionEquipo],
    ["equipo/invitar", accionInvitar],
    [`equipo/${ID}`, accionPersona],
  ] as const;
  const mandar = async (
    accion: (typeof acciones)[number][1],
    cuerpo: FormData,
    extra: { rol?: "candidato" | "empresa"; origen?: string; params?: object } = {},
  ) =>
    correr(async () =>
      accion(
        argumentos("/empresa/equipo", {
          cookie: await cookieDe(extra.rol ?? "empresa"),
          cuerpo,
          ...extra,
        }),
      ),
    );

  it.each([
    ["acceso", cargarAcceso],
    ["equipo", cargarEquipo],
    ["equipo/invitar", cargarInvitar],
    [`equipo/${ID}`, cargarPersona],
  ] as const)(
    "/empresa/%s: sin sesión manda a /entrar y un candidato no entra",
    async (r, cargar) => {
      const args = { params: { id: ID } };
      const sin = (await correr(() => cargar(argumentos(`/empresa/${r}`, args)))) as Response;
      expect(sin.headers.get("Location")).toContain("/entrar?siguiente=");
      const candidato = (await correr(async () =>
        cargar(argumentos(`/empresa/${r}`, { ...args, cookie: await cookieDe("candidato") })),
      )) as Response;
      expect(candidato.headers.get("Location")).toBe("/candidato");
    },
  );

  it.each(acciones)("%s: rechaza otro origen y a un candidato", async (_n, accion) => {
    const params = { id: ID };
    const ajeno = await mandar(accion, formulario({}), {
      origen: "https://sitio-malo.test",
      params,
    });
    expect(resultado(ajeno).estado).toBe(403);
    const candidato = (await mandar(accion, formulario({}), {
      rol: "candidato",
      params,
    })) as Response;
    expect(candidato.headers.get("Location")).toBe("/candidato");
  });

  it("invitar pide correo y rol válidos", async () => {
    const r = resultado(await mandar(accionInvitar, formulario({ correo: "x", rol: "admin" })));
    expect(Object.keys(r.cuerpo.campos as object).sort()).toEqual(["correo", "rol"]);
  });

  it("no acepta ids que no son UUID ni acciones inventadas", async () => {
    const malo = formulario({ invitacion: "1", id: "1", accion: "cancelar" });
    expect(resultado(await mandar(accionEmpezar, malo)).estado).toBe(404);
    expect(resultado(await mandar(accionEquipo, malo)).estado).toBe(404);
    const inventada = formulario({ id: ID, accion: "hacer_dueno" });
    expect(resultado(await mandar(accionEquipo, inventada)).estado).toBe(400);
  });

  it("pedir acceso revisa el RFC antes de preguntarle a la base", async () => {
    const r = resultado(await mandar(accionAcceso, formulario({ rfc: "123" })));
    expect(r.cuerpo.campos).toHaveProperty("rfc");
  });
});

describe("rutas nuevas de la Fase 4 (reportes, estadísticas, pagos, recorrido)", () => {
  const ID_FACTURA = "e4000000-0000-4000-8000-000000000001";

  it.each([
    ["/empresa/comparativo", cargarComparativo, {}],
    ["/empresa/cv-abiertos", cargarCvAbiertos, {}],
    ["/empresa/pagos", cargarPagos, {}],
    ["/empresa/talento/recorrido", cargarRecorrido, {}],
    [`/empresa/factura/${ID_FACTURA}/pdf`, cargarFactura, { id: ID_FACTURA, tipo: "pdf" }],
  ] as const)(
    "%s: sin sesión manda a /entrar y un candidato regresa a su inicio",
    async (r, cargar, params) => {
      const sin = (await correr(() => cargar(argumentos(r, { params })))) as Response;
      expect(sin.headers.get("Location")).toContain("/entrar");
      const candidato = (await correr(async () =>
        cargar(argumentos(r, { cookie: await cookieDe("candidato"), params })),
      )) as Response;
      expect(candidato.headers.get("Location")).toBe("/candidato");
    },
  );

  it("elegir el uso de CFDI y guardar en el recorrido se rechazan desde otro sitio (CSRF)", async () => {
    const pagos = await correr(async () =>
      accionPagos(
        argumentos("/empresa/pagos", {
          cookie: await cookieDe("empresa"),
          cuerpo: formulario({ rfcId: "x", uso: "G03" }),
          origen: "https://sitio-malo.test",
        }),
      ),
    );
    expect(resultado(pagos).estado).toBe(403);
    const recorrido = await correr(async () =>
      accionRecorrido(
        argumentos("/empresa/talento/recorrido", {
          cookie: await cookieDe("empresa"),
          cuerpo: formulario({ intent: "guardar", candidatoId: "x" }),
          origen: "https://sitio-malo.test",
        }),
      ),
    );
    expect(resultado(recorrido).estado).toBe(403);
  });

  it("un candidato no puede elegir el uso de CFDI ni actuar en el recorrido", async () => {
    const pagos = (await correr(async () =>
      accionPagos(
        argumentos("/empresa/pagos", {
          cookie: await cookieDe("candidato"),
          cuerpo: formulario({ rfcId: "x", uso: "G03" }),
        }),
      ),
    )) as Response;
    expect(pagos.headers.get("Location")).toBe("/candidato");
  });
});

describe("mapa del domicilio (D-074)", () => {
  const pedir = (ruta: string, sitio?: string) => {
    const a = argumentos(`/empresa/mapa/${ruta}`, { params: { "*": ruta } });
    if (sitio) a.request.headers.set("Sec-Fetch-Site", sitio);
    return correr(() => cargarMapa(a)) as Promise<Response>;
  };

  it("no sirve mapas a otros sitios", async () => {
    expect((await pedir("styles/positron", "cross-site")).status).toBe(403);
  });

  it("solo pasa estilos, mosaicos, fuentes e íconos de OpenFreeMap", async () => {
    expect((await pedir("../../etc/passwd", "same-origin")).status).toBe(404);
    expect((await pedir("admin/algo", "same-origin")).status).toBe(404);
  });

  it("pasa el TileJSON (planet, sin más) y reescribe sus ligas para que vuelvan por aquí", async () => {
    const original = globalThis.fetch;
    const pedidas: string[] = [];
    globalThis.fetch = (async (url: RequestInfo | URL) => {
      pedidas.push(String(url));
      return new Response(
        JSON.stringify({ tiles: ["https://tiles.openfreemap.org/planet/v1/{z}/{x}/{y}.pbf"] }),
        { headers: { "Content-Type": "application/json" } },
      );
    }) as typeof fetch;
    try {
      const r = await pedir("planet", "same-origin");
      expect(r.status).toBe(200);
      expect(pedidas).toEqual(["https://tiles.openfreemap.org/planet"]);
      expect(await r.text()).toContain("/empresa/mapa/planet/v1/{z}/{x}/{y}.pbf");
    } finally {
      globalThis.fetch = original;
    }
  });

  it("pasa los íconos @2x y las fuentes con espacios, y responde 502 sin internet", async () => {
    const original = globalThis.fetch;
    const pedidas: string[] = [];
    globalThis.fetch = (async (url: RequestInfo | URL) => {
      pedidas.push(String(url));
      if (String(url).includes("fonts")) throw new TypeError("sin red");
      return new Response(new Uint8Array([1, 2, 3]), { headers: { "Content-Type": "image/png" } });
    }) as typeof fetch;
    try {
      const icono = await pedir("sprites/ofm_f384/ofm@2x.png", "same-origin");
      expect(icono.status).toBe(200);
      expect(new Uint8Array(await icono.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
      const fuente = await pedir("fonts/Noto Sans Regular/0-255.pbf", "same-origin");
      expect(fuente.status).toBe(502);
      expect(pedidas[1]).toBe(
        "https://tiles.openfreemap.org/fonts/Noto%20Sans%20Regular/0-255.pbf",
      );
    } finally {
      globalThis.fetch = original;
    }
  });

  it("buscar el domicilio pide sus tres datos antes de salir a internet", async () => {
    const r = await correr(async () =>
      accionUbicacion(
        argumentos("/empresa/ubicacion", {
          cookie: await cookieDe("empresa"),
          cuerpo: formulario({ domicilio: "", municipio: "", cp: "64000" }),
        }),
      ),
    );
    expect((r as Response).status).toBe(400);
    expect(await (r as Response).json()).toMatchObject({ punto: null });
  });
});
