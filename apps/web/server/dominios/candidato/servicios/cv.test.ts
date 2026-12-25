import { describe, expect, it } from "vitest";
import { EntradaInvalida, NoAutenticado, NoEncontrado } from "../../../nucleo";
import type { RenglonSinId, RepositorioCv } from "../repositorios/cv";
import { type Cv, SinPerfilDeCandidato, type TipoRenglon } from "../tipos";
import { calcularProgreso, crearServicioCv, LIMITE_RENGLONES } from "./cv";

const ANA = "6f1c2a52-6a5e-4d4c-9b7e-1f2a3b4c5d6e";

function cvVacio(id = ANA): Cv {
  return {
    candidatoId: id,
    nombre: "Ana",
    correo: "ana@prueba.test",
    celular: null,
    municipio: null,
    codigoPostal: null,
    colonia: null,
    sector: null,
    puestoDeseado: null,
    tieneFoto: false,
    fotoRuta: null,
    sinExperiencia: false,
    sueldoMin: null,
    sueldoMax: null,
    turnos: [],
    disponibilidad: null,
    trasladoMin: null,
    habilidades: [],
    idiomas: [],
    resumen: null,
    camposSector: null,
    diseno: "clasico",
    visible: true,
    experiencias: [],
    formaciones: [],
    certificaciones: [],
  };
}

/** Repositorio en memoria que respeta al dueño igual que RLS. */
function repoFalso(inicial: Cv | null = null) {
  let cv = inicial;
  const renglones: Record<TipoRenglon, { id: string; dueno: string; datos: RenglonSinId }[]> = {
    experiencias: [],
    formaciones: [],
    certificaciones: [],
  };
  const llamadas: string[] = [];
  const repo: RepositorioCv = {
    async obtener(id) {
      llamadas.push("obtener");
      return cv && cv.candidatoId === id ? cv : null;
    },
    async crear(id) {
      llamadas.push("crear");
      cv ??= cvVacio(id);
    },
    async actualizarNombre(_id, nombre) {
      if (cv) cv = { ...cv, nombre };
    },
    async actualizar(_id, campos) {
      llamadas.push(`actualizar:${Object.keys(campos).join(",")}`);
      if (cv) cv = { ...cv, ...campos } as Cv;
    },
    async contar(tipo, id) {
      return renglones[tipo].filter((r) => r.dueno === id).length;
    },
    async agregar(tipo, id, datos) {
      renglones[tipo].push({ id: crypto.randomUUID(), dueno: id, datos });
    },
    async borrar(tipo, id, renglonId) {
      const antes = renglones[tipo].length;
      renglones[tipo] = renglones[tipo].filter((r) => !(r.id === renglonId && r.dueno === id));
      return antes - renglones[tipo].length;
    },
  };
  return { repo, renglones, llamadas, cv: () => cv };
}

const experiencia = {
  puesto: "Cocinero",
  empresa: "Fonda",
  inicio: "2021-01-01",
  fin: null,
  actividades: null,
};

describe("calcularProgreso", () => {
  it("CV vacío: 0% y empieza por datos", () => {
    const p = calcularProgreso(cvVacio());
    expect(p).toMatchObject({ porcentaje: 0, completo: false, siguiente: "datos" });
  });

  it("cuenta 'sin experiencia' como paso hecho", () => {
    const p = calcularProgreso({
      ...cvVacio(),
      celular: "5512345678",
      municipio: "Toluca",
      sector: "salud",
      puestoDeseado: "Enfermera",
      sinExperiencia: true,
    });
    expect(p.porcentaje).toBe(50);
    expect(p.siguiente).toBe("formacion");
  });

  it("CV completo: 100% y listo para postularse", () => {
    const p = calcularProgreso({
      ...cvVacio(),
      celular: "5512345678",
      municipio: "Toluca",
      sector: "salud",
      puestoDeseado: "Enfermera",
      experiencias: [{ id: "x", ...experiencia }],
      formaciones: [
        {
          id: "f",
          grado: "licenciatura",
          escuela: "UAEM",
          carrera: null,
          inicio: null,
          fin: null,
          enCurso: false,
          cedula: null,
        },
      ],
      turnos: ["matutino"],
      disponibilidad: "inmediata",
      trasladoMin: 30,
    });
    expect(p).toMatchObject({ porcentaje: 100, completo: true, siguiente: "diseno" });
  });

  it("el código postal y la colonia son opcionales: no cambian el avance (D-132)", () => {
    const datos = {
      ...cvVacio(),
      celular: "5512345678",
      municipio: "Toluca",
      sector: "salud" as const,
      puestoDeseado: "Enfermera",
    };
    expect(calcularProgreso(datos).pasos.datos).toBe(true);
    expect(calcularProgreso({ ...datos, codigoPostal: "50000" }).porcentaje).toBe(
      calcularProgreso(datos).porcentaje,
    );
  });

  it("puesto incompleto si falta el traslado", () => {
    const p = calcularProgreso({ ...cvVacio(), turnos: ["mixto"], disponibilidad: "1_mes" });
    expect(p.pasos.puesto).toBe(false);
  });
});

describe("servicio de CV", () => {
  it("la primera vez crea el renglón del candidato", async () => {
    const f = repoFalso();
    const cv = await crearServicioCv(f).obtener(ANA);
    expect(cv.candidatoId).toBe(ANA);
    expect(f.llamadas).toContain("crear");
  });

  it("si la base ya no reconoce la cuenta como candidato, pide volver a entrar", async () => {
    const f = repoFalso();
    f.repo.crear = async () => {
      throw new SinPerfilDeCandidato();
    };
    await expect(crearServicioCv(f).obtener(ANA)).rejects.toBeInstanceOf(NoAutenticado);
  });

  it("si ya existe no lo vuelve a crear", async () => {
    const f = repoFalso(cvVacio());
    await crearServicioCv(f).obtener(ANA);
    expect(f.llamadas).not.toContain("crear");
  });

  it("guarda los datos del paso 1, nombre incluido", async () => {
    const f = repoFalso(cvVacio());
    await crearServicioCv(f).guardarDatos(ANA, {
      nombre: "Ana López",
      celular: "5512345678",
      municipio: "Metepec",
      codigoPostal: "52140",
      colonia: null,
      sector: "salud",
      puestoDeseado: "Enfermera",
    });
    expect(f.cv()).toMatchObject({
      nombre: "Ana López",
      municipio: "Metepec",
      codigoPostal: "52140",
      colonia: null,
    });
  });

  it("guarda lo propio del sector junto con el paso 4 (D-134)", async () => {
    const f = repoFalso({ ...cvVacio(), sector: "escuelas" });
    const servicio = crearServicioCv(f);
    const puesto = {
      sueldoMin: null,
      sueldoMax: null,
      turnos: ["matutino" as const],
      disponibilidad: "inmediata" as const,
      trasladoMin: 30,
      habilidades: [],
      idiomas: [],
      resumen: null,
    };
    const camposSector = { nivel: ["primaria" as const], materia: ["Inglés"], horasLibres: 20 };
    await servicio.guardarPuesto(ANA, puesto, camposSector);
    expect(f.cv()?.camposSector).toEqual(camposSector);
    // Sin sector todavía no hay campos: no toca lo guardado.
    await servicio.guardarPuesto(ANA, puesto);
    expect(f.cv()?.camposSector).toEqual(camposSector);
  });

  it("los campos del sector son opcionales: no cambian el avance", () => {
    const listo = { ...cvVacio(), turnos: ["mixto" as const], disponibilidad: "1_mes" as const };
    expect(calcularProgreso({ ...listo, trasladoMin: 15 }).pasos.puesto).toBe(true);
  });

  it("agregar experiencia quita 'sin experiencia'", async () => {
    const f = repoFalso({ ...cvVacio(), sinExperiencia: true });
    await crearServicioCv(f).agregarExperiencia(ANA, experiencia);
    expect(f.renglones.experiencias).toHaveLength(1);
    expect(f.cv()?.sinExperiencia).toBe(false);
  });

  it(`no deja pasar de ${LIMITE_RENGLONES} renglones`, async () => {
    const f = repoFalso(cvVacio());
    const servicio = crearServicioCv(f);
    for (let i = 0; i < LIMITE_RENGLONES; i++) await servicio.agregarExperiencia(ANA, experiencia);
    await expect(servicio.agregarExperiencia(ANA, experiencia)).rejects.toBeInstanceOf(
      EntradaInvalida,
    );
  });

  it("no marca 'sin experiencia' si ya hay experiencias", async () => {
    const f = repoFalso(cvVacio());
    const servicio = crearServicioCv(f);
    await servicio.agregarExperiencia(ANA, experiencia);
    await expect(servicio.marcarSinExperiencia(ANA, true)).rejects.toBeInstanceOf(EntradaInvalida);
    await expect(servicio.marcarSinExperiencia(ANA, false)).resolves.toBeUndefined();
  });

  it("borrar un renglón ajeno o inexistente responde no encontrado", async () => {
    const f = repoFalso(cvVacio());
    const servicio = crearServicioCv(f);
    await servicio.agregarCertificacion("otra-persona", {
      nombre: "RPBI",
      emisor: null,
      anio: null,
    });
    const ajeno = f.renglones.certificaciones[0]?.id ?? "";
    await expect(servicio.borrarRenglon(ANA, "certificaciones", ajeno)).rejects.toBeInstanceOf(
      NoEncontrado,
    );
    expect(f.renglones.certificaciones).toHaveLength(1);
  });

  it("borra un renglón propio", async () => {
    const f = repoFalso(cvVacio());
    const servicio = crearServicioCv(f);
    await servicio.agregarExperiencia(ANA, experiencia);
    const id = f.renglones.experiencias[0]?.id ?? "";
    await servicio.borrarRenglon(ANA, "experiencias", id);
    expect(f.renglones.experiencias).toHaveLength(0);
  });
});
