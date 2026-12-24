import { describe, expect, it } from "vitest";
import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import type { RechazoCambio, RepositorioPostulantes } from "../repositorios/postulantes";
import { mesesEntre } from "../repositorios/postulantes";
import type {
  ContactoDePostulante,
  CvDePostulante,
  EstadoPostulacion,
  Postulante,
  Vacante,
} from "../tipos";
import { coincideEn, crearServicioPostulantes, pestanaDe, siguientes } from "./postulantes";

const VACANTE = { id: "v1", titulo: "Auxiliar de enfermería" } as Vacante;

const postulante = (id: string, estado: EstadoPostulacion, coincidencia = 80): Postulante => ({
  postulacionId: id,
  candidatoId: `c-${id}`,
  estado,
  coincidencia,
  postuladoEn: "2026-12-08T10:00:00Z",
  nombre: "Ana Ficticia",
  municipio: "Metepec",
  puestoDeseado: "Enfermera",
  tieneFoto: false,
  ultimaExperiencia: null,
  mesesExperiencia: 0,
  sinExperiencia: true,
  cumpleDescarte: null,
});

const cv = { nombre: "Ana Ficticia", experiencias: [] } as unknown as CvDePostulante;

function armar(
  opciones: {
    estado?: EstadoPostulacion;
    vacanteDeLaPostulacion?: string;
    rechazo?: RechazoCambio;
    contacto?: ContactoDePostulante;
  } = {},
) {
  const cambios: string[] = [];
  const repo: RepositorioPostulantes = {
    async deVacante() {
      return [
        postulante("p1", "enviada", 90),
        postulante("p2", "vista"),
        postulante("p3", "entrevista"),
        postulante("p4", "descartado"),
      ];
    },
    async contarPorVacante() {
      return { v1: 4 };
    },
    async obtener(id) {
      if (id === "ajena") return null;
      return {
        postulacionId: id,
        candidatoId: "c1",
        vacanteId: opciones.vacanteDeLaPostulacion ?? "v1",
        estado: opciones.estado ?? "enviada",
        coincidencia: 90,
        postuladoEn: "2026-12-08T10:00:00Z",
      };
    },
    async cv() {
      return cv;
    },
    async contacto() {
      return opciones.contacto ?? null;
    },
    async foto(ruta) {
      return ruta === "c1/foto.webp" ? { bytes: new ArrayBuffer(4), tipoMime: "image/webp" } : null;
    },
    async historial() {
      return [{ estado: "enviada", nota: null, fecha: "2026-12-08" }];
    },
    async cambiarEstado(id, a, nota) {
      cambios.push(`${id}:${a}:${nota ?? ""}`);
      return opciones.rechazo ? { ok: false, motivo: opciones.rechazo } : { ok: true };
    },
    async descarte() {
      return { cumple: null, respuestas: [] };
    },
    async guardarMotivoDescarte(id, motivo) {
      cambios.push(`motivo:${id}:${motivo}`);
    },
    async video() {
      return null;
    },
    async notas() {
      return [];
    },
    async agregarNota(id, texto) {
      cambios.push(`nota:${id}:${texto}`);
    },
    async borrarNota() {
      return true;
    },
  };
  const servicio = crearServicioPostulantes({
    repo,
    vacantePropia: async (_u, id) => {
      if (id !== "v1") throw new NoEncontrado();
      return VACANTE;
    },
  });
  return { servicio, cambios };
}

describe("bandeja (RF-40)", () => {
  it("agrupa por pestaña con su contador", async () => {
    const b = await armar().servicio.bandeja("u", "v1");
    expect(b.cuentas).toEqual({
      nuevos: 2,
      en_revision: 0,
      entrevista: 1,
      contratados: 0,
      descartados: 1,
    });
    expect(b.postulantes.nuevos.map((p) => p.postulacionId)).toEqual(["p1", "p2"]);
  });

  it("la vacante de otra empresa da 404", async () => {
    await expect(armar().servicio.bandeja("u", "v2")).rejects.toBeInstanceOf(NoEncontrado);
  });

  it("pestañas y siguientes pasos", () => {
    expect(pestanaDe("vista")).toBe("nuevos");
    expect(pestanaDe("retirada")).toBeNull();
    expect(siguientes("vista")).toEqual({ avanzar: "en_revision", puedeDescartar: true });
    expect(siguientes("contratado")).toEqual({ avanzar: null, puedeDescartar: false });
  });
});

describe("contacto del postulante (RN-29)", () => {
  it("no hay contacto hasta que la base lo entregue", async () => {
    const d = await armar({ estado: "entrevista" }).servicio.ver("u", "v1", "p1");
    expect(d.contacto).toBeNull();
    expect(d.cv).not.toHaveProperty("celular");
  });

  it("lo muestra cuando el candidato confirmó una entrevista", async () => {
    const contacto = { celular: "5500000101", correo: "ana@prueba.test" };
    const d = await armar({ estado: "entrevista", contacto }).servicio.ver("u", "v1", "p1");
    expect(d.contacto).toEqual(contacto);
  });

  it("con el plan terminado explica por qué no se mueve", async () => {
    const { servicio } = armar({ estado: "vista", rechazo: "solo_lectura" });
    const error = await servicio
      .mover("u", "v1", "p1", { a: "en_revision", nota: null })
      .catch((e) => e);
    expect(error).toBeInstanceOf(EntradaInvalida);
    expect(error.campos.formulario).toMatch(/plan terminó/);
  });
});

describe("ver postulante (RF-41)", () => {
  it("al abrir uno nuevo queda como 'vista'", async () => {
    const { servicio, cambios } = armar();
    const d = await servicio.ver("u", "v1", "p1");
    expect(cambios).toEqual(["p1:vista:"]);
    expect(d.postulacion.estado).toBe("vista");
    expect(d.siguientes.avanzar).toBe("en_revision");
  });

  it("si ya lo había visto, no cambia nada", async () => {
    const { servicio, cambios } = armar({ estado: "en_revision" });
    await servicio.ver("u", "v1", "p1");
    expect(cambios).toEqual([]);
  });

  it("una postulación de otra vacante o ajena da 404", async () => {
    await expect(
      armar({ vacanteDeLaPostulacion: "v9" }).servicio.ver("u", "v1", "p1"),
    ).rejects.toBeInstanceOf(NoEncontrado);
    await expect(armar().servicio.ver("u", "v1", "ajena")).rejects.toBeInstanceOf(NoEncontrado);
  });
});

describe("mover en el embudo (RF-42)", () => {
  it("avanza al siguiente paso con mensaje para el candidato", async () => {
    const { servicio, cambios } = armar({ estado: "en_revision" });
    expect(await servicio.mover("u", "v1", "p1", { a: "entrevista", nota: "Te esperamos" })).toBe(
      "entrevista",
    );
    expect(cambios).toEqual(["p1:entrevista:Te esperamos"]);
  });

  it("no deja saltarse pasos ni mover a quien ya terminó", async () => {
    await expect(
      armar({ estado: "vista" }).servicio.mover("u", "v1", "p1", { a: "contratado", nota: null }),
    ).rejects.toBeInstanceOf(EntradaInvalida);
    await expect(
      armar({ estado: "contratado" }).servicio.mover("u", "v1", "p1", {
        a: "descartado",
        nota: null,
      }),
    ).rejects.toBeInstanceOf(EntradaInvalida);
  });

  it("si la base rechaza el cambio, se explica", async () => {
    await expect(
      armar({ estado: "vista", rechazo: "transicion_invalida" }).servicio.mover("u", "v1", "p1", {
        a: "en_revision",
        nota: null,
      }),
    ).rejects.toBeInstanceOf(EntradaInvalida);
  });
});

describe("descartar con motivo (RF-42)", () => {
  it("pasa a descartado y guarda el motivo interno", async () => {
    const { servicio, cambios } = armar({ estado: "en_revision" });
    await servicio.descartar("u", "v1", "p1", { motivo: "experiencia_insuficiente", nota: null });
    expect(cambios).toEqual(["p1:descartado:", "motivo:p1:experiencia_insuficiente"]);
  });

  it("sin motivo solo descarta", async () => {
    const { servicio, cambios } = armar({ estado: "vista" });
    await servicio.descartar("u", "v1", "p1", {
      motivo: undefined,
      nota: "Gracias por participar",
    });
    expect(cambios).toEqual(["p1:descartado:Gracias por participar"]);
  });

  it("no descarta a quien ya terminó", async () => {
    await expect(
      armar({ estado: "contratado" }).servicio.descartar("u", "v1", "p1", {
        motivo: undefined,
        nota: null,
      }),
    ).rejects.toBeInstanceOf(EntradaInvalida);
  });
});

describe("meses de experiencia", () => {
  it("cuenta por año y mes", () => {
    expect(mesesEntre("2022-03-01", "2023-03-01")).toBe(12);
    expect(mesesEntre("2024-01-15", "2023-01-01")).toBe(0);
  });
});

describe("en qué coincide (RF-41)", () => {
  const hoy = new Date("2026-12-11T12:00:00Z");
  const vacante = {
    sector: "salud",
    municipio: "Metepec",
    turno: "matutino",
    sueldoMax: 12000,
    experienciaMinMeses: 24,
  } as const;
  const base = {
    sector: "salud",
    municipio: "Metepec",
    turnos: ["matutino"],
    sueldoMin: 11000,
    experiencias: [
      {
        puesto: "Enfermera",
        empresa: "Clínica",
        inicio: "2022-01-01",
        fin: null,
        actividades: null,
      },
    ],
  } as unknown as CvDePostulante;

  it("marca lo que sí coincide", () => {
    expect(coincideEn(base, vacante, hoy)).toEqual([
      { nombre: "Sector", si: true },
      { nombre: "Zona", si: true, detalle: undefined },
      { nombre: "Turno", si: true },
      { nombre: "Experiencia", si: true },
      { nombre: "Sueldo", si: true },
    ]);
  });

  it("dice cuánto más pide de sueldo y dónde vive si es otra zona", () => {
    const lista = coincideEn(
      { ...base, municipio: "Toluca", sueldoMin: 13000, turnos: ["nocturno"], experiencias: [] },
      vacante,
      hoy,
    );
    expect(lista.find((c) => c.nombre === "Sueldo")).toEqual({
      nombre: "Sueldo",
      si: false,
      detalle: "pide $1,000 más",
    });
    expect(lista.find((c) => c.nombre === "Zona")).toMatchObject({
      si: false,
      detalle: "vive en Toluca",
    });
    expect(lista.find((c) => c.nombre === "Turno")?.si).toBe(false);
    expect(lista.find((c) => c.nombre === "Experiencia")?.si).toBe(false);
  });
});

describe("foto del postulante (RF-41)", () => {
  it("solo de una postulación a una vacante propia", async () => {
    const { servicio } = armar({ vacanteDeLaPostulacion: "otra" });
    await expect(servicio.foto("u1", "v1", "p1")).rejects.toBeInstanceOf(NoEncontrado);
  });

  it("sin foto en su CV da NoEncontrado", async () => {
    const { servicio } = armar();
    await expect(servicio.foto("u1", "v1", "p1")).rejects.toBeInstanceOf(NoEncontrado);
  });
});
