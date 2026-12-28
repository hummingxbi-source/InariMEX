import { randomInt, randomUUID } from "node:crypto";
import type { APIResponse, Page } from "@playwright/test";
import { borrarEmpresa, comoPersona } from "../apoyo/base";
import { entrarAlPanel, preparar } from "../apoyo/escenario";
import { entrar, expect, test } from "../apoyo/prueba";
import { borrarVolumen, crearVolumen, idDeVacante } from "./volumen";

// Cuánto tarda el servidor en contestar (RNF-12): p95 de 300 ms al leer y 600 ms al escribir.
// Es la app compilada contra la base local. Al leer se mide la pantalla completa, con su HTML.

const TOPE = { leer: 300, escribir: 600 };
const VUELTAS = 20;

type Medida = {
  tipo: keyof typeof TOPE;
  nombre: string;
  mediana: number;
  p95: number;
  /** Lo que contestó si no fue 200. No se detiene: interesa ver las demás. */
  falla?: string;
};
const medidas: Medida[] = [];

const percentil = (ms: number[], p: number) =>
  Math.round([...ms].sort((a, b) => a - b)[Math.ceil(ms.length * p) - 1] ?? 0);

async function medir(
  tipo: Medida["tipo"],
  nombre: string,
  pedir: (vuelta: number) => Promise<APIResponse>,
  vueltas = VUELTAS,
) {
  const ms: number[] = [];
  // Las dos primeras calientan: cargan el código y las conexiones.
  const calentar = tipo === "leer" ? 2 : 0;
  for (let i = 0; i < vueltas + calentar; i++) {
    const inicio = performance.now();
    const respuesta = await pedir(i);
    await respuesta.body();
    if (i >= calentar) ms.push(performance.now() - inicio);
    // Una pantalla que manda a otra, o un error, contesta rápido y no dice nada.
    // 202 es cómo la app dice "guardado, ve a esta pantalla"; que se guardó se revisa en la base.
    if (respuesta.status() !== 200 && !(tipo === "escribir" && respuesta.status() === 202)) {
      const falla = `${respuesta.status()} ${respuesta.headers().location ?? ""}`.trim();
      medidas.push({ tipo, nombre, mediana: 0, p95: Number.POSITIVE_INFINITY, falla });
      return;
    }
  }
  medidas.push({ tipo, nombre, mediana: percentil(ms, 0.5), p95: percentil(ms, 0.95) });
}

async function leer(page: Page, rutas: Record<string, string>) {
  for (const [nombre, ruta] of Object.entries(rutas)) {
    await medir("leer", nombre, () =>
      page.request.get(ruta, {
        maxRedirects: 0,
        // El límite por conexión protege de una sola dirección; aquí se mide otra cosa.
        headers: { "CF-Connecting-IP": `198.18.${randomInt(256)}.${randomInt(1, 255)}` },
      }),
    );
  }
}

/** Manda un formulario como lo manda la app: contesta solo el resultado, sin volver a dibujar. */
const enviar = (page: Page, ruta: string, form: Record<string, string>) =>
  page.request.post(`${ruta}.data`, {
    form,
    maxRedirects: 0,
    headers: { Origin: new URL(page.url()).origin },
  });

test("tiempos de respuesta", async ({ page, cuentas, browser }) => {
  const empresa = randomUUID();
  borrarVolumen();
  try {
    const deAna = await cuentas.crear("candidato");
    const deLaura = await cuentas.crear("empresa");
    const ana = await comoPersona(deAna);
    const laura = await comoPersona(deLaura);
    const { postulacion, vacante } = await preparar(empresa, ana, laura);
    crearVolumen(empresa, vacante);

    await page.goto("/ayuda");
    await leer(page, {
      Bienvenida: "/",
      "Vacantes cerca": "/vacantes-cerca?sector=salud&puesto=Enfermera&municipio=Toluca",
      "Empleos de salud": "/empleos/salud",
      "Empleos por municipio": "/empleos/salud/toluca",
      "Mapa del sitio": "/sitemap.xml",
    });

    await entrar(page, deAna, "/cuenta");
    await expect(page).toHaveURL("/cuenta");
    await leer(page, {
      "Candidato: inicio": "/candidato",
      "Candidato: vacantes": "/candidato/vacantes",
      "Candidato: buscar": "/candidato/vacantes?q=enfermera",
      "Candidato: una vacante": `/candidato/vacantes/${idDeVacante(3)}`,
      "Candidato: vacante no reciente": `/candidato/vacantes/${idDeVacante(1_500)}`,
      "Candidato: postulaciones": "/candidato/postulaciones",
      "Candidato: una postulación": `/candidato/postulaciones/${postulacion}`,
      "Candidato: mi CV": "/candidato/cv",
      Avisos: "/avisos",
      "Mi cuenta": "/cuenta",
    });
    await medir("escribir", "Candidato: guardar vacante", (n) =>
      enviar(page, `/candidato/vacantes/${idDeVacante(n + 1)}/guardar`, { intento: "guardar" }),
    );

    const deEmpresa = await browser.newPage();
    await entrar(deEmpresa, deLaura, "/cuenta");
    await expect(deEmpresa).toHaveURL("/cuenta");
    const postulante = `/empresa/vacantes/${vacante}/postulantes/${postulacion}`;
    await leer(deEmpresa, {
      "Empresa: inicio": "/empresa",
      "Empresa: vacantes": "/empresa/vacantes",
      "Empresa: una vacante": `/empresa/vacantes/${vacante}`,
      "Empresa: 300 postulantes": `/empresa/vacantes/${vacante}/postulantes`,
      "Empresa: un postulante": postulante,
      "Empresa: talento": "/empresa/talento",
      "Empresa: comparativo": "/empresa/comparativo",
      "Empresa: equipo": "/empresa/equipo",
      "Empresa: plan": "/empresa/plan",
    });
    await medir("escribir", "Empresa: agregar nota", (n) =>
      enviar(deEmpresa, postulante, { intent: "nota", texto: `Nota de ensayo ${n}` }),
    );
    await medir("escribir", "Empresa: mandar mensaje", (n) =>
      enviar(deEmpresa, postulante, { intent: "mensaje", texto: `Mensaje de ensayo ${n}` }),
    );
    await deEmpresa.close();
    // Que las escrituras de verdad escribieron.
    expect(await ana.leer("vacantes_guardadas?select=vacante_id")).toHaveLength(VUELTAS);
    for (const tabla of ["notas_internas", "mensajes"]) {
      const suyas = `${tabla}?select=id&postulacion_id=eq.${postulacion}`;
      expect(await laura.leer(suyas), tabla).toHaveLength(VUELTAS);
    }

    const deAdmin = await browser.newPage();
    await entrarAlPanel(deAdmin, await cuentas.crear("admin"));
    await leer(deAdmin, {
      "Panel: pendientes": "/admin",
      "Panel: tablero": "/admin/tablero",
      "Panel: usuarios": "/admin/usuarios",
      "Panel: bitácora": "/admin/bitacora",
      "Panel: salud": "/admin/salud",
      "Panel: headhunting": "/admin/headhunting",
      "Panel: una empresa": `/admin/empresas/${empresa}`,
    });
    await deAdmin.close();
  } finally {
    borrarVolumen();
    await borrarEmpresa(empresa);
  }

  const mal = (m: Medida) => m.p95 > TOPE[m.tipo];
  const renglones = [...medidas]
    .sort((a, b) => b.p95 / TOPE[b.tipo] - a.p95 / TOPE[a.tipo])
    .map((m) => {
      const tiempos = m.falla
        ? `contestó ${m.falla}`
        : `${String(m.mediana).padStart(7)}  ${String(m.p95).padStart(8)}`;
      const estado = m.falla ? "FALLA" : mal(m) ? "LENTO" : "  ok ";
      return `${estado} ${m.nombre.padEnd(30)} ${tiempos}`;
    });
  console.log(`\n${"".padEnd(36)} mediana  p95 (ms)\n${renglones.join("\n")}\n`);
  expect(
    medidas.filter(mal).map((m) => m.nombre),
    "no cumplen RNF-12",
  ).toEqual([]);
});
