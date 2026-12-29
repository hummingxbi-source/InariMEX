import { esquemaFiltrosVacantes, type FiltrosVacantes } from "@inarimex/esquemas";
import { describe, expect, it, vi } from "vitest";
import type {
  ConsultaDeVacantes,
  ResumenDeVacantes,
  VacanteDeLista,
} from "../repositorios/vacantes";
import type { Cv } from "../tipos";
import {
  atajosDeBusqueda,
  crearServicioBusqueda,
  escribirCursor,
  hayFiltros,
  leerCursor,
  POR_PAGINA,
} from "./busqueda";

// Qué se le pide a la base en cada caso. Los filtros y el orden: 110_vacantes_del_candidato (pgTAP).

const completa = (cambios: Partial<Cv> = {}) =>
  ({
    nombre: "Ana",
    celular: "5512345678",
    puestoDeseado: "Enfermera",
    disponibilidad: "inmediata",
    trasladoMin: 30,
    municipio: "Metepec",
    sector: "salud",
    sinExperiencia: true,
    sueldoMin: 14000,
    sueldoMax: 17000,
    turnos: ["matutino"],
    habilidades: ["Curaciones"],
    experiencias: [],
    formaciones: [{ id: "f", grado: "tecnico", escuela: "Escuela Ficticia" }],
    certificaciones: [],
    ...cambios,
  }) as unknown as Cv;

const vacante = (n: number, porcentaje: number | null = 80): VacanteDeLista => ({
  id: `e2000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  titulo: `Vacante ${n}`,
  empresaNombre: "Clínica Ficticia",
  empresaTieneLogo: false,
  municipio: "Metepec",
  sueldoMin: 12000,
  sueldoMax: 15000,
  turno: "matutino",
  porcentaje,
  publicadaEn: "2026-12-08T10:00:00.123456+00:00",
});

const RESUMEN: ResumenDeVacantes = {
  publicadas: 10,
  deTuSector: 8,
  paraTi: 5,
  muyBien: 1,
  municipios: ["Toluca", "Álvaro Obregón", "Metepec"],
  municipiosDeTuSector: ["Coyoacán", "Metepec"],
  turnosDeTuSector: ["mixto"],
};

function servicioCon(vacantes: VacanteDeLista[] = [vacante(1)], resumen = RESUMEN) {
  const buscar = vi.fn(async (_c: ConsultaDeVacantes) => ({ vacantes, total: 31 }));
  return {
    buscar,
    servicio: crearServicioBusqueda({ repo: { buscar, resumen: async () => resumen } }),
  };
}

const filtros = (datos: Record<string, string> = {}): FiltrosVacantes =>
  esquemaFiltrosVacantes.parse(datos);

describe("filtros en la URL (RF-31)", () => {
  it("sin nada en la URL no hay filtros", () => {
    expect(hayFiltros(filtros())).toBe(false);
  });

  it("lo que no sirve se ignora en vez de dar error", () => {
    const f = filtros({ turno: "lunar", sueldo: "999", sector: "minería", semana: "sí" });
    expect(f).toMatchObject({ turno: null, sueldo: null, sector: null, semana: false });
    expect(hayFiltros(f)).toBe(false);
  });

  it("'otras' solo acepta 1 y no cuenta como filtro (D-131)", () => {
    expect(filtros({ otras: "1" }).otras).toBe(true);
    expect(filtros({ otras: "si" }).otras).toBe(false);
    expect(filtros().otras).toBe(false);
    expect(hayFiltros(filtros({ otras: "1" }))).toBe(false);
  });

  it("lee los valores válidos", () => {
    expect(
      filtros({ q: "  cocina ", sueldo: "12000", semana: "1", sector: "todos" }),
    ).toMatchObject({ q: "cocina", sueldo: 12000, semana: true, sector: "todos" });
  });
});

describe("la pestaña Vacantes (D-131, D-181)", () => {
  const pedido = async (cv: Cv, datos: Record<string, string> = {}) => {
    const { servicio, buscar } = servicioCon();
    const lista = await servicio.lista(cv, filtros(datos), null);
    return { lista, consulta: buscar.mock.calls[0]?.[0] };
  };

  it("sin filtros pide las de 40 % o más y dice que hay otras", async () => {
    const { lista, consulta } = await pedido(completa());
    expect(consulta).toMatchObject({ desde: 40 });
    expect(lista).toMatchObject({ modo: "para_ti", hayOtras: true, total: 31 });
  });

  it("'otras' pide las de menos de 40 %, de todos los sectores", async () => {
    const { lista, consulta } = await pedido(completa(), { otras: "1" });
    expect(consulta).toMatchObject({ menosDe: 40 });
    expect(consulta?.sector).toBeUndefined();
    expect(lista.modo).toBe("otras");
  });

  it("si buscó o filtró no hay mínimo, y busca en su sector", async () => {
    const { lista, consulta } = await pedido(completa(), { q: "enfermería", otras: "1" });
    expect(consulta).toMatchObject({ texto: "enfermería", sector: "salud" });
    expect(consulta?.desde ?? consulta?.menosDe).toBeUndefined();
    expect(lista).toMatchObject({ modo: "busqueda", hayOtras: false });
  });

  it("puede buscar en otro sector o en todos", async () => {
    expect((await pedido(completa(), { sector: "escuelas" })).consulta?.sector).toBe("escuelas");
    expect((await pedido(completa(), { sector: "todos" })).consulta?.sector).toBeUndefined();
  });

  it("con el CV incompleto tampoco hay mínimo: todas las de su sector", async () => {
    const { lista, consulta } = await pedido(completa({ turnos: [] }));
    expect(consulta).toMatchObject({ sector: "salud" });
    expect(consulta?.desde).toBeUndefined();
    expect(lista.modo).toBe("sector");
  });

  it("sin sector en el CV y sin elegir uno, no pregunta nada", async () => {
    const { lista, consulta } = await pedido(completa({ sector: null }), { q: "cocina" });
    expect(consulta).toBeUndefined();
    expect(lista).toMatchObject({ vacantes: [], total: 0, siguiente: null });
  });

  it("sin vacantes no ofrece otras", async () => {
    const { servicio } = servicioCon([], { ...RESUMEN, publicadas: 5, paraTi: 5 });
    expect((await servicio.lista(completa(), filtros(), null)).hayOtras).toBe(false);
  });

  it("los municipios del filtro salen en orden, con los acentos en su lugar", async () => {
    expect((await pedido(completa())).lista.municipios).toEqual([
      "Álvaro Obregón",
      "Metepec",
      "Toluca",
    ]);
  });
});

describe("páginas (D-181)", () => {
  const llena = Array.from({ length: POR_PAGINA + 1 }, (_, i) => vacante(i));

  it("si hay más, enseña una página y dice desde dónde sigue", async () => {
    const { servicio, buscar } = servicioCon(llena);
    const lista = await servicio.lista(completa(), filtros(), null);
    expect(lista.vacantes).toHaveLength(POR_PAGINA);
    const cursor = leerCursor(lista.siguiente);
    expect(cursor?.id).toBe(llena[POR_PAGINA - 1]?.id);
    await servicio.lista(completa(), filtros(), cursor);
    expect(buscar.mock.calls[1]?.[0].despues).toEqual(cursor);
  });

  it("si caben justo, no ofrece otra página", async () => {
    const { servicio } = servicioCon(llena.slice(1));
    expect((await servicio.lista(completa(), filtros(), null)).siguiente).toBeNull();
  });

  it("el cursor va y regresa completo, también el de otro sector", () => {
    for (const v of [vacante(1, 85), vacante(2, null)]) {
      const { porcentaje, publicadaEn, id } = v;
      expect(leerCursor(escribirCursor(v))).toEqual({ porcentaje, publicadaEn, id });
    }
  });

  it.each([null, "", "85", "x_ayer_1", "85_2026-12-08T10:00:00Z_no-es-un-id", "a".repeat(500)])(
    "un cursor que no sirve enseña la primera página: %s",
    (texto) => expect(leerCursor(texto)).toBeNull(),
  );
});

describe("el Inicio (D-036)", () => {
  it("con el CV listo, de 40 % para arriba y sin las que ya se postuló", async () => {
    const { servicio, buscar } = servicioCon();
    expect((await servicio.paraInicio(completa())).total).toBe(31);
    expect(buscar).toHaveBeenCalledWith({ desde: 40, sinPostular: true, limite: 6 });
  });

  it("con el CV a medias, las de su sector; sin sector, ninguna", async () => {
    const { servicio, buscar } = servicioCon();
    await servicio.paraInicio(completa({ turnos: [] }));
    expect(buscar).toHaveBeenCalledWith({ sector: "salud", limite: 6 });
    expect(await servicio.paraInicio(completa({ sector: null }))).toEqual({
      vacantes: [],
      total: 0,
    });
    expect(buscar).toHaveBeenCalledTimes(1);
  });
});

describe("por id", () => {
  it("las que cerraron no salen, y sin ids no pregunta", async () => {
    const { servicio, buscar } = servicioCon([vacante(1)]);
    expect((await servicio.porId([])).size).toBe(0);
    expect(buscar).not.toHaveBeenCalled();
    const r = await servicio.porId([vacante(1).id, vacante(2).id]);
    expect([...r.keys()]).toEqual([vacante(1).id]);
  });
});

describe("atajosDeBusqueda (D-036)", () => {
  it("usa su municipio (sin importar acentos) y el primer turno con vacantes", () => {
    expect(
      atajosDeBusqueda({ municipio: "coyoacan", turnos: ["nocturno", "mixto"] }, RESUMEN),
    ).toEqual({ municipio: "Coyoacán", turno: "mixto" });
  });

  it("no ofrece un atajo que no da resultados", () => {
    const nada = { municipio: null, turno: null };
    expect(atajosDeBusqueda({ municipio: "Toluca", turnos: ["nocturno"] }, RESUMEN)).toEqual(nada);
    expect(atajosDeBusqueda({ municipio: null, turnos: [] }, RESUMEN)).toEqual(nada);
  });
});
