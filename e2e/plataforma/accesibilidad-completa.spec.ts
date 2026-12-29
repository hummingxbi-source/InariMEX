import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { PENDIENTES, problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import {
  borrarEmpresa,
  type Cuenta,
  comoPersona,
  completarCv,
  completarExpediente,
  guardar,
} from "../apoyo/base";
import { entrarAlPanel, preparar } from "../apoyo/escenario";
import { entrar, expect, test } from "../apoyo/prueba";
import { rutasDeLaApp } from "../apoyo/rutas";

// Las pantallas que piden datos, de las tres partes (RNF-06, D-167). Las demás están en
// accesibilidad.spec.ts. La última prueba falla si una pantalla no está en ninguna de las dos.

/** Las que no se revisan, y por qué. */
const SIN_REVISAR: Record<string, string> = {
  "/dev/ui": "Solo existe en local",
  "/candidato/vacantes/:id/guardar": "Guarda y regresa; no tiene pantalla",
  "/admin/segundo-factor": "Se revisa en accesibilidad.spec.ts, en sus dos pasos",
  "/avisos/baja/:llave": "Se revisa en accesibilidad.spec.ts, con una llave que no sirve",
  "/video/:id": "Se revisa en video.spec.ts, con un video de verdad",
  "/empresa/verificacion/identificacion":
    "Solo se pide a quien usa un correo gratuito, y las cuentas de prueba no lo usan",
};

/** Dirección como está en routes.ts → la que se abre. */
type Pantallas = Record<string, string>;

async function revisar(page: Page, pantallas: Pantallas) {
  for (const [patron, direccion] of Object.entries(pantallas)) {
    await page.goto(direccion);
    // Que no pase por haber revisado otra.
    expect.soft(new URL(page.url()).pathname, patron).toBe(direccion);
    const problemas = await problemasDeAccesibilidad(page);
    if ((await page.getByRole("heading", { level: 1 }).count()) === 0) {
      problemas.push("no tiene título principal");
    }
    const nuevos = problemas
      .map((p) => `${patron} ${p}`)
      .filter((p) => !PENDIENTES.some((pendiente) => pendiente.test(p)));
    expect.soft(nuevos, patron).toEqual([]);
  }
}

type Cuentas = { crear: (rol: "candidato" | "empresa" | "admin") => Promise<Cuenta> };

/** Una empresa verificada con una vacante y una postulación. */
async function escenario(cuentas: Cuentas, empresa: string) {
  const [deAna, deLaura] = [await cuentas.crear("candidato"), await cuentas.crear("empresa")];
  const [ana, laura] = [await comoPersona(deAna), await comoPersona(deLaura)];
  const { postulacion, vacante } = await preparar(empresa, ana, laura);
  const [sucursal] = (await laura.leer(`sucursales?select=id&organizacion_id=eq.${empresa}`)) as {
    id: string;
  }[];
  return { deAna, deLaura, ana, laura, postulacion, vacante, sucursal: sucursal?.id ?? "" };
}

const vacanteDe = (empresa: string, datos: object) => ({
  organizacion_id: empresa,
  titulo: "Enfermería de noche",
  sector: "salud",
  descripcion: "Vacante de una prueba automática. Se borra sola al terminar.",
  sueldo_min: 12000,
  sueldo_max: 14000,
  turno: "matutino",
  contrato: "planta",
  prestaciones: ["de_ley"],
  municipio: "Toluca",
  ...datos,
});

test("las pantallas del candidato son accesibles", async ({ page, cuentas }) => {
  test.setTimeout(150_000);
  const empresa = randomUUID();
  try {
    const { deAna, ana, vacante, postulacion } = await escenario(cuentas, empresa);
    const conPreguntas = randomUUID();
    await guardar("vacantes", vacanteDe(empresa, { id: conPreguntas, estado: "publicada" }));
    await guardar("preguntas_descarte", {
      vacante_id: conPreguntas,
      orden: 1,
      texto: "¿Tienes cédula profesional?",
      respuesta_esperada: true,
    });
    await completarCv(ana.id);
    // Una entrevista de hace dos días, para la encuesta.
    await guardar("entrevistas", {
      postulacion_id: postulacion,
      organizacion_id: empresa,
      numero: 1,
      modalidad: "llamada",
      inicia_en: new Date(Date.now() - 48 * 3_600_000).toISOString(),
      estado: "confirmada",
    });
    await entrar(page, deAna, "/cuenta");
    await expect(page).toHaveURL("/cuenta");
    // Una compra de su CV, para las pantallas de pago y de comprobante.
    await revisar(page, { "/candidato/cv/pdf": "/candidato/cv/pdf" });
    await page.getByRole("button", { name: /^Pagar / }).click();
    await expect(page).toHaveURL(/\/candidato\/cv\/pago-de-prueba\//);
    const compra = new URL(page.url()).pathname.split("/").at(-1) ?? "";
    await revisar(page, {
      "/candidato/cv/pago-de-prueba/:id": `/candidato/cv/pago-de-prueba/${compra}`,
      "/candidato/cv/compras/:id": `/candidato/cv/compras/${compra}`,
      "/candidato/cv/compras": "/candidato/cv/compras",
      "/candidato": "/candidato",
      "/candidato/cv": "/candidato/cv",
      "/candidato/cv/privacidad": "/candidato/cv/privacidad",
      "/candidato/cv/listo": "/candidato/cv/listo",
      "/candidato/vacantes": "/candidato/vacantes",
      "/candidato/vacantes/:id": `/candidato/vacantes/${vacante}`,
      "/candidato/vacantes/guardadas": "/candidato/vacantes/guardadas",
      "/candidato/vacantes/:id/empresa": `/candidato/vacantes/${vacante}/empresa`,
      "/candidato/vacantes/:id/postularme": `/candidato/vacantes/${conPreguntas}/postularme`,
      "/candidato/postulaciones": "/candidato/postulaciones",
      "/candidato/postulaciones/:id": `/candidato/postulaciones/${postulacion}`,
      "/candidato/postulaciones/:id/encuesta": `/candidato/postulaciones/${postulacion}/encuesta`,
      "/candidato/cv/datos": "/candidato/cv/datos",
      "/candidato/cv/experiencia": "/candidato/cv/experiencia",
      "/candidato/cv/formacion": "/candidato/cv/formacion",
      "/candidato/cv/puesto": "/candidato/cv/puesto",
      "/candidato/cv/diseno": "/candidato/cv/diseno",
      "/reportar/:tipo/:id": `/reportar/vacante/${vacante}`,
    });
  } finally {
    await borrarEmpresa(empresa);
  }
});

test("el panel de la empresa es accesible", async ({ page, cuentas }) => {
  test.setTimeout(150_000);
  const empresa = randomUUID();
  try {
    const { deLaura, ana, sucursal } = await escenario(cuentas, empresa);
    const deOtra = await comoPersona(await cuentas.crear("empresa"));
    await guardar("miembros", {
      organizacion_id: empresa,
      perfil_id: deOtra.id,
      rol: "reclutador",
    });
    await entrar(page, deLaura, "/cuenta");
    await expect(page).toHaveURL("/cuenta");
    await revisar(page, {
      "/empresa": "/empresa",
      "/empresa/perfil": "/empresa/perfil",
      "/empresa/mis-datos": "/empresa/mis-datos",
      "/empresa/equipo": "/empresa/equipo",
      "/empresa/equipo/invitar": "/empresa/equipo/invitar",
      "/empresa/equipo/:id": `/empresa/equipo/${deOtra.id}`,
      "/empresa/verificacion": "/empresa/verificacion",
      "/empresa/sucursales": "/empresa/sucursales",
      "/empresa/sucursales/nueva": "/empresa/sucursales/nueva",
      "/empresa/sucursales/:id": `/empresa/sucursales/${sucursal}`,
      "/empresa/comparativo": "/empresa/comparativo",
      "/empresa/cv-abiertos": "/empresa/cv-abiertos",
      "/empresa/seguridad": "/empresa/seguridad",
      "/empresa/pagos": "/empresa/pagos",
      "/empresa/talento": "/empresa/talento",
      "/empresa/talento/recorrido": "/empresa/talento/recorrido",
      "/empresa/talento/:candidatoId": `/empresa/talento/${ana.id}`,
      "/empresa/plan": "/empresa/plan",
      "/empresa/headhunting": "/empresa/headhunting",
    });
  } finally {
    await borrarEmpresa(empresa);
  }
});

test("las vacantes de la empresa son accesibles", async ({ page, cuentas }) => {
  test.setTimeout(150_000);
  const empresa = randomUUID();
  try {
    const { deLaura, vacante, postulacion } = await escenario(cuentas, empresa);
    const borrador = randomUUID();
    await guardar("vacantes", vacanteDe(empresa, { id: borrador, estado: "borrador" }));
    await entrar(page, deLaura, "/cuenta");
    await expect(page).toHaveURL("/cuenta");
    const v = `/empresa/vacantes/${vacante}`;
    const b = `/empresa/vacantes/${borrador}`;
    await revisar(page, {
      "/empresa/vacantes": "/empresa/vacantes",
      "/empresa/vacantes/nueva": "/empresa/vacantes/nueva",
      "/empresa/vacantes/:id": v,
      "/empresa/vacantes/:id/puesto": `${b}/puesto`,
      "/empresa/vacantes/:id/condiciones": `${b}/condiciones`,
      "/empresa/vacantes/:id/requisitos": `${b}/requisitos`,
      "/empresa/vacantes/:id/revisar": `${b}/revisar`,
      "/empresa/vacantes/:id/publicada": `${v}/publicada`,
      "/empresa/vacantes/:id/postulantes": `${v}/postulantes`,
      "/empresa/vacantes/:id/postulantes/:postulacionId": `${v}/postulantes/${postulacion}`,
    });
  } finally {
    await borrarEmpresa(empresa);
  }
});

test("el registro de la empresa es accesible", async ({ page, cuentas }) => {
  test.setTimeout(150_000);
  const empresa = randomUUID();
  const deNueva = await cuentas.crear("empresa");
  const nueva = await comoPersona(deNueva);
  try {
    await entrar(page, deNueva, "/cuenta");
    await expect(page).toHaveURL("/cuenta");
    await revisar(page, {
      "/empresa/empezar": "/empresa/empezar",
      "/empresa/acceso": "/empresa/acceso",
    });
    await guardar("organizaciones", {
      id: empresa,
      nombre_comercial: "E2E Clínica nueva",
      tipo: "pyme",
      sector: "salud",
      municipio: "Toluca",
    });
    await guardar("miembros", {
      organizacion_id: empresa,
      perfil_id: nueva.id,
      rol: "dueno",
      puesto: "Directora",
      celular: "5512345678",
    });
    await revisar(page, {
      "/empresa/verificacion": "/empresa/verificacion",
      "/empresa/verificacion/domicilio": "/empresa/verificacion/domicilio",
      "/empresa/verificacion/contacto": "/empresa/verificacion/contacto",
    });
    await completarExpediente(empresa);
    await revisar(page, {
      "/empresa/verificacion/revisar": "/empresa/verificacion/revisar",
    });
  } finally {
    await borrarEmpresa(empresa);
  }
});

test("los detalles de administración son accesibles", async ({ page, cuentas }) => {
  test.setTimeout(150_000);
  const empresa = randomUUID();
  try {
    const { ana, vacante, sucursal } = await escenario(cuentas, empresa);
    const solicitud = randomUUID();
    await guardar("headhunting_solicitudes", {
      id: solicitud,
      organizacion_id: empresa,
      sucursal_id: sucursal,
      puesto: "Chef",
      sector: "restaurantes",
      detalles: "Prueba automática",
    });
    await ana.llamar("reportar", {
      p_tipo: "vacante",
      p_id: vacante,
      p_motivo: "acoso",
      p_relato: "Relato de una prueba automática",
    });
    await entrarAlPanel(page, await cuentas.crear("admin"));
    await page.goto(`/admin/empresas/${empresa}`);
    const reporte = await page.locator('a[href^="/admin/reportes/"]').getAttribute("href");
    await revisar(page, {
      "/admin/usuarios/:id": `/admin/usuarios/${ana.id}`,
      "/admin/reportes/:id": reporte ?? "",
      "/admin/headhunting": "/admin/headhunting",
      "/admin/headhunting/:id": `/admin/headhunting/${solicitud}`,
      "/admin/empresas/:id": `/admin/empresas/${empresa}`,
      "/admin/revisiones/:tipo/:id": `/admin/revisiones/empresa/${empresa}`,
    });
  } finally {
    await borrarEmpresa(empresa);
  }
});

test("todas las pantallas de la app se revisan", ({ isMobile: _ }, info) => {
  test.skip(info.project.name !== "escritorio", "No depende del tamaño de la pantalla");
  const revisadas = ["accesibilidad", "accesibilidad-completa"]
    .map((nombre) => readFileSync(new URL(`./${nombre}.spec.ts`, import.meta.url), "utf8"))
    .join("\n");
  // ¿Falló al agregar una pantalla? Agrégala a la prueba de su parte, o arriba con su razón.
  expect(
    rutasDeLaApp()
      .filter((r) => r.esPantalla)
      .map((r) => r.patron.replace(/\/:\w+\?/g, ""))
      .filter((r) => !(r in SIN_REVISAR) && !revisadas.includes(`"${r}"`)),
  ).toEqual([]);
});
